const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const test = require('node:test');
const { findSymbols } = require('../.claude/harness/symbols');

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-symbols-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const write = (file, content) => {
    const target = path.join(dir, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  };
  return { dir, write };
}

test('ranks exact names first and prefers shared locations among comparable matches', t => {
  const { dir, write } = fixture(t);
  write('app.js', '\nfunction formatName() {}\nfunction formatNameLegacy() {}');
  write('lib/names.ts', 'export async function formatName() {}\nexport const formatNamePair = () => {};');
  write('utils/legacy.py', 'class OldFormatName:\n    pass\n');
  write('other.js', 'functionalityThatMentionsFormatName();');
  const result = findSymbols(dir, 'FORMATNAME');
  assert.deepEqual(result.hits.map(hit => [hit.file, hit.line]), [
    ['lib/names.ts', 1], ['app.js', 2], ['lib/names.ts', 2], ['app.js', 3], ['utils/legacy.py', 1],
  ]);
  assert.equal(result.stopReason, null);
});

test('omits dependencies, generated paths, tests, links and oversized source', t => {
  const { dir, write } = fixture(t);
  for (const file of ['node_modules/pkg/code.js', 'build/generated.js', '.hidden/code.js', 'lib/names.test.ts']) {
    write(file, 'function findName() {}');
  }
  write('lib/big.js', 'function findName() {}\n' + ' '.repeat(65536));
  write('lib/index.js', 'exports.findName = () => {};');
  fs.symlinkSync(path.join(dir, '.hidden'), path.join(dir, 'linked'), 'junction');
  const result = findSymbols(dir, 'findName');
  assert.deepEqual(result.hits, [{ symbol: 'findName', file: 'lib/index.js', line: 1 }]);
  assert.equal(result.oversized, 1);
  assert.equal(result.files, 2);
});

test('bounds traversal and reports when it stops', t => {
  const { dir, write } = fixture(t);
  for (let n = 0; n < 205; n++) {
    write('lib/' + n + '.js', 'function formatter() {}');
  }
  const result = findSymbols(dir, 'formatter');
  assert.ok(result.files <= 200);
  assert.ok(['file limit', 'time limit'].includes(result.stopReason));
  assert.equal(result.matches, result.files);
});

test('caps output bytes and reports omitted matches', t => {
  const { dir, write } = fixture(t);
  write('lib/format.js', Array.from({ length: 30 }, (_, n) => 'function formatter' + n + '_'.repeat(550) + '() {}').join('\n'));
  const result = findSymbols(dir, 'formatter');
  assert.equal(result.matches, 30);
  assert.ok(result.hits.length > 0);
  assert.ok(result.matches > result.hits.length);
  assert.ok(result.hits.length < 12);
  assert.ok(Buffer.byteLength(JSON.stringify(result)) < 3000);
});

test('installed CLI works from a source directory and rejects invalid arguments', t => {
  const { dir, write } = fixture(t);
  execFileSync(process.execPath, ['bin/cli.js', 'init', dir, '--agent=codex,cursor']);
  write('lib/format.js', 'function formatName() {}');
  const symbols = path.join(dir, '.claude/harness/symbols.js');
  const run = (args, cwd = dir) => spawnSync(process.execPath, [symbols, ...args], { cwd, encoding: 'utf8' });
  const result = run(['format'], path.join(dir, 'lib'));
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).hits[0].file, 'format.js');
  assert.equal(run(['format.*']).status, 1);
  assert.equal(run([]).status, 1);
  assert.equal(run(['format', 'extra']).status, 1);
});
