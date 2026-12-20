# Code Doc

This map covers scenario tooling. Existing package code is mapped only where these tools call it.

## Stack
- JavaScript, CommonJS; Node >=18 from package.json. Local verification uses Node 26.4.0.
- No runtime framework or third-party dependency for scenario tooling.
- Existing Git integration: task-path resolution is verified with Git 2.49.0.windows.1; no new package is required.
- Optional test syntax parser: Python 3.13.3 standard-library tomllib locally. Codex CLI 0.171.0-alpha.13.2 observed via --version only; no live agent compatibility claim.

## Scenario checks
| Item | Location | Purpose and connections |
|---|---|---|
| `prepare` | scripts/scenarios/approved-requirement.js | Creates a new run directory, installs the current kit with bin/cli.js, writes synthetic PRD/WBS/tasks, and snapshots project file hashes outside the live project. Refuses existing run paths. |
| `snapshot` | scripts/scenarios/approved-requirement.js | Recursively hashes regular project files, rejects links/special entries and includes directory paths; used before/after to detect extra, missing or modified records. |
| `writeProject`, `tableLines` | scripts/scenarios/approved-requirement.js | Write known fixture files beneath the new project; parse Markdown table lines into cells for approved PRD assertions. snapshot/writeProject are also reused by the decision-blocker scenario. |
| `check` | scripts/scenarios/approved-requirement.js | Read-only pending/declined/approved assertions. Approved checks inspect PRD rows/history and call board.readBoard for amendment/follow-up gaps. File success never means interaction success. |
| `checkApprovedPrd` | scripts/scenarios/approved-requirement.js | Allows only FR-001's JSON export change, a later numeric version, updated date and one dated Changelog row; preserves unrelated content. |
| `main` | scripts/scenarios/approved-requirement.js | Explicit prepare/check CLI; reports usage/assertion errors with a nonzero exit. Never calls a model or starts a live exercise. |
| `init` | bin/cli.js | Existing installer called noninteractively by prepare; installs commands/agents without downloading skills. |
| `readBoard` | .claude/harness/board.js | Existing parser reused by the checker to verify stale requirement handling; returns counts/tasks/ready/gaps without writes. |
| `prepare`, `check`, `main` | scripts/scenarios/decision-blocker.js | Prepare role-specific projects without Git and compare initial/parked state against an operator-controlled baseline. Reuse snapshot/writeProject and board.readBoard. Only the target task can move/change; live role behavior stays unassessed. CLI never starts a host. |
| `parseTask`, `checkParkedTask`, `preservedLines` | scripts/scenarios/decision-blocker.js | Parse unique task sections/frontmatter, validate blocked decision/role fields, preserve findings/criteria and earlier progress/notes/log entries. parseTask is also reused for PRD/task assertions in the interrupted-session scenario. |
| `prepare`, `check`, `capture`, `main` | scripts/scenarios/interrupted-questions.js | Reuse decision-blocker preparation for a fresh project, then seed shared PRD/task questions. Read-only staged checks protect recorded answers/deferrals and unchanged ownership; explicit capture writes a validated interruption snapshot outside project/ once. No model calls. |
| `validatePrd`, `validateTask`, `entryDate`, `isDate` | scripts/scenarios/interrupted-questions.js | Validate canonical persisted fields and dates while preserving other PRD/task content. Reuse parseTask's unique frontmatter/sections; compare PRD history and keep the blocked task's old version visible to the board. |
| `prepare`, `check`, `main` | scripts/scenarios/project-briefing.js | Reuse isolated question-session preparation, seed a mixed board and store operator-only expected board evidence. Initial/briefed checks require byte-identical files and unchanged paths/directories; never score the live response or launch a host. |
| `writeTask`, `verifyBoard` | scripts/scenarios/project-briefing.js | Write known synthetic task variants and validate fixture counts, gate/ready order, blocked reasons and waiting/claimed roles using existing readBoard/formatBoard; used in preparation and checks. |
| `prepare`, `check`, `main` | scripts/scenarios/milestone-walkthrough.js | Reuse the parked-question fixture, seed partial milestone/CLI/evidence records and store an operator-only board reference. Initial/walkthrough checks protect every project file; no host/app execution or response scoring. |
| `writeRecordedTask`, `verifyFixture` | scripts/scenarios/milestone-walkthrough.js | Seed the three recorded-complete evidence variants and verify selected task counts, uncovered done requirement, stale preview task, blocked export and documented command shape via existing readBoard/parseTask helpers. |
| `prepare`, `check`, `capture`, `main` | scripts/scenarios/confirmed-preference.js | Reuse isolated question preparation, seed existing local overrides/model settings and validate consent/decline/saved/reuse states. Only a confirmed command-scoped bullet may change; capture writes validated operator evidence outside project once, never runs a host. |
| `validateLocal` | scripts/scenarios/confirmed-preference.js | Match one dated canonical rule under the real Commands section, preserving all other local bytes including commented example headings, CRLF, Unicode and no final newline. Used by saved/reused/one-off checks. |

## Conventions
Maintainer scripts stay under scripts/ and are not included in the npm package. Tests use Node's built-in test runner. Scenario runs should be outside this checkout; their project subdirectory is the only live agent workspace.

The two preparers repeat the small installer invocation; snapshot/file-writing helpers are reused. The decision-blocker preparer rejects Git ancestors so a fixture cannot inherit the checkout's Git state. No general scenario framework has been introduced.

## Coordinator finalization
| Item | Location | Purpose and connections |
|---|---|---|
| `taskPaths` | .claude/harness/board.js | Read-only exact-ID lookup for the main session: current task path, matching tracked index/HEAD paths and HEAD identity. Used by `board.js task-paths <id>` before scoped task-document staging. Rejects duplicate live copies, status/folder mismatch and tracked predecessor paths reused by a different/invalid record. |
| `trackedTaskPaths` | .claude/harness/board.js | Find candidate task blobs in the index or a fixed HEAD revision, then confirm exact frontmatter identity without trimming blob contents. Returns only direct Markdown task files under status folders; used by taskPaths. |
| Closeout procedure | .claude/harness/finalization.md | Main-session reconciliation of attributable shared task/WBS/notes leftovers at entry and completion/parking/handoff across runs. Includes current-task or separate bookkeeping commits, shared-file hunk isolation, manual-commit overrides, tracked moves, recoverable cleanup and separately authorized publication. Referenced by next/role runs/auto; specialists retain their write boundaries. This is an agent procedure, not an automatic Git mutation engine. |
| Git fixture tests | scripts/task-finalization.test.js | Use isolated local repositories to verify tracked deletion/current addition staging, exact-ID filtering, read-only planning, cross-run bookkeeping-only commits and shared-document hunk isolation, plus command installation. Never publish or mutate this repository's index; do not establish live agent adherence. |

## Task scope guardrails
| Item | Location | Purpose and connections |
|---|---|---|
| `checkScope` | .claude/harness/scope-check.js | Read-only full-SHA baseline/report comparison. Runs from the worktree root or any folder in it, always compares the whole repository and uses repository-root-relative paths (project-folder prefix in a monorepo). Unions base-to-worktree and base-to-index paths plus non-ignored untracked files; returns changed/unreported/unchanged lists and pathsMatch, always requiring content review. Rejects invalid reports, non-ancestor bases and unmerged entries; uses NUL-separated Git output and disables optional Git index locks. Called by main/CLI and fixtures, never stages or executes project code. |
| `main` | .claude/harness/scope-check.js | CLI takes task ID, base SHA and an external JSON array of path/reason entries. Rejects reports inside the worktree, prints path-result JSON with exit 0/1, and reports invalid input/Git failures visibly. |
| Scope procedure | .claude/harness/scope-guardrails.md | Shared validated delegation brief, deviation rules and explained-path/content checks for next, role runs and specialists. Records Scope base in existing Notes, preserves it through fixes/WIP and updates only after verified main sync. Coordinator handles reports/shared bookkeeping; reviewer remains read-only. No-Git and concurrent/ignored/nested-content limits are explicit. |
| Scope fixtures | scripts/scope-guardrails.test.js | Local Git/temp projects verify full task diffs, index-only edits, renames/untracked/deletions, invalid/stale/omitted reports, non-ancestor bases, linked worktrees/main sync, CLI failures, read-only preservation and supported-host installation. No live model behavior is claimed. |

## Reviewer permission audit
| Item | Location | Purpose and connections |
|---|---|---|
| Reviewer permission guidance | .claude/harness/reviewer-permissions.md | Documents retained Bash access and instruction-based reviewer restrictions across hosts, command side effects, existing main/tester evidence routing, official control limits and an opt-in disposable-project live runbook. Referenced by reviewer, WORKFLOW and README; installs through the existing harness copy without settings/hooks or adapter changes. |
| Permission regression fixtures | scripts/reviewer-permissions.test.js | Validate the retained Claude tools, generated host instructions and byte-preservation of pre-existing permission configs during init --force. A temporary Node subprocess demonstrates write capability, not live host enforcement. No root configuration/index changes or model calls. |

## Skill invocation and loading
| Item | Location | Purpose and connections |
|---|---|---|
| `skillFiles` | bin/adapters.js | Existing command-to-skill generator now emits a Codex-native agents/openai.yaml beside each explicit-only workflow when Codex is selected. Carries policyFor linking metadata to its owning SKILL.md; preserves existing argument conversion, host selection and Claude field. No policy is emitted for status/demo or Cursor-only installs. |
| `init` policy ownership guard | bin/cli.js | Before installing generated invocation metadata, skip it if policyFor points to an unmarked skill. All generated skill/policy/agent files require the explicit kit marker for force replacement, preserving custom harness references and unmarked legacy files. Does not alter agent capabilities/configs. |
| `isKitFile` | bin/adapters.js | Existing ownership classifier retains optional allowLegacy (default true) for callers; installation passes false for all generated files so arbitrary harness links never establish ownership. |
| Invocation/loading guide | .claude/harness/skill-loading.md | Defines explicit mutating workflows, discoverable read-only commands, on-demand references/domain preloads, custom metadata limits and opt-in live checks. Linked by WORKFLOW/README; retains command layout and names. |
| Invocation fixtures | scripts/skill-invocation.test.js | Verify command classification, host generation/install policy, retained preloads, upgrade/no-force behavior and preservation of custom skills/metadata/configs. File checks do not establish live host enforcement. |

## Codex agent compatibility
| Item | Location | Purpose and connections |
|---|---|---|
| `codexAgent` | bin/adapters.js | Emits documented required TOML fields and optional saved model. Converts declared scalar domain-skill names into instruction-directed .agents/skills references for security/reviewer, validates names, and reuses loaded guidance. Does not emit Claude tool/preload fields, feature grants or inherited-session overrides. Cursor output remains separate. |
| Generated agent ownership | bin/cli.js | Uses strict marker recognition for force replacement of Codex/Cursor agents as well as skills. Unmarked custom/legacy files with harness links are preserved and reported for manual review; marked files still upgrade. |
| Codex guide | .claude/harness/codex-agents.md | Documents inherited permissions/skills/effort, supported opt-in capability reductions, model/custom-file behavior and live evidence limits. Linked from README/WORKFLOW. No native capability settings are installed. |
| Agent fixtures | scripts/codex-agents.test.js | Verify role schema, escaped/omitted models, declared installed domain references, retained invocation policy, parent/local byte preservation, marked updates/custom skips and optional standard-library TOML parsing. No live agents/models used. |

## Efficiency baseline

| Item | Location | Purpose and connections |
| --- | --- | --- |
| Reuse fixture generator | `scripts/scenarios/efficiency-reuse.js` | Creates a fresh disposable project using the local installer and the existing `writeProject` helper. Seeds one ready CLI task and an existing formatter. Used by the baseline runbook alongside the decision blocker generator. Requires a new absolute directory and performs no model calls. |
| Engineer reuse check | `.claude/agents/engineer.md` | Guides the engineer from existing project solutions to standard library or platform features, then installed dependencies. The installer copies the Claude role and the adapters carry the same instruction body into Codex and Cursor. |
| Engineer implementation choice | `.claude/agents/engineer.md` | Extends the engineer's scope step with guidance on the smallest maintainable change that meets all acceptance criteria. Uses the same Claude source and Codex/Cursor adapters as the reuse check. |
| Scope simplification proposals | `.claude/agents/engineer.md`, `.claude/harness/scope-guardrails.md` | Routes meaningful scope tradeoffs to the main session. Optional decisions use PRD Open Questions and blockers use the existing Decision Inbox and parking flow. Both feed `/questions`. |
| Implementation completeness | `.claude/agents/engineer.md` | Guides the engineer to trace affected consumers and supporting artifacts, fix shared causes where justified, and preserve safeguards when simplifying. |
| Review context | `.claude/agents/reviewer.md` | Directs the reviewer to examine affected callers and data flows, and to state material operating assumptions without broadening the review. |
| Actionable review findings | `.claude/agents/reviewer.md` | Guides the reviewer to verify evidence, describe concrete failure cases and fixes, and separate required fixes from suggestions under the existing verdict. |
| Compact role handoff | `.claude/harness/scope-guardrails.md` | Extends the validated brief with the next action and relevant paths, findings and verification evidence. Both `/next` and role runs use it and keep detailed evidence in existing task sections. |
| Resume brief | `.claude/harness/role-runs.md` | Uses the existing task record and verified current state to identify the last completed action, remaining checks or blockers, and the next step for `/next` and role recovery. |
| `findSymbols` | `.claude/harness/symbols.js` | Searches the current source tree on demand under file, entry, read, time and output limits. Ranks case-insensitive declaration matches by name relevance and shared paths. Returns source locations and coverage information. The engineer uses it when the code map leaves a gap. |

## Verification

| Item | Location | Purpose and connections |
| --- | --- | --- |
| `fingerprint` and `run` | `.claude/harness/verification-state.js` | Captures or compares the caller's explicit working files using canonical path, executable mode and content digests. The installed CLI distinguishes match, stale and comparison errors. Used by testers, reviewers and the main session through the guardrail guidance. |
| Verification evidence | `.claude/harness/scope-guardrails.md` | Defines how to attach a tested revision or working inputs to check results in existing task records and confirm coverage before reusing them. |
| Verification coverage and order | `.claude/agents/tester.md`, `.claude/agents/reviewer.md` | Applies focused-first execution, coverage rationale and material-gap reporting to existing task evidence. Generated roles inherit the same instructions. |
| Verification exercises | `scripts/scenarios/verification-mutation.js`, `scripts/scenarios/verification-gates.test.js`, `scenarios/verification/README.md` | Runs a targeted test unchanged and with a deliberate fault in a temporary copy. The independent Git fixture combines scope and freshness checks. The runbook reuses existing fixtures for opt-in checks that need observation of role actions. |

## Technical debt

| Item | Location | Purpose and connections |
| --- | --- | --- |
| Accepted technical deferrals | `.claude/harness/technical-debt.md` | Defines the task Notes and approved TODO format and routes evidence of a trigger through the existing bug, task or requirement workflow. Loaded on demand from workflow and scope guardrails. |
| On-demand deferral summary | `.claude/harness/technical-debt.md` | Uses scoped task Notes and mapped TODOs to summarize accepted decisions, flag missing limits or triggers, and cite recorded evidence without changing files or task state. |

## Visibility

| Item | Location | Purpose and connections |
| --- | --- | --- |
| `report`, `readEffort` | `.claude/harness/task-report.js` | Read an exact task from the existing board and Log, summarize task state and workflow transitions, and present opt-in metrics with coverage and usage source. Called only by the read-only task report CLI. |
| Run visibility guide | `.claude/harness/run-visibility.md` | Describes opt-in observations inside the existing task Log and explains the evidence and usage boundaries of the report. |
| `readRunLimits`, `planBatch` | `.claude/harness/run-limits.js` | Validates optional project-owned settings and computes an effective batch limit. Board claim paths use the reader under the existing shared lock. The command procedures apply batch and supplemental handoff limits. |

## Libraries Used
- Node built-ins `fs`, `path`, `os`, `crypto`, `child_process`, `assert/strict` — fixture generation and assertions.
- Node built-in `node:test` — scenario checker regression cases.
