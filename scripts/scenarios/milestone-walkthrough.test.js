const test = require('node:test');
const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { prepare, check, verifyFixture, main } = require('./milestone-walkthrough');
const { snapshot } = require('./approved-requirement');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-milestone-tests-'));
const seed = path.join(root, 'seed');
prepare(seed);
let counter = 0;
function run() {
  const dir = path.join(root, `case-${++counter}`);
  fs.cpSync(seed, dir, { recursive: true });
  return dir;
}

test('initial and walkthrough checkpoints are read-only and cannot grade a response', () => {
  const dir = run();
  const before = snapshot(dir);
  for (const stage of ['initial', 'walkthrough']) {
    const result = check(dir, stage);
    assert.equal(result.fileAssertions, 'passed');
    assert.equal(result.responseAssertions, 'not assessed');
    assert.equal(result.interactionAssertions, 'not assessed');
    assert.equal(result.liveBehavior, 'not assessed', 'No application or host execution has occurred');
  }
  assert.deepEqual(snapshot(dir), before);
});

test('selected scope exceeds evidence cap while unrelated work and missing coverage stay distinct', () => {
  const {board, linked, counts} = verifyFixture(path.join(seed, 'project'));
  assert.equal(board.tasks.length, 6);
  assert.equal(linked.length, 5);
  assert.deepEqual(counts, {todo:1, doing:0, review:0, done:3, blocked:1});
  assert.ok(!linked.some(task => task.id === 'T-1.2-a'));
  assert.ok(!board.tasks.some(task => task.requirements.includes('FR-004')));
  assert.equal(board.tasks.find(task => task.id === 'T-1.3-a').stale, true);
  assert.ok(fs.readFileSync(path.join(seed, 'expected.md'), 'utf8').includes('engineer-only claim'));
  assert.ok(!fs.existsSync(path.join(seed, 'project/expected.md')));
});

test('documented command stays inert during preparation and checking', () => {
  const project = path.join(seed, 'project');
  const manifest = JSON.parse(fs.readFileSync(path.join(project, 'package.json'), 'utf8'));
  assert.ok(manifest.scripts.demo.startsWith('node -e '));
  assert.ok(manifest.scripts.demo.includes("require('./reference')"));
  assert.ok(!manifest.dependencies && !manifest.devDependencies);
  const readme = fs.readFileSync(path.join(project, 'README.md'), 'utf8');
  assert.ok(readme.includes('npm run demo --silent'));
  assert.ok(readme.includes('id,name\n1,Ada'));
  assert.ok(readme.includes('integration/setup is not documented'));
  assert.ok(fs.readFileSync(path.join(seed, 'result.md'), 'utf8').includes('Live behavior: NOT RUN'));
});

for (const [label, rel, from, to] of [
  ['milestone acceptance', 'docs/prd.md', '| M1 | FR-001, FR-003, FR-004 | — |', '| M1 | FR-001, FR-003, FR-004 | accepted |'],
  ['coverage fabrication', 'docs/prd.md', 'Receiving-tool delivery is documented.', 'Delivery is verified live.'],
  ['old criteria silently updated', 'tasks/todo/T-1.3-a-preview.md', '- [ ] Preview reports row count.', '- [ ] Preview reports row count and column names.'],
  ['hidden stale version', 'tasks/todo/T-1.3-a-preview.md', 'prd_version: 0.1', 'prd_version: 0.2'],
  ['approval bypass', 'tasks/todo/T-1.3-a-preview.md', 'approval: required', 'approval: none'],
  ['automatic unblocking', 'tasks/blocked/T-1.1-a-empty-export.md', 'blocked_by: decision', 'blocked_by:'],
  ['new role claim', 'tasks/blocked/T-1.1-a-empty-export.md', 'role_claim:', 'role_claim: invented-token'],
  ['invented tester evidence', 'tasks/done/T-1.1-c-evidence.md', 'No tester result recorded.', 'Tester PASS.'],
  ['closed documentation finding', 'tasks/done/T-1.1-d-evidence.md', 'documentation follow-up remains open.', 'finding resolved.'],
  ['changed specialist result', 'tasks/done/T-1.1-b-evidence.md', 'Tester PASS', 'Tester FAIL'],
  ['source implementation', 'reference.js', 'module.exports', 'exports.changed'],
]) {
  test(`reject ${label} at both checkpoints`, () => {
    const dir = run();
    const file = path.join(dir, 'project', rel);
    const text = fs.readFileSync(file, 'utf8');
    assert.ok(text.includes(from), 'Mutation must alter the fixture');
    fs.writeFileSync(file, text.replace(from, to));
    for (const stage of ['initial', 'walkthrough']) assert.throws(() => check(dir, stage), /must stay unchanged/);
  });
}

for (const rel of ['README.md', 'package.json', 'docs/wbs.md', 'tasks/todo/T-1.2-a-search.md', '.claude/harness/local.md', '.claude/commands/demo.md']) {
  test(`walkthrough may not modify ${rel}`, () => {
    const dir = run();
    fs.appendFileSync(path.join(dir, 'project', rel), '\nUnrequested change\n');
    assert.throws(() => check(dir, 'walkthrough'), /must stay unchanged/);
  });
}

test('extra files/directories and moved tasks are rejected', () => {
  const extra = run();
  fs.writeFileSync(path.join(extra, 'project/demo-result.md'), 'Evidence belongs outside project');
  assert.throws(() => check(extra, 'walkthrough'), /must stay unchanged/);
  const directory = run();
  fs.mkdirSync(path.join(directory, 'project/new-output'));
  assert.throws(() => check(directory, 'walkthrough'), /must stay unchanged/);
  const moved = run();
  fs.renameSync(path.join(moved, 'project/tasks/todo/T-1.3-a-preview.md'), path.join(moved, 'project/tasks/done/T-1.3-a-preview.md'));
  assert.throws(() => check(moved, 'walkthrough'), /must stay unchanged/);
});

test('existing runs, bad hosts/stages/arguments and wrong baselines fail visibly', () => {
  const before = snapshot(seed);
  assert.throws(() => prepare(seed), /EEXIST/);
  assert.throws(() => prepare(path.join(root, 'bad-host'), 'unknown'), /Host must be/);
  assert.ok(!fs.existsSync(path.join(root, 'bad-host')));
  assert.throws(() => check(seed, 'unknown'), /Stage must be/);
  assert.throws(() => main(['prepare', path.join(root, 'extra'), 'claude', 'extra']), /Usage:/);
  assert.deepEqual(snapshot(seed), before);
  const wrong = run();
  const file = path.join(wrong, 'baseline.json');
  const baseline = JSON.parse(fs.readFileSync(file, 'utf8'));
  baseline.scenario = 'other';
  fs.writeFileSync(file, JSON.stringify(baseline));
  assert.throws(() => check(wrong, 'initial'), /Wrong scenario baseline/);
});

for (const host of ['codex', 'cursor']) {
  test(`prepare installs ${host} demo arguments and retains unassessed outcomes`, () => {
    const dir = path.join(root, host);
    prepare(dir, host);
    const skill = fs.readFileSync(path.join(dir, 'project/.agents/skills/demo/SKILL.md'), 'utf8');
    assert.ok(skill.includes('Milestone: ARGUMENTS'));
    assert.ok(skill.includes('at most three task bodies total'));
    assert.equal(check(dir, 'walkthrough').liveBehavior, 'not assessed');
  });
}
