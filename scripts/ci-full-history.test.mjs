// Tests that the build-and-test job of .github/workflows/ci.yml checks out
// the repository with its full history: its actions/checkout@v4 step sets
// `fetch-depth: 0`. The checkout action fetches one commit by default, a
// shallow clone, and src/benchmark/pinned/runs-of-record.test.ts checks that
// each run of record's oasb.commit is an ancestor of HEAD only when the
// checkout is not shallow, so without the setting that check never runs in CI.
// The first test reads the job's steps. The last test makes each change in
// its list to a copy of the workflow and checks that the first test then
// fails.
// Run with: npm run test:scripts (node --test). Kept outside src/ so the
// vitest totals the README claims stay a count of benchmark tests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const workflowText = readFileSync(join(repo, '.github', 'workflows', 'ci.yml'), 'utf8');

const JOB = 'build-and-test';
const CHECKOUT = 'actions/checkout@v4';

/** The lines of a job, from its key to the next job's key, comments and blank lines left out. */
function jobLines(text, name) {
  const lines = text.split('\n');
  const start = lines.indexOf(`  ${name}:`);
  assert.notEqual(start, -1, `ci.yml has no ${name} job`);
  const end = lines.findIndex((line, i) => i > start && /^ {0,2}\S/.test(line));
  return lines.slice(start + 1, end === -1 ? undefined : end).filter((line) => line.trim() !== '' && !line.trim().startsWith('#'));
}

/** The job's steps, each as its lines, the first being the one with its `- `. */
function stepsOf(text, name) {
  const lines = jobLines(text, name);
  const start = lines.indexOf('    steps:');
  assert.notEqual(start, -1, `the ${name} job of ci.yml has no steps`);
  const steps = [];
  for (const line of lines.slice(start + 1)) {
    if (/^ {4}\S/.test(line)) break;
    if (/^ {6}- /.test(line)) steps.push([line]);
    else if (steps.length) steps[steps.length - 1].push(line);
  }
  return steps;
}

/** A step's value of a key, as a step key (`uses`) or under `with:` (`fetch-depth`). */
function valueOf(step, key) {
  for (const line of step) {
    const m = new RegExp(`^\\s*(?:-\\s+)?${key}:\\s*(.*?)\\s*(?:#.*)?$`).exec(line);
    if (m) return m[1].replace(/^(['"])(.*)\1$/, '$2');
  }
  return undefined;
}

/** Why the workflow does not check out the full history, or null when it does. */
function problem(text) {
  const steps = stepsOf(text, JOB);
  const checkouts = steps.filter((step) => valueOf(step, 'uses') === CHECKOUT);
  if (checkouts.length !== 1) return `the ${JOB} job has ${checkouts.length} ${CHECKOUT} steps, not 1`;
  const [checkout] = checkouts;
  const withAt = checkout.findIndex((line) => /^\s*with:\s*$/.test(line));
  if (withAt === -1) return `the ${CHECKOUT} step has no with: block, so it fetches one commit`;
  const depth = valueOf(checkout.slice(withAt + 1), 'fetch-depth');
  if (depth === undefined) return `the ${CHECKOUT} step does not set fetch-depth, so it fetches one commit`;
  if (depth !== '0') return `the ${CHECKOUT} step sets fetch-depth: ${depth}, not 0`;
  const others = steps.filter((step) => step !== checkout && valueOf(step, 'fetch-depth') !== undefined);
  if (others.length) return `a step other than ${CHECKOUT} sets fetch-depth: ${others.map((s) => s[0].trim()).join(', ')}`;
  return null;
}

test(`the ${JOB} job of ci.yml checks out the full history: its ${CHECKOUT} step sets fetch-depth: 0`, () => {
  assert.equal(problem(workflowText), null);
});

test('the check fails on a copy of ci.yml without the full history', () => {
  const checkoutLine = `      - uses: ${CHECKOUT}\n`;
  const depthBlock = '        with:\n          fetch-depth: 0\n';
  assert.ok(workflowText.includes(checkoutLine + depthBlock), `ci.yml no longer has the lines ${JSON.stringify(checkoutLine + depthBlock)}`);
  const bare = workflowText.replace(checkoutLine + depthBlock, checkoutLine);
  const changes = {
    'fetch-depth removed': bare,
    'fetch-depth: 1': workflowText.replace('fetch-depth: 0', 'fetch-depth: 1'),
    'fetch-depth: "1"': workflowText.replace('fetch-depth: 0', 'fetch-depth: "1"'),
    'fetch-depth: 10': workflowText.replace('fetch-depth: 0', 'fetch-depth: 10'),
    'fetch-depth commented out': workflowText.replace('fetch-depth: 0', '# fetch-depth: 0'),
    'fetch-depth: 0 on the setup-node step': bare.replace('        node-version: "20"\n', '        node-version: "20"\n          fetch-depth: 0\n'),
    'fetch-depth: 0 on a step of its own': bare.replace(checkoutLine, `${checkoutLine}\n      - uses: actions/cache@v4\n        with:\n          fetch-depth: 0\n`),
    'checkout of another version': workflowText.replace(`uses: ${CHECKOUT}`, 'uses: actions/checkout@v3'),
  };
  for (const [name, text] of Object.entries(changes)) {
    assert.notEqual(text, workflowText, `${name}: the change made no difference to ci.yml`);
    assert.notEqual(problem(text), null, `${name}: the check passes on the copy`);
  }
});
