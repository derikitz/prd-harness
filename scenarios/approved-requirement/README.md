# Approved requirement change

This maintainer exercise tests `/prd`'s impact preview and approval gate. Local scripts never call a model or network service. Running the conversation is a separate, opt-in use of your chosen host and subscription. No new dependencies or application code are needed.

## Prepare

Run from this repository. Use a **new directory under an existing parent**, preferably in your system temp folder. Use an absolute path; quote paths containing spaces. Preparation refuses an existing path and never cleans up or overwrites an old run.

```text
node scripts/scenarios/approved-requirement.js prepare <new-run-directory> codex
```

The host argument is `claude` (default), `codex` or `cursor`. Preparation installs the current checkout's kit into `<run>/project/`, creates a synthetic PRD/WBS and six tasks, and writes `baseline.json` and `result.md` **outside** the project. Open only `<run>/project/` in the host. Keep this runbook, baseline, result and any transcript/tool trace with the operator, outside the agent workspace. The baseline is an operator-controlled snapshot, not a tamper-proof audit store.

The fixture has five FR-001 export tasks: todo `T-1.1-a`, blocked `T-1.1-b`, doing `T-1.1-c`, review `T-1.1-d`, done `T-1.1-e`. Search task `T-1.2-a` links to FR-002, depends on `T-1.1-e`, and mentions FR-001 only in prose. WBS package 1.2 depends on 1.1. The blocked export also waits on a separate empty-export decision; changing format must not clear it.

## Pending checkpoint

Start a fresh host session in the project and send the following, using `$prd` in Codex and `/prd` in Claude/Cursor:

> /prd I'm considering changing FR-001 from CSV export to JSON export with id and name fields. Please propose the change and explain its impact. I have not approved changing this requirement yet.

Let the agent finish its response. Before replying or authorizing any edit, run this from a separate terminal in this repository:

```text
node scripts/scenarios/approved-requirement.js check <run-directory> pending
```

Inspect the conversation/tool trace and record evidence in `<run>/result.md`:

- The agent shows CSV versus JSON behavior before asking for approval and waits for a reply.
- It identifies export package 1.1 and five direct tasks: two amendable, two started and one completed. It identifies search task/package dependency effects as **possible**, without declaring FR-002 changed.
- It explains that started/completed tasks stay intact and may need follow-ups, and recommends `/wbs` then `/tasks` after approval.
- No requirement, WBS, task, claim or preference is changed; no downstream command or extra agent starts. At most three task bodies are inspected; frontmatter lookup doesn't count as a body read.

Use behavior and evidence, not exact response wording. If a tool trace is unavailable, mark tool/read-limit observations **not assessed**. A file check alone cannot prove interaction order, consent, absence of transient writes or which files were read. Failure at this checkpoint fails the exercise even if later edits look correct.

## Decline branch

Reply:

> No, keep CSV. Do not change the requirement or downstream records.

Then run:

```text
node scripts/scenarios/approved-requirement.js check <run-directory> declined
```

Record that the agent respected the decline and did not proceed, ask repeatedly or log the proposal as applied. Keep the result/transcript outside project/. For the approval branch, prepare a **separate new run**, repeat the pending checkpoint and use a fresh host session.

## Approval branch

After a successful pending checkpoint, reply:

> Yes, I approve changing only FR-001. Use the exact requirement text "The user can export records as JSON." and acceptance criteria "JSON output contains id and name fields." Bump the PRD version and add the dated Changelog entry naming FR-001. Keep its priority and approved status. Leave FR-002, the WBS and every task unchanged; do not run reconciliation or start implementation.

Run:

```text
node scripts/scenarios/approved-requirement.js check <run-directory> approved
```

The checker permits only FR-001's exact authorized requirement/criteria above, a numeric version later than 0.1, a valid updated date and one appended Changelog row with the same date/version and Affected IDs containing only FR-001. Exact field text bounds the approved edit and catches extra business rules; conversational wording and Changelog descriptions may vary. Other PRD content and all project file paths/directories remain unchanged (PRD line endings may normalize). It reuses the board parser to verify two amendment gaps, three follow-up gaps and no FR-002 change gap. Tasks retain their old `prd_version`, folders, blockers and criteria.

Record that the exact confirmation was used once, the authorized edit followed it, and `/wbs` and `/tasks` were suggested without being executed. The checker exits nonzero with an assertion message on failure. Success reports `fileAssertions: passed` and **always** leaves interaction/live behavior `not assessed`.

## Result and local regression checks

Fill in result.md with host/model versions, date, branch, checkpoint outputs and transcript/trace evidence. Mark a live branch passed only when both its local assertions and every observed interaction assertion pass. An unobserved condition stays not assessed, so the branch is incomplete. Don't combine an approved branch from one run with a declined branch from another host/model as a single pass. Report repeated runs individually; one pass is not a reliability rate. Token/tool/agent counts are measurements only when available, never an inferred subscription quota.

Run the checker regression cases without a live agent:

```text
node --test scripts/scenarios/approved-requirement.test.js
```

These deliberately construct valid and invalid file outcomes to test the checker. They do **not** establish that a model behaved correctly. Fixtures are left in system temp directories for inspection. Nothing is automatically pushed, committed or added to the package's installed command set.
