const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const source = path.resolve(__dirname, '../..');
const run = fs.mkdtempSync(path.join(os.tmpdir(), 'harness verification mutation '));
const testPath = 'scripts/verification-state.test.js';
const scriptPath = '.claude/harness/verification-state.js';
const caseName = 'captures explicit inputs without Git and detects changed bytes or paths';

function runTargetedTest() {
  const result = spawnSync(process.execPath, [
    '--test', '--test-reporter=tap', '--test-name-pattern', caseName, testPath,
  ], { cwd: run, encoding: 'utf8' });
  if (result.error) throw result.error;
  return result;
}

try {
  for (const file of [testPath, scriptPath]) {
    const destination = path.join(run, file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(path.join(source, file), destination);
  }
  const baseline = runTargetedTest();
  assert.equal(baseline.status, 0, baseline.stdout + baseline.stderr);
  assert.match(baseline.stdout, /# pass 1\b/);

  // Preserve path and mode, but deliberately ignore the bytes of every input.
  const target = path.join(run, scriptPath);
  const original = fs.readFileSync(target, 'utf8');
  const input = 'fs.readFileSync(absolute)';
  assert.equal(original.split(input).length, 2, 'update the mutation when the fingerprint implementation changes');
  fs.writeFileSync(target, original.replace(input, 'Buffer.alloc(0)'));

  const mutated = runTargetedTest();
  assert.equal(mutated.status, 1, mutated.stdout + mutated.stderr);
  assert.match(mutated.stdout, new RegExp(`not ok \\d+ - ${caseName}`));
  assert.match(mutated.stdout, /actual:[\s\S]*output: 'match'/);
  console.log('Baseline passed. The fault was detected because edited bytes incorrectly produced a match.');
} finally {
  fs.rmSync(run, { recursive: true, force: true });
}
