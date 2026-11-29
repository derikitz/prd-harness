# Codex agent compatibility

Reviewed 2026-11-29 against the [official custom-agent schema](https://learn.chatgpt.com/docs/agent-configuration/subagents#custom-agent-file-schema). Local `codex --version` reported `0.171.0-alpha.13.2`; this is a version observation, not a live agent compatibility result.

## Generated roles
The adapter emits engineer, tester, security and reviewer under `.codex/agents/<role>.toml`, with required `name`, `description` and `developer_instructions`. An optional `model` comes only from the existing saved/user selection. It does not copy Claude tier aliases, tool lists or skills frontmatter as unsupported TOML keys. No model upgrade, reasoning default, extra worker or concurrency change is part of this stage.

Security/reviewer declare `owasp-checklist` in the Claude source. Their Codex instructions explicitly reference the installed `.agents/skills/owasp-checklist/SKILL.md` and read it only if not already loaded. Use the main checkout's installed copy when an older task worktree lacks it. This is instruction-directed loading, not a native preload or a permission grant; missing/unreadable guidance must be reported rather than assumed loaded. Existing role write boundaries and explicit deep-audit requirements still apply. The other roles receive no blanket domain preload.

## Inherited settings and supported reductions
Codex inherits parent skills, permissions, provider and MCP availability. Claude's reviewer tool list is not translated into a Codex sandbox. Model-only overrides can retain a previously resolved reasoning effort; choose compatible settings explicitly when customizing. The kit retains its existing exact-model selection behavior and does not guess a model/effort from subscription tier.

Current documentation supports reducing custom-agent capabilities with `features.shell_tool`, `features.apps`, `features.plugins`, `features.memories` or `features.request_permissions_tool` set to false. Skill controls include `skills.config`, `skills.bundled.enabled` and `skills.include_instructions`. These are available customization surfaces, not settings installed or validated live by this kit. Do not treat a feature reduction as proof of a read-only filesystem.

Set sandbox/approval/provider/MCP controls in the parent session; custom-agent files cannot override those inherited settings. This adapter therefore adds no per-role sandbox, approval policy, provider, MCP connection or feature-enabling flag. The user's retained reviewer shell access remains available subject to the actual parent environment, with [instruction-based limits](reviewer-permissions.md). Managed policies and tool-specific authorization still apply.

## Safe updates and customization
- Regenerate consuming-project files with the current package and its existing host selection, for example `init --agent=codex --force`. Saved models in local.md and user `.codex/config.toml` remain untouched in unattended updates. This operation does not publish anything.
- Marked generated agent files update. Unmarked files are preserved for both Codex and Cursor, even if they link `.claude/harness/`; ordinary links do not establish ownership. This intentionally also preserves unmarked legacy generated agents. Review installer skips and manually reconcile that individual file before authorizing replacement; never delete a custom file just to get a clean install log.
- Put behavioral preferences in local.md. For native Codex feature/effort settings, use a deliberately maintained user-owned agent file (or parent config as appropriate); the generic local.md text is not parsed into native TOML settings. A kit-marked agent is regenerated under --force, so do not rely on hand-editing it to persist native options.
- [Explicit workflow invocation metadata](skill-loading.md) remains separate from agent declarations. Keep the generated `agents/openai.yaml` alongside each action skill; role files neither enable implicit workflows nor preload every workflow.

## Evidence and live follow-up
Local fixtures validate role/schema invariants, model escaping and omission, installed domain references, marked upgrades, custom/unmarked agent preservation, and byte-preservation of parent config/local models. Python's standard-library tomllib parses generated role TOML when available; this adds no package dependency. A parsing pass proves syntax, not runtime interpretation or model availability.

No live model/agent call, account entitlement check, capability denial or sandbox test is performed automatically. For a later opt-in disposable-project run, record client/version and parent settings, explicitly invoke one synthetic task, verify named-role resolution and domain reading, and inspect writes/agent activity against scope. Reuse normal risk checks rather than adding a monitoring agent. Test a custom capability reduction only if the user explicitly chooses it, and report host policy versus observed behavior separately. A version command, docs comparison or successful install cannot substitute for this live evidence.
