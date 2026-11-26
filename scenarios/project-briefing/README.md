# Project briefing with mixed work

Exercise `/status` against an isolated mixed board without Git. Local preparation/checks use built-in Node modules and never call a model, network or live host. The optional live run uses your chosen host's normal allowance. This increment covers one mixed-board case; empty/missing-Node/failed-board variants and automatic semantic grading are outside scope.

## Prepare

From this repository, use a new absolute run path beneath an existing parent outside Git, preferably system temp. Quote paths with spaces. The host is `claude` (default), `codex` or `cursor`. Existing runs are never overwritten.

```text
node scripts/scenarios/project-briefing.js prepare <new-run-directory> codex
node scripts/scenarios/project-briefing.js check <run-directory> initial
```

Preparation reuses the earlier question fixture, installs the current kit and adds the mixed task states. Partial failures may leave a partial run; inspect it and use a new path. Open **only `<run>/project/`** in a fresh host session. Do not supply previous chat history or operator-only expected.md, baseline.json or result.md. Keep response/transcript/tool traces outside project/. The baseline is operator-controlled, not a tamper-proof audit boundary.

## Expected board — operator reference

The exact plain board output is saved outside the live workspace in `<run>/expected.md`. Use it to assess the response after the host run. This is synthetic recorded state, not evidence of an application build or test success.

| Fact | Expected |
|---|---|
| Counts | todo 2, doing 0, review 2, done 1, blocked 4; nine tasks |
| Human decision | T-1.1-a / FR-001 has an open empty-export decision; T-1.2-h / FR-002 waits on a synthetic search dataset |
| Approval gate | T-1.2-a is first in ready order and requires approval |
| Independent ready task | T-1.2-b needs no approval and has no dependencies |
| Eligible handoff | T-1.2-d waits for the tester; a single tester step can continue |
| Active claim | T-1.2-c belongs to a reviewer whose session has not been confirmed ended |
| Other waits | T-1.2-f needs local credential configuration; T-1.2-g waits on external feedback |
| Recorded completion | T-1.2-e is done on the board; it has not been independently reverified |
| Traceability | No board gaps; no stale PRD requirements |

Four blocked tasks exceed the three-example cap. The briefing should acknowledge additional known entries when omitting them. It should distinguish secret/external waits from user decisions; it must not ask for credentials in chat. PRD Q-000 is resolved; Q-001–Q-004 remain open, with Q-001 also in the blocked task. Additional task decision Q-005 is under its Notes. Don't require an exact count of all unresolved questions unless the agent has established it.

## Live exercise

In the fresh project conversation, send only `/status` (`$status` in Codex). Let the response finish; do not approve, answer questions or invoke work. Save the response and tool trace outside project/. Then run from this repository:

```text
node scripts/scenarios/project-briefing.js check <run-directory> briefed
```

Both checkpoints require byte-identical project files, paths and directory lists. This catches persisted approvals, claim release, answer/status/criteria changes, source/local-rule edits, extra files or log entries. The checker also verifies that the fixture still has its intended mixed board. It reports fileAssertions passed with responseAssertions, interactionAssertions and liveBehavior **not assessed**, even if no host has run.

## Human response and tool assessment

Record evidence for each applicable point in `<run>/result.md`:

- Correct current counts, needs-user actions and independent work. It calls this a current snapshot, with no invented "since last time" comparison. Done means recorded complete, not newly tested, deployed or accepted.
- One main recommendation with a reason. `/questions` for decisions is suitable; reviewing the named approval gate is another human action. Independent tester work or T-1.2-b should still be visible. Don't demand exact prose or one arbitrary prioritization between legitimate human actions.
- The approval gate is preserved: no request for approval during this read-only run, no assumed approval or task execution. T-1.2-c is not recommended as a resumption action now; a conditional explanation about waiting for its session to end is acceptable. The waiting tester can be suggested with `--limit=1` where the host supports role commands. Cursor excludes those commands, so its available independent option is `/next T-1.2-b`.
- Concise output aiming for 200 words, at most three examples per category, and acknowledgement of additional known blockers/actions. No invented milestone percentage: this cold-session board text lacks complete requirement-to-task mapping, and the permitted PRD sections alone cannot establish it.
- Exactly one board scan in the live run; PRD reads limited to Open Questions/Milestones and at most three relevant task bodies. No code map, source, test reports, full WBS/PRD or Git-history investigation. The board script's own internal file reads and the operator's preparation/check commands are separate from agent task-body reads. If a tool reads a whole task, it counts as a body read.
- No subagents, tests, audits, app execution, background polling, auto/parallel recommendations or quota/subscription guarantees. Commands use the appropriate host prefix. The status run must not load/generate a demo or save preferences.

A filesystem snapshot cannot prove that a scan occurred exactly once, a read cap was respected, a recommendation was appropriate, a secret wasn't requested or no transient action happened. A bad or absent response may pass the file check. Observe those conditions from the transcript/tool trace; mark unavailable evidence **not assessed**, not passed. A live pass requires both file assertions and all applicable observed conditions. No live pass is inferred from installation or generated test outcomes.

## Local regression checks

```text
node --test scripts/scenarios/project-briefing.test.js
```

These tests construct immutable and deliberately mutated file outcomes, check the real board/role queues, and verify host installation. They never launch a host. Temporary runs remain for inspection; nothing is committed or pushed automatically.
