const test = require('node:test');
const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { prepare, check, capture, main } = require('./interrupted-questions');
const { QUESTION } = require('./decision-blocker');
const { snapshot } = require('./approved-requirement');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-question-tests-'));
const seed = path.join(root, 'seed');
prepare(seed);
let counter = 0;
function run() {
  const dir = path.join(root, `case-${++counter}`);
  fs.cpSync(seed, dir, { recursive: true });
  return dir;
}

function save(dir, interrupted = true, deferDate = '2026-11-26') {
  const baseline = JSON.parse(fs.readFileSync(path.join(dir, 'baseline.json'), 'utf8'));
  let prd = baseline.prd.replace('version: 0.1', interrupted ? 'version: 0.3' : 'version: 0.2')
    .replace('updated: 2026-11-26', `updated: ${interrupted ? deferDate : '2026-11-26'}`)
    .replace('Empty-export behavior requires a user decision.', 'Empty exports contain only the id,name header.')
    .replace(`- [ ] Q-001: ${QUESTION}`, `- [x] Q-001: ${QUESTION} — 2026-11-26: Use a header-only CSV.`);
  if (interrupted) prd = prd.replace('- [ ] Q-002: Who will own the demo?', `- [ ] Q-002: Who will own the demo? — ${deferDate}: Deferred; the demo owner is away.`);
  prd += '| 2026-11-26 | 0.2 | Answer Q-001 | FR-001 |\n';
  if (interrupted) prd += `| ${deferDate} | 0.3 | Defer Q-002 | — |\n`;
  const task = baseline.task.replace('- **Status:** open', '- **Status:** resolved')
    .replace('- **Answer:** pending', '- **Answer:** 2026-11-26: Use a header-only CSV. (FR-001; PRD 0.2)')
    .replace('Left: settle empty-export policy, implement it, and run required checks later.', 'Left: reconcile FR-001 before implementation and required checks.\nNext step: /wbs then /tasks; do not resume automatically.')
    + '- 2026-11-26 — Q-001 answered: Use a header-only CSV. (FR-001; PRD 0.2)\n';
  fs.writeFileSync(path.join(dir, 'project/docs/prd.md'), prd);
  fs.writeFileSync(path.join(dir, 'project/tasks/blocked/T-1.1-a-empty-export.md'), task);
}

function mutate(dir, rel, from, to) {
  const file = path.join(dir, 'project', rel);
  const text = fs.readFileSync(file, 'utf8');
  assert.ok(text.includes(from), 'Mutation must alter the fixture');
  fs.writeFileSync(file, text.replace(from, to));
}

const PRD = 'docs/prd.md';
const TASK = 'tasks/blocked/T-1.1-a-empty-export.md';

test('initial, answered, interrupted and resumed checkpoints keep live behavior unassessed', () => {
  const dir = run();
  assert.equal(check(dir, 'initial').fileAssertions, 'passed');
  save(dir, false);
  assert.equal(check(dir, 'answered').fileAssertions, 'passed');
  save(dir);
  assert.equal(check(dir, 'interrupted').fileAssertions, 'passed');
  const before = snapshot(path.join(dir, 'project'));
  assert.equal(capture(dir).liveBehavior, 'not assessed');
  const all = snapshot(dir);
  const result = check(dir, 'resumed');
  assert.equal(result.fileAssertions, 'passed');
  assert.equal(result.interactionAssertions, 'not assessed');
  assert.equal(result.liveBehavior, 'not assessed');
  assert.deepEqual(snapshot(path.join(dir, 'project')), before);
  assert.deepEqual(snapshot(dir), all, 'Check must not write evidence or checkpoint files');
});

test('capture requires valid interrupted state, refuses overwrite, and never changes project', () => {
  const dir = run();
  assert.throws(() => capture(dir));
  assert.ok(!fs.existsSync(path.join(dir, 'interrupted.json')));
  save(dir, false);
  assert.throws(() => capture(dir));
  save(dir);
  capture(dir);
  const before = fs.readFileSync(path.join(dir, 'interrupted.json'));
  assert.throws(() => capture(dir), /EEXIST/);
  assert.deepEqual(fs.readFileSync(path.join(dir, 'interrupted.json')), before);
});

test('resumed state requires capture and rejects even another otherwise-valid saved state', () => {
  const dir = run();
  save(dir);
  assert.throws(() => check(dir, 'resumed'), /ENOENT/);
  capture(dir);
  save(dir, true, '2026-11-27');
  assert.equal(check(dir, 'interrupted').fileAssertions, 'passed');
  assert.throws(() => check(dir, 'resumed'), /must not change the saved project/);
});

test('answers cannot exist at initial checkpoint and interrupted state needs the deferral', () => {
  const dir = run();
  save(dir, false);
  assert.throws(() => check(dir, 'initial'), /must stay unchanged/);
  assert.throws(() => check(dir, 'interrupted'), /Expected one entry/);
});

for (const [label, rel, from, to, error] of [
  ['reopened shared answer', PRD, '- [x] Q-001:', '- [ ] Q-001:', /Expected one entry/],
  ['completed deferral', PRD, '- [ ] Q-002:', '- [x] Q-002:', /Expected one entry/],
  ['answered skip', PRD, '- [ ] Q-003:', '- [x] Q-003:', /Preserve skipped/],
  ['answered stop', PRD, '- [ ] Q-004:', '- [x] Q-004:', /Preserve skipped/],
  ['changed prior answer', PRD, 'Synthetic records only.', 'Real accounts.', /Preserve skipped/],
  ['lost deferral reason', PRD, 'Deferred; the demo owner is away.', 'Deferred.', /canonical dated answer/],
  ['invalid date', PRD, '— 2026-11-26: Use a header-only CSV.', '— 2026-11-31: Use a header-only CSV.', /valid calendar date/],
  ['missing second version', PRD, 'version: 0.3', 'version: 0.2', /frontmatter must reflect/],
  ['hidden changed criterion', PRD, 'id,name header.', 'id header.', /Only the authorized/],
  ['deferral hiding requirement change', PRD, 'Defer Q-002 | — |', 'Defer Q-002 | FR-002 |', /not the deferral/],
  ['missing task answer', TASK, '**Answer:** 2026-11-26: Use a header-only CSV. (FR-001; PRD 0.2)', '**Answer:** pending', /Resolve only Q-001/],
  ['open task decision', TASK, '**Status:** resolved', '**Status:** open', /Resolve only Q-001/],
  ['automatic status change', TASK, 'status: blocked', 'status: todo', /Keep blocked state/],
  ['cleared blocker', TASK, 'blocked_by: decision', 'blocked_by:', /Keep blocked state/],
  ['new role claim', TASK, 'role_claim:', 'role_claim: invented-claim', /Keep blocked state/],
  ['hidden stale version', TASK, 'prd_version: 0.1', 'prd_version: 0.3', /Keep blocked state/],
  ['ticked criterion', TASK, '- [ ] The user has selected', '- [x] The user has selected', /Preserve task Acceptance Criteria/],
  ['lost finding', TASK, 'F-001 (Low): README lacks a nonempty export example; documentation follow-up remains open.', 'No findings.', /Preserve task Review/],
]) {
  test(`reject ${label}`, () => {
    const dir = run();
    save(dir);
    mutate(dir, rel, from, to);
    assert.throws(() => check(dir, 'interrupted'), error);
  });
}

test('duplicate answered entries and body metadata cannot bypass the check', () => {
  const duplicate = run();
  save(duplicate);
  mutate(duplicate, PRD, '- [x] Q-001:', `- [x] Q-001: ${QUESTION} — 2026-11-26: Use a header-only CSV.\n- [x] Q-001:`);
  assert.throws(() => check(duplicate, 'interrupted'), /Expected one entry/);
  const relocated = run();
  save(relocated);
  mutate(relocated, PRD, 'version: 0.3\n', '');
  fs.appendFileSync(path.join(relocated, 'project', PRD), 'version: 0.3\n');
  assert.throws(() => check(relocated, 'interrupted'), /frontmatter must reflect/);
});

for (const rel of ['reference.js', 'docs/wbs.md', 'tasks/todo/T-1.2-a-search.md', '.claude/harness/local.md']) {
  test(`session must not change ${rel}`, () => {
    const dir = run();
    save(dir);
    fs.appendFileSync(path.join(dir, 'project', rel), '\nUnrelated change\n');
    assert.throws(() => check(dir, 'interrupted'), /must stay unchanged/);
  });
}

test('task moves and extra project files are rejected', () => {
  const moved = run();
  save(moved);
  fs.renameSync(path.join(moved, 'project', TASK), path.join(moved, 'project/tasks/todo/T-1.1-a-empty-export.md'));
  assert.throws(() => check(moved, 'interrupted'), /No project files may move/);
  const extra = run();
  fs.writeFileSync(path.join(extra, 'project/transcript.md'), 'Outside project only');
  assert.throws(() => check(extra, 'initial'), /No project files may move/);
});

test('preparation and command guards reject invalid requests without overwriting runs', () => {
  const before = snapshot(seed);
  assert.throws(() => prepare(seed), /EEXIST/);
  assert.throws(() => prepare(path.join(root, 'invalid-host'), 'unknown'), /Host must be/);
  assert.ok(!fs.existsSync(path.join(root, 'invalid-host')));
  assert.throws(() => main(['capture', seed, 'extra']), /Usage:/);
  assert.throws(() => check(seed, 'unknown'), /Stage must be/);
  assert.deepEqual(snapshot(seed), before);
});

for (const host of ['codex', 'cursor']) {
  test(`prepare reuses ${host} installation with a shared open question`, () => {
    const dir = path.join(root, host);
    prepare(dir, host);
    const skill = fs.readFileSync(path.join(dir, 'project/.agents/skills/questions/SKILL.md'), 'utf8');
    assert.ok(skill.includes('A later invocation rebuilds the queue'));
    assert.ok(fs.readFileSync(path.join(dir, 'result.md'), 'utf8').includes('Live behavior: NOT RUN'));
    assert.equal(check(dir, 'initial').fileAssertions, 'passed');
  });
}
