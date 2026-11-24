---
title: <Product name>
version: 0.1
status: draft        # draft | approved
updated: YYYY-MM-DD
source: —            # original document this was imported from, if any
---

# PRD: <Product name>

## 1. Overview
One paragraph: what this is and who it's for.

## 2. Problem
What's broken or missing today, and how we know.

## 3. Goals and Non-Goals
**Goals** (measurable where possible)
- G1:

**Non-goals** (explicitly out of scope)
-

## 4. Users
| Persona | Description | Key needs |
|---|---|---|
| | | |

## 5. Functional Requirements
| ID | Requirement | Priority | Acceptance criteria | Status |
|---|---|---|---|---|
| FR-001 | The user can … | Must | Given …, when …, then … | draft |

Priority: Must / Should / Could / Won't (MoSCoW). Status: draft / approved / done / dropped.

## 6. Non-Functional Requirements
| ID | Category | Requirement | How it's measured | Status |
|---|---|---|---|---|
| NFR-001 | Performance | | e.g. p95 page load < 2s | draft |
| NFR-002 | Security | Meets the OWASP Top 10:2025 checklist; no open Critical/High findings at release | `/security` audit | draft |

### Security and Privacy
- **Data handled:** (personal data, payments, health, none…)
- **Who can do what:** (roles and what each may access)
- **Authentication:** (email/password, OAuth, SSO, MFA needed?)
- **Compliance:** (GDPR, PCI, HIPAA, SOC 2 + categories, none)
- **ASVS level:** (L1 any app · L2 personal or business data · L3 high-value — used by `/check-sec`)

## 7. Constraints and Assumptions
- Stack, budget, deadlines, integrations, hosting…

## 8. Milestones
| Milestone | Includes (IDs) | Target date |
|---|---|---|
| M1 | | |

## 9. Open Questions
<!-- For a decision, use WORKFLOW.md's Decision Inbox fields under its question entry. Keep unresolved entries unchecked; recommendations are proposals, not approvals. -->
- [ ]

## 10. Changelog
| Date | Version | Change | Affected IDs |
|---|---|---|---|
| YYYY-MM-DD | 0.1 | Initial draft | — |
