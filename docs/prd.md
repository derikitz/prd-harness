---
title: Harness scenario checks
version: 0.6
status: approved
updated: 2026-11-26
---

# PRD: Harness scenario checks

This scoped record covers the requested repeatable scenarios; it is not a retrospective specification of the whole package.

## Goals and scope
Make requirement changes, decision parking, interrupted question sessions, project briefings, milestone walkthroughs and confirmed preferences repeatable to exercise, with local file assertions and a separate human assessment of conversational behavior. Automated host interaction and Git worktree parking are outside these increments.

## Functional Requirements
| ID | Requirement | Priority | Acceptance criteria | Status |
|---|---|---|---|---|
| FR-001 | A maintainer can prepare and check an isolated approved-requirement scenario. | Must | The exercise includes pending, declined and approved checkpoints, scripted replies, task states spanning all five folders, and an independent dependent requirement. Checks reject premature edits, unrelated changes and invalid PRD history; the runbook checks preview/consent ordering separately. | approved |
| FR-002 | A maintainer can exercise a missing user decision during engineering or review in an isolated project without Git. | Must | Separate role fixtures and initial/parked checkpoints check an open Decision Inbox record, blocked task state, released role fields, preserved findings/progress/criteria and untouched PRD/WBS/source/unrelated tasks. The live runbook checks reviewer write boundaries, BLOCKED rather than false PASS, and routing to questions separately. | approved |
| FR-003 | A maintainer can exercise interruption and resumption of a question session. | Must | Initial, answered, interrupted and resumed checkpoints verify shared PRD/task answer persistence, dated deferral, unchanged skipped/stopped/resolved questions, valid PRD history, unchanged task ownership/status and a fresh-session read-only checkpoint. The live runbook separately observes one-at-a-time questioning and no repeated resolved questions. | approved |
| FR-004 | A maintainer can exercise a read-only project briefing against a mixed board. | Must | A fixture includes decision/secret/external blockers, a gated task, independent ready work, waiting and claimed roles, and recorded completion. Initial/briefed file checks enforce complete project immutability; operator-only board evidence and a live runbook assess counts, actionable recommendations, no unsafe resumption, overflow summaries and bounded reads without claiming file checks validate the response. | approved |
| FR-005 | A maintainer can exercise a milestone walkthrough with incomplete and uneven evidence. | Must | A selected milestone has a documented partial flow, blocked/stale work, more tasks than its evidence-read cap, missing required check records and a done requirement with no task coverage. Initial/walkthrough checks protect all project state; operator evidence and a live runbook separately assess scope, expected results, attribution, limitations, feedback and no live execution or milestone acceptance. | approved |
| FR-006 | A maintainer can exercise confirmation, decline and cross-session reuse of a scoped working preference. | Must | Pending/declined states stay unchanged; saved state permits one dated rule under the real Commands section of local.md, preserving comments, CRLF, Unicode, model settings and unrelated project records. Validated exclusive capture protects reused/one-off checkpoints; live observations separately assess consent, scoped application, fresh context and no duplicate confirmation or persistence of exceptions. | approved |

## Non-Functional Requirements
| ID | Category | Requirement | How it's measured | Status |
|---|---|---|---|---|
| NFR-001 | Usage and integrity | Local preparation/checks make no model/network calls, use built-in Node modules, never overwrite an existing run and never report a live behavioral pass from file checks alone. | Automated local tests and a manual live-result checklist. | approved |

### Security and Privacy
Synthetic fixture data only. No credentials, real accounts, deployments or application execution. Live transcripts/results stay outside the fixture project and should omit secrets. Existing package license remains unchanged.

## Changelog
| Date | Version | Change | Affected IDs |
|---|---|---|---|
| 2026-11-24 | 0.1 | Record the user-authorized first scenario and opt-in live exercise. | FR-001, NFR-001 |
| 2026-11-24 | 0.2 | Add the user-authorized decision-blocker scenario; first scenario unchanged. | FR-002 |
| 2026-11-26 | 0.3 | Add the user-authorized interrupted question-session scenario without changing earlier requirements. | FR-003 |
| 2026-11-26 | 0.4 | Add the user-authorized mixed-board briefing scenario; earlier requirements unchanged. | FR-004 |
| 2026-11-26 | 0.5 | Add the user-authorized incomplete-evidence milestone scenario; earlier requirements unchanged. | FR-005 |
| 2026-11-26 | 0.6 | Add the user-authorized confirmed-preference scenario, completing the planned six; earlier requirements unchanged. | FR-006 |
