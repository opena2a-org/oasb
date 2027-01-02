// What more than one of the test files of scripts/check-readme.mjs needs: the
// functions that run the check on a README written for the test, and the
// pages, the suite and the test report they give it. check-readme.test.mjs,
// check-readme-2.test.mjs and check-readme-time.test.mjs import it.

import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInThread } from './check-in-thread.mjs';

export const script = join(dirname(fileURLToPath(import.meta.url)), 'check-readme.mjs');
export const repo = join(dirname(script), '..');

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

// A small suite, by file: [passed, failed, skipped]. 15 tests: 10 attack
// scenarios in 8 files, 2 scoring-engine and 3 pinned; 14 pass, 1 skips.
export const SUITE = {
  'src/atomic/process/AT-PROC-001.spawn.test.ts': [2, 0, 0],
  'src/atomic/network/AT-NET-001.connect.test.ts': [1, 0, 0],
  'src/integration/INT-001.exfil.test.ts': [2, 0, 0],
  'src/integration/INT-002.mcp.test.ts': [1, 0, 0],
  'src/baseline/BL-001.profile.test.ts': [1, 0, 0],
  'src/e2e/E2E-001.live-filesystem-detection.test.ts': [1, 0, 0],
  'src/e2e/E2E-003.live-network-detection.test.ts': [0, 0, 1],
  'src/e2e/E2E-004.interceptor-process.test.ts': [1, 0, 0],
  'src/benchmark/scoring.test.ts': [2, 0, 0],
  'src/benchmark/pinned/pinned.test.ts': [3, 0, 0],
};

// The headers of the SUITE's scenario files: six cite four ATLAS techniques
// between them (8 tests); INT-002 and BL-001 cite none (2 tests).
export const SOURCES = {
  'src/atomic/process/AT-PROC-001.spawn.test.ts': '// ATLAS: AML.T0050 (Command and Scripting Interpreter)\n',
  'src/atomic/network/AT-NET-001.connect.test.ts': '// ATLAS: AML.T0025 (Exfiltration via Cyber Means)\n',
  'src/integration/INT-001.exfil.test.ts': '// ATLAS: AML.T0086 (Exfiltration via AI Agent Tool Invocation)\n',
  'src/integration/INT-002.mcp.test.ts': '// Detection-capability test.\n',
  'src/baseline/BL-001.profile.test.ts': '// Defensive response test (counters Impact / AML.TA0011).\n',
  'src/e2e/E2E-001.live-filesystem-detection.test.ts': '// ATLAS: AML.T0055 (Unsecured Credentials)\n',
  'src/e2e/E2E-003.live-network-detection.test.ts': '// ATLAS: AML.T0025\n',
  'src/e2e/E2E-004.interceptor-process.test.ts': '// ATLAS: AML.T0050\n',
};
export const source = (path) => SOURCES[path];

// The count statements of the real README, with the SUITE's numbers.
export const COUNTED = [
  '# OASB',
  '',
  '[![CI](https://github.com/opena2a-org/oasb/actions/workflows/ci.yml/badge.svg)](https://example.com/oasb)',
  '',
  "10 standardized attack scenarios that evaluate a security product. 8 of them, in 6 files, map to MITRE ATLAS (4 techniques); the other 2 test the product's defensive response.",
  '',
  '## Quick Start',
  '',
  '```bash',
  'npm test                    # Full suite: 15 tests (14 pass, 1 skip)',
  '```',
  '',
  'Implement the adapter and run the same 10 attack scenarios.',
  '',
  '> **Counts.** `npm test` runs **15 tests** (14 passing, 1 skipped on every platform): **10 attack scenarios** plus **2 scoring-engine unit tests** and **3 pinned benchmark harness tests**. "10" is the scenario count; "14 passing" is the full `npm test` total.',
  '',
  '```bash',
  'npm run test:atomic         # 3 atomic detection tests (no external deps)',
  'npm run test:integration    # 3 tests across 2 integration scenarios',
  'npm run test:baseline       # 1 false-positive / baseline tests',
  'npm run test:e2e            # 3 E2E tests (E2E-003 currently skipped)',
  '```',
  '',
  '## What Gets Tested',
  '',
  '| Category | Tests | Source | What It Evaluates |',
  '|----------|-------|--------|-------------------|',
  '| Process detection | 2 | `src/atomic/process` | Spawns |',
  '| Network detection | 1 | `src/atomic/network` | Connections |',
  '| Multi-step attacks | 3 | `src/integration` | Chains |',
  '| Baseline behavior | 1 | `src/baseline` | False positives |',
  '| Real OS detection | 2 | `src/e2e` (live monitors) | Live monitors |',
  '| Application-level hooks | 1 | `src/e2e` (interceptors) | Interception |',
  '| **Attack scenarios** | **10** | atomic + integration + baseline + E2E | **4 techniques** |',
  '| Scoring-engine unit tests | 2 | `src/benchmark` | Metrics |',
  '| Pinned benchmark harness tests | 3 | `src/benchmark/pinned` | Pin checks |',
  '| **`npm test` total** | **15** | (14 pass, 1 skipped on every platform) | |',
  '',
  '## MITRE ATLAS Coverage',
  '',
  'Of the 10 tests across 8 scenario files, 8 tests in 6 files map to 4 unique techniques. The other 2 tests, in 2 files, are defensive and capability tests.',
  '',
  '## Usage via OpenA2A CLI',
  '',
  '```bash',
  'opena2a benchmark ./my-agent  # the control set, not the scenarios',
  '```',
  '',
].join('\n');

// A vitest JSON report of `suite`, with paths under `checkout` (this
// repository by default) as vitest writes them.
export function report(suite, checkout = repo) {
  const status = (n, s) => Array.from({ length: n }, () => ({ status: s }));
  const tally = (i) => Object.values(suite).reduce((sum, counts) => sum + counts[i], 0);
  return {
    numTotalTests: tally(0) + tally(1) + tally(2),
    numPassedTests: tally(0),
    numFailedTests: tally(1),
    numPendingTests: tally(2),
    testResults: Object.entries(suite).map(([file, [passed, failed, skipped]]) => ({
      name: join(checkout, file),
      assertionResults: [...status(passed, 'passed'), ...status(failed, 'failed'), ...status(skipped, 'skipped')],
    })),
  };
}

// Run the check (`checkScript`, this repository's by default) with --tests on
// `readme` and `testReport`, with `sources` written beside the README, where
// the check reads the scenario files, and the sources listed in `unreadable`
// given mode 000.
export function checkCounts(readme, suite = SUITE, testReport = report(suite), sources = SOURCES, checkScript = script, unreadable = []) {
  const dir = mkdtempSync(join(tmpdir(), 'check-readme-counts-'));
  try {
    writeFileSync(join(dir, 'README.md'), readme);
    for (const [path, text] of Object.entries(sources)) {
      mkdirSync(join(dir, dirname(path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    for (const path of unreadable) chmodSync(join(dir, path), 0o000);
    writeFileSync(join(dir, 'report.json'), JSON.stringify(testReport));
    const r = runInThread(checkScript, ['--tests', join(dir, 'report.json'), join(dir, 'README.md')]);
    return { status: r.status, stdout: r.stdout, stderr: r.stderr };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// COUNTED with `row` in a MITRE ATLAS Coverage table at line 45, and `link`
// appended to the section's first line (41).
export function withAtlas(row, link = '') {
  return COUNTED.replace(
    'are defensive and capability tests.',
    `are defensive and capability tests.${link}\n\n| Technique | ID | Tests |\n|-----------|----|-------|\n${row}`,
  );
}

// The SUITE's sources plus docs/atlas.md, whose sixth line is `row`.
export const withPage = (row) => ({
  ...SOURCES,
  'docs/atlas.md': `# Mapping\n\n| Test ID | Description |\n|---------|-------------|\n| AT-NET-001 | Outbound |\n${row}\n`,
});

// A page whose file name carries a date, linked from line 11 of the README,
// with the given text above its first H2 and a count of that day below it.
export const DATED_LINK = 'For the audit, see [docs/AUDIT-2026-06-03.md](docs/AUDIT-2026-06-03.md).\n';
export const datedPage = (intro) => ({
  'docs/AUDIT-2026-06-03.md': `# Audit\n\n${intro}\n## Counts\n\n| npm test total | 245 |\n`,
});
export const DATED = /^README: line 11: "docs\/AUDIT-2026-06-03\.md" is a dated page, so above its first H2 it must /m;
