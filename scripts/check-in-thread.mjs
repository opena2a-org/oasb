// Runs a check script in a thread of the calling process and gives back its
// exit status and what it wrote, as spawnSync gives them for a process:
// runInThread(). For the tests of a check that run it many hundreds of
// times: a check takes about 60 ms of processor time and a node process
// about as much again to start.
//
// The caller waits for the answer in Atomics.wait, and a thread that waits
// there runs none of its own listeners: a listener it set on the thread of
// the check, for 'error' or for 'exit', runs only after the wait is over
// (scripts/check-in-thread.test.mjs shows it). So the caller sets none. A
// second thread, the supervisor, starts the thread of each check and hears
// how it ends, with nothing else to do; it posts the answer, or the reason
// there is none, to a port the caller reads, and wakes the caller. A check
// that cannot start, a thread that throws before its handlers are set and a
// thread that ends without a result each reach the caller this way at once,
// with the error. Only a check that keeps running is waited for up to the
// limit.

import { MessageChannel, Worker, receiveMessageOnPort } from 'node:worker_threads';

// The source of the thread that runs a check script as `node <script>
// <args>` runs it: with those arguments in process.argv, and with what it
// writes to standard output and standard error kept as text. When the script
// ends, by process.exit(), by running to its end or by an error it does not
// catch, the thread sends its exit status and the two texts to the
// supervisor. An error the script throws while it loads gives status 1 and,
// on standard error, its stack and the line that names the node version, as
// node prints them; node also prints the source line the error was thrown at
// above the stack, which a thread cannot read.
const IN_THREAD = `
const { parentPort, workerData } = require('node:worker_threads');
const { pathToFileURL } = require('node:url');
const { script, args } = workerData;
const out = { stdout: '', stderr: '' };
for (const name of ['stdout', 'stderr']) {
  process[name].write = (chunk, encoding, callback) => {
    out[name] += typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
    const written = typeof encoding === 'function' ? encoding : callback;
    if (written) written();
    return true;
  };
}
process.argv = [process.argv[0], script, ...args];
process.on('exit', (status) => {
  parentPort.postMessage({ status, ...out });
});
import(pathToFileURL(script).href).catch((err) => {
  out.stderr += (err && err.stack ? err.stack : String(err)) + '\\n\\nNode.js ' + process.version + '\\n';
  process.exit(1);
});
`;

// The source of the supervisor. For each request { id, script, args,
// resourceLimits } it starts a thread of IN_THREAD and, when that thread has
// ended, posts one answer to `port`: { id, result } with what the thread
// sent, or { id, failure } with the reason it sent nothing. A thread that
// sent its result and ended by an error nothing caught, as a check that
// throws from a timer does, gives the result with the error's stack added to
// its standard error, where node prints it. After each answer it adds one to
// answered[0] and wakes the caller. { stop: id } ends a thread the caller
// waits for no longer. If the supervisor itself ends, it sets answered[1]
// and wakes the caller, after it has posted { ended } with the error it
// ends by, when it ends by one.
const SUPERVISOR = `
const { Worker, parentPort, workerData } = require('node:worker_threads');
const { port, answered, source } = workerData;
const running = new Map();
const text = (err) => (err && err.stack ? err.stack : String(err));
function answer(message) {
  port.postMessage(message);
  Atomics.add(answered, 0, 1);
  Atomics.notify(answered, 0);
}
function start({ id, script, args, resourceLimits }) {
  let result;
  let errors = '';
  const thread = new Worker(source, { eval: true, workerData: { script, args }, resourceLimits });
  running.set(id, thread);
  thread.on('message', (message) => {
    result = message;
  });
  thread.on('error', (err) => {
    errors += text(err) + '\\n';
  });
  thread.on('exit', (status) => {
    if (!running.delete(id)) return;
    if (!result) {
      answer({ id, failure: 'its thread ended with status ' + status + ' and gave no result' + (errors ? ', after this error:\\n' + errors : '') });
    } else if (errors) {
      answer({ id, result: { ...result, status: result.status || 1, stderr: result.stderr + errors + '\\nNode.js ' + process.version + '\\n' } });
    } else {
      answer({ id, result });
    }
  });
}
port.on('message', (request) => {
  if (request.stop !== undefined) {
    const thread = running.get(request.stop);
    if (running.delete(request.stop)) thread.terminate();
    return;
  }
  try {
    start(request);
  } catch (err) {
    running.delete(request.id);
    answer({ id: request.id, failure: 'its thread could not start:\\n' + text(err) });
  }
});
process.on('uncaughtException', (err) => {
  port.postMessage({ ended: text(err) });
  process.exit(1);
});
process.on('exit', () => {
  Atomics.store(answered, 1, 1);
  Atomics.notify(answered, 0);
});
parentPort.postMessage('ready');
`;

// The stack node gives its main thread, 984 KB, and the 192 KB a worker
// thread keeps out of its own: a check in a thread overflows its stack no
// later than the same check in a process of its own does.
export const MAIN_THREAD_STACK_MB = (984 + 192) / 1024;

// How long a check that keeps running is waited for.
export const LIMIT_MS = 120_000;

const text = (err) => (err && err.stack ? err.stack : String(err));

// The supervisor is started once, when this module loads, while the caller
// still runs its listeners: one that cannot start, or ends before it is
// ready, fails the import with its error. After that, the error or the exit
// it ends with is kept, and the next call throws it.
const answered = new Int32Array(new SharedArrayBuffer(8));
const { port1: port, port2: supervisorPort } = new MessageChannel();
const supervisor = new Worker(SUPERVISOR, {
  eval: true,
  workerData: { port: supervisorPort, answered, source: IN_THREAD },
  transferList: [supervisorPort],
});
let supervisorEnded = null;
await new Promise((resolve, reject) => {
  supervisor.once('message', resolve);
  supervisor.on('error', (err) => {
    supervisorEnded = new Error(`the thread that starts the checks ended by an error:\n${text(err)}`, { cause: err });
    reject(supervisorEnded);
  });
  supervisor.on('exit', (status) => {
    supervisorEnded ??= new Error(`the thread that starts the checks ended with status ${status}`);
    reject(supervisorEnded);
  });
});
supervisor.unref();

let requests = 0;

/**
 * Runs `node <script> <args>` in a thread of this process and gives back
 * { status, stdout, stderr }. Throws at once, with the cause in the message,
 * when the thread could not start or ended without a result, and after
 * `limitMs` when the check is still running then. `resourceLimits` are the
 * thread's, as `new Worker()` takes them.
 */
export function runInThread(script, args = [], { limitMs = LIMIT_MS, resourceLimits = { stackSizeMb: MAIN_THREAD_STACK_MB } } = {}) {
  const command = `node ${script} ${Array.isArray(args) ? args.join(' ') : String(args)}`;
  if (supervisorEnded) throw new Error(`the check did not run: ${supervisorEnded.message}: ${command}`, { cause: supervisorEnded });
  const id = ++requests;
  port.postMessage({ id, script, args, resourceLimits });
  const deadline = Date.now() + limitMs;
  for (;;) {
    // The count and the end of the supervisor are read before the port: an
    // answer posted after this line has changed the count by the time of
    // the wait, which then does not start, and the error a supervisor ended
    // by was posted before its end was set.
    const seen = Atomics.load(answered, 0);
    const over = Atomics.load(answered, 1) !== 0;
    for (let received; (received = receiveMessageOnPort(port)); ) {
      const { id: answers, result, failure, ended } = received.message;
      if (ended !== undefined) supervisorEnded = new Error(`the thread that starts the checks ended by an error:\n${ended}`);
      // An answer to a check an earlier call stopped waiting for.
      if (answers !== id) continue;
      if (result) return result;
      throw new Error(`the check gave no result: ${failure}: ${command}`);
    }
    if (over) {
      supervisorEnded ??= new Error('the thread that starts the checks ended');
      throw new Error(`the check gave no result: ${supervisorEnded.message}: ${command}`, { cause: supervisorEnded });
    }
    const left = deadline - Date.now();
    if (left <= 0) {
      port.postMessage({ stop: id });
      throw new Error(`the check gave no result in ${limitMs / 1000} seconds: ${command}`);
    }
    Atomics.wait(answered, 0, seen, left);
  }
}
