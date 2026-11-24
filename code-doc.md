# Code Doc

This map starts with the scenario tooling added in the current task. Existing package code is mapped only where this tool calls it.

## Stack
- JavaScript, CommonJS; Node >=18 from package.json. Local verification uses Node 26.4.0.
- No runtime framework or third-party dependency for scenario tooling.

## Scenario checks
| Item | Location | Purpose and connections |
|---|---|---|
| `prepare` | scripts/scenarios/approved-requirement.js | Creates a new run directory, installs the current kit with bin/cli.js, writes synthetic PRD/WBS/tasks, and snapshots project file hashes outside the live project. Refuses existing run paths. |
| `snapshot` | scripts/scenarios/approved-requirement.js | Recursively hashes regular project files, rejects links/special entries and includes directory paths; used before/after to detect extra, missing or modified records. |
| `writeProject`, `tableLines` | scripts/scenarios/approved-requirement.js | Internal helpers: write known fixture files beneath the new project; parse Markdown table lines into cells for approved PRD assertions. |
| `check` | scripts/scenarios/approved-requirement.js | Read-only pending/declined/approved assertions. Approved checks inspect PRD rows/history and call board.readBoard for amendment/follow-up gaps. File success never means interaction success. |
| `checkApprovedPrd` | scripts/scenarios/approved-requirement.js | Allows only FR-001's JSON export change, a later numeric version, updated date and one dated Changelog row; preserves unrelated content. |
| `main` | scripts/scenarios/approved-requirement.js | Explicit prepare/check CLI; reports usage/assertion errors with a nonzero exit. Never calls a model or starts a live exercise. |
| `init` | bin/cli.js | Existing installer called noninteractively by prepare; installs commands/agents without downloading skills. |
| `readBoard` | .claude/harness/board.js | Existing parser reused by the checker to verify stale requirement handling; returns counts/tasks/ready/gaps without writes. |

## Conventions
Maintainer scripts stay under scripts/ and are not included in the npm package. Tests use Node's built-in test runner. Scenario runs should be outside this checkout; their project subdirectory is the only live agent workspace.

## Libraries Used
- Node built-ins `fs`, `path`, `os`, `crypto`, `child_process`, `assert/strict` — fixture generation and assertions.
- Node built-in `node:test` — scenario checker regression cases.
