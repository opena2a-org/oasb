// What both test files of scripts/check-readme.mjs need: the function that
// runs the check on a README written for the test, and the dated page that
// tests of both give it. check-readme.test.mjs and
// check-readme-time.test.mjs import it.

import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInThread } from './check-in-thread.mjs';

export const script = join(dirname(fileURLToPath(import.meta.url)), 'check-readme.mjs');

export const HEAD = '# Title\n\n## Quick Start\n\n```bash\nnpm test\n```\n\n## Guide\n\n';

// A module for --import that adds an exit listener to the check's process:
// it writes the processor time, user and system, that the process used, in
// microseconds, to file descriptor 3.
const CPU_TIME = `data:text/javascript,${encodeURIComponent(
  "import { writeSync } from 'node:fs'; process.on('exit', () => { const { user, system } = process.cpuUsage(); writeSync(3, String(user + system)); });",
)}`;

// The check runs in a thread of this process (runInThread, in
// scripts/check-in-thread.mjs), which gives back its exit status and what it
// wrote as spawnSync gives them for a process, and throws at once, with the
// cause, when the check's thread could not start or ended without a result.
// The tests run the check some 1,700 times between them, so one process
// serves each test file. The tests that time the check (cpuTime) and the ones
// that read what a process of its own does keep spawnSync.

// Write a README (layout checks pass) plus docs/guide.md and any other pages
// given by their path from the README's directory, give the pages listed in
// `unreadable` mode 000, run the check on it without the test count check.
// With `cpuTime`, also give back as `cpuMs` the processor time in
// milliseconds that the check's process used (CPU_TIME), NaN when it wrote
// none, as when `timeout`, in milliseconds, ended it, and as `signal` the
// signal that ended it. The wall time of the spawn also holds the time the
// process waited for a processor, which grows with the load on the host;
// this does not, but it grows as the processor that runs the process is
// slower. With `cpuTime`, `program` is the script that the process runs:
// the check, unless a test gives a stand-in for it.
export function check(body, pages = {}, unreadable = [], { cpuTime = false, timeout, program = script } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'check-readme-'));
  try {
    mkdirSync(join(dir, 'docs'));
    writeFileSync(join(dir, 'docs', 'guide.md'), '# Guide\n\n## Setup steps\n');
    for (const [path, text] of Object.entries(pages)) {
      mkdirSync(join(dir, dirname(path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    for (const path of unreadable) chmodSync(join(dir, path), 0o000);
    writeFileSync(join(dir, 'README.md'), HEAD + body);
    const args = ['--no-counts', join(dir, 'README.md')];
    if (!cpuTime) {
      const r = runInThread(script, args);
      return { status: r.status, stderr: r.stderr };
    }
    const r = spawnSync(process.execPath, ['--import', CPU_TIME, program, ...args], { encoding: 'utf8', timeout, stdio: ['pipe', 'pipe', 'pipe', 'pipe'] });
    const usec = r.output?.[3];
    return { status: r.status, signal: r.signal, stderr: r.stderr, cpuMs: /^\d+$/.test(usec) ? Number(usec) / 1000 : NaN };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// A page whose file name carries a date, linked from line 11 of the README,
// with the given text above its first H2 and a count of that day below it.
export const DATED_LINK = 'For the audit, see [docs/AUDIT-2026-06-03.md](docs/AUDIT-2026-06-03.md).\n';
export const datedPage = (intro) => ({
  'docs/AUDIT-2026-06-03.md': `# Audit\n\n${intro}\n## Counts\n\n| npm test total | 245 |\n`,
});
export const DATED = /^README: line 11: "docs\/AUDIT-2026-06-03\.md" is a dated page, so above its first H2 it must /m;
