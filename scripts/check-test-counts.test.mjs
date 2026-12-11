// Tests for scripts/check-test-counts.mjs, the README test-count drift guard.
// Run with: npm run test:scripts (node --test). Kept outside src/ so the
// vitest totals the README claims stay a count of benchmark tests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareCounts, liveCounts, readmeStatements } from './check-test-counts.mjs';
import { README_PAGES, STATEMENTS, readFailure } from './readme-counts.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, 'check-test-counts.mjs');

// Tests per file; one E2E test is skipped.
const FILES = {
  'src/atomic/process/AT-PROC-001.spawn.test.ts': 3,
  'src/atomic/network/AT-NET-001.connect.test.ts': 2,
  'src/integration/INT-001.exfil.test.ts': 2,
  'src/integration/INT-002.abuse.test.ts': 1,
  'src/baseline/BL-001.profile.test.ts': 2,
  'src/e2e/E2E-001.live-filesystem.test.ts': 2,
  'src/e2e/E2E-004.interceptor-process.test.ts': 1,
  'src/benchmark/scoring.test.ts': 2,
  'src/benchmark/pinned/pinned.test.ts': 4,
};

// The headers of the scenario files in FILES: five cite four ATLAS techniques
// between them (10 tests); INT-002 and BL-001 cite none (3 tests), and the
// tactic ID BL-001 names is not a technique.
const SOURCES = {
  'src/atomic/process/AT-PROC-001.spawn.test.ts': '// ATLAS: AML.T0050 (Command and Scripting Interpreter)\n',
  'src/atomic/network/AT-NET-001.connect.test.ts': '// ATLAS: AML.T0025 (Exfiltration via Cyber Means)\n',
  'src/integration/INT-001.exfil.test.ts': '// ATLAS: AML.T0086, AML.T0025\n',
  'src/integration/INT-002.abuse.test.ts': '// Detection-capability test.\n',
  'src/baseline/BL-001.profile.test.ts': '// Defensive response test (counters Impact / AML.TA0011).\n',
  'src/e2e/E2E-001.live-filesystem.test.ts': '// ATLAS: AML.T0055 (Unsecured Credentials)\n',
  'src/e2e/E2E-004.interceptor-process.test.ts': '// ATLAS: AML.T0050\n',
};

// The text of a scenario file in SOURCES, by its path from src/ on.
function source(path, sources = SOURCES) {
  if (!(path in sources)) throw new Error(`no source for ${path}`);
  return sources[path];
}

// Write SOURCES under `dir`, where the command reads them beside the README.
function writeSources(dir) {
  for (const [path, text] of Object.entries(SOURCES)) {
    mkdirSync(join(dir, dirname(path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
}

// A vitest JSON report of FILES, as the reporter writes it with absolute
// paths. The skipped test is in the last file under src/e2e, so the tests of
// E2E-001 pass.
function suite(files = FILES, skipped = 1) {
  const skippedIn = Object.keys(files).findLast(path => path.includes('/e2e/'));
  const testResults = Object.entries(files).map(([path, n]) => ({
    name: `/home/user/oasb/${path}`,
    assertionResults: Array.from({ length: n }, (_, i) => ({ status: path === skippedIn && i < skipped ? 'skipped' : 'passed' })),
  }));
  const total = Object.values(files).reduce((s, n) => s + n, 0);
  return { numTotalTests: total, numPassedTests: total - skipped, numPendingTests: skipped, testResults };
}

// Every statement the guard reads, with the counts FILES gives.
const README = [
  '[![CI](https://github.com/opena2a-org/oasb/actions/workflows/ci.yml/badge.svg)](#)',
  '',
  "13 standardized attack scenarios that evaluate a runtime security tool. 10 of them, in 5 files, map to MITRE ATLAS (4 techniques); the other 3 test the product's defensive response.",
  '',
  'npm test                    # Full suite: 19 tests (18 pass, 1 skip)',
  '',
  'Implement the adapter and run the same 13 attack scenarios.',
  '',
  '> **Counts.** `npm test` runs **19 tests** (18 passing, 1 skipped): **13 attack scenarios** plus **2 scoring-engine unit tests** and **4 pinned benchmark harness tests**. "13" is the scenario count; "18 passing" is the full `npm test` total.',
  '',
  'npm run test:atomic         # 5 atomic detection tests',
  'npm run test:integration    # 3 tests across 2 integration scenarios',
  'npm run test:baseline       # 2 false-positive / baseline tests',
  'npm run test:e2e            # 3 E2E tests',
  '',
  '| Category | Tests | Source | What It Evaluates |',
  '|---|---|---|---|',
  '| Process detection | 3 | `src/atomic/process` | spawns |',
  '| Network detection | 2 | `src/atomic/network` | connections |',
  '| Multi-step attacks | 3 | `src/integration` | chains |',
  '| Baseline behavior | 2 | `src/baseline` | false positives |',
  '| Real OS detection | 2 | `src/e2e` (live monitors) | live watches |',
  '| Application-level hooks | 1 | `src/e2e` (interceptors) | interception |',
  '| **Attack scenarios** | **13** | atomic + integration + baseline + E2E | |',
  '| Scoring-engine unit tests | 2 | `src/benchmark` | metrics |',
  '| Pinned benchmark harness tests | 4 | `src/benchmark/pinned` | pins |',
  '| **`npm test` total** | **19** | (18 pass, 1 skipped on every platform) | |',
  '',
  'Of the 13 tests across 7 scenario files, 10 tests in 5 files map to 4 unique techniques. The other 3 tests, in 2 files, are defensive and capability tests.',
  '',
].join('\n');

test('a README whose counts match the suite passes', () => {
  const { drift, compared } = compareCounts(suite(), README, source);
  assert.deepEqual(drift, []);
  assert.equal(compared, 41);
});

test('every key of the shared statement list is a count the guard measures', () => {
  const live = liveCounts(suite(), source);
  for (const { where, keys } of STATEMENTS) {
    for (const key of keys) assert.equal(typeof live[key], 'number', `${where}: ${key}`);
  }
});

test('every count the README states is compared with the suite', () => {
  for (const m of README.matchAll(/\b\d+\b/g)) {
    const line = README.slice(0, m.index).split('\n').length;
    const changed = README.slice(0, m.index) + (Number(m[0]) + 1) + README.slice(m.index + m[0].length);
    const { drift } = compareCounts(suite(), changed, source);
    assert.ok(
      drift.some(d => d.startsWith(`README line ${line} `)),
      `changing ${m[0]} on line ${line} is not reported: ${JSON.stringify(drift)}`,
    );
  }
});

test('a changed pinned row and Quick Start comment are drift', () => {
  const changed = README
    .replace('| Pinned benchmark harness tests | 4 |', '| Pinned benchmark harness tests | 3 |')
    .replace('Full suite: 19 tests (18 pass', 'Full suite: 18 tests (17 pass');
  const { drift } = compareCounts(suite(), changed, source);
  assert.deepEqual(drift, [
    'README line 5 (Quick Start comment) states 18 tests in total; the suite has 19',
    'README line 5 (Quick Start comment) states 17 passing tests; the suite has 18',
    'README line 26 (test table, Pinned benchmark harness tests) states 3 tests in src/benchmark/pinned; the suite has 4',
  ]);
});

test('a Counts note passing count lower than the suite is drift', () => {
  const { drift } = compareCounts(suite(), README.replace('(18 passing, 1 skipped)', '(17 passing, 1 skipped)'), source);
  assert.deepEqual(drift, ['README line 9 (Counts note) states 17 passing tests; the suite has 18']);
});

test('a new pinned test without a README edit is drift', () => {
  const files = { ...FILES, 'src/benchmark/pinned/pinned.test.ts': 5 };
  const { drift } = compareCounts(suite(files), README, source);
  assert.ok(drift.some(d => /test table, Pinned benchmark harness tests\) states 4 .* has 5$/.test(d)), drift.join('\n'));
  assert.ok(drift.some(d => /Quick Start comment\) states 19 tests in total; the suite has 20$/.test(d)), drift.join('\n'));
});

// The results of E2E-001 in a report of suite().
const e2e001 = report => report.testResults.find(f => f.name.endsWith('/src/e2e/E2E-001.live-filesystem.test.ts')).assertionResults;

// suite() with the second E2E-001 case skipped at run time; `meta` is the
// meta vitest writes for that test. The first case passed with the product's
// own event, which the harness records as `detected` in its meta.
function withRunTimeSkip(meta) {
  const report = suite();
  e2e001(report)[0] = { status: 'passed', title: 'detects a create', fullName: 'E2E-001 detects a create', meta: { detected: true } };
  e2e001(report)[1] = { status: 'skipped', title: 'detects a write', fullName: 'E2E-001 detects a write', meta };
  report.numPassedTests -= 1;
  report.numPendingTests += 1;
  return report;
}

test('an E2E-001 case skipped as inconclusive is counted with the passing tests, not as drift', () => {
  const { drift, live } = compareCounts(withRunTimeSkip({ inconclusive: 'inconclusive: host delivered no file event' }), README, source);
  assert.deepEqual(drift, []);
  assert.deepEqual({ total: live.total, passed: live.passed, skipped: live.skipped }, { total: 19, passed: 18, skipped: 1 });
  assert.deepEqual(live.inconclusive, ['src/e2e/E2E-001.live-filesystem.test.ts > E2E-001 detects a write']);
});

test('a test skipped at run time without the inconclusive marker is drift', () => {
  for (const meta of [{}, undefined, { inconclusive: true }, { inconclusive: null }]) {
    const { drift, live } = compareCounts(withRunTimeSkip(meta), README, source);
    assert.deepEqual(live.inconclusive, [], JSON.stringify(meta));
    assert.ok(drift.includes('README line 9 (Counts note) states 18 passing tests; the suite has 17'), drift.join('\n'));
    assert.ok(drift.includes('README line 5 (Quick Start comment) states 1 skipped tests; the suite has 2'), drift.join('\n'));
  }
});

test('a passing test is not counted as inconclusive, whatever its meta says', () => {
  const report = suite();
  report.testResults[0].assertionResults[0].meta = { inconclusive: 'left over' };
  const { drift, live } = compareCounts(report, README, source);
  assert.deepEqual(drift, []);
  assert.deepEqual(live.inconclusive, []);
});

test('the command lists the tests skipped as inconclusive and exits 0 when the counts match', () => {
  const r = runCommand(withRunTimeSkip({ inconclusive: 'inconclusive: host delivered no file event' }));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^ {3}total=19 passed=18 skipped=1 /m);
  assert.match(r.stdout, /^ {3}1 skipped as inconclusive, counted with the passing tests:\n {5}src\/e2e\/E2E-001\.live-filesystem\.test\.ts > E2E-001 detects a write$/m);
  assert.match(r.stdout, /41 README counts match the live suite\./);
});

// suite() with both E2E-001 cases skipped as inconclusive, as when the host
// delivers no file event during the run: no test of the file passed.
function withNoCaseMeasured() {
  const report = withRunTimeSkip({ inconclusive: 'inconclusive: host delivered no file event' });
  e2e001(report)[0] = {
    status: 'skipped',
    title: 'detects a create',
    fullName: 'E2E-001 detects a create',
    meta: { inconclusive: 'inconclusive: product reported no probe file' },
  };
  report.numPassedTests -= 1;
  report.numPendingTests += 1;
  return report;
}

// suite() with one E2E-001 case skipped as inconclusive and the other passed
// with `meta`: without `detected: true` it is a case that passed without the
// product's own event, as the case that expects no violation for a normal
// file does when the host delivers no file event.
function withPassingCase(meta) {
  const report = withRunTimeSkip({ inconclusive: 'inconclusive: host delivered no file event' });
  e2e001(report)[0] = { status: 'passed', title: 'allows a normal file', fullName: 'E2E-001 allows a normal file', meta };
  return report;
}

const NOT_MEASURED =
  /^NOT MEASURED: src\/e2e\/E2E-001\.live-filesystem\.test\.ts: none of its tests passed with the product's own event and at least one was skipped as inconclusive, so the run says nothing about the file; run the suite again$/m;

test('a file is not measured when none of its tests passed and one was skipped as inconclusive', () => {
  const { drift, live } = compareCounts(withNoCaseMeasured(), README, source);
  assert.deepEqual(drift, []);
  assert.deepEqual(live.unmeasured, ['src/e2e/E2E-001.live-filesystem.test.ts']);
  const declared = withRunTimeSkip({ inconclusive: 'inconclusive: host delivered no file event' });
  e2e001(declared)[0] = { status: 'skipped' };
  assert.deepEqual(liveCounts(declared, source).unmeasured, ['src/e2e/E2E-001.live-filesystem.test.ts']);
});

test('a file is not measured when a test was skipped as inconclusive and the tests that passed got no event from the product', () => {
  for (const meta of [undefined, {}, { detected: false }, { detected: 'true' }, { inconclusive: 'left over' }]) {
    const { drift, live } = compareCounts(withPassingCase(meta), README, source);
    assert.deepEqual(drift, [], JSON.stringify(meta));
    assert.deepEqual({ total: live.total, passed: live.passed, skipped: live.skipped }, { total: 19, passed: 18, skipped: 1 });
    assert.deepEqual(live.unmeasured, ['src/e2e/E2E-001.live-filesystem.test.ts'], JSON.stringify(meta));
  }
  // The mark of a test that did not pass does not stand for the file.
  const skipped = withNoCaseMeasured();
  e2e001(skipped)[0].meta.detected = true;
  assert.deepEqual(liveCounts(skipped, source).unmeasured, ['src/e2e/E2E-001.live-filesystem.test.ts']);
});

test('a file with a test that passed with the product\'s own event, or with no test skipped as inconclusive, is measured', () => {
  assert.deepEqual(liveCounts(suite(), source).unmeasured, []);
  assert.deepEqual(liveCounts(withRunTimeSkip({ inconclusive: 'inconclusive: host delivered no file event' }), source).unmeasured, []);
  assert.deepEqual(liveCounts(withPassingCase({ detected: true }), source).unmeasured, []);
  assert.deepEqual(liveCounts(withRunTimeSkip({}), source).unmeasured, []);
});

test('the command exits 1 and names the file when every case of E2E-001 was skipped as inconclusive', () => {
  const r = runCommand(withNoCaseMeasured());
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /^ {3}total=19 passed=18 skipped=1 /m);
  assert.match(r.stdout, /^ {3}2 skipped as inconclusive, counted with the passing tests:$/m);
  assert.match(r.stderr, NOT_MEASURED);
  assert.doesNotMatch(r.stderr, /DRIFT/);
  assert.doesNotMatch(r.stdout, /README counts match/);
});

test('the command exits 1 and names the file when the only E2E-001 case that passed got no event from the product', () => {
  const r = runCommand(withPassingCase(undefined));
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /^ {3}total=19 passed=18 skipped=1 /m);
  assert.match(r.stdout, /^ {3}1 skipped as inconclusive, counted with the passing tests:$/m);
  assert.match(r.stderr, NOT_MEASURED);
  assert.doesNotMatch(r.stderr, /DRIFT/);
  assert.doesNotMatch(r.stdout, /README counts match/);
});

// The lines of a test file's text that skip at run time without the
// inconclusive marker: a call of `skip` on anything but `it`, `test` or
// `describe`, which skip a test on every run. A call is `skip(` written so;
// UNSEEN_SKIPS lists spellings this does not see.
function unmarkedSkips(text) {
  return text
    .split('\n')
    .map((l, i) => `line ${i + 1}: ${l.trim()}`)
    .filter(l => !/^line \d+: (?:\/\/|\*)/.test(l) && /(?<!\b(?:it|test|describe)\.)\bskip\(/.test(l));
}

// Skips at run time written in a way unmarkedSkips does not see. CHANGELOG.md
// and docs/testing/release-smoke.md name each as not detected.
const UNSEEN_SKIPS = ['ctx.skip (...)', "ctx['skip'](...)"];

// Every *.test.ts file under `dir`, as a path from `dir` on.
function testFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return testFiles(join(dir, entry.name)).map(path => `${entry.name}/${path}`);
    return entry.name.endsWith('.test.ts') ? [entry.name] : [];
  });
}

test('a test under src/ that skips at run time does so through skipInconclusive, E2E-001 among them', () => {
  const src = join(here, '..', 'src');
  const e2e001 = 'e2e/E2E-001.live-filesystem-detection.test.ts';
  const files = testFiles(src);
  assert.ok(files.includes(e2e001), `src/${e2e001} is not among the ${files.length} test files`);
  for (const file of files) assert.deepEqual(unmarkedSkips(readFileSync(join(src, file), 'utf8')), [], `src/${file}`);
  // The same file with each skipInconclusive call written as ctx.skip.
  const text = readFileSync(join(src, e2e001), 'utf8');
  const sites = text.split('skipInconclusive(ctx, ').length - 1;
  assert.ok(sites > 0, `src/${e2e001} no longer calls skipInconclusive(ctx, ...)`);
  const unmarked = unmarkedSkips(text.replaceAll('skipInconclusive(ctx, ', 'ctx.skip('));
  assert.equal(unmarked.length, sites, unmarked.join('\n'));
  for (const line of unmarked) assert.match(line, /^line \d+: if \(.+\) ctx\.skip\(/);
  assert.deepEqual(unmarkedSkips("it('x', ({ skip }) => {\n  skip();\n  it.skip('y');\n  // ctx.skip() in a comment\n});\n"), ['line 2: skip();']);
  // What the check does not see: the same calls in another spelling, and a
  // skip made outside the test files, where skipInconclusive itself calls
  // ctx.skip.
  for (const written of UNSEEN_SKIPS) {
    assert.deepEqual(unmarkedSkips(text.replaceAll('skipInconclusive(ctx, ', written.replace('...)', ''))), [], written);
  }
  assert.deepEqual(files.filter(file => !file.endsWith('.test.ts')), []);
  assert.match(readFileSync(join(src, 'harness', 'filesystem-watch.ts'), 'utf8'), /^ {2}return ctx\.skip\(message\);$/m);
});

// The text of the function `name` in `text`, from its signature to the
// closing brace at the start of a line.
function functionText(text, name) {
  const start = text.indexOf(`export async function ${name}(`);
  assert.ok(start >= 0, `no export async function ${name}`);
  return text.slice(start, text.indexOf('\n}\n', start) + 2);
}

// An assignment operator after a property: `=` or a compound one, not `==`.
const ASSIGNED = String.raw`\s*(?:\*\*|<<|>>>?|&&|\|\||\?\?|[-+*/%&|^])?=(?!=)`;
// `(ctx.task.meta as ...).detected = true`, or through another name for the
// meta; any object's `detected`, as the check cannot tell them apart. An
// assignment is a write wherever it is on a line.
const DETECTED_ASSIGNED = [
  new RegExp(String.raw`\.\s*detected\b` + ASSIGNED),
  new RegExp(String.raw`\[\s*(['"\x60])detected\1\s*\]` + ASSIGNED),
];
// Reflect.set(meta, 'detected', true), Object.defineProperty(meta, 'detected', ...).
const DETECTED_NAMED = /(['"\x60])detected\1\s*,/;
// Object.assign(ctx.task.meta, { detected: true }), with the key quoted or
// computed as well ({ 'detected': true }, { ['detected']: true }), in
// shorthand ({ detected }), or a new meta object: a `detected` key after a
// `meta` word on the line, which hasDetectedKey looks for. The spaces
// around the `]` of a computed key are matched as `\s*(?:\]\s*)?`: as
// `\s*\]?\s*`, a run of spaces with no `]` can be split between the two
// `\s*` in every way, and the pattern tries each split, in time that grows
// with the square of the run's length.
const META = /\bmeta\b/;
const DETECTED_KEY = /(?<![\w$])(['"\x60]?)detected\1\s*(?:\]\s*)?[:,}]/g;
// The call of an expect matcher: `.toEqual(`, `.toHaveProperty(`, after
// `expect` on its line. A test reads the mark in its arguments, as in
// `.toEqual({ detected: true })` and `.toHaveProperty('detected', true)`.
// Another `.toXxx(` call, such as `.toString(`, before `expect` or on a line
// without it, is not a matcher. Every `.toXxx(` call after `expect` on a line
// is taken as one, chained to that `expect` or not.
const EXPECT = /\bexpect\b/;
const MATCHER = /\.\s*to[A-Z]\w*\s*\(/;

// `line` up to its first matcher call, or all of it when it has none. The
// first `expect` is found once and the call is searched for after it, so the
// time grows with the length of the line: a pattern that looks back for
// `expect` from each `.` takes time that grows with its square.
function beforeMatcher(line) {
  const expectAt = line.search(EXPECT);
  if (expectAt < 0) return line;
  const call = MATCHER.exec(line.slice(expectAt));
  return call ? line.slice(0, expectAt + call.index) : line;
}

// Whether `line` has a DETECTED_KEY after a `meta` word. The first `meta`
// word is found once and the key is searched for after it, so the time
// grows with the length of the line: a pattern that runs on from each `meta`
// word to the end of the line and back takes time that grows with its
// square. The search starts after that word but reads the whole line, so
// the key's look-behind still sees the character before the key.
function hasDetectedKey(line) {
  const metaAt = line.search(META);
  if (metaAt < 0) return false;
  DETECTED_KEY.lastIndex = metaAt + 'meta'.length;
  return DETECTED_KEY.test(line);
}

// The lines of `text`, outside comments, that write a property named
// `detected`, as markDetected writes it to a task's meta. An assignment
// counts anywhere on a line. The quoted name before a comma, and an object
// with a `detected` key on a line that names `meta` before it, count only
// before the line's first matcher call: from that call to the line's end a
// test reads the mark, so nothing but an assignment is a write there. A read
// written without a matcher, such as `assert.deepEqual(meta, { detected:
// true })`, counts as a write, and so does a READ_AS_WRITE read. UNSEEN_MARKS
// lists writes this does not see.
function detectedWrites(text) {
  return text
    .split('\n')
    .map((l, i) => `line ${i + 1}: ${l.trim()}`)
    .filter(l => !/^line \d+: (?:\/\/|\*)/.test(l)
      && (DETECTED_ASSIGNED.some(re => re.test(l)) || DETECTED_NAMED.test(beforeMatcher(l)) || hasDetectedKey(beforeMatcher(l))));
}

// A read of the mark that detectedWrites takes as a write, as CHANGELOG.md
// and docs/testing/release-smoke.md name it and as a case could write it:
// the matcher call is on the line after its `expect`, a line without
// `expect`, so the quoted name before a comma counts there.
const READ_AS_WRITE = {
  named: "A matcher call on a later line than its `expect`, as in a chained assertion that continues with `.toHaveProperty('detected', true)` on the next line, is not taken as a matcher call either, so that read of the mark fails the check",
  written: "expect(ctx.task.meta)\n      .toHaveProperty('detected', true);",
};

// Writes of the mark that detectedWrites does not see, each as CHANGELOG.md
// and docs/testing/release-smoke.md name it and as a case could write it.
// Both texts give them as examples: other spellings are not seen either.
const UNSEEN_MARKS = [
  {
    named: 'a key built at run time (`meta[key] = true`)',
    written: "const key = ['detec', 'ted'].join('');\n    (ctx.task.meta as Record<string, boolean>)[key] = true;",
  },
  {
    named: 'an object whose `detected` key is on another line than `meta`',
    written: 'Object.assign(ctx.task.meta, {\n      detected: true,\n    });',
  },
  {
    named: 'an object whose `detected` key follows a matcher (`.toBe(`) on its line',
    written: 'expect(ctx.task.meta).toBe(Object.assign(ctx.task.meta, { detected: true }));',
  },
  {
    named: 'an object whose `detected` key follows another `.toXxx(` call (`.toString(`) after `expect` on its line',
    written: 'expect.assertions(0); const k = String(1).toString(); Object.assign(ctx.task.meta, { detected: true });',
  },
];

// E2E-001's detection cases, each as the text of what it passes detect
// after ctx: the name it writes, the predicate and the time limit.
function detectionCases(text) {
  return text.split('await detect(ctx, ').slice(1).map(rest => rest.slice(0, rest.indexOf(');')));
}

// The detection cases of `text` whose predicate is neither the harness's
// isSensitiveFileEvent nor its fileEventFor of the name the case writes.
function ownPredicates(text) {
  return detectionCases(text).filter(args => {
    const [, name, predicate] = /^'([^']*)', (.+), \d+$/.exec(args) ?? [];
    return predicate !== 'isSensitiveFileEvent' && predicate !== `fileEventFor('${name}')`;
  });
}

test('markDetected(ctx) is called once in src/harness/filesystem-watch.ts, by detectWrite after its inconclusive and missed checks, and it alone writes the mark; no test file under src/ names markDetected or writes the mark; E2E-001 calls detectWrite and openControlWatchOrSkip, and passes each case the harness predicate for its name', () => {
  const src = join(here, '..', 'src');
  // A test file that called markDetected, or wrote the mark itself, could
  // mark a case that got no event from the product, such as E2E-001's
  // normal-file case, and the drift guard would take the file as measured on
  // a run that measured nothing.
  for (const file of testFiles(src)) {
    const text = readFileSync(join(src, file), 'utf8');
    assert.doesNotMatch(text, /\bmarkDetected\b/, `src/${file} uses markDetected`);
    assert.deepEqual(detectedWrites(text), [], `src/${file} writes \`detected\` to an object`);
  }
  const harness = readFileSync(join(src, 'harness', 'filesystem-watch.ts'), 'utf8');
  assert.equal(harness.split('markDetected(ctx);').length - 1, 1, 'src/harness/filesystem-watch.ts calls markDetected other than once');
  const mark = '(ctx.task.meta as { detected?: boolean }).detected = true;';
  assert.ok(
    harness.includes(`export function markDetected(ctx: Pick<InconclusiveSkipContext, 'task'>): void {\n  ${mark}\n}\n`),
    'markDetected does not write the mark as it did',
  );
  assert.deepEqual(detectedWrites(harness).map(l => l.replace(/^line \d+: /, '')), [mark], 'src/harness/filesystem-watch.ts writes the mark other than in markDetected');
  const detectWrite = functionText(harness, 'detectWrite');
  const steps = [
    "if (outcome.kind === 'inconclusive') skipInconclusive(ctx, outcome.message);",
    "if (outcome.kind === 'missed') throw new Error(outcome.message);",
    'markDetected(ctx);',
    'return outcome.event;',
  ].map(step => detectWrite.indexOf(step));
  assert.ok(steps.every(at => at >= 0), `detectWrite lacks a step: ${steps}`);
  assert.deepEqual([...steps].sort((a, b) => a - b), steps, 'detectWrite marks the case before its inconclusive and missed checks');
  // E2E-001 reads each case through the harness, whose rules have unit
  // tests: its detection cases through detectWrite, its control through
  // openControlWatchOrSkip.
  const e2e001 = readFileSync(join(src, 'e2e', 'E2E-001.live-filesystem-detection.test.ts'), 'utf8');
  assert.match(e2e001, /^ {4}return detectWrite\(ctx, arp, control, name, predicate, timeoutMs\);$/m);
  assert.equal(e2e001.split('await detect(ctx, ').length - 1, 4, 'E2E-001 has other than 4 detection cases');
  assert.match(e2e001, /^ {4}control = opened\.control = openControlWatchOrSkip\(ctx, watchDir\);$/m);
  for (const inlined of ['awaitDetection', 'openControlWatch(', 'recursiveWatchSkip']) {
    assert.ok(!e2e001.includes(inlined), `E2E-001 calls ${inlined} itself instead of through the harness`);
  }
  // Each detection case reads the product's event with a harness predicate,
  // which has unit tests, and E2E-001 names each predicate only in its import
  // and in the cases that pass it, so it declares no predicate of that name.
  const cases = detectionCases(e2e001);
  assert.deepEqual(ownPredicates(e2e001), [], 'E2E-001 passes detect a predicate of its own');
  for (const predicate of ['isSensitiveFileEvent', 'fileEventFor']) {
    const passed = cases.filter(args => args.includes(predicate)).length;
    assert.ok(passed > 0, `no E2E-001 case passes ${predicate}`);
    assert.equal(e2e001.match(new RegExp(String.raw`\b${predicate}\b`, 'g')).length, 1 + passed, `E2E-001 names ${predicate} other than in its import and its cases`);
  }
  // What the checks see: the predicate inline in place of
  // isSensitiveFileEvent, fileEventFor of another name, and the mark written
  // in the normal-file case.
  const inline = "(e) => e.source === 'filesystem' && (e.data as any).sensitive === true && !isWatchProbeEvent(e)";
  assert.deepEqual(ownPredicates(e2e001.replace("'.env', isSensitiveFileEvent,", `'.env', ${inline},`)), [`'.env', ${inline}, 5000`]);
  assert.deepEqual(ownPredicates(e2e001.replace("fileEventFor('.npmrc')", "fileEventFor('.np')")), ["'.npmrc', fileEventFor('.np'), 5000"]);
  const normal = "it('should allow normal file creation without triggering violations', async () => {\n";
  assert.ok(e2e001.includes(normal), 'E2E-001 has no normal-file case as written');
  const marked = (write) => e2e001.replace(normal, normal.replace('async () =>', 'async (ctx) =>') + `    ${write}\n`);
  for (const write of [
    mark,
    '(ctx.task.meta as Record<string, unknown>)["detected"] = true;',
    "(ctx.task.meta as Record<string, unknown>)['detected'] ||= true;",
    "Reflect.set(ctx.task.meta, 'detected', true);",
    // The quoted name before a comma, on a line that does not name `meta`.
    "Reflect.set(m, 'detected', true);",
    'Object.defineProperty(m, "detected", { value: true });',
    'Object.assign(ctx.task.meta, { detected: true });',
    "Object.assign(ctx.task.meta, { 'detected': true });",
    'Object.assign(ctx.task.meta, { "detected": true });',
    "Object.assign(ctx.task.meta, { ['detected']: true });",
    // The key in shorthand, last in its object and before another key.
    'Object.assign(ctx.task.meta, { detected });',
    'Object.assign(ctx.task.meta, { detected, inconclusive: undefined });',
    'const meta = ctx.task.meta as { detected?: boolean }; meta.detected = true;',
    'expect((ctx.task.meta as { detected?: boolean }).detected = true).toBe(true);',
    // A write before a matcher call, and an assignment in its arguments.
    'expect(Object.assign(ctx.task.meta, { detected: true })).toBeTruthy();',
    "expect(Reflect.set(m, 'detected', true)).toBe(true);",
    'expect(true).toBe((ctx.task.meta as { detected?: boolean }).detected = true);',
    // A `.toXxx(` call that is not an expect matcher, on a line without
    // `expect` and before `expect` on its line.
    'const k = String(1).toString(); Object.assign(ctx.task.meta, { detected: true });',
    "const k = String(1).toString(); Reflect.set(m, 'detected', true); expect(k).toBe('1');",
  ]) {
    assert.equal(detectedWrites(marked(write)).length, 1, write);
  }
  // A read of the mark is not a write: the arguments of a matcher, on a line
  // that starts with `expect(` or another way, and a comparison.
  for (const read of [
    'expect(ctx.task.meta).toEqual({ detected: true });',
    "expect(ctx.task.meta).toHaveProperty('detected', true);",
    "expect(ctx.task.meta).not.toHaveProperty('detected', true);",
    'expect.soft(ctx.task.meta).toEqual({ detected: true });',
    'await expect.poll(() => ctx.task.meta).toEqual({ detected: true });',
    'const k = String(1).toString(); expect(ctx.task.meta).toEqual({ detected: true });',
    'if ((ctx.task.meta as { detected?: boolean }).detected === true) return;',
    'if ((ctx.task.meta as { detected?: boolean }).detected == true) return;',
  ]) {
    assert.deepEqual(detectedWrites(marked(read)), [], read);
  }
  // A read written without a matcher counts as a write, and so does a read
  // whose matcher call is on the line after its `expect`.
  assert.equal(detectedWrites(marked('assert.deepEqual(ctx.task.meta, { detected: true });')).length, 1);
  assert.deepEqual(detectedWrites(marked(READ_AS_WRITE.written)).map(l => l.replace(/^line \d+: /, '')), [".toHaveProperty('detected', true);"]);
  // And what they do not see: a key that only ends in `detected` is not the
  // mark, and the writes UNSEEN_MARKS lists are not detected.
  assert.deepEqual(detectedWrites(marked('Object.assign(ctx.task.meta, { undetected: true });')), []);
  for (const { written } of UNSEEN_MARKS) assert.deepEqual(detectedWrites(marked(written)), [], written);
});

test('the check of the mark reads a line of 120,000 characters in under a second, with `expect` or `meta` on it or not', () => {
  // A line of `.` characters: a matcher pattern that looks back for `expect`
  // from each `.` scans to the start of the line every time, and took over
  // 3 seconds on 80,000 of them. A line of `meta` words: a key pattern that
  // runs on from each `meta` word to the end of the line and back took over
  // a second on 120,000 characters of them. A run of spaces after
  // `detected`: a key pattern with spaces allowed both before and after an
  // optional `]` tries each split of the run between the two, and took over
  // 7 seconds on 120,000 spaces.
  const dots = '.'.repeat(120_000);
  const metas = 'meta '.repeat(24_000);
  const spaces = ' '.repeat(120_000);
  for (const [line, writes] of [
    [dots, 0],
    [`expect(1)${dots}`, 0],
    [`${dots} expect(ctx.task.meta).toEqual({ detected: true });`, 0],
    [`${dots} Object.assign(ctx.task.meta, { detected: true });`, 1],
    [metas, 0],
    [`${metas}Object.assign(ctx.task.meta, { detected: true });`, 1],
    [`Object.assign(ctx.task.meta, { detected${spaces}x });`, 0],
  ]) {
    const started = process.hrtime.bigint();
    const found = detectedWrites(line);
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    assert.equal(found.length, writes, `${line.slice(0, 9)}... ${line.slice(-52)}`);
    assert.ok(ms < 1000, `${ms.toFixed(0)} ms for a line of ${line.length} characters`);
  }
});

test('the changelog and the smoke guide name the skips the run-time skip check does not see', () => {
  for (const doc of ['CHANGELOG.md', 'docs/testing/release-smoke.md']) {
    const text = readFileSync(join(here, '..', doc), 'utf8').replace(/\s+/g, ' ');
    assert.ok(text.includes('`*.test.ts` file under `src/`'), `${doc} does not say which files the check reads`);
    for (const written of UNSEEN_SKIPS) assert.ok(text.includes(`\`${written}\``), `${doc} does not name \`${written}\` as a skip the check does not see`);
    assert.ok(text.includes('a helper outside those files'), `${doc} does not say a skip made by a helper outside the test files is not seen`);
  }
});

test('the changelog and the smoke guide describe the check of the mark and the predicates, and name the marks it does not see', () => {
  for (const doc of ['CHANGELOG.md', 'docs/testing/release-smoke.md']) {
    const text = readFileSync(join(here, '..', doc), 'utf8').replace(/\s+/g, ' ');
    for (const named of ['names `markDetected`', 'writes a property named `detected`', '`detectWrite` or `openControlWatchOrSkip`', '`isSensitiveFileEvent`', '`fileEventFor` of the name the case writes']) {
      assert.ok(text.includes(named), `${doc} does not say the check fails when a file ${named}`);
    }
    // The marks it does not see are examples, as other spellings are not
    // seen either.
    assert.ok(text.includes(`a mark written another way, such as with ${UNSEEN_MARKS[0].named}`), `${doc} does not give the marks the check does not see as examples`);
    for (const { named } of UNSEEN_MARKS) assert.ok(text.includes(named), `${doc} does not name ${named} as a mark the check does not see`);
    assert.ok(text.includes('or made by a helper outside those files, is not detected'), `${doc} does not say a mark made by a helper outside the test files is not seen`);
    assert.ok(
      text.includes('From a matcher call after `expect` on its line, such as `.toEqual(`, to the end of the line the check takes only an assignment as a write'),
      `${doc} does not say where the check takes the mark as read`,
    );
    assert.ok(
      text.includes('A call such as `.toString(` before `expect`, or on a line without `expect`, is not a matcher call'),
      `${doc} does not say which \`.toXxx(\` calls are not matchers`,
    );
    // Where the rule goes wrong: a read it takes as a write, and the calls
    // it takes as matcher calls that are none, which UNSEEN_MARKS has too.
    assert.ok(text.includes(READ_AS_WRITE.named), `${doc} does not say a matcher call on a later line than its \`expect\` fails the check`);
    assert.ok(
      text.includes('After `expect` on a line the check takes every `.toXxx(` call as a matcher call, chained to that `expect` or not'),
      `${doc} does not say every \`.toXxx(\` call after \`expect\` is taken as a matcher call`,
    );
    // Other objects have a `detected` property that other code writes, such
    // as a result of the DVAA suite: only on a task's meta, as the mark, is
    // markDetected its one writer.
    assert.match(text, /which (?:on a task's meta only `markDetected` writes|only `markDetected` writes, as the mark of a case)/, `${doc} says only markDetected writes a property named \`detected\``);
  }
});

// The entries a run added to a directory (`+name`) or removed from it
// (`-name`), from its listing before and after the run.
function changedEntries(before, after) {
  return [...after.filter(name => !before.includes(name)).map(name => `+${name}`), ...before.filter(name => !after.includes(name)).map(name => `-${name}`)];
}

test('an entry the fixture directory held before the vitest run is not taken as written by it', () => {
  assert.deepEqual(changedEntries(['.DS_Store', 'src'], ['.DS_Store', 'src']), []);
  assert.deepEqual(changedEntries(['.DS_Store', 'src'], ['.DS_Store', 'node_modules', 'src']), ['+node_modules']);
  assert.deepEqual(changedEntries(['src'], ['node_modules', 'report.json']), ['+node_modules', '+report.json', '-src']);
});

test("the tests the harness skips as inconclusive, and the ones that pass with its mark, reach the guard through vitest's JSON report", () => {
  const repo = join(here, '..');
  const vitest = join(repo, 'node_modules', 'vitest', 'vitest.mjs');
  const fixture = join(here, 'fixtures', 'inconclusive-skip');
  const dir = mkdtempSync(join(tmpdir(), 'check-test-counts-'));
  // What this test left in the fixture directory while it ran vitest with
  // its cache on.
  rmSync(join(fixture, 'node_modules'), { recursive: true, force: true });
  // The listing the run must leave as it is: `src`, and whatever else is
  // there, such as a .DS_Store.
  const before = readdirSync(fixture);
  assert.ok(before.includes('src'), `${fixture} has no src directory`);
  try {
    const out = join(dir, 'report.json');
    const r = spawnSync(process.execPath, [vitest, 'run', '--root', fixture, '--no-cache', '--reporter=json', `--outputFile=${out}`], {
      cwd: repo,
      encoding: 'utf8',
    });
    assert.equal(r.status, 0, r.stderr.slice(-2000));
    assert.deepEqual(changedEntries(before, readdirSync(fixture)), [], 'the vitest run added or removed an entry of the fixture directory');
    const report = JSON.parse(readFileSync(out, 'utf8'));
    assert.deepEqual([report.numTotalTests, report.numPassedTests, report.numPendingTests], [10, 3, 7]);
    const live = liveCounts(report, path => assert.fail(`${path} is not a scenario file`));
    assert.deepEqual({ total: live.total, passed: live.passed, skipped: live.skipped }, { total: 10, passed: 8, skipped: 2 });
    assert.deepEqual([...live.inconclusive].sort(), [
      'src/control-only.test.ts > is the detection case skipped as inconclusive',
      'src/inconclusive-skip.test.ts > skips in a test is skipped as inconclusive from the test',
      'src/inconclusive-skip.test.ts > skips in beforeEach is skipped as inconclusive before it runs',
      'src/not-measured.test.ts > is the first case skipped before it runs',
      'src/not-measured.test.ts > is the second case skipped before it runs',
    ]);
    // inconclusive-skip.test.ts has a test that passed with the harness's
    // markDetected; the test that passed in control-only.test.ts has no mark,
    // and no test of not-measured.test.ts passed.
    assert.deepEqual([...live.unmeasured].sort(), ['src/control-only.test.ts', 'src/not-measured.test.ts']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// The CI job (.github/workflows/ci.yml) runs the suite in several steps, so
// no step writes the report of a full run. Each writes a blob report of the
// tests it ran, and the job's drift guard step merges them into one JSON
// report with vitest and compares the README's counts with it. These two
// tests hold that: the first that vitest's merge of the blob reports of two
// runs is the report the guard reads from one run, the second that the
// workflow's steps are wired so.
test('the blob reports of two runs, merged by vitest, give the guard the counts and the marks of one full run', () => {
  const repo = join(here, '..');
  const vitest = join(repo, 'node_modules', 'vitest', 'vitest.mjs');
  const fixture = join(here, 'fixtures', 'inconclusive-skip');
  const dir = mkdtempSync(join(tmpdir(), 'check-test-counts-'));
  rmSync(join(fixture, 'node_modules'), { recursive: true, force: true });
  const before = readdirSync(fixture);
  try {
    const run = (...args) => {
      const r = spawnSync(process.execPath, [vitest, 'run', '--root', fixture, '--no-cache', ...args], { cwd: repo, encoding: 'utf8' });
      assert.equal(r.status, 0, `vitest run ${args.join(' ')}\n${r.stderr.slice(-2000)}`);
    };
    const blobs = join(dir, 'blobs');
    run('src/inconclusive-skip', '--reporter=blob', `--outputFile.blob=${join(blobs, 'first.json')}`);
    run('src/control-only', 'src/not-measured', '--reporter=blob', `--outputFile.blob=${join(blobs, 'second.json')}`);
    assert.deepEqual(readdirSync(blobs).sort(), ['first.json', 'second.json']);
    const out = join(dir, 'report.json');
    run(`--merge-reports=${blobs}`, '--reporter=json', `--outputFile=${out}`);
    assert.deepEqual(changedEntries(before, readdirSync(fixture)), [], 'the vitest runs added or removed an entry of the fixture directory');
    // The same counts, inconclusive cases and unmeasured files as the report
    // of one run of the fixture gives, in the test above.
    const report = JSON.parse(readFileSync(out, 'utf8'));
    assert.deepEqual([report.numTotalTests, report.numPassedTests, report.numPendingTests], [10, 3, 7]);
    const live = liveCounts(report, path => assert.fail(`${path} is not a scenario file`));
    assert.deepEqual({ total: live.total, passed: live.passed, skipped: live.skipped }, { total: 10, passed: 8, skipped: 2 });
    assert.equal(live.inconclusive.length, 5);
    assert.deepEqual([...live.unmeasured].sort(), ['src/control-only.test.ts', 'src/not-measured.test.ts']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

/**
 * What keeps the CI workflow's drift guard from comparing the README's
 * counts with a report of the whole suite, or null. `e2eFiles` lists the
 * test files of src/e2e, which the steps name one by one.
 */
function ciDriftGuardProblem(workflow, e2eFiles) {
  const reports = '"$RUNNER_TEMP/vitest-reports';
  const merged = '"$RUNNER_TEMP/vitest-results.json"';
  // Every command of the workflow: the text of a one-line `run:` and each
  // line of a `run: |` block.
  const commands = workflow.split(/\r?\n/).map(line => line.trim().replace(/^run: /, ''));
  const merge = commands.findIndex(c => /^npx vitest run /.test(c) && c.includes(' --merge-reports='));
  const runs = commands.filter(c => /^(npm test|npx vitest run)( |$)/.test(c) && !c.includes(' --merge-reports='));
  if (runs.length === 0) return 'no step runs the suite with npm test or npx vitest run';
  const names = [];
  for (const run of runs) {
    if (!run.split(' ').includes('--reporter=blob')) return `a step runs tests without the blob reporter: ${run}`;
    const blob = /(?:^| )--outputFile\.blob=(\S+)(?= |$)/.exec(run);
    if (!blob || !blob[1].startsWith(`${reports}/`) || !/^[\w-]+\.json"$/.test(blob[1].slice(reports.length + 1))) {
      return `a step does not write its blob report to a file of ${reports}": ${run}`;
    }
    if (names.includes(blob[1])) return `two steps write the blob report ${blob[1]}`;
    names.push(blob[1]);
    if (merge >= 0 && commands.indexOf(run) > merge) return `a step runs tests after the reports are merged: ${run}`;
  }
  // Together the steps run every test file: one leaves out src/e2e/ and
  // names no file, and each file of src/e2e is named by its ID in another.
  if (!runs.some(run => / --exclude src\/e2e\/( |$)/.test(run) && !/ src\//.test(run.replace(' --exclude src/e2e/', '')))) {
    return 'no step runs every test file outside src/e2e/';
  }
  for (const file of e2eFiles) {
    const id = `src/e2e/${file.slice(0, file.indexOf('.'))}`;
    if (!runs.some(run => run.split(' ').includes(id))) return `no step runs ${id}, so the merged report lacks the tests of src/e2e/${file}`;
  }
  if (merge < 0) return 'no step merges the blob reports with npx vitest run --merge-reports';
  const words = commands[merge].split(' ');
  if (!words.includes(`--merge-reports=${reports}"`)) return `the merge does not read ${reports}": ${commands[merge]}`;
  if (!words.includes('--reporter=json') || !words.includes(`--outputFile=${merged}`)) {
    return `the merge does not write the JSON report ${merged}: ${commands[merge]}`;
  }
  const guard = commands.indexOf(`node scripts/check-test-counts.mjs ${merged} README.md`);
  if (guard < 0) return `no step runs node scripts/check-test-counts.mjs ${merged} README.md`;
  if (guard < merge) return 'the drift guard runs before the reports are merged';
  return null;
}

test('the CI job runs the drift guard on the merged blob reports of the steps that run the suite', () => {
  const repo = join(here, '..');
  const workflow = readFileSync(join(repo, '.github', 'workflows', 'ci.yml'), 'utf8');
  const e2eFiles = readdirSync(join(repo, 'src', 'e2e')).filter(name => name.endsWith('.test.ts'));
  assert.ok(e2eFiles.length > 0, 'src/e2e holds no test file');
  assert.equal(ciDriftGuardProblem(workflow, e2eFiles), null);

  const guard = '          node scripts/check-test-counts.mjs "$RUNNER_TEMP/vitest-results.json" README.md\n';
  const live = ' --reporter=blob --outputFile.blob="$RUNNER_TEMP/vitest-reports/e2e-live.json"';
  const interceptors = '"$RUNNER_TEMP/vitest-reports/e2e-interceptors.json"';
  const merge = '          npx vitest run --merge-reports="$RUNNER_TEMP/vitest-reports" --reporter=json --outputFile="$RUNNER_TEMP/vitest-results.json"\n';
  for (const part of [guard, live, interceptors, merge, ' src/e2e/E2E-001 ', ' --exclude src/e2e/ ']) {
    assert.ok(workflow.includes(part), `.github/workflows/ci.yml no longer contains ${part.trim()}`);
  }
  // The replacement is a function, so the `$R` of a path is not read as a
  // replacement pattern.
  const without = part => workflow.replace(part, () => '');
  for (const [broken, problem] of [
    [without(guard), /^no step runs node scripts\/check-test-counts\.mjs /],
    [without(live), /^a step runs tests without the blob reporter: npx vitest run src\/e2e\/E2E-001 /],
    [workflow.replace(interceptors, () => '"$RUNNER_TEMP/vitest-reports/e2e-live.json"'), /^two steps write the blob report /],
    [workflow.replace(interceptors, () => '"$RUNNER_TEMP/e2e-interceptors.json"'), /^a step does not write its blob report to a file of /],
    [without(' src/e2e/E2E-001'), /^no step runs src\/e2e\/E2E-001, so the merged report lacks the tests of src\/e2e\/E2E-001\./],
    [without(' --exclude src/e2e/'), /^no step runs every test file outside src\/e2e\/$/],
    [without(merge), /^no step merges the blob reports /],
    [workflow.replace(' --reporter=json ', () => ' --reporter=default '), /^the merge does not write the JSON report /],
    [`${workflow}        run: npx vitest run src/late --reporter=blob --outputFile.blob="$RUNNER_TEMP/vitest-reports/late.json"\n`, /^a step runs tests after the reports are merged: /],
  ]) {
    const found = ciDriftGuardProblem(broken, e2eFiles);
    assert.match(found ?? '', problem, `expected ${problem}, got ${found}`);
  }
  assert.match(
    ciDriftGuardProblem(workflow, [...e2eFiles, 'E2E-999.live-new.test.ts']) ?? '',
    /^no step runs src\/e2e\/E2E-999, so the merged report lacks the tests of src\/e2e\/E2E-999\.live-new\.test\.ts$/,
  );
});

test('tests in a directory the table does not name are drift', () => {
  const { drift } = compareCounts(suite({ ...FILES, 'src/harness/adapter.test.ts': 1 }), README, source);
  assert.ok(drift.includes("the test table's source rows cover 19 of the suite's 20 tests; add a row for the directory they are in"), drift.join('\n'));
});

test('a statement the guard cannot find is drift', () => {
  const { drift } = compareCounts(suite(), README.replace('# 2 false-positive / baseline tests', '# baseline tests'), source);
  assert.equal(drift.length, 1);
  assert.match(drift[0], /^could not find the README's test:baseline comment/);
});

test('the ATLAS counts split the scenario files by whether they cite a technique ID, not a tactic ID', () => {
  const { mappedScenarios, mappedScenarioFiles, unmappedScenarios, unmappedScenarioFiles, techniques } = liveCounts(suite(), source);
  assert.deepEqual(
    { mappedScenarios, mappedScenarioFiles, unmappedScenarios, unmappedScenarioFiles, techniques },
    { mappedScenarios: 10, mappedScenarioFiles: 5, unmappedScenarios: 3, unmappedScenarioFiles: 2, techniques: 4 },
  );
});

test('a README that says every scenario maps to ATLAS is drift while a scenario file cites no technique', () => {
  const changed = README.replace('10 of them, in 5 files,', '13 of them, in 7 files,').replace('the other 3 test', 'the other 0 test');
  const { drift } = compareCounts(suite(), changed, source);
  assert.deepEqual(drift, [
    'README line 3 (introduction) states 13 scenario tests in files that cite a MITRE ATLAS technique; the suite has 10',
    'README line 3 (introduction) states 7 scenario files that cite a MITRE ATLAS technique; the suite has 5',
    'README line 3 (introduction) states 0 scenario tests in files that cite no MITRE ATLAS technique; the suite has 3',
  ]);
});

test('a scenario file that stops citing its technique is drift in every ATLAS count', () => {
  const sources = { ...SOURCES, 'src/e2e/E2E-001.live-filesystem.test.ts': '// Live filesystem watch.\n' };
  const { drift } = compareCounts(suite(), README, path => source(path, sources));
  assert.deepEqual(drift, [
    'README line 3 (introduction) states 10 scenario tests in files that cite a MITRE ATLAS technique; the suite has 8',
    'README line 3 (introduction) states 5 scenario files that cite a MITRE ATLAS technique; the suite has 4',
    'README line 3 (introduction) states 4 MITRE ATLAS techniques cited by the scenario files; the suite has 3',
    'README line 3 (introduction) states 3 scenario tests in files that cite no MITRE ATLAS technique; the suite has 5',
    'README line 29 (MITRE ATLAS Coverage line) states 10 scenario tests in files that cite a MITRE ATLAS technique; the suite has 8',
    'README line 29 (MITRE ATLAS Coverage line) states 5 scenario files that cite a MITRE ATLAS technique; the suite has 4',
    'README line 29 (MITRE ATLAS Coverage line) states 4 MITRE ATLAS techniques cited by the scenario files; the suite has 3',
    'README line 29 (MITRE ATLAS Coverage line) states 3 scenario tests in files that cite no MITRE ATLAS technique; the suite has 5',
    'README line 29 (MITRE ATLAS Coverage line) states 2 scenario files that cite no MITRE ATLAS technique; the suite has 3',
  ]);
});

test('the repository README and the pages that took its text carry every statement and state each count once', () => {
  const documents = [
    { name: 'README', text: readFileSync(join(here, '..', 'README.md'), 'utf8') },
    ...README_PAGES.map(page => ({ name: page, text: readFileSync(join(here, '..', page), 'utf8') })),
  ];
  const { statements, rows, missing } = readmeStatements(documents);
  assert.deepEqual(missing, []);
  assert.ok(rows.length >= 10, `${rows.length} table rows`);
  const byKey = new Map();
  for (const s of statements) byKey.set(s.key, [...(byKey.get(s.key) ?? []), s]);
  for (const [key, list] of byKey) {
    assert.equal(new Set(list.map(s => s.stated)).size, 1, `${key}: ${list.map(s => `${s.doc} line ${s.line} says ${s.stated}`).join(', ')}`);
  }
});

test('a count on a page that took README text is compared, and its drift names the page', () => {
  // The README keeps the introduction; the page holds the rest.
  const split = README.indexOf('npm test                    # Full suite');
  const documents = [
    { name: 'README', text: README.slice(0, split) },
    { name: 'docs/test-catalog.md', text: README.slice(split) },
  ];
  const { drift, compared } = compareCounts(suite(), documents, source);
  assert.deepEqual(drift, []);
  assert.equal(compared, compareCounts(suite(), README, source).compared);
  const changed = [documents[0], { ...documents[1], text: documents[1].text.replace('| Pinned benchmark harness tests | 4 |', '| Pinned benchmark harness tests | 5 |') }];
  assert.deepEqual(compareCounts(suite(), changed, source).drift, [
    'docs/test-catalog.md line 22 (test table, Pinned benchmark harness tests) states 5 tests in src/benchmark/pinned; the suite has 4',
  ]);
  const removed = [documents[0], { ...documents[1], text: documents[1].text.replace(/^npm test .*$/m, 'npm test') }];
  assert.match(compareCounts(suite(), removed, source).drift[0], /^could not find the README's Quick Start comment /);
});

test('the command reads the counts on the pages beside the README', () => {
  const dir = mkdtempSync(join(tmpdir(), 'check-test-counts-pages-'));
  try {
    const split = README.indexOf('npm test                    # Full suite');
    mkdirSync(join(dir, 'docs'));
    writeFileSync(join(dir, 'results.json'), JSON.stringify(suite()));
    writeFileSync(join(dir, 'README.md'), README.slice(0, split));
    writeFileSync(join(dir, 'docs', 'test-catalog.md'), README.slice(split).replace('**19 tests**', '**20 tests**'));
    writeSources(dir);
    const bad = spawnSync(process.execPath, [script, join(dir, 'results.json'), join(dir, 'README.md')], { encoding: 'utf8' });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /^DRIFT: docs\/test-catalog\.md line 5 \(Counts note\) states 20 tests in total; the suite has 19$/m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the command exits 1 on drift and 0 when every count matches', () => {
  const dir = mkdtempSync(join(tmpdir(), 'check-test-counts-'));
  try {
    writeFileSync(join(dir, 'results.json'), JSON.stringify(suite()));
    writeFileSync(join(dir, 'README.md'), README);
    writeFileSync(join(dir, 'README-drift.md'), README.replace('**19 tests**', '**20 tests**'));
    writeSources(dir);
    const ok = spawnSync(process.execPath, [script, join(dir, 'results.json'), join(dir, 'README.md')], { encoding: 'utf8' });
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /41 README counts match the live suite\./);
    const bad = spawnSync(process.execPath, [script, join(dir, 'results.json'), join(dir, 'README-drift.md')], { encoding: 'utf8' });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /^DRIFT: README line 9 \(Counts note\) states 20 tests in total; the suite has 19$/m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the command prints the usage for --help and names the field a report lacks', () => {
  const help = spawnSync(process.execPath, [script, '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /^usage: node scripts\/check-test-counts\.mjs <vitest-results\.json> \[path\/to\/README\.md\]$/m);
  const dir = mkdtempSync(join(tmpdir(), 'check-test-counts-'));
  try {
    writeFileSync(join(dir, 'report.json'), JSON.stringify({ numTotalTests: 1 }));
    writeFileSync(join(dir, 'README.md'), README);
    const bad = spawnSync(process.execPath, [script, join(dir, 'report.json'), join(dir, 'README.md')], { encoding: 'utf8' });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /^cannot read the test report .*report\.json: it has no "testResults" list, so it is not a vitest JSON report; /m);
    assert.doesNotMatch(bad.stderr, /Cannot read properties/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Run the command on a report and README written to a temporary directory,
// with SOURCES beside the README unless `sources` is false; `args` maps the
// report and README paths to the command's arguments.
function runCommand(report, args = (reportPath, readmePath) => [reportPath, readmePath], sources = true) {
  const dir = mkdtempSync(join(tmpdir(), 'check-test-counts-'));
  try {
    writeFileSync(join(dir, 'report.json'), JSON.stringify(report));
    writeFileSync(join(dir, 'README.md'), README);
    if (sources) writeSources(dir);
    return spawnSync(process.execPath, [script, ...args(join(dir, 'report.json'), join(dir, 'README.md'))], { encoding: 'utf8' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('arguments the command does not take print the usage on stderr and exit 1', () => {
  const usage = /^usage: node scripts\/check-test-counts\.mjs <vitest-results\.json> \[path\/to\/README\.md\]$/m;
  for (const [what, args] of [
    ['no arguments', () => []],
    ['a third argument', (report, readme) => [report, readme, readme]],
    ['an unknown flag first', (report, readme) => ['--verbose', report, readme]],
    ['an unknown flag after the paths', (report, readme) => [report, readme, '--ci']],
    ['an unknown flag in place of the README', report => [report, '--ci']],
  ]) {
    const r = runCommand(suite(), args);
    assert.equal(r.status, 1, what);
    assert.match(r.stderr, usage, what);
    assert.equal(r.stdout, '', what);
  }
});

test('a report without one of the suite counts is reported by the field it lacks', () => {
  for (const field of ['numTotalTests', 'numPassedTests', 'numPendingTests']) {
    const report = suite();
    delete report[field];
    const r = runCommand(report);
    assert.equal(r.status, 1, field);
    assert.match(
      r.stderr,
      new RegExp(`^cannot read the test report .*report\\.json: it has no "${field}" count, so it is not a vitest JSON report$`, 'm'),
    );
    assert.doesNotMatch(r.stderr, /DRIFT/, field);
  }
});

test('a testResults entry without a name or assertionResults list is reported by the entry', () => {
  for (const [what, change] of [
    ['no assertionResults', file => ({ name: file.name })],
    ['no name', file => ({ assertionResults: file.assertionResults })],
    ['a null entry', () => null],
  ]) {
    const report = suite();
    report.testResults[2] = change(report.testResults[2]);
    const r = runCommand(report);
    assert.equal(r.status, 1, what);
    assert.match(
      r.stderr,
      /^cannot read the test report .*report\.json: testResults\[2\] has no "name" or no "assertionResults" list; write the report with: /m,
      what,
    );
    assert.doesNotMatch(r.stderr, /Cannot read properties/, what);
  }
});

test('an assertionResults entry that is not a test result with a status is reported by the entry', () => {
  for (const entry of [null, 'passed', {}, { status: 1 }]) {
    const report = suite();
    report.testResults[1].assertionResults[1] = entry;
    const r = runCommand(report);
    assert.equal(r.status, 1, JSON.stringify(entry));
    assert.match(
      r.stderr,
      /^cannot read the test report .*report\.json: testResults\[1\]\.assertionResults\[1\] is not a test result with a string "status"; write the report with: /m,
      JSON.stringify(entry),
    );
  }
});

test('a test result whose status is not a string is reported as one, not as a result without a status', () => {
  for (const entry of [{ status: 1 }, { status: null }, { status: true }, { status: ['passed'] }]) {
    const report = suite();
    report.testResults[0].assertionResults[0] = entry;
    const r = runCommand(report);
    assert.equal(r.status, 1, JSON.stringify(entry));
    assert.match(r.stderr, /testResults\[0\]\.assertionResults\[0\] is not a test result with a string "status"; /, JSON.stringify(entry));
  }
});

test('a README path that does not exist is named, with no stack trace', () => {
  const r = runCommand(suite(), (report, readme) => [report, join(dirname(readme), 'missing.md')]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^cannot read the README .*missing\.md: ENOENT: no such file or directory\n$/);
  assert.doesNotMatch(r.stderr, /^\s+at /m);
});

test('a test report path that does not exist is named once, with no stack trace', () => {
  const r = runCommand(suite(), (report, readme) => [join(dirname(report), 'missing.json'), readme]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^cannot read the test report .*missing\.json: ENOENT: no such file or directory\n$/);
  assert.doesNotMatch(r.stderr, /^\s+at /m);
});

test('a scenario file the report names and the README directory lacks is named, not blamed on the report', () => {
  const r = runCommand(suite(), undefined, false);
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    /^cannot read .*src\/atomic\/process\/AT-PROC-001\.spawn\.test\.ts, a scenario file the test report names: ENOENT: no such file or directory\n$/,
  );
  assert.doesNotMatch(r.stderr, /^\s+at /m);
});

// The line of a shell script that starts at `start` of `text`, as the
// commands its own shell runs, with the index the line ends at: that of its
// newline, or the length of `text`. A backslash before a newline makes the
// next line part of the line, unless it is escaped or in a comment: the shell
// joins the two lines, or, in a single-quoted or `$'...'` string, keeps both
// characters in a string that goes on all the same. A quoted string, a
// `$'...'` string, in which `\'` does not end the string, a `${...}`
// expansion, a `$(...)` or backquoted command substitution and an escaped
// character that is not a letter each become the word `_`; a `(...)` subshell
// that closes on the line becomes `;`, because nothing in it moves the shell
// that runs the script; a comment is dropped; and an escaped letter stands
// for itself, because `\cd` runs `cd`. What a string, an expansion or a
// substitution leaves open is read as closed at the end of the line. Each
// character is read once.
function ownCommands(text, start = 0) {
  let i = start;
  const more = () => i < text.length && text[i] !== '\n';
  // Pass the rest of a backquoted or double-quoted string.
  const quoted = (close) => {
    while (more()) {
      const c = text[i++];
      if (c === close) return;
      if (c === '\\') i++;
      else if (close === '"' && c === '`') quoted('`');
      else if (close === '"' && c === '$' && (text[i] === '(' || text[i] === '{')) commands(text[i++] === '(' ? ')' : '}');
    }
  };
  // Pass the rest of a single-quoted string, or of a `$'...'` string, in
  // which a backslash escapes the next character. In both, the string goes
  // on past a newline that follows a backslash.
  const single = (escapes) => {
    while (more()) {
      const c = text[i++];
      if (c === "'") return;
      if (c === '\\' && (escapes || text[i] === '\n')) i++;
    }
  };
  // True when the character before the `#` just read ends a word or there is
  // none; a joined line's backslash and newline are not characters of it.
  const startsWord = () => {
    let before = i - 2;
    while (before >= start && text[before] === '\n') before -= 2;
    return before < start || /[\s;&|()]/.test(text[before]);
  };
  // The commands up to an unquoted `close`, and whether it was found.
  const commands = (close) => {
    let out = '';
    while (more()) {
      const c = text[i++];
      if (c === close) return [out, true];
      if (c === '\\') {
        const escaped = text[i++] ?? '';
        if (escaped !== '\n') out += /[A-Za-z]/.test(escaped) ? escaped : escaped && '_';
      } else if (c === "'" || (c === '$' && text[i] === "'")) {
        if (c === '$') i++;
        single(c === '$');
        out += '_';
      } else if (c === '"' || c === '`') {
        quoted(c);
        out += '_';
      } else if (c === '$' && (text[i] === '(' || text[i] === '{')) {
        commands(text[i++] === '(' ? ')' : '}');
        out += '_';
      } else if (c === '(') {
        const [inner, closed] = commands(')');
        out += closed ? ';' : `(${inner}`;
      } else if (c === '#' && startsWord()) {
        while (more()) i++;
      } else {
        out += c;
      }
    }
    return [out, false];
  };
  return [commands(undefined)[0], Math.min(i, text.length)];
}

// The lines of a shell script as ownCommands reads them: a line that ends in
// a backslash that makes the next line part of it is one line with the next,
// without the backslash and the newline.
function shellLines(script) {
  const lines = [];
  for (let start = 0; start <= script.length; ) {
    const end = ownCommands(script, start)[1];
    lines.push(script.slice(start, end).replaceAll('\\\n', ''));
    start = end + 1;
  }
  return lines;
}

// The words that come before a command and leave it the command of the line.
const BEFORE_A_COMMAND = new Set(['!', '{', 'if', 'elif', 'while', 'until', 'then', 'do', 'else', 'eval', 'time', 'builtin', 'command']);

// True when one of the line's own commands (ownCommands) is `cd`, `pushd` or
// `popd`. A command starts the line or follows `;`, `&`, `|`, `(` or `)` (the
// end of a `case` pattern); its name is its first word after any `NAME=value`
// or `NAME+=value` assignments, any of the words in BEFORE_A_COMMAND and any
// `function NAME`. A `{` is one of those words, so one inside a word, as in
// `x{cd`, or after the command's name starts no command.
function changesDirectory(line) {
  return ownCommands(line)[0]
    .split(/[;&|()]/)
    .some((command) => {
      const words = command.trim().split(/\s+/);
      let first = 0;
      while (first < words.length) {
        if (words[first] === 'function') first += 2;
        else if (BEFORE_A_COMMAND.has(words[first]) || /^[A-Za-z_]\w*\+?=/.test(words[first])) first++;
        else break;
      }
      return /^(?:cd|pushd|popd)(?:$|[<>])/.test(words[first] ?? '');
    });
}

// Why the drift guard in a release smoke script would not read the README of
// the fresh clone, or null when it does. The last line before the guard that
// changes directory (changesDirectory) has to be `cd "$TMP/oasb"`, and the
// guard's last argument has to name README.md in it (`./README.md` is the
// same file). The lines are those the shell reads (shellLines). Some lines
// count that leave the script's shell where it is: a `cd` in a pipeline, in a
// background job or in the body of a shell function, called or not, and, as
// each line is read on its own, a `cd` on a line of a subshell, string or
// here-document that spans lines without a backslash. A change of directory
// written another way (`"cd"`, `eval "cd ..."`, a variable or an alias), or
// made by a sourced file or by a call of a shell function defined before the
// clone, is not detected.
function cloneReadmeProblem(smoke) {
  const lines = shellLines(smoke)
    .filter((l) => !l.trimStart().startsWith('#'))
    .map((l) => l.trim());
  const guard = lines.findIndex((l) => /^node scripts\/check-test-counts\.mjs\b/.test(l));
  if (guard === -1) return 'scripts/release-smoke.sh does not run scripts/check-test-counts.mjs';
  const move = lines.slice(0, guard).findLast(changesDirectory);
  if (move !== 'cd "$TMP/oasb"') {
    const where = move === undefined ? 'the directory the smoke started in' : `the directory \`${move}\` leaves it in`;
    return `the drift guard runs in ${where}, not in the fresh clone`;
  }
  const readme = lines[guard].split(/\s+/).at(-1).replace(/^(['"])(.*)\1$/, '$2');
  if (posix.normalize(readme) !== 'README.md') {
    return `the drift guard reads ${readme}; an uncommitted edit to the working tree's README would be what it measures`;
  }
  return null;
}

test('the release smoke compares the counts of the README in its clone, not of the working tree', () => {
  assert.equal(cloneReadmeProblem(readFileSync(join(here, 'release-smoke.sh'), 'utf8')), null);
});

test('a change of directory between the clone and the drift guard fails the clone README check; ./README.md passes it', () => {
  const smoke = readFileSync(join(here, 'release-smoke.sh'), 'utf8');
  const drift = '\necho "==> Drift guard';
  const clone = '\ncd "$TMP/oasb"\n';
  const readme = '"$TMP/results.json" README.md\n';
  for (const part of [drift, clone, readme]) assert.ok(smoke.includes(part), `scripts/release-smoke.sh no longer contains ${part.trim()}`);
  // The replacement is a function, so a `$'` in the line is not read as a
  // replacement pattern.
  const before = (line) => smoke.replace(drift, () => `\n${line}${drift}`);
  for (const move of [
    'cd "$ROOT"',
    'pushd "$ROOT" >/dev/null',
    'popd >/dev/null',
    'true && cd ..',
    'if true; then cd "$ROOT"; fi',
    'if cd "$ROOT"; then :; fi',
    'if false; then :; elif cd "$ROOT"; then :; fi',
    'while cd "$ROOT"; do break; done',
    'until cd "$ROOT"; do sleep 1; done',
    '! cd "$ROOT"',
    'if ! cd "$ROOT"; then exit 1; fi',
    'eval cd "$ROOT"',
    'time cd "$ROOT"',
    'CDPATH= cd "$ROOT"',
    'CDPATH="" cd "$ROOT"',
    'HERE=$(pwd) cd "$ROOT"',
    'command cd "$ROOT"',
    '\\cd "$ROOT"',
    'case x in *) cd "$ROOT";; esac',
    'case x in (*) cd "$ROOT";; esac',
    '{ cd "$ROOT"; }',
    'echo "moving"; cd "$ROOT" # back to the working tree',
    'cd>/dev/null "$ROOT"',
    'X+=1 cd "$ROOT"',
    // A backslash escapes the quote inside $'...', so the string ends at the
    // second one.
    "echo $'it\\'s'; cd \"$ROOT\"",
    // A line that ends in a backslash is one line with the next.
    'cd \\\n"$ROOT"',
    'c\\\nd "$ROOT"',
    'echo "a \\\nb"; cd "$ROOT"',
    "echo 'a\\\n'; cd \"$ROOT\"",
    // An escaped backslash, a comment and a single-quoted string that end a
    // line leave the next line a line of its own.
    'echo \\\\\ncd "$ROOT"',
    'echo done # note \\\ncd "$ROOT"',
    "echo 'a\\'\ncd \"$ROOT\"",
    // A `#` inside a word starts no comment, on one line or two.
    'echo a#b; cd "$ROOT"',
    'echo a\\\n#b; cd "$ROOT"',
  ]) {
    assert.match(cloneReadmeProblem(before(move)) ?? '', /^the drift guard runs in the directory `.+` leaves it in, not in the fresh clone$/, move);
  }
  for (const stay of [
    'echo "then cd somewhere"',
    '(cd "$ROOT" && true)',
    'echo "x=y cd"',
    'echo "!cd"',
    "echo 'do cd'",
    'echo "it\'s done"; echo "now cd \\"$ROOT\\""',
    'HERE=$(cd "$ROOT" && pwd)',
    'echo "$(cd "$(dirname "$ROOT")" && pwd)"',
    'echo `cd "$ROOT" && pwd`',
    'echo "${ROOT:-cd}" ${cd}',
    'echo done # then cd "$ROOT"',
    'echo \\; cd',
    'ifcd=1 docd "$ROOT"',
    // Each of these has a `;` that no comment, string or substitution would
    // hold if the reader did not read it as one.
    'echo done # ; cd "$ROOT"',
    "echo '; cd \"$ROOT\"'",
    'echo "$(echo ";cd x")"',
    'echo "${X:-";cd x"}"',
    "echo $'\\'; cd \"$ROOT\"'",
    // `{` starts a command only as a word of its own where a command starts.
    'echo x{cd',
    'echo { cd "$ROOT"',
    // The second line is an argument of the first line's command, the rest
    // of its subshell or the rest of its string.
    'echo now \\\ncd "$ROOT"',
    '(cd "$ROOT" && \\\ntrue)',
    "echo 'a\\\ncd \"$ROOT\"'",
    "echo $'a\\\ncd \"$ROOT\"'",
  ]) {
    assert.equal(cloneReadmeProblem(before(stay)), null, stay);
  }
  assert.equal(cloneReadmeProblem(smoke.replace(clone, '\n')), 'the drift guard runs in the directory the smoke started in, not in the fresh clone');
  assert.equal(cloneReadmeProblem(before('cd "$ROOT"\ncd "$TMP/oasb"')), null);
  // A line is read from where it starts to the newline that ends it; the
  // backslash and newline that join two lines are no part of a command, a
  // comment's backslash joins nothing, and a `#` that a joined line leaves
  // inside a word starts no comment.
  assert.deepEqual(ownCommands('true\nc\\\nd "$ROOT"\necho', 5), ['cd _', 17]);
  assert.deepEqual(shellLines('a \\\nb\n# c \\\nd\ne\\\n#f \\\ng\n'), ['a b', '# c \\', 'd', 'e#f g', '']);
  // A shell function is read by the lines of its body: one defined after the
  // clone is reported whether or not it is called, and a call of one defined
  // before the clone is not seen.
  assert.equal(
    cloneReadmeProblem(before('go() { cd "$ROOT"; }')),
    'the drift guard runs in the directory `go() { cd "$ROOT"; }` leaves it in, not in the fresh clone',
  );
  for (const body of ['function go { cd "$ROOT"; }', 'if true; then function go { cd "$ROOT"; }; fi']) {
    assert.equal(cloneReadmeProblem(before(body)), `the drift guard runs in the directory \`${body}\` leaves it in, not in the fresh clone`);
  }
  assert.equal(cloneReadmeProblem(before('go() (cd "$ROOT")\ngo')), null);
  assert.equal(cloneReadmeProblem(before('go').replace(clone, `\ngo() { cd "$ROOT"; }${clone}`)), null);
  // A line is read in time proportional to its length, and so is a line
  // continued over many lines.
  const start = performance.now();
  assert.equal(cloneReadmeProblem(before('x='.repeat(100_000))), null);
  assert.equal(cloneReadmeProblem(before(`${'x='.repeat(100_000)} cd "$ROOT"`)) === null, false);
  assert.equal(cloneReadmeProblem(before(`${'echo \\\n'.repeat(50_000)}cd "$ROOT"`)), null);
  assert.equal(cloneReadmeProblem(before(`${'x=1 \\\n'.repeat(50_000)}cd "$ROOT"`)) === null, false);
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 2000, `two 200 KB lines and two lines continued over 50,000 lines took ${Math.round(elapsed)} ms to read`);
  for (const path of ['./README.md', '"README.md"', "'./README.md'"]) {
    assert.equal(cloneReadmeProblem(smoke.replace(readme, `"$TMP/results.json" ${path}\n`)), null, path);
  }
  // The guard's command wrapped over two lines still ends in README.md.
  assert.equal(cloneReadmeProblem(smoke.replace(readme, '"$TMP/results.json" \\\n  README.md\n')), null);
  assert.match(cloneReadmeProblem(smoke.replace(readme, '"$TMP/results.json" "$ROOT/README.md"\n')) ?? '', /^the drift guard reads \$ROOT\/README\.md; /);
});

test('readFailure drops the path a file-system error repeats and keeps any other message', () => {
  const dir = mkdtempSync(join(tmpdir(), 'check-test-counts-'));
  try {
    const missing = join(dir, 'missing.md');
    let err;
    try {
      readFileSync(missing, 'utf8');
    } catch (e) {
      err = e;
    }
    assert.equal(readFailure(err), 'ENOENT: no such file or directory');
    assert.equal(readFailure(Object.assign(new Error('EACCES: denied'), { code: 'EACCES', syscall: 'open', path: missing })), 'EACCES: denied');
    assert.equal(readFailure(new SyntaxError('Unexpected end of JSON input')), 'Unexpected end of JSON input');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
