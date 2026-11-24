---
description: Pick the next ready task, run the checks its risk level needs, and commit it
argument-hint: [task ID, or blank to pick automatically]
---

Follow `.claude/harness/WORKFLOW.md`, and read `.claude/harness/parallel.md` for how parallel sessions work. You are the project manager for this run. Other `/next` sessions may be running at the same time in other terminals — the board (`tasks/`, `docs/wbs.md`) lives in this main checkout and is shared; each session makes its code changes on the task's branch in its own worktree.

0. If the project has code but no `code-doc.md`, suggest running `/codedoc` first — otherwise every agent explores the codebase on its own.
1. **Pick.** Run `node .claude/harness/board.js --json`.
   - An in-progress task with `nextRole` belongs to the role workflow, even when explicitly named. Report its next role and claim status; use the recovery procedure in `.claude/harness/role-runs.md` for an exhausted role session.
   - Tasks in `inProgress` belong to other sessions — never take them over. Mention them in one line.
   - If `$ARGUMENTS` names a task in `tasks/doing/` or `tasks/review/` (e.g. its session crashed), resume it in its existing worktree: skip to the step matching its folder.
   - Else if `$ARGUMENTS` names a task, use it — a task in `tasks/blocked/` too, which means the user has cleared its blocker. If a gap says it `changed in PRD`, stop and suggest `/tasks` first, so it isn't built to old criteria.
   - Else take the first task in `ready` — it's already in priority order, with partly done tasks (`partial`) ahead of new ones, and blocked tasks whose `blocked_by` task is now done included.
   - If nothing is ready, say so in one line (with any blocking gaps from `gaps`) and stop. Don't do anything else.
2. **Gate.** If the task has `approval: required`, show its scope and ask the user to approve. If they don't, take the next ready task instead.
3. **Claim.** Run `node .claude/harness/board.js claim <id>` — add `--worktree session-N` if this conversation already used a session worktree, so you keep reusing it. It moves the task to `tasks/doing/` and, in a git repo, checks out branch `task/<id>` (new from the latest commit, or the task's existing branch) in a free session worktree under `.claude/worktrees/`, creating one if none is free. Remember which worktree you got.
   - If it fails because another session just claimed the task, go back to step 1 and take the next ready task.
   - Without git there are no worktrees or branches: the claim only moves the file, so run one `/next` at a time.
   - Do what its `setup:` line says: on a new worktree, or when dependency files changed, install dependencies there with the project's package manager, plus any setup in `local.md`. On a new worktree, if the main checkout has a `.env` (or similar) that tests need, ask the user once whether to copy it into worktrees, and record the answer under `## Commands` in `local.md` so you don't ask again.
   - The branch starts from the last commit, so uncommitted changes in the main checkout aren't in it — mention any outside `tasks/` in one line.
   - If it says `main is N commits ahead`, the task was parked earlier: in the worktree, merge the main checkout's current branch into `task/<id>` so it builds on the latest code. On conflicts, show them to the user and ask.
4. **Build.** Delegate to the `engineer` subagent, passing the task file path and the worktree's absolute path. Keep its agent ID.
   - If it reports a blocker: write the `## Progress` section (see Parking) and set `blocked_by` — `decision`, `secret`, `external`, or the ID of the task it's waiting on. For `decision`, save or update WORKFLOW.md's Decision Inbox block under Notes before parking or splitting; keep it on the task that will wait. Then:
     - **Split** — only when `blocked_by` is `decision`, `secret` or `external` (waits on a person, so it may be long), and some criteria are done and useful on their own: offer to split. If the user agrees, create a new task (next free letter in the same work package) in `tasks/blocked/` holding the criteria left, with `depends_on` this task, the same `blocked_by`, and the Progress notes for that part. Remove those criteria from this task, log the split in both, have the same engineer take out any half-built code for the part left (the new task's Progress says what it was), and continue to step 5 with what's done.
     - Otherwise park the task (step 6) in `tasks/blocked/` with the reason in the Log, tell the user what's needed (for a decision, name the question and why it blocks work, and suggest `/questions`; Codex: `$questions`), and stop. A task blocked by another task comes back on its own: it shows up in `ready` once that task is done.
5. **Check.** Move the file to `tasks/review/` (status + Log). Run `node .claude/harness/board.js --json`: if `gaps` says this task's Notes lack **Changed files** or **Verify with**, send it back to the same engineer (SendMessage to its agent ID) to fill them in, then re-run the script — before any check starts. Then run only the checks the task's `risk` needs, in this order, passing the task file path and worktree path, and log each verdict:

   | risk | checks |
   |---|---|
   | `low` | `reviewer` (pass `model: haiku`) |
   | `normal` | `tester` → `reviewer` |
   | `high` | `tester` → `security` → `reviewer` |

   - **Fixes:** if a check returns FAIL, continue the *same* engineer (SendMessage to its agent ID) with the findings. Record what the fix changed. If it only corrects explanatory text and leaves behavior and verification unchanged, re-run the requesting check and the checks after it. For every other fix, run tester, then security for high-risk tasks, then reviewer. This includes fixes to tests, executable instructions and configuration. Track one fix round per checker across the task, including when an earlier check runs again.
   - If the reviewer reports Medium/Low security findings that weren't fixed, add them to Open Findings in `docs/security.md` in the worktree (create it from `.claude/harness/templates/security.md` if missing).
   - **Missing user decision:** if a checker returns BLOCKED, save or update its Decision Inbox block under task Notes, preserve established findings, set `blocked_by: decision`, and park in `tasks/blocked/` using step 6. Put the question and why it blocks work in the dated Log entry and suggest `/questions` (Codex: `$questions`), then stop. Don't send a missing decision through a code-fix round or count BLOCKED as PASS.
6. **Still FAIL after the fix round:** park the task in `tasks/todo/` with the findings in the Log, say so and stop.
   **Parking** frees the worktree for the next task while keeping the work: in the worktree, stage the task's changed and new files (never `.env` or other secrets), commit them as `WIP <id>: <reason>`, and run `git checkout --detach`. Then move the task file (status + Log, and clear `worktree:`) and write its `## Progress` section after Notes (replace an older one): criteria done, criteria left, files touched, the next step, and what it's waiting for — taken from the engineer's report and the findings. The next claim of this task continues its branch and starts from that section.
7. **Merge** (all PASS). Without git: move the task to `tasks/done/`, add a Log line, update `docs/wbs.md`, and go to step 8. With git:
   1. In the worktree, stage only this task's files — the files in its Notes, its test files, and `code-doc.md`, `test-doc.md`, `docs/security.md` if changed (never `git add -A`, never `.env` or other secrets) — and commit. Nothing under `tasks/` belongs on the branch.
   2. In the main checkout, run `node .claude/harness/board.js lock <id>`. If another session holds the lock, wait briefly and retry; if it's held for more than a few minutes, ask the user.
   3. Check `git diff --cached` is empty (otherwise ask the user — those staged changes would end up in this commit). Run `git merge --squash task/<id>`. On conflicts: in `code-doc.md`, `test-doc.md` and other docs keep both sides' entries; in code, show the conflict to the user and ask. If the user stops here, undo the squash with `git reset --merge` (it keeps other sessions' uncommitted board changes), unlock, and leave the task in `review/`.
   4. Move the task file to `tasks/done/` (status + Log line), and update the work package status in `docs/wbs.md` if all its tasks are done. Stage the task file at its old and new paths and `docs/wbs.md`.
   5. Commit: `<id>: <title> (<requirement IDs>)`, e.g. `T-1.2-a: Login form (FR-003)`. Don't push. Then run `node .claude/harness/board.js unlock`.
   6. Clean up: in the worktree, `git checkout --detach` (it stays for this session's next task); then in the main checkout, `git branch -D task/<id>` (its changes are in the squash commit).
8. **Report** in a few lines: the task, the outcome, the commit, files changed, the tasks other sessions are working on, and the next ready task.
   - If the completed task's milestone is already known in this conversation, offer `/demo <milestone ID>` (Codex: `$demo <milestone ID>`) to try the resulting flow against its goal. Don't scan other tasks to decide whether to offer it, run it automatically or claim the whole milestone is complete.
