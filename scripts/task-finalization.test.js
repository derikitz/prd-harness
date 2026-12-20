const test = require('node:test');
const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { taskPaths } = require('../.claude/harness/board');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness finalization '));
const boardScript = path.resolve('.claude/harness/board.js');
const cli = path.resolve('bin/cli.js');
const ID = 'T-1.1-a';
const NAME = `${ID}-work [draft].md`;
let counter = 0;

function git(dir, args) {
  return execFileSync('git', [
    '-c', 'user.name=Harness Fixture', '-c', 'user.email=fixture@example.invalid',
    '-c', 'commit.gpgsign=false', '-c', `core.hooksPath=${path.join(dir, 'no-hooks')}`,
    ...args,
  ], { cwd:dir, encoding:'utf8', stdio:['ignore','pipe','pipe'] }).trim();
}

function task(id, status, notes = '') {
  return `---\nid: ${id}\ntitle: Fixture\nstatus: ${status}\nwbs: 1.1\nrequirements: [FR-001]\ndepends_on: []\napproval: none\nrisk: normal\nprd_version: 0.1\n---\n# ${id}\n## Notes\n${notes}\n## Log\n- 2026-11-26 — fixture\n`;
}

function repo(commit = true) {
  const dir = path.join(root, `case-${++counter}`);
  fs.mkdirSync(dir);
  git(dir, ['init', '-q']);
  for (const status of ['todo','doing','review','done','blocked']) fs.mkdirSync(path.join(dir, 'tasks', status), {recursive:true});
  fs.writeFileSync(path.join(dir, 'tasks/todo', NAME), task(ID, 'todo'));
  fs.writeFileSync(path.join(dir, 'tasks/todo/T-1.1-ab-other.md'), task('T-1.1-ab', 'todo', `Incidental example:\nid: ${ID}`));
  fs.writeFileSync(path.join(dir, 'app.js'), 'original\n');
  if (commit) {
    git(dir, ['--literal-pathspecs', 'add', '--', `tasks/todo/${NAME}`, 'tasks/todo/T-1.1-ab-other.md', 'app.js']);
    git(dir, ['commit', '-qm', 'fixture baseline']);
  }
  return dir;
}

function move(dir, from, to, name = NAME) {
  const source = path.join(dir, 'tasks', from, name);
  const dest = path.join(dir, 'tasks', to, name);
  const text = fs.readFileSync(source, 'utf8').replace(/^status:.*$/m, `status: ${to}`);
  fs.writeFileSync(source, text);
  fs.renameSync(source, dest);
}

// These are the exact scoped commands documented for the coordinator, not a broad add.
function stage(dir, plan) {
  if (plan.updateTracked.length) git(dir, ['--literal-pathspecs', 'add', '-u', '--', ...plan.updateTracked]);
  git(dir, ['--literal-pathspecs', 'add', '--', plan.currentPath]);
}

test('resolve tracked todo after repeated untracked moves; planning preserves index and unrelated changes', () => {
  const dir = repo();
  move(dir, 'todo', 'doing');
  move(dir, 'doing', 'review');
  move(dir, 'review', 'done');
  fs.writeFileSync(path.join(dir, 'app.js'), 'user changes\n');
  fs.writeFileSync(path.join(dir, 'user-staged.txt'), 'not this task\n');
  git(dir, ['add', '--', 'user-staged.txt']);
  const before = fs.readFileSync(path.join(dir, '.git/index'));
  const cached = git(dir, ['diff', '--cached', '--raw']);
  const plan = taskPaths(dir, ID);
  assert.equal(plan.currentPath, `tasks/done/${NAME}`);
  assert.deepEqual(plan.updateTracked, [`tasks/todo/${NAME}`]);
  assert.deepEqual(plan.trackedAtHead, [`tasks/todo/${NAME}`]);
  assert.equal(plan.head, git(dir, ['rev-parse', 'HEAD']));
  assert.deepEqual(fs.readFileSync(path.join(dir, '.git/index')), before);
  assert.equal(git(dir, ['diff', '--cached', '--raw']), cached);
  assert.equal(fs.readFileSync(path.join(dir, 'app.js'), 'utf8'), 'user changes\n');
});

test('actual scoped staging commits old deletion and current file once without unrelated source', () => {
  const dir = repo();
  move(dir, 'todo', 'review');
  move(dir, 'review', 'done');
  fs.writeFileSync(path.join(dir, 'app.js'), 'keep unstaged\n');
  stage(dir, taskPaths(dir, ID));
  const staged = git(dir, ['diff', '--cached', '--no-renames', '--name-status']);
  assert.ok(staged.includes(`A\ttasks/done/${NAME}`));
  assert.ok(staged.includes(`D\ttasks/todo/${NAME}`));
  assert.ok(!staged.includes('app.js') && !staged.includes('T-1.1-ab'));
  git(dir, ['commit', '-qm', `${ID}: fixture finalization`]);
  assert.equal(git(dir, ['rev-list', '--count', 'HEAD']), '2');
  assert.deepEqual(git(dir, ['ls-tree', '-r', '--name-only', 'HEAD', '--', 'tasks/done']).split('\n'), [`tasks/done/${NAME}`]);
  assert.ok(!git(dir, ['ls-tree', '-r', '--name-only', 'HEAD', '--', 'tasks/todo']).includes(NAME));
  assert.equal(git(dir, ['show', 'HEAD:app.js']), 'original');
  assert.equal(fs.readFileSync(path.join(dir, 'app.js'), 'utf8'), 'keep unstaged\n');
  const after = taskPaths(dir, ID);
  assert.deepEqual(after.updateTracked, [`tasks/done/${NAME}`]);
  assert.deepEqual(after.trackedAtHead, [`tasks/done/${NAME}`]);
});

test('cross-run bookkeeping commit includes completed, parked and new records without recommitting implementation', () => {
  const dir = repo();
  fs.mkdirSync(path.join(dir, 'docs'));
  fs.mkdirSync(path.join(dir, 'documents'));
  fs.writeFileSync(path.join(dir, 'docs/wbs.md'), '1.1 in-progress\n');
  fs.writeFileSync(path.join(dir, 'documents/notes.md'), 'Prior notes\n');
  git(dir, ['add', '--', 'docs/wbs.md', 'documents/notes.md']);
  git(dir, ['commit', '-qm', 'planning baseline']);
  fs.writeFileSync(path.join(dir, 'app.js'), 'completed implementation\n');
  git(dir, ['add', '--', 'app.js']);
  git(dir, ['commit', '-qm', `${ID}: implementation already committed`]);
  const implementation = git(dir, ['rev-parse', 'HEAD']);

  move(dir, 'todo', 'done');
  move(dir, 'todo', 'blocked', 'T-1.1-ab-other.md');
  fs.writeFileSync(path.join(dir, 'tasks/todo/T-1.1-c-followup.md'), task('T-1.1-c', 'todo'));
  fs.writeFileSync(path.join(dir, 'tasks/doing/T-9-a-active.md'), task('T-9-a', 'doing'));
  fs.writeFileSync(path.join(dir, 'documents/unknown.md'), 'user-owned draft\n');
  fs.writeFileSync(path.join(dir, 'docs/wbs.md'), '1.1 done; follow-up blocked\n');
  fs.writeFileSync(path.join(dir, 'documents/notes.md'), 'Prior notes\nRecorded blocker and follow-up\n');
  fs.writeFileSync(path.join(dir, 'app.js'), 'unfinished later implementation\n');
  for (const id of [ID, 'T-1.1-ab', 'T-1.1-c']) stage(dir, taskPaths(dir, id));
  git(dir, ['--literal-pathspecs', 'add', '--', 'docs/wbs.md', 'documents/notes.md']);
  const staged = git(dir, ['diff', '--cached', '--name-only']);
  assert.ok(!staged.includes('app.js') && !staged.includes('T-9-a') && !staged.includes('unknown.md'));
  git(dir, ['commit', '-qm', `chore: reconcile workflow records (${ID}, T-1.1-ab, T-1.1-c)\n\nImplementation: ${implementation}`]);
  assert.equal(git(dir, ['rev-parse', 'HEAD^']), implementation);
  assert.equal(git(dir, ['show', 'HEAD:app.js']), 'completed implementation');
  assert.ok(git(dir, ['show', 'HEAD:documents/notes.md']).includes('Recorded blocker'));
  assert.equal(git(dir, ['show', 'HEAD:tasks/blocked/T-1.1-ab-other.md']), task('T-1.1-ab', 'blocked', `Incidental example:\nid: ${ID}`).trim());
  assert.ok(git(dir, ['log', '-1', '--format=%B']).includes(implementation));
  for (const id of [ID, 'T-1.1-ab', 'T-1.1-c']) {
    const plan = taskPaths(dir, id);
    assert.equal(git(dir, ['diff', 'HEAD', '--', plan.currentPath]), '');
  }
  const remaining = git(dir, ['status', '--short', '--untracked-files=all']);
  assert.ok(remaining.includes('app.js') && remaining.includes('T-9-a-active.md') && remaining.includes('documents/unknown.md'));
  assert.equal(git(dir, ['diff', '--cached', '--name-only']), '');
});

test('shared notes stage only the attributable hunk and preserve another session edit after commit', () => {
  const dir = repo();
  fs.mkdirSync(path.join(dir, 'documents'));
  const baseline = ['owned: pending', ...Array.from({length:30}, (_, i) => `unchanged ${i}`), 'other session: pending'].join('\n') + '\n';
  fs.writeFileSync(path.join(dir, 'documents/notes.md'), baseline);
  git(dir, ['add', '--', 'documents/notes.md']);
  git(dir, ['commit', '-qm', 'shared notes baseline']);
  fs.writeFileSync(path.join(dir, 'documents/notes.md'), baseline.replace('owned: pending', 'owned: completed').replace('other session: pending', 'other session: in progress'));
  const staged = spawnSync('git', ['-c', 'color.ui=false', '-c', 'interactive.diffFilter=', '--literal-pathspecs', 'add', '-p', '--', 'documents/notes.md'], {
    cwd:dir, encoding:'utf8', input:'y\nn\n',
  });
  assert.equal(staged.status, 0, staged.stderr);
  const diff = git(dir, ['diff', '--cached', '--', 'documents/notes.md']);
  assert.ok(diff.includes('+owned: completed'));
  assert.ok(!diff.includes('other session: in progress'));
  git(dir, ['commit', '-qm', 'chore: reconcile owned notes']);
  assert.equal(git(dir, ['show', 'HEAD:documents/notes.md']), baseline.replace('owned: pending', 'owned: completed').trim());
  assert.ok(git(dir, ['diff', '--', 'documents/notes.md']).includes('+other session: in progress'));
  assert.equal(git(dir, ['diff', '--cached', '--name-only']), '');
});

test('index and HEAD are distinguished after a move is already staged', () => {
  const dir = repo();
  move(dir, 'todo', 'done');
  stage(dir, taskPaths(dir, ID));
  const plan = taskPaths(dir, ID);
  assert.deepEqual(plan.updateTracked, [`tasks/done/${NAME}`]);
  assert.deepEqual(plan.trackedAtHead, [`tasks/todo/${NAME}`]);
  const before = git(dir, ['diff', '--cached', '--raw']);
  stage(dir, plan); // Never attempt to add the already staged absent predecessor again.
  assert.equal(git(dir, ['diff', '--cached', '--raw']), before);
});

test('a committed handoff path, not an untracked intermediate folder, is used for the next move', () => {
  const dir = repo();
  move(dir, 'todo', 'doing');
  stage(dir, taskPaths(dir, ID));
  git(dir, ['commit', '-qm', 'record engineering handoff']);
  move(dir, 'doing', 'review');
  move(dir, 'review', 'blocked');
  const plan = taskPaths(dir, ID);
  assert.deepEqual(plan.updateTracked, [`tasks/doing/${NAME}`]);
  assert.deepEqual(plan.trackedAtHead, [`tasks/doing/${NAME}`]);
  assert.equal(plan.currentPath, `tasks/blocked/${NAME}`);
});

test('frontmatter ID, not filename or incidental text, identifies the tracked record', () => {
  const dir = repo();
  const old = path.join(dir, 'tasks/todo', NAME);
  const legacy = 'legacy record.md';
  fs.renameSync(old, path.join(dir, 'tasks/todo', legacy));
  git(dir, ['--literal-pathspecs', 'add', '-u', '--', `tasks/todo/${NAME}`]);
  git(dir, ['add', '--', `tasks/todo/${legacy}`]);
  git(dir, ['commit', '-qm', 'legacy task filename']);
  move(dir, 'todo', 'done', legacy);
  const plan = taskPaths(dir, ID);
  assert.deepEqual(plan.updateTracked, [`tasks/todo/${legacy}`]);
  assert.deepEqual(plan.trackedAtHead, [`tasks/todo/${legacy}`]);
  assert.ok(!JSON.stringify(plan).includes('T-1.1-ab'));
});

test('unborn HEAD and a newly untracked task are handled without inventing predecessor paths', () => {
  const dir = repo(false);
  move(dir, 'todo', 'done');
  const plan = taskPaths(dir, ID);
  assert.equal(plan.head, null);
  assert.deepEqual(plan.updateTracked, []);
  assert.deepEqual(plan.trackedAtHead, []);
  stage(dir, plan);
  assert.equal(git(dir, ['diff', '--cached', '--name-only']), `tasks/done/${NAME}`);
});

test('duplicate live records, folder mismatch and missing/invalid IDs fail without repair', () => {
  const duplicate = repo();
  fs.writeFileSync(path.join(duplicate, 'tasks/review', NAME), task(ID, 'review'));
  assert.throws(() => taskPaths(duplicate, ID), /found 2/);
  const mismatch = repo();
  fs.writeFileSync(path.join(mismatch, 'tasks/todo', NAME), task(ID, 'done'));
  assert.throws(() => taskPaths(mismatch, ID), /status and task folder disagree/);
  assert.throws(() => taskPaths(mismatch, 'T-99-a'), /found 0/);
  assert.throws(() => taskPaths(mismatch, '../../outside'), /Usage:/);
});

test('a current path cannot replace tracked content belonging to another task ID', () => {
  const dir = repo();
  fs.writeFileSync(path.join(dir, 'tasks/todo', NAME), task('T-9-a', 'todo'));
  assert.throws(() => taskPaths(dir, 'T-9-a'), /different or invalid task ID/);
  git(dir, ['--literal-pathspecs', 'add', '--', `tasks/todo/${NAME}`]);
  assert.throws(() => taskPaths(dir, 'T-9-a'), /different or invalid task ID/, 'HEAD ownership still protects an already-staged replacement');
});

test('a reused tracked predecessor cannot stage another task as part of the original move', () => {
  const dir = repo();
  move(dir, 'todo', 'done');
  fs.writeFileSync(path.join(dir, 'tasks/todo', NAME), task('T-9-a', 'todo'));
  const before = fs.readFileSync(path.join(dir, '.git/index'));
  assert.throws(() => taskPaths(dir, ID), /tracked predecessor is occupied/);
  assert.deepEqual(fs.readFileSync(path.join(dir, '.git/index')), before);
  assert.ok(fs.readFileSync(path.join(dir, 'tasks/todo', NAME), 'utf8').includes('id: T-9-a'));
});

test('no-Git and invalid CLI options fail visibly; JSON CLI resolution remains read-only', () => {
  const noGit = path.join(root, 'no-git');
  fs.mkdirSync(noGit);
  assert.throws(() => taskPaths(noGit, ID), /requires a Git repository/);
  const dir = repo();
  const before = fs.readFileSync(path.join(dir, '.git/index'));
  const result = JSON.parse(execFileSync(process.execPath, [boardScript, 'task-paths', ID], {cwd:dir, encoding:'utf8'}));
  assert.equal(result.currentPath, `tasks/todo/${NAME}`);
  for (const option of [['--json'], ['--worktree', 'session-1'], ['--worktree']]) {
    const failed = spawnSync(process.execPath, [boardScript, 'task-paths', ID, ...option], {cwd:dir, encoding:'utf8'});
    assert.equal(failed.status, 1);
    assert.ok(failed.stderr.includes('Usage:'));
  }
  assert.deepEqual(fs.readFileSync(path.join(dir, '.git/index')), before);
});

test('tracked lookup ignores color settings and does not trim blob frontmatter into validity', () => {
  const dir = repo();
  git(dir, ['config', 'color.grep', 'always']);
  fs.writeFileSync(path.join(dir, 'tasks/todo/invalid-old.md'), '\n' + task(ID, 'todo'));
  git(dir, ['add', '--', 'tasks/todo/invalid-old.md']);
  git(dir, ['commit', '-qm', 'seed invalid blob with incidental ID']);
  fs.renameSync(path.join(dir, 'tasks/todo/invalid-old.md'), path.join(dir, 'withheld-invalid.md'));
  const plan = taskPaths(dir, ID);
  assert.deepEqual(plan.updateTracked, [`tasks/todo/${NAME}`]);
  assert.deepEqual(plan.trackedAtHead, [`tasks/todo/${NAME}`]);
});

for (const host of ['claude','codex','cursor']) {
  test(`install ${host} coordinator instructions and tracked-path CLI`, () => {
    const dir = repo();
    const args = [cli, 'init', dir];
    if (host !== 'claude') args.push(`--agent=${host}`);
    execFileSync(process.execPath, args, {stdio:['ignore','pipe','pipe']});
    const finalization = fs.readFileSync(path.join(dir, '.claude/harness/finalization.md'), 'utf8');
    assert.ok(finalization.includes('main session owns'));
    assert.ok(finalization.includes('Reconcile shared project records across runs'));
    assert.ok(finalization.includes('documents/notes.md'));
    assert.ok(finalization.includes('chore: reconcile workflow records'));
    assert.ok(finalization.includes('leave the index unchanged'));
    const command = host === 'claude' ? '.claude/commands/next.md' : '.agents/skills/next/SKILL.md';
    const next = fs.readFileSync(path.join(dir, command), 'utf8');
    assert.ok(next.includes('task-paths <id>') && next.includes('finalization.md'));
    assert.ok(next.includes('even if no task is ready'));
    const roles = fs.readFileSync(path.join(dir, '.claude/harness/role-runs.md'), 'utf8');
    assert.ok(roles.includes('even for an empty queue') && roles.includes('after each handoff'));
    // Cursor deliberately omits /auto; shared coordinator instructions still ship.
    if (host !== 'cursor') {
      const autoPath = host === 'claude' ? '.claude/commands/auto.md' : '.agents/skills/auto/SKILL.md';
      assert.ok(fs.readFileSync(path.join(dir, autoPath), 'utf8').includes('also reconcile at batch stop'));
    }
    const result = JSON.parse(execFileSync(process.execPath, [path.join(dir, '.claude/harness/board.js'), 'task-paths', ID], {cwd:dir, encoding:'utf8'}));
    assert.equal(result.currentPath, `tasks/todo/${NAME}`);
  });
}

for (const fullName of ['false', 'true']) test(`a project in a subfolder of the repository resolves and stages tracked task moves (grep.fullName=${fullName})`, () => {
  const top = path.join(root, `case-${++counter}`);
  const dir = path.join(top, 'app');
  fs.mkdirSync(top);
  git(top, ['init', '-q']);
  git(top, ['config', 'grep.fullName', fullName]);
  for (const status of ['todo','doing','review','done','blocked']) fs.mkdirSync(path.join(dir, 'tasks', status), {recursive:true});
  fs.writeFileSync(path.join(dir, 'tasks/todo', NAME), task(ID, 'todo'));
  git(top, ['--literal-pathspecs', 'add', '--', `app/tasks/todo/${NAME}`]);
  git(top, ['commit', '-qm', 'fixture baseline']);
  move(dir, 'todo', 'done');
  const plan = taskPaths(dir, ID);
  assert.equal(plan.currentPath, `tasks/done/${NAME}`);
  assert.deepEqual(plan.updateTracked, [`tasks/todo/${NAME}`]);
  assert.deepEqual(plan.trackedAtHead, [`tasks/todo/${NAME}`]);
  stage(dir, plan);
  const staged = git(top, ['diff', '--cached', '--no-renames', '--name-status']).split('\n').sort();
  assert.deepEqual(staged, [`A\tapp/tasks/done/${NAME}`, `D\tapp/tasks/todo/${NAME}`]);
});
