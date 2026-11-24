---
title: Harness scenario checks
version: 0.1
status: approved
updated: 2026-11-24
---

# PRD: Harness scenario checks

This scoped record covers the requested first repeatable scenario; it is not a retrospective specification of the whole package.

## Goals and scope
Make approved-requirement changes repeatable to exercise, with local file assertions and a separate human assessment of conversational behavior. Further scenarios and automated host interaction are outside this increment.

## Functional Requirements
| ID | Requirement | Priority | Acceptance criteria | Status |
|---|---|---|---|---|
| FR-001 | A maintainer can prepare and check an isolated approved-requirement scenario. | Must | The exercise includes pending, declined and approved checkpoints, scripted replies, task states spanning all five folders, and an independent dependent requirement. Checks reject premature edits, unrelated changes and invalid PRD history; the runbook checks preview/consent ordering separately. | approved |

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
