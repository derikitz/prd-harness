const test = require('node:test');
const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { adapterFiles } = require('../bin/adapters');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness codex agents '));
const cli = path.resolve('bin/cli.js');
const roles = ['engineer','reviewer','security','tester'];
let counter = 0;

function project() {
  const dir = path.join(root, `case-${++counter}`);
  fs.mkdirSync(dir);
  return dir;
}

function write(dir, file, content) {
  fs.mkdirSync(path.dirname(path.join(dir, file)), {recursive:true});
  fs.writeFileSync(path.join(dir, file), content);
}

function install(dir, hosts = 'codex', force = true) {
  return execFileSync(process.execPath, [cli,'init',dir,`--agent=${hosts}`,...(force ? ['--force'] : [])], {encoding:'utf8', stdio:['ignore','pipe','pipe']});
}

function agentFiles(models = {}) {
  return adapterFiles(['codex'], models).filter(file => file.rel.startsWith('.codex/agents/'));
}

test('all Codex roles emit only documented required fields and no unsolicited model/permission overrides', () => {
  const files = agentFiles();
  assert.deepEqual(files.map(file => path.posix.basename(file.rel, '.toml')).sort(), roles);
  for (const file of files) {
    const name = path.posix.basename(file.rel, '.toml');
    const header = file.content.split("developer_instructions = '''\n")[0];
    assert.ok(header.includes(`name = "${name}"`));
    assert.deepEqual([...header.matchAll(/^(\w+)\s*=/gm)].map(match => match[1]), ['name','description']);
    assert.ok(!/^\[/m.test(header), 'no feature/skill override tables');
    assert.ok(file.content.endsWith("\n'''\n"));
    assert.equal(file.generated, true);
  }
});

test('optional exact models serialize independently and do not alter Cursor role bodies or defaults', () => {
  const models = {engineer:'fixture-model', reviewer:'fixture-quote"-backslash\\-unicode-δ'};
  const codex = agentFiles(models);
  for (const file of codex) {
    const name = path.posix.basename(file.rel, '.toml');
    const header = file.content.split("developer_instructions = '''\n")[0];
    if (models[name]) assert.ok(header.includes(`model = ${JSON.stringify(models[name])}\n`));
    else assert.ok(!/^model\s*=/m.test(header));
    assert.ok(!/^model_reasoning_effort\s*=/m.test(header));
  }
  const plainCursor = adapterFiles(['cursor']).filter(file => file.rel.startsWith('.cursor/agents/'));
  const combinedCursor = adapterFiles(['cursor','codex'], models).filter(file => file.rel.startsWith('.cursor/agents/'));
  assert.deepEqual(combinedCursor, plainCursor);
});

test('domain loading references copied skills only for the source roles that declare them', () => {
  const all = adapterFiles(['codex']);
  const copied = new Set(all.map(file => file.rel));
  for (const file of all.filter(file => file.rel.startsWith('.codex/agents/'))) {
    const name = path.posix.basename(file.rel, '.toml');
    const expected = ['reviewer','security'].includes(name);
    const references = [...file.content.matchAll(/\.agents\/skills\/([a-z-]+)\/SKILL\.md/g)].map(match => match[0]);
    assert.deepEqual(references, expected ? ['.agents/skills/owasp-checklist/SKILL.md'] : []);
    for (const reference of references) assert.ok(copied.has(reference));
    assert.ok(!/^skills\s*=|^tools\s*=/m.test(file.content));
  }
  assert.ok(all.some(file => file.rel === '.agents/skills/next/agents/openai.yaml' && file.content.includes('allow_implicit_invocation: false')));
});

test('standard-library TOML parser accepts every generated role and escaped model value', t => {
  const probe = spawnSync('python', ['-c','import tomllib'], {encoding:'utf8'});
  if (probe.error?.code === 'ENOENT' || (probe.status !== 0 && /No module named.*tomllib|Python was not found/.test(probe.stderr || ''))) {
    t.skip('Optional Python standard-library tomllib unavailable; Node generation/install checks still run');
    return;
  }
  assert.equal(probe.status, 0, probe.stderr || probe.error?.message);
  const models = {reviewer:'fixture-quote"-backslash\\-unicode-δ'};
  const files = agentFiles(models);
  const input = JSON.stringify(files.map(file => file.content));
  const parsed = JSON.parse(execFileSync('python', ['-c','import sys,json,tomllib; print(json.dumps([tomllib.loads(text) for text in json.loads(sys.stdin.buffer.read().decode("utf-8"))], ensure_ascii=True))'], {input, encoding:'utf8', stdio:['pipe','pipe','pipe']}));
  for (let index = 0; index < files.length; index++) {
    const name = path.posix.basename(files[index].rel, '.toml');
    assert.equal(parsed[index].name, name);
    assert.equal(parsed[index].model, models[name]);
    assert.equal(typeof parsed[index].description, 'string');
    assert.equal(typeof parsed[index].developer_instructions, 'string');
    assert.deepEqual(Object.keys(parsed[index]).sort(), ['name','description','developer_instructions',...(models[name] ? ['model'] : [])].sort());
  }
});

test('unattended install preserves parent settings, saved models and available domain assets', () => {
  const dir = project();
  const local = '# Local\n## Commands\n- Never commit automatically.\n## Codex models\n- engineer: fixture-engineer\n- reviewer: fixture-reviewer\n';
  const config = '# parent controls\nsandbox_mode = "read-only"\napproval_policy = "on-request"\n[agents]\nmax_concurrent_threads_per_session = 1\n';
  write(dir, '.claude/harness/local.md', local);
  write(dir, '.codex/config.toml', config);
  install(dir);
  assert.equal(fs.readFileSync(path.join(dir, '.claude/harness/local.md'), 'utf8'), local);
  assert.equal(fs.readFileSync(path.join(dir, '.codex/config.toml'), 'utf8'), config);
  for (const role of roles) {
    const agent = fs.readFileSync(path.join(dir, `.codex/agents/${role}.toml`), 'utf8');
    const header = agent.split("developer_instructions = '''\n")[0];
    const model = {engineer:'fixture-engineer',reviewer:'fixture-reviewer'}[role];
    assert.equal(/^model\s*=/m.test(header), !!model);
    if (model) assert.ok(header.includes(`model = "${model}"`));
    assert.ok(!/^sandbox_mode\s*=|^approval_policy\s*=|^\[features\]/m.test(header));
  }
  assert.ok(fs.existsSync(path.join(dir, '.agents/skills/owasp-checklist/SKILL.md')));
  assert.ok(fs.existsSync(path.join(dir, '.claude/harness/codex-agents.md')));
});

test('force updates marked agents but preserves custom and unmarked legacy agents with harness links on both hosts', () => {
  const dir = project();
  const customCodex = '# My agent, see .claude/harness/local.md\nname = "reviewer"\ndescription = "My reviewer"\ndeveloper_instructions = "Keep my policy"\n[features]\napps = false\n';
  const customCursor = '---\nname: reviewer\ndescription: My reviewer\n---\nSee .claude/harness/local.md; preserve my body.\n';
  const legacy = '# legacy agent references .claude/harness/WORKFLOW.md\n';
  write(dir, '.codex/agents/reviewer.toml', customCodex);
  write(dir, '.cursor/agents/reviewer.md', customCursor);
  write(dir, '.codex/agents/engineer.toml', legacy);
  write(dir, '.codex/agents/tester.toml', '# generated by prd-harness\nold output\n');
  const output = install(dir, 'codex,cursor');
  assert.equal(fs.readFileSync(path.join(dir, '.codex/agents/reviewer.toml'), 'utf8'), customCodex);
  assert.equal(fs.readFileSync(path.join(dir, '.cursor/agents/reviewer.md'), 'utf8'), customCursor);
  assert.equal(fs.readFileSync(path.join(dir, '.codex/agents/engineer.toml'), 'utf8'), legacy);
  assert.ok(fs.readFileSync(path.join(dir, '.codex/agents/tester.toml'), 'utf8').includes("developer_instructions = '''"));
  assert.ok(output.includes('review it before replacing'));
});

test('ordinary init does not overwrite an existing marked agent or its local native customization', () => {
  const dir = project();
  const own = '# generated by prd-harness\nname = "reviewer"\nmodel_reasoning_effort = "low"\n';
  write(dir, '.codex/agents/reviewer.toml', own);
  install(dir, 'codex', false);
  assert.equal(fs.readFileSync(path.join(dir, '.codex/agents/reviewer.toml'), 'utf8'), own);
});
