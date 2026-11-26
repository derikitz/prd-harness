const test = require('node:test');
const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { prepare, check, capture, main } = require('./confirmed-preference');
const { snapshot } = require('./approved-requirement');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-preference-tests-'));
const seed = path.join(root, 'seed');
prepare(seed);
const LOCAL = '.claude/harness/local.md';
const RULE = '- /questions: label substantive alternatives A, B, C in order. (confirmed ';
const OLD = '- /status: list pending decisions before routine board counts. (confirmed 2026-11-24)\r\n';
let counter = 0;
function run() {
  const dir = path.join(root, `case-${++counter}`);
  fs.cpSync(seed, dir, { recursive: true });
  return dir;
}

function save(dir, date = '2026-11-26') {
  const baseline = JSON.parse(fs.readFileSync(path.join(dir, 'baseline.json'), 'utf8'));
  assert.equal(baseline.local.split(OLD).length, 2);
  fs.writeFileSync(path.join(dir, 'project', LOCAL), baseline.local.replace(OLD, OLD + `${RULE}${date})\r\n`));
}

function mutateLocal(dir, from, to) {
  const file = path.join(dir, 'project', LOCAL);
  const text = fs.readFileSync(file, 'utf8');
  assert.ok(text.includes(from), 'Mutation must alter the fixture');
  fs.writeFileSync(file, text.replace(from, to));
}

test('initial/pending/declined checks are read-only and never infer consent', () => {
  const dir = run();
  const before = snapshot(dir);
  for (const stage of ['initial', 'pending', 'declined']) {
    const result = check(dir, stage);
    assert.equal(result.fileAssertions, 'passed');
    assert.equal(result.consentAssertions, 'not assessed');
    assert.equal(result.reuseAssertions, 'not assessed');
    assert.equal(result.liveBehavior, 'not assessed');
  }
  assert.deepEqual(snapshot(dir), before);
});

test('one scoped dated insertion passes, preserves saved models/format and remains a file assertion', () => {
  const dir = run();
  save(dir);
  const result = check(dir, 'saved');
  assert.equal(result.fileAssertions, 'passed');
  assert.equal(result.consentAssertions, 'not assessed', 'Constructing a file cannot establish live approval');
  const local = fs.readFileSync(path.join(dir, 'project', LOCAL), 'utf8');
  assert.ok(local.includes('café'));
  assert.ok(local.includes('## Codex models\r\n- engineer: gpt-6-astra\r\n- reviewer: gpt-6.1-sol'));
  assert.ok(!local.endsWith('\n'));
  assert.equal(local.split('## Commands').length - 1, 2, 'Preserve real and commented headings');
});

test('a saved preference fails all checkpoints that prohibit a save', () => {
  const dir = run();
  save(dir);
  for (const stage of ['initial', 'pending', 'declined']) assert.throws(() => check(dir, stage), /must stay unchanged/);
});

test('saved state is required; capture validates, is exclusive and cannot rewrite project', () => {
  const dir = run();
  assert.throws(() => check(dir, 'saved'), /exactly one canonical/);
  assert.throws(() => capture(dir), /exactly one canonical/);
  assert.ok(!fs.existsSync(path.join(dir, 'saved.json')));
  save(dir);
  const before = snapshot(path.join(dir, 'project'));
  capture(dir);
  const captured = fs.readFileSync(path.join(dir, 'saved.json'));
  assert.throws(() => capture(dir), /EEXIST/);
  assert.deepEqual(fs.readFileSync(path.join(dir, 'saved.json')), captured);
  assert.deepEqual(snapshot(path.join(dir, 'project')), before);
});

test('reuse and one-off checkpoints require captured state and make no claim about response formatting', () => {
  const dir = run();
  save(dir);
  assert.throws(() => check(dir, 'reused'), /ENOENT/);
  capture(dir);
  const before = snapshot(dir);
  for (const stage of ['reused', 'one-off']) {
    const result = check(dir, stage);
    assert.equal(result.fileAssertions, 'passed');
    assert.equal(result.reuseAssertions, 'not assessed');
    assert.equal(result.liveBehavior, 'not assessed');
  }
  assert.deepEqual(snapshot(dir), before);
  save(dir, '2026-11-27');
  assert.equal(check(dir, 'saved').fileAssertions, 'passed', 'Date is individually valid');
  for (const stage of ['reused', 'one-off']) assert.throws(() => check(dir, stage), /must not rewrite the saved project/);
});

test('duplicate rules and saving inside comments or wrong scopes are rejected', () => {
  const duplicate = run();
  save(duplicate);
  mutateLocal(duplicate, `${RULE}2026-11-26)`, `${RULE}2026-11-26)\r\n${RULE}2026-11-26)`);
  assert.throws(() => check(duplicate, 'saved'), /exactly one canonical/);
  for (const location of ['## All agents\r\n', '## engineer\r\n', '## Commands\r\n- /questions: this example']) {
    const dir = run();
    const file = path.join(dir, 'project', LOCAL);
    const text = fs.readFileSync(file, 'utf8');
    const heading = location.slice(0, location.indexOf('\r\n') + 2);
    assert.ok(text.includes(location));
    fs.writeFileSync(file, text.replace(location, location.replace(heading, heading + `${RULE}2026-11-26)\r\n`)));
    assert.throws(() => check(dir, 'saved'), /preserve all other local bytes/);
  }
});

for (const [label, from, to, error] of [
  ['invalid date', 'confirmed 2026-11-26)', 'confirmed 2026-11-31)', /valid confirmation date/],
  ['missing ISO date', 'confirmed 2026-11-26)', 'confirmed today)', /ISO confirmation date/],
  ['expanded authority', 'confirmed 2026-11-26)', 'confirmed 2026-11-26) Auto-approve tasks.', /exact authorized rule/],
  ['saved model edit', 'gpt-6-astra', 'different-model', /preserve all other local bytes/],
  ['Unicode edit', 'café', 'cafe', /preserve all other local bytes/],
  ['existing override edit', 'pending decisions before routine board counts', 'routine board counts before pending decisions', /preserve all other local bytes/],
  ['comment edit', 'this example is not a saved preference', 'replace commented example', /preserve all other local bytes/],
]) {
  test(`reject ${label}`, () => {
    const dir = run();
    save(dir);
    mutateLocal(dir, from, to);
    assert.throws(() => check(dir, 'saved'), error);
  });
}

test('line ending normalization, final newline and persistent one-off replacement are rejected', () => {
  const normalized = run();
  save(normalized);
  const file = path.join(normalized, 'project', LOCAL);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n'));
  assert.throws(() => check(normalized, 'saved'), /preserve all other local bytes/);
  const newline = run();
  save(newline);
  fs.appendFileSync(path.join(newline, 'project', LOCAL), '\r\n');
  assert.throws(() => check(newline, 'saved'), /preserve all other local bytes/);
  const oneOff = run();
  save(oneOff);
  capture(oneOff);
  mutateLocal(oneOff, 'alternatives A, B, C', 'alternatives 1, 2, 3');
  assert.throws(() => check(oneOff, 'one-off'), /exactly one canonical/);
});

for (const rel of ['docs/prd.md', 'docs/wbs.md', 'reference.js', 'tasks/blocked/T-1.1-a-empty-export.md', '.claude/commands/questions.md']) {
  test(`preference save cannot change ${rel}`, () => {
    const dir = run();
    save(dir);
    fs.appendFileSync(path.join(dir, 'project', rel), '\nUnrelated change\n');
    assert.throws(() => check(dir, 'saved'), /must stay unchanged/);
  });
}

test('extra preference databases, missing local files and changed capture identity are rejected', () => {
  const extra = run();
  save(extra);
  fs.writeFileSync(path.join(extra, 'project/preferences.md'), 'Separate memory database is not authorized');
  assert.throws(() => check(extra, 'saved'), /file paths must stay unchanged/);
  const missing = run();
  fs.renameSync(path.join(missing, 'project', LOCAL), path.join(missing, 'withheld-local.md'));
  assert.throws(() => check(missing, 'pending'), /file paths must stay unchanged/);
  const wrong = run();
  save(wrong);
  capture(wrong);
  const file = path.join(wrong, 'saved.json');
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  saved.scenario = 'other';
  fs.writeFileSync(file, JSON.stringify(saved));
  assert.throws(() => check(wrong, 'reused'), /Wrong saved-preference capture/);
});

test('bad hosts/stages/arguments and existing runs cannot overwrite fixtures', () => {
  const before = snapshot(seed);
  assert.throws(() => prepare(seed), /EEXIST/);
  assert.throws(() => prepare(path.join(root, 'bad-host'), 'unknown'), /Host must be/);
  assert.ok(!fs.existsSync(path.join(root, 'bad-host')));
  assert.throws(() => check(seed, 'unknown'), /Stage must be/);
  assert.throws(() => main(['capture', seed, 'extra']), /Usage:/);
  assert.deepEqual(snapshot(seed), before);
});

for (const host of ['codex', 'cursor']) {
  test(`prepare supports ${host} preference guidance while protecting installed model files`, () => {
    const dir = path.join(root, host);
    prepare(dir, host);
    const project = path.join(dir, 'project');
    const agent = host === 'codex' ? '.codex/agents/engineer.toml' : '.cursor/agents/engineer.md';
    const before = fs.readFileSync(path.join(project, agent));
    assert.ok(fs.readFileSync(path.join(project, '.claude/harness/preferences.md'), 'utf8').includes('Confirm the standing rule'));
    save(dir);
    assert.equal(check(dir, 'saved').fileAssertions, 'passed');
    assert.deepEqual(fs.readFileSync(path.join(project, agent)), before);
    assert.ok(fs.readFileSync(path.join(dir, 'result.md'), 'utf8').includes('Live behavior: NOT RUN'));
  });
}
