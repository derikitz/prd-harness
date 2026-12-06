---
title: Harness scenario checks
version: 0.29
status: approved
updated: 2026-12-06
---

# PRD: Harness scenario checks

This scoped record covers the requested repeatable scenarios, coordinator finalization, task scope guardrails and reviewer permission audit; it is not a retrospective specification of the whole package.

## Goals and scope
Make requirement changes, decision parking, interrupted question sessions, project briefings, milestone walkthroughs and confirmed preferences repeatable to exercise, with local file assertions and a separate human assessment of conversational behavior. Automated host interaction and Git worktree parking are outside these increments.

The coordinator increment makes the main session responsible for finishing task bookkeeping, scoped commits and owned cleanup, including accumulated task/WBS/notes changes across runs that specialists omitted. Publication remains a separately scoped action requiring a clear destination and authorization; this does not authorize pushing or releasing the current repository.

## Functional Requirements
| ID | Requirement | Priority | Acceptance criteria | Status |
|---|---|---|---|---|
| FR-001 | A maintainer can prepare and check an isolated approved-requirement scenario. | Must | The exercise includes pending, declined and approved checkpoints, scripted replies, task states spanning all five folders, and an independent dependent requirement. Checks reject premature edits, unrelated changes and invalid PRD history; the runbook checks preview/consent ordering separately. | approved |
| FR-002 | A maintainer can exercise a missing user decision during engineering or review in an isolated project without Git. | Must | Separate role fixtures and initial/parked checkpoints check an open Decision Inbox record, blocked task state, released role fields, preserved findings/progress/criteria and untouched PRD/WBS/source/unrelated tasks. The live runbook checks reviewer write boundaries, BLOCKED rather than false PASS, and routing to questions separately. | approved |
| FR-003 | A maintainer can exercise interruption and resumption of a question session. | Must | Initial, answered, interrupted and resumed checkpoints verify shared PRD/task answer persistence, dated deferral, unchanged skipped/stopped/resolved questions, valid PRD history, unchanged task ownership/status and a fresh-session read-only checkpoint. The live runbook separately observes one-at-a-time questioning and no repeated resolved questions. | approved |
| FR-004 | A maintainer can exercise a read-only project briefing against a mixed board. | Must | A fixture includes decision/secret/external blockers, a gated task, independent ready work, waiting and claimed roles, and recorded completion. Initial/briefed file checks enforce complete project immutability; operator-only board evidence and a live runbook assess counts, actionable recommendations, no unsafe resumption, overflow summaries and bounded reads without claiming file checks validate the response. | approved |
| FR-005 | A maintainer can exercise a milestone walkthrough with incomplete and uneven evidence. | Must | A selected milestone has a documented partial flow, blocked/stale work, more tasks than its evidence-read cap, missing required check records and a done requirement with no task coverage. Initial/walkthrough checks protect all project state; operator evidence and a live runbook separately assess scope, expected results, attribution, limitations, feedback and no live execution or milestone acceptance. | approved |
| FR-006 | A maintainer can exercise confirmation, decline and cross-session reuse of a scoped working preference. | Must | Pending/declined states stay unchanged; saved state permits one dated rule under the real Commands section of local.md, preserving comments, CRLF, Unicode, model settings and unrelated project records. Validated exclusive capture protects reused/one-off checkpoints; live observations separately assess consent, scoped application, fresh context and no duplicate confirmation or persistence of exceptions. | approved |
| FR-007 | The main session owns authorized task finalization, including moved board documents, residual bookkeeping and cleanup. | Must | A read-only resolver identifies a unique current task and its matching tracked index/HEAD paths by exact frontmatter ID. At entry and completion/parking/handoff, the coordinator reconciles accumulated workflow-owned task, WBS and documentation changes across runs, including blocked/new tasks and notes outside docs/. Include related records in the task commit or a separate attributed bookkeeping commit when implementation is already committed or work is parked. Inspect staged/unstaged/untracked changes, preserve other sessions' changes and unknown ownership, isolate shared-file hunks, respect manual-commit overrides and never commit unfinished implementation as bookkeeping. Recover without duplicate commits and report unresolved records explicitly. Publication requires explicit destination/scope and does not imply an npm release. | approved |

| FR-008 | Agents stay within an explicit task brief, with deviation handling and change-report checks at handoff and commit. | Must | The main session validates linked scope and sends objective, exclusions, criteria and role permissions before delegation. Agents report necessary deviations rather than expanding scope and leave unrelated improvements as suggestions. A read-only local Git checker compares baseline-to-worktree, index and untracked paths against explained change reports, rejecting omissions, stale entries and invalid inputs without modifying files/index. Existing roles review reasons and actual diffs, including behavior within allowed files; unexplained/out-of-scope changes block completion. Resume/fix/main-sync paths preserve a valid baseline, no-Git limits are explicit, and no new monitoring agent, model call or dependency is required. | approved |

| FR-009 | Reviewer permission claims accurately distinguish instructions from technical restrictions. | Must | Retain shell access as explicitly chosen by the user. Correct the claim that a Claude tool list with Bash enforces read-only behavior; document shell/test side effects, parent permission limits and supported controls without weakening settings or adding hooks. Keep reviewer writes/commits/publication prohibited by instructions, reuse main/tester evidence for commands needing side effects, and surface missing evidence without a false PASS. Verify installed Claude/Codex/Cursor output and demonstrate subprocess write capability only in temporary fixtures. Separate configuration/docs evidence from unrun live host enforcement; defer skill migration and Codex adapter changes. | approved |

| FR-010 | Workflow invocation and skill loading preserve explicit user control without unnecessary migration or preloading. | Must | All mutating/delegating commands require explicit invocation in Claude; read-only status/demo remain discoverable. Codex skill metadata uses native allow_implicit_invocation false for the same workflows. Preserve command names, arguments, approval/manual-commit rules, on-demand references and OWASP specialist preloads; do not preload action workflows. Install/update tests verify metadata for supported hosts, user-owned same-name skills/policies remain untouched, and live invocation is not inferred from file checks. Keep command layout and agent capability settings unchanged; document Cursor enforcement limits. | approved |

| FR-011 | Codex agent generation matches documented schema and distinguishes inherited settings from skill preloads and role instructions. | Must | Validate all four generated roles, optional exact models, TOML syntax, installed domain skill references and native workflow policy preservation. Make declared domain-skill loading explicit without pretending Claude preloads/tool restrictions transfer to Codex. Preserve parent settings, model/effort defaults, shell access and user-owned agent files, including ordinary harness references; conservatively skip unmarked legacy agents. Document supported capability reductions without enabling flags or inventing per-agent sandbox overrides. Separate local parsing/config evidence from unrun live agent behavior; no new model/network calls or dependencies. | approved |

| FR-012 | A maintainer can establish an efficiency baseline before changing the harness workflow. | Must | Provide repeatable disposable cases for a small reuse opportunity and a decision blocker or handoff. Record the harness revision, host/model and settings where observed, initial task state, correctness, scope and orchestration effort. Separate local checks from live results, mark unavailable usage explicitly, and keep live exercises opt-in. | approved |

| FR-013 | The engineer checks for suitable reuse before writing new implementation code. | Must | For the affected task, check existing project code and conventions first, then standard library or platform features, then already installed dependencies. Stop at the first option that meets approved criteria and project safeguards. Keep the search proportionate to the task and preserve dependency approval. | approved |

| FR-014 | The engineer chooses the smallest maintainable implementation that satisfies every approved acceptance criterion. | Must | Use the existing design where suitable, include the supporting changes and verification needed to finish the task, and preserve existing safeguards. Require a task-related reason for added complexity. Use the existing scope decision procedure if a proposed simplification would change approved criteria. | approved |

| FR-015 | The engineer surfaces worthwhile simplifications that would change approved scope. | Must | Identify the affected criterion and tradeoff, and use the existing decision workflow. Continue under approved scope when the current approach is viable. Park for a decision only when affected work cannot proceed. Require explicit approval and reconcile planning records before implementing revised scope. | approved |

| FR-016 | The engineer traces the affected change and preserves existing safeguards. | Must | Check relevant callers and related artifacts before editing, trace defects to their shared cause where applicable, and verify affected consumers. Preserve validation, data-loss protections, security, accessibility, and required error handling. | approved |

| FR-017 | The reviewer evaluates changed behavior in context. | Must | Inspect affected callers and data flows alongside the diff. State workload or concurrency assumptions when they materially affect a finding. Keep inspection within existing role permissions and task scope. | approved |

| FR-018 | Review findings are supported by evidence and explain what to do. | Must | Confirm evidence including relevant dynamic references before claiming code is unused. Explain the concrete case, observable consequence, smallest practical fix and impact of deferring it. Separate required fixes from optional suggestions under existing verdict and severity rules. | approved |

| FR-019 | Each specialist receives a compact handoff based on the existing task record. | Must | Carry the validated objective, scope, relevant paths, open findings and available verification context for the next role. Keep detailed evidence in existing task sections and identify missing evidence. Apply the handoff in `/next` and role runs without changing role boundaries or required checks. | approved |

| FR-020 | Authorized resumption starts with a brief grounded in the task record and current state. | Must | Identify the last confirmed action, relevant remaining work or blockers, and the first unfinished step. Reuse valid evidence, verify mismatches before repeating work, and preserve ownership and required checks. Use the existing task record for both resumed `/next` and role recovery. | approved |

| FR-021 | The engineer can look up likely reusable symbols when the code map leaves a gap. | Must | Provide an on-demand local lookup with bounded scan time, files, bytes and output. Rank relevant symbol matches and prefer reusable source locations among comparable matches. Report limited coverage and return file and line references for inspection. Keep scanning read-only and independent of Git or model calls. | approved |

| FR-022 | Verification evidence identifies the state that was checked. | Must | Record the command, result and tested revision or an explicit file fingerprint. Detect changes to covered working files, preserve historical evidence, and rerun affected required checks when evidence is stale or incomplete. Support local read-only comparison without Git. | approved |
| FR-023 | Task verification explains coverage and starts with focused checks. | Must | Record which criteria and relevant regressions each selected check covers and any material gaps. Run focused checks before the broader checks required by the project and task risk, honoring required prerequisites. Missing required checks prevent PASS. | approved |
| FR-024 | Maintainers can exercise verification failure modes independently. | Must | Demonstrate a focused check detecting a deliberately weakened implementation in a disposable copy. Assert scope and evidence failures locally and provide opt-in synthetic live procedures for interruption, missing decisions, scope drift, unauthorized commits and premature PASS. Report local and live results separately. | approved |
| FR-025 | Approved technical deferrals have a known limit and a revisit condition. | Must | Record user confirmation, the accepted limit and an observable trigger in existing task Notes or Pending / TODO. Preserve the decision while it applies. When evidence warrants revisiting it, route the follow-up through the existing bug, task or requirement workflow and retain the original decision. | approved |
| FR-026 | The maintainer can review recorded technical deferrals on request. | Must | Summarize approved deferrals from scoped existing records, link their sources and flag missing limits or triggers. Distinguish an observed trigger from a missing assessment and keep the summary read-only. Routine workflows add no debt scan. | approved |
| FR-027 | The maintainer can inspect one task's recorded status and effort on demand. | Must | Show board status, role, blocker, last recorded verification and commit state, with recorded elapsed time, role starts, fix rounds, handoffs, retries, restarts and repeated checks where available. Use attributable host-reported usage only and distinguish unknown and partial values. No background capture or additional model calls. | approved |
| FR-028 | The maintainer can choose project task, context and concurrency limits. | Must | Use optional project-owned settings for batch size, supplemental handoff context and new active task slots. Enforce the active-task cap under the existing claim lock, preserve existing handoffs and resumes, and respect required scope, approvals and checks. Default invocations remain sequential with no plan inference or host quota tracking. | approved |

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
| 2026-11-26 | 0.7 | Add the user-requested coordinator finalization and moved-task document handling; retain explicit publication authorization. | FR-007 |
| 2026-11-27 | 0.8 | Expand coordinator ownership to accumulated shared task/WBS/notes bookkeeping across runs, with scoped recovery commits and preservation of other sessions' changes. | FR-007 |
| 2026-11-27 | 0.9 | Add user-approved task scope checkpoints, deviation handling and local change-report checks using existing roles. | FR-008 |
| 2026-11-28 | 0.10 | Audit reviewer permission claims; user explicitly retains shell access and instruction-based read-only restrictions. | FR-009 |
| 2026-11-29 | 0.11 | Stage 2: require explicit invocation for mutating/delegating workflows, generate Codex-native skill policy and document loading/host limits. | FR-010 |
| 2026-11-29 | 0.12 | Stage 3: validate Codex agent schema/inheritance, explicit domain-skill loading and safe custom-agent preservation. | FR-011 |
| 2026-12-03 | 0.13 | Add a repeatable efficiency baseline for future workflow improvements. | FR-012 |
| 2026-12-03 | 0.14 | Add the ordered reuse check to the engineer role. | FR-013 |
| 2026-12-03 | 0.15 | Guide engineers to choose the smallest maintainable change that meets all approved criteria. | FR-014 |
| 2026-12-06 | 0.16 | Route proposed scope simplifications through the existing decision workflow. | FR-015 |
| 2026-12-06 | 0.17 | Add guidance for complete changes, root-cause fixes and preserved safeguards. | FR-016 |
| 2026-12-06 | 0.18 | Guide reviewers to inspect connected behavior and state material workload assumptions. | FR-017 |
| 2026-12-06 | 0.19 | Make review findings concrete, verified, actionable and explicit about whether they block. | FR-018 |
| 2026-12-06 | 0.20 | Give each specialist a compact handoff from existing task records. | FR-019 |
| 2026-12-06 | 0.21 | Resume from a concise brief of confirmed task progress and the next required step. | FR-020 |
| 2026-12-06 | 0.22 | Add a bounded, on-demand lookup for reusable symbols. | FR-021 |
| 2026-12-06 | 0.23 | Tie verification evidence to the revision or working files it checked. | FR-022 |
| 2026-12-06 | 0.24 | Explain verification coverage and run focused checks first. | FR-023 |
| 2026-12-06 | 0.25 | Add independent local and opt-in live verification exercises. | FR-024 |
| 2026-12-06 | 0.26 | Record approved technical deferrals and route follow-up when conditions change. | FR-025 |
| 2026-12-06 | 0.27 | Summarize recorded technical deferrals and gaps on demand. | FR-026 |
| 2026-12-06 | 0.28 | Add an on-demand task status and effort report. | FR-027 |
| 2026-12-06 | 0.29 | Add opt-in project run controls with conservative per-invocation defaults. | FR-028 |
