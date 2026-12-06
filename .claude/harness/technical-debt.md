# Accepted technical deferrals

Read when an assigned task involves an explicit technical tradeoff the user has accepted, or when an existing deferral may need revisiting. Use the existing scope, decision and approval rules. Every active requirement and required check still applies.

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
