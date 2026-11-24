# Tests

This package has no automated tests yet. Checks so far were manual: `init` run against temporary folders.

## How to Run
- All tests: none yet
- Manual check: `node bin/cli.js init <empty folder> --agent=codex,cursor [--force]`

## Test Cases
| Case | Covers (task / requirement) | Type | Location or steps | Last result |
|---|---|---|---|---|
| `init --agent=codex` writes subagents and skills | `bin/adapters.js` `adapterFiles` | manual | init into an empty folder, check `.codex/agents/`, `.agents/skills/` | passed 2026-11-05 |
| Codex model prompt saves and reuses answers | `bin/cli.js` `askCodexModels`, `saveCodexModels` | manual | run init with typed answers, re-run with `--force`, check `local.md` and `model =` lines | passed 2026-11-05 |
| `--force` keeps a same-named file the project wrote | `bin/cli.js` `isKitFile` | manual | edit a generated skill/agent file, re-run with `--force` | passed 2026-11-05 |
| `scripts/update-security-audit.js` refreshes the vendored skill | maintainer script | manual | `node scripts/update-security-audit.js`: no diff when already current | passed 2026-11-05 (default branch only; a pinned full hash was not tried) |
| `init --update-skills` | `bin/update-skill.js`, `bin/cli.js` | manual | init with the flag into an empty folder: skill matches the bundled copy, `.agents/skills` copy too; a bad repo URL aborts with nothing written | passed 2026-11-05 |
| `/auto` is installed only for Codex | `bin/adapters.js` `COMMAND_TOOLS` | manual | init with `--agent=cursor` (no auto skill) and `--agent=codex` (auto skill) | passed 2026-11-05 |
| Role routing and recovery | `board.js role-claim` and `role-finish` | manual | Use temporary low/normal/high tasks. Build each, check the risk-specific queues, fail and retry security, replace an active token with `--resume`, and try the old token. Race two claims on one task. Check an approval gate, missing notes, legacy ownership and a project without Git. | passed 2026-11-21 |
| Role command installation | `bin/cli.js init`, `bin/adapters.js` | manual | Initialize separate Codex and Cursor fixtures. Check all four Claude command files, the four generated Codex skills and their exclusion from the Cursor-only skills. | passed 2026-11-21 |
| Questions command installation | `.claude/commands/questions.md`, `bin/cli.js init`, `bin/adapters.js` | manual | Initialize temporary Claude, Codex and Cursor projects. Compare the installed Claude command with the source; check the generated skill name, marker and full body for Codex/Cursor, then repeat with `--force` and compare. | passed 2026-11-24 |
| Project briefing installation | `.claude/commands/status.md`, `bin/cli.js init`, `bin/adapters.js` | manual | Initialize temporary Claude, Codex and Cursor projects. Compare the installed status command with the source and the full generated skill body for Codex/Cursor; repeat with `--force`. Smoke-check the existing board text and JSON on an empty board (zero counts, no ready tasks or gaps). | passed 2026-11-24 |
| Decision inbox installation and board compatibility | WORKFLOW.md Decision Inbox, task/PRD templates, the four agents, next/prd/questions/status commands and role-runs.md | manual | Initialize temporary Claude, Codex and Cursor projects; compare changed sources and every generated adapter file, then repeat adapters with `--force`. Add a decision-blocked task with a Decision needed block under Notes and a dated question/reason in Log. Verify one blocked task, no ready tasks or role queues, no gaps and the question/reason in the text board. | passed 2026-11-24 |
| Impact preview installation and PRD tracking compatibility | `.claude/harness/impact-preview.md`, WORKFLOW.md, prd/questions commands, existing board PRD change tracking | manual | Initialize temporary Claude, Codex and Cursor projects; compare preview instructions and generated adapters, then repeat adapters with `--force`. In a fixture with an FR-001 task in each of the five status folders and a separate FR-0010 task, change FR-001 and append its Changelog row. Verify two amendment gaps and three follow-up gaps, no FR-0010 change gap, and unchanged task files. | passed 2026-11-24 |
| Milestone demo installation | `.claude/commands/demo.md`, status/next discovery hints, WORKFLOW.md, `bin/cli.js init`, `bin/adapters.js` | manual | Initialize temporary Claude, Codex and Cursor projects. Compare the installed demo, discovery hints and workflow with their sources; check generated demo skill name, full body and milestone argument conversion for Codex/Cursor, plus all adapter outputs. Repeat with `--force` and compare again. | passed 2026-11-24 |
| Preference guidance installation and customization preservation | `.claude/harness/preferences.md`, WORKFLOW.md, local template, prd/questions hooks, `bin/cli.js init`, `bin/adapters.js` | manual | Initialize temporary Claude, Codex and Cursor projects; compare installed guidance, initial local.md and adapters. Replace fixture local.md with CRLF customizations, a commented duplicate heading, confirmed preference bullets, a saved Codex engineer model and non-ASCII text with no final newline. Re-run `--force`; assert byte-identical local.md and correct generated adapter/model output. | passed 2026-11-24 |

| Role status and targeted resume | `board.js` status output and the four role command definitions | manual | Install into a temporary Codex project. Follow a high-risk task through handoffs, add a completed checkpoint, resume the tester claim, reject the previous token and a wrong-role resume, and compare text and JSON status. | passed 2026-11-21 |

### Retesting fixes

Manual board check, passed 2026-11-21. Install the harness in a temporary project. For low-, normal- and high-risk tasks, fail final review, apply a fix and finish with `built`. Verify testing runs again and high-risk work also repeats security. For a high-risk security failure, fail the intervening retest and check that both roles retain their fix-round limits. Repeat with `docs-only` and verify the requesting checker receives the task directly. An initial build rejects `docs-only`.

### Cross-session role handoff

Passed 2026-11-21 in an isolated Git project initialized with `--agent=codex`. Five fresh Codex agent sessions followed the installed role instructions for one high-risk input parser, using the task board and assigned worktree for handoffs.

1. Run engineering for one task. Have the first tester save and run one case, log a checkpoint and end its session while holding the claim.
2. Give the replacement tester only the project path and `$next-testers --resume T-1.1-a`. Verify it keeps the original case and adds the remaining coverage. Run security and final review in separate fresh sessions.
3. Verify the merged main checkout against the fixture baseline. Commit `e74f2b8` was its only new commit. All three tests passed on main, the task and WBS package were done, the queues were empty, and the board reported zero gaps. Main was clean, the merge lock released, the worktree detached and the task branch removed.

The reviewer had to find the tester's files under Tests as well as Changed files, and stage the deletion at the original tracked todo path. Automatic UTC log dates also differed from the Sydney checkpoint dates around midnight.

### Engineering approval

Passed 2026-11-21. In a temporary Git installation, try claiming a gated ready task with and without explicit engineering approval. Verify the approved claim is logged, the build hands off to testing, and a second gated task still requires its own approval. Also verify the board rejects approval for another role, a dependency-blocked task, an ungated task, a duplicate claim, or a combined approval and resume.

### Usage comparison for one high-risk task

On 2026-11-21 two temporary projects started at the same Git commit, `2bec1b8`, with the same installed Codex skills and external-input parser task. In hosted Codex, run `$next` once in one project. In the other, run engineering, testing, security and review in four fresh sessions, each with `--limit=1`. Each manager delegated to fresh specialist agents. The runs were sequential, with one task worktree per project and no fix rounds.

| Observed for the completed task | One `$next` | Four role commands |
|---|---:|---:|
| Manager sessions + specialist starts | 1 + 4 | 4 + 4 |
| Elapsed wall time including handoffs | 3 min 46 s | 5 min 42 s |
| Sessions reading the task / code map / implementation / workflow | 5 / 4 / 3 / 5 | 8 / 5 / 4 / 8 |
| Total session/file reads across those four files | 17 | 25 |
| Squash commit | `840ebf8` | `72209d7` |

Each session reported explicit content reads once per file, excluding tool-only execution and repeated reads within that session. Timings are from dispatch through observed completion. The individual role runs took approximately 1:32, 1:25, 1:18 and 1:27. Both main checkouts passed all three tests and the same independent parser checks. Each finished clean with one task commit and no board gaps.

Actual input, output, cached tokens and subscription usage were unavailable. A standalone CLI attempt blocked before reading the board and was excluded. This single paired run measures context repeated across sessions and the size of each work interval. File counts and elapsed time cannot establish a quota ratio.

## Not Yet Tested
- Preference saving live flow: test an explicit scoped save, a recurring preference offer at a natural pause, decline/defer/silence, stop, repeated offers, a one-off exception and a product rule that belongs in the PRD. Check exact edit/scope confirmation, matching/contradictory existing rules, commented example headings, concurrent edits, missing local.md creation only after authorization, role/command section placement and later scoped amendment/removal. Confirm read-only commands/subagents don't save preferences, no history scans or quota inference occur, secrets aren't stored, no approval/check gate is bypassed and a fresh session reuses the saved rule. Installation and installer preservation passed; agent edits and cross-session preference behavior have not been exercised live.
- `/demo` live walkthrough: check missing PRD/milestones, unknown IDs, blank invocation with one versus several milestones, incomplete/stale work, no task coverage, dropped/missing requirements, ambiguous WBS links, duplicate IDs and missing checks/findings. Use both a UI and CLI/library project to verify documented setup/steps, observable expected results, evidence attribution and explicit distinction between recorded completion, a live demonstration and user acceptance. Confirm the three-task-body/two-supporting-file limits, no execution or subagents, no acceptance/status writes, and appropriate bug/change/decision routing after feedback. Installation and argument conversion passed; live instruction adherence, usability and quota use have not been measured.
- Impact preview live behavior: propose additions/changes/drops through `/prd`, requirement-changing answers through `/questions`, and semantic merges versus format-only imports. Verify previews precede requirement edits and required approval, exact IDs and WBS/task metadata distinguish direct links from possible package/dependency impacts, missing/failed lookups and duplicate IDs are explicit, scans don't recurse, task bodies stay capped at three, prior exact confirmation is reused and declined changes aren't applied. Check wording-only changes, no linked work and refreshed previews after a proposal changes. Installation and existing PRD tracking smoke checks passed; preview completeness, live instruction adherence and quota use have not been measured.
- Decision inbox live lifecycle: have engineering, testing, security and a read-only reviewer each encounter a missing user decision. Verify a single compact record is saved by the permitted writer, established findings survive, BLOCKED parks safely without a pass/fail handoff or fix round, and split tasks retain the decision on the waiting part. Exercise shared PRD/task questions, legacy tasks, partial answers, defer/skip, pending approval and resolution through `/questions`; confirm `/status` keeps its three-file limit, answers don't resume tasks, and no extra agents or polling are started. Installation and board compatibility passed; agent behavior and subscription usage have not been measured.
- `/status` live briefing: check an empty board, independent ready work alongside a decision blocker, approval gates, stale requirements, waiting/claimed roles, more than three blockers/gaps, missing Node and a failed board scan. Verify one scan, at most three task-file reads, no subagents or writes, concise evidence-based recommendations, no invented history/milestone totals, Codex command prefixes and a single-task/role default. Installation and empty-board smoke checks passed; actual token/quota use and compliance with the instruction limits have not been measured.
- `/questions` live conversation: use a PRD with draft/approved requirements and open questions plus decision-, secret- and external-blocked tasks. Check blocker-first ordering, shared-question deduplication, one question per turn, free-text answers, partial answers, skip/defer/stop, immediate persistence and interruption/resumption. Confirm approved changes wait for explicit confirmation, Changelog Affected IDs flag stale tasks, task state stays unchanged and completed decisions become resumption reminders. Only installation and generated instruction preservation have been verified.
- Interactive command discovery in the Codex client, a live Claude Code run, and recovery from an interruption during the merge itself. The cross-session exercise interrupted testing.
- `bin/cli.js` `init`: no automated tests for any step, including `--force` overwrite rules and what is never overwritten (`AGENTS.md`, `CLAUDE.md`, `.gitignore`, `local.md`).
- `askCodexModels` / `savedCodexModels` / `saveCodexModels`: only checked with simulated typing, not in a real terminal; `local.md` section parsing and replacing could corrupt other sections on unusual input (CRLF files, a missing trailing newline).
- `isKitFile`: decides which existing files `--force` may replace; a wrong answer either overwrites a user's file or leaves the kit's stale.
- Generated Cursor outputs have not been exercised in a live Cursor session.
- The vendored `security-audit` skill and `/security --deep` import into `docs/security.md` have not been run end to end.
- `/auto` itself (`.claude/commands/auto.md`): the stop rules and `--limit` handling have never been run on a real board.
