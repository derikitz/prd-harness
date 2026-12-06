const fs = require('node:fs');
const path = require('node:path');

const FILE = '.claude/harness/run-limits.json';
const KEYS = ['maxTasksPerBatch', 'maxContextFiles', 'maxActiveTasks'];

function readRunLimits(dir) {
  let text;
  try {
    text = fs.readFileSync(path.join(dir, FILE), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
  let limits;
  try {
    limits = JSON.parse(text);
  } catch {
    throw new Error(`${FILE}: invalid JSON`);
  }
  if (!limits || typeof limits !== 'object' || Array.isArray(limits)) {
    throw new Error(`${FILE}: expected a JSON object`);
  }
  for (const [key, value] of Object.entries(limits)) {
    if (!KEYS.includes(key)) throw new Error(`${FILE}: unknown key ${key}`);
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new Error(`${FILE}: ${key} must be a positive safe integer`);
    }
  }
  return limits;
}

function planBatch(limits, args) {
  const requested = args.length ? Number(args[0].match(/^--limit=(\d+)$/)?.[1]) : 2;
  if (args.length > 1 || !Number.isSafeInteger(requested) || requested < 1) {
    throw new Error('Usage: run-limits.js [--limit=<positive whole number>]');
  }
  return {
    ...limits,
    batchLimit: Math.min(requested, limits.maxTasksPerBatch ?? requested),
  };
}

if (require.main === module) {
  try {
    console.log(JSON.stringify(planBatch(readRunLimits(process.cwd()), process.argv.slice(2))));
  } catch (error) {
    console.error(`run-limits: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = { readRunLimits };
