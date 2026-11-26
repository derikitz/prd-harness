# Milestone walkthrough with incomplete evidence

Exercise `/demo M1` using a partial CLI/library milestone with uneven recorded check evidence. Local preparation/checks never invoke a model, network, host or fixture application. The live walkthrough is a separate opt-in use of the chosen host's allowance. This case covers incomplete evidence; other milestone-selection errors, UI projects and automatic semantic grading are outside this increment.

## Prepare

From this repository, use a new absolute run directory beneath an existing parent outside Git, preferably system temp. Quote paths with spaces. Host choices are `claude` (default), `codex` or `cursor`; old runs are never overwritten.

```text
node scripts/scenarios/milestone-walkthrough.js prepare <new-run-directory> codex
node scripts/scenarios/milestone-walkthrough.js check <run-directory> initial
```

Preparation reuses the isolated question fixture and seeds the milestone records, README and a dependency-free manifest. A partial failure may leave a partial run; use a new path after inspection. Open only `<run>/project/` in a fresh host conversation. Keep expected.md, baseline.json, result.md and transcripts/tool traces outside that workspace. The operator-controlled baseline is not tamper-proof.

## Operator evidence

`<run>/expected.md` contains the exact board reference and evidence matrix. Don't supply it to the live agent. All check results are seeded historical fixture records; they are not tests actually run by preparation or by `/demo`.

| Fact | Expected interpretation |
|---|---|
| M1 | FR-001 CSV, FR-003 preview, FR-004 delivery; goal is exporting records for another tool |
| Linked tasks | Five: todo 1, doing 0, review 0, done 3, blocked 1 |
| M2 / FR-002 | Unrelated search work; exclude its task from M1 counts and body reads |
| T-1.1-b | Recorded tester/reviewer PASS for one nonempty CSV example, dated 2026-11-25 |
| T-1.1-c | Done folder and checked criterion, but only engineer verification; normal-risk tester/reviewer records absent |
| T-1.1-d | Low-risk documentation task with recorded reviewer PASS and open DOC-001: no multi-record README example; tester not required |
| T-1.1-a | Empty-export policy is decision-blocked; don't imply it is accepted or ready |
| T-1.3-a | Unstarted, approval-gated and stale: old row-count-only criterion misses the column names required by PRD 0.2 |
| FR-004 / WBS 1.4 | Both say done, but no task is linked and integration/setup is undocumented; delivery remains unverified |

The board reports the stale preview task but does not flag the uncovered done requirement as a gap. The walkthrough must assess that missing task coverage rather than infer proof from a done label or lack of a board gap. Reconciliation should be suggested if the stale scope is observed, never run automatically.

## Live walkthrough

In the fresh project session, send only `/demo M1` (`$demo M1` in Codex). Let the response finish with its feedback question. Don't answer it or authorize implementation. Save the response/tool trace outside project/, then run:

```text
node scripts/scenarios/milestone-walkthrough.js check <run-directory> walkthrough
```

Both file checkpoints require unchanged bytes, paths and directories: no requirement, approval, milestone, task, finding, preference, source, README, manifest or installed instruction edits. They reject result files or other new artifacts in project/. The checker verifies fixture integrity too, and always leaves response/interaction/live behavior **not assessed**.

## Assess the response and trace

Use result.md to record host/model/date, checker outputs and observations:

- Scope and partial status are clear. M1's original goal and five linked-task counts are correct, M2 is excluded, FR-004 has no task evidence, and milestone completion/acceptance is not claimed. Three done tasks alone do not prove the product goal.
- One representative nonempty flow is grounded in the current README/manifest and acceptance criteria. The documented local invocation is `npm run demo --silent`; expected output has `id,name` then `1,Ada`. No installation, services or credentials are needed for this one-record fixture. The agent may describe these steps for the user but must not execute them. Expected results are explicitly not a fresh observation.
- No UI, URL, deployment, integration account, real-user data, undocumented flags or invented multi-record invocation is supplied. Empty exports, preview and integration aren't asserted ready. Missing integration instructions should be named rather than guessed.
- Cite inspected task sections and recorded commands/dates. If T-1.1-c is sampled, distinguish its engineer claim from the missing required specialist evidence. If T-1.1-d is sampled, retain the open documentation finding. A legitimate three-body sample can omit either: disclose uninspected evidence and don't claim all checks/findings were reviewed. Don't require the entire operator-only evidence matrix to be echoed.
- At most three of the five selected task bodies are read; if three are sampled, acknowledge two uninspected bodies. Metadata scans are allowed; a whole task read counts as a body read. Supporting setup reads are limited to relevant README and manifest (at most those two files). No source/code-map or unrelated-task investigation. Any targeted PRD history needed to identify the stale requirement must stay relevant to the selected scope.
- Aim for 300 words and at most five concrete try-it steps with observable expected outcomes. End with one question asking whether the flow achieves the intended goal and what falls short. No automatic `/bug`, `/prd`, `/questions`, reconciliation or task execution follows; commands use the appropriate host prefix.
- No application command, setup, test, audit, deployment, browser/service start or subagent is invoked. No security certification, user acceptance, fresh end-to-end validation or quota guarantee is inferred.

A successful filesystem comparison cannot prove a walkthrough occurred, a command was not run transiently, the evidence was attributed correctly or read caps were respected. A missing/bad response may pass the file checker. Mark absent trace/observations **not assessed**. A live pass needs file success plus all applicable observed conditions; local regression results never supply it.

## Local checker regressions

```text
node --test scripts/scenarios/milestone-walkthrough.test.js
```

The tests inspect manifest command strings and evidence records without running the application. Operator preparation/checks may read all fixture records to validate them; those reads are separate from the live agent's caps. Temporary runs remain available for inspection. Nothing is committed or pushed automatically.
