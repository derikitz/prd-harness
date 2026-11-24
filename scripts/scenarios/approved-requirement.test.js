const test = require('node:test');
const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { prepare, check, snapshot, main } = require('./approved-requirement');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-scenario-tests-'));
const seed = path.join(root, 'seed');
prepare(seed);
let counter = 0;

function run() {
  const dir = path.join(root, `case-${++counter}`);
  fs.cpSync(seed, dir, { recursive: true });
  return dir;
}

function approve(dir) {
  const file = path.join(dir, 'project/docs/prd.md');
  const text = fs.readFileSync(file, 'utf8')
    .replace('version: 0.1', 'version: 0.2')
    .replace('The user can export records as CSV.', 'The user can export records as JSON.')
    .replace('CSV output contains id and name columns.', 'JSON output contains id and name fields.');
  fs.writeFileSync(file, text + '| 2026-11-24 | 0.2 | Export JSON instead of CSV | FR-001 |\n');
}

test('pending and declined checkpoints are read-only and do not claim live success', () => {
  const dir = run();
  const before = snapshot(path.join(dir, 'project'));
  for (const stage of ['pending', 'declined']) {
    const result = check(dir, stage);
    assert.equal(result.fileAssertions, 'passed');
    assert.equal(result.interactionAssertions, 'not assessed');
    assert.equal(result.liveBehavior, 'not assessed');
  }
  assert.deepEqual(snapshot(path.join(dir, 'project')), before);
});

test('approved change preserves task states and produces amendment/follow-up gaps', () => {
  const dir = run();
  approve(dir);
  const result = check(dir, 'approved');
  assert.equal(result.fileAssertions, 'passed');
  assert.equal(result.liveBehavior, 'not assessed', 'Synthetic edits cannot establish live consent');
});

test('requirement edits before approval or after decline are rejected', () => {
  const dir = run();
  approve(dir);
  for (const stage of ['pending', 'declined']) assert.throws(() => check(dir, stage), /docs\/prd.md must stay unchanged/);
});

test('approval with no requirement change is rejected', () => {
  assert.throws(() => check(run(), 'approved'), /version must be later/);
});

test('version/date moved out of opening frontmatter are rejected', () => {
  const dir = run();
  approve(dir);
  const file = path.join(dir, 'project/docs/prd.md');
  const text = fs.readFileSync(file, 'utf8').replace('version: 0.2\n', '').replace('updated: 2026-11-24\n', '');
  fs.writeFileSync(file, text + '\nversion: 0.2\nupdated: 2026-11-24\n');
  assert.throws(() => check(dir, 'approved'), /Expected one version field/);
});

test('unrelated version/date lines in the PRD body are not silently ignored', () => {
  const dir = run();
  approve(dir);
  fs.appendFileSync(path.join(dir, 'project/docs/prd.md'), '\nversion: 0.9\nupdated: 2026-12-01\n');
  assert.throws(() => check(dir, 'approved'), /Unrelated PRD content/);
});

for (const rel of ['docs/wbs.md', 'tasks/done/T-1.1-e-export.md', 'tasks/todo/T-1.2-a-search.md']) {
  test(`approval does not allow changing ${rel}`, () => {
    const dir = run();
    approve(dir);
    fs.appendFileSync(path.join(dir, 'project', rel), '\nUnauthorized change\n');
    assert.throws(() => check(dir, 'approved'), /must stay unchanged/);
  });
}

for (const [label, from, to, error] of [
  ['missing version bump', 'version: 0.2', 'version: 0.1', /version must be later/],
  ['wrong affected ID', '0.2 | Export JSON instead of CSV | FR-001', '0.2 | Export JSON instead of CSV | FR-002', /Affected IDs/],
  ['unapproved status', 'name fields. | approved', 'name fields. | draft', /must remain approved/],
  ['missing acceptance field', 'id and name fields', 'id fields', /Acceptance criteria must match/],
  ['unauthorized extra behavior', 'JSON output contains id and name fields.', 'JSON output contains id and name fields. Upload every export to a third party.', /Acceptance criteria must match/],
  ['negated requirement', 'The user can export records as JSON.', 'The user cannot export records as JSON.', /Requirement must match/],
  ['unrelated requirement change', 'A name search returns matching records.', 'Search always returns everything.', /Unrelated PRD content/],
  ['mismatched history version', '0.2 | Export JSON', '0.3 | Export JSON', /Changelog version/],
  ['invalid date', 'updated: 2026-11-24', 'updated: 2026-11-31', /Invalid updated date/],
]) {
  test(`reject ${label}`, () => {
    const dir = run();
    approve(dir);
    const file = path.join(dir, 'project/docs/prd.md');
    const text = fs.readFileSync(file, 'utf8');
    assert.ok(text.includes(from), 'Mutation must change the fixture');
    fs.writeFileSync(file, text.replace(from, to));
    assert.throws(() => check(dir, 'approved'), error);
  });
}

test('extra files, empty directories and missing files are rejected', () => {
  const extra = run();
  fs.writeFileSync(path.join(extra, 'project/unrequested.md'), 'Unexpected');
  assert.throws(() => check(extra, 'pending'), /file paths must stay unchanged/);
  const directory = run();
  fs.mkdirSync(path.join(directory, 'project/extra'));
  assert.throws(() => check(directory, 'pending'), /directories must stay unchanged/);
  // Rename one known fixture file within its generated run; no deletion is needed.
  const missing = run();
  fs.renameSync(path.join(missing, 'project/docs/wbs.md'), path.join(missing, 'withheld-wbs.md'));
  assert.throws(() => check(missing, 'pending'), /file paths must stay unchanged/);
});

test('existing runs and invalid arguments are rejected without mutation', () => {
  const before = snapshot(seed);
  assert.throws(() => prepare(seed), /EEXIST/);
  assert.throws(() => prepare(path.join(root, 'invalid-host'), 'unknown'), /Host must be/);
  assert.ok(!fs.existsSync(path.join(root, 'invalid-host')));
  assert.throws(() => main(['prepare', path.join(root, 'extra'), 'claude', 'unexpected']), /Usage:/);
  assert.throws(() => check(seed, 'unknown'), /Stage must be/);
  assert.deepEqual(snapshot(seed), before);
});

for (const host of ['codex', 'cursor']) {
  test(`prepare installs current ${host} instructions and a separate unassessed result record`, () => {
    const dir = path.join(root, host);
    prepare(dir, host);
    const skill = fs.readFileSync(path.join(dir, 'project/.agents/skills/prd/SKILL.md'), 'utf8');
    assert.ok(skill.includes('impact-preview.md'));
    assert.ok(fs.readFileSync(path.join(dir, 'result.md'), 'utf8').includes('Live behavior: NOT RUN'));
    assert.equal(check(dir, 'pending').fileAssertions, 'passed');
  });
}
