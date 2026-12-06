# Task status and effort

From the main checkout, run `node .claude/harness/task-report.js <task ID>` on request. It reads one task's board state and existing Log. The report uses recorded role claims, claim resumptions, handoffs and requests for fixes where the role workflow logged them. These counts describe board transitions. Actual role runs, attempts and elapsed time need separate observations.

## Opt-in observations

When requested, the coordinator records observations under the task's existing **Log** during ordinary authorized task updates. Use one uniquely named effort entry per nonoverlapping segment of the task. A segment can be one role run or a batch of observations from an assigned run, including a failed or interrupted run when its metrics are available.

```text
- YYYY-MM-DD — effort: {"id":"review-2","elapsedSeconds":42,"roleRuns":1,"fixRounds":0,"handoffs":0,"retries":1,"restarts":1,"repeatedChecks":1,"usage":{"source":"Host usage display","inputTokens":1200,"outputTokens":250}}
- YYYY-MM-DD — verification: stale
- YYYY-MM-DD — commit: pending
```

- Include only observed nonnegative whole numbers. Count each actual role start and each fix round once. Count retries, replacement agent starts and repeated checks when they occur, including unsuccessful attempts. Omit unavailable metrics. An explicit zero records that the segment was observed and had none. Elapsed seconds measure the segment. Keep timed segments nonoverlapping so their sum describes recorded time.
- For `usage`, use an actual host report whose scope matches the segment. Name its source and include only fields the host supplied (`inputTokens`, `outputTokens`, `cachedInputTokens`). If the host reports cumulative figures, report a delta only when the boundaries reliably isolate this segment. Omit the usage field for unavailable or unattributable data. Keep raw transcripts, cost guesses, and subscription allowance out of the task log. Usage stays per segment, since cache counts and token definitions can vary by host.
- Record `verification: match`, `stale` or `unconfirmed` only from the existing verification evidence procedure. Use `commit: pending` for an established pending commit, `commit: not-applicable` for a no-Git task, or `commit: <full hash>` when a verified commit is already known at the time of an authorized bookkeeping update. Keep the coordinator's normal commit and ownership rules. The report labels these as last recorded observations. Verify current state separately before reuse or finalization.

The report is read-only. It shows metric coverage across recorded segments and keeps workflow transitions separate from opt-in counts. Unrecorded segments and legacy data may leave history incomplete. Use the original task record for detailed evidence. Routine runs do not record these observations unless requested.
