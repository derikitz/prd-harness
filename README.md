[![Publish to npm](https://github.com/derikitz/prd-harness/actions/workflows/publish.yml/badge.svg)](https://github.com/derikitz/prd-harness/actions/workflows/publish.yml)

# prd-harness

**Run your software projects with a small AI team inside Claude Code — planned from a PRD, broken down into a WBS, built and checked task by task.**

No server, no dashboard, nothing to host. Just markdown files and Claude Code features (subagents, slash commands, skills), installed into any project with one command.

```bash
npx prd-harness init
```

---

## Why

Asking an AI agent to "build the app" gives you code nobody can trace back to a requirement, and no one checking it. This kit gives Claude Code the same structure a real team uses:

- **Plan before building** — every task traces back through the WBS to a requirement in your PRD.
- **Built and checked by different agents** — an engineer builds, a tester tests, a reviewer signs off, and a security agent steps in when the task is risky.
- **Security from day one** — security questions are part of the PRD, and code is checked against the OWASP Top 10.
- **Easy on your usage limits** — checks scale with each task's risk, and agents navigate by a shared code map instead of re-exploring the codebase.

## Quick start

Requires **Node 18+** and **[Claude Code](https://claude.com/claude-code)**. Works in bash, zsh, PowerShell and cmd.

```bash
cd my-app
npx prd-harness init
claude
```

Use your project's package manager's one-off runner in place of `npx` in any command here:

| Package manager | Command |
|---|---|
| npm | `npx prd-harness init` |
| pnpm | `pnpm dlx prd-harness init` |
| Yarn 2+ | `yarn dlx prd-harness init` |
| Bun | `bunx prd-harness init` |

If `npx` fails with `EBADDEVENGINES`, your project's `package.json` pins another package manager (`devEngines.packageManager`) and npm refuses to run in it. Use that package manager's runner from the table. Don't use `pnpm add prd-harness` or similar: that only adds it as a dependency and doesn't install the harness into your project.

To pass flags through a runner, put `--` before them: `pnpm dlx prd-harness init -- --force --agent=codex`. Without it, `--force` can be taken by pnpm itself and `init` shows only the option menu.

Then, inside Claude Code:

| New project | Existing project |
|---|---|
| `/prd` → `/wbs` → `/tasks` → `/next` | `/codedoc` → `/prd` → `/wbs` → `/tasks` → `/next` |

**Short session?** After `/tasks`, use `/next-engineer --limit=1` (Codex: `$next-engineer --limit=1`) to run just the engineering step for one ready task. A successful build stops at the handoff, so testing or review can wait for another session. The limit counts tasks. Time and token usage still depend on the work each task requires.

Already have a PRD or WBS? Convert it once with `/prd import <file>`, then `/wbs import <file>` (one combined `PRD & WBS.md` works too: pass it to both). Your originals are left untouched, and `init` lists any it finds. After that, agents read only `docs/prd.md` and `docs/wbs.md`, so the import doesn't cost extra tokens on later runs.

`init` never overwrites your files. If the project already has an `AGENTS.md` or `CLAUDE.md`, it only appends the lines that connect the workflow.

### Using Cursor or Codex CLI

Add `--agent` to `init` to also write files for other coding agents (comma-separated):

```bash
npx prd-harness init --agent=cursor,codex
```

| Tool | What gets written | How you use it |
|---|---|---|
| Both | The commands and the kit's skills (`owasp-checklist`, `security-audit`) in `.agents/skills/` | Cursor: type `/prd`, `/next` and so on. Codex: type `$prd`, `$next`, or use `/skills`. Type any arguments after it in the same message. |
| Cursor | The four subagents in `.cursor/agents/` | The skills delegate to them by name. |
| Codex | The four subagents in `.codex/agents/*.toml` | Same. Codex only starts subagents when the prompt asks for one, and the skills do. |

These files are generated from the `.claude/` ones, so re-run `init --agent=… --force` after updating the kit. Differences from Claude Code:
- **Models:** Claude Code uses the `model:` in each agent file (sonnet; haiku for low-risk reviews). These are tier aliases that follow the newest model of that tier; to pin a version, set a full model ID for the agent in `.claude/harness/local.md` (editing a marked agent file works too, but `init --force` overwrites it). Cursor uses its default model. For Codex, `init` asks for an exact model ID per subagent and writes it as `model` in `.codex/agents/*.toml`. Your answers are saved under `## Codex models` in `.claude/harness/local.md`, so `init --force` shows them again and Enter keeps them (`-` clears one). Without a terminal it reuses the saved models. Omitting a model leaves resolution to Codex's spawn/parent defaults; the kit adds no reasoning-effort override.
- **Reviewer permissions:** read-only behavior is an instruction on every host. Claude's reviewer tool list excludes Edit/Write but retains Bash, which can still modify files; Codex/Cursor generation does not translate that allowlist into equivalent restrictions. The reviewer must avoid commands with side effects and use main/tester evidence when execution needs writes. See the [permission audit and live-check procedure](.claude/harness/reviewer-permissions.md). No OS-enforced read-only sandbox is installed by the kit.
- **Workflow invocation:** mutating/delegating workflows require explicit invocation. Claude uses `disable-model-invocation: true`; Codex additionally receives native `agents/openai.yaml` policy with `allow_implicit_invocation: false`. Read-only status/demo remain discoverable. Cursor's copied frontmatter is not a verified equivalent runtime control. Existing approval/manual-commit rules still apply. See [skill loading and invocation](.claude/harness/skill-loading.md), including custom-file preservation and update instructions.
- **`/auto`:** works in Claude Code and Codex (`$auto` in Codex). Cursor isn't supported: `--agent=cursor` alone doesn't install it, and with `--agent=cursor,codex` it lands in the shared `.agents/skills/` folder but isn't tested in Cursor.
- **Fix rounds:** reuse the same engineer when the host supports resuming it by ID. Generated instructions retain a fallback to a new engineer with the findings/task record only when the host cannot resume the existing one; a fallback repeats context.
- **Deep security audit:** `/security --deep` (`$security --deep` in Codex) uses Cloudflare's `security-audit` skill, which wants parallel subagents and an OS-level sandbox. Without a sandbox it won't run project code and reports leads as needs-validation.
- **Codex agents:** generated TOML uses the documented role fields and preserves existing model choices and parent settings. Security/reviewer instructions explicitly load their installed OWASP guidance; Claude preloads are not assumed to transfer. No feature flags, reasoning defaults or per-role sandbox overrides are added. See [Codex agent compatibility](.claude/harness/codex-agents.md).
- **Your own files are safe:** `--force` replaces marked generated skills/subagents and preserves unmarked files, even those linking harness documents. Unmarked legacy files are also skipped for manual review. Reconcile those files before authorizing replacement; see the installer skip messages.
- **Untested:** these were checked against each tool's docs, not run in the tools.

Other agents (Gemini CLI, Copilot, …) can follow the workflow by hand: point the agent at `AGENTS.md`, give it the matching file from `.claude/commands/` for each step, and run each role in a fresh session from `.claude/agents/`. `node .claude/harness/board.js` works from any shell.

## How it works

```mermaid
flowchart LR
    PRD["/prd<br/>Requirements<br/>FR-001"] --> WBS["/wbs<br/>Work packages<br/>1.1, 1.2"]
    WBS --> T["/tasks<br/>Task files<br/>T-1.1-a"]
    T --> N["/next"]
    N --> E[Engineer builds]
    E --> C{Checks by risk}
    C --> D[done]
```

### 1. Plan
| Step | Command | Output |
|---|---|---|
| Map the existing code *(existing projects)* | `/codedoc` | `code-doc.md` |
| Write requirements — Claude interviews you | `/prd` | `docs/prd.md` |
| Design system and screens *(optional, UI projects)* | `/design` | `docs/design.md` |
| Break requirements into deliverables | `/wbs` | `docs/wbs.md` |
| Break deliverables into tasks | `/tasks` | `tasks/todo/*.md` |

You approve the PRD before anything is built. When requirements change, run `/prd <change>` → `/wbs` → `/tasks` and the change flows down. Each task records the PRD version it was written for, so the board flags tasks a change has left behind. `/tasks` updates the ones not started yet and adds follow-up tasks for ones already started or done, so finished work is never reopened.

**Decisions to work through?** Run `/questions` (Codex: `$questions`) to answer PRD open questions and decisions blocking tasks in one conversation. The main session asks one question at a time, explains the relevant tradeoffs and saves each answer in the existing PRD/task records before continuing. You can skip, defer or stop, then resume later without repeating resolved questions. Changes to approved requirements still need confirmation; task resumption stays explicit through `/next <id>` after any required `/wbs` and `/tasks` updates.

The **decision inbox** uses those same records. When work or a check needs a user decision, the team records a short question, why it blocks work, affected IDs, known options and a recommendation under task Notes (or PRD Open Questions during planning). `/status` surfaces what needs you; `/questions` uses the prepared context and saves your answer. Recommendations stay proposals until you decide. Recording a decision uses the current agent's context, with no extra subagents, background polling or separate inbox file.

**See the impact before changing scope.** When `/prd` or an answer in `/questions` would change an existing PRD's requirements, the team first previews the proposed behavior, affected deliverables and tasks, and possible effects on immediate dependents. Unstarted tasks can be amended; started or completed work may need follow-ups. The preview instructions load on demand and use planning metadata and at most three relevant task bodies, with no subagents or code audit. It states what's unverified, preserves approval gates and leaves reconciliation to `/wbs` then `/tasks` after the change is authorized.

### 2. Build
`/next` picks the next ready task, has the **engineer** build it, then runs only the checks that task needs:

| Task risk | Example | Checks |
|---|---|---|
| `low` | Copy, styling, config values | reviewer |
| `normal` | Most feature work | tester → reviewer |
| `high` | Auth, payments, personal data, uploads, migrations | tester → security → reviewer |

If a check fails, the same engineer fixes it, and the check runs again. Task files move through `tasks/todo → doing → review → done` (or `blocked`), so the folder *is* the board.

**Blocked halfway?** The work is saved on the task's branch, and the task notes what's done, what's left and what it's waiting for. A task waiting on another task becomes ready again by itself once that task is done; for one waiting on you (a decision, a secret), run `/next <id>` once you've sorted it. Partly done tasks go ahead of new ones. If a task will wait a long time, `/next` can offer to merge the finished part now and move the rest into a new task.

In a git repo, every finished task becomes **one commit** — `T-1.2-a: Login form (FR-003)` — so each task can be reviewed or reverted on its own, and your history traces back to requirements. Nothing is pushed automatically; publication needs an explicit destination and authorized commit scope.

The **main session owns finalization** after specialists report: remaining task notes, board moves, authorized commits and cleanup of its own work. A read-only `node .claude/harness/board.js task-paths <id>` resolves the current record plus its matching index/HEAD paths, so a task tracked in todo/ and now in done/ is committed with its original deletion. The coordinator preserves unrelated index/worktree changes, respects manual-commit overrides and reports pending cleanup/publication instead of silently discarding leftovers or committing twice. See the on-demand [finalization procedure](.claude/harness/finalization.md).

At `/next` entry and completion/parking/handoff, the main session also reconciles attributable shared task, WBS and notes leftovers from earlier runs, including documents outside docs/. Related records join the task commit where possible; records omitted from an existing implementation commit or saved on parking/handoff get a separate scoped bookkeeping commit when authorized. Shared-file hunks belonging to other active sessions and changes of unknown origin are preserved and reported. Manual-commit overrides apply to both kinds of commit.

**Scope guardrails:** before delegation, the main session validates a compact brief with the objective, exclusions, acceptance criteria and role permissions. Agents report necessary deviations for a decision and leave unrelated improvements as suggestions. At handoff and before commit, a read-only local Git check compares all Git-visible changed paths with explained role reports; the existing reviewer checks the actual behavior against scope. Unexplained or out-of-scope changes block completion. This uses existing roles without another monitoring agent or model call. See [scope guardrails](.claude/harness/scope-guardrails.md) for baseline/resume handling, manual-commit overrides and no-Git limits; path coverage is not sandbox enforcement or semantic approval.

**Running several at once:** open more terminals and run `/next` in each. Each session claims a different task and builds it on its own branch in its own git worktree (`.claude/worktrees/session-N`, reused from task to task), so their changes don't collide. The board stays in your main checkout, so every session can see what the others are working on. Finished tasks are merged back one at a time, with no steps for you unless two tasks change the same code.

### 3. Fix bugs
`/bug <what's wrong>` logs a bug as a `B-001` task linked to the requirement it breaks — no planning round needed. Bugs go ahead of feature work of the same priority, and the tester adds a regression test for each.

### 4. Track
- `/status` — a short project briefing: progress, what needs you, what can continue and one recommended next command. It uses one board scan, relevant PRD sections and at most three task files, with no subagents. Work recommendations default to one task or role step; subscription tier and remaining quota aren't inferred. Milestone progress is included when its mapping is already available.
- `/demo M1` (Codex: `$demo M1`) — prepare a short walkthrough for a milestone against its original user goal, with steps to try, recorded check evidence and known limitations. It reads at most three task bodies, starts no agents and doesn't run the application or checks. Recorded completion stays separate from demonstrating the flow live or accepting the milestone. Your feedback can lead to `/bug`, `/prd` or `/questions`.
- `npx prd-harness status` — the same board and gaps from your terminal, computed by a script: instant, and uses no tokens.
- `/security` — a full-project security audit; run it before each release.

Ask the main session to summarize approved deferrals for a task or work package. The [deferral guide](.claude/harness/technical-debt.md#summarize-on-request) explains how to read the existing task Notes and approved TODOs, then flag missing limits or revisit conditions.

## The team

| Agent | Does | Model |
|---|---|---|
| **Main session** | Project manager: owns the PRD, WBS and board, runs the others | your default |
| `engineer` | Builds one task; fixes findings from the checks; keeps `code-doc.md` current | your default |
| `tester` | Writes and runs test cases from the acceptance criteria | Sonnet |
| `security` | Deep OWASP review on high-risk tasks and audits | your default |
| `reviewer` | Final sign-off: criteria, coding rules, light security pass. Read-only | Sonnet (Haiku for low risk) |

Customize any agent — its model, your test framework, conventions — in `.claude/harness/local.md` (see [Customizing](#customizing)).

## Commands

| Command | What it does |
|---|---|
| `/codedoc [area]` | Map the codebase into `code-doc.md`, or fix entries that no longer match the code |
| `/prd [change, or import <file>]` | Create the PRD by interviewing you, import an existing one, or apply a change to it |
| `/questions` | Answer PRD open questions and task-blocking decisions one at a time, saving each answer |
| `/design [screen]` | Design system and screen specs (optional) |
| `/wbs [import <file>]` | Build or update the WBS from the PRD, or import an existing one |
| `/tasks [wbs code]` | Turn work packages into task files |
| `/next [task id]` | Build, check and commit the next ready task |
| `/auto [--limit=<n>]` | Claude Code and Codex only: run `/next` on up to `n` ready tasks in a row (default 2) |
| `/next-engineer`, `/next-testers`, `/next-security`, `/next-reviewer` | Run one role on up to two eligible tasks. Each accepts `--limit=<n>`. Available in Claude Code and Codex. |
| `/bug <what's wrong>` | Log a bug as a task linked to the requirement it breaks |
| `/status` | Concise project briefing with decisions needing attention and the recommended next step (read-only, no subagents) |
| `/demo [milestone ID]` | Milestone walkthrough with steps to try, recorded checks and limitations (on demand, read-only, no subagents) |
| `/security [area]` | Full security audit; schedule fixes as WBS work |
| `/check-sec [full or chapter]` | OWASP ASVS 5.0 check at your PRD's level — run it whenever you like; it never runs during `/next` |
| `/check-soc2 [full]` | SOC 2 readiness check: what the code supports, what's missing, and the evidence only you can provide |

## What gets installed

```
your-project/
├── AGENTS.md                 Coding rules for any AI agent (Claude, Codex, Cursor…)
├── CLAUDE.md                 Imports AGENTS.md and the workflow
├── .claude/
│   ├── agents/               engineer, tester, security, reviewer
│   ├── commands/             the slash commands above
│   ├── skills/               owasp-checklist (OWASP Top 10:2025, API, LLM)
│   └── harness/
│       ├── WORKFLOW.md       The rules of the PRD → WBS → tasks workflow
│       ├── board.js          Board script: status, ready tasks, gaps (no tokens)
│       ├── local.md          Your customizations — never overwritten
│       ├── parallel.md       Parallel sessions, board script and usage tips (read by /next)
│       ├── compliance/       ASVS 5.0.0 requirements (official CSV, CC BY-SA 4.0) and SOC 2 readiness map
│       └── templates/        prd, design, wbs, task, code-doc, test-doc, security, compliance
├── docs/                     prd.md, wbs.md, design.md, security.md, compliance.md (created as you go)
└── tasks/
    ├── todo/  doing/  review/  done/  blocked/
```

Created as the work goes on: `code-doc.md` (the code map) and `test-doc.md` (test cases) in the project root.

## Tips for keeping usage low

Run `node .claude/harness/task-report.js <task ID>` for a task's recorded status, handoffs, rework and available effort. Use the [task status and effort guide](.claude/harness/run-visibility.md) to opt in to tracking elapsed time and host-reported usage.

Set optional [project run limits](.claude/harness/run-limits.md) for batch size, supplemental handoff context, and active tasks across Git sessions. Each invocation runs sequentially, and you choose how many separate sessions to start.

- Check the board with `npx prd-harness status` in your terminal instead of `/status` when you only need the numbers.
- Use `/next` when you want one task built, checked and merged in the same run. A high-risk task can involve an engineer, tester, security agent and reviewer, plus any fix round. For a shorter session, pick one [role command](#running-a-single-role) with `--limit=1`.
- Run sessions sequentially when pacing your usage. Use `/loop 30m /next` only when there's a queue of ready tasks. Each run reads the board even when there's nothing to do.
- Keep `code-doc.md` current. If it falls behind, run `/codedoc` instead of letting each agent search the code.
- If the map leaves a gap, try `node .claude/harness/symbols.js <symbol-fragment>` from the task worktree. The lookup gives likely reuse candidates with file and line numbers for JavaScript, TypeScript and Python. It checks up to 200 source files and 2,000 directory entries, skips files over 64 KiB and checks a 500 ms budget between reads. It returns up to 12 results within 3 KB. Check `stopReason`, `oversized`, and the difference between `matches` and `hits.length` for omitted coverage. Inspect the source before reusing a match.
- Let `/tasks` label risk honestly: most tasks should be `normal`, not `high`.

## Customizing

Put project-specific changes in **`.claude/harness/local.md`** — not in the kit's own files, which updates replace. It has a section for all agents, one per agent, and one for commands, and anything you write there overrides the kit's defaults:

```markdown
## tester
- Use Vitest. Put tests next to the file as `*.test.ts`. Run with `npm test`.

## Commands
- /next: never commit — leave changes staged for me.
```

You can also ask the main session to remember a working preference for this project. If a preference clearly recurs in the current conversation, it may offer once to save a scoped rule in `local.md`, showing the exact wording and waiting for confirmation. An explicit request to save the exact rule already supplies that authorization. Future sessions reuse it through the existing local overrides. One-off decisions stay in task records, product rules stay in the PRD, and read-only commands don't save preferences. The saving instructions load on demand, with no history mining or extra agents; unrelated customizations and Codex model settings are preserved.

## Updating

Re-run `init` with `--force` in a project to replace the kit's files with the latest version:

```bash
npx prd-harness@latest init --force
```

This overwrites only the kit's own files in `.claude/agents`, `commands`, `harness` and `skills`. Your `local.md`, PRD, WBS, tasks and docs are never touched.

### Running several tasks in a row

After you've written the PRD, WBS and tasks yourself, `/auto` runs `/next` for you on the next ready tasks, two by default; `/auto --limit=5` for more. It follows every `/next` rule: it never approves a task that needs approval for you, never pushes, and stops at the first blocker, failed check or question only you can answer. It prints one summary at the end. Each task still uses several subagents, so a long run uses a lot of your limits. Claude Code and Codex only.

### Running a single role

When `/next-engineer` reaches a ready task that requires approval, it shows you the task and its scope. Approving lets engineering complete that task and stop at the handoff. Declining leaves it on the board. You can run its checks in a later session.

When a checker requests a fix that changes behavior or tests, the tester verifies the revised work before it reaches security or final review. A correction limited to explanatory text goes straight back to the checker who requested it.

Run `/next-engineer` to build ready tasks or fix findings. Each finished build goes to the first check its risk requires. Use `/next-testers` for normal- and high-risk tasks, `/next-security` for high-risk tasks that passed testing, and `/next-reviewer` for final review and merge. Low-risk builds go directly to review. Each command handles up to two tasks in sequence. For one task in Codex, for example, use `$next-testers --limit=1`.

Run `/status` to see the last recorded step, which role has the task, and the command to continue. A waiting task is available to its role's queue. Once a session holding a claim has ended, use the displayed command, for example `/next-testers --resume T-1.2-a` (Codex: `$next-testers --resume T-1.2-a`). This resumes only that task in its existing worktree. See [role handoffs and recovery](.claude/harness/role-runs.md).

### Newer security-audit skill

The package bundles a reviewed copy of Cloudflare's `security-audit` skill, used by `/security --deep`. To fetch the latest one from GitHub instead, add `--update-skills` (needs git and network access):

```bash
npx prd-harness@latest init --update-skills
```

To pin a specific version instead, pass a branch, tag or **full** commit hash: `--update-skills=<ref>`.

This is opt-in on purpose: the skill is instructions your agents will follow, so a newer version is code you haven't had reviewed. `init` prints the commit it fetched, and if the download fails it stops before changing anything.

## CLI reference

```
prd-harness init [dir] [--force] [--agent=<tools>] [--update-skills[=<ref>]]   Install the harness into a project
prd-harness status [dir] [--json]                    Show the board, ready tasks and traceability gaps

  dir         Project folder (default: current folder)
  --force     init: overwrite the kit's files with this version
  --agent=    init: also write files for cursor and/or codex (comma-separated)
  --update-skills  init: fetch the security-audit skill from GitHub instead of the bundled copy (=<ref> for a branch, tag or full commit hash)
  --json      status: machine-readable output
  --help      Show help
  --version   Show version
```

---

## Contributing / maintaining

Edit the files in this repo — they *are* the kit. `bin/cli.js` copies them into projects.

```bash
npm link                         # once: makes `prd-harness` available everywhere
prd-harness init ../some-test-project

npm pack --dry-run               # check what will be published
```

Repeatable scenarios cover [approved-requirement changes](scenarios/approved-requirement/README.md), [missing decisions during engineering or review](scenarios/decision-blocker/README.md), [interrupted question sessions](scenarios/interrupted-questions/README.md), [project briefings with mixed work](scenarios/project-briefing/README.md), [milestone walkthroughs with incomplete evidence](scenarios/milestone-walkthrough/README.md) and [confirmed preference saving/reuse](scenarios/confirmed-preference/README.md). Run `node --test scripts/scenarios/approved-requirement.test.js scripts/scenarios/decision-blocker.test.js scripts/scenarios/interrupted-questions.test.js scripts/scenarios/project-briefing.test.js scripts/scenarios/milestone-walkthrough.test.js scripts/scenarios/confirmed-preference.test.js` for the local checker regressions; they make no model/network calls. Each optional live conversation uses a separately prepared fixture in your chosen host and is assessed separately. These are maintainer tools in the repository, not installed project commands.

### Releasing
Releases are published to npm by GitHub Actions (`.github/workflows/publish.yml`) when a version tag is pushed:

```bash
npm version patch                # or minor / major — bumps package.json and creates the tag
git push --follow-tags
```

The workflow checks that the tag matches `package.json`, smoke-tests the CLI, then publishes with [npm trusted publishing](https://docs.npmjs.com/trusted-publishers) — no npm token is stored in GitHub, and every release gets a provenance badge.

## License

MIT
