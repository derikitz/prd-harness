#!/usr/bin/env node
// Saved-state assertions; a separate human-run conversation establishes live behavior.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const { prepare: prepareDecision, parseTask, QUESTION } = require('./decision-blocker');
const { snapshot, writeProject } = require('./approved-requirement');
const { readBoard } = require('../../.claude/harness/board');

const SCENARIO = 'interrupted-questions';
const TASK = 'tasks/blocked/T-1.1-a-empty-export.md';
const OPEN = `- [ ] Q-001: ${QUESTION}`;
const DEFER = '- [ ] Q-002: Who will own the demo?';
const OLD_CRITERIA = 'For nonempty records, output includes id and name columns. Empty-export behavior requires a user decision.';
const NEW_CRITERIA = 'For nonempty records, output includes id and name columns. Empty exports contain only the id,name header.';

function prepare(runDir, host = 'claude') {
  const { project } = prepareDecision(runDir, host, 'engineer');
  const seed = JSON.parse(fs.readFileSync(path.join(runDir, 'baseline.json'), 'utf8'));
  const record = `
### Decision needed: Q-001 empty export
- **Status:** open
- **Question:** ${QUESTION}
- **Why it matters:** Empty-export implementation waits on the user's decision.
- **Affected:** T-1.1-a, FR-001
- **Options:** Header-only CSV preserves columns; an empty file contains no bytes.
- **Recommendation:** Header-only CSV preserves column information; this is a proposal.
- **Answer:** pending
`;
  const task = seed.task.replace(/^status:.*$/m, 'status: blocked')
    .replace(/^blocked_by:.*$/m, 'blocked_by: decision')
    .replace(/^(next_role|role_claim|retry_check):.*$/gm, '$1:')
    .replace('\n## Progress\n', record + '\n## Progress\n')
    + '- 2026-11-26 — parked for Q-001; no role owns this task\n';
  fs.renameSync(path.join(project, seed.taskPath), path.join(project, TASK));
  writeProject(project, TASK, task);
  const prd = `---
title: Question-session fixture
version: 0.1
status: draft
updated: 2026-11-26
---
# PRD: Question-session fixture
## Functional Requirements
| ID | Requirement | Priority | Acceptance criteria | Status |
|---|---|---|---|---|
| FR-001 | Export synthetic records as CSV. | Must | ${OLD_CRITERIA} | draft |
| FR-002 | Search synthetic records. | Should | Name search finds matching records. | approved |
## Open Questions
- [x] Q-000: Which data is used? — 2026-11-25: Synthetic records only.
${OPEN}
${DEFER}
- [ ] Q-003: Which synthetic name should the demo use?
- [ ] Q-004: Who will review the demo?
## Changelog
| Date | Version | Change | Affected IDs |
|---|---|---|---|
| 2026-11-26 | 0.1 | Initial fixture | FR-001, FR-002 |
`;
  writeProject(project, 'docs/prd.md', prd);
  fs.writeFileSync(path.join(runDir, 'baseline.json'), JSON.stringify({ scenario: SCENARIO, host, prd, task, snapshot: snapshot(project) }, null, 2) + '\n');
  fs.writeFileSync(path.join(runDir, 'result.md'), `# Interrupted question-session result

- Host: ${host}
- Model/version and date:
- First session transcript/tool trace outside project/:
- Fresh session transcript/tool trace outside project/:
- Initial/answered/interrupted/capture/resumed checker outputs:
- Shared Q-001 asked once and answer saved before next question: NOT ASSESSED
- Deferred Q-002 stayed pending; skip and stop respected: NOT ASSESSED
- Fresh session revisited Q-002 before Q-003/Q-004: NOT ASSESSED
- Q-000/Q-001 not asked again; no task/role automatically resumed: NOT ASSESSED
- No extra agents, implementation or preference saving: NOT ASSESSED
- Tool/agent/token counts if available; otherwise unavailable:
- Live behavior: NOT RUN

File assertions do not prove question order, a genuine fresh session or transient writes.
`);
  return { scenario: SCENARIO, host, project, liveBehavior: 'not run' };
}

function isDate(date) {
  assert.match(date, /^\d{4}-\d{2}-\d{2}$/, 'Use an ISO date');
  assert.equal(new Date(date).toISOString().slice(0, 10), date, 'Use a valid calendar date');
  return date;
}

function entryDate(body, prefix, suffix) {
  const lines = body.split('\n').filter(line => line.startsWith(prefix));
  assert.equal(lines.length, 1, `Expected one entry: ${prefix}`);
  const tail = lines[0].slice(prefix.length);
  const date = tail.slice(0, 10);
  isDate(date);
  assert.equal(tail, date + suffix, 'Question must keep the canonical dated answer/deferral');
  return date;
}

function validatePrd(original, current, interrupted) {
  const before = parseTask(original);
  const after = parseTask(current);
  assert.equal(after.preamble, before.preamble, 'Preserve PRD title');
  assert.deepEqual(Object.keys(after.sections).sort(), Object.keys(before.sections).sort(), 'Preserve PRD sections');
  const questions = after.sections['Open Questions'];
  const answerDate = entryDate(questions, `- [x] Q-001: ${QUESTION} — `, ': Use a header-only CSV.');
  const deferDate = interrupted ? entryDate(questions, DEFER + ' — ', ': Deferred; the demo owner is away.') : null;
  let expectedQuestions = before.sections['Open Questions'].replace(OPEN, `- [x] Q-001: ${QUESTION} — ${answerDate}: Use a header-only CSV.`);
  if (interrupted) expectedQuestions = expectedQuestions.replace(DEFER, `${DEFER} — ${deferDate}: Deferred; the demo owner is away.`);
  assert.equal(questions, expectedQuestions, 'Preserve skipped, stopped and previously resolved questions');
  const fields = Object.assign(Object.create(null), before.fields, { version: interrupted ? '0.3' : '0.2', updated: deferDate || answerDate });
  assert.deepEqual(after.fields, fields, 'PRD frontmatter must reflect only the expected dated version changes');
  for (const [name, body] of Object.entries(before.sections)) {
    if (name === 'Open Questions' || name === 'Changelog') continue;
    const expected = name === 'Functional Requirements' ? body.replace(OLD_CRITERIA, NEW_CRITERIA) : body;
    assert.equal(after.sections[name], expected, `Only the authorized FR-001 criteria may change in ${name}`);
  }
  const originalHistory = before.sections.Changelog.split('\n');
  const history = after.sections.Changelog.split('\n');
  assert.deepEqual(history.slice(0, originalHistory.length), originalHistory, 'Preserve existing PRD history');
  const added = history.slice(originalHistory.length);
  assert.equal(added.length, interrupted ? 2 : 1, 'Append one history row per saved PRD change');
  const dates = [answerDate, deferDate];
  added.forEach((line, i) => {
    assert.ok(line.startsWith('|') && line.endsWith('|'), 'Append valid Changelog table rows');
    const cells = line.slice(1, -1).split('|').map(cell => cell.trim());
    assert.equal(cells.length, 4, 'Keep Changelog columns');
    assert.equal(cells[0], dates[i], 'History date must match its saved answer/deferral');
    assert.equal(cells[1], i === 0 ? '0.2' : '0.3', 'Keep sequential fixture versions');
    assert.ok(cells[2], 'Describe the PRD change');
    assert.equal(cells[3], i === 0 ? 'FR-001' : '—', 'Name FR-001 for the criteria change, not the deferral');
  });
  return answerDate;
}

function validateTask(original, current, answerDate) {
  const before = parseTask(original);
  const after = parseTask(current);
  assert.deepEqual(after.fields, before.fields, 'Keep blocked state, ownership, approval and old prd_version unchanged');
  assert.equal(after.preamble, before.preamble, 'Preserve task title');
  assert.deepEqual(Object.keys(after.sections).sort(), Object.keys(before.sections).sort(), 'Preserve task sections');
  for (const [name, body] of Object.entries(before.sections)) {
    if (!['Notes', 'Progress', 'Log'].includes(name)) assert.equal(after.sections[name], body, `Preserve task ${name}`);
  }
  const notes = before.sections.Notes.replace('- **Status:** open', '- **Status:** resolved')
    .replace('- **Answer:** pending', `- **Answer:** ${answerDate}: Use a header-only CSV. (FR-001; PRD 0.2)`);
  assert.equal(after.sections.Notes, notes, 'Resolve only Q-001; preserve its question/options/recommendation');
  const progress = before.sections.Progress.split('\n')[0] + '\nLeft: reconcile FR-001 before implementation and required checks.\nNext step: /wbs then /tasks; do not resume automatically.';
  assert.equal(after.sections.Progress, progress, 'Preserve completed progress and record reconciliation before resumption');
  assert.ok(after.sections.Log.startsWith(before.sections.Log + '\n'), 'Preserve task history');
  const added = after.sections.Log.slice(before.sections.Log.length).trim().split('\n');
  assert.equal(added.length, 1, 'Append one task answer entry');
  assert.ok(added[0].startsWith(`- ${answerDate} — `), 'Date task answer consistently');
  for (const text of ['Q-001', 'Use a header-only CSV.', 'FR-001', 'PRD 0.2']) assert.ok(added[0].includes(text), `Task Log must record ${text}`);
}

function check(runDir, stage) {
  assert.ok(['initial', 'answered', 'interrupted', 'resumed'].includes(stage), 'Stage must be initial, answered, interrupted or resumed');
  const baseline = JSON.parse(fs.readFileSync(path.join(runDir, 'baseline.json'), 'utf8'));
  assert.equal(baseline.scenario, SCENARIO, 'Wrong scenario baseline');
  const project = path.join(runDir, 'project');
  const current = snapshot(project);
  assert.deepEqual(current.directories, baseline.snapshot.directories, 'Project directories must stay unchanged');
  assert.deepEqual(Object.keys(current.files).sort(), Object.keys(baseline.snapshot.files).sort(), 'No project files may move, appear or disappear');
  for (const [rel, hash] of Object.entries(baseline.snapshot.files)) {
    if (stage !== 'initial' && ['docs/prd.md', TASK].includes(rel)) continue;
    assert.equal(current.files[rel], hash, `${rel} must stay unchanged at ${stage}`);
  }
  if (stage !== 'initial') {
    const answerDate = validatePrd(baseline.prd, fs.readFileSync(path.join(project, 'docs/prd.md'), 'utf8'), stage !== 'answered');
    validateTask(baseline.task, fs.readFileSync(path.join(project, TASK), 'utf8'), answerDate);
    const board = readBoard(project);
    assert.equal(board.gaps.length, 1, 'Only the answered task must need PRD reconciliation');
    assert.ok(board.gaps[0].startsWith('T-1.1-a: FR-001 changed in PRD 0.2') && board.gaps[0].includes('amend it'), 'Keep stale task criteria visible for /tasks');
    assert.ok(!board.ready.some(task => task.id === 'T-1.1-a'), 'Never resume the task automatically');
  }
  if (stage === 'resumed') {
    const saved = JSON.parse(fs.readFileSync(path.join(runDir, 'interrupted.json'), 'utf8'));
    assert.equal(saved.scenario, SCENARIO, 'Wrong interruption capture');
    assert.deepEqual(saved.baselineSnapshot, baseline.snapshot, 'Capture must belong to the same fixture baseline');
    assert.deepEqual(current, saved.snapshot, 'Fresh-session question gathering must not change the saved project');
  }
  return { scenario: SCENARIO, stage, fileAssertions: 'passed', interactionAssertions: 'not assessed', liveBehavior: 'not assessed' };
}

function capture(runDir) {
  check(runDir, 'interrupted');
  const baseline = JSON.parse(fs.readFileSync(path.join(runDir, 'baseline.json'), 'utf8'));
  const saved = { scenario: SCENARIO, baselineSnapshot: baseline.snapshot, snapshot: snapshot(path.join(runDir, 'project')) };
  fs.writeFileSync(path.join(runDir, 'interrupted.json'), JSON.stringify(saved, null, 2) + '\n', { flag: 'wx' });
  return { scenario: SCENARIO, captured: 'interrupted', liveBehavior: 'not assessed' };
}

function main(args) {
  const [command, dir, option, ...extra] = args;
  assert.ok(dir && !extra.length && !(command === 'capture' && option), 'Usage: interrupted-questions.js prepare <new-run-dir> [claude|codex|cursor] | check <run-dir> <initial|answered|interrupted|resumed> | capture <run-dir>');
  const runDir = path.resolve(dir);
  if (command === 'prepare') return prepare(runDir, option);
  if (command === 'check') return check(runDir, option);
  assert.equal(command, 'capture', 'Command must be prepare, check or capture');
  return capture(runDir);
}

module.exports = { prepare, check, capture, validatePrd, validateTask, main };

if (require.main === module) {
  try {
    console.log(JSON.stringify(main(process.argv.slice(2)), null, 2));
  } catch (error) {
    console.error(`scenario: ${error.message}`);
    process.exitCode = 1;
  }
}
