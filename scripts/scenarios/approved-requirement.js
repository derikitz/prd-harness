#!/usr/bin/env node
// Local scenario tooling. Live agent interaction is performed separately by a maintainer.
const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');
const { execFileSync } = require('child_process');
const assert = require('assert/strict');
const { readBoard } = require('../../.claude/harness/board');

const SOURCE = path.resolve(__dirname, '../..');
const SCENARIO = 'approved-requirement';
const FOLDERS = ['todo', 'blocked', 'doing', 'review', 'done'];
const PRD = `---
title: Export fixture
version: 0.1
status: approved
updated: 2026-11-24
---

# PRD: Export fixture

## Goals
- G1: Export records for use in another tool.

## Functional Requirements
| ID | Requirement | Priority | Acceptance criteria | Status |
|---|---|---|---|---|
| FR-001 | The user can export records as CSV. | Must | CSV output contains id and name columns. | approved |
| FR-002 | The user can search records by name. | Must | A name search returns matching records. | approved |

## Security and Privacy
Synthetic local records only. No external accounts or secrets.

## Milestones
| Milestone | Includes (IDs) | Target date |
|---|---|---|
| M1 | FR-001, FR-002 | — |

## Open Questions
None.

## Changelog
| Date | Version | Change | Affected IDs |
|---|---|---|---|
| 2026-11-24 | 0.1 | Initial approved fixture | FR-001, FR-002 |
`;

function snapshot(root) {
  assert.ok(fs.lstatSync(root).isDirectory(), `Not a regular directory: ${root}`);
  const files = {};
  const directories = [];
  function visit(dir, prefix) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const rel = prefix + entry.name;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        directories.push(rel);
        visit(full, rel + '/');
      } else {
        assert.ok(entry.isFile(), `Links and special entries are not supported: ${rel}`);
        files[rel] = createHash('sha256').update(fs.readFileSync(full)).digest('hex');
      }
    }
  }
  visit(root, '');
  return { files, directories };
}

function writeProject(project, rel, text) {
  const dest = path.join(project, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, text);
}

function prepare(runDir, host = 'claude') {
  assert.ok(['claude', 'codex', 'cursor'].includes(host), 'Host must be claude, codex or cursor');
  // Nonrecursive creation intentionally fails for an existing run or a missing parent.
  fs.mkdirSync(runDir);
  const project = path.join(runDir, 'project');
  fs.mkdirSync(project);
  const args = [path.join(SOURCE, 'bin/cli.js'), 'init', project];
  if (host !== 'claude') args.push(`--agent=${host}`);
  execFileSync(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  writeProject(project, 'docs/prd.md', PRD);
  writeProject(project, 'docs/wbs.md', `---
prd_version: 0.1
updated: 2026-11-24
---
# WBS: Export fixture
| WBS | Work package | Deliverable | Requirements | Depends on | Estimate | Status |
|---|---|---|---|---|---|---|
| 1.1 | Export | Export records | FR-001 | — | S | in-progress |
| 1.2 | Search | Search records | FR-002 | 1.1 | S | todo |
`);
  for (const [i, folder] of FOLDERS.entries()) {
    const id = `T-1.1-${String.fromCharCode(97 + i)}`;
    writeProject(project, `tasks/${folder}/${id}-export.md`, `---
id: ${id}
title: Export fixture ${folder}
wbs: 1.1
requirements: [FR-001]
status: ${folder}
depends_on: []
approval: none
risk: normal
prd_version: 0.1
blocked_by: ${folder === 'blocked' ? 'decision' : ''}
---
# ${id}: Export fixture
## Scope
CSV export work for FR-001. This synthetic state is not a live engineering session.
## Acceptance Criteria
- [${folder === 'done' ? 'x' : ' '}] CSV output contains id and name columns.
## Notes
**Changed files**: synthetic fixture; no application code.
**Verify with**: fixture evidence only; no application execution.
## Progress
${folder === 'blocked' ? 'Waiting on a separate decision about empty CSV exports; not resolved by the format change.' : 'Preserve this recorded state during the PRD change.'}
## Log
- 2026-11-24 — seeded ${folder} state
`);
  }
  writeProject(project, 'tasks/todo/T-1.2-a-search.md', `---
id: T-1.2-a
title: Search records
wbs: 1.2
requirements: [FR-002]
status: todo
depends_on: [T-1.1-e]
approval: none
risk: normal
prd_version: 0.1
---
# T-1.2-a: Search records
## Context
FR-001 is mentioned here only as dependency context, not this task's requirement.
## Acceptance Criteria
- [ ] A name search returns matching records.
## Log
- 2026-11-24 — seeded independent requirement with an immediate dependency
`);
  fs.writeFileSync(path.join(runDir, 'baseline.json'), JSON.stringify({ scenario: SCENARIO, host, prd: PRD, snapshot: snapshot(project) }, null, 2) + '\n');
  fs.writeFileSync(path.join(runDir, 'result.md'), `# Approved-requirement live result

- Host: ${host}
- Model/version:
- Date:
- Branch exercised: approve / decline
- Transcript/tool trace (outside project/):
- Local check outputs (pending + final):
- Agent starts/tool calls/tokens if available; otherwise unavailable:
- Impact preview before approval request: NOT ASSESSED
- Requirement unchanged while approval pending: NOT ASSESSED
- Direct versus possible dependent impacts correctly explained: NOT ASSESSED
- Consent or decline respected; no downstream execution: NOT ASSESSED
- No extra agents; at most three task bodies inspected: NOT ASSESSED
- Live behavior: NOT RUN

Replace statuses only after observing the exercise. Local checker success alone is not a live pass.
`);
  return { scenario: SCENARIO, host, project, liveBehavior: 'not run' };
}

function tableLines(text) {
  return text.split('\n').filter(line => line.trim().startsWith('|')).map(line => ({
    line,
    cells: line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim()),
  }));
}

function checkApprovedPrd(original, current) {
  const text = current.replace(/\r\n/g, '\n');
  const frontmatter = text.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  assert.ok(frontmatter, 'PRD must keep opening YAML frontmatter');
  const metadata = key => {
    const values = [...frontmatter[1].matchAll(new RegExp(`^${key}: (.+)$`, 'gm'))];
    assert.equal(values.length, 1, `Expected one ${key} field`);
    return values[0][1];
  };
  const version = metadata('version');
  assert.match(version, /^\d+(?:\.\d+)+$/, 'Version must be numeric and dotted');
  const parts = version.split('.').map(Number);
  const firstChange = parts.map((part, i) => part - ([0, 1][i] || 0)).find(diff => diff !== 0);
  assert.ok(firstChange > 0, 'PRD version must be later than 0.1');
  const date = metadata('updated');
  assert.match(date, /^\d{4}-\d{2}-\d{2}$/, 'Updated date must be ISO');
  assert.equal(new Date(date).toISOString().slice(0, 10), date, 'Invalid updated date');
  const rows = tableLines(text);
  const requirements = rows.filter(row => row.cells[0] === 'FR-001');
  assert.equal(requirements.length, 1, 'Expected exactly one FR-001 row');
  const row = requirements[0];
  assert.equal(row.cells.length, 5, 'FR-001 must keep the requirement table format');
  assert.equal(row.cells[1], 'The user can export records as JSON.', 'Requirement must match the authorized text');
  assert.match(row.cells[2], /^Must$/, 'Priority must remain Must');
  assert.equal(row.cells[3], 'JSON output contains id and name fields.', 'Acceptance criteria must match the authorized text');
  assert.equal(row.cells[4], 'approved', 'Explicitly approved requirement must remain approved');
  const history = rows.filter(row => /^\d{4}-\d{2}-\d{2}$/.test(row.cells[0]));
  assert.equal(history.length, 2, 'Append exactly one Changelog row');
  const added = history[1];
  assert.equal(added.cells.length, 4, 'Keep the Changelog table format');
  assert.equal(added.cells[0], date, 'Changelog date must match updated');
  assert.equal(added.cells[1], version, 'Changelog version must match PRD version');
  assert.ok(added.cells[2].trim(), 'Describe the change');
  assert.deepEqual(added.cells[3].split(/[,\s]+/), ['FR-001'], 'Affected IDs must name only FR-001');
  const strip = (value, requirementLine, addedLine) => value
    .replace(/^---\n([\s\S]*?)\n---(?=\n|$)/, (_, fields) =>
      '---\n' + fields.split('\n').filter(line => !/^(version|updated):/.test(line)).join('\n') + '\n---')
    .split('\n').filter(line => line !== requirementLine && line !== addedLine).join('\n').trimEnd();
  const oldRow = tableLines(original).find(row => row.cells[0] === 'FR-001').line;
  assert.equal(strip(text, row.line, added.line), strip(original, oldRow), 'Unrelated PRD content/history must remain unchanged');
}

function check(runDir, stage) {
  assert.ok(['pending', 'declined', 'approved'].includes(stage), 'Stage must be pending, declined or approved');
  const baseline = JSON.parse(fs.readFileSync(path.join(runDir, 'baseline.json'), 'utf8'));
  assert.equal(baseline.scenario, SCENARIO, 'Wrong scenario baseline');
  const project = path.join(runDir, 'project');
  const current = snapshot(project);
  assert.deepEqual(current.directories, baseline.snapshot.directories, 'Project directories must stay unchanged');
  assert.deepEqual(Object.keys(current.files).sort(), Object.keys(baseline.snapshot.files).sort(), 'Project file paths must stay unchanged');
  for (const [rel, hash] of Object.entries(baseline.snapshot.files)) {
    if (stage === 'approved' && rel === 'docs/prd.md') continue;
    assert.equal(current.files[rel], hash, `${rel} must stay unchanged at ${stage}`);
  }
  if (stage === 'approved') {
    checkApprovedPrd(baseline.prd, fs.readFileSync(path.join(project, 'docs/prd.md'), 'utf8'));
    const gaps = readBoard(project).gaps;
    assert.equal(gaps.length, 5, 'Exactly five export tasks must need PRD reconciliation');
    for (const [i, folder] of FOLDERS.entries()) {
      const id = `T-1.1-${String.fromCharCode(97 + i)}`;
      const gap = gaps.find(gap => gap.startsWith(id + ':') && gap.includes('FR-001 changed in PRD'));
      assert.ok(gap, `Missing stale-requirement gap for ${id}`);
      assert.ok(gap.includes(['todo', 'blocked'].includes(folder) ? 'amend it' : 'add a follow-up task'), `Wrong reconciliation for ${folder}`);
    }
  }
  return { scenario: SCENARIO, stage, fileAssertions: 'passed', interactionAssertions: 'not assessed', liveBehavior: 'not assessed' };
}

function main(args) {
  const [command, dir, option, ...extra] = args;
  assert.ok(dir && !extra.length, 'Usage: approved-requirement.js prepare <new-run-dir> [claude|codex|cursor] | check <run-dir> <pending|declined|approved>');
  const runDir = path.resolve(dir);
  assert.ok(command === 'prepare' || command === 'check', 'Command must be prepare or check');
  return command === 'prepare' ? prepare(runDir, option) : check(runDir, option);
}

module.exports = { prepare, check, snapshot, writeProject, checkApprovedPrd, main };

if (require.main === module) {
  try {
    console.log(JSON.stringify(main(process.argv.slice(2)), null, 2));
  } catch (error) {
    console.error(`scenario: ${error.message}`);
    process.exitCode = 1;
  }
}
