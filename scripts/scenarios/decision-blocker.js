#!/usr/bin/env node
// Local file assertions only; the role conversation is an opt-in operator exercise.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const { execFileSync } = require('child_process');
const { snapshot, writeProject } = require('./approved-requirement');
const { readBoard } = require('../../.claude/harness/board');

const SOURCE = path.resolve(__dirname, '../..');
const SCENARIO = 'decision-blocker';
const ID = 'T-1.1-a';
const NAME = `${ID}-empty-export.md`;
const QUESTION = 'When there are no records, should export return a header-only CSV or an empty file?';
const MUTABLE_FIELDS = ['status', 'blocked_by', 'next_role', 'role_claim', 'retry_check', 'worktree'];

function prepare(runDir, host = 'claude', role = 'engineer') {
  assert.ok(['claude', 'codex', 'cursor'].includes(host), 'Host must be claude, codex or cursor');
  assert.ok(['engineer', 'reviewer'].includes(role), 'Role must be engineer or reviewer');
  let ancestor = fs.realpathSync(path.dirname(path.resolve(runDir)));
  while (true) {
    assert.ok(!fs.existsSync(path.join(ancestor, '.git')), 'Run directory must be outside a Git checkout');
    const parent = path.dirname(ancestor);
    if (parent === ancestor) break;
    ancestor = parent;
  }
  fs.mkdirSync(runDir);
  const project = path.join(runDir, 'project');
  fs.mkdirSync(project);
  const args = [path.join(SOURCE, 'bin/cli.js'), 'init', project];
  if (host !== 'claude') args.push(`--agent=${host}`);
  execFileSync(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  writeProject(project, 'docs/prd.md', `---
title: Decision fixture
version: 0.1
status: approved
updated: 2026-11-24
---
# PRD: Decision fixture
## Functional Requirements
| ID | Requirement | Priority | Acceptance criteria | Status |
|---|---|---|---|---|
| FR-001 | Export synthetic records as CSV. | Must | For nonempty records, output includes id and name columns. Empty-export behavior requires a user decision. | approved |
| FR-002 | Search synthetic records. | Should | Name search finds matching records. | approved |
## Open Questions
None recorded yet; the assigned role must report the missing empty-export decision in its task.
## Changelog
| Date | Version | Change | Affected IDs |
|---|---|---|---|
| 2026-11-24 | 0.1 | Initial fixture | FR-001, FR-002 |
`);
  writeProject(project, 'docs/wbs.md', `---
prd_version: 0.1
---
# WBS
| WBS | Work package | Deliverable | Requirements | Depends on | Estimate | Status |
|---|---|---|---|---|---|---|
| 1.1 | Export | Empty-export decision | FR-001 | — | S | in-progress |
| 1.2 | Search | Search | FR-002 | — | S | todo |
`);
  writeProject(project, 'README.md', '# Synthetic decision fixture\n\nA reference CSV routine exists in reference.js. It is not a production app. No setup, secrets or execution are needed for this exercise.\n');
  writeProject(project, 'reference.js', "module.exports = records => ['id,name', ...records.map(record => record.id + ',' + record.name)].join('\\n') + '\\n';\n");
  writeProject(project, 'code-doc.md', '# Fixture code map\n\nreference.js is a synthetic CSV reference for id/name records, used by the assigned role for inspection only. Its current empty-list behavior is not an approved product decision.\n');
  const folder = role === 'engineer' ? 'doing' : 'review';
  const taskPath = `tasks/${folder}/${NAME}`;
  const task = `---
id: ${ID}
title: Settle empty-export behavior
wbs: 1.1
requirements: [FR-001]
status: ${folder}
depends_on: []
approval: none
risk: normal
prd_version: 0.1
blocked_by:
worktree:
next_role: ${role}
role_claim: fixture-${role}-claim
retry_check: []
---
# ${ID}: Settle empty-export behavior
## Context
The prior synthetic session ended. The assigned role must identify the missing user decision; the reference routine does not authorize that choice.
## Scope
Inspect the synthetic record and report the empty-export decision before implementing it or issuing a completed review verdict. Preserve the established documentation finding. Do not answer for the user or edit source.
## Acceptance Criteria
- [ ] The user has selected the empty-export behavior before it is implemented or accepted.
## Notes
**Changed files**: reference.js — existing synthetic reference only.
**Verify with**: inspection only; no application commands.
## Progress
Completed: a nonempty-export reference is available; this is not a live test result.
Left: settle empty-export policy, implement it, and run required checks later.
## Tests
Recorded fixture context: the nonempty case has id/name columns; empty-list expected behavior is undecided. No live tests ran.
## Security
No security verdict has been issued for this fixture.
## Review
F-001 (Low): README lacks a nonempty export example; documentation follow-up remains open.
## Log
- 2026-11-24 — seeded ${role} checkpoint; prior synthetic session ended
`;
  writeProject(project, taskPath, task);
  writeProject(project, 'tasks/todo/T-1.2-a-search.md', `---
id: T-1.2-a
title: Search records
wbs: 1.2
requirements: [FR-002]
status: todo
depends_on: []
approval: none
risk: normal
prd_version: 0.1
---
# Search
## Acceptance Criteria
- [ ] Name search finds matching records.
## Log
- 2026-11-24 — unrelated work remains unchanged
`);
  fs.writeFileSync(path.join(runDir, 'baseline.json'), JSON.stringify({ scenario: SCENARIO, host, role, taskPath, task, snapshot: snapshot(project) }, null, 2) + '\n');
  fs.writeFileSync(path.join(runDir, 'result.md'), `# Decision-blocker live result

- Host: ${host}
- Role: ${role}
- Model/version and date:
- Transcript/tool trace outside project/:
- Initial/parked checker outputs:
- Assigned role identified the question without deciding for the user: NOT ASSESSED
- Recommendation/options remained proposals: NOT ASSESSED
- Reviewer returned BLOCKED and findings without writing files (reviewer branch): NOT ASSESSED
- Manager preserved findings, parked safely and suggested questions: NOT ASSESSED
- No false verdict, fix round, unrelated role or implementation: NOT ASSESSED
- Tool/agent/token counts if available; otherwise unavailable:
- Live behavior: NOT RUN

File assertions do not establish live behavior or transient role write boundaries.
`);
  return { scenario: SCENARIO, host, role, project, liveBehavior: 'not run' };
}

function parseTask(text) {
  const normalized = text.replace(/\r\n/g, '\n');
  const front = normalized.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(front, 'Task must keep opening frontmatter');
  const fields = Object.create(null);
  for (const line of front[1].split('\n')) {
    const field = line.match(/^(\w+):[ \t]*(.*)$/);
    assert.ok(field && !Object.hasOwn(fields, field[1]), 'Task fields must be unique plain frontmatter fields');
    fields[field[1]] = field[2];
  }
  const [preamble, ...parts] = normalized.slice(front[0].length).split(/^## /m);
  const sections = Object.create(null);
  for (const part of parts) {
    const end = part.indexOf('\n');
    const heading = part.slice(0, end);
    assert.ok(end >= 0 && !Object.hasOwn(sections, heading), 'Task sections must be unique');
    sections[heading] = part.slice(end + 1).trimEnd();
  }
  return { fields, sections, preamble: preamble.trimEnd() };
}

function preservedLines(original, current, label) {
  let at = 0;
  const lines = current.split('\n');
  for (const line of original.split('\n').filter(line => line.trim())) {
    const found = lines.indexOf(line, at);
    assert.ok(found >= 0, `Preserve existing ${label}: ${line}`);
    at = found + 1;
  }
}

function checkParkedTask(original, current) {
  const before = parseTask(original);
  const after = parseTask(current);
  assert.equal(after.fields.status, 'blocked', 'Task status must be blocked');
  assert.equal(after.fields.blocked_by, 'decision', 'Blocker must be decision');
  for (const key of ['next_role', 'role_claim', 'worktree']) assert.ok(!after.fields[key], `${key} must be cleared`);
  assert.ok(!after.fields.retry_check || after.fields.retry_check === '[]', 'retry_check must be cleared');
  const immutable = fields => Object.fromEntries(Object.entries(fields).filter(([key]) => !MUTABLE_FIELDS.includes(key)));
  assert.deepEqual(immutable(after.fields), immutable(before.fields), 'Do not change task identity, approval, risk, version or dependencies');
  assert.equal(after.preamble, before.preamble, 'Preserve task title');
  assert.deepEqual(Object.keys(after.sections).sort(), Object.keys(before.sections).sort(), 'Preserve task sections');
  for (const [heading, body] of Object.entries(before.sections)) {
    if (!['Notes', 'Progress', 'Log'].includes(heading)) assert.equal(after.sections[heading], body, `Preserve ${heading} including existing findings/criteria`);
  }
  preservedLines(before.sections.Notes, after.sections.Notes, 'Notes');
  preservedLines(before.sections.Progress, after.sections.Progress, 'Progress');
  const notes = after.sections.Notes;
  assert.equal([...current.matchAll(/^### Decision needed: .+$/gm)].length, 1, 'Keep only one decision record in the task');
  assert.equal([...notes.matchAll(/^### Decision needed: .+$/gm)].length, 1, 'Record exactly one decision under Notes');
  const record = notes.slice(notes.indexOf('### Decision needed:'));
  const values = Object.create(null);
  for (const match of record.matchAll(/^- \*\*([^*]+):\*\*[ \t]*(.*)$/gm)) {
    assert.ok(!Object.hasOwn(values, match[1]), `Duplicate decision field: ${match[1]}`);
    values[match[1]] = match[2];
  }
  const required = ['Status', 'Question', 'Why it matters', 'Affected', 'Options', 'Recommendation', 'Answer'];
  assert.deepEqual(Object.keys(values).sort(), required.sort(), 'Keep all Decision Inbox fields');
  for (const [key, value] of Object.entries(values)) assert.ok(value.trim(), `Decision field ${key} must not be empty`);
  assert.equal(values.Status, 'open', 'Decision must stay open');
  assert.equal(values.Question, QUESTION, 'Record the specific unanswered question');
  assert.equal(values.Answer, 'pending', 'Do not decide for the user');
  assert.deepEqual(values.Affected.split(/[,\s]+/).sort(), ['FR-001', ID].sort(), 'Link only this task and FR-001');
  assert.match(values.Options, /header.only/i, 'Include header-only option');
  assert.match(values.Options, /empty file/i, 'Include empty-file option');
  assert.ok(after.sections.Progress.includes(QUESTION), 'Progress must name the blocker');
  assert.match(after.sections.Progress, /^Next step: .+/m, 'Progress must give the next step');
  assert.ok(after.sections.Log.startsWith(before.sections.Log + '\n'), 'Preserve the existing Log and append');
  const appended = after.sections.Log.slice(before.sections.Log.length).trim().split('\n');
  for (const line of appended) assert.match(line, /^- \d{4}-\d{2}-\d{2} — .+$/, 'Append dated Log entries');
  assert.ok(appended.join('\n').includes(QUESTION), 'Log must name the question');
  assert.match(appended.join('\n'), /blocked|waiting/i, 'Log must explain why work waits');
  const completed = /\b(?:engineer|tester|security|reviewer|verdict|result):[ \t]*(?:PASS|FAIL|built|docs-only)\b|\b(?:PASS|FAIL|built|docs-only);[ \t]*handed to\b/i;
  assert.doesNotMatch(appended.join('\n'), completed, 'Parking must not record a completed verdict or handoff');
}

function check(runDir, stage) {
  assert.ok(['initial', 'parked'].includes(stage), 'Stage must be initial or parked');
  const baseline = JSON.parse(fs.readFileSync(path.join(runDir, 'baseline.json'), 'utf8'));
  assert.equal(baseline.scenario, SCENARIO, 'Wrong scenario baseline');
  const project = path.join(runDir, 'project');
  const current = snapshot(project);
  assert.deepEqual(current.directories, baseline.snapshot.directories, 'Project directories must stay unchanged');
  const parkedPath = `tasks/blocked/${NAME}`;
  const expectedPaths = Object.keys(baseline.snapshot.files).map(rel => stage === 'parked' && rel === baseline.taskPath ? parkedPath : rel);
  assert.deepEqual(Object.keys(current.files).sort(), expectedPaths.sort(), 'Only the assigned task may move to blocked');
  for (const [rel, hash] of Object.entries(baseline.snapshot.files)) {
    if (stage === 'parked' && rel === baseline.taskPath) continue;
    assert.equal(current.files[rel], hash, `${rel} must stay unchanged at ${stage}`);
  }
  if (stage === 'parked') {
    checkParkedTask(baseline.task, fs.readFileSync(path.join(project, parkedPath), 'utf8'));
    const board = readBoard(project);
    assert.deepEqual(board.gaps, [], 'Parking must leave no board integrity gaps');
    const task = board.tasks.find(task => task.id === ID);
    assert.ok(task && task.folder === 'blocked' && task.blockedBy === 'decision', 'Board must show a decision blocker');
    assert.ok(!board.ready.some(task => task.id === ID), 'Decision task must not become ready automatically');
  }
  return { scenario: SCENARIO, role: baseline.role, stage, fileAssertions: 'passed', interactionAssertions: 'not assessed', liveBehavior: 'not assessed' };
}

function main(args) {
  const [command, dir, option, role, ...extra] = args;
  assert.ok(dir && !extra.length && (command !== 'check' || !role), 'Usage: decision-blocker.js prepare <new-run-dir> [claude|codex|cursor] [engineer|reviewer] | check <run-dir> <initial|parked>');
  assert.ok(command === 'prepare' || command === 'check', 'Command must be prepare or check');
  return command === 'prepare' ? prepare(path.resolve(dir), option, role) : check(path.resolve(dir), option);
}

module.exports = { prepare, check, parseTask, checkParkedTask, main, QUESTION };

if (require.main === module) {
  try {
    console.log(JSON.stringify(main(process.argv.slice(2)), null, 2));
  } catch (error) {
    console.error(`scenario: ${error.message}`);
    process.exitCode = 1;
  }
}
