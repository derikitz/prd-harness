const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile, execFileSync, spawnSync } = require('node:child_process');
const test = require('node:test');

const board = path.resolve('.claude/harness/board.js');
const limits = path.resolve('.claude/harness/run-limits.js');
const installer = path.resolve('bin/cli.js');
const first = 'T-1.1-a';
const second = 'T-1.1-b';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness run limits '));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const config = path.join(root, '.claude/harness/run-limits.json');
  fs.mkdirSync(path.dirname(config), { recursive: true });
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name)));
  env.GIT_CONFIG_NOSYSTEM = '1';
  env.GIT_CONFIG_GLOBAL = path.join(root, 'no-gitconfig');
  const options = { cwd: root, encoding: 'utf8', env };
  return {
    root,
    setLimits(body) {
      fs.writeFileSync(config, body);
    },
    readLimits() {
      return fs.readFileSync(config, 'utf8');
    },
    run(script, ...args) {
      const result = spawnSync(process.execPath, [script, ...args], options);
      if (result.error) throw result.error;
      return result;
    },
    claimAsync(...args) {
      return new Promise(resolve => {
        execFile(process.execPath, [board, ...args], options, (error, stdout, stderr) => {
          resolve({ status: error ? error.code : 0, stdout, stderr });
        });
      });
    },
    seedBoard() {
      const git = (...args) => execFileSync('git', args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
      git('init', '-q');
      for (const folder of ['todo', 'doing', 'review']) {
        fs.mkdirSync(path.join(root, 'tasks', folder), { recursive: true });
      }
      for (const id of [first, second]) {
        fs.writeFileSync(path.join(root, 'tasks', 'todo', `${id}.md`), [
          '---', `id: ${id}`, 'status: todo', 'risk: normal', '---',
          '## Notes', '**Changed files**: fixture.js', '**Verify with**: fixture check', '## Log', '',
        ].join('\n'));
      }
      git('add', '--', 'tasks');
      git('-c', 'user.name=Harness Fixture', '-c', 'user.email=fixture@example.invalid',
        '-c', 'commit.gpgSign=false', 'commit', '-qm', 'Fixture baseline');
    },
  };
}

test('computes the lower batch limit and rejects malformed settings without changing them', t => {
  const { run, setLimits, readLimits } = fixture(t);
  let result = run(limits);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { batchLimit: 2 });
  assert.deepEqual(JSON.parse(run(limits, '--limit=5').stdout), { batchLimit: 5 });
  setLimits('{"maxTasksPerBatch":3,"maxContextFiles":4,"maxActiveTasks":2}');
  assert.equal(JSON.parse(run(limits, '--limit=8').stdout).batchLimit, 3);
  assert.equal(JSON.parse(run(limits, '--limit=1').stdout).batchLimit, 1);
  assert.equal(run(limits, '--limit=2', '--resume').status, 1);
  for (const body of ['not json', 'null', '{"maxActiveTasks":0}', '{"maxContextFiles":2.5}', '{"typo":1}']) {
    setLimits(body);
    assert.equal(run(limits).status, 1, body);
    assert.equal(readLimits(), body);
  }
});

test('blocks new claims at capacity while allowing the current task to resume and hand off', t => {
  const { root, run, setLimits, seedBoard } = fixture(t);
  seedBoard();
  setLimits('{"maxActiveTasks":1}');
  const initial = run(board, 'role-claim', 'engineer', first);
  assert.equal(initial.status, 0, initial.stderr);
  for (const args of [['claim', second], ['role-claim', 'engineer', second]]) {
    const attempt = run(board, ...args);
    assert.equal(attempt.status, 1, attempt.stderr);
    assert.match(attempt.stderr, /Active task limit reached \(1\/1\)/);
    assert.ok(fs.existsSync(path.join(root, 'tasks', 'todo', `${second}.md`)));
  }
  const resumed = run(board, 'role-claim', 'engineer', first, '--resume');
  assert.equal(resumed.status, 0, resumed.stderr);
  const token = resumed.stdout.match(/role claim (\S+)/)[1];
  const handoff = run(board, 'role-finish', first, token, 'built');
  assert.equal(handoff.status, 0, handoff.stderr);
  const nextRole = run(board, 'role-claim', 'tester', first);
  assert.equal(nextRole.status, 0, nextRole.stderr);
  setLimits('{"maxActiveTasks":2}');
  const nextTask = run(board, 'claim', second);
  assert.equal(nextTask.status, 0, nextTask.stderr);
});

test('competing entry points share one claim slot', async t => {
  const { claimAsync, run, setLimits, seedBoard } = fixture(t);
  seedBoard();
  setLimits('{"maxActiveTasks":1}');
  const attempts = await Promise.all([
    claimAsync('claim', first),
    claimAsync('role-claim', 'engineer', second),
  ]);
  assert.deepEqual(attempts.map(attempt => attempt.status).sort(), [0, 1]);
  assert.match(attempts.find(attempt => attempt.status === 1).stderr, /Active task limit reached/);
  assert.equal(JSON.parse(run(board, '--json').stdout).counts.doing, 1);
});

test('force installation preserves the user limits file and installs the reader', t => {
  const { root, run, setLimits, readLimits } = fixture(t);
  const text = '{\r\n  "maxActiveTasks": 3\r\n}\r\n';
  setLimits(text);
  const result = run(installer, 'init', root, '--force', '--agent=codex');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readLimits(), text);
  const installed = run(path.join(root, '.claude/harness/run-limits.js'));
  assert.equal(installed.status, 0, installed.stderr);
  assert.deepEqual(JSON.parse(installed.stdout), { maxActiveTasks: 3, batchLimit: 2 });
});
