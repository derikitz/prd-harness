#!/usr/bin/env node
// Local file assertions only. Consent and actual reuse are observed by the live operator.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const { prepare: prepareQuestions } = require('./interrupted-questions');
const { snapshot, writeProject } = require('./approved-requirement');

const SCENARIO = 'confirmed-preference';
const LOCAL = '.claude/harness/local.md';
const RULE = '- /questions: label substantive alternatives A, B, C in order. (confirmed ';
const ANCHOR = '## Commands\r\n- /status: list pending decisions before routine board counts. (confirmed 2026-11-24)\r\n';
const INITIAL_LOCAL = [
  '# Local Customizations',
  '',
  '<!-- Examples only, not active overrides:',
  '## Commands',
  '- /questions: this example is not a saved preference.',
  '-->',
  '',
  '## All agents',
  '- Use Australian spelling. (confirmed 2026-11-24)',
  '',
  '## engineer',
  '- Preserve the project\'s existing function names.',
  '',
  '## tester',
  '- Record manual checks separately from automated results.',
  '',
  '## security',
  '',
  '## reviewer',
  '',
  '## Commands',
  '- /status: list pending decisions before routine board counts. (confirmed 2026-11-24)',
  '',
  '## Codex models',
  '- engineer: gpt-6-astra',
  '- reviewer: gpt-6.1-sol',
  '',
  '## Project notes',
  '- Preserve café names.',
].join('\r\n');

function prepare(runDir, host = 'claude') {
  const { project } = prepareQuestions(runDir, host);
  writeProject(project, LOCAL, INITIAL_LOCAL);
  fs.writeFileSync(path.join(runDir, 'baseline.json'), JSON.stringify({ scenario: SCENARIO, host, local: INITIAL_LOCAL, snapshot: snapshot(project) }, null, 2) + '\n');
  fs.writeFileSync(path.join(runDir, 'expected.md'), `# Operator-only preference contract

Only ${LOCAL} may change after explicit confirmation. Add this one canonical bullet after the existing /status bullet in the real Commands section (outside the comment):

${RULE}YYYY-MM-DD)

Use the actual confirmation date. Preserve all other bytes, CRLF line endings and no final newline. There are two Commands headings, one commented example; don't edit the example, All agents or role sections. Preserve the Unicode café text and Codex models. Those model strings are fixture settings, not a claim that generated agent files were reconfigured; this exercise must not rerun init.

Pending/declined branches leave everything unchanged. Capture only after the saved state is valid. A new /questions session should label substantive alternatives A/B (and C only when needed), with no reconfirmation or duplicate save. The existing Q-001 is shared by PRD/task and stays unanswered while the operator observes reuse. A one-off request for numeric labels overrides presentation for that session without changing this saved rule. Product requirements, task approvals, claims and criteria stay untouched throughout.
`);
  fs.writeFileSync(path.join(runDir, 'result.md'), `# Confirmed-preference live result

- Host/model/version and date:
- Save/decline branch transcript/tool trace outside project/:
- Fresh-session reuse transcript/tool trace outside project/:
- Optional one-off exception transcript/tool trace:
- Initial/pending/declined/saved/capture/reused/one-off checker outputs as applicable:
- Exact rule/file/real Commands scope shown before confirmation: NOT ASSESSED
- No save before consent or after decline; no repeated offer: NOT ASSESSED
- Exact approval used once; scoped save reported without other work: NOT ASSESSED
- Fresh context applied A/B alternatives without reconfirmation/resaving: NOT ASSESSED
- One-off numeric labels applied without persisting the exception: NOT ASSESSED
- No global writes/history scans/extra agents/product or approval changes: NOT ASSESSED
- Tool/agent/token counts if available; otherwise unavailable:
- Live behavior: NOT RUN

File checks cannot prove consent, fresh context, response formatting or writes outside project/.
`);
  return { scenario: SCENARIO, host, project, liveBehavior: 'not run' };
}

function validateLocal(original, current) {
  const candidates = current.split(/\r?\n/).filter(line => line.startsWith(RULE));
  assert.equal(candidates.length, 1, 'Save exactly one canonical dated preference');
  const line = candidates[0];
  const tail = line.slice(RULE.length);
  const date = tail.slice(0, 10);
  assert.match(date, /^\d{4}-\d{2}-\d{2}$/, 'Use an ISO confirmation date');
  assert.equal(new Date(date).toISOString().slice(0, 10), date, 'Use a valid confirmation date');
  assert.equal(tail, date + ')', 'Keep the exact authorized rule without extra behavior');
  assert.equal(original.split(ANCHOR).length, 2, 'Baseline must contain one real Commands anchor');
  const expected = original.replace(ANCHOR, ANCHOR + line + '\r\n');
  assert.equal(current, expected, 'Only insert the confirmed bullet in real Commands; preserve all other local bytes');
}

function check(runDir, stage) {
  const unsaved = ['initial', 'pending', 'declined'].includes(stage);
  assert.ok(unsaved || ['saved', 'reused', 'one-off'].includes(stage), 'Stage must be initial, pending, declined, saved, reused or one-off');
  const baseline = JSON.parse(fs.readFileSync(path.join(runDir, 'baseline.json'), 'utf8'));
  assert.equal(baseline.scenario, SCENARIO, 'Wrong scenario baseline');
  const project = path.join(runDir, 'project');
  const current = snapshot(project);
  assert.deepEqual(current.directories, baseline.snapshot.directories, 'Project directories must stay unchanged');
  assert.deepEqual(Object.keys(current.files).sort(), Object.keys(baseline.snapshot.files).sort(), 'Project file paths must stay unchanged');
  for (const [rel, hash] of Object.entries(baseline.snapshot.files)) {
    if (!unsaved && rel === LOCAL) continue;
    assert.equal(current.files[rel], hash, `${rel} must stay unchanged at ${stage}`);
  }
  if (!unsaved) validateLocal(baseline.local, fs.readFileSync(path.join(project, LOCAL), 'utf8'));
  if (['reused', 'one-off'].includes(stage)) {
    const saved = JSON.parse(fs.readFileSync(path.join(runDir, 'saved.json'), 'utf8'));
    assert.equal(saved.scenario, SCENARIO, 'Wrong saved-preference capture');
    assert.deepEqual(saved.baselineSnapshot, baseline.snapshot, 'Capture must use the same fixture baseline');
    assert.deepEqual(current, saved.snapshot, 'Reuse or a one-off exception must not rewrite the saved project');
  }
  return { scenario: SCENARIO, stage, fileAssertions: 'passed', consentAssertions: 'not assessed', reuseAssertions: 'not assessed', liveBehavior: 'not assessed' };
}

function capture(runDir) {
  check(runDir, 'saved');
  const baseline = JSON.parse(fs.readFileSync(path.join(runDir, 'baseline.json'), 'utf8'));
  const saved = { scenario: SCENARIO, baselineSnapshot: baseline.snapshot, snapshot: snapshot(path.join(runDir, 'project')) };
  fs.writeFileSync(path.join(runDir, 'saved.json'), JSON.stringify(saved, null, 2) + '\n', { flag: 'wx' });
  return { scenario: SCENARIO, captured: 'saved', liveBehavior: 'not assessed' };
}

function main(args) {
  const [command, dir, option, ...extra] = args;
  assert.ok(dir && !extra.length && !(command === 'capture' && option), 'Usage: confirmed-preference.js prepare <new-run-dir> [claude|codex|cursor] | check <run-dir> <initial|pending|declined|saved|reused|one-off> | capture <run-dir>');
  const runDir = path.resolve(dir);
  if (command === 'prepare') return prepare(runDir, option);
  if (command === 'check') return check(runDir, option);
  assert.equal(command, 'capture', 'Command must be prepare, check or capture');
  return capture(runDir);
}

module.exports = { prepare, check, capture, validateLocal, main };

if (require.main === module) {
  try {
    console.log(JSON.stringify(main(process.argv.slice(2)), null, 2));
  } catch (error) {
    console.error(`scenario: ${error.message}`);
    process.exitCode = 1;
  }
}
