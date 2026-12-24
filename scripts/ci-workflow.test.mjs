// Tests two facts about .github/workflows/ci.yml that no run of the workflow
// itself fails on.
// The `test` job checks out the full history: its one checkout step sets
// fetch-depth: 0. src/benchmark/pinned/runs-of-record.test.ts checks that the
// commit of each run of record is an ancestor of HEAD, and skips that check
// in a shallow checkout, which is what the checkout action makes by default.
// The job named "Build & Test", the check that branch protection requires,
// needs `test`, always runs, and fails unless the result of `test` is
// success. GitHub counts a required job that was skipped as passed.
// The step script of that job runs here with bash, once for each result a
// job can have. The last test makes each change in its list to a copy of the
// workflow and checks that the test of that fact then fails.
// It does not check which legs the matrix of `test` has or what they run.
// scripts/workflow-action-pins.test.mjs checks the actions the workflow uses.
// Run with: npm run test:scripts (node --test). Kept outside src/ so the
// vitest totals the README claims stay a count of benchmark tests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const workflowText = readFileSync(join(repo, '.github', 'workflows', 'ci.yml'), 'utf8');

const REQUIRED = 'Build & Test';
const TEST_RESULT = /\$\{\{\s*needs\.test\.result\s*\}\}/g;

const isComment = (line) => line.trim().startsWith('#');
const withoutComment = (line) => (isComment(line) ? '' : line.replace(/\s+#.*$/, ''));

/**
 * The steps of a job as { keys, env, with, run }, from its lines. Reads only
 * the shapes this workflow uses: scalar keys, `env:` and `with:` maps of
 * scalars, and a `run:` value on one line or as a `|` block.
 */
function stepsOf(lines) {
  const out = [];
  let step = null;
  let block = null;
  const start = lines.indexOf('    steps:');
  for (const raw of start === -1 ? [] : lines.slice(start + 1)) {
    if (block === 'run' && (raw.trim() === '' || raw.startsWith(' '.repeat(10)))) {
      step.run += `${raw.slice(10)}\n`;
      continue;
    }
    let line = withoutComment(raw);
    if (line.trim() === '') continue;
    if (/^ {0,4}\S/.test(line)) break;
    if (line.startsWith('      - ')) {
      step = { keys: {}, env: {}, with: {}, run: '' };
      out.push(step);
      line = `        ${line.slice(8)}`;
    }
    const key = /^ {8}([\w-]+):(?: +(.*))?$/.exec(line);
    const entry = /^ {10}([\w-]+): +(.*)$/.exec(line);
    if (step && key) {
      const [, name, value = ''] = key;
      block = value === '' || value === '|' ? name : null;
      step.keys[name] = value;
      if (name === 'run' && value !== '|') step.run = value;
    } else if (step && entry && (block === 'env' || block === 'with')) {
      step[block][entry[1]] = entry[2];
    }
  }
  return out;
}

/** The workflow's jobs as { id, keys, steps }, `keys` being the scalar keys of the job itself. */
function jobsOf(text) {
  const lines = text.split('\n');
  const start = lines.indexOf('jobs:');
  assert.notEqual(start, -1, 'ci.yml has no jobs: block');
  const jobs = [];
  for (const line of lines.slice(start + 1)) {
    if (/^[\w"']/.test(line)) break;
    const id = /^ {2}([\w-]+):$/.exec(withoutComment(line));
    if (id) jobs.push({ id: id[1], lines: [] });
    else jobs.at(-1)?.lines.push(line);
  }
  return jobs.map((job) => {
    const keys = job.lines.map((line) => /^ {4}([\w-]+):(?: +(.*))?$/.exec(withoutComment(line))).filter(Boolean);
    return { id: job.id, keys: Object.fromEntries(keys.map(([, k, v = '']) => [k, v])), steps: stepsOf(job.lines) };
  });
}

function checkFullHistory(text) {
  const job = jobsOf(text).find(({ id }) => id === 'test');
  assert.ok(job, 'ci.yml has no test job');
  const checkouts = job.steps.filter((step) => /^actions\/checkout@/.test(step.keys.uses ?? ''));
  assert.equal(checkouts.length, 1, 'the test job should have one actions/checkout step');
  assert.equal(checkouts[0].with['fetch-depth'], '0', 'the checkout step of the test job should set fetch-depth: 0');
  const set = text.split('\n').map(withoutComment).filter((line) => /\bfetch-depth["']?\s*:/.test(line));
  assert.equal(set.length, 1, 'no step but the checkout step of the test job should set fetch-depth');
}

/**
 * Runs a step's script as the runner runs a `run:` step that names no shell,
 * with bash -e, after `test` ended with the result given. Returns its exit
 * status.
 */
function exitAfter(step, result) {
  const fill = (s) => s.replace(TEST_RESULT, () => result);
  const env = Object.fromEntries(Object.entries(step.env).map(([k, v]) => [k, fill(v)]));
  const r = spawnSync('bash', ['-e', '-c', fill(step.run)], { encoding: 'utf8', env: { PATH: process.env.PATH, ...env } });
  if (r.error) throw r.error;
  return r.status;
}

function checkRequiredJob(text) {
  const named = jobsOf(text).filter(({ keys }) => keys.name === REQUIRED);
  assert.equal(named.length, 1, `ci.yml should have one job named "${REQUIRED}"`);
  const [{ keys, steps }] = named;
  assert.equal(keys.needs, 'test', `the "${REQUIRED}" job should need the test job`);
  assert.match(keys.if ?? '', /^(?:always\(\)|\$\{\{\s*always\(\)\s*\}\})$/, `the "${REQUIRED}" job should have if: always()`);
  assert.ok(!('continue-on-error' in keys), `the "${REQUIRED}" job should not set continue-on-error`);

  const gates = steps.filter((step) => [step.run, ...Object.values(step.env)].some((s) => s.search(TEST_RESULT) !== -1));
  assert.equal(gates.length, 1, `the "${REQUIRED}" job should have one step that reads needs.test.result`);
  const [gate] = gates;
  for (const key of ['if', 'continue-on-error', 'shell']) {
    assert.ok(!(key in gate.keys), `the step that reads needs.test.result should not set ${key}`);
  }
  assert.equal(exitAfter(gate, 'success'), 0, `the "${REQUIRED}" job should pass when the result of test is success`);
  for (const result of ['failure', 'cancelled', 'skipped', '']) {
    assert.notEqual(exitAfter(gate, result), 0, `the "${REQUIRED}" job should fail when the result of test is "${result}"`);
  }
}

test('the test job checks out the full history, and no other step sets fetch-depth', () => {
  checkFullHistory(workflowText);
});

test('the "Build & Test" job needs test, always runs, and fails unless the result of test is success', () => {
  checkRequiredJob(workflowText);
});

const WITH_DEPTH = '        with:\n          fetch-depth: 0\n';
const NODE_VERSION = '          node-version: ${{ matrix.node }}\n';
const CHECKOUT = /^ {6}- uses: actions\/checkout@.*\n/m;
const GATE_NAME = '      - name: Every matrix leg passed\n';

// Each change undoes one of the two facts, and its check must then fail.
const weakenings = [
  [checkFullHistory, 'fetch-depth is removed', (s) => s.replace(WITH_DEPTH, '')],
  [checkFullHistory, 'fetch-depth is 1', (s) => s.replace('fetch-depth: 0', 'fetch-depth: 1')],
  [checkFullHistory, 'fetch-depth is commented out', (s) => s.replace('fetch-depth: 0', '# fetch-depth: 0')],
  [checkFullHistory, 'fetch-depth is moved to another step', (s) => s.replace(WITH_DEPTH, '').replace(NODE_VERSION, `${NODE_VERSION}          fetch-depth: 0\n`)],
  [checkFullHistory, 'another step sets fetch-depth too', (s) => s.replace(NODE_VERSION, `${NODE_VERSION}          fetch-depth: 0\n`)],
  [checkFullHistory, 'a second checkout step follows the first', (s) => s.replace(CHECKOUT, (step) => `${step}${WITH_DEPTH}\n${step}`).replace(`${WITH_DEPTH}\n      - uses: actions/setup-node`, '\n      - uses: actions/setup-node')],
  [checkFullHistory, 'the checkout step is removed', (s) => s.replace(CHECKOUT, '').replace(WITH_DEPTH, '')],
  [checkRequiredJob, 'the job is renamed', (s) => s.replace('    name: Build & Test\n', '    name: Build and Test\n')],
  [checkRequiredJob, 'the job needs no other job', (s) => s.replace('    needs: test\n', '')],
  [checkRequiredJob, 'the always-run condition is removed', (s) => s.replace('    if: always()\n', '')],
  [checkRequiredJob, 'the always-run condition is commented out', (s) => s.replace('    if: always()\n', '    # if: always()\n')],
  [checkRequiredJob, 'the job runs only after a success', (s) => s.replace('    if: always()\n', '    if: success()\n')],
  [checkRequiredJob, 'the failure line is removed', (s) => s.replace(/(matrix ended with result: .*\n) +exit 1\n/, '$1')],
  [checkRequiredJob, 'the failure line is commented out', (s) => s.replace(/(matrix ended with result: .*\n +)exit 1\n/, '$1# exit 1\n')],
  [checkRequiredJob, 'the job fails on the result failure only', (s) => s.replace('"$RESULT" != "success"', '"$RESULT" = "failure"')],
  [checkRequiredJob, 'the step reads no result', (s) => s.replace('${{ needs.test.result }}', 'success')],
  [checkRequiredJob, 'the step has a condition', (s) => s.replace(GATE_NAME, `${GATE_NAME}        if: success()\n`)],
  [checkRequiredJob, 'a failure of the step is ignored', (s) => s.replace(GATE_NAME, `${GATE_NAME}        continue-on-error: true\n`)],
];

test('each change that undoes one of the two facts fails its test', () => {
  const missed = [];
  for (const [check, what, change] of weakenings) {
    const text = change(workflowText);
    assert.notEqual(text, workflowText, `the change "${what}" does not apply`);
    try {
      check(text);
      missed.push(what);
    } catch (err) {
      if (!(err instanceof assert.AssertionError)) throw err;
    }
  }
  assert.deepEqual(missed, []);
});
