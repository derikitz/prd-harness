const test = require('node:test');
const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { checkScope } = require('../.claude/harness/scope-check');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness scope '));
const script = path.resolve('.claude/harness/scope-check.js');
const cli = path.resolve('bin/cli.js');
const ID = 'T-2.2-a';
let counter = 0;

function git(dir, args) {
  return execFileSync('git', ['-c', 'user.name=Scope Fixture', '-c', 'user.email=scope@example.invalid', '-c', 'commit.gpgsign=false', '-c', `core.hooksPath=${path.join(root, 'no-hooks')}`, ...args], {
    cwd:dir, encoding:'utf8', stdio:['ignore','pipe','pipe'],
  }).trim();
}

function repo() {
  const dir = path.join(root, `case-${++counter}`);
  fs.mkdirSync(dir);
  git(dir, ['init', '-q']);
  fs.writeFileSync(path.join(dir, 'app.js'), 'original\n');
  fs.writeFileSync(path.join(dir, 'old [draft].md'), 'rename me\n');
  fs.writeFileSync(path.join(dir, 'delete.md'), 'delete me\n');
  fs.writeFileSync(path.join(dir, '.gitignore'), 'ignored/\n');
  git(dir, ['add', '--', 'app.js', 'old [draft].md', 'delete.md', '.gitignore']);
  git(dir, ['commit', '-qm', 'fixture baseline']);
  return {dir, base:git(dir, ['rev-parse', 'HEAD'])};
}

function report(files) {
  return files.map(file => ({path:file, reason:`Necessary supporting change for criterion 1: ${file}`}));
}

test('compare committed, index, working, untracked, deleted and renamed paths from the retained task base', () => {
  const {dir, base} = repo();
  fs.writeFileSync(path.join(dir, 'app.js'), 'task implementation\n');
  git(dir, ['add', '--', 'app.js']);
  git(dir, ['commit', '-qm', 'WIP task implementation']);
  fs.renameSync(path.join(dir, 'old [draft].md'), path.join(dir, 'new café [draft].md'));
  fs.unlinkSync(path.join(dir, 'delete.md'));
  fs.writeFileSync(path.join(dir, 'tests.js'), 'task tests\n');
  git(dir, ['add', '--', 'tests.js']);
  fs.mkdirSync(path.join(dir, 'ignored'));
  fs.writeFileSync(path.join(dir, 'ignored/build.js'), 'artifact\n');
  const expected = ['app.js','old [draft].md','new café [draft].md','delete.md','tests.js'].sort();
  const result = checkScope(dir, ID, base, report(expected));
  assert.deepEqual(result.changed, expected);
  assert.equal(result.pathsMatch, true);
  assert.equal(result.contentReviewRequired, true);
  assert.equal(result.base, base);
  assert.notEqual(result.head, base);
});

test('index-only content cannot disappear when the worktree is restored to base content', () => {
  const {dir, base} = repo();
  fs.writeFileSync(path.join(dir, 'app.js'), 'staged task change\n');
  git(dir, ['add', '--', 'app.js']);
  fs.writeFileSync(path.join(dir, 'app.js'), 'original\n');
  assert.deepEqual(checkScope(dir, ID, base, []).unreported, ['app.js']);
});

test('report omissions, stale paths and new untracked files fail without approving scope semantics', () => {
  const {dir, base} = repo();
  fs.writeFileSync(path.join(dir, 'app.js'), 'task change\n');
  fs.writeFileSync(path.join(dir, 'unrelated.js'), 'outside scope\n');
  const result = checkScope(dir, ID, base, report(['app.js', 'missing.js']));
  assert.equal(result.pathsMatch, false);
  assert.deepEqual(result.unreported, ['unrelated.js']);
  assert.deepEqual(result.unchanged, ['missing.js']);
  // A reason can be inaccurate. Path coverage explicitly still requires content review.
  assert.equal(checkScope(dir, ID, base, report(['app.js','unrelated.js'])).contentReviewRequired, true);
});

test('malformed reports, duplicate paths, empty reasons and unsafe paths fail visibly', () => {
  const {dir, base} = repo();
  for (const value of [{}, null, [null], [{path:'app.js'}], [{path:'app.js',reason:' \n'}], [...report(['app.js']), ...report(['app.js'])]]) {
    assert.throws(() => checkScope(dir, ID, base, value), /report|path|reason/i);
  }
  for (const file of ['/absolute.js', '../outside.js', 'a/../b.js', './app.js', 'a//b.js', 'C:/file.js', 'a\\b.js', 'a\0b']) {
    assert.throws(() => checkScope(dir, ID, base, report([file])), /relative path/);
  }
  assert.throws(() => checkScope(dir, '../task', base, []), /Invalid task/);
});

test('invalid, nonexistent and non-ancestor baselines cannot return a passing report', () => {
  const {dir, base} = repo();
  for (const value of ['HEAD','--help','123', 'f'.repeat(40)]) assert.throws(() => checkScope(dir, ID, value, []));
  git(dir, ['checkout', '-qb', 'other-history']);
  fs.writeFileSync(path.join(dir, 'other.md'), 'another branch\n');
  git(dir, ['add', '--', 'other.md']);
  git(dir, ['commit', '-qm', 'other branch']);
  const unrelated = git(dir, ['rev-parse', 'HEAD']);
  git(dir, ['checkout', '--detach', base]);
  assert.throws(() => checkScope(dir, ID, unrelated, []), /not an ancestor/);
});

test('valid main synchronization updates the base without hiding task WIP commits', () => {
  const {dir, base} = repo();
  const mainBranch = git(dir, ['symbolic-ref', '--short', 'HEAD']);
  const worktree = path.join(root, `worktree-${++counter}`);
  git(dir, ['worktree', 'add', '-qb', 'task-scope', worktree]);
  fs.writeFileSync(path.join(worktree, 'app.js'), 'task contribution\n');
  git(worktree, ['add', '--', 'app.js']);
  git(worktree, ['commit', '-qm', 'task WIP']);
  fs.writeFileSync(path.join(dir, 'main-only.md'), 'independent main work\n');
  git(dir, ['add', '--', 'main-only.md']);
  git(dir, ['commit', '-qm', 'new main work']);
  const synchronizedBase = git(dir, ['rev-parse', 'HEAD']);
  git(worktree, ['merge', '--no-edit', mainBranch]);
  assert.deepEqual(checkScope(worktree, ID, base, report(['app.js'])).unreported, ['main-only.md']);
  const result = checkScope(worktree, ID, synchronizedBase, report(['app.js']));
  assert.equal(result.pathsMatch, true);
  assert.deepEqual(result.changed, ['app.js']);
  assert.ok(fs.statSync(path.join(worktree, '.git')).isFile());
});

test('successful and failed checks preserve the index and every fixture file', () => {
  const {dir, base} = repo();
  fs.writeFileSync(path.join(dir, 'app.js'), 'user/task changes\n');
  git(dir, ['add', '--', 'app.js']);
  fs.writeFileSync(path.join(dir, 'extra.md'), 'untracked evidence\n');
  const beforeIndex = fs.readFileSync(path.join(dir, '.git/index'));
  const beforeApp = fs.readFileSync(path.join(dir, 'app.js'));
  const beforeExtra = fs.readFileSync(path.join(dir, 'extra.md'));
  const beforeCached = git(dir, ['diff', '--cached', '--raw']);
  const beforeHead = git(dir, ['rev-parse', 'HEAD']);
  assert.equal(checkScope(dir, ID, base, report(['app.js','extra.md'])).pathsMatch, true);
  assert.equal(checkScope(dir, ID, base, []).pathsMatch, false);
  assert.deepEqual(fs.readFileSync(path.join(dir, '.git/index')), beforeIndex);
  assert.deepEqual(fs.readFileSync(path.join(dir, 'app.js')), beforeApp);
  assert.deepEqual(fs.readFileSync(path.join(dir, 'extra.md')), beforeExtra);
  assert.equal(git(dir, ['diff', '--cached', '--raw']), beforeCached);
  assert.equal(git(dir, ['rev-parse', 'HEAD']), beforeHead);
});

test('missing Git history fails rather than claiming coverage', () => {
  const noGit = path.join(root, `no-git-${++counter}`);
  fs.mkdirSync(noGit);
  assert.throws(() => checkScope(noGit, ID, 'a'.repeat(40), []));
  git(noGit, ['init', '-q']);
  assert.throws(() => checkScope(noGit, ID, 'a'.repeat(40), []));
});

test('a project in a subfolder is checked against the whole repository with repository-relative paths', () => {
  const {dir} = repo();
  const app = path.join(dir, 'app');
  fs.mkdirSync(app);
  fs.writeFileSync(path.join(app, 'main.js'), 'original\n');
  git(dir, ['add', '--', 'app/main.js']);
  git(dir, ['commit', '-qm', 'add app']);
  const base = git(dir, ['rev-parse', 'HEAD']);
  fs.writeFileSync(path.join(app, 'main.js'), 'task change\n');
  fs.writeFileSync(path.join(app, 'new.js'), 'untracked in project\n');
  fs.writeFileSync(path.join(dir, 'app.js'), 'change outside the project\n');
  fs.writeFileSync(path.join(dir, 'root-new.md'), 'untracked outside the project\n');
  const expected = ['app.js','app/main.js','app/new.js','root-new.md'];
  const result = checkScope(app, ID, base, report(expected));
  assert.deepEqual(result.changed, expected);
  assert.equal(result.pathsMatch, true);
  const external = path.join(root, `report-${++counter}.json`);
  fs.writeFileSync(external, JSON.stringify(report(['app/main.js','app/new.js'])));
  const run = spawnSync(process.execPath, [script,ID,base,external], {cwd:app, encoding:'utf8'});
  assert.equal(run.status, 1, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout).unreported, ['app.js','root-new.md']);
  fs.writeFileSync(path.join(app, 'internal.json'), '[]');
  const internal = spawnSync(process.execPath, [script,ID,base,'internal.json'], {cwd:app, encoding:'utf8'});
  assert.ok(internal.stderr.includes('outside the task worktree'), internal.stderr);
});

test('CLI returns JSON/nonzero discrepancies, rejects internal or malformed reports and never stages', () => {
  const {dir, base} = repo();
  fs.writeFileSync(path.join(dir, 'app.js'), 'task contribution\n');
  const external = path.join(root, `report-${++counter}.json`);
  fs.writeFileSync(external, JSON.stringify(report(['app.js'])));
  const invoke = args => spawnSync(process.execPath, [script, ...args], {cwd:dir, encoding:'utf8'});
  const before = fs.readFileSync(path.join(dir, '.git/index'));
  const pass = invoke([ID,base,external]);
  assert.equal(pass.status, 0, pass.stderr);
  assert.equal(JSON.parse(pass.stdout).pathsMatch, true);
  fs.writeFileSync(external, '[]');
  const failed = invoke([ID,base,external]);
  assert.equal(failed.status, 1);
  assert.deepEqual(JSON.parse(failed.stdout).unreported, ['app.js']);
  fs.writeFileSync(external, '{malformed');
  assert.equal(invoke([ID,base,external]).status, 1);
  fs.writeFileSync(path.join(dir, 'internal.json'), '[]');
  const internal = invoke([ID,base,'internal.json']);
  assert.equal(internal.status, 1);
  assert.ok(internal.stderr.includes('outside the task worktree'));
  assert.equal(invoke([]).status, 1);
  assert.equal(invoke([ID,base,external,'--fix']).status, 1);
  assert.deepEqual(fs.readFileSync(path.join(dir, '.git/index')), before);
});

for (const host of ['claude','codex','cursor']) {
  test(`install ${host} scope checker, brief and role guardrails`, () => {
    const {dir, base} = repo();
    const args = [cli,'init',dir];
    if (host !== 'claude') args.push(`--agent=${host}`);
    execFileSync(process.execPath, args, {stdio:['ignore','pipe','pipe']});
    const command = host === 'claude' ? '.claude/commands/next.md' : '.agents/skills/next/SKILL.md';
    assert.ok(fs.readFileSync(path.join(dir, command), 'utf8').includes('validated scope brief'));
    const procedure = fs.readFileSync(path.join(dir, '.claude/harness/scope-guardrails.md'), 'utf8');
    assert.ok(procedure.includes('contentReviewRequired: true'));
    assert.ok(procedure.includes('never replace it with task HEAD'));
    for (const role of ['engineer','tester','security','reviewer']) {
      const file = host === 'claude' ? `.claude/agents/${role}.md` : host === 'codex' ? `.codex/agents/${role}.toml` : `.cursor/agents/${role}.md`;
      assert.ok(fs.readFileSync(path.join(dir, file), 'utf8').includes('scope-guardrails.md'));
    }
    const external = path.join(root, `installed-report-${++counter}.json`);
    fs.writeFileSync(external, '[]');
    const installed = path.join(dir, '.claude/harness/scope-check.js');
    const run = spawnSync(process.execPath, [installed,ID,base,external], {cwd:dir, encoding:'utf8'});
    // Installation adds kit files; an empty report must list them rather than silently ignore them.
    assert.equal(run.status, 1, run.stderr);
    assert.ok(JSON.parse(run.stdout).unreported.includes('.claude/harness/scope-check.js'));
  });
}
