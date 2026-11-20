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

## Not Yet Tested
- Interactive command discovery in the Codex client, a live Claude Code run, and recovery from an interruption during the merge itself. The cross-session exercise interrupted testing.
- `bin/cli.js` `init`: no automated tests for any step, including `--force` overwrite rules and what is never overwritten (`AGENTS.md`, `CLAUDE.md`, `.gitignore`, `local.md`).
- `askCodexModels` / `savedCodexModels` / `saveCodexModels`: only checked with simulated typing, not in a real terminal; `local.md` section parsing and replacing could corrupt other sections on unusual input (CRLF files, a missing trailing newline).
- `isKitFile`: decides which existing files `--force` may replace; a wrong answer either overwrites a user's file or leaves the kit's stale.
- Generated Cursor outputs have not been exercised in a live Cursor session.
- The vendored `security-audit` skill and `/security --deep` import into `docs/security.md` have not been run end to end.
- `/auto` itself (`.claude/commands/auto.md`): the stop rules and `--limit` handling have never been run on a real board.
