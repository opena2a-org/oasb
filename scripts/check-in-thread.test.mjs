// Tests for scripts/check-in-thread.mjs: a check run in a thread gives its
// caller the answer a process would, and a check that cannot give one fails
// its caller at once, with the cause. Run with: npm run test:scripts
// (node --test). Kept outside src/ so the vitest totals the README claims
// stay a count of benchmark tests.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { LIMIT_MS, runInThread } from './check-in-thread.mjs';

const dir = mkdtempSync(join(tmpdir(), 'check-in-thread-'));
after(() => rmSync(dir, { recursive: true, force: true }));

// A check script that holds `source`.
function planted(name, source) {
  const path = join(dir, `${name}.mjs`);
  writeFileSync(path, `${source}\n`);
  return path;
}

// What a test of a check does with it: run it, and hold its exit status to
// 0 with its standard error as the message. Gives the error the caller ends
// with, undefined when it ends with none, and how long that took.
function caller(script, args, options) {
  const started = performance.now();
  let failure;
  try {
    const r = runInThread(script, args, options);
    assert.equal(r.status, 0, `the check exited ${r.status}:\n${r.stderr}`);
  } catch (err) {
    failure = err;
  }
  return { failure, ms: performance.now() - started };
}

// The caller of a planted fault fails in under 5 seconds, far under the
// limit a check that keeps running is waited for, with a message that
// matches `cause`.
function failsAtOnce(script, cause, args, options) {
  assert.ok(LIMIT_MS >= 60_000, `the limit is ${LIMIT_MS} ms`);
  const { failure, ms } = caller(script, args, options);
  assert.ok(failure, `the caller did not fail (${Math.round(ms)} ms)`);
  assert.match(failure.message, cause);
  assert.ok(ms < 5000, `the caller failed after ${Math.round(ms)} ms: ${failure.message}`);
}

const OK = planted('ok', "console.log('out ' + process.argv.slice(2).join(',')); console.error('err'); process.exitCode = 3;");

test('a check gives back its exit status and what it wrote to standard output and standard error', () => {
  assert.deepEqual(runInThread(OK, ['a', 'b']), { status: 3, stdout: 'out a,b\n', stderr: 'err\n' });
  assert.deepEqual(runInThread(planted('exits', "process.stdout.write('before'); process.exit(0); process.stdout.write('after');")), {
    status: 0,
    stdout: 'before',
    stderr: '',
  });
});

test('a thread that waits in Atomics.wait runs none of its listeners: the error of a thread that ended reaches a listener of the waiter only after the wait', async () => {
  const state = new Int32Array(new SharedArrayBuffer(4));
  const thread = new Worker(
    "const { workerData: state } = require('node:worker_threads'); Atomics.store(state, 0, 1); Atomics.notify(state, 0); throw new Error('planted: thrown in the thread');",
    { eval: true, workerData: state },
  );
  let heard = null;
  const ended = new Promise((resolve) => thread.on('exit', resolve));
  thread.on('error', (err) => {
    heard = err;
  });
  // The thread has run to its throw; the waiter then waits a second more.
  assert.notEqual(Atomics.wait(state, 0, 0, 30_000), 'timed-out');
  assert.equal(Atomics.wait(state, 0, 1, 1000), 'timed-out');
  assert.equal(heard, null, 'the listener ran while its thread waited');
  await ended;
  assert.match(heard.message, /planted: thrown in the thread/);
});

test('a planted check that throws while loading fails its caller at once, with the error', () => {
  failsAtOnce(planted('throws', "throw new Error('planted: thrown while loading');"), /Error: planted: thrown while loading\n {4}at /);
  failsAtOnce(planted('syntax', 'const = 1;'), /SyntaxError/);
  failsAtOnce(join(dir, 'absent.mjs'), /Cannot find module/);
});

test('a planted check that throws while loading, outside the promise of its import, fails its caller at once, with the error', () => {
  failsAtOnce(planted('throws-in-tick', "process.nextTick(() => { throw new Error('planted: thrown in a tick'); });"), /Error: planted: thrown in a tick\n {4}at /);
  failsAtOnce(planted('rejects', "Promise.reject(new Error('planted: a rejection nothing handles'));"), /Error: planted: a rejection nothing handles\n {4}at /);
  failsAtOnce(planted('throws-in-timer', "console.error('written first'); setTimeout(() => { throw new TypeError('planted: thrown in a timer'); }, 20);"), /written first\n[^]*TypeError: planted: thrown in a timer\n {4}at /);
});

test('a thread that throws before its handlers are set fails its caller at once, with the error', () => {
  // The arguments are spread into process.argv before the thread listens
  // for its own exit.
  failsAtOnce(OK, /the check gave no result: its thread ended with status 1 and gave no result, after this error:\n[^]*TypeError: args is not iterable\n/, 7);
});

test('a thread that cannot start fails its caller at once, with the error', () => {
  // A stack no host has the memory for: the thread is refused.
  failsAtOnce(OK, /the check gave no result: its thread could not start:\n\w*Error.*\n {4}at new Worker /, [], { resourceLimits: { stackSizeMb: 1e9 } });
  // An argument that cannot be sent to a thread.
  failsAtOnce(OK, /could not be cloned/, [() => {}]);
  assert.deepEqual(runInThread(OK, ['after']), { status: 3, stdout: 'out after\n', stderr: 'err\n' });
});

test('a planted check that ends without an answer fails its caller at once, with how its thread ended', () => {
  failsAtOnce(
    planted('silent', "process.removeAllListeners('exit');"),
    /the check gave no result: its thread ended with status 0 and gave no result: node .*silent\.mjs/,
  );
  failsAtOnce(
    planted('throws-on-exit', "process.prependListener('exit', () => { throw new Error('planted: thrown on exit'); });"),
    /the check gave no result: its thread ended with status \d+ and gave no result, after this error:\nError: planted: thrown on exit\n/,
  );
});

test('a planted check that runs out of memory fails its caller at once, with the error', () => {
  failsAtOnce(
    planted('memory', 'const kept = []; for (;;) kept.push(new Array(1e5).fill(kept.length));'),
    /the check gave no result: its thread ended with status 1 and gave no result, after this error:\n.*ERR_WORKER_OUT_OF_MEMORY/,
    [],
    { resourceLimits: { maxOldGenerationSizeMb: 16 } },
  );
});

test('a check that keeps running is waited for up to the limit and no longer, and the checks after it get their own answers', () => {
  const { failure, ms } = caller(planted('runs-on', 'setInterval(() => {}, 1000);'), [], { limitMs: 300 });
  assert.match(failure.message, /^the check gave no result in 0\.3 seconds: node .*runs-on\.mjs/);
  assert.ok(ms >= 300 && ms < 5000, `${ms} ms`);
  // One that answers after its caller stopped waiting: its answer is not
  // taken for the next check's.
  const late = caller(planted('late', "setTimeout(() => console.log('late'), 400);"), [], { limitMs: 100 });
  assert.match(late.failure.message, /^the check gave no result in 0\.1 seconds/);
  assert.deepEqual(runInThread(OK, ['next']), { status: 3, stdout: 'out next\n', stderr: 'err\n' });
  assert.deepEqual(runInThread(planted('slow', "setTimeout(() => console.log('slow'), 600);")), { status: 0, stdout: 'slow\n', stderr: '' });
});
