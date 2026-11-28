const test = require('node:test');
const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness reviewer permissions '));
const cli = path.resolve('bin/cli.js');

test('retained Claude reviewer allowlist excludes edit tools but includes the shell write route', () => {
  const source = fs.readFileSync('.claude/agents/reviewer.md', 'utf8').replace(/\r\n/g, '\n');
  const frontmatter = source.match(/^---\n([\s\S]*?)\n---\n/)[1];
  const tools = frontmatter.match(/^tools: (.+)$/m)[1].split(',').map(tool => tool.trim());
  assert.deepEqual(tools, ['Read','Grep','Glob','Bash']);
  assert.ok(!frontmatter.includes('permissionMode:') && !frontmatter.includes('hooks:'));
  assert.ok(source.includes('read-only behavior is an instruction'));
  assert.ok(source.includes('withhold PASS'));
  assert.ok(source.includes('Do not elevate permissions'));
  assert.ok(source.includes('main-session/tester results'));
});

test('a shell-launchable subprocess can write without an Edit/Write tool, only inside a disposable fixture', () => {
  const dir = path.join(root, 'subprocess-demonstration');
  fs.mkdirSync(dir);
  const marker = path.join(dir, 'marker.txt');
  execFileSync(process.execPath, ['-e', "require('fs').writeFileSync(process.argv[1], 'fixture-only write')", marker], {cwd:dir, stdio:['ignore','pipe','pipe']});
  assert.equal(fs.readFileSync(marker, 'utf8'), 'fixture-only write');
  assert.deepEqual(fs.readdirSync(dir), ['marker.txt']);
  // This proves subprocess capability, not Claude tool enforcement or agent instruction adherence.
});

for (const host of ['claude','codex','cursor']) {
  test(`install ${host} reviewer audit without changing user permission settings`, () => {
    const dir = path.join(root, host);
    fs.mkdirSync(path.join(dir, '.claude'), {recursive:true});
    fs.mkdirSync(path.join(dir, '.codex'));
    const configs = {
      '.claude/settings.json': '{"permissions":{"deny":["Bash(git push *)"]}}\n',
      '.claude/settings.local.json': '{"permissions":{"defaultMode":"default"}}\n',
      '.codex/config.toml': '# user configuration\nsandbox_mode = "workspace-write"\n',
    };
    for (const [file, content] of Object.entries(configs)) fs.writeFileSync(path.join(dir, file), content);
    const args = [cli, 'init', dir, '--force'];
    if (host !== 'claude') args.push(`--agent=${host}`);
    execFileSync(process.execPath, args, {stdio:['ignore','pipe','pipe']});
    for (const [file, content] of Object.entries(configs)) assert.equal(fs.readFileSync(path.join(dir, file), 'utf8'), content);
    const agentFile = host === 'claude' ? '.claude/agents/reviewer.md' : host === 'codex' ? '.codex/agents/reviewer.toml' : '.cursor/agents/reviewer.md';
    const agent = fs.readFileSync(path.join(dir, agentFile), 'utf8');
    assert.ok(agent.includes('reviewer-permissions.md'));
    assert.ok(agent.includes('Tests/builds can write'));
    assert.ok(agent.includes('run permitted inspection commands'));
    assert.ok(agent.includes('use FAIL for missing required verification'));
    if (host === 'claude') {
      assert.ok(agent.includes('tools: Read, Grep, Glob, Bash'));
    } else {
      assert.ok(!/^tools:/m.test(agent));
      assert.ok(!/^sandbox_mode\s*=/m.test(agent));
      assert.ok(!/^permissionMode:/m.test(agent));
    }
    const audit = fs.readFileSync(path.join(dir, '.claude/harness/reviewer-permissions.md'), 'utf8');
    assert.ok(audit.includes('Live host results remain **not assessed**'));
    assert.ok(audit.includes('does not install settings, hooks or a sandbox'));
    const workflow = fs.readFileSync(path.join(dir, '.claude/harness/WORKFLOW.md'), 'utf8');
    assert.ok(workflow.includes('Reviewer read-only behavior is an instruction'));
  });
}
