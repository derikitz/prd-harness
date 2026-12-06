# Project run limits

Create `.claude/harness/run-limits.json` in the main checkout to set project limits. The file is optional and belongs to the project. Normal installation and force updates preserve it. Every setting is optional and takes a positive whole number. For example:

```json
{
  "maxTasksPerBatch": 1,
  "maxContextFiles": 3,
  "maxActiveTasks": 1
}
```

- **Tasks per batch.** `/auto` and role batches use the smaller of `maxTasksPerBatch` and the requested `--limit` (default 2). Role batches stop after saving the handoff for the last task. `/next` and explicit role resumption still handle one task.
- **Supplemental handoff context.** `maxContextFiles` caps extra file references or excerpts in each specialist handoff, including resume or fix briefs. The task brief, scope and changed-path report, required policy and evidence still go to the role. The specialist inspects all files necessary to implement or verify the task. If the next step genuinely needs more supplemental context, identify it and preserve the next unfinished step so the user can adjust the limit or continue with a narrower handoff. Keep incomplete checks pending.
- **Active board tasks.** `maxActiveTasks` limits new claims across sessions on the same board. Tasks in `doing/` and `review/` occupy a slot, including tasks waiting at a role handoff or awaiting manual finalization. Existing work can proceed or resume at capacity. The board serializes new claims under its existing lock. A lower limit may leave the project above capacity until existing tasks finish or park. Git worktrees support parallel execution only when users explicitly start independent sessions. No-Git workflow restrictions still apply.

### For the main session

If the project has a limits file, load it once before starting a command that claims or delegates work. Run `node .claude/harness/run-limits.js` from the main checkout. Pass the user's actual `--limit=<n>` for batches, or omit it to get the batch default. Use the returned `batchLimit`. Surface invalid settings before starting work. Reuse this result through nested `/next` steps in the same invocation. The board reads the current active-task cap again when making a new claim.

Apply the context limit when preparing the compact brief. If a limit prevents the next action, stop at an existing completed handoff where possible. Otherwise leave the owned task and worktree attached, record the last completed action, what is pending and the exact continuation step in Progress and Log. Follow the usual ownership and resume rules. Preserve approval gates, required checks and commit authorization. Report when a cap stopped the run.

An invocation runs tasks and their required roles sequentially by default. Existing projects that explicitly start parallel sessions can keep doing so, or set a project-wide active-task limit. These controls govern harness scheduling and prompts. Host token quotas, context windows and account tiers stay under host control.
