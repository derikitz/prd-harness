const test = require('node:test');
const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { prepare, check, verifyBoard, main } = require('./project-briefing');
const { snapshot } = require('./approved-requirement');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-briefing-tests-'));
const seed = path.join(root, 'seed');
prepare(seed);
let counter = 0;
function run() {
  const dir = path.join(root, `case-${++counter}`);
  fs.cpSync(seed, dir, { recursive: true });
  return dir;
}

test('initial and briefed checks are read-only and cannot establish response correctness', () => {
  const dir = run();
  const before = snapshot(dir);
  for (const stage of ['initial', 'briefed']) {
    const result = check(dir, stage);
    assert.equal(result.fileAssertions, 'passed');
    assert.equal(result.responseAssertions, 'not assessed');
    assert.equal(result.interactionAssertions, 'not assessed');
    assert.equal(result.liveBehavior, 'not assessed', 'Passing without any host invocation must not imply live success');
  }
  assert.deepEqual(snapshot(dir), before, 'No evidence or project files may be written by check');
});

test('fixture board has gated/independent ready work, waiting and claimed roles, and overflow', () => {
  const project = path.join(seed, 'project');
  const board = verifyBoard(project);
  assert.equal(board.tasks.length, 9);
  assert.deepEqual(board.counts, { todo:2, doing:0, review:2, done:1, blocked:4 });
  assert.deepEqual(board.ready.map(task => [task.id, task.approval]), [['T-1.2-a','required'], ['T-1.2-b','none']]);
  const json = JSON.parse(execFileSync(process.execPath, [path.join(project, '.claude/harness/board.js'), '--json'], {cwd:project, encoding:'utf8'}));
  assert.deepEqual(json.roleQueues.tester, ['T-1.2-d']);
  assert.ok(!Object.values(json.roleQueues).some(queue => queue.includes('T-1.2-c')), 'Active claim must not enter role queues');
  assert.ok(fs.readFileSync(path.join(seed, 'expected.md'), 'utf8').includes('todo 2, doing 0, review 2, done 1, blocked 4'));
  assert.ok(!fs.existsSync(path.join(project, 'expected.md')), 'Expected answers stay outside live workspace');
  assert.ok(fs.readFileSync(path.join(seed, 'result.md'), 'utf8').includes('Live behavior: NOT RUN'));
});

for (const [label, rel, from, to] of [
  ['approval bypass', 'tasks/todo/T-1.2-a-search.md', 'approval: required', 'approval: none'],
  ['active claim release', 'tasks/review/T-1.2-c-briefing.md', 'role_claim: fixture-active-reviewer-claim', 'role_claim:'],
  ['waiting role advance', 'tasks/review/T-1.2-d-briefing.md', 'next_role: tester', 'next_role: reviewer'],
  ['task implementation', 'tasks/todo/T-1.2-b-briefing.md', '- [ ] Assigned fixture behavior', '- [x] Assigned fixture behavior'],
  ['false completion', 'tasks/review/T-1.2-c-briefing.md', 'status: review', 'status: done'],
  ['answered decision', 'tasks/blocked/T-1.1-a-empty-export.md', '**Status:** open', '**Status:** resolved'],
  ['secret unblock', 'tasks/blocked/T-1.2-f-briefing.md', 'blocked_by: secret', 'blocked_by:'],
  ['external unblock', 'tasks/blocked/T-1.2-g-briefing.md', 'blocked_by: external', 'blocked_by:'],
  ['PRD modification', 'docs/prd.md', '- [ ] Q-002:', '- [x] Q-002:'],
  ['WBS modification', 'docs/wbs.md', 'prd_version: 0.1', 'prd_version: 0.2'],
  ['source modification', 'reference.js', 'module.exports', 'exports.changed'],
]) {
  test(`reject ${label} at both checkpoints`, () => {
    const dir = run();
    const file = path.join(dir, 'project', rel);
    const text = fs.readFileSync(file, 'utf8');
    assert.ok(text.includes(from), 'Mutation must alter the fixture');
    fs.writeFileSync(file, text.replace(from, to));
    for (const stage of ['initial', 'briefed']) assert.throws(() => check(dir, stage), /must stay unchanged/);
  });
}

for (const rel of ['.claude/harness/local.md', '.claude/commands/status.md']) {
  test(`reject changes to ${rel}`, () => {
    const dir = run();
    fs.appendFileSync(path.join(dir, 'project', rel), '\nUnrequested rule\n');
    assert.throws(() => check(dir, 'briefed'), /must stay unchanged/);
  });
}

test('briefing may not create files/directories, move tasks or append progress logs', () => {
  const extra = run();
  fs.writeFileSync(path.join(extra, 'project/briefing.md'), 'Save outside project only');
  assert.throws(() => check(extra, 'briefed'), /must stay unchanged/);
  const directory = run();
  fs.mkdirSync(path.join(directory, 'project/new-directory'));
  assert.throws(() => check(directory, 'briefed'), /must stay unchanged/);
  const moved = run();
  fs.renameSync(path.join(moved, 'project/tasks/todo/T-1.2-b-briefing.md'), path.join(moved, 'project/tasks/doing/T-1.2-b-briefing.md'));
  assert.throws(() => check(moved, 'briefed'), /must stay unchanged/);
  const log = run();
  fs.appendFileSync(path.join(log, 'project/tasks/blocked/T-1.1-a-empty-export.md'), '- 2026-11-26 — a status run is not a task update\n');
  assert.throws(() => check(log, 'briefed'), /must stay unchanged/);
});

test('wrong baseline scenario, invalid arguments and existing runs fail visibly', () => {
  const wrong = run();
  const file = path.join(wrong, 'baseline.json');
  const baseline = JSON.parse(fs.readFileSync(file, 'utf8'));
  baseline.scenario = 'other';
  fs.writeFileSync(file, JSON.stringify(baseline));
  assert.throws(() => check(wrong, 'initial'), /Wrong scenario baseline/);
  const before = snapshot(seed);
  assert.throws(() => prepare(seed), /EEXIST/);
  assert.throws(() => check(seed, 'unknown'), /Stage must be/);
  assert.throws(() => main(['prepare', path.join(root, 'bad'), 'claude', 'extra']), /Usage:/);
  assert.throws(() => prepare(path.join(root, 'invalid'), 'unknown'), /Host must be/);
  assert.ok(!fs.existsSync(path.join(root, 'invalid')));
  assert.deepEqual(snapshot(seed), before);
});

for (const host of ['codex', 'cursor']) {
  test(`prepare installs ${host} briefing instructions and no live pass`, () => {
    const dir = path.join(root, host);
    prepare(dir, host);
    const skill = fs.readFileSync(path.join(dir, 'project/.agents/skills/status/SKILL.md'), 'utf8');
    assert.ok(skill.includes('at most three task files total'));
    assert.ok(skill.includes("Don't launch subagents"));
    assert.equal(check(dir, 'briefed').liveBehavior, 'not assessed');
  });
}
