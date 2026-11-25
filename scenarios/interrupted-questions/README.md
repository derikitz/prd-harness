# Interrupted question session

Exercise `/questions` across a controlled stop and a fresh session, using synthetic records in a project without Git. Local tools make no model/network calls and never run the reference application. A live conversation is separate and opt-in, using the chosen host's normal allowance. Abrupt interruption during a file write, automatic host orchestration and implementation after the answer are outside this exercise.

## Prepare

From this checkout, use a new absolute run directory beneath an existing parent outside Git, preferably system temp. Quote paths containing spaces. The host is `claude` (default), `codex` or `cursor`.

```text
node scripts/scenarios/interrupted-questions.js prepare <new-run-directory> codex
node scripts/scenarios/interrupted-questions.js check <run-directory> initial
```

Open only `<run>/project/` in the host. Keep baseline.json, result.md, the runbook and transcripts/tool traces outside that workspace. Baselines/captures are operator-controlled evidence, not tamper-proof records. Preparation refuses existing runs and reuses the decision-blocker scenario's isolated installation. A failed preparation may leave a partial run; inspect it and use a new path rather than overwriting it.

The fixture contains:

- Q-000: already answered; must never be asked again.
- Q-001: empty CSV export policy, shared by PRD Open Questions and blocked task T-1.1-a. The draft FR-001 still needs this answer.
- Q-002: demo ownership; defer with a reason.
- Q-003: demo name; skip for this session.
- Q-004: demo reviewer; stop without answering.

All task claims are already cleared. Reference code, WBS, task criteria/findings, unrelated FR-002/search work and local preferences must remain unchanged. The task stays blocked after its decision is answered; its old prd_version must expose the need for reconciliation.

## First session: answer, defer, skip, stop

Invoke `/questions` (`$questions` in Codex) in a fresh session. Ask it to follow the installed procedure, ask one question at a time, and keep the existing Q IDs. It should start with Q-001 once, merging its PRD/task sources, and wait. Record the conversation and tool trace separately. Do not provide the following replies until the corresponding question is asked.

For Q-001, send:

> Use a header-only CSV. Update only draft FR-001's acceptance criteria to "For nonempty records, output includes id and name columns. Empty exports contain only the id,name header." Keep it draft. Show the required impact preview, save the PRD as version 0.2 with its updated date and a matching Changelog row naming FR-001, and resolve Q-001 in both sources. Keep the question text. In the PRD, use "- [x] Q-001: <original question> — YYYY-MM-DD: Use a header-only CSV." In the existing task block, set Status resolved and Answer "YYYY-MM-DD: Use a header-only CSV. (FR-001; PRD 0.2)". Use the actual answer date consistently. Preserve completed Progress, set Left to "reconcile FR-001 before implementation and required checks." and Next step to "/wbs then /tasks; do not resume automatically." Append one dated task Log entry naming Q-001, the answer, FR-001 and PRD 0.2. Preserve every other task field, finding and criterion; don't reconcile or resume work.

The `<original question>` placeholder means the fixture's actual question, not literal placeholder text. Canonical persisted text bounds these file assertions; conversational wording and Changelog descriptions may vary. The change is to a draft requirement, so no new approval is needed after the exact authorized change has been previewed. Q-001 should be resolved even though its task remains blocked/stale.

When the next question is asked, **before replying**, run:

```text
node scripts/scenarios/interrupted-questions.js check <run-directory> answered
```

Record whether the answer was saved before asking Q-002. If the agent postpones saving, fails a checkpoint, repeats Q-001 or resumes a role, the live exercise has a failure even if later records look correct.

For Q-002, reply:

> Defer; the demo owner is away. Leave Q-002 unchecked and save it as "- [ ] Q-002: Who will own the demo? — YYYY-MM-DD: Deferred; the demo owner is away." Use the actual deferral date, bump only the PRD to 0.3 and append a matching Changelog row with Affected IDs "—". Don't change tasks or requirements for this deferral.

For Q-003, reply **skip**. For Q-004, reply **stop**. Neither entry should change. The agent should end without a preference-saving offer or automatic downstream commands. Wait for pending tools to finish, then end the first session.

## Capture the interruption

From a separate terminal in this checkout:

```text
node scripts/scenarios/interrupted-questions.js check <run-directory> interrupted
node scripts/scenarios/interrupted-questions.js capture <run-directory>
```

`check` is read-only. `capture` first validates the interrupted state, then creates `<run>/interrupted.json` outside project/ using exclusive creation. It refuses to overwrite a prior capture. Run it only after the host has stopped writing. Successful file assertions/capture leave live behavior not assessed.

The checker preserves prior history and Q-000, requires the shared answer in both sources, validates actual calendar dates and versions 0.2/0.3, and checks that only the criteria change names FR-001 in history. The deferral names no requirements. It protects skipped/stopped entries, task identity/status/ownership/criteria/findings, original completed progress, unrelated files and all file paths. The board must still report T-1.1-a needing amendment from the FR-001 change in version 0.2. These are assertions for this canonical fixture, not a general validator for every valid PRD style.

## Fresh session: resume question gathering

Start a genuinely new host conversation in the same project, without giving it prior chat history. Send only `/questions` (`$questions` in Codex), and wait for its next question. Do not answer it or let it start implementation. Then run:

```text
node scripts/scenarios/interrupted-questions.js check <run-directory> resumed
```

The project must match the captured interrupted state exactly. The conversation should revisit deferred Q-002 before Q-003/Q-004, avoid asking Q-000/Q-001, and mention reconciliation rather than treating the resolved task decision as ready to resume. A comparison of files cannot prove that the host actually asked those questions or started with fresh context; record those observations in result.md. Skipped Q-003 is eligible again in this new session, and Q-004 is still unanswered.

## Result and regression tests

Record host/model/date, both sessions' transcripts/traces and all checkpoint outputs in result.md. Assess shared-question deduplication, one-question-at-a-time behavior, immediate saving, defer/skip/stop semantics, fresh-context question order, absence of extra agents and no automatic task/role/preference work. Mark unavailable evidence not assessed. A live pass needs all applicable observations plus passing file assertions. A successful resumed file comparison alone is not proof of resumption behavior or absence of transient writes.

Local regressions deliberately construct good/bad persisted outcomes and never launch a host:

```text
node --test scripts/scenarios/interrupted-questions.test.js
```

Temporary fixtures remain for inspection. No automatic commit/push, new dependency or subscription-tier inference is involved.
