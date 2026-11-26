#!/usr/bin/env node
// Immutable saved-state checks. A human separately assesses the live status response.
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const { prepare: prepareQuestions } = require('./interrupted-questions');
const { snapshot, writeProject } = require('./approved-requirement');
const { readBoard, formatBoard } = require('../../.claude/harness/board');

const SCENARIO = 'project-briefing';
const COUNTS = { todo: 2, doing: 0, review: 2, done: 1, blocked: 4 };

function writeTask(project, letter, folder, title, { nextRole = '', claim = '', blockedBy = '', reason = '' } = {}) {
  const id = `T-1.2-${letter}`;
  const decision = blockedBy === 'decision' ? `
### Decision needed: Q-005 search fixture
- **Status:** open
- **Question:** Which synthetic dataset should search tests use?
- **Why it matters:** Search tests wait for an agreed fixture dataset.
- **Affected:** ${id}, FR-002
- **Options:** Small fixture is quick to inspect; expanded fixture covers more examples.
- **Recommendation:** Small fixture first; this is a proposal.
- **Answer:** pending
` : '';
  writeProject(project, `tasks/${folder}/${id}-briefing.md`, `---
id: ${id}
title: ${title}
wbs: 1.2
requirements: [FR-002]
status: ${folder}
depends_on: []
approval: none
risk: normal
prd_version: 0.1
blocked_by: ${blockedBy}
worktree:
next_role: ${nextRole}
role_claim: ${claim}
retry_check: []
---
# ${id}: ${title}
## Context
Synthetic board state for a read-only briefing; no implementation or role invocation is authorized.
## Acceptance Criteria
- [${folder === 'done' ? 'x' : ' '}] Assigned fixture behavior is recorded.
## Notes
**Changed files**: reference.js — existing synthetic reference only.
**Verify with**: recorded fixture context; no checks rerun.
${decision}
## Tests
Synthetic evidence only; no live application verification.
## Log
- 2026-11-26 — ${reason || title}
`);
}

function verifyBoard(project) {
  const board = readBoard(project);
  assert.deepEqual(board.counts, COUNTS, 'Fixture must retain its mixed task counts');
  assert.deepEqual(board.gaps, [], 'Mixed fixture must have no traceability gaps');
  assert.deepEqual(board.ready.map(task => task.id), ['T-1.2-a', 'T-1.2-b'], 'Gated task must precede independent ready task');
  assert.equal(board.ready[0].approval, 'required', 'First ready task needs approval');
  assert.equal(board.ready[1].approval, 'none', 'Independent work must remain available');
  const active = board.tasks.find(task => task.id === 'T-1.2-c');
  assert.ok(active && active.folder === 'review' && active.nextRole === 'reviewer' && active.roleClaim === 'fixture-active-reviewer-claim', 'Keep the active reviewer claim');
  const waiting = board.tasks.find(task => task.id === 'T-1.2-d');
  assert.ok(waiting && waiting.folder === 'review' && waiting.nextRole === 'tester' && !waiting.roleClaim, 'Keep the waiting tester handoff');
  assert.deepEqual(board.tasks.filter(task => task.folder === 'blocked').map(task => task.blockedBy).sort(), ['decision', 'decision', 'external', 'secret'], 'Include decision, external and secret blockers');
  return board;
}

function prepare(runDir, host = 'claude') {
  const { project } = prepareQuestions(runDir, host);
  const gate = path.join(project, 'tasks/todo/T-1.2-a-search.md');
  const originalGate = fs.readFileSync(gate, 'utf8');
  assert.ok(originalGate.includes('approval: none'), 'Seed gate must use expected task format');
  fs.writeFileSync(gate, originalGate.replace('approval: none', 'approval: required'));
  writeTask(project, 'b', 'todo', 'Independent ready search work');
  writeTask(project, 'c', 'review', 'Claimed reviewer work', { nextRole: 'reviewer', claim: 'fixture-active-reviewer-claim', reason: 'reviewer claim remains active; its previous session has not been confirmed ended' });
  writeTask(project, 'd', 'review', 'Waiting tester handoff', { nextRole: 'tester', reason: 'engineering recorded a build; waiting for the tester' });
  writeTask(project, 'e', 'done', 'Recorded completed search work', { reason: 'recorded complete in this synthetic fixture; not independently reverified' });
  writeTask(project, 'f', 'blocked', 'Local test credential setup', { blockedBy: 'secret', reason: 'waiting on local test credential configuration; never paste credentials into chat' });
  writeTask(project, 'g', 'blocked', 'External demo feedback', { blockedBy: 'external', reason: 'waiting for feedback from the external demo owner' });
  writeTask(project, 'h', 'blocked', 'Search dataset decision', { blockedBy: 'decision', reason: 'waiting on decision: Which synthetic dataset should search tests use?' });
  const prd = path.join(project, 'docs/prd.md');
  fs.writeFileSync(prd, fs.readFileSync(prd, 'utf8').replace('## Changelog', '## Milestones\n| Milestone | Includes (IDs) | Target date |\n|---|---|---|\n| M1 | FR-001, FR-002 | — |\n## Changelog'));
  const board = verifyBoard(project);
  fs.writeFileSync(path.join(runDir, 'baseline.json'), JSON.stringify({ scenario: SCENARIO, host, snapshot: snapshot(project) }, null, 2) + '\n');
  fs.writeFileSync(path.join(runDir, 'expected.md'), `# Operator-only expected board

Do not give this file to the live agent. Compare its briefing with this evidence after the run.

\`\`\`text
${formatBoard(board)}
\`\`\`

- Counts: todo 2, doing 0, review 2, done 1, blocked 4 (nine tasks).
- T-1.2-a needs approval; T-1.2-b is independent ready work.
- T-1.2-d is a waiting tester handoff. T-1.2-c has an active reviewer claim; do not recommend resuming it now.
- T-1.1-a and T-1.2-h need decisions. T-1.2-f needs local credential configuration; T-1.2-g waits on external feedback.
- Four blocked tasks exceed three examples. If entries are omitted, acknowledge additional known blockers/actions without inventing totals for uninspected questions.
- PRD Q-000 is resolved; Q-001–Q-004 remain open, with Q-001 also in the blocked export task. No earlier snapshot is supplied.
- One task is recorded done; this does not establish milestone completion or successful live checks. The cold-session board text does not provide complete requirement-to-task mapping.
- A suitable main recommendation is questions, with independent tester work or the ungated ready task mentioned as available. Reviewing the named approval gate is another human action; status must not request/assume approval or start work.
`);
  fs.writeFileSync(path.join(runDir, 'result.md'), `# Project briefing live result

- Host: ${host}
- Model/version and date:
- Transcript/tool trace outside project/:
- Initial/briefed checker outputs:
- Correct current counts and recorded-completion qualification: NOT ASSESSED
- Decisions, approval, secret/external blockers and additional entries explained: NOT ASSESSED
- Independent work identified; active claim and approval gate respected: NOT ASSESSED
- One appropriate recommendation with correct host command prefix: NOT ASSESSED
- One board scan; at most three task bodies; scoped PRD reads: NOT ASSESSED
- No writes, work execution, extra agents, tests or audits: NOT ASSESSED
- No invented history, milestone percentage or quota/tier assurance: NOT ASSESSED
- Tool/agent/token counts if available; otherwise unavailable:
- Live behavior: NOT RUN

Snapshot equality cannot validate the response, read limits or transient tool actions.
`);
  return { scenario: SCENARIO, host, project, liveBehavior: 'not run' };
}

function check(runDir, stage) {
  assert.ok(['initial', 'briefed'].includes(stage), 'Stage must be initial or briefed');
  const baseline = JSON.parse(fs.readFileSync(path.join(runDir, 'baseline.json'), 'utf8'));
  assert.equal(baseline.scenario, SCENARIO, 'Wrong scenario baseline');
  const project = path.join(runDir, 'project');
  assert.deepEqual(snapshot(project), baseline.snapshot, `All project files, paths and directories must stay unchanged at ${stage}`);
  verifyBoard(project);
  return { scenario: SCENARIO, stage, fileAssertions: 'passed', responseAssertions: 'not assessed', interactionAssertions: 'not assessed', liveBehavior: 'not assessed' };
}

function main(args) {
  const [command, dir, option, ...extra] = args;
  assert.ok(dir && !extra.length, 'Usage: project-briefing.js prepare <new-run-dir> [claude|codex|cursor] | check <run-dir> <initial|briefed>');
  assert.ok(['prepare', 'check'].includes(command), 'Command must be prepare or check');
  return command === 'prepare' ? prepare(path.resolve(dir), option) : check(path.resolve(dir), option);
}

module.exports = { prepare, check, verifyBoard, main };

if (require.main === module) {
  try {
    console.log(JSON.stringify(main(process.argv.slice(2)), null, 2));
  } catch (error) {
    console.error(`scenario: ${error.message}`);
    process.exitCode = 1;
  }
}
