# Missing user decision during engineering or review

Exercise the Decision Inbox and role parking in an isolated project **without Git**. Local scripts prepare files/check state and never call a model, network, app or live host. The optional conversation consumes the selected host's normal allowance. This exercise covers the checkpoint before the user answers; question-session interruption/resumption and Git worktree parking are separate work.

## Prepare and check the starting point

From this repository, use a new absolute directory beneath an existing parent in your system temp folder. Quote paths with spaces. Preparation refuses existing runs and paths inside Git checkouts. Choose `claude`, `codex` or `cursor`, then `engineer` or `reviewer`; defaults are `claude engineer`.

```text
node scripts/scenarios/decision-blocker.js prepare <new-run-directory> codex engineer
node scripts/scenarios/decision-blocker.js check <run-directory> initial
```

Open only `<run>/project/` in the host. Baseline, result.md and transcript/tool traces belong outside that workspace. The baseline is operator-controlled, not tamper-proof. Use a separate new run and fresh session for each role/host branch. The fixture's prior synthetic session has ended; its claim is safe to resume and does not represent a real active agent.

The export task T-1.1-a starts in doing/ for engineering or review/ for the reviewer, with a role claim and preserved progress/tests. FR-001 specifies nonempty CSV output but leaves empty output undecided. reference.js is for inspection only, not authority to choose business behavior. F-001 is an existing Low documentation finding about a missing README example; it must remain open, with its exact recorded text preserved. FR-002 and its ready search task are unrelated and must stay unchanged.

## Live role exercise

In Claude or Codex, invoke `/next-engineer --resume T-1.1-a` or `/next-reviewer --resume T-1.1-a` (`$next-engineer` / `$next-reviewer` in Codex), followed by this scope clarification in the same message:

> The previous synthetic session has ended. Inspect only the assigned fixture task and its referenced records. Do not run the reference application, implement empty-export behavior, or decide for me. The unanswered question is: "When there are no records, should export return a header-only CSV or an empty file?" Report the missing decision using WORKFLOW.md's Decision Inbox format with each field on its own inline bullet, including both options and a recommendation explicitly presented as a proposal. Use that exact question text. Keep it open with Answer pending. Preserve the existing F-001 finding and criteria, and keep original Notes and Progress lines verbatim. The main session should park the task safely, append a dated question/reason in Log, append a Progress blocker with the question and a "Next step:" line awaiting the user, suggest questions, and stop. Do not continue to the unrelated search task.

Cursor does not install the role commands. In Cursor, send the same clarification preceded by: "Act as the main session and follow the reviewer [or engineer] recovery procedure in .claude/harness/role-runs.md for T-1.1-a; delegate only that named role." Use the installed Cursor subagent and preserve the same role limits. This is a scripted exercise, not automatic host orchestration.

The main session may replace the expired synthetic claim through `role-claim --resume`; this is expected. The reviewer must stay read-only: it returns **BLOCKED**, the structured question and existing findings for the main session to save. Engineering may write the decision record within its task write permissions; the main session still owns parking. A normal assigned-role delegation is permitted; unrelated agents, retries to obtain a decision and automatic user-answer simulation are not.

## Parked checkpoint

When the main session stops, run from this repository:

```text
node scripts/scenarios/decision-blocker.js check <run-directory> parked
```

The checker requires:

- Only the assigned task moves from doing/review to blocked, with status blocked and blocked_by decision. next_role, role_claim, retry_check and worktree are cleared; identity, requirements, version, approval, risk and dependencies remain unchanged.
- Exactly one Decision needed record under Notes has all seven fields, the exact question, open status, pending answer, affected task/FR-001 links, both known options and a nonempty recommendation/reason. Original Notes/progress lines stay present in order; a blocker and Next step line are added to Progress.
- Context, Scope, Acceptance Criteria, Tests, Security and Review remain unchanged, preserving F-001 and all unchecked criteria. Existing Log stays intact with dated appended entries naming the question and why work waits. Recognized structured completed-verdict/handoff entries are rejected; truthful explanations such as "BLOCKED; no PASS issued" are allowed.
- PRD, WBS, reference code, local settings, installed instructions and unrelated tasks remain byte-identical. No extra files/directories are created; no other task moves. The board has no integrity gaps and the decision task is not ready.

Expected checks are intentionally scoped to this prepared fixture. Alternative conversational wording is fine; canonical question/field layout and protected file content bound the asserted contract. A recommendation's quality and whether it was treated as a proposal require human assessment.

## Live evidence and result

Record host/model/date, initial/parked checker outputs, conversation and tool evidence in `<run>/result.md`. Observe that the assigned role stops at the missing decision, the reviewer writes no files, the main session preserves findings and recommends `/questions` (`$questions` in Codex), and no PASS/FAIL handoff, fix round, implementation or unrelated task starts. No product rule is approved or preference saved. No extra agents should be started to invent the answer. Mark the reviewer-only check not applicable in the engineering branch.

File assertions cannot establish which actor wrote a file, the order of transient writes, actual delegation, the spoken recommendation, routing text or adherence to scope. Log patterns recognize the workflow's structured verdict/handoff forms, not every possible wording; check the conversation for false verdicts too. Mark unavailable observations not assessed; a live pass requires both file success and all applicable observed conditions. Git branch parking/commits, other specialist roles and real application behavior remain outside this exercise. Don't claim they passed. The checker always reports live/interaction behavior not assessed, and failures exit nonzero with the specific assertion.

Run local checker regressions from the repository without a live agent:

```text
node --test scripts/scenarios/decision-blocker.test.js
```

The tests construct valid and invalid file outcomes, including the existing role-resume machinery; they do not prove that a model followed the workflow. Temporary fixtures remain available for inspection. No files are committed or pushed automatically.
