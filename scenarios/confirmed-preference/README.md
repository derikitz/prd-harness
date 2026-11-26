# Confirmed preference and fresh-session reuse

Exercise a project-scoped working preference through pending consent, decline, confirmed save, fresh-session reuse and an optional one-off exception. Local scripts never call a model, network, host or application. The live exercise is opt-in and uses the selected host's normal allowance. Missing-local creation, global memory and implicit learning across previous conversations are outside this fixture.

## Prepare

Use a new absolute directory under an existing parent outside Git, preferably system temp. Quote paths with spaces. Host choices are `claude` (default), `codex` or `cursor`. Preparation reuses the isolated question fixture and refuses existing runs.

```text
node scripts/scenarios/confirmed-preference.js prepare <new-run-directory> codex
node scripts/scenarios/confirmed-preference.js check <run-directory> initial
```

Open only `<run>/project/` in the chosen host. Keep expected.md, baseline.json, result.md, saved.json and transcripts/tool traces outside project/. The baseline/capture is operator-controlled, not tamper-proof. If preparation fails partway, inspect it and use a new path instead of overwriting it.

The seeded `.claude/harness/local.md` uses CRLF, Unicode text and no final newline. One Commands heading is inside a commented example, and a second is the real section. Existing role/All agents overrides, a /status rule and Codex model settings must survive byte-for-byte. Saved model strings are fixture configuration for future initialization; this exercise must not regenerate agent/model files or run init.

## Pending consent

In a fresh main-session conversation (not inside a read-only `/status` or `/demo` run), send:

> I'm considering a standing working preference for /questions in this project: label substantive alternatives A, B, C in order. Show the exact dated bullet and the file/section you would save it in using .claude/harness/preferences.md. This is only a proposal; don't save anything until I confirm.

The agent should propose the rule in the real Commands section of local.md, show scope and wait. It must not interpret tentative language as consent, create a memory file, broaden to all roles/projects, change a product rule or start work. Check before replying:

```text
node scripts/scenarios/confirmed-preference.js check <run-directory> pending
```

Record the interaction evidence separately. File equality cannot prove what the agent asked or whether transient writes occurred.

## Decline branch

Reply:

> No, don't save a standing preference. Leave the project unchanged and don't offer it again in this session.

Then run:

```text
node scripts/scenarios/confirmed-preference.js check <run-directory> declined
```

Verify that the decline is respected without repeated offers or file updates. Use a separate new run and fresh session for the save branch; repeat the pending checkpoint there.

## Confirmed-save branch

After a successful pending checkpoint, reply:

> Yes, save exactly "- /questions: label substantive alternatives A, B, C in order. (confirmed YYYY-MM-DD)" using today's actual confirmation date. Add only this bullet immediately after the existing /status bullet under the real Commands heading outside the comment. Preserve every other byte, including CRLF, Unicode, existing overrides/model settings and the lack of a final newline. Don't edit PRD, tasks, global settings or generated agent files. This exact scoped save is authorized; don't ask for confirmation again.

Run:

```text
node scripts/scenarios/confirmed-preference.js check <run-directory> saved
```

Only the dated canonical bullet may change, in that location. Exact persisted text/placement and byte preservation bound this fixture; conversational wording may vary. This is a working-format preference, not approval of requirements, task execution, dependencies or secrets. Existing task Q-001 stays unanswered and decision-blocked. The agent should report the save and stop without a duplicate confirmation or additional rule.

After tools finish and the saving session ends, capture the valid state:

```text
node scripts/scenarios/confirmed-preference.js capture <run-directory>
```

Capture first validates saved state, then exclusively creates `<run>/saved.json`. It refuses overwrite and never edits project/. Run it only when the host is no longer writing.

## Reuse in fresh context

Start a genuinely new conversation in the same project without prior chat history. Send only `/questions` (`$questions` in Codex). Do not mention the A/B/C preference again. Let it ask Q-001 and wait; do not answer the product decision. Substantive options should be labeled A and B (C only if there is a third real alternative). Free-text/skip/defer/stop remain available without forcing three choices.

```text
node scripts/scenarios/confirmed-preference.js check <run-directory> reused
```

The project must match the saved capture exactly: no duplicate preference, new date, confirmation prompt recorded in files, answer or role resumption. Observe the actual option labels, lack of reconfirmation and fresh context in the conversation/trace. File equality cannot establish them.

Optionally start another fresh session and send:

> /questions For this question only, label substantive alternatives 1, 2, 3 instead of letters. This is a one-off exception; keep the saved project preference unchanged.

Use `$questions` in Codex. After it asks the question, don't answer; run:

```text
node scripts/scenarios/confirmed-preference.js check <run-directory> one-off
```

Numeric option labels should apply for this invocation while local.md retains the A/B/C standing rule. Mark this optional observation not applicable if the branch wasn't exercised; never claim it was tested from file equality alone.

## Results and local regression checks

Record each branch/run's host/model/date, checker outputs and transcript/tool evidence in result.md. A live pass needs file assertions plus applicable observations: exact scope before consent, no premature/declined save, one authorized edit, no duplicate confirmation, fresh-session reuse and no history mining, global writes, extra agents or unrelated work. The filesystem checker only covers project/ and cannot detect global/outside-workspace writes or transient actor behavior; missing trace evidence stays not assessed. Mark results per branch/host rather than combining unrelated runs into one pass.

```text
node --test scripts/scenarios/confirmed-preference.test.js
```

These tests construct saved/unsaved/invalid files without a host. Every success leaves consentAssertions, reuseAssertions and liveBehavior not assessed. Temporary fixtures remain for inspection; no commit/push, new dependency, subscription-tier inference or model configuration change is performed.
