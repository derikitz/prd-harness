const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const cli = path.resolve('.claude/harness/task-report.js');
const id = 'T-1.1-a';

function fixture(t, lines, folder = 'review') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness task report '));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dir = path.join(root, 'tasks', folder);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'task.md');
  const text = [
    '---', `id: ${id}`, 'title: Fixture task', `status: ${folder}`, 'next_role: reviewer',
    'role_claim: private-claim', 'blocked_by:', '---', '', '## Notes',
    '- 2026-12-06 — effort: invalid in Notes', '', '## Log',
    ...lines.map(line => `- 2026-12-06 — ${line}`), '',
  ].join('\r\n');
  fs.writeFileSync(file, text);
  return {
    dir, file, text,
    run(...args) {
      const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: 'utf8' });
      if (result.error) throw result.error;
      return result;
    },
  };
}

test('reports recorded transitions and partial effort without writing task files', t => {
  const { dir, file, text, run } = fixture(t, [
    'claimed by /next-engineer (worktree .claude/worktrees/session-1)',
    'engineer: built; handed to tester',
    'tester claimed this step',
    'tester resumed this step',
    'tester: fail; handed to engineer',
    'verification: match',
    'verification: stale',
    'commit: pending',
    'effort: {"id":"initial","elapsedSeconds":42,"roleRuns":2,"handoffs":1,"fixRounds":0,"usage":{"source":"Host display","inputTokens":10,"cachedInputTokens":0}}',
    'effort: {"id":"retry","roleRuns":1,"fixRounds":1,"retries":1,"restarts":1,"repeatedChecks":2}',
  ]);
  const { status, stdout, stderr } = run(id);
  assert.equal(status, 0, stderr);
  for (const expected of [
    'Fixture task [review]', 'reviewer (claimed)', 'stale (2026-12-06, recorded)', 'pending (2026-12-06, recorded)',
    '2 role claims, 1 claim resumptions, 2 handoffs, 1 fix requests recorded',
    'Elapsed seconds: 42 (1/2 segments)', 'Role runs: 3 (2/2 segments)', 'Handoffs: 1 (1/2 segments)',
    'Fix rounds: 1 (2/2 segments)', 'Retries: 1 (1/2 segments)', 'Agent restarts: 1 (1/2 segments)',
    'Repeated checks: 2 (1/2 segments)', 'reported tokens, 1/2 segments',
    'Host display): input 10, output unavailable, cached input 0',
  ]) assert.ok(stdout.includes(expected), expected);
  assert.ok(!stdout.includes('private-claim'));
  assert.equal(fs.readFileSync(file, 'utf8'), text);
  assert.deepEqual(fs.readdirSync(dir), ['task.md']);
});

test('keeps missing legacy metrics and verification unavailable', t => {
  const { run } = fixture(t, ['claimed by /next', 'completed: reviewer PASS']);
  const result = run(id);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Last verification: unavailable/);
  assert.match(result.stdout, /Last commit state: unavailable/);
  assert.match(result.stdout, /Role runs: unavailable/);
  assert.match(result.stdout, /Host usage \(reported tokens, 0\/0 segments\):\r?\n +unavailable/);
});

test('fails visibly on missing tasks, extra arguments and invalid or duplicate observations', t => {
  const { file, text, run } = fixture(t, ['effort: {"id":"a"}', 'effort: {"id":"a"}']);
  const duplicate = run(id);
  assert.equal(duplicate.status, 1);
  assert.match(duplicate.stderr, /Duplicate effort segment a/);
  for (const args of [[id, '--extra'], ['T-9.9-z']]) assert.equal(run(...args).status, 1);
  fs.writeFileSync(file, text.replace('{"id":"a"}', '{"id":"a","roleRuns":-1}'));
  const invalid = run(id);
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /Invalid roleRuns in effort segment a/);
});
