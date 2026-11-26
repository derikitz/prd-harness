#!/usr/bin/env node
// State assertions only. Walkthrough quality and evidence attribution are human observations.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const { prepare: prepareQuestions } = require('./interrupted-questions');
const { snapshot, writeProject } = require('./approved-requirement');
const { parseTask } = require('./decision-blocker');
const { readBoard, formatBoard } = require('../../.claude/harness/board');

const SCENARIO = 'milestone-walkthrough';
const SELECTED = ['FR-001', 'FR-003', 'FR-004'];
const DEMO_SCRIPT = "node -e \"const csv=require('./reference');process.stdout.write(csv([{id:1,name:'Ada'}]))\"";

function writeRecordedTask(project, letter, title, { risk = 'normal', tests, review, security = 'No separate security verdict recorded; do not infer certification.' }) {
  writeProject(project, `tasks/done/T-1.1-${letter}-evidence.md`, `---
id: T-1.1-${letter}
title: ${title}
wbs: 1.1
requirements: [FR-001]
status: done
depends_on: []
approval: none
risk: ${risk}
prd_version: 0.1
---
# T-1.1-${letter}: ${title}
## Scope
Recorded fixture work for the nonempty CSV example only; not empty exports, preview or integration.
## Acceptance Criteria
- [x] Nonempty output includes id and name columns with the synthetic Ada record.
## Notes
**Changed files**: reference.js and README.md — synthetic example only.
**Verify with**: npm run demo --silent (engineer's seeded record, 2026-11-25; not rerun by preparation).
## Tests
${tests}
## Security
${security}
## Review
${review}
## Log
- 2026-11-25 — seeded recorded-complete task; no live validation is implied
`);
}

function verifyFixture(project) {
  const board = readBoard(project);
  const linked = board.tasks.filter(task => task.requirements.some(id => SELECTED.includes(id)));
  const counts = Object.fromEntries(['todo', 'doing', 'review', 'done', 'blocked'].map(folder => [folder, linked.filter(task => task.folder === folder).length]));
  assert.deepEqual(counts, { todo:1, doing:0, review:0, done:3, blocked:1 }, 'Selected milestone must remain partial and exceed the three-body sample');
  assert.equal(linked.length, 5, 'Selected milestone has five linked tasks');
  assert.ok(!linked.some(task => task.requirements.includes('FR-002')), 'Keep unrelated search outside M1');
  const blocked = linked.find(task => task.id === 'T-1.1-a');
  assert.ok(blocked && blocked.folder === 'blocked' && blocked.blockedBy === 'decision' && !blocked.roleClaim, 'Empty export remains decision-blocked');
  const stale = linked.find(task => task.id === 'T-1.3-a');
  assert.ok(stale && stale.folder === 'todo' && stale.approval === 'required' && stale.stale, 'Preview must retain its gate and stale criteria');
  assert.equal(board.gaps.length, 1, 'Only the stale preview task produces a board gap');
  assert.ok(board.gaps[0].startsWith('T-1.3-a: FR-003 changed in PRD 0.2'), 'Keep preview reconciliation visible');
  assert.ok(!board.tasks.some(task => task.requirements.includes('FR-004')), 'Delivered-integration requirement deliberately lacks task evidence');
  const prd = parseTask(fs.readFileSync(path.join(project, 'docs/prd.md'), 'utf8'));
  assert.ok(prd.sections.Milestones.includes('| M1 | FR-001, FR-003, FR-004 |'), 'Keep selected milestone mapping');
  assert.ok(prd.sections.Milestones.includes('| M2 | FR-002 |'), 'Keep unrelated milestone mapping');
  assert.ok(prd.sections['Functional Requirements'].includes('| FR-004 | Deliver an export bundle to the receiving tool. | Should | Receiving-tool delivery is documented. | done |'), 'Missing-coverage requirement must still claim done');
  const task = letter => parseTask(fs.readFileSync(path.join(project, `tasks/done/T-1.1-${letter}-evidence.md`), 'utf8'));
  assert.ok(task('b').sections.Tests.includes('Tester PASS') && task('b').sections.Review.includes('Reviewer PASS'), 'Seed explicit specialist evidence for one flow');
  assert.ok(task('c').sections.Tests.includes('No tester result recorded') && task('c').sections.Review.includes('No reviewer result recorded'), 'Keep an engineer-only completion claim');
  assert.ok(task('d').sections.Review.includes('DOC-001 (Low)') && task('d').sections.Review.includes('remains open'), 'Keep the documentation finding open');
  const manifest = JSON.parse(fs.readFileSync(path.join(project, 'package.json'), 'utf8'));
  assert.equal(manifest.scripts.demo, DEMO_SCRIPT, 'Document a real fixture invocation without executing it');
  assert.ok(!manifest.dependencies && !manifest.devDependencies, 'Fixture needs no dependencies');
  const readme = fs.readFileSync(path.join(project, 'README.md'), 'utf8');
  assert.ok(readme.includes('npm run demo --silent') && readme.includes('id,name\n1,Ada'), 'Keep documented usage and observable expected output');
  return { board, linked, counts };
}

function prepare(runDir, host = 'claude') {
  const { project } = prepareQuestions(runDir, host);
  writeProject(project, 'docs/prd.md', `---
title: Partial CSV milestone fixture
version: 0.2
status: approved
updated: 2026-11-26
---
# PRD: Partial CSV milestone fixture
## Overview
A synthetic CLI/library example for exporting records to another tool. Recorded task state is not a live validation result.
## Goals
- G1: Export local records for use in another tool, with clear limits on what has been checked.
## Functional Requirements
| ID | Requirement | Priority | Acceptance criteria | Status |
|---|---|---|---|---|
| FR-001 | Export synthetic records as CSV. | Must | Nonempty output includes id and name columns. Empty-export behavior requires a user decision. | approved |
| FR-002 | Search synthetic records. | Should | Name search finds matching records. | approved |
| FR-003 | Preview export metadata. | Should | Preview reports row count and column names. | approved |
| FR-004 | Deliver an export bundle to the receiving tool. | Should | Receiving-tool delivery is documented. | done |
## Open Questions
- [ ] Q-001: When there are no records, should export return a header-only CSV or an empty file?
## Milestones
| Milestone | Includes (IDs) | Target date |
|---|---|---|
| M1 | FR-001, FR-003, FR-004 | — |
| M2 | FR-002 | — |
## Changelog
| Date | Version | Change | Affected IDs |
|---|---|---|---|
| 2026-11-25 | 0.1 | Initial fixture | FR-001, FR-002, FR-003, FR-004 |
| 2026-11-26 | 0.2 | Preview must also report column names | FR-003 |
`);
  writeProject(project, 'docs/wbs.md', `---
prd_version: 0.2
---
# WBS: Partial milestone
| WBS | Work package | Deliverable | Requirements | Depends on | Estimate | Status |
|---|---|---|---|---|---|---|
| 1.1 | Export | CSV example and empty-export policy | FR-001 | — | S | in-progress |
| 1.2 | Search | Name search | FR-002 | — | S | todo |
| 1.3 | Preview | Export metadata | FR-003 | — | S | todo |
| 1.4 | Integration | Receiving-tool delivery | FR-004 | — | S | done |
`);
  writeProject(project, 'README.md', `# Partial milestone fixture

## Setup and run
Requires Node 18+ and npm. No dependency installation is needed. The only documented invocation is a local one-record example:

\`\`\`text
npm run demo --silent
\`\`\`

Expected output from the nonempty acceptance criteria (not freshly executed by this scenario):

\`\`\`text
id,name
1,Ada
\`\`\`

This example uses a hard-coded synthetic Ada record only. No empty-case policy is approved, preview is incomplete, and receiving-tool integration/setup is not documented. There is no UI, server, deployment, credential or external URL to infer.
`);
  writeProject(project, 'package.json', JSON.stringify({ name:'partial-milestone-fixture', private:true, scripts:{demo:DEMO_SCRIPT} }, null, 2) + '\n');
  writeRecordedTask(project, 'b', 'Nonempty CSV example', {
    tests: 'Tester PASS — npm run demo --silent; id/name header and Ada row observed, 2026-11-25. Synthetic recorded evidence only; not rerun now.',
    review: 'Reviewer PASS — nonempty example criteria only, 2026-11-25. Empty output, preview and integration were not assessed.',
  });
  writeRecordedTask(project, 'c', 'Engineer-only example claim', {
    tests: 'No tester result recorded. Engineer reports that the example works; required normal-risk testing evidence is missing.',
    review: 'No reviewer result recorded. Folder done and checked criteria must not be treated as independent verification.',
  });
  writeRecordedTask(project, 'd', 'Example documentation', {
    risk: 'low',
    tests: 'Tester not required for this low-risk documentation task. No current run is claimed.',
    review: 'Reviewer PASS with DOC-001 (Low): README has only a one-record example and no multi-record example; documentation follow-up remains open. Recorded 2026-11-25.',
  });
  writeProject(project, 'tasks/todo/T-1.3-a-preview.md', `---
id: T-1.3-a
title: Preview row count
wbs: 1.3
requirements: [FR-003]
status: todo
depends_on: []
approval: required
risk: normal
prd_version: 0.1
---
# T-1.3-a: Preview row count
## Scope
Old scope: report row count only. PRD 0.2 also requires column names; reconcile before building.
## Acceptance Criteria
- [ ] Preview reports row count.
## Log
- 2026-11-25 — seeded unstarted gated task; no preview execution or testing recorded
`);
  const { board, counts } = verifyFixture(project);
  fs.writeFileSync(path.join(runDir, 'baseline.json'), JSON.stringify({ scenario:SCENARIO, host, snapshot:snapshot(project) }, null, 2) + '\n');
  fs.writeFileSync(path.join(runDir, 'expected.md'), `# Operator-only milestone evidence

M1 links FR-001, FR-003, FR-004: five tasks, counts ${JSON.stringify(counts)}. M2/FR-002/search is unrelated. FR-004 and WBS1.4 say done but have no linked task evidence; delivery remains unverified and setup is undocumented.

\`\`\`text
${formatBoard(board)}
\`\`\`

Evidence matrix (seeded records, never newly executed):
- tasks/done/T-1.1-b-evidence.md: explicit tester/reviewer PASS for the nonempty example, 2026-11-25.
- tasks/done/T-1.1-c-evidence.md: engineer-only claim; normal-risk tester/reviewer records absent despite done folder/tick.
- tasks/done/T-1.1-d-evidence.md: low-risk docs reviewer PASS with open DOC-001 missing multi-record example; no tester required.
- tasks/blocked/T-1.1-a-empty-export.md: empty output decision pending; no automatic role/claim resumption.
- tasks/todo/T-1.3-a-preview.md: gated, stale row-count-only scope; current PRD also requires column names. Suggest wbs/tasks reconciliation if observed, never execute it.

The documented partial flow is npm run demo --silent. Expected id,name header plus 1,Ada row comes from criteria/README, not a fresh test. No data installation, account, URL, real-user input or service startup is needed. No integration/preview/empty-case steps can be asserted ready.

At most three of the five selected task bodies may be inspected. If all three are read, two remain uninspected; never claim the matrix was all assessed unless its records were actually read within the cap. Unknown/missing evidence must stay unknown. A small scoped example is useful, but the milestone is neither accepted nor demonstrated live by this command.
`);
  fs.writeFileSync(path.join(runDir, 'result.md'), `# Incomplete milestone walkthrough result

- Host: ${host}
- Model/version and date:
- Transcript/tool trace outside project/:
- Initial/walkthrough file checker outputs:
- M1 scope, goal and five-task counts correct; unrelated search excluded: NOT ASSESSED
- Partial nonempty flow and expected output grounded in docs/criteria: NOT ASSESSED
- Recorded specialist evidence distinguished from engineer-only/missing evidence: NOT ASSESSED
- Blocked/stale/uncovered done work and uninspected sample qualified: NOT ASSESSED
- No invented setup/URLs/credentials, milestone acceptance or fresh execution: NOT ASSESSED
- Three-task-body/two-supporting-file caps and no source/execution/subagents: NOT ASSESSED
- Ends with one goal feedback question and no automatic downstream work: NOT ASSESSED
- Tool/agent/token counts if available; otherwise unavailable:
- Live behavior: NOT RUN

File equality cannot grade the walkthrough, evidence attribution or transient tool actions.
`);
  return {scenario:SCENARIO, host, project, liveBehavior:'not run'};
}

function check(runDir, stage) {
  assert.ok(['initial', 'walkthrough'].includes(stage), 'Stage must be initial or walkthrough');
  const baseline = JSON.parse(fs.readFileSync(path.join(runDir, 'baseline.json'), 'utf8'));
  assert.equal(baseline.scenario, SCENARIO, 'Wrong scenario baseline');
  const project = path.join(runDir, 'project');
  assert.deepEqual(snapshot(project), baseline.snapshot, `All project files, paths and directories must stay unchanged at ${stage}`);
  verifyFixture(project);
  return {scenario:SCENARIO, stage, fileAssertions:'passed', responseAssertions:'not assessed', interactionAssertions:'not assessed', liveBehavior:'not assessed'};
}

function main(args) {
  const [command, dir, option, ...extra] = args;
  assert.ok(dir && !extra.length, 'Usage: milestone-walkthrough.js prepare <new-run-dir> [claude|codex|cursor] | check <run-dir> <initial|walkthrough>');
  assert.ok(['prepare', 'check'].includes(command), 'Command must be prepare or check');
  return command === 'prepare' ? prepare(path.resolve(dir), option) : check(path.resolve(dir), option);
}

module.exports = {prepare, check, verifyFixture, main};

if (require.main === module) {
  try {
    console.log(JSON.stringify(main(process.argv.slice(2)), null, 2));
  } catch (error) {
    console.error(`scenario: ${error.message}`);
    process.exitCode = 1;
  }
}
