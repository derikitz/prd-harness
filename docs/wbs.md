---
prd_version: 0.6
updated: 2026-11-26
---

# WBS: Harness scenario checks

## Tree
- 1 Repeatable scenarios
  - 1.1 Approved-requirement exercise and file checker
  - 1.2 Decision-blocker exercise and file checker
  - 1.3 Interrupted question-session exercise and file checker
  - 1.4 Mixed-board project briefing exercise and file checker
  - 1.5 Incomplete-evidence milestone walkthrough exercise and file checker
  - 1.6 Confirmed-preference exercise and file checker
- 8 Security (enabler)
  - Fixture isolation and integrity are acceptance criteria of 1.1–1.6; no separate infrastructure is needed.

## Work Packages
| WBS | Work package | Deliverable | Requirements | Depends on | Estimate | Status |
|---|---|---|---|---|---|---|
| 1.1 | Approved-requirement scenario | Isolated fixture generator, staged checker, local tests and live runbook | FR-001, NFR-001 | — | S | done |
| 1.2 | Decision-blocker scenario | Engineering/reviewer fixtures, parking assertions, local tests and live runbook | FR-002, NFR-001 | — | S | done |
| 1.3 | Interrupted question session | Shared-answer fixture, staged assertions, interruption capture, tests and live runbook | FR-003, NFR-001 | — | S | done |
| 1.4 | Project briefing | Mixed-board fixture, immutable-state checks, operator evidence, tests and live runbook | FR-004, NFR-001 | — | S | done |
| 1.5 | Milestone walkthrough | Partial-flow fixture, immutable-state checks, operator evidence, tests and live runbook | FR-005, NFR-001 | — | S | done |
| 1.6 | Confirmed preference | Consent/decline/reuse fixture, scoped local edit assertions, exclusive capture, tests and live runbook | FR-006, NFR-001 | — | S | done |

## Coverage Check
All approved requirements map to 1.1–1.6. Further scenario work will be planned separately.
