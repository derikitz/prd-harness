# Code Doc

This map covers scenario tooling. Existing package code is mapped only where these tools call it.

## Stack
- JavaScript, CommonJS; Node >=18 from package.json. Local verification uses Node 26.4.0.
- No runtime framework or third-party dependency for scenario tooling.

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

## Libraries Used
- Node built-ins `fs`, `path`, `os`, `crypto`, `child_process`, `assert/strict` — fixture generation and assertions.
- Node built-in `node:test` — scenario checker regression cases.
