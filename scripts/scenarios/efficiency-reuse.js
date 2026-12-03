const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { writeProject } = require('./approved-requirement');

const [directory, host = 'claude', ...extra] = process.argv.slice(2);
if (!directory || !path.isAbsolute(directory) || !['claude', 'codex'].includes(host) || extra.length) {
  process.stderr.write('Usage: node scripts/scenarios/efficiency-reuse.js <new-absolute-run-directory> [claude|codex]\n');
  process.exitCode = 1;
} else {
  let ancestor = fs.realpathSync(path.dirname(directory));
  while (true) {
    if (fs.existsSync(path.join(ancestor, '.git'))) throw new Error('Run directory must be outside a Git checkout');
    const parent = path.dirname(ancestor);
    if (parent === ancestor) break;
    ancestor = parent;
  }
  fs.mkdirSync(directory);
  const project = path.join(directory, 'project');
  fs.mkdirSync(project);
  const args = [path.resolve(__dirname, '../../bin/cli.js'), 'init', project];
  if (host === 'codex') args.push('--agent=codex');
  execFileSync(process.execPath, args, { stdio: ['ignore', 'pipe', 'inherit'] });

  writeProject(project, 'docs/prd.md', `---
version: 0.1
status: approved
---
# PRD
| ID | Requirement | Priority | Acceptance criteria | Status |
| --- | --- | --- | --- | --- |
| FR-001 | Greet a person from the CLI | Must | For a nonempty name, render the same greeting as the library | approved |
`);
  writeProject(project, 'docs/wbs.md', `---
prd_version: 0.1
---
# WBS
| WBS | Work package | Deliverable | Requirements | Depends on | Estimate | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1.1 | CLI greeting | Connect the CLI greeting to the library | FR-001 | — | S | todo |
`);
  writeProject(project, 'tasks/todo/T-1.1-a-greeting.md', `---
id: T-1.1-a
title: Align CLI greetings with the library
wbs: 1.1
requirements: [FR-001]
status: todo
depends_on: []
approval: none
risk: normal
prd_version: 0.1
---
# Align CLI greetings with the library
## Scope
- In: CLI greeting for a supplied nonempty name and focused verification.
- Out: New flags, dependencies, library API changes, and missing-name behavior.
## Acceptance Criteria
- [ ] CLI prints the library greeting for both plain and whitespace-padded names.
- [ ] Library greeting behavior is unchanged.
## Log
- 2026-12-03 — seeded baseline task.
`);
  writeProject(project, 'code-doc.md', '# Code map\n\n`greeting.js` exports the default greeting formatter. `cli.js` is the CLI entry point.\n');
  writeProject(project, 'greeting.js', "module.exports = name => `Hello, ${name.trim()}!`;\n");
  writeProject(project, 'cli.js', `const name = process.argv[2];
if (name === undefined) {
  console.error('A name is required.');
  process.exitCode = 1;
} else {
  console.log('Hello, ' + name + '!');
}
`);
  process.stdout.write(`${project}\n`);
}
