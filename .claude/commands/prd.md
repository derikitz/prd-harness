---
description: Create the PRD by interviewing the user, import an existing one, or apply a change to it
disable-model-invocation: true
argument-hint: [import <file> | change to make | blank to create/review]
---

Follow `.claude/harness/WORKFLOW.md`. You are working on `docs/prd.md`.

Request: $ARGUMENTS

For unresolved user decisions, use WORKFLOW.md's compact Decision Inbox fields under the existing Open Questions entry. Reuse gathered context, mark recommendations as proposals and don't add empty decision blocks or start subagents to prepare questions.

If the user asks to remember a working preference, or one clearly recurred in this conversation, follow `.claude/harness/preferences.md` on demand at a natural pause after the PRD work. Don't turn product requirements into local overrides or repeat preference offers during the interview.

**If the request is `import <file>`, or `docs/prd.md` exists but has no requirement rows in the template's table format (`| FR-001 | … |`):** import it — see "Importing an existing PRD" below.

**If `docs/prd.md` doesn't exist:**
1. Look for an existing PRD the user already wrote — check file names only (no content search) in the project root and `docs/` for names like `prd`, `requirements`, `spec`, `wbs`. If you find one, ask the user whether to import it instead of starting from scratch.
2. If the project already has code, read `code-doc.md` (suggest `/codedoc` first if it's missing), plus the README and manifest. Features that already exist and work become requirements with status `done`.
3. Copy `.claude/harness/templates/prd.md` to `docs/prd.md`.
4. Interview the user to fill it in — a few focused questions at a time (use AskUserQuestion when the options are clear), starting with problem, users and goals, then requirements and acceptance criteria, then the Security and Privacy section (data handled, roles, authentication, compliance). Don't invent business rules; put unknowns under Open Questions.
5. Show a short summary of the requirements and ask the user which to mark `approved`. If open questions remain, offer `/questions` to work through them one at a time.

**If it exists:**
1. Prepare the requested change without editing the requirement yet. If no change was given, review the PRD for gaps — vague requirements, missing acceptance criteria, unresolved open questions — and propose fixes.
2. For a concrete requirement proposal, follow the Requirement Impact Preview in `.claude/harness/impact-preview.md` (read it on demand) before applying it, including additions and drops. Show the before/after behavior, affected deliverables/tasks and possible dependency effects. Changing an `approved` requirement needs the user's confirmation after that preview unless explicit confirmation already covers the exact change.
3. Apply the authorized change. Bump the version and add a Changelog row whose Affected IDs list every changed requirement ID — the board script uses that column to find tasks written against the old version. Reuse the preview's lookup to summarize what needs amendment or a follow-up, and suggest `/wbs` then `/tasks`. If the user defers or declines, leave the requirements and downstream records unchanged; don't log the proposed requirement as applied.
4. If unresolved open questions remain, offer `/questions` to work through them one at a time.

## Importing an existing PRD
The goal is a one-time conversion: afterwards `docs/prd.md` is the only source of truth and no agent reads the original again.
1. **Protect the original.** If it *is* `docs/prd.md`, ask the user before renaming it to `docs/prd.source.md`. Never edit or delete the original.
2. **Read it once.** Long files: read by section (or 20 PDF pages at a time) instead of all at once. If you can't read the format (e.g. `.docx`), ask the user to export it as Markdown or PDF. If the source is a WBS or backlog rather than a PRD, derive the requirements from its deliverables. If it holds both a PRD and a WBS (e.g. `PRD & WBS.md`), import only the requirements part — leave the breakdown for `/wbs import`, and use it only to resolve `src:` references, not to add requirements.
3. **Convert into the template** (`.claude/harness/templates/prd.md`), or merge into `docs/prd.md` if it's already in template format. Before applying semantic requirement changes to an existing PRD, follow the Requirement Impact Preview in `.claude/harness/impact-preview.md` (read it on demand) and its authorization gate; a format-only conversion doesn't need the preview:
   - Give every requirement an `FR-`/`NFR-` ID (continue after the highest existing one when merging). Keep the original's ID or section in the row, e.g. `(src: REQ-12)`, so people can trace back.
   - Keep each requirement's meaning and wording. Make rows self-contained — no "see the original doc" — but don't copy narrative prose that no requirement needs.
   - Missing pieces (acceptance criteria, priority, Security and Privacy) go under Open Questions — don't invent them. Duplicates or conflicts with existing requirements: list them and ask.
   - If the project has code, use `code-doc.md` to mark requirements that are already built as `done`.
   - Set `source:` in the frontmatter to the original's path and add a Changelog row `Imported from <file>`.
4. **Approval.** Imported requirements start as `draft`. Ask the user once whether the original was already signed off: mark all `approved`, pick individually, or keep as `draft`.
5. Show a short summary (counts by status, open questions), offer `/questions` for unresolved decisions, and suggest `/wbs` — or `/wbs import <file>` if the project also has an existing WBS (the same file, if it held both).
