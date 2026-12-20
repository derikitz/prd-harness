// Read-only path/report comparison. Scope reasoning and content review remain with the coordinator/reviewer.
// Usage (from the task worktree or a project folder in it): node <harness>/scope-check.js <task id> <base SHA> <external report.json>
// Compares the whole repository; report paths are relative to the repository root, not the project folder.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

function git(dir, args) {
  return execFileSync('git', ['--no-pager', ...args], {
    cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
  });
}

function checkScope(dir, task, base, report) {
  if (!/^(?:T-\d+(?:\.\d+)*-[a-z]+|B-\d+)$/.test(task || '')) throw new Error('Invalid task ID');
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(base || '')) throw new Error('Scope base must be a full commit SHA');
  if (!Array.isArray(report)) throw new Error('Change report must be an array of {path, reason} entries');
  const reported = new Set();
  for (const entry of report) {
    if (!entry || typeof entry.path !== 'string' || !entry.path || entry.path.includes('\\') || entry.path.includes(':') || entry.path.includes('\0') || entry.path.split('/').some(part => !part || part === '.' || part === '..')) {
      throw new Error('Each reported path must be a repository-relative path with forward slashes');
    }
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`Missing task-related reason for ${entry.path}`);
    if (reported.has(entry.path)) throw new Error(`Duplicate reported path: ${entry.path}`);
    reported.add(entry.path);
  }
  // Compare from the repository root so a project in a subfolder (monorepo) cannot hide changes outside it.
  dir = git(dir, ['rev-parse', '--show-toplevel']).trim();
  const head = git(dir, ['rev-parse', '--verify', 'HEAD']).trim();
  git(dir, ['cat-file', '-e', `${base}^{commit}`]);
  try {
    git(dir, ['merge-base', '--is-ancestor', base, head]);
  } catch (err) {
    if (err.status === 1) throw new Error('Scope base is not an ancestor of the task HEAD; resolve the baseline before checking');
    throw err;
  }
  if (git(dir, ['ls-files', '--unmerged', '-z'])) throw new Error('Resolve unmerged index entries before checking scope');
  const commands = [
    ['diff', '--no-ext-diff', '--no-renames', '--name-only', '-z', base, '--'],
    ['diff', '--no-ext-diff', '--no-renames', '--cached', '--name-only', '-z', base, '--'],
    ['ls-files', '--others', '--exclude-standard', '-z'],
  ];
  const changed = [...new Set(commands.flatMap(args => git(dir, args).split('\0').filter(Boolean)))].sort();
  if (git(dir, ['rev-parse', '--verify', 'HEAD']).trim() !== head) throw new Error('HEAD changed during scope check; refresh the report and retry');
  const actual = new Set(changed);
  const unreported = changed.filter(file => !reported.has(file));
  const unchanged = [...reported].filter(file => !actual.has(file)).sort();
  return { task, base, head, changed, unreported, unchanged, pathsMatch: !unreported.length && !unchanged.length, contentReviewRequired: true };
}

function main(args, dir = process.cwd()) {
  if (args.length !== 3) throw new Error('Usage: scope-check.js <task id> <base SHA> <external report.json>');
  const reportFile = fs.realpathSync(path.resolve(dir, args[2]));
  const root = fs.realpathSync(git(dir, ['rev-parse', '--show-toplevel']).trim());
  const relative = path.relative(root, reportFile);
  if (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)) {
    throw new Error('Store the change report outside the task worktree');
  }
  const result = checkScope(dir, args[0], args[1], JSON.parse(fs.readFileSync(reportFile, 'utf8')));
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  return result.pathsMatch ? 0 : 1;
}

module.exports = { checkScope, main };
if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`scope-check: ${err.message}\n`);
    process.exitCode = 1;
  }
}
