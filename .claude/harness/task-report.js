const fs = require('node:fs');
const path = require('node:path');
const { readBoard, taskLog } = require('./board');

const METRICS = {
  elapsedSeconds: 'Elapsed seconds',
  roleRuns: 'Role runs',
  fixRounds: 'Fix rounds',
  handoffs: 'Handoffs',
  retries: 'Retries',
  restarts: 'Agent restarts',
  repeatedChecks: 'Repeated checks',
};
const USAGE = {
  inputTokens: 'input',
  outputTokens: 'output',
  cachedInputTokens: 'cached input',
};
const ROLE = '(?:engineer|tester|security|reviewer)';
const CLAIM = new RegExp(`^(?:${ROLE} claimed this step|claimed by /next-engineer(?: \\(worktree .+\\))?)$`);
const RESUME = new RegExp(`^${ROLE} resumed this step$`);
const HANDOFF = new RegExp(`^${ROLE}: (built|docs-only|pass|fail); handed to ${ROLE}$`);

function recordedNumber(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function readEffort(entries) {
  const segments = new Map();
  for (const { date, message } of entries) {
    if (!message.startsWith('effort: ')) continue;
    let entry;
    try {
      entry = JSON.parse(message.slice('effort: '.length));
    } catch {
      throw new Error(`Invalid effort JSON on ${date}`);
    }
    if (!entry || typeof entry.id !== 'string' || !/^[\w.-]{1,64}$/.test(entry.id)) {
      throw new Error(`Invalid effort segment ID on ${date}`);
    }
    if (segments.has(entry.id)) throw new Error(`Duplicate effort segment ${entry.id}`);
    for (const key of Object.keys(METRICS)) {
      if (Object.hasOwn(entry, key) && !recordedNumber(entry[key])) {
        throw new Error(`Invalid ${key} in effort segment ${entry.id}`);
      }
    }
    if (entry.usage !== undefined) {
      const usage = entry.usage;
      if (!usage || typeof usage.source !== 'string' || !/^[\w][\w ./-]{0,79}$/.test(usage.source)) {
        throw new Error(`Invalid usage source in effort segment ${entry.id}`);
      }
      for (const key of Object.keys(USAGE)) {
        if (Object.hasOwn(usage, key) && !recordedNumber(usage[key])) {
          throw new Error(`Invalid ${key} in effort segment ${entry.id}`);
        }
      }
    }
    segments.set(entry.id, { ...entry, date });
  }
  return [...segments.values()];
}

function lastObservation(entries, pattern) {
  for (let i = entries.length - 1; i >= 0; i--) {
    const { date, message } = entries[i];
    const match = message.match(pattern);
    if (match) return `${match[1]} (${date}, recorded)`;
  }
  return 'unavailable';
}

function report(dir, id) {
  if (!/^[TB]-[\w.-]+$/.test(id || '')) throw new Error('Usage: task-report.js <task ID>');
  const tasks = readBoard(dir).tasks.filter(task => task.id === id);
  if (tasks.length !== 1 || tasks[0].status !== tasks[0].folder) {
    throw new Error(`Expected one consistent task record for ${id}`);
  }
  const task = tasks[0];
  const log = taskLog(fs.readFileSync(path.join(dir, task.file), 'utf8'));
  const entries = log.flatMap(line => {
    const match = line.match(/^(\d{4}-\d{2}-\d{2}) — (.+)$/);
    return match ? [{ date: match[1], message: match[2] }] : [];
  });
  const segments = readEffort(entries);
  const handoffs = entries.map(({ message }) => message.match(HANDOFF)).filter(Boolean);
  const claims = entries.filter(({ message }) => CLAIM.test(message)).length;
  const resumes = entries.filter(({ message }) => RESUME.test(message)).length;
  const fixes = handoffs.filter(match => match[1] === 'fail').length;
  const role = task.nextRole ? `${task.nextRole} (${task.roleClaim ? 'claimed' : 'waiting'})` : 'unavailable';
  const lines = [
    `${task.id} ${task.title} [${task.folder}]`,
    `Role: ${role} | Blocker: ${task.blockedBy || (task.folder === 'blocked' ? 'unavailable' : 'none recorded')}`,
    `Last verification: ${lastObservation(entries, /^verification: (match|stale|unconfirmed)$/)}`,
    `Last commit state: ${lastObservation(entries, /^commit: (pending|not-applicable|[0-9a-f]{40}|[0-9a-f]{64})$/)}`,
    `Workflow log: ${claims} role claims, ${resumes} claim resumptions, ${handoffs.length} handoffs, ${fixes} fix requests recorded`,
    `Opt-in effort (${segments.length} recorded segments):`,
  ];
  for (const [key, label] of Object.entries(METRICS)) {
    const values = segments.map(segment => segment[key]).filter(recordedNumber);
    const total = values.reduce((sum, value) => sum + BigInt(value), 0n);
    lines.push(`  ${label}: ${values.length ? `${total} (${values.length}/${segments.length} segments)` : 'unavailable'}`);
  }
  const reported = segments.filter(segment => segment.usage);
  lines.push(`Host usage (reported tokens, ${reported.length}/${segments.length} segments):`);
  if (!reported.length) lines.push('  unavailable');
  for (const { id: segment, date, usage } of reported) {
    const fields = Object.entries(USAGE).map(([key, label]) => `${label} ${usage[key] ?? 'unavailable'}`);
    lines.push(`  ${segment} (${date}, ${usage.source}): ${fields.join(', ')}`);
  }
  return lines.join('\n');
}

if (require.main === module) {
  try {
    if (process.argv.length !== 3) throw new Error('Usage: task-report.js <task ID>');
    console.log(report(process.cwd(), process.argv[2]));
  } catch (error) {
    console.error(`task-report: ${error.message}`);
    process.exitCode = 1;
  }
}
