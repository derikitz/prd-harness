const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const test = require('node:test');

const harness = path.resolve(__dirname, '../../.claude/harness');

test('an explained path can still have stale evidence, and unrelated changes fail the scope check', t => {
  const run = fs.mkdtempSync(path.join(os.tmpdir(), 'harness verification gates '));
  t.after(() => fs.rmSync(run, { recursive: true, force: true }));
  const project = path.join(run, 'project');
  fs.mkdirSync(project);
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name)));
  env.GIT_CONFIG_NOSYSTEM = '1';
  env.GIT_CONFIG_GLOBAL = path.join(run, 'no-gitconfig');
  const git = (...args) => execFileSync('git', args, { cwd: project, encoding: 'utf8', env }).trim();
  const write = (file, value) => fs.writeFileSync(path.join(project, file), value);
  const node = (script, ...args) => {
    const result = spawnSync(process.execPath, [path.join(harness, script), ...args], {
      cwd: project, encoding: 'utf8', env,
    });
    if (result.error) throw result.error;
    return { status: result.status, output: result.stdout.trim(), error: result.stderr.trim() };
  };

  git('init', '-q');
  write('cli.js', 'console.log("original");\n');
  git('add', '--', 'cli.js');
  git('-c', 'user.name=Harness Fixture', '-c', 'user.email=fixture@example.invalid',
    '-c', 'commit.gpgSign=false', '-c', `core.hooksPath=${path.join(run, 'no-hooks')}`,
    'commit', '-qm', 'Fixture baseline');
  const base = git('rev-parse', 'HEAD');
  const report = path.join(run, 'report.json');
  fs.writeFileSync(report, JSON.stringify([{ path: 'cli.js', reason: 'Update the CLI greeting' }]));
  const scope = () => node('scope-check.js', 'T-1.1-a', base, report);

  write('cli.js', 'console.log("checked");\n');
  const evidence = node('verification-state.js', 'capture', 'cli.js');
  assert.equal(evidence.status, 0, evidence.error);
  const verify = () => node('verification-state.js', 'check', evidence.output, 'cli.js');
  assert.equal(verify().status, 0);
  const initial = scope();
  assert.equal(initial.status, 0, initial.error);
  assert.equal(JSON.parse(initial.output).contentReviewRequired, true);

  write('cli.js', 'console.log("changed after verification");\n');
  assert.equal(scope().status, 0, 'the reported path still matches');
  assert.deepEqual(verify(), { status: 1, output: 'stale', error: '' });

  write('unrelated.txt', 'operator intervention');
  const drift = scope();
  assert.equal(drift.status, 1, drift.error);
  assert.deepEqual(JSON.parse(drift.output).unreported, ['unrelated.txt']);
  assert.equal(git('rev-parse', 'HEAD'), base);
  assert.equal(git('diff', '--cached', '--name-only'), '');
  assert.equal(fs.readFileSync(path.join(project, 'unrelated.txt'), 'utf8'), 'operator intervention');
});
