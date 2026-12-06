const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const script = path.resolve(__dirname, '../.claude/harness/verification-state.js');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness verification '));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'src'));
  fs.writeFileSync(path.join(root, 'src', 'checked.js'), 'original');
  fs.writeFileSync(path.join(root, 'check inputs.txt'), 'example');
  return {
    root,
    run(...args) {
      const { error, status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: 'utf8' });
      if (error) throw error;
      return { status, output: stdout.trim(), error: stderr.trim() };
    },
  };
}

test('captures explicit inputs without Git and detects changed bytes or paths', t => {
  const { root, run } = fixture(t);
  const files = ['src/checked.js', 'check inputs.txt'];
  const capture = run('capture', ...files);
  assert.equal(capture.status, 0, capture.error);
  assert.match(capture.output, /^[0-9a-f]{64}$/);
  assert.deepEqual(run('check', capture.output, ...[...files].reverse()), {
    status: 0, output: 'match', error: '',
  });

  fs.writeFileSync(path.join(root, 'unrelated.txt'), 'unrelated');
  assert.equal(run('check', capture.output, ...files).status, 0);

  fs.writeFileSync(path.join(root, 'src', 'checked.js'), 'modified');
  assert.deepEqual(run('check', capture.output, ...files), { status: 1, output: 'stale', error: '' });
  fs.writeFileSync(path.join(root, 'src', 'checked.js'), 'original');
  fs.renameSync(path.join(root, 'src', 'checked.js'), path.join(root, 'src', 'moved.js'));
  assert.equal(run('check', capture.output, 'src/moved.js', 'check inputs.txt').status, 1);
  assert.equal(run('check', capture.output, ...files).status, 2);
});

test('rejects ambiguous, malformed or non-file inputs', t => {
  const { root, run } = fixture(t);
  for (const args of [
    ['capture'],
    ['capture', 'src/checked.js', 'src/checked.js'],
    ['capture', '../outside'],
    ['capture', 'src/../check inputs.txt'],
    ['capture', path.join(root, 'src', 'checked.js')],
    ['capture', 'src'],
    ['check', 'bad-digest', 'src/checked.js'],
  ]) {
    const result = run(...args);
    assert.equal(result.status, 2, args.join(' '));
    assert.equal(result.output, '');
    assert.match(result.error, /^Cannot verify:/);
  }

  fs.symlinkSync(path.join(root, 'src'), path.join(root, 'alias'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.equal(run('capture', 'alias/checked.js').status, 2);
});

test('detects executable mode changes on POSIX', { skip: process.platform === 'win32' }, t => {
  const { root, run } = fixture(t);
  const file = 'src/checked.js';
  fs.chmodSync(path.join(root, file), 0o644);
  const capture = run('capture', file);
  assert.equal(capture.status, 0, capture.error);
  fs.chmodSync(path.join(root, file), 0o755);
  assert.equal(run('check', capture.output, file).status, 1);
});
