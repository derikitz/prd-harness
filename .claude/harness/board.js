#!/usr/bin/env node
// Reads the task board (tasks/, docs/prd.md, docs/wbs.md) with plain code — no model, no tokens.
// Usage: node .claude/harness/board.js [project dir] [--json]
//        node .claude/harness/board.js claim <task id> [--worktree session-N]    (run from the main checkout)
//        node .claude/harness/board.js lock <task id> | unlock
//        node .claude/harness/board.js task-paths <task id>    (read-only tracked board paths)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { readRunLimits } = require('./run-limits');

const STATUSES = ['todo', 'doing', 'review', 'done', 'blocked'];
const PRIORITY_RANK = { must: 0, should: 1, could: 2 };
const REQ_ID = /^N?FR-\d+$/;
const WBS_CODE = /^\d+(\.\d+)*$/;
const TASK_ID = /^[TB]-[\w.-]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const WORKTREES_DIR = '.claude/worktrees';
const MERGE_LOCK = 'prd-harness-merge.lock';
const CLAIM_LOCK = 'prd-harness-claim.lock';
const CHECKS = { low: ['reviewer'], normal: ['tester', 'reviewer'], high: ['tester', 'security', 'reviewer'] };
const ROLES = ['engineer', 'tester', 'security', 'reviewer'];
// Lockfiles and dependency lists: when one changes between tasks, a reused worktree needs a reinstall.
const DEPENDENCY_FILE = /lock|^requirements.*\.txt$|^go\.sum$/i;

function parseFrontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const m = line.match(/^(\w+):\s*(.*)$/);
    if (!m) continue;
    let value = m[2].replace(/(?:^|\s+)#.*$/, '').trim();
    if (value.startsWith('[')) value = value.slice(1, -1).split(',').map((v) => v.trim()).filter(Boolean);
    data[m[1]] = value;
  }
  return data;
}

function toList(value) {
  if (Array.isArray(value)) return value;
  return value ? String(value).split(/[,\s]+/).filter(Boolean) : [];
}

// Rows of every markdown table whose first cell matches idPattern, as arrays of trimmed cells.
function tableRows(text, idPattern) {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim().startsWith('|'))
    .map((line) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim()))
    .filter((cells) => idPattern.test(cells[0]));
}

function readIfExists(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
}

function taskLog(text) {
  const log = text.split(/^## Log\s*$/m)[1];
  if (!log) return [];
  return log.split(/^## /m)[0].split(/\r?\n/).map(line => line.trim()).filter(line => line.startsWith('- ')).map(line => line.slice(2));
}

function lastCompletedStep(log) {
  for (let i = log.length - 1; i >= 0; i--) {
    const checkpoint = log[i].match(/^\d{4}-\d{2}-\d{2} — completed: (.+)$/);
    if (checkpoint) return checkpoint[1];
    const handoff = log[i].match(/^\d{4}-\d{2}-\d{2} — (engineer|tester|security|reviewer): (built|docs-only|pass|fail); handed to \w+$/);
    if (handoff) return `${handoff[1]}: ${handoff[2]}`;
  }
  return '';
}

function roleCommand(task) {
  if (!ROLES.includes(task.nextRole)) return '';
  const name = task.nextRole === 'tester' ? 'testers' : task.nextRole;
  return `/next-${name}${task.roleClaim ? ` --resume ${task.id}` : ''}`;
}

// The engineer's Notes lines that the checkers start from (task template). A label that is missing, or still followed by the template's placeholder text, counts as not filled in.
const NOTES_LINES = [
  { label: /\*\*Changed files[^*]*\*\*/, placeholder: 'one line each — `path`', name: 'Changed files' },
  { label: /\*\*Verify with[^*]*\*\*/, placeholder: 'the exact test/build/lint commands run', name: 'Verify with' },
];

function missingNotes(text) {
  return NOTES_LINES.filter((n) => !n.label.test(text) || text.includes(n.placeholder)).map((n) => n.name);
}

// Compares dotted numbers: WBS codes and PRD versions.
function compareWbs(a, b) {
  const pa = String(a || '').split('.').map(Number);
  const pb = String(b || '').split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff) return diff;
  }
  return 0;
}

function readBoard(dir) {
  const tasksDir = path.join(dir, 'tasks');
  if (!fs.existsSync(tasksDir)) throw new Error(`No tasks/ folder in ${dir}. Run: prd-harness init`);

  const gaps = [];

  // Requirements from the PRD
  const prdText = readIfExists(path.join(dir, 'docs', 'prd.md'));
  const requirements = new Map();
  if (prdText) {
    for (const cells of tableRows(prdText, REQ_ID)) {
      const isFunctional = cells[0].startsWith('FR-');
      requirements.set(cells[0], {
        priority: isFunctional ? cells[2].toLowerCase() : '',
        status: cells[cells.length - 1].toLowerCase(),
      });
    }
    if (!requirements.size) gaps.push('docs/prd.md has no requirement rows in the template format (| FR-001 | … |) — run /prd import');
  }

  // Work packages from the WBS
  const wbsText = readIfExists(path.join(dir, 'docs', 'wbs.md'));
  const packages = new Map();
  if (wbsText) {
    for (const cells of tableRows(wbsText, WBS_CODE)) {
      packages.set(cells[0], {
        name: cells[1],
        requirements: (cells[3] || '').split(/[,\s]+/).filter((id) => REQ_ID.test(id)),
        status: cells[cells.length - 1].toLowerCase(),
      });
    }
    if (!packages.size) gaps.push('docs/wbs.md has no work package rows in the template format (| 1.1 | … |) — run /wbs import');
  }

  // Tasks
  const tasks = [];
  for (const status of STATUSES) {
    const folder = path.join(tasksDir, status);
    if (!fs.existsSync(folder)) continue;
    for (const name of fs.readdirSync(folder).filter((f) => f.endsWith('.md'))) {
      const file = path.join('tasks', status, name);
      const text = fs.readFileSync(path.join(dir, file), 'utf8');
      const fm = parseFrontmatter(text);
      if (!fm || !fm.id) {
        gaps.push(`${file}: no frontmatter id`);
        continue;
      }
      const log = taskLog(text);
      tasks.push({
        id: fm.id,
        title: fm.title || '',
        type: fm.type || 'task',
        wbs: fm.wbs || '',
        requirements: toList(fm.requirements),
        dependsOn: toList(fm.depends_on),
        approval: fm.approval || 'none',
        risk: fm.risk || 'normal',
        status: fm.status || '',
        worktree: fm.worktree || '',
        nextRole: fm.next_role || '',
        roleClaim: fm.role_claim || '',
        retriedChecks: toList(fm.retry_check),
        prdVersion: fm.prd_version || '',
        blockedBy: fm.blocked_by || '',
        missingNotes: missingNotes(text),
        partial: /^## Progress\s*$/m.test(text), // parked unfinished, with its work on its branch
        folder: status,
        file,
        lastLog: log.at(-1) || '',
        lastCompleted: lastCompletedStep(log),
      });
    }
  }

  const byId = new Map();
  for (const task of tasks) {
    if (byId.has(task.id)) gaps.push(`Duplicate task ID ${task.id}: ${byId.get(task.id).file} and ${task.file}`);
    byId.set(task.id, task);
  }
  const doneIds = new Set(tasks.filter((t) => t.folder === 'done').map((t) => t.id));

  // Per-task checks
  for (const task of tasks) {
    if (task.status !== task.folder) gaps.push(`${task.id}: status "${task.status}" but file is in tasks/${task.folder}/`);
    if (wbsText && task.wbs && !packages.has(task.wbs)) gaps.push(`${task.id}: WBS ${task.wbs} not found in docs/wbs.md`);
    if (prdText) {
      for (const req of task.requirements) {
        if (!requirements.has(req)) gaps.push(`${task.id}: requirement ${req} not found in docs/prd.md`);
      }
    }
    for (const dep of task.dependsOn) {
      if (!byId.has(dep)) gaps.push(`${task.id}: depends on unknown task ${dep}`);
    }
    if (task.folder === 'review' && task.missingNotes.length) {
      gaps.push(`${task.id}: in review, but Notes lack ${task.missingNotes.join(' and ')} — send it back to the engineer before running the checks`);
    }
    if ((task.folder === 'doing' || task.folder === 'review') && task.worktree && !fs.existsSync(path.join(dir, task.worktree))) {
      gaps.push(`${task.id}: in progress, but its worktree ${task.worktree} is missing`);
    }
    if (task.folder === 'blocked' && TASK_ID.test(task.blockedBy) && !byId.has(task.blockedBy)) {
      gaps.push(`${task.id}: blocked by unknown task ${task.blockedBy}`);
    }
  }

  // PRD changes a task hasn't caught up with: the newest Changelog row after its prd_version that names one of its requirements.
  // todo/blocked tasks get amended in place; a task already started or done is covered by a follow-up task written for that version.
  const prdChanges = prdText
    ? tableRows(prdText, DATE).map((cells) => ({ version: cells[1], ids: (cells[3] || '').split(/[,\s]+/) }))
    : [];
  for (const task of tasks) {
    if (!task.prdVersion) continue;
    const amendable = task.folder === 'todo' || task.folder === 'blocked';
    for (const req of task.requirements) {
      const newest = prdChanges
        .filter((c) => c.ids.includes(req) && compareWbs(c.version, task.prdVersion) > 0)
        .sort((a, b) => compareWbs(b.version, a.version))[0];
      if (!newest) continue;
      if (!amendable && tasks.some((t) => t !== task && t.requirements.includes(req) && compareWbs(t.prdVersion, newest.version) >= 0)) continue;
      task.stale = true;
      gaps.push(`${task.id}: ${req} changed in PRD ${newest.version} (task written for ${task.prdVersion}) — run /tasks to ${amendable ? 'amend it' : 'add a follow-up task'}`);
    }
  }

  // Dependency cycles
  const visiting = new Set();
  const visited = new Set();
  const visit = (id, trail) => {
    if (visiting.has(id)) return gaps.push(`Dependency cycle: ${[...trail, id].join(' → ')}`);
    if (visited.has(id) || !byId.has(id)) return;
    visiting.add(id);
    for (const dep of byId.get(id).dependsOn) visit(dep, [...trail, id]);
    visiting.delete(id);
    visited.add(id);
  };
  for (const task of tasks) visit(task.id, []);

  // Traceability between layers
  const livePackages = [...packages].filter(([, p]) => p.status !== 'dropped');
  for (const [id, req] of requirements) {
    if (req.status === 'approved' && !livePackages.some(([, p]) => p.requirements.includes(id))) {
      gaps.push(`${id}: approved but not in any work package`);
    }
  }
  for (const [code, pkg] of livePackages) {
    if (pkg.status !== 'done' && !tasks.some((t) => t.wbs === code)) gaps.push(`WBS ${code} (${pkg.name}): no tasks yet`);
  }

  // Ready tasks, in the order /next picks them: PRD priority, bugs before features, unfinished work before new, then WBS order.
  // A blocked task is ready again once the task it's blocked by is done; a stale task waits for /tasks to amend it.
  const rank = (task) => Math.min(3, ...task.requirements.map((r) => PRIORITY_RANK[requirements.get(r)?.priority] ?? 3));
  const ready = tasks
    .filter((t) => !t.stale && (t.folder === 'todo' || (t.folder === 'blocked' && doneIds.has(t.blockedBy))))
    .filter((t) => t.dependsOn.every((dep) => doneIds.has(dep)))
    .sort((a, b) =>
      rank(a) - rank(b) ||
      (a.type === 'bug' ? 0 : 1) - (b.type === 'bug' ? 0 : 1) ||
      (a.partial ? 0 : 1) - (b.partial ? 0 : 1) ||
      compareWbs(a.wbs, b.wbs) ||
      a.id.localeCompare(b.id));

  const counts = Object.fromEntries(STATUSES.map((s) => [s, tasks.filter((t) => t.folder === s).length]));
  return { counts, tasks, ready, gaps };
}

function formatBoard({ counts, tasks, ready, gaps }) {
  const line = (t) => `  ${t.id.padEnd(10)} ${t.title}${t.type === 'bug' ? '  [bug]' : ''}${t.partial ? '  [partly done]' : ''}${t.approval === 'required' ? '  [needs approval]' : ''}`;
  const readyIds = new Set(ready.map((t) => t.id));
  const waiting = (t) => (!t.blockedBy ? '' : readyIds.has(t.id) ? `  (resumable — ${t.blockedBy} is done)` : `  (waiting on ${t.blockedBy})`);
  const out = [`Board   ${Object.entries(counts).map(([s, n]) => `${s} ${n}`).join(' · ')}`];

  for (const status of ['doing', 'review', 'blocked']) {
    const list = tasks.filter((t) => t.folder === status);
    if (!list.length) continue;
    out.push('', `${status[0].toUpperCase()}${status.slice(1)}:`);
    for (const t of list) {
      out.push(line(t) + (t.nextRole ? `  [${t.nextRole}: ${t.roleClaim ? 'claimed' : 'waiting'}]` : '') + (status !== 'blocked' && t.worktree ? `  (${t.worktree})` : '') + (status === 'blocked' ? waiting(t) + (t.lastLog ? `\n             ↳ ${t.lastLog}` : '') : ''));
      if (status !== 'blocked' && roleCommand(t)) {
        out.push(`             Last completed: ${t.lastCompleted || 'no step recorded yet'}`);
        out.push(`             ${t.roleClaim ? 'Resume once the previous session has ended' : 'Run queue'}: ${roleCommand(t)}`);
      }
    }
  }

  out.push('', ready.length ? 'Ready (in /next order):' : 'Ready: none');
  for (const t of ready) out.push(line(t));

  out.push('', gaps.length ? `Gaps (${gaps.length}):` : 'Gaps: none');
  for (const gap of gaps) out.push(`  - ${gap}`);
  return out.join('\n');
}

function run(dir, json) {
  const board = readBoard(dir);
  if (!json) return console.log(formatBoard(board));
  const brief = (t) => ({ id: t.id, title: t.title, type: t.type, file: t.file, folder: t.folder, risk: t.risk, approval: t.approval, partial: t.partial, worktree: t.worktree, nextRole: t.nextRole, claimed: Boolean(t.roleClaim) });
  console.log(JSON.stringify({
    counts: board.counts,
    inProgress: board.tasks.filter((t) => t.folder === 'doing' || t.folder === 'review').map(t => ({
      ...brief(t), lastCompleted: t.lastCompleted, roleCommand: roleCommand(t),
    })),
    ready: board.ready.map(brief),
    roleQueues: Object.fromEntries(ROLES.map(role => [role, roleQueue(board, role).map(t => t.id)])),
    gaps: board.gaps,
  }, null, 2));
}

function git(dir, args) {
  return execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

// The .git folder shared by every worktree, or null when this isn't a git repo (or git isn't installed).
function gitCommonDir(dir) {
  try {
    return path.resolve(dir, git(dir, ['rev-parse', '--git-common-dir']));
  } catch (err) {
    if (err.status === 128 || err.code === 'ENOENT') return null;
    throw err;
  }
}

// Grep narrows the blob reads; frontmatter identity excludes incidental mentions and ID prefixes.
function trackedTaskPaths(dir, id, revision = '') {
  const pattern = `^id:[[:space:]]*${id.replace(/\./g, '\\.')}([[:space:]]|$)`;
  // --no-full-name: grep.fullName=true would print repository-root paths, which the filter below drops.
  const args = ['grep', '--no-color', '--no-full-name', '-l', '-z', '-E', '-e', pattern];
  args.push(...(revision ? [revision] : ['--cached']), '--', ...STATUSES.map(status => `tasks/${status}`));
  let output;
  try {
    output = git(dir, args);
  } catch (err) {
    if (err.status === 1) return []; // git grep uses 1 for no matches.
    throw err;
  }
  const found = [];
  for (const value of output.split('\0').filter(Boolean)) {
    const prefix = revision ? `${revision}:` : '';
    if (!value.startsWith(prefix)) throw new Error('Unexpected tracked task path output');
    const rel = value.slice(prefix.length);
    const parts = rel.split('/');
    if (parts.length !== 3 || parts[0] !== 'tasks' || !STATUSES.includes(parts[1]) || !parts[2].endsWith('.md')) continue;
    // './' keeps the lookup relative to dir, which may be a subfolder of the repository (monorepo).
    // git() trims output; blob frontmatter must retain its original leading bytes.
    const text = execFileSync('git', ['--no-pager', 'show', revision ? `${revision}:./${rel}` : `:./${rel}`], {
      cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    });
    if (parseFrontmatter(text)?.id === id) found.push(rel);
  }
  return [...new Set(found)].sort();
}

function taskPaths(dir, id) {
  if (!TASK_ID.test(id || '')) throw new Error('Usage: board.js task-paths <task id>');
  if (!gitCommonDir(dir)) throw new Error('Task path resolution requires a Git repository');
  const matches = readBoard(dir).tasks.filter(task => task.id === id);
  if (matches.length !== 1) throw new Error(`Expected one live task ${id}; found ${matches.length}. Resolve duplicate or missing records first.`);
  const task = matches[0];
  if (task.status !== task.folder) throw new Error(`${id}: status and task folder disagree`);
  if (!fs.lstatSync(path.join(dir, task.file)).isFile()) throw new Error(`${id}: task file must be a regular file`);
  let head;
  try {
    head = git(dir, ['rev-parse', '--verify', '--quiet', 'HEAD']);
  } catch (err) {
    if (err.status !== 1) throw err;
    head = null; // A newly initialized repository can have an unborn HEAD.
  }
  const currentPath = task.file.split(path.sep).join('/');
  const updateTracked = trackedTaskPaths(dir, id);
  const trackedAtHead = head ? trackedTaskPaths(dir, id, head) : [];
  for (const rel of updateTracked) {
    const absolute = path.join(dir, rel);
    let stat;
    try {
      stat = fs.lstatSync(absolute);
    } catch (err) {
      if (err.code === 'ENOENT') continue; // A moved record leaves a tracked deletion.
      throw err;
    }
    if (!stat.isFile() || parseFrontmatter(fs.readFileSync(absolute, 'utf8'))?.id !== id) {
      throw new Error(`${rel}: tracked predecessor is occupied by a different or invalid task record`);
    }
  }
  const indexedCurrent = git(dir, ['--literal-pathspecs', 'ls-files', '-z', '--', currentPath]);
  const headCurrent = head ? git(dir, ['--literal-pathspecs', 'ls-tree', '-r', '--name-only', '-z', head, '--', currentPath]) : '';
  if ((indexedCurrent && !updateTracked.includes(currentPath)) || (headCurrent && !trackedAtHead.includes(currentPath))) {
    throw new Error(`${currentPath}: tracked content belongs to a different or invalid task ID`);
  }
  return {
    id,
    currentPath,
    updateTracked,
    trackedAtHead,
    head,
  };
}

function setField(text, key, value) {
  const line = `${key}: ${value}`;
  const pattern = new RegExp(`^${key}:.*$`, 'm');
  return pattern.test(text) ? text.replace(pattern, line) : text.replace(/^status:.*$/m, (m) => `${m}\n${line}`);
}

// Lock files live in the .git folder all worktrees share (tasks/ without git).
function lockPath(dir, name) {
  return path.join(gitCommonDir(dir) || path.join(dir, 'tasks'), name);
}

// Creating a file with the 'wx' flag fails if it exists, so only one session can hold the lock.
function tryLock(file, owner) {
  try {
    fs.writeFileSync(file, `${owner} ${new Date().toISOString()}\n`, { flag: 'wx' });
    return true;
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
    return false;
  }
}

// Claims take turns behind a short lock, so two sessions starting at once can't take the same task.
function withClaimLock(dir, id, action) {
  const file = lockPath(dir, CLAIM_LOCK);
  const deadline = Date.now() + 15000;
  while (!tryLock(file, id)) {
    if (Date.now() > deadline) {
      throw new Error(`Another session is claiming a task (${fs.readFileSync(file, 'utf8').trim()}); delete ${file} if none is`);
    }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
  }
  try {
    return action();
  } finally {
    fs.rmSync(file, { force: true });
  }
}

// Picks a session worktree no in-progress task is using (the preferred one if it's free), or creates the next session-N.
// Worktrees with uncommitted changes are skipped — they may hold someone's unsaved work.
function pickWorktree(dir, tasks, preferred) {
  const inUse = new Set(tasks.filter((t) => t.folder === 'doing' || t.folder === 'review').map((t) => t.worktree));
  const root = path.join(dir, WORKTREES_DIR);
  const names = fs.existsSync(root) ? fs.readdirSync(root).filter((n) => /^session-\d+$/.test(n)) : [];
  names.sort((a, b) => (a === preferred ? -1 : b === preferred ? 1 : Number(a.slice(8)) - Number(b.slice(8))));

  for (const name of names) {
    const worktree = `${WORKTREES_DIR}/${name}`;
    if (inUse.has(worktree)) continue;
    const dirty = git(path.join(dir, worktree), ['status', '--porcelain']);
    if (dirty) {
      console.log(`skipped  ${worktree} (uncommitted changes — check them, then commit or discard)`);
      continue;
    }
    return { worktree, isNew: false };
  }
  let n = 1;
  while (names.includes(`session-${n}`)) n++;
  const worktree = `${WORKTREES_DIR}/session-${n}`;
  git(dir, ['worktree', 'add', '--detach', worktree, 'HEAD']);
  return { worktree, isNew: true };
}

// Moves a todo or blocked task to doing/ and, in a git repo, checks out its branch task/<id> in a free session worktree.
function claimTask(dir, id, preferred, token = '') {
  const { tasks } = readBoard(dir);
  const task = tasks.find((t) => t.id === id);
  if (!task) throw new Error(`No task ${id}`);
  const active = tasks.filter(t => ['doing', 'review'].includes(t.folder));
  const sharedTask = active.find(t => t.nextRole && !t.worktree);
  if (sharedTask) throw new Error(`Finish ${sharedTask.id} first: its role workflow is using the shared checkout`);
  if (task.folder !== 'todo' && task.folder !== 'blocked') {
    throw new Error(`${id} is in tasks/${task.folder}/, not todo/ or blocked/ — another session may be working on it`);
  }
  const { maxActiveTasks } = readRunLimits(dir);
  if (maxActiveTasks !== undefined && active.length >= maxActiveTasks) {
    throw new Error(`Active task limit reached (${active.length}/${maxActiveTasks}); finish or park an active task before claiming ${id}`);
  }

  const doingFile = path.join(dir, 'tasks', 'doing', path.basename(task.file));
  fs.renameSync(path.join(dir, task.file), doingFile);

  let worktree = '';
  const notes = [];
  if (gitCommonDir(dir)) {
    const branch = `task/${id}`;
    try {
      const picked = pickWorktree(dir, tasks, preferred);
      worktree = picked.worktree;
      const wt = path.join(dir, worktree);
      const before = git(wt, ['rev-parse', 'HEAD']);
      if (git(dir, ['branch', '--list', branch])) {
        git(wt, ['checkout', branch]);
        const behind = Number(git(dir, ['rev-list', '--count', `${branch}..HEAD`]));
        notes.push(`continuing existing branch ${branch}${behind ? ` (main is ${behind} commits ahead — merge it in)` : ''}`);
      } else {
        git(wt, ['checkout', '-b', branch, git(dir, ['rev-parse', 'HEAD'])]);
        notes.push(`new branch ${branch}`);
      }
      if (picked.isNew) {
        notes.push('setup: new worktree — install dependencies');
      } else {
        const changed = git(wt, ['diff', '--name-only', before, 'HEAD']).split('\n').filter((f) => DEPENDENCY_FILE.test(path.basename(f)));
        notes.push(changed.length ? `setup: dependency files changed (${changed.join(', ')}) — reinstall` : 'setup: none needed');
      }
    } catch (err) {
      fs.renameSync(doingFile, path.join(dir, task.file)); // undo the claim so the board stays accurate
      throw new Error(`Could not prepare a worktree for ${id}: ${(err.stderr || err.message).trim()}`);
    }
  }

  let text = setField(fs.readFileSync(doingFile, 'utf8'), 'status', 'doing').replace(/^blocked_by:.*$/m, 'blocked_by:');
  if (worktree) text = setField(text, 'worktree', worktree);
  if (token) {
    text = setField(text, 'next_role', 'engineer');
    text = setField(text, 'role_claim', token);
  }
  const date = new Date().toISOString().slice(0, 10);
  if (token && task.approval === 'required') text = `${text.trimEnd()}\n- ${date} — user approved engineering for ${id} in /next-engineer`;
  text = `${text.trimEnd()}\n- ${date} — claimed by ${token ? '/next-engineer' : '/next'}${worktree ? ` (worktree ${worktree})` : ''}\n`;
  fs.writeFileSync(doingFile, text);

  console.log(`claimed  ${id} → tasks/doing/${path.basename(task.file)}`);
  if (worktree) console.log(`worktree ${worktree} (${notes.join('; ')})`);
}

// Only one session merges into the main checkout at a time.
function lock(dir, id) {
  const file = lockPath(dir, MERGE_LOCK);
  if (!tryLock(file, id)) {
    throw new Error(`Merge locked by another session: ${fs.readFileSync(file, 'utf8').trim()} (delete ${file} if that session is gone)`);
  }
  console.log(`locked   ${id}`);
}

function unlock(dir) {
  fs.rmSync(lockPath(dir, MERGE_LOCK), { force: true });
  console.log('unlocked');
}

function claim(dir, id, preferred) {
  withClaimLock(dir, id, () => claimTask(dir, id, preferred));
}

function roleQueue(board, role) {
  const active = board.tasks.filter(t => ['doing', 'review'].includes(t.folder));
  const handoffs = active.filter(t => t.nextRole === role && !t.roleClaim);
  // Without worktrees, outstanding changes share the only checkout.
  return role === 'engineer' && active.every(t => t.worktree) ? handoffs.concat(board.ready) : handoffs;
}

function saveRole(dir, task, fields, message, folder = task.folder) {
  const file = path.join(dir, task.file);
  const dest = path.join(dir, 'tasks', folder, path.basename(file));
  let text = fs.readFileSync(file, 'utf8');
  for (const [key, value] of Object.entries({ ...fields, status: folder })) text = setField(text, key, value);
  text = `${text.trimEnd()}\n- ${new Date().toISOString().slice(0, 10)} — ${message}\n`;
  const temp = file + '.role-tmp';
  fs.writeFileSync(temp, text);
  // Move the still-claimed original first. If interrupted, its owner can repeat the transition.
  if (file !== dest) fs.renameSync(file, dest);
  fs.renameSync(temp, dest);
}

function claimRole(dir, role, id, options) {
  const [option] = options;
  if (!ROLES.includes(role) || !TASK_ID.test(id || '') || options.length > 1 || (option && !['--resume', '--approved'].includes(option))) {
    throw new Error('Usage: board.js role-claim <role> <task id> [--resume | --approved]');
  }
  const resume = option === '--resume';
  withClaimLock(dir, id, () => {
    const board = readBoard(dir);
    const task = board.tasks.find(t => t.id === id);
    if (!task || !Object.hasOwn(CHECKS, task.risk)) throw new Error(`Missing task or invalid risk for ${id}`);
    if (option === '--approved' && (role !== 'engineer' || task.approval !== 'required' || !board.ready.includes(task))) {
      throw new Error(`Approval applies only to a ready engineering task requiring approval: ${id}`);
    }
    const token = require('crypto').randomUUID();
    if (resume) {
      if (!['doing', 'review'].includes(task.folder) || task.nextRole !== role || !task.roleClaim) throw new Error(`No active ${role} claim on ${id}`);
    } else if (!roleQueue(board, role).includes(task)) {
      throw new Error(`${id} is no longer available for ${role}`);
    }
    if (board.ready.includes(task)) {
      if (task.approval === 'required' && option !== '--approved') throw new Error(`Show the scope of ${id} and obtain approval before claiming it with --approved`);
      claimTask(dir, id, '', token);
    } else {
      if (task.worktree && !fs.existsSync(path.join(dir, task.worktree))) throw new Error(`Missing worktree ${task.worktree}`);
      saveRole(dir, task, { role_claim: token }, `${role} ${resume ? 'resumed' : 'claimed'} this step`);
    }
    console.log(`role claim ${token}`);
  });
}

function finishRole(dir, id, token, outcome) {
  withClaimLock(dir, id, () => {
    const task = readBoard(dir).tasks.find(t => t.id === id);
    if (!task || !token || task.roleClaim !== token || !['doing', 'review'].includes(task.folder)) throw new Error(`No matching active role claim on ${id}`);
    const role = task.nextRole;
    // A low-risk task normally skips testing. A behavior-changing fix still needs a tester.
    const checks = task.risk === 'low' && task.retriedChecks.length ? CHECKS.normal : CHECKS[task.risk];
    if (!checks || (role !== 'engineer' && !checks.includes(role))) throw new Error(`Invalid role or risk on ${id}`);
    const retried = task.retriedChecks;
    let next;
    if (role === 'engineer' && (outcome === 'built' || outcome === 'docs-only')) {
      if (task.missingNotes.length) throw new Error(`Fill in Notes: ${task.missingNotes.join(', ')}`);
      if (outcome === 'docs-only' && !retried.length) throw new Error('docs-only applies only to a fix requested by a checker');
      next = outcome === 'docs-only' ? retried.at(-1) : checks[0];
    } else if (checks.includes(role) && outcome === 'fail') {
      if (retried.includes(role)) throw new Error('Repeat failure: park per /next step 6 before releasing the claim');
      retried.push(role);
      next = 'engineer';
    } else if (checks.includes(role) && outcome === 'pass') {
      if (role === 'reviewer') throw new Error('Reviewer finalizes using /next step 7 while holding the claim');
      next = checks[checks.indexOf(role) + 1];
    } else throw new Error(`Invalid outcome ${outcome} for ${role}`);
    saveRole(dir, task, { next_role: next, role_claim: '', retry_check: retried.join(',') }, `${role}: ${outcome}; handed to ${next}`, next === 'engineer' ? 'doing' : 'review');
    console.log(`${id} handed to ${next}`);
  });
}

module.exports = { readBoard, formatBoard, run, claim, lock, unlock, taskPaths, taskLog };

if (require.main === module) {
  const args = process.argv.slice(2);
  const flagAt = args.indexOf('--worktree');
  const preferred = flagAt >= 0 ? args.splice(flagAt, 2)[1] : '';
  const [command, arg] = args.filter((a) => !a.startsWith('-'));
  try {
    if ((command === 'claim' || command === 'lock') && !arg) throw new Error(`Usage: board.js ${command} <task id>`);
    if (command === 'task-paths') {
      if (args.length !== 2 || flagAt >= 0) throw new Error('Usage: board.js task-paths <task id>');
      console.log(JSON.stringify(taskPaths(process.cwd(), arg), null, 2));
    }
    else if (command === 'role-claim') claimRole(process.cwd(), arg, args[2], args.slice(3));
    else if (command === 'role-finish') finishRole(process.cwd(), arg, args[2], args[3]);
    else if (command === 'claim') claim(process.cwd(), arg, preferred);
    else if (command === 'lock') lock(process.cwd(), arg);
    else if (command === 'unlock') unlock(process.cwd());
    else run(path.resolve(command || '.'), args.includes('--json'));
  } catch (err) {
    console.error(`board: ${err.message}`);
    process.exit(1);
  }
}
