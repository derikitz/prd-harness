const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');

const MAX_ENTRIES = 2000;
const MAX_FILES = 200;
const MAX_FILE_BYTES = 64 * 1024;
const MAX_RESULTS = 12;
const MAX_OUTPUT_BYTES = 3000;
const SCAN_MS = 500;
const SKIP_DIRS = new Set(['node_modules', 'vendor', 'venv', 'dist', 'build', 'out', 'coverage', 'generated', 'test', 'tests', '__tests__', 'fixtures', '__pycache__']);
const SHARED = /(?:^|\/)(?:lib|libs|shared|common|utils|helpers|components|services|hooks)(?:\/|$)/i;
const JS_SOURCE = /\.(?:[cm]?js|jsx|[cm]?ts|tsx)$/i;
const SKIP_FILE = /(?:\.(?:test|spec|gen|min|d)\.[^.]+$|^test_.*\.py$|_test\.py$)/i;
const JS_DECLARATION = /^(?:(?:export|default|declare|abstract|async)\s+)*(?:function(?:\s*\*\s*|\s+)|(?:class|interface|type)\s+)([A-Za-z_$][\w$]*)/;
const JS_EXPORT = /^(?:export\s+(?:const|let|var)\s+|(?:module\.)?exports\.)([A-Za-z_$][\w$]*)/;
const PY_DECLARATION = /^(?:async\s+)?(?:def|class)\s+([A-Za-z_]\w*)/;

function compare(a, b) {
  return b.score - a.score || a.file.localeCompare(b.file) || a.line - b.line;
}

function findSymbols(root, query) {
  if (!/^[A-Za-z0-9_$-]{1,64}$/.test(query ?? '')) {
    throw new Error('Provide a symbol name or fragment of 1–64 letters, digits, underscores, hyphens or dollar signs.');
  }
  const term = query.toLowerCase();
  const directories = [''];
  const shared = [];
  const hits = [];
  const buffer = Buffer.alloc(MAX_FILE_BYTES + 1);
  const deadline = performance.now() + SCAN_MS;
  let entries = 0;
  let files = 0;
  let matches = 0;
  let oversized = 0;
  let stopReason = null;
  while (!stopReason && (shared.length || directories.length)) {
    if (performance.now() >= deadline) {
      stopReason = 'time limit';
      break;
    }
    const folder = (shared.length ? shared : directories).pop();
    const dir = fs.opendirSync(path.join(root, folder));
    try {
      for (let entry = dir.readSync(); entry; entry = dir.readSync()) {
        if (performance.now() >= deadline || entries >= MAX_ENTRIES) {
          stopReason = entries >= MAX_ENTRIES ? 'entry limit' : 'time limit';
          break;
        }
        entries++;
        if (entry.name.startsWith('.') || SKIP_DIRS.has(entry.name.toLowerCase())) continue;
        const file = folder ? folder + '/' + entry.name : entry.name;
        if (entry.isDirectory()) {
          (SHARED.test(file) ? shared : directories).push(file);
          continue;
        }
        if (!entry.isFile() || SKIP_FILE.test(entry.name)) continue;
        const python = file.endsWith('.py');
        if (!python && !JS_SOURCE.test(file)) continue;
        if (files >= MAX_FILES) {
          stopReason = 'file limit';
          break;
        }
        files++;
        const fd = fs.openSync(path.join(root, file), 'r');
        let length;
        try {
          const stat = fs.fstatSync(fd);
          if (!stat.isFile()) continue;
          if (stat.size > MAX_FILE_BYTES) {
            oversized++;
            continue;
          }
          length = fs.readSync(fd, buffer, 0, buffer.length, null);
        } finally {
          fs.closeSync(fd);
        }
        if (length > MAX_FILE_BYTES) {
          oversized++;
          continue;
        }
        const lines = buffer.toString('utf8', 0, length).split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          const declaration = python ? PY_DECLARATION.exec(lines[i]) : JS_DECLARATION.exec(lines[i]) || JS_EXPORT.exec(lines[i]);
          if (!declaration) continue;
          const symbol = declaration[1];
          const name = symbol.toLowerCase();
          if (!name.includes(term)) continue;
          const score = (name === term ? 4 : name.startsWith(term) ? 2 : 0) + Number(SHARED.test(file));
          matches++;
          hits.push({ symbol, file, line: i + 1, score });
          hits.sort(compare);
          if (hits.length > MAX_RESULTS) hits.pop();
        }
      }
    } finally {
      dir.closeSync();
    }
  }
  const result = {
    query, files, stopReason, oversized, matches,
    coverage: 'Approximate JS, TS and Python declarations. Hidden, linked, test and common generated or dependency paths are skipped.',
    hits: hits.map(({ symbol, file, line }) => ({ symbol, file, line })),
  };
  while (Buffer.byteLength(JSON.stringify(result), 'utf8') >= MAX_OUTPUT_BYTES) result.hits.pop();
  return result;
}

if (require.main === module) {
  try {
    if (process.argv.length !== 3) throw new Error('Usage: node .claude/harness/symbols.js <symbol-fragment>');
    console.log(JSON.stringify(findSymbols(process.cwd(), process.argv[2])));
  } catch (error) {
    console.error('symbols: ' + error.message);
    process.exitCode = 1;
  }
}

module.exports = { findSymbols };
