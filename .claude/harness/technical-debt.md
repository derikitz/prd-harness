# Accepted technical deferrals

Read when recording or revisiting an accepted technical tradeoff, or when the user asks for a summary of existing deferrals. Use the existing scope, decision and approval rules. Every active requirement and required check still applies.

## Record the decision

Use task Notes for a task-related deferral. For a user-approved `@TODO` without an associated task, use **Pending / TODO** in `code-doc.md` if it exists. When both records apply, record the decision once and link the approved placeholder from the code map to the task ID and entry title. Follow `AGENTS.md` for permission to create or implement a placeholder.

```markdown
### Accepted compromise: <what was deferred and why>
- **Decision:** <user confirmation, date and source reference>
- **Known limit:** <affected case or supported boundary today>
- **Revisit when:** <observable condition and where to find the evidence>
```

For example, an approved one-shot export could document a 10,000-row limit and revisit when a representative export reaches that size, using the export check's recorded row count. Use the limit the user actually accepted. If the user has accepted a deferral with an unspecified limit or trigger, record that field as unknown.

Keep incidental findings as suggestions and unresolved scope proposals in the existing question or decision flow. When an accepted tradeoff changes approved scope or criteria, reconcile the confirmed decision through PRD → WBS → task records before implementing it.

## Revisit with evidence

Keep applying the recorded decision while its limit and scope still hold. During assigned work, if available evidence shows that a trigger fired or the decision's scope changed, give the main session the original entry and observed evidence. If the evidence is incomplete, identify what would confirm it. A trigger opens a follow-up decision or planning step. It grants no implementation, placeholder or commit permission.

When the user requests the follow-up, reuse any existing work item and link it to the original task or placeholder and the new evidence:

- If observed behavior violates a current requirement, use `/bug` to record the defect.
- If the follow-up fits an existing approved requirement, use the relevant WBS package and create a focused task through `/tasks <wbs code>`. Update the WBS first if the work package needs to be planned.
- If it changes approved behavior or scope, start with `/prd` and obtain confirmation before updating the WBS and tasks.

Keep the original decision and link any follow-up from the current record without reopening a completed task. Use the equivalent skill names in Codex.

## Summarize on request

Ask the main session for a deferral summary, for example, “Read `.claude/harness/technical-debt.md` and summarize approved deferrals for the export tasks.” The summary is read-only and uses existing evidence. Keep routine status briefs and task runs focused on their usual scope.

1. Use the requested task IDs or work packages, or the current task if the request refers to it. For a general project summary, look for accepted-compromise entries in task Notes, including completed tasks, and read **Pending / TODO** in `code-doc.md` if present. Reuse records already in context and follow relevant decision references. Keep the search to these records. Report the scope inspected and any limits on coverage.
2. Include entries with recorded user approval, including older Notes or TODO entries when the record establishes approval. Use the original decision as the source when a TODO just mirrors a task entry. If approval for a candidate is unclear, mention it as unconfirmed only when useful. Keep suggestions and unresolved proposals outside the accepted list.
3. For each accepted deferral, give the source, the known limit, the revisit condition and any recorded follow-up. Flag a missing, blank, unknown or vague limit or trigger explicitly. Say a trigger was met only when existing evidence establishes it, and cite that evidence. Mark a trigger as unassessed when the evidence is insufficient.
4. If the inspected scope contains no approved deferrals, say so. Keep the result in the conversation. Leave files, decisions, task state and Git untouched. A recorded trigger can inform a later follow-up request.
