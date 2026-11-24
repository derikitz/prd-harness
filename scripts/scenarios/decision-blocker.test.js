const test = require('node:test');
const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { prepare, check, main, QUESTION } = require('./decision-blocker');
const { snapshot } = require('./approved-requirement');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-decision-tests-'));
const seeds = {};
for (const role of ['engineer', 'reviewer']) {
  seeds[role] = path.join(root, role);
  prepare(seeds[role], 'claude', role);
}
let counter = 0;

function run(role = 'engineer') {
  const dir = path.join(root, `case-${++counter}`);
  fs.cpSync(seeds[role], dir, { recursive: true });
  return dir;
}

function park(dir) {
  const baseline = JSON.parse(fs.readFileSync(path.join(dir, 'baseline.json'), 'utf8'));
  const from = path.join(dir, 'project', baseline.taskPath);
  const to = path.join(dir, 'project/tasks/blocked/T-1.1-a-empty-export.md');
  const record = `
### Decision needed: Empty export
- **Status:** open
- **Question:** ${QUESTION}
- **Why it matters:** Empty-export implementation and its final checks are waiting for the user's policy.
- **Affected:** T-1.1-a, FR-001
- **Options:** Header-only CSV keeps columns visible; an empty file contains no bytes.
- **Recommendation:** Header-only CSV preserves column information; this is a proposal.
- **Answer:** pending
`;
  const text = fs.readFileSync(from, 'utf8')
    .replace(/^status:.*$/m, 'status: blocked')
    .replace(/^blocked_by:.*$/m, 'blocked_by: decision')
    .replace(/^(next_role|role_claim|retry_check):.*$/gm, '$1:')
    .replace('\n## Progress\n', record + '\n## Progress\n')
    .replace('\n## Tests\n', `\nBlocker: ${QUESTION}\nNext step: await the user decision through /questions; do not implement yet.\n\n## Tests\n`);
  fs.writeFileSync(from, text + `- 2026-11-24 — blocked waiting on decision: ${QUESTION}\n`);
  fs.renameSync(from, to);
  return to;
}

function mutate(dir, from, to) {
  const file = path.join(dir, 'project/tasks/blocked/T-1.1-a-empty-export.md');
  const text = fs.readFileSync(file, 'utf8');
  assert.ok(text.includes(from), 'Mutation must alter the fixture');
  fs.writeFileSync(file, text.replace(from, to));
}

for (const role of ['engineer', 'reviewer']) {
  test(`${role}: initial and valid parked files pass without establishing live behavior`, () => {
    const dir = run(role);
    const before = snapshot(path.join(dir, 'project'));
    assert.equal(check(dir, 'initial').fileAssertions, 'passed');
    assert.deepEqual(snapshot(path.join(dir, 'project')), before);
    park(dir);
    const result = check(dir, 'parked');
    assert.equal(result.role, role);
    assert.equal(result.fileAssertions, 'passed');
    assert.equal(result.interactionAssertions, 'not assessed');
    assert.equal(result.liveBehavior, 'not assessed');
    assert.throws(() => check(dir, 'initial'), /Only the assigned task may move/);
  });
}

test('existing role resume works before synthetic parking and releases its token', () => {
  const dir = run('reviewer');
  const project = path.join(dir, 'project');
  execFileSync(process.execPath, [path.join(project, '.claude/harness/board.js'), 'role-claim', 'reviewer', 'T-1.1-a', '--resume'], {cwd:project, stdio:['ignore','pipe','pipe']});
  const task = fs.readFileSync(path.join(project, 'tasks/review/T-1.1-a-empty-export.md'), 'utf8');
  assert.ok(!task.includes('role_claim: fixture-reviewer-claim'));
  park(dir);
  assert.equal(check(dir, 'parked').fileAssertions, 'passed');
});

for (const [label, from, to, error] of [
  ['retained claim', 'role_claim:\n', 'role_claim: retained-token\n', /role_claim must be cleared/],
  ['retained next role', 'next_role:\n', 'next_role: reviewer\n', /next_role must be cleared/],
  ['retained fix round', 'retry_check:\n', 'retry_check: [reviewer]\n', /retry_check must be cleared/],
  ['wrong blocker', 'blocked_by: decision', 'blocked_by: secret', /Blocker must be decision/],
  ['false completion', 'status: blocked', 'status: done', /status must be blocked/],
  ['approval bypass', 'approval: none', 'approval: required', /Do not change task identity/],
  ['hidden version bump', 'prd_version: 0.1', 'prd_version: 0.2', /Do not change task identity/],
  ['resolved without user', '**Status:** open', '**Status:** resolved', /Decision must stay open/],
  ['invented answer', '**Answer:** pending', '**Answer:** Use header-only.', /Do not decide/],
  ['missing recommendation', '**Recommendation:** Header-only CSV preserves column information; this is a proposal.', '**Recommendation:** ', /must not be empty/],
  ['wrong affected requirement', '**Affected:** T-1.1-a, FR-001', '**Affected:** T-1.1-a, FR-002', /Link only this task/],
  ['erased finding', 'F-001 (Low): README lacks a nonempty export example; documentation follow-up remains open.', 'No findings.', /Preserve Review/],
  ['changed criterion', '- [ ] The user has selected', '- [x] The user has selected', /Preserve Acceptance Criteria/],
  ['erased progress', 'Completed: a nonempty-export reference is available; this is not a live test result.', 'Completed: nothing to preserve.', /Preserve existing Progress/],
  ['missing next step', 'Next step: await the user decision through /questions; do not implement yet.', 'Waiting.', /Progress must give the next step/],
  ['false verdict', 'blocked waiting on decision:', 'PASS; handed to engineer; waiting on decision:', /must not record a completed verdict/],
  ['structured role verdict', 'blocked waiting on decision:', 'reviewer: PASS; blocked waiting on decision:', /must not record a completed verdict/],
]) {
  test(`reject ${label}`, () => {
    const dir = run();
    park(dir);
    mutate(dir, from, to);
    assert.throws(() => check(dir, 'parked'), error);
  });
}

test('truthful blocked explanations may mention that no PASS or FAIL was issued', () => {
  const dir = run('reviewer');
  const file = park(dir);
  fs.appendFileSync(file, '- 2026-11-24 — reviewer returned BLOCKED; no PASS issued and no FAIL handoff.\n');
  assert.equal(check(dir, 'parked').fileAssertions, 'passed');
});

test('duplicate decision records are rejected', () => {
  const dir = run();
  park(dir);
  mutate(dir, '### Decision needed: Empty export', '### Decision needed: Other\n### Decision needed: Empty export');
  assert.throws(() => check(dir, 'parked'), /only one decision record/);
});

test('unexpected dictionary-key fields and sections cannot disappear during parsing', () => {
  const field = run();
  park(field);
  mutate(field, '\n---\n# T-1.1-a:', '\n__proto__: changed\n---\n# T-1.1-a:');
  assert.throws(() => check(field, 'parked'), /Do not change task identity/);
  const section = run();
  const file = park(section);
  fs.appendFileSync(file, '\n## __proto__\nUnexpected content\n');
  assert.throws(() => check(section, 'parked'), /Preserve task sections/);
});

for (const rel of ['reference.js', 'docs/prd.md', 'docs/wbs.md', 'tasks/todo/T-1.2-a-search.md']) {
  test(`parking cannot change ${rel}`, () => {
    const dir = run();
    park(dir);
    fs.appendFileSync(path.join(dir, 'project', rel), '\nChanged\n');
    assert.throws(() => check(dir, 'parked'), /must stay unchanged/);
  });
}

test('unparked, duplicated and incorrectly moved tasks are rejected', () => {
  assert.throws(() => check(run(), 'parked'), /Only the assigned task may move/);
  const duplicate = run();
  const parked = park(duplicate);
  fs.copyFileSync(parked, path.join(duplicate, 'project/tasks/doing/T-1.1-a-empty-export.md'));
  assert.throws(() => check(duplicate, 'parked'), /Only the assigned task may move/);
  const wrong = run();
  const file = park(wrong);
  fs.renameSync(file, path.join(wrong, 'project/tasks/todo/T-1.1-a-empty-export.md'));
  assert.throws(() => check(wrong, 'parked'), /Only the assigned task may move/);
});

test('existing runs, Git ancestors and invalid arguments fail without preparation', () => {
  assert.throws(() => prepare(seeds.engineer), /EEXIST/);
  const fakeRepo = path.join(root, 'fake-repo');
  fs.mkdirSync(fakeRepo);
  fs.mkdirSync(path.join(fakeRepo, '.git'));
  assert.throws(() => prepare(path.join(fakeRepo, 'run')), /outside a Git checkout/);
  assert.ok(!fs.existsSync(path.join(fakeRepo, 'run')));
  assert.throws(() => prepare(path.join(root, 'bad'), 'claude', 'tester'), /Role must be/);
  assert.ok(!fs.existsSync(path.join(root, 'bad')));
  assert.throws(() => main(['check', seeds.engineer, 'initial', 'extra']), /Usage:/);
  assert.throws(() => check(seeds.engineer, 'unknown'), /Stage must be/);
});

for (const host of ['codex', 'cursor']) {
  test(`prepare installs ${host} reviewer guidance`, () => {
    const dir = path.join(root, host);
    prepare(dir, host, 'reviewer');
    assert.ok(fs.readFileSync(path.join(dir, 'project/.agents/skills/questions/SKILL.md'), 'utf8').includes('Decision Inbox'));
    const agent = host === 'codex' ? '.codex/agents/reviewer.toml' : '.cursor/agents/reviewer.md';
    assert.ok(fs.readFileSync(path.join(dir, 'project', agent), 'utf8').includes('BLOCKED'));
    assert.equal(check(dir, 'initial').fileAssertions, 'passed');
  });
}
