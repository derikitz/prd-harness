---
prd_version: 0.29
updated: 2026-12-06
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
  - 1.7 Efficiency baseline exercises and measurement record
- 2 Coordinator workflow
  - 2.1 Finalization ownership and tracked task-path resolution
  - 2.2 Task scope guardrails and local change-report checks
  - 2.3 Explicit workflow invocation and skill loading compatibility
  - 2.4 Codex agent compatibility and inherited capabilities
- 3 Implementation and review efficiency
  - 3.1 Ordered reuse check before implementation
  - 3.2 Smallest maintainable implementation
  - 3.3 Scope decisions for proposed simplifications
  - 3.4 Implementation completeness and safeguards
  - 3.5 Review context and operating assumptions
  - 3.6 Evidence and priorities for review findings
- 4 Context and handoffs
  - 4.1 Compact role handoffs
  - 4.2 Resume briefs from existing task records
  - 4.3 Bounded reusable symbol lookup
- 5 Verification
  - 5.1 Verification evidence freshness
  - 5.2 Verification coverage and order
  - 5.3 Verification exercises
- 6 Technical debt
  - 6.1 Accepted limits and follow-up
  - 6.2 On-demand deferral summary
- 7 Visibility and controls
  - 7.1 Task status and effort
  - 7.2 Project run limits
- 8 Security (enabler)
  - 8.1 Reviewer permission audit and accurate enforcement claims
  - Fixture isolation and integrity are acceptance criteria of 1.1–1.6; coordinator cleanup/staging boundaries are covered by 2.1.

## Work Packages
| WBS | Work package | Deliverable | Requirements | Depends on | Estimate | Status |
|---|---|---|---|---|---|---|
| 1.1 | Approved-requirement scenario | Isolated fixture generator, staged checker, local tests and live runbook | FR-001, NFR-001 | — | S | done |
| 1.2 | Decision-blocker scenario | Engineering/reviewer fixtures, parking assertions, local tests and live runbook | FR-002, NFR-001 | — | S | done |
| 1.3 | Interrupted question session | Shared-answer fixture, staged assertions, interruption capture, tests and live runbook | FR-003, NFR-001 | — | S | done |
| 1.4 | Project briefing | Mixed-board fixture, immutable-state checks, operator evidence, tests and live runbook | FR-004, NFR-001 | — | S | done |
| 1.5 | Milestone walkthrough | Partial-flow fixture, immutable-state checks, operator evidence, tests and live runbook | FR-005, NFR-001 | — | S | done |
| 1.6 | Confirmed preference | Consent/decline/reuse fixture, scoped local edit assertions, exclusive capture, tests and live runbook | FR-006, NFR-001 | — | S | done |
| 1.7 | Efficiency baseline | Reuse and decision fixtures, repeatable run protocol and recorded local results | FR-012, NFR-001 | — | S | done |
| 2.1 | Coordinator finalization | Exact task-path resolver, cross-run shared bookkeeping reconciliation, closeout/recovery instructions and Git fixture tests | FR-007 | — | S | done |
| 2.2 | Task scope guardrails | Scoped delegation/deviation procedure, read-only Git change-report checker and fixture tests | FR-008 | — | S | done |
| 2.3 | Skill invocation and loading | Explicit Claude/Codex workflow policy, safe generated metadata and installation tests | FR-010 | — | S | done |
| 2.4 | Codex agent compatibility | Validated role TOML, explicit domain-skill loading, safe agent updates and inheritance guide | FR-011 | — | S | done |
| 3.1 | Ordered reuse check | Short engineer guidance applied through existing role generation | FR-013 | — | S | done |
| 3.2 | Smallest maintainable implementation | Engineer guidance for complete changes with necessary complexity only | FR-014 | 3.1 | S | done |
| 3.3 | Scope decisions for simplifications | Engineer and scope guidance for routing proposals through existing questions and approvals | FR-015 | 3.2 | S | done |
| 3.4 | Implementation completeness | Engineer guidance for checking affected artifacts, fixing shared causes and protecting safeguards | FR-016 | 3.3 | S | done |
| 3.5 | Review context | Reviewer guidance for connected behavior and material workload assumptions | FR-017 | 3.4 | S | done |
| 3.6 | Actionable review findings | Reviewer guidance for confirming, explaining and prioritizing findings under the existing verdict | FR-018 | 3.5 | S | done |
| 4.1 | Compact role handoffs | Role prompts based on validated scope and selected task evidence | FR-019 | — | S | done |
| 4.2 | Concise resume briefs | Shared recovery guidance for the last confirmed action and first unfinished step | FR-020 | 4.1 | S | done |
| 4.3 | Reusable symbol lookup | On-demand lookup with ranking, scan limits, and coverage reporting | FR-021 | — | S | done |
| 5.1 | Verification freshness | Read-only fingerprint tool and evidence rules for tester, reviewer and coordinator | FR-022 | — | S | done |
| 5.2 | Verification coverage and order | Concise coverage and gap guidance in existing role tests and reviews | FR-023 | 5.1 | S | done |
| 5.3 | Verification exercises | Isolated fault check, independent local assertions and opt-in live runbook | FR-024 | 5.1, 5.2 | S | done |
| 6.1 | Accepted limits and follow-up | Use existing records for approved deferrals, revisit triggers and routing | FR-025 | — | S | done |
| 6.2 | On-demand deferral summary | Document a read-only summary of recorded decisions, gaps and known triggers | FR-026 | 6.1 | S | done |
| 7.1 | Task status and effort | Read-only task report and opt-in observations in existing task logs | FR-027 | — | S | done |
| 7.2 | Project run limits | Optional batch, supplemental context and active task controls | FR-028 | — | S | done |
| 8.1 | Reviewer permission audit | Accurate host permission guidance, shell side-effect restrictions, configuration fixtures and live runbook | FR-009 | — | S | done |

## Coverage Check
All approved requirements map to 1.1–1.7, 2.1–2.4, 3.1–3.6, 4.1–4.3, 5.1–5.3, 6.1–6.2, 7.1–7.2 or 8.1. Further work will be planned separately.
