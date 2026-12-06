# Project Workflow: PRD → WBS → Tasks

Planned work flows through three layers. Each layer traces back to the one above it, so any change can be traced to the requirement that justified it.

| Layer | File | Answers | IDs |
|---|---|---|---|
| PRD | `docs/prd.md` | What are we building, for whom, and why? | `FR-001`, `NFR-001` |
| WBS | `docs/wbs.md` | Which deliverables make up the work? | `1`, `1.2`, `1.2.3` |
| Tasks | `tasks/<status>/*.md` | What does one agent do in one session? | `T-1.2-a` |

Supporting records: `code-doc.md` (the project map every agent navigates by, kept by the engineer — rule 13), `test-doc.md` (test cases, kept by the tester), `docs/security.md` (baseline and findings `SEC-001`), `docs/compliance.md` (ASVS and SOC 2 results, from `/check-sec` and `/check-soc2`) and, for UI projects, `docs/design.md` (design system and screen specs, from `/design`).

Templates are in `.claude/harness/templates/`.

## When This Applies
- Use it for planned feature work on the project.
- Small, direct requests from the user (a quick fix, a question, a one-off script) don't need a task — just do them. If one grows bigger than expected, suggest adding it to the PRD/WBS rather than letting it expand silently.

## Existing PRD or WBS
If the project already has a PRD or WBS in its own format, convert it once with `/prd import <file>` and then `/wbs import <file>` — for a combined file (e.g. `PRD & WBS.md`), pass the same file to both; each takes only its own part. The originals stay untouched for people to refer to, but from then on `docs/prd.md` and `docs/wbs.md` are the source of truth and agents never read the originals. That keeps every later command reading one compact file. The `source:` frontmatter field and `(src: …)` references point back to the original.

## Rules
1. **Top-down changes.** Change the PRD first, then the WBS, then tasks. No task without a WBS work package; no work package without a PRD requirement — except enabler work (repo setup, CI, tooling), which lives under a WBS branch marked `(enabler)`, and bugs (rule 15).
2. **The user owns the PRD.** Draft and propose changes, but get the user's confirmation before marking a requirement `approved` or changing an approved one. Log every change in the PRD Changelog and bump its version.
3. **100% rule.** The children of a WBS element cover all of its scope and nothing outside it. Leaf elements are *work packages*: one deliverable, small enough to verify on its own.
4. **Never renumber.** Once a WBS code or task ID exists, don't change it — other files reference it. Mark obsolete items `dropped` instead of deleting them.
5. **Tasks are the unit of execution.** One task = one focused change an agent can finish and verify in one session. A work package has one or more tasks.
6. **Status is the folder.** A task lives in exactly one of `tasks/todo`, `doing`, `review`, `done`, `blocked`. Move the file to change status and keep `status:` in its frontmatter matching.
7. **Ready means unblocked.** A task is ready when it's in `tasks/todo/` and every ID in its `depends_on` is in `tasks/done/` — or it's in `tasks/blocked/` and the task in its `blocked_by` is done. A task hit by a later PRD change isn't ready until `/tasks` amends it (rule 17).
8. **Approval gates.** A task with `approval: required` (anything risky per AGENTS.md principle 13 — migrations, deletions, public API changes — plus new dependencies or secrets) is not started until the user approves it.
9. **Leave a trail.** Append a dated line to the task's `## Log` on every status change: what was done, or why it's blocked. Nothing moves to `done/` with unchecked acceptance criteria.
10. **Keep the WBS in sync.** When the last task of a work package reaches `done/`, mark that work package `done` in `docs/wbs.md`.
11. **Checks scale with risk.** Every task has `risk: low | normal | high`. Low → reviewer only. Normal → tester + reviewer. High → tester + security + reviewer. The reviewer always does a light OWASP pass. A task reaches `done/` only when every check it needs passes. Using this workflow counts as the user's go-ahead to create and maintain `code-doc.md` and `test-doc.md`, and for the tester to write tests (this replaces "ask first" in AGENTS.md principles 4–5). Installing a test framework is still a new dependency that needs approval.
12. **Security from the start.** The PRD covers security and privacy; the WBS has a `Security (enabler)` branch. Security findings get IDs (`SEC-001`) in `docs/security.md`; fixes that need their own work become work packages under the security branch.
13. **Map first.** `code-doc.md` is the project map. Every agent reads the sections relevant to its task first (find them by heading — don't read the whole file when it's large), then opens only the files it points to. Search the codebase only for what the map doesn't cover — the engineer adds the missing entry, checkers report it as a gap. The map is for navigation: always read the actual code you change or verify — never judge code from its doc entry.
14. **One commit per task.** In a git repo, `/next` builds each task on its own branch (in the session's worktree) and, when it reaches `done/`, squash-merges it into the main checkout as one commit: only that task's files plus its board move, with the message `<id>: <title> (<requirement IDs>)`. It never pushes automatically; any publication is a separately authorized coordinator phase. This keeps each review's `git diff` to one task and lets any task be undone with `git revert`.
15. **Bugs skip the planning round.** A bug — the software not doing what an existing requirement says — goes straight onto the board with `/bug`, as a `B-` task linked to the requirement it breaks and its work package. Bugs go before feature tasks of the same priority. A "bug" that needs a new or changed requirement is a PRD change instead.
16. **Project customizations live in `.claude/harness/local.md`.** Before following any kit command or agent instructions, read the matching section of that file (`All agents`, your role, or `Commands`) if it has content — it overrides the kit's defaults. `init --force` never overwrites it, so customize there, not in the kit's files.
17. **PRD changes reach the tasks.** Every task records the `prd_version` it was written against. When a Changelog row names one of its requirements in a later version, `/tasks` amends a `todo/` or `blocked/` task in place (logged under `## Amendments`); a task already started or done is never reopened — the difference becomes a follow-up task in the same work package.
18. **Unfinished work is resumable.** A parked task gets a `## Progress` section (done, left, next step, blocker) and, when blocked, `blocked_by: decision | secret | external | <task ID>`. Partly done tasks go before new ones of the same priority. When a task waits on a person, `/next` can offer to split it: the finished part is merged now, and the rest becomes a new blocked task.
19. **Approved compromises have limits.** When recording or revisiting an accepted technical deferral, read `.claude/harness/technical-debt.md`. Record the user decision, known limit and revisit trigger in the existing task or approved TODO record. Preserve the decision and route any follow-up through the existing workflow. Use the same guide for a read-only summary when the user asks.

After a fix requested by a checker, testing runs again, followed by security for high-risk tasks and then final review. This also applies to a behavior-changing fix on a low-risk task. A correction limited to explanatory text can return directly to the requesting checker and continue through the remaining checks.

## Requirement Impact Preview
Before a requirement edit in an existing PRD, `/prd` and `/questions` read `.claude/harness/impact-preview.md` on demand to preview affected deliverables/tasks before any required confirmation. Other commands do not load it. The preview is read-only and preserves the existing approval and reconciliation rules.

## Coordinator Finalization
The main session owns shared project bookkeeping across runs, tracked document moves, authorized commits and owned cleanup after agents report. Read `.claude/harness/finalization.md` at `/next` entry and completion/parking/role handoff to reconcile attributable task/WBS/notes leftovers, including when no task is ready, respecting user/local commit overrides. Include related records in the task commit, or use a separate attributed bookkeeping commit after an existing implementation commit or on parking/handoff; this is the bookkeeping exception to rule 14. Preserve other sessions' changes and unknown ownership, isolating shared-file hunks. `board.js task-paths <id>` resolves current/index/HEAD task paths read-only so original tracked deletions are included. Publication is separately scoped and authorized; task moves never imply a push or package release. Specialists retain their existing write boundaries.

## Task Scope Guardrails
Mutating/delegating command workflows require explicit invocation; status/demo remain discoverable read-only briefings. Follow `.claude/harness/skill-loading.md` for the Claude frontmatter, Codex-native skill policy, supported loading and host limits. A workflow invocation never overrides approval/manual-commit rules or authorizes an unrelated workflow.

Before delegation, read `.claude/harness/scope-guardrails.md`: validate and pass the task objective, In/Out scope, criteria and role permissions. Necessary scope changes stop for a decision; incidental improvements stay suggestions. At handoff and before commit, the main session compares all Git-visible work against explained role reports using read-only `scope-check.js`, and existing checkers review actual behavior against scope. Missing explanations or out-of-scope changes block completion. Preserve the task's recorded base through fixes/resumption, respect no-Git/manual-commit limits and use existing roles only; path equality is not semantic approval or sandbox enforcement.

Reviewer read-only behavior is an instruction, not a filesystem guarantee: Claude's allowlist retains Bash, and the other adapters preserve the role instructions without equivalent tool restrictions. Follow `.claude/harness/reviewer-permissions.md` for inspection command limits and main/tester execution evidence. Tests/builds may write; reviewers request needed execution from those existing roles and withhold PASS for missing required verification. Do not broaden permissions or add a monitoring agent to bypass the role boundary.

## Learning Working Preferences
When the user asks to remember a project working preference, or one clearly recurs in the current conversation, the main session reads `.claude/harness/preferences.md` on demand. It offers at most one scoped standing rule at a natural pause and saves only with explicit authorization in the existing `local.md` sections. Product decisions stay in the PRD/tasks; read-only commands stay read-only. No history scans or extra agents.

## Decision Inbox
The inbox is a view of PRD Open Questions and tasks blocked by `decision`, surfaced by `/status` and answered through `/questions`. There is no separate inbox file or background scan.

When an agent encounters a missing user decision that prevents the assigned work or its checks, stop the affected work instead of guessing. Use the context already gathered; don't start other agents or investigate unrelated tasks to prepare the question. Record this compact block under the task's `## Notes` (one block per distinct decision):

### Decision needed: <short title>
- **Status:** open
- **Question:** one specific question the user can answer.
- **Why it matters:** what cannot proceed, and the consequence of waiting.
- **Affected:** this task and its requirement IDs; other task IDs only when already known.
- **Options:** up to three meaningful choices with a short tradeoff each, when known.
- **Recommendation:** a proposed choice and why, or state what evidence is missing to recommend one.
- **Answer:** pending; append the date and the user's answer when received.

Keep entries brief. Update a matching unresolved block rather than duplicating it. Preserve answered entries; a new decision after resolution gets its own block. During planning, use the same fields under the existing PRD Open Questions entry, keeping its unresolved checkbox. The main session owns PRD edits and follows the version/Changelog rules; subagents report proposed PRD questions rather than editing the shared PRD.

An agent may save the block only within its existing write permissions. A read-only reviewer or security agent returns it in its report for the main session to save under Notes. The main session records a dated Log line naming the question and why work is waiting, keeps Progress current and uses the existing parking procedure with `blocked_by: decision`. A checker can return **BLOCKED** when a missing decision prevents a verdict; preserve any concrete findings already established and don't report PASS. An implementation defect or a security finding against an existing requirement is still a finding, not a user decision that can waive the required check. Secrets, external waits and task dependencies retain their own blocker types.

`/questions` updates Status to `resolved` only when the decision is fully answered and any required approval is confirmed; otherwise use `open`, `deferred` or `pending approval`. It records the answer without changing task status, claims or approval gates. A recommendation is never a user decision. `/status` remains read-only and keeps its existing read limits.

## Parallel Sessions
Several terminals can run `/next` at once (git repos). The board stays in the main checkout; each session builds in its own worktree. `/next` reads `.claude/harness/parallel.md` for the details.

## Naming
- Task ID: `T-<wbs code>-<letter>`, e.g. `T-1.2-a`, `T-1.2-b`. Bug ID: `B-<number>`, e.g. `B-001`.
- Task file: `<id>-<short-slug>.md`, e.g. `tasks/todo/T-1.2-a-login-form.md`.

## Board Script
For the board state (counts, ready tasks, gaps) run `node .claude/harness/board.js` (add `--json` for machine-readable output) instead of reading task files. Details in `.claude/harness/parallel.md`.

## In Claude Code
For generated Codex roles, `.claude/harness/codex-agents.md` records schema, inherited settings, domain loading and customization limits. This is on-demand host guidance, not another workflow or check agent.

The main session acts as project manager: it owns the PRD, WBS and task board, and delegates to subagents:

| Subagent | Model | Runs on | Role |
|---|---|---|---|
| `engineer` | session default | every task | Builds one task; fixes findings from the checks |
| `tester` | sonnet | normal, high | Writes and runs test cases |
| `security` | session default | high, `/security` | Deep OWASP check (`owasp-checklist` skill) |
| `reviewer` | sonnet (haiku for low) | every task | Final check: criteria, AGENTS.md, light OWASP pass (read-only) |

| Command | What it does |
|---|---|
| `/codedoc [area]` | Map the codebase into `code-doc.md`, or fix drift (run first on existing projects) |
| `/prd [change, or import <file>]` | Create the PRD by interviewing the user, import an existing one, or apply a change to it |
| `/questions` | Answer PRD open questions and task-blocking decisions one at a time, saving each answer |
| `/design [screen or area]` | Optional, UI projects only: design system and screen specs in `docs/design.md` |
| `/wbs [import <file>]` | Build or update the WBS from the PRD, or import an existing one |
| `/tasks [wbs code]` | Turn work packages into task files |
| `/next [task id]` | Pick the next ready task, run the checks its risk needs, commit it |
| `/auto [--limit=<n>]` | Claude Code and Codex only: run `/next` on up to n ready tasks in a row (default 2), stopping at approval gates, blockers and failed checks |
| `/next-engineer`, `/next-testers`, `/next-security`, `/next-reviewer` | Process up to two tasks for one role. Each handoff records the next role on the same task. See `role-runs.md` for claims, fix rounds and recovery. |
| `/bug <what's wrong>` | Log a bug as a task linked to the requirement it breaks |
| `/security [area]` | Full-project security audit; schedule fixes as WBS work |
| `/check-sec [full or chapter]` | On demand, not part of `/next`: OWASP ASVS 5.0 check at the PRD's level, results in `docs/compliance.md` |
| `/check-soc2 [full]` | On demand, not part of `/next`: SOC 2 readiness (not certification), results in `docs/compliance.md` |
| `/status` | Concise project briefing: progress, decisions needing attention and the recommended next step (read-only, no subagents) |
| `/demo [milestone ID]` | Prepare a milestone walkthrough linked to goals, recorded checks and limitations (on demand, read-only, no subagents) |

Tips for keeping usage down are in `.claude/harness/parallel.md`.
