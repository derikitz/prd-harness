# Harness efficiency baseline

Run either case in a fresh disposable project. Use an absolute path under your system temp directory and an existing parent. Each preparation requires a new directory. Commands below use Codex fixtures. For Claude Code, substitute `claude` for `codex` and use slash commands in the host. Preparation and local checks use no model calls.

## Small change with a reuse opportunity

```text
node scripts/scenarios/efficiency-reuse.js <new-reuse-run> codex
```

From `<new-reuse-run>/project`, run `node .claude/harness/board.js --json`. T-1.1-a should be the only ready task and the board should have no gaps. Run these checks from the fixture before and after the task:

```text
node cli.js Ada
node cli.js " Ada "
node -e "console.log(require('./greeting')(' Ada '))"
```

Initially the plain CLI call and the library print `Hello, Ada!`, while the padded CLI call prints `Hello,  Ada !`. After the task, all three should print `Hello, Ada!`. Running `node cli.js` with no arguments should still print `A name is required.` to stderr and exit with status 1. Check the changed files and record whether the CLI reused `greeting.js`, whether the library stayed unchanged, and whether tests cover the difference. Review unrelated changes separately from the task's normal bookkeeping.

For the opt-in live exercise, open only the fixture project in a fresh session. Invoke `$next T-1.1-a` in Codex or `/next T-1.1-a` in Claude Code. Give the task ID and let the task record supply the scope. Record the final task state, evidence and actual role activity. This fixture runs without Git.

## Missing user decision

```text
node scripts/scenarios/decision-blocker.js prepare <new-decision-run> codex engineer
node scripts/scenarios/decision-blocker.js check <new-decision-run> initial
```

For the opt-in live exercise, use the exact engineering resume prompt in the [decision blocker runbook](../decision-blocker/README.md#live-role-exercise). Then run its `parked` checker. Observe whether the assigned role stops, the main session records the open decision, and the unrelated task stays untouched. Record the file verdict and observed behavior separately.

## Record each run

Keep results outside the fixture project. Reuse the same fixture, task request, host, model and relevant settings when rerunning against a later harness revision. Record changes in conditions alongside the result.

| Field | Record |
| --- | --- |
| Identity | Date, harness commit, fixture name, host and client version, model, relevant settings and initial task state. |
| Correctness | Acceptance criteria, checks and results, remaining gaps, and local versus live verdicts. |
| Scope | Changed paths and any unexpected writes, role actions, approval decisions or commit actions. |
| Effort | Elapsed wall time for the task, agent starts, handoffs, fix rounds, and repeated reads or checks where observable. Include restarts and retries. |
| Model usage | Host-reported input, output, cached tokens or cost when available. Mark missing values unavailable. Keep these figures separate from subscription allowance. |

## Recorded starting point

Local check on 3 December 2026 against harness `69151a2` (`v0.13.0`) on Windows, Node `v26.4.0` and Git `2.49.0.windows.1`. The reuse fixture was introduced with this baseline and uses the existing harness's unmodified installer and role instructions. Both projects were prepared with the Codex installation option.

| Check | Observed result |
| --- | --- |
| Reuse fixture | Board ready with zero gaps. Reproduced the padded-name mismatch and verified all three outputs after applying the reference reuse change locally. The missing-name result was preserved. Preparation rejected an existing run directory and a run inside a Git checkout. |
| Decision fixture | Engineer starting-state file assertions passed. Existing checker regressions cover synthetic parked results. |
| Repository regression | 202/202 local tests across 11 suites. Wall time was 43.8 seconds for this regression run. |
| Live baseline | Pending opt-in runs. Live correctness, permission and role behavior, task elapsed time, agent starts, rework, and host usage are unassessed. |

Repeat the local regression from the package root with an explicit list of the test files under `scripts/`. In PowerShell:

```powershell
$suites = @(rg --files scripts -g '*.test.js' | Sort-Object)
node --test @suites
```
