const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

function fingerprint(root, files) {
  const unique = new Set(files);
  if (!files.length || unique.size !== files.length) {
    throw new Error('provide one or more distinct relative file paths');
  }

  const state = createHash('sha256');
  for (const file of [...unique].sort()) {
    if (/[\\:\x00-\x1f]/.test(file) || file.split('/').some(part => !part || part === '.' || part === '..')) {
      throw new Error(`invalid relative file path: ${JSON.stringify(file)}`);
    }
    const absolute = path.join(root, file);
    const stat = fs.lstatSync(absolute);
    if (!stat.isFile() || fs.realpathSync.native(absolute) !== absolute) {
      throw new Error(`expected a regular file at its canonical path: ${JSON.stringify(file)}`);
    }
    const contents = createHash('sha256').update(fs.readFileSync(absolute)).digest('hex');
    state.update(JSON.stringify([file, stat.mode & 0o111, contents]));
  }
  return state.digest('hex');
}

function run([action, ...args]) {
  if (action !== 'capture' && action !== 'check') {
    throw new Error('usage: verification-state.js capture <files...> | check <digest> <files...>');
  }
  const expected = action === 'check' ? args.shift() : null;
  if (action === 'check' && (!expected || !/^[0-9a-f]{64}$/.test(expected))) {
    throw new Error('expected a SHA-256 digest from capture');
  }
  const actual = fingerprint(fs.realpathSync.native(process.cwd()), args);
  if (action === 'capture') {
    console.log(actual);
    return 0;
  }
  const matches = actual === expected;
  console.log(matches ? 'match' : 'stale');
  return matches ? 0 : 1;
}

try {
  process.exitCode = run(process.argv.slice(2));
} catch (error) {
  console.error(`Cannot verify: ${error.message}`);
  process.exitCode = 2;
}
