// Tests for scripts/check-readme.mjs, the first part of two: the test counts,
// the captures, the commands, and the links, their targets and the links
// inside images. The second part, from the raw HTML that is left open on, is
// check-readme-2.test.mjs, and the tests that time the check are in
// check-readme-time.test.mjs. They are three files so that node --test runs
// them beside each other; what more than one of them needs is in
// check-readme-fixtures.mjs.
// Run with: npm run test:scripts (node --test). Kept outside src/ so the
// vitest totals the README claims stay a count of benchmark tests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { NAMED_REFERENCES, attributeValue, destinationText } from './character-references.mjs';
import { check, checkCounts, COUNTED, DATED, DATED_LINK, HEAD, repo, report, script, source, SOURCES, SUITE, withAtlas, withPage } from './check-readme-fixtures.mjs';
import { compareCounts } from './check-test-counts.mjs';

const USAGE = /^usage: node scripts\/check-readme\.mjs \[--tests <report\.json> \| --no-counts\] \[path\/to\/README\.md\]$/m;

// Numbers in COUNTED that no check compares: the technique count in the
// "Attack scenarios" row and a test ID.
const NOT_COUNTS = /\*\*\d+ techniques\*\*|E2E-\d+/g;

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

test('README counts that equal the test report pass', () => {
  const r = checkCounts(COUNTED);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /test counts match the test report: 15 tests, 14 passing, 1 skipped, 10 attack scenarios/);
  assert.deepEqual(compareCounts(report(SUITE), COUNTED, source).drift, []);
});

// report(SUITE) with one of the two INT-001 cases skipped at run time; `meta`
// is the meta vitest writes for that test.
function withRunTimeSkip(meta) {
  const skipped = report(SUITE);
  const file = skipped.testResults.find((f) => f.name.endsWith('INT-001.exfil.test.ts'));
  file.assertionResults[1] = { status: 'skipped', title: 'detects a write', fullName: 'INT-001 detects a write', meta };
  skipped.numPassedTests -= 1;
  skipped.numPendingTests += 1;
  return skipped;
}

test('with --tests a case skipped as inconclusive is counted with the passing tests, as the drift guard counts it', () => {
  const skipped = withRunTimeSkip({ inconclusive: 'inconclusive: host delivered no file event' });
  const r = checkCounts(COUNTED, SUITE, skipped);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /test counts match the test report: 15 tests, 14 passing, 1 skipped, 10 attack scenarios/);
  assert.match(r.stdout, /^ {3}1 skipped as inconclusive, counted with the passing tests\.$/m);
  const guard = compareCounts(skipped, COUNTED, source);
  assert.deepEqual(guard.drift, []);
  assert.deepEqual({ passed: guard.live.passed, skipped: guard.live.skipped }, { passed: 14, skipped: 1 });
});

test('with --tests a case skipped at run time without the inconclusive marker is a skipped test, as the drift guard counts it', () => {
  for (const meta of [{}, undefined, { inconclusive: true }]) {
    const skipped = withRunTimeSkip(meta);
    const r = checkCounts(COUNTED, SUITE, skipped);
    assert.equal(r.status, 1, JSON.stringify(meta));
    assert.match(r.stderr, /^README: line \d+: the Quick Start comment says 14; the test report has 13 passing tests\.$/m);
    assert.doesNotMatch(r.stdout, /skipped as inconclusive/);
    const { drift } = compareCounts(skipped, COUNTED, source);
    assert.ok(drift.some((d) => / \(Quick Start comment\) states 14 passing tests; the suite has 13$/.test(d)), drift.join('\n'));
  }
});

// COUNTED with a run of one scenario file and what it prints: the two tests
// of AT-PROC-001 in the SUITE.
const CAPTURE_COMMAND = 'npx vitest run AT-PROC-001 --reporter=verbose';
const CAPTURE_FILE = 'src/atomic/process/AT-PROC-001.spawn.test.ts';
const CAPTURED = [
  COUNTED,
  '## First run',
  '',
  '```bash',
  `${CAPTURE_COMMAND}   # one scenario file`,
  '```',
  '',
  `What \`${CAPTURE_COMMAND}\` prints, trimmed:`,
  '',
  '```text',
  ` ✓ ${CAPTURE_FILE} > AT-PROC-001: Spawn > detects a spawn 3ms`,
  '...',
  ' Test Files  1 passed (1)',
  '      Tests  2 passed (2)',
  '```',
  '',
].join('\n');

const lineWith = (text, needle) => lineOf(text, text.indexOf(needle));

// report(SUITE) with the names vitest writes for the two AT-PROC-001 tests;
// `statuses` replaces their statuses.
function namedReport(statuses = ['passed', 'passed']) {
  const named = report(SUITE);
  const file = named.testResults.find((f) => f.name.endsWith(CAPTURE_FILE));
  ['detects a spawn', 'detects a shell'].forEach((title, i) => {
    Object.assign(file.assertionResults[i], { ancestorTitles: ['AT-PROC-001: Spawn'], title, status: statuses[i] });
  });
  return named;
}

test('a capture of a vitest run that equals the test report passes', () => {
  const r = checkCounts(CAPTURED, SUITE, namedReport());
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^ {3}README capture of `npx vitest run AT-PROC-001 --reporter=verbose` matches the test report: 2 tests in 1 test file\.$/m);
});

test('a capture whose summary lines differ from the run fails on each count', () => {
  const stale = CAPTURED.replace('Test Files  1 passed (1)', 'Test Files  2 passed (2)').replace('Tests  2 passed (2)', 'Tests  3 passed (3)');
  const r = checkCounts(stale, SUITE, namedReport());
  assert.equal(r.status, 1);
  const files = lineWith(stale, 'Test Files  2');
  const tests = lineWith(stale, 'Tests  3');
  const cmd = '`npx vitest run AT-PROC-001 --reporter=verbose`';
  assert.match(r.stderr, new RegExp(`^README: line ${files}: the capture's "Test Files" line says 2 in all; ${cmd} selects 1 test file of the test report\\.$`, 'm'));
  assert.match(r.stderr, new RegExp(`^README: line ${files}: the capture's "Test Files" line says 2 passed; of the test files ${cmd} selects, the test report has 1 passed\\.$`, 'm'));
  assert.match(r.stderr, new RegExp(`^README: line ${tests}: the capture's "Tests" line says 3 in all; ${cmd} selects 2 tests of the test report\\.$`, 'm'));
  assert.match(r.stderr, new RegExp(`^README: line ${tests}: the capture's "Tests" line says 3 passed; of the tests ${cmd} selects, the test report has 2 passed\\.$`, 'm'));
});

test('a capture that states a skipped count the run does not have, or leaves out one it has, fails', () => {
  const split = CAPTURED.replace('Tests  2 passed (2)', 'Tests  1 passed | 1 skipped (2)');
  const r = checkCounts(split, SUITE, namedReport());
  assert.equal(r.status, 1);
  const at = lineWith(split, 'Tests  1 passed');
  assert.match(r.stderr, new RegExp(`^README: line ${at}: the capture's "Tests" line says 1 passed; .* the test report has 2 passed\\.$`, 'm'));
  assert.match(r.stderr, new RegExp(`^README: line ${at}: the capture's "Tests" line says 1 skipped; .* the test report has 0 skipped\\.$`, 'm'));

  const skipped = checkCounts(CAPTURED, SUITE, namedReport(['passed', 'skipped']));
  assert.equal(skipped.status, 1);
  const tests = lineWith(CAPTURED, 'Tests  2');
  assert.match(skipped.stderr, new RegExp(`^README: line ${tests}: the capture's "Tests" line says 2 passed; .* the test report has 1 passed\\.$`, 'm'));
  assert.match(skipped.stderr, new RegExp(`^README: line ${tests}: the capture's "Tests" line says 0 skipped; .* the test report has 1 skipped\\.$`, 'm'));
});

test('a capture line that shows a test the run does not pass fails', () => {
  const at = lineWith(CAPTURED, ' ✓ ');
  const cases = [
    [
      CAPTURED.replace('detects a spawn 3ms', 'detects a fork 3ms'),
      namedReport(),
      `the capture shows "AT-PROC-001: Spawn > detects a fork" passing in ${CAPTURE_FILE}; the test report has no test of that name there.`,
    ],
    [
      CAPTURED.replace(`${CAPTURE_FILE} > AT-PROC-001: Spawn > detects a spawn`, 'src/atomic/network/AT-NET-001.connect.test.ts > AT-NET-001 > connects'),
      namedReport(),
      'the capture shows a test of src/atomic/network/AT-NET-001.connect.test.ts, which `npx vitest run AT-PROC-001 --reporter=verbose` does not run.',
    ],
    [
      CAPTURED,
      namedReport(['skipped', 'passed']),
      `the capture shows "AT-PROC-001: Spawn > detects a spawn" passing in ${CAPTURE_FILE}; the test report has it skipped.`,
    ],
  ];
  for (const [readme, testReport, message] of cases) {
    const r = checkCounts(readme, SUITE, testReport);
    assert.equal(r.status, 1, message);
    assert.ok(r.stderr.split('\n').includes(`README: line ${at}: ${message}`), r.stderr);
  }
});

test('a capture names a vitest run that a code block above it shows', () => {
  const noIntro = CAPTURED.replace(`What \`${CAPTURE_COMMAND}\` prints, trimmed:`, 'It prints:');
  let r = checkCounts(noIntro, SUITE, namedReport());
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    new RegExp(`^README: line ${lineWith(noIntro, '```text')}: the code block shows what a vitest run prints, but the line above it does not name the command; `, 'm'),
  );

  const notRun = CAPTURED.replace(`${CAPTURE_COMMAND}   # one scenario file`, 'npx vitest run AT-NET-001');
  r = checkCounts(notRun, SUITE, namedReport());
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    new RegExp(`^README: line ${lineWith(notRun, 'What `')}: the capture names \`npx vitest run AT-PROC-001 --reporter=verbose\`, which no code block above it runs\\.$`, 'm'),
  );

  const other = CAPTURED.replace(`What \`${CAPTURE_COMMAND}\``, 'What `npm test`');
  r = checkCounts(other, SUITE, namedReport());
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^README: line \d+: the capture is of `npm test`; the check reads the capture of a `vitest run` or `npx @opena2a\/oasb <ID>` command only\.$/m);

  const none = CAPTURED.replaceAll('AT-PROC-001 --reporter', 'AT-NONE-404 --reporter');
  r = checkCounts(none, SUITE, namedReport());
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    new RegExp(`^README: line ${lineWith(none, '```text')}: \`npx vitest run AT-NONE-404 --reporter=verbose\` selects no test file of the test report, `, 'm'),
  );
});

// CAPTURED with its intro linking the full output of the run, which
// fullSources writes beside the README with the .json that describes it.
const FULL_PATH = 'docs/captures/run.txt';
const META_PATH = 'docs/captures/run.json';
const WITH_FULL = CAPTURED.replace(
  `What \`${CAPTURE_COMMAND}\` prints, trimmed:`,
  `What \`${CAPTURE_COMMAND}\` prints, trimmed ([full output](${FULL_PATH})):`,
);
const FULL_RUN = [
  '',
  '...',
  '',
  ` ✓ ${CAPTURE_FILE} > AT-PROC-001: Spawn > detects a spawn 3ms`,
  ` ✓ ${CAPTURE_FILE} > AT-PROC-001: Spawn > detects a shell 1ms`,
  '',
  ' Test Files  1 passed (1)',
  '      Tests  2 passed (2)',
  '   Duration  1.00s',
  '',
].join('\n');
const META = JSON.stringify({ command: CAPTURE_COMMAND, outputs: { capture: FULL_PATH } });
const fullSources = (output = FULL_RUN, meta = META) => ({ ...SOURCES, [FULL_PATH]: output, ...(meta === null ? {} : { [META_PATH]: meta }) });
const errors = (r) => r.stderr.split('\n');

test('a capture whose full output shows the run passes, and the check names the full output', () => {
  const r = checkCounts(WITH_FULL, SUITE, namedReport(), fullSources());
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^ {3}README capture of `npx vitest run AT-PROC-001 --reporter=verbose` matches the test report: 2 tests in 1 test file\.$/m);
  assert.match(r.stdout, /^ {3}Its full output docs\/captures\/run\.txt shows the 2 tests that passed and holds each line of the capture\.$/m);
});

test('a full output that leaves out a test the run passes, or a summary line, fails', () => {
  const cmd = `\`${CAPTURE_COMMAND}\``;
  const noShell = FULL_RUN.replace(` ✓ ${CAPTURE_FILE} > AT-PROC-001: Spawn > detects a shell 1ms\n`, '');
  let r = checkCounts(WITH_FULL, SUITE, namedReport(), fullSources(noShell));
  assert.equal(r.status, 1);
  assert.ok(
    errors(r).includes(
      `README: ${FULL_PATH}: the full output of ${cmd} does not show "AT-PROC-001: Spawn > detects a shell" in ${CAPTURE_FILE}, which the test report has passed.`,
    ),
    r.stderr,
  );

  const noFiles = FULL_RUN.replace(' Test Files  1 passed (1)\n', '');
  r = checkCounts(WITH_FULL, SUITE, namedReport(), fullSources(noFiles));
  assert.equal(r.status, 1);
  assert.ok(errors(r).includes(`README: ${FULL_PATH}: the full output of ${cmd} has no "Test Files" line.`), r.stderr);
  assert.ok(
    errors(r).includes(
      `README: line ${lineWith(WITH_FULL, ' Test Files')}: the capture shows a line that its full output ${FULL_PATH} does not have: "Test Files  1 passed (1)".`,
    ),
    r.stderr,
  );
});

test('a full output is held to the run as the capture is', () => {
  const fork = FULL_RUN.replace('detects a shell 1ms', 'detects a fork 1ms').replace('Tests  2 passed (2)', 'Tests  3 passed (3)');
  const r = checkCounts(WITH_FULL, SUITE, namedReport(), fullSources(fork));
  assert.equal(r.status, 1);
  const at = (needle) => lineOf(fork, fork.indexOf(needle));
  for (const message of [
    `${FULL_PATH} line ${at('detects a fork')}: the capture shows "AT-PROC-001: Spawn > detects a fork" passing in ${CAPTURE_FILE}; the test report has no test of that name there.`,
    `${FULL_PATH} line ${at('Tests  3')}: the capture's "Tests" line says 3 in all; \`${CAPTURE_COMMAND}\` selects 2 tests of the test report.`,
    `${FULL_PATH} line ${at('Tests  3')}: the capture's "Tests" line says 3 passed; of the tests \`${CAPTURE_COMMAND}\` selects, the test report has 2 passed.`,
    `line ${lineWith(WITH_FULL, '      Tests  2')}: the capture shows a line that its full output ${FULL_PATH} does not have: "Tests  2 passed (2)".`,
  ]) {
    assert.ok(errors(r).includes(`README: ${message}`), `${message}\n${r.stderr}`);
  }
});

test('a capture line that its full output does not have fails; a "..." line is not read', () => {
  const retimed = WITH_FULL.replace('detects a spawn 3ms', 'detects a spawn 9ms');
  const r = checkCounts(retimed, SUITE, namedReport(), fullSources());
  assert.equal(r.status, 1);
  assert.deepEqual(errors(r).filter(Boolean), [
    `README: line ${lineWith(retimed, ' ✓ ')}: the capture shows a line that its full output ${FULL_PATH} does not have: "✓ ${CAPTURE_FILE} > AT-PROC-001: Spawn > detects a spawn 9ms".`,
  ]);
});

test('a full output needs a .json beside it that names its command and its path', () => {
  const intro = lineWith(WITH_FULL, 'What `');
  let r = checkCounts(WITH_FULL, SUITE, namedReport(), fullSources(FULL_RUN, null));
  assert.equal(r.status, 1);
  assert.deepEqual(errors(r).filter(Boolean), [
    `README: line ${intro}: the full output ${FULL_PATH} has no ${META_PATH} beside it to record the command it is of.`,
  ]);

  r = checkCounts(WITH_FULL, SUITE, namedReport(), fullSources(FULL_RUN, JSON.stringify({ command: 'npm test', outputs: { capture: 'run.txt' } })));
  assert.equal(r.status, 1);
  assert.deepEqual(errors(r).filter(Boolean), [
    `README: ${META_PATH}: "command" is "npm test"; the capture it describes is of \`${CAPTURE_COMMAND}\`.`,
    `README: ${META_PATH}: "outputs.capture" is "run.txt"; the full output it describes is ${FULL_PATH}.`,
  ]);

  r = checkCounts(WITH_FULL, SUITE, namedReport(), fullSources(FULL_RUN, 'command: npx vitest run'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^README: docs\/captures\/run\.json: cannot read it as JSON: /m);
});

test('a full output link with a malformed %-escape is named once by the link check, with no stack trace', () => {
  const malformed = WITH_FULL.replace(`([full output](${FULL_PATH}))`, '([full output](docs/captures/100%.txt))');
  const r = checkCounts(malformed, SUITE, namedReport());
  assert.equal(r.status, 1);
  assert.deepEqual(errors(r).filter(Boolean), [
    `README: line ${lineWith(malformed, 'What `')}: link target "docs/captures/100%.txt" has a malformed %-escape; write a literal % as %25.`,
  ]);
});

test('a full output link with a ?query is read as a link to the file before the ?', () => {
  const queried = WITH_FULL.replace(`([full output](${FULL_PATH}))`, `([full output](${FULL_PATH}?x))`);
  let r = checkCounts(queried, SUITE, namedReport(), fullSources());
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^ {3}Its full output docs\/captures\/run\.txt shows the 2 tests that passed and holds each line of the capture\.$/m);

  const noShell = FULL_RUN.replace(` ✓ ${CAPTURE_FILE} > AT-PROC-001: Spawn > detects a shell 1ms\n`, '');
  r = checkCounts(queried, SUITE, namedReport(), fullSources(noShell));
  assert.equal(r.status, 1);
  assert.ok(
    errors(r).includes(
      `README: ${FULL_PATH}: the full output of \`${CAPTURE_COMMAND}\` does not show "AT-PROC-001: Spawn > detects a shell" in ${CAPTURE_FILE}, which the test report has passed.`,
    ),
    r.stderr,
  );
});

test('a full output link with a character reference or a backslash escape in its target is read as a link to the file it names', () => {
  // The check looked docs/captures/run&#46;txt up as written, so it failed
  // as a link to no file; and docs/captures/run\.txt, which check 4 reads
  // as docs/captures/run.txt, named no full output, so the check passed
  // without reading the full output.
  for (const target of ['docs/captures/run&#46;txt', 'docs/captures/run\\.txt']) {
    const linked = WITH_FULL.replace(`([full output](${FULL_PATH}))`, `([full output](${target}))`);
    let r = checkCounts(linked, SUITE, namedReport(), fullSources());
    assert.equal(r.status, 0, `${target}\n${r.stderr}`);
    assert.match(r.stdout, /^ {3}Its full output docs\/captures\/run\.txt shows the 2 tests that passed and holds each line of the capture\.$/m, target);

    const noShell = FULL_RUN.replace(` ✓ ${CAPTURE_FILE} > AT-PROC-001: Spawn > detects a shell 1ms\n`, '');
    r = checkCounts(linked, SUITE, namedReport(), fullSources(noShell));
    assert.equal(r.status, 1, target);
    assert.ok(
      errors(r).includes(
        `README: ${FULL_PATH}: the full output of \`${CAPTURE_COMMAND}\` does not show "AT-PROC-001: Spawn > detects a shell" in ${CAPTURE_FILE}, which the test report has passed.`,
      ),
      `${target}\n${r.stderr}`,
    );
  }
});

// CAPTURED and WITH_FULL as the capture of the package's oasb command on
// AT-PROC-001: the same two tests, then the verdict line it prints.
const OASB_COMMAND = 'npx @opena2a/oasb AT-PROC-001';
const OASB_VERDICT = 'OASB AT-PROC-001 against some-product 1.0.0: PASS (2 of 2 tests passed)';
const asOasb = (readme, command = OASB_COMMAND) =>
  readme.replaceAll(CAPTURE_COMMAND, command).replace('      Tests  2 passed (2)\n', `      Tests  2 passed (2)\n${OASB_VERDICT}\n`);
const OASB_CAPTURED = asOasb(CAPTURED);
const OASB_FULL_RUN = `${FULL_RUN}${OASB_VERDICT}\n`;
const OASB_META = JSON.stringify({ command: OASB_COMMAND, outputs: { capture: FULL_PATH } });

test('a capture of npx @opena2a/oasb <ID> is held to the scenario file whose ID is <ID>, ignoring case', () => {
  let r = checkCounts(OASB_CAPTURED, SUITE, namedReport());
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^ {3}README capture of `npx @opena2a\/oasb AT-PROC-001` matches the test report: 2 tests in 1 test file\.$/m);

  r = checkCounts(asOasb(CAPTURED, 'npx @opena2a/oasb at-proc-001'), SUITE, namedReport());
  assert.equal(r.status, 0, r.stderr);

  // vitest's file filter would select AT-PROC-001 by this prefix; the oasb
  // command selects a file by its whole ID.
  const prefix = asOasb(CAPTURED, 'npx @opena2a/oasb AT-PROC-00');
  r = checkCounts(prefix, SUITE, namedReport());
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    new RegExp(`^README: line ${lineWith(prefix, '```text')}: \`npx @opena2a/oasb AT-PROC-00\` selects no test file of the test report, `, 'm'),
  );
});

test('the verdict line of a capture of npx @opena2a/oasb is the one the oasb command prints for the run', () => {
  const at = lineWith(OASB_CAPTURED, 'OASB AT-PROC-001');
  const message = (said, expected) =>
    `README: line ${at}: the capture's verdict line is "${said}"; for the tests \`${OASB_COMMAND}\` selects, the test report gives "${expected}".`;

  const stale = OASB_CAPTURED.replace('PASS (2 of 2 tests passed)', 'PASS (3 of 3 tests passed)');
  let r = checkCounts(stale, SUITE, namedReport());
  assert.equal(r.status, 1);
  assert.deepEqual(errors(r).filter(Boolean), [
    message('OASB AT-PROC-001 against some-product 1.0.0: PASS (3 of 3 tests passed)', OASB_VERDICT),
  ]);

  r = checkCounts(OASB_CAPTURED, SUITE, namedReport(['passed', 'failed']));
  assert.equal(r.status, 1);
  assert.ok(
    errors(r).includes(message(OASB_VERDICT, 'OASB AT-PROC-001 against some-product 1.0.0: FAIL (1 of 2 tests failed, 1 passed)')),
    r.stderr,
  );

  r = checkCounts(OASB_CAPTURED, SUITE, namedReport(['skipped', 'skipped']));
  assert.equal(r.status, 1);
  assert.ok(
    errors(r).includes(message(OASB_VERDICT, 'OASB AT-PROC-001 against some-product 1.0.0: NOT MEASURED (0 of 2 tests evaluated)')),
    r.stderr,
  );

  const otherId = OASB_CAPTURED.replace('OASB AT-PROC-001 against', 'OASB AT-NET-001 against');
  r = checkCounts(otherId, SUITE, namedReport());
  assert.equal(r.status, 1);
  assert.deepEqual(errors(r).filter(Boolean), [
    message('OASB AT-NET-001 against some-product 1.0.0: PASS (2 of 2 tests passed)', OASB_VERDICT),
  ]);
});

test('the full output of npx @opena2a/oasb holds its verdict line', () => {
  const readme = asOasb(WITH_FULL);
  let r = checkCounts(readme, SUITE, namedReport(), fullSources(OASB_FULL_RUN, OASB_META));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^ {3}Its full output docs\/captures\/run\.txt shows the 2 tests that passed and holds each line of the capture\.$/m);

  r = checkCounts(readme, SUITE, namedReport(), fullSources(FULL_RUN, OASB_META));
  assert.equal(r.status, 1);
  assert.ok(
    errors(r).includes(
      `README: ${FULL_PATH}: the full output of \`${OASB_COMMAND}\` has no verdict line ("OASB AT-PROC-001 against <product>: ..."), which the oasb command prints last.`,
    ),
    r.stderr,
  );
  assert.ok(
    errors(r).includes(`README: line ${lineWith(readme, 'OASB AT-PROC-001')}: the capture shows a line that its full output ${FULL_PATH} does not have: "${OASB_VERDICT}".`),
    r.stderr,
  );
});

test('a README that says every scenario maps to ATLAS fails while a scenario file cites no technique', () => {
  const r = checkCounts(COUNTED.replace('8 of them, in 6 files,', '10 of them, in 8 files,').replace('the other 2 test', 'the other 0 test'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^README: line 5: the introduction says 10; the test report has 8 scenario tests in files that cite a MITRE ATLAS technique ID\.$/m);
  assert.match(r.stderr, /^README: line 5: the introduction says 8; the test report has 6 scenario files that cite a MITRE ATLAS technique ID\.$/m);
  assert.match(r.stderr, /^README: line 5: the introduction says 0; the test report has 2 scenario tests in files that cite no MITRE ATLAS technique ID\.$/m);
});

test('a scenario file that stops citing its technique fails every ATLAS count', () => {
  const sources = { ...SOURCES, 'src/integration/INT-001.exfil.test.ts': '// Multi-step exfiltration chain.\n' };
  const r = checkCounts(COUNTED, SUITE, report(SUITE), sources);
  assert.equal(r.status, 1);
  for (const line of [5, 41]) {
    assert.match(r.stderr, new RegExp(`^README: line ${line}: .* says 8; the test report has 6 scenario tests in files that cite a MITRE ATLAS`, 'm'));
    assert.match(r.stderr, new RegExp(`^README: line ${line}: .* says 4; the test report has 3 MITRE ATLAS technique IDs`, 'm'));
  }
});

test('a scenario file the check cannot read is named, and the ATLAS counts are reported unchecked', () => {
  const { 'src/baseline/BL-001.profile.test.ts': _, ...sources } = SOURCES;
  const r = checkCounts(COUNTED, SUITE, report(SUITE), sources);
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    /^README: cannot read .*src\/baseline\/BL-001\.profile\.test\.ts, a scenario file the test report names: ENOENT: no such file or directory; the MITRE ATLAS counts are not checked\.$/m,
  );
  assert.equal(r.stderr.trim().split('\n').length, 1, r.stderr);
});

const SKIPPED_E2E_003 =
  'E2E-003 is listed as MITRE ATLAS coverage, but every test in src/e2e/E2E-003.live-network-detection.test.ts is skipped; write it as "E2E-003 (skipped)" or remove it.';

test('a skipped test the MITRE ATLAS Coverage table lists fails until it is marked as skipped', () => {
  for (const tests of ['AT-NET-001, E2E-003', 'AT-NET-001, E2E-001/003']) {
    const r = checkCounts(withAtlas(`| Exfiltration via Cyber Means | AML.T0025 | ${tests} |`));
    assert.equal(r.status, 1, tests);
    assert.equal(r.stderr.trim(), `README: line 45: ${SKIPPED_E2E_003}`);
  }
  const r = checkCounts(withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001, E2E-001, E2E-003 (skipped) |'));
  assert.equal(r.status, 0, r.stderr);
});

test('a skipped test listed in a page the MITRE ATLAS Coverage section links to fails until it is marked as skipped', () => {
  const readme = withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001 |', ' Detail: [mapping](docs/atlas.md).');
  let r = checkCounts(readme, SUITE, report(SUITE), withPage('| E2E-003 | Outbound TCP |'));
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), `README: docs/atlas.md line 6: ${SKIPPED_E2E_003}`);
  r = checkCounts(readme, SUITE, report(SUITE), withPage('| E2E-003 (skipped) | Outbound TCP |'));
  assert.equal(r.status, 0, r.stderr);
});

test('a page the MITRE ATLAS Coverage section links with a ?query is read for skipped tests', () => {
  const readme = withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001 |', ' Detail: [mapping](docs/atlas.md?x).');
  const r = checkCounts(readme, SUITE, report(SUITE), withPage('| E2E-003 | Outbound TCP |'));
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), `README: docs/atlas.md line 6: ${SKIPPED_E2E_003}`);
});

test('a page the MITRE ATLAS Coverage section links with an href whose value has spaces at its start and its end is read for skipped tests', () => {
  const readme = withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001 |', ' Detail: <a href=" docs/atlas.md ">mapping</a>.');
  const r = checkCounts(readme, SUITE, report(SUITE), withPage('| E2E-003 | Outbound TCP |'));
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), `README: docs/atlas.md line 6: ${SKIPPED_E2E_003}`);
});

test('a page the MITRE ATLAS Coverage section links with a character reference in its target is read for skipped tests', () => {
  for (const link of [' Detail: [mapping](docs/atlas&#46;md).', ' Detail: <a href="docs/atl&#x61;s.md">mapping</a>.']) {
    const readme = withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001 |', link);
    const r = checkCounts(readme, SUITE, report(SUITE), withPage('| E2E-003 | Outbound TCP |'));
    assert.equal(r.status, 1, link);
    assert.equal(r.stderr.trim(), `README: docs/atlas.md line 6: ${SKIPPED_E2E_003}`, link);
  }
});

test('a page linked from outside the MITRE ATLAS Coverage section is not read for skipped tests', () => {
  const readme = COUNTED.replace(
    'run the same 10 attack scenarios.',
    'run the same 10 attack scenarios. See [mapping](docs/atlas.md).',
  );
  const r = checkCounts(readme, SUITE, report(SUITE), withPage('| E2E-003 | Outbound TCP |'));
  assert.equal(r.status, 0, r.stderr);
});

test('a link with a malformed %-escape in the MITRE ATLAS Coverage section is named once, with no stack trace', () => {
  const r = checkCounts(withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001 |', ' Detail: [mapping](100%.md).'));
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), 'README: line 41: link target "100%.md" has a malformed %-escape; write a literal % as %25.');
});

test('a directory whose name ends in .md in the MITRE ATLAS Coverage section is not read as a page', () => {
  const sources = { ...SOURCES, 'atlas.md/README.md': '# Mapping\n' };
  const r = checkCounts(withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001 |', ' Detail: [mapping](atlas.md).'), SUITE, report(SUITE), sources);
  assert.equal(r.status, 0, r.stderr);
});

test('a ## line of a fenced code block or of an HTML block does not end the MITRE ATLAS Coverage section, and a ## line outside one does', () => {
  // CommonMark reads the ## line as code in a fenced code block, and as raw
  // HTML in a block that <div> opens, or <span> alone on a line (kind 7), up
  // to a blank line, so the table and the link below the block are still in
  // the section. withAtlas() puts the row at line 45; the four lines added
  // after the heading move it to 49.
  const below = (block, readme) => readme.replace('## MITRE ATLAS Coverage\n', `## MITRE ATLAS Coverage\n\n${block}`);
  const listed = withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001, E2E-003 |');
  const linked = withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001 |', ' Detail: [mapping](docs/atlas.md).');
  const page = withPage('| E2E-003 | Outbound TCP |');
  for (const block of ['<div>\n## Note\n</div>\n', '<span>\n## Note\n</span>\n', '```bash\n## Note\n```\n']) {
    let r = checkCounts(below(block, listed));
    assert.equal(r.status, 1, block);
    assert.equal(r.stderr.trim(), `README: line 49: ${SKIPPED_E2E_003}`, block);
    r = checkCounts(below(block, linked), SUITE, report(SUITE), page);
    assert.equal(r.status, 1, block);
    assert.equal(r.stderr.trim(), `README: docs/atlas.md line 6: ${SKIPPED_E2E_003}`, block);
  }
  // An H2 ends the section, so what is below it is not read.
  let r = checkCounts(below('## Note\n', listed));
  assert.equal(r.status, 0, r.stderr);
  r = checkCounts(below('## Note\n', linked), SUITE, report(SUITE), page);
  assert.equal(r.status, 0, r.stderr);
});

// CommonMark reads a ## line as code in a fenced code block, and as raw HTML
// in a block that <!-- opens, up to the line that holds -->, or in one that
// <div> opens, up to a blank line, as in one that an open tag or a closing
// tag alone on a line opens (kind 7), such as <span>, </span> or
// <span class="note">, so the section starts at the heading below the block,
// and the table and the link below that heading are in it. withAtlas() puts
// the row at line 45; the block and the blank line after it, added before
// the heading, move it to 49.
for (const [kind, block] of [
  ['a block that <!-- opens', '<!--\n## MITRE ATLAS Coverage\n-->\n'],
  ['a block that <div> opens', '<div>\n## MITRE ATLAS Coverage\n</div>\n'],
  ['a block that <span> opens', '<span>\n## MITRE ATLAS Coverage\n</span>\n'],
  ['a block that </span> opens', '</span>\n## MITRE ATLAS Coverage\n<span>\n'],
  ['a block that <span class="note"> opens', '<span class="note">  \n## MITRE ATLAS Coverage\n</span>\n'],
  ['a fenced code block', '```markdown\n## MITRE ATLAS Coverage\n```\n'],
]) {
  test(`a ## MITRE ATLAS Coverage line of ${kind} does not start the MITRE ATLAS Coverage section`, () => {
    const before = (readme) => readme.replace('## MITRE ATLAS Coverage\n', `${block}\n## MITRE ATLAS Coverage\n`);
    let r = checkCounts(before(withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001, E2E-003 (skipped) |')));
    assert.equal(r.status, 0, r.stderr);
    r = checkCounts(before(withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001, E2E-003 |')));
    assert.equal(r.status, 1);
    assert.equal(r.stderr.trim(), `README: line 49: ${SKIPPED_E2E_003}`);
    const linked = withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001 |', ' Detail: [mapping](docs/atlas.md).');
    r = checkCounts(before(linked), SUITE, report(SUITE), withPage('| E2E-003 | Outbound TCP |'));
    assert.equal(r.status, 1);
    assert.equal(r.stderr.trim(), `README: docs/atlas.md line 6: ${SKIPPED_E2E_003}`);
  });
}

test('a tag alone on a line that goes on with a paragraph, or a tag with text after it on its line, opens no HTML block, so the ## MITRE ATLAS Coverage line below it starts the section', () => {
  // An HTML block of kind 7 cannot interrupt a paragraph, so <span> on a
  // line that goes on with one, also lazily without the > of the block quote
  // that holds it, is paragraph text, and a tag with text after it on its
  // line opens no such block. The ## line below each is an H2, which starts
  // the section, so the section ends at the ## MITRE ATLAS Coverage heading
  // below it, and the table below that heading is not read.
  for (const block of [
    'Text.\n<span>\n## MITRE ATLAS Coverage\n</span>\n',
    '> Text.\n<span>\n## MITRE ATLAS Coverage\n</span>\n',
    '<span>Text.\n## MITRE ATLAS Coverage\n</span>\n',
  ]) {
    const before = (readme) => readme.replace('## MITRE ATLAS Coverage\n', `${block}\n## MITRE ATLAS Coverage\n`);
    const r = checkCounts(before(withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001, E2E-003 |')));
    assert.equal(r.status, 0, `${block}\n${r.stderr}`);
  }
});

test('a markdown link on a line of an HTML block that a tag alone on a line opens is not resolved, and one in a paragraph that such a line goes on with is', () => {
  // CommonMark reads each line of a block that an open tag or a closing tag
  // alone on a line opens (kind 7), up to a blank line, as raw HTML, where
  // [the page](docs/nowhere.md) is text. Such a block starts on a line that
  // follows no paragraph text, or that opens a block quote or list item,
  // also below a paragraph. It cannot interrupt a paragraph, so on a line
  // that goes on with one the tag is paragraph text, and so is the link
  // below it, as it is after the blank line that ends the block and after a
  // tag with text after it on its line.
  for (const body of [
    '<span>\nSee [the page](docs/nowhere.md).\n</span>\n',
    '</span>\nSee [the page](docs/nowhere.md).\n',
    '<img src="logo.png" />\nSee [the page](docs/nowhere.md).\n',
    '> <span>\n> See [the page](docs/nowhere.md).\n',
    'Text.\n> <span>\n> See [the page](docs/nowhere.md).\n',
    'Text.\n- <span>\n  See [the page](docs/nowhere.md).\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  for (const [body, line] of [
    ['Text.\n<span>\nSee [the page](docs/nowhere.md).\n', 13],
    ['> Text.\n> <span>\n> See [the page](docs/nowhere.md).\n', 13],
    ['- Text.\n<span>\n  See [the page](docs/nowhere.md).\n', 13],
    ['<span>\n\nSee [the page](docs/nowhere.md).\n', 13],
    ['<span>Text.\nSee [the page](docs/nowhere.md).\n', 12],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`^README: line ${line}: link target "docs/nowhere\\.md" does not exist\\.$`, 'm'), body);
  }
});

test('a tag with a no-break space after it, or in place of a space or tab in it, opens no HTML block, so a markdown link on the line below it is resolved', () => {
  // CommonMark reads only spaces and tabs as white space in a tag and after
  // the tag that opens a block of kind 7, so with a no-break space (U+00A0)
  // in either place the tag line is paragraph text, and so is the link
  // below it. With a tab in its place, the tag opens such a block, as it
  // does with a no-break space inside a quoted attribute value.
  for (const tag of ['<span> ', '<span class="note">', '</span >']) {
    const r = check(`${tag}\nSee [the page](docs/nowhere.md).\n`);
    assert.equal(r.status, 1, tag);
    assert.match(r.stderr, /^README: line 12: link target "docs\/nowhere\.md" does not exist\.$/m, tag);
  }
  for (const tag of ['<span>\t', '<span\tclass="note">', '</span\t>', '<span title="a b">']) {
    const r = check(`${tag}\nSee [the page](docs/nowhere.md).\n`);
    assert.equal(r.status, 0, `${tag}\n${r.stderr}`);
  }
});

// "constructor" and "toString" are inherited by every object, so a lookup
// that is not limited to the counts' own keys finds a function for them.
for (const key of ['nosuchkey', 'constructor', 'toString']) {
  test(`a STATEMENTS key that names no count ("${key}") fails with the key instead of a TypeError`, () => {
    // A copy of the check beside a readme-counts.mjs whose STATEMENTS has one
    // more entry, with the character reference module it imports from
    // scripts/ and the oasb command module it imports from ../bin.
    const dir = mkdtempSync(join(tmpdir(), 'check-readme-keys-'));
    try {
      const counts = pathToFileURL(join(repo, 'scripts', 'readme-counts.mjs')).href;
      mkdirSync(join(dir, 'scripts'));
      mkdirSync(join(dir, 'bin'));
      writeFileSync(join(dir, 'scripts', 'check-readme.mjs'), readFileSync(script));
      writeFileSync(
        join(dir, 'scripts', 'character-references.mjs'),
        `export * from '${pathToFileURL(join(repo, 'scripts', 'character-references.mjs')).href}';\n`,
      );
      writeFileSync(join(dir, 'bin', 'run-scenario.mjs'), `export * from '${pathToFileURL(join(repo, 'bin', 'run-scenario.mjs')).href}';\n`);
      writeFileSync(
        join(dir, 'scripts', 'readme-counts.mjs'),
        `import { STATEMENTS as REAL } from '${counts}';\n` +
          `export * from '${counts}';\n` +
          `export const STATEMENTS = [...REAL, { where: 'x', re: /(\\d+) tests/g, keys: ['${key}'] }];\n`,
      );
      const r = checkCounts(COUNTED, SUITE, report(SUITE), SOURCES, join(dir, 'scripts', 'check-readme.mjs'));
      assert.equal(r.status, 1);
      assert.doesNotMatch(r.stderr, /TypeError/);
      assert.match(
        r.stderr,
        new RegExp(
          `^README: STATEMENTS in scripts/readme-counts\\.mjs gives the x the key "${key}", which names no count this check measures \\(total, passed, .*\\)\\.$`,
          'm',
        ),
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

test('every count the README states is compared by this check and by the drift guard', () => {
  const notCounts = [...COUNTED.matchAll(NOT_COUNTS)].map((m) => [m.index, m.index + m[0].length]);
  const counts = [...COUNTED.matchAll(/\b\d+\b/g)].filter(
    (m) => !notCounts.some(([start, end]) => m.index >= start && m.index < end),
  );
  assert.equal(counts.length, 41);
  for (const m of counts) {
    const line = lineOf(COUNTED, m.index);
    const stated = Number(m[0]) + 1;
    const changed = COUNTED.slice(0, m.index) + stated + COUNTED.slice(m.index + m[0].length);
    const why = `changing ${m[0]} to ${stated} on line ${line}`;
    const r = checkCounts(changed);
    assert.equal(r.status, 1, `${why} passes check-readme`);
    assert.match(r.stderr, new RegExp(`^README: line ${line}: .* says ${stated}; `, 'm'), `${why}: ${r.stderr}`);
    const { drift } = compareCounts(report(SUITE), changed, source);
    assert.ok(
      drift.some((d) => d.startsWith(`README line ${line} `)),
      `${why} is not drift for check-test-counts: ${JSON.stringify(drift)}`,
    );
  }
});

test('a report written in another checkout is read by each file\'s path from src/', () => {
  const r = checkCounts(COUNTED, SUITE, report(SUITE, '/elsewhere/oasb-clone'));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /test counts match the test report: 15 tests, 14 passing, 1 skipped, 10 attack scenarios/);
});

test('a report without testResults is reported by the field it lacks', () => {
  const r = checkCounts(COUNTED, SUITE, { numTotalTests: 1 });
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    /^README: cannot read the test report .*report\.json: it has no "testResults" list, so it is not a vitest JSON report; write the report with: npx vitest run --reporter=json --outputFile=<report\.json>$/m,
  );
  assert.doesNotMatch(r.stderr, /Cannot read properties/);
});

test('a report entry that is not a file or test result is reported by the entry', () => {
  for (const [testResults, entry] of [
    [[{ name: '/x/src/atomic/a.test.ts' }], 'testResults\\[0\\] has no "name" or no "assertionResults" list'],
    [[{ name: '/x/src/atomic/a.test.ts', assertionResults: [null] }], 'testResults\\[0\\]\\.assertionResults\\[0\\] is not a test result with a string "status"'],
    [[{ name: '/x/src/atomic/a.test.ts', assertionResults: [{ status: 'passed' }, {}] }], 'testResults\\[0\\]\\.assertionResults\\[1\\] is not a test result with a string "status"'],
    [[{ name: '/x/src/atomic/a.test.ts', assertionResults: [{ status: 1 }] }], 'testResults\\[0\\]\\.assertionResults\\[0\\] is not a test result with a string "status"'],
  ]) {
    const r = checkCounts(COUNTED, SUITE, { testResults });
    assert.equal(r.status, 1);
    assert.match(r.stderr, new RegExp(`^README: cannot read the test report .*report\\.json: ${entry}; write the report with: `, 'm'));
    assert.doesNotMatch(r.stderr, /Cannot read properties/);
  }
});

test('a README path that does not exist is named, with no stack trace', () => {
  const dir = mkdtempSync(join(tmpdir(), 'check-readme-missing-'));
  try {
    const missing = join(dir, 'missing.md');
    for (const args of [['--no-counts', missing], [missing]]) {
      const r = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
      assert.equal(r.status, 1, args.join(' '));
      assert.equal(r.stderr, `README: cannot read the README ${missing}: ENOENT: no such file or directory\n`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a test report path that does not exist is named once', () => {
  const dir = mkdtempSync(join(tmpdir(), 'check-readme-missing-'));
  try {
    const missing = join(dir, 'missing.json');
    writeFileSync(join(dir, 'README.md'), COUNTED);
    const r = spawnSync(process.execPath, [script, '--tests', missing, join(dir, 'README.md')], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /^README: cannot read the test report .*missing\.json: ENOENT: no such file or directory$/m);
    assert.equal(r.stderr.split(missing).length, 2, r.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('--help prints the usage on stdout and exits 0', () => {
  for (const flag of ['--help', '-h']) {
    const r = spawnSync(process.execPath, [script, flag], { encoding: 'utf8' });
    assert.equal(r.status, 0, `${flag}: ${r.stderr}`);
    assert.match(r.stdout, USAGE, flag);
    assert.equal(r.stderr, '', flag);
  }
});

test('arguments the check does not take print the usage on stderr and exit 1', () => {
  for (const args of [['--tests'], ['--verbose'], ['a.md', 'b.md'], ['--no-counts', '--tests', 'report.json']]) {
    const r = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
    assert.equal(r.status, 1, args.join(' '));
    assert.match(r.stderr, USAGE, args.join(' '));
  }
});

// Collecting the suite needs vitest, which the release smoke installs after
// its first step.
const vitestInstalled = existsSync(join(repo, 'node_modules', 'vitest', 'package.json'));

test(
  'without --tests the check collects the suite, matches the repository README and leaves no adapter directory',
  { skip: !vitestInstalled && 'vitest is not installed; run npm ci', timeout: 300_000 },
  () => {
    const tmp = mkdtempSync(join(tmpdir(), 'check-readme-collect-'));
    try {
      const r = spawnSync(process.execPath, [script], {
        encoding: 'utf8',
        env: { ...process.env, TMPDIR: tmp, TMP: tmp, TEMP: tmp },
      });
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.stdout, /README test counts match the collected suite: \d+ tests, \d+ not skipped/);
      assert.match(r.stdout, /^ {3}README capture of `npx @opena2a\/oasb AT-AI-001` matches the collected suite: \d+ tests? in \d+ test files?\.$/m);
      assert.match(r.stdout, /^ {3}Its full output docs\/captures\/quick-start\.txt shows the \d+ tests? not skipped and holds each line of the capture\.$/m);
      assert.deepEqual(
        readdirSync(tmp).filter((name) => /^(arp|llmg|rbuf)-lab-/.test(name)),
        [],
        'collecting the suite left adapter data directories in the temp directory',
      );
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  },
);

// The adapters src/harness/create-adapter.ts selects by OASB_ADAPTER besides
// the default. The README counts are those of the default adapter, so these
// are collected with `vitest list`, which collects as the check does.
const OTHER_ADAPTERS = ['llm-guard', 'rebuff'];

test(
  'collecting the suite with each other adapter leaves no adapter directory',
  { skip: !vitestInstalled && 'vitest is not installed; run npm ci', timeout: 300_000 },
  () => {
    for (const adapter of OTHER_ADAPTERS) {
      const tmp = mkdtempSync(join(tmpdir(), 'check-readme-collect-'));
      try {
        const r = spawnSync(process.execPath, [join(repo, 'node_modules', 'vitest', 'vitest.mjs'), 'list'], {
          cwd: repo,
          encoding: 'utf8',
          env: { ...process.env, OASB_ADAPTER: adapter, TMPDIR: tmp, TMP: tmp, TEMP: tmp },
        });
        assert.equal(r.status, 0, `${adapter}: ${r.stderr}`);
        assert.match(r.stdout, /^src\/atomic\/ai-layer\/AT-AI-001\.prompt-input-scan\.test\.ts > /m, adapter);
        assert.deepEqual(
          readdirSync(tmp).filter((name) => /^(arp|llmg|rbuf)-lab-/.test(name)),
          [],
          `collecting the suite with OASB_ADAPTER=${adapter} left adapter data directories in the temp directory`,
        );
      } finally {
        rmSync(tmp, { recursive: true, force: true });
      }
    }
  },
);

test('a badge whose message starts with a number fails, also without the count check', () => {
  const r = check(
    '[![Tests](https://img.shields.io/badge/tests-14%20passing-brightgreen)](https://example.com/oasb)\n' +
      '[![MITRE ATLAS](https://img.shields.io/badge/MITRE%20ATLAS-15%20techniques-teal)](https://atlas.mitre.org/)\n' +
      '![count](https://img.shields.io/badge/12-scenarios)\n',
  );
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^README: line 11: the badge "tests: 14 passing" states a number typed into its URL, which the count check does not read; /m);
  assert.match(r.stderr, /^README: line 12: the badge "MITRE ATLAS: 15 techniques" states a number typed into its URL/m);
  assert.match(r.stderr, /^README: line 13: the badge "12" states a number typed into its URL/m);
  assert.match(r.stderr, /show the CI status badge, which shows the result of the latest CI run of the suite\.$/m);
});

test('a badge whose message is text, the CI status badge and a badge in a code block pass', () => {
  const r = check(
    '[![Status: stable](https://img.shields.io/badge/status-stable-green)](docs/guide.md)\n' +
      '[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)\n' +
      '![a dash](https://img.shields.io/badge/node-built--in-blue)\n' +
      '[![CI](https://github.com/opena2a-org/oasb/actions/workflows/ci.yml/badge.svg)](https://example.com/oasb)\n' +
      '\n```md\n![Tests](https://img.shields.io/badge/tests-14%20passing-brightgreen)\n```\n',
  );
  assert.equal(r.status, 0, r.stderr);
});

test("this repository's README has no badge that states a number and shows the CI status badge", () => {
  const r = spawnSync(process.execPath, [script, '--no-counts', join(repo, 'README.md')], { encoding: 'utf8' });
  assert.doesNotMatch(r.stderr, /states a number typed into its URL/);
  assert.equal(r.status, 0, r.stderr);
  assert.match(readFileSync(join(repo, 'README.md'), 'utf8'), /\(https:\/\/github\.com\/opena2a-org\/oasb\/actions\/workflows\/ci\.yml\/badge\.svg\?branch=main\)/);
});

test('the Quick Start comment and the scoring-engine and pinned counts are each checked', () => {
  const r = checkCounts(
    COUNTED.replace('Full suite: 15 tests (14 pass', 'Full suite: 13 tests (12 pass')
      .replace('**2 scoring-engine unit tests**', '**1 scoring-engine unit tests**')
      .replace('| Pinned benchmark harness tests | 3 |', '| Pinned benchmark harness tests | 2 |'),
  );
  assert.equal(r.status, 1);
  assert.match(r.stderr, /line 10: the Quick Start comment says 13; the test report has 15 tests\./);
  assert.match(r.stderr, /line 10: the Quick Start comment says 12; the test report has 14 passing tests\./);
  assert.match(r.stderr, /line 15: the Counts note says 1; the test report has 2 scoring-engine tests/);
  assert.match(
    r.stderr,
    /line 36: the "Pinned benchmark harness tests" row says 2; the test report has 3 tests in src\/benchmark\/pinned\./,
  );
});

test('the per-group comments and table rows are counted per source directory', () => {
  const r = checkCounts(
    COUNTED.replace('# 3 E2E tests', '# 4 E2E tests')
      .replace('# 3 tests across 2 integration scenarios', '# 3 tests across 3 integration scenarios')
      .replace('| Real OS detection | 2 |', '| Real OS detection | 3 |')
      .replace('| Scoring-engine unit tests | 2 |', '| Scoring-engine unit tests | 5 |'),
  );
  assert.equal(r.status, 1);
  assert.match(r.stderr, /the test:e2e comment says 4; the test report has 3 tests in src\/e2e\./);
  assert.match(r.stderr, /the test:integration comment says 3; the test report has 2 test files in src\/integration\./);
  assert.match(r.stderr, /the "Real OS detection" row says 3; the test report has 2 tests in src\/e2e \(live monitors\)\./);
  assert.match(
    r.stderr,
    /the "Scoring-engine unit tests" row says 5; the test report has 2 tests in src\/benchmark outside src\/benchmark\/pinned\./,
  );
});

test('an OpenA2A CLI command the CLI does not have fails, in a code block or in prose', () => {
  const r = check('```bash\nopena2a benchmark run\nopena2a benchmark ./agent --technique T0015\n```\n\nRun `opena2a benchmark run --format json` in CI.\n');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^README: line 12: the OpenA2A CLI has no "benchmark run" subcommand: /m);
  assert.match(r.stderr, /^README: line 13: the OpenA2A CLI has no --technique option; /m);
  assert.match(r.stderr, /^README: line 16: the OpenA2A CLI has no "benchmark run" subcommand: /m);
  assert.match(r.stderr, /opena2a benchmark and hackmyagent secure -b oasb-1 check the OASB-1 controls/);
});

test('the OpenA2A CLI and HackMyAgent benchmark commands that exist pass', () => {
  const r = check(
    '```bash\nopena2a benchmark ./my-agent --level L2 --format json\nhackmyagent secure ./my-agent -b oasb-1\n```\n\nThe scenarios run with `npm test`; a run of them is not an `opena2a benchmark` option.\n',
  );
  assert.equal(r.status, 0, r.stderr);
});

test('this repository\'s README shows no OpenA2A CLI command the CLI does not have', () => {
  const r = spawnSync(process.execPath, [script, '--no-counts', join(repo, 'README.md')], { encoding: 'utf8' });
  assert.doesNotMatch(r.stderr, /the OpenA2A CLI has no /);
  assert.equal(r.status, 0, r.stderr);
});

test('a benchmark command whose comment names levels the command does not select fails', () => {
  const r = check(
    '```bash\n' +
      'opena2a benchmark ./my-agent --level L2   # levels L1, L2 and L3\n' +
      'opena2a benchmark ./my-agent              # OASB-1 controls at level L2\n' +
      'hackmyagent secure ./my-agent -b oasb-1 -l L3 # level L3 only\n' +
      '```\n',
  );
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    /^README: line 12: the comment names levels L1, L2 and L3, but `opena2a benchmark` with level L2 checks the OASB-1 controls of levels L1 and L2; /m,
  );
  assert.match(
    r.stderr,
    /^README: line 13: the comment names level L2, but `opena2a benchmark` with level L1 \(no --level\) checks the OASB-1 controls of level L1; /m,
  );
  assert.match(
    r.stderr,
    /^README: line 14: the comment names level L3, but `hackmyagent secure -b oasb-1` with level L3 checks the OASB-1 controls of levels L1, L2 and L3; /m,
  );
  assert.match(r.stderr, /a level adds its controls to those of the levels below it/);
});

test('a benchmark command whose comment names the levels it selects, or no level, passes', () => {
  const r = check(
    '```bash\n' +
      'opena2a benchmark ./my-agent                 # OASB-1 controls at level L1\n' +
      'opena2a benchmark ./my-agent --level=l2      # OASB-1 controls of levels L1 and L2\n' +
      'opena2a benchmark ./my-agent --format json   # rating, compliance and control coverage as JSON\n' +
      'hackmyagent secure ./my-agent -b oasb-1 --level L3 # levels L1, L2 and L3\n' +
      'hackmyagent secure ./my-agent -l L2          # no -b oasb-1: not a benchmark run, L3 not read\n' +
      '```\n\n' +
      'In prose, `opena2a benchmark ./my-agent --level L2` is followed by text about L3 that is not a comment.\n',
  );
  assert.equal(r.status, 0, r.stderr);
});

test("this repository's README names the levels each benchmark command checks", () => {
  const r = spawnSync(process.execPath, [script, '--no-counts', join(repo, 'README.md')], { encoding: 'utf8' });
  assert.doesNotMatch(r.stderr, /the comment names level/);
  assert.equal(r.status, 0, r.stderr);
});

test('a failing test is not counted as passing', () => {
  const r = checkCounts(COUNTED, { ...SUITE, 'src/baseline/BL-001.profile.test.ts': [0, 1, 0] });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /line 10: the Quick Start comment says 14; the test report has 13 passing tests\./);
  assert.match(r.stderr, /the "npm test total" row says 14; the test report has 13 passing tests\./);
});

test('a test file that no table row counts is reported', () => {
  const r = checkCounts(COUNTED, { ...SUITE, 'src/harness/adapter.test.ts': [1, 0, 0] });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no row of the "What Gets Tested" table counts the tests in src\/harness\/adapter\.test\.ts\./);
});

test('a count whose wording changed is reported as not found, not skipped', () => {
  const r = checkCounts(COUNTED.replace('# 3 atomic detection tests', '# 3 atomic tests'));
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    /the test:atomic comment .* was not found; if its wording changed, update STATEMENTS in scripts\/readme-counts\.mjs\./,
  );
});

test('a README without the stated counts fails unless --no-counts is given', () => {
  const r = checkCounts(HEAD + 'Body.\n');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /the introduction .* was not found/);
  assert.equal(check('Body.\n').status, 0);
});

test('inline links that resolve pass', () => {
  const r = check('See [setup](docs/guide.md#setup-steps) and [top](#quick-start).\n');
  assert.equal(r.status, 0, r.stderr);
});

test('inline link to a missing file fails', () => {
  const r = check('See [setup](docs/nowhere.md).\n');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /"docs\/nowhere\.md" does not exist/);
});

test('reference-style definition to a missing file fails', () => {
  const r = check('See [the guide][g].\n\n[g]: docs/nowhere.md\n');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /line 13: link target "docs\/nowhere\.md" does not exist/);
});

test('reference-style definition with a missing anchor fails', () => {
  const r = check('See [the guide][g].\n\n[g]: docs/guide.md#no-such-heading "Guide"\n');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /anchor "#no-such-heading" has no matching heading in docs\/guide\.md/);
});

test('reference-style definitions that resolve pass, including angle brackets and titles', () => {
  const r = check(
    'See [a][a], [b][b] and [c][c].\n\n' +
      '[a]: docs/guide.md#setup-steps\n' +
      '[b]: <docs/guide.md> "Guide"\n' +
      '  [c]: #guide\n' +
      '[d]: https://example.com/missing.md\n',
  );
  assert.equal(r.status, 0, r.stderr);
});

test('footnote definitions are not read as links', () => {
  const r = check('A claim.[^1]\n\n[^1]: See the methodology section.\n');
  assert.equal(r.status, 0, r.stderr);
});

test('HTML href to a missing file fails', () => {
  const r = check('<p><a href="docs/missing.html">Missing</a></p>\n');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /line 11: link target "docs\/missing\.html" does not exist/);
});

test('HTML href with a missing anchor fails', () => {
  const r = check("<a href='#no-such-heading'>Jump</a>\n");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /anchor "#no-such-heading" has no matching heading in README\.md/);
});

test('HTML hrefs that resolve or are absolute pass', () => {
  const r = check(
    '<a href="docs/guide.md#setup-steps">Setup</a> <a HREF="#guide">Guide</a>\n' +
      '<a href="https://example.com/missing.md">External</a> <a href="mailto:a@example.com">Mail</a>\n',
  );
  assert.equal(r.status, 0, r.stderr);
});

test('a link target that starts with // is not looked up, and the ?query of another is not read as part of its path', () => {
  // A browser follows //example.com/x to that host, ?x to the page that
  // holds the link and docs/guide.md?x to docs/guide.md.
  const lines = [
    'p [y](//example.com/x)',
    'p [y](?x)',
    'p <a href="docs/guide.md?x">y</a>',
    'p <a href="//example.com/missing.md">y</a> and ![z](//example.com/missing.png)',
    'p [y][g]\n\n[g]: //example.com/missing.md',
    'p [y](docs/guide.md?x#setup-steps) and [z](?x#guide)',
    'p [y](docs/guide.md?q=100%)',
  ];
  for (const line of lines) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 0, `${line}\n${r.stderr}`);
  }
});

test('a link target with a ?query still fails when its path or anchor names nothing', () => {
  const pages = { 'x.md/README.md': '# X\n\n## Setup\n' };
  const cases = [
    ['p [y](docs/nowhere.md?x)', 'link target "docs/nowhere.md?x" does not exist.'],
    ['p <a href="docs/nowhere.md?x">y</a>', 'link target "docs/nowhere.md?x" does not exist.'],
    ['p [y](docs/guide.md?x#no-such-heading)', 'anchor "#no-such-heading" has no matching heading in docs/guide.md.'],
    ['p [y](?x#no-such-heading)', 'anchor "#no-such-heading" has no matching heading in README.md.'],
    // A ? after the # is part of the anchor.
    ['p [y](docs/guide.md#setup-steps?x)', 'anchor "#setup-steps?x" has no matching heading in docs/guide.md.'],
    [
      'p [y](x.md?q#setup)',
      'link target "x.md?q#setup" is a directory, so its anchor names no heading; link the page in x.md that holds the heading.',
    ],
  ];
  for (const [line, message] of cases) {
    const r = check(`${line}\n`, pages);
    assert.equal(r.status, 1, line);
    assert.equal(r.stderr.trim(), `README: line 11: ${message}`, line);
  }
});

test('links inside inline code and fenced blocks are ignored', () => {
  const r = check(
    'Write `<a href="docs/missing.html">` or `[x]: nowhere.md` in prose.\n\n' +
      '```html\n<a href="docs/missing.html">x</a>\n```\n\n' +
      '```md\n[x]: docs/nowhere.md\n```\n',
  );
  assert.equal(r.status, 0, r.stderr);
});

test('links CommonMark renders with spaces, escapes, code spans or > in an attribute are read', () => {
  const lines = [
    '[x]( docs/nowhere.md )',
    '[x](docs/nowhere.md "T" )',
    '[x](docs/nowhere.md "a \\" b")',
    '[`x`]: docs/nowhere.md',
    '[a\\]b]: docs/nowhere.md',
    '<a title="a>b" href="docs/nowhere.md">x</a>',
    'A ``code ` x`` then [x](docs/nowhere.md) and `y`.',
    'A ``code ` x`` then <a href="docs/nowhere.md">x</a> and `y`.',
  ];
  for (const line of lines) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 1, line);
    assert.match(r.stderr, /line 11: link target "docs\/nowhere\.md" does not exist/, line);
  }
});

test('inline destinations in angle brackets, with balanced parentheses or with escapes resolve', () => {
  const pages = { 'docs/a(b).md': '# A\n\n## Setup\n', 'docs/my guide.md': '# Mine\n', 'docs/a(b(c)).md': '# C\n' };
  const lines = [
    '[x](<docs/guide.md>)',
    '[x]( <docs/guide.md#setup-steps> "Guide" )',
    '[x](<docs/my guide.md>)',
    '[x](docs/a(b).md)',
    '[x](docs/a(b).md#setup "A")',
    '[x](docs/a(b(c)).md)',
    '[x](docs/a\\(b\\).md)',
    'See ([x](docs/a(b).md)) and [y](<docs/guide.md>).',
  ];
  for (const line of lines) {
    const r = check(`${line}\n`, pages);
    assert.equal(r.status, 0, `${line}\n${r.stderr}`);
  }
});

test('inline destinations in angle brackets or with parentheses that name no file fail with the path', () => {
  const cases = [
    ['[x](<docs/nowhere.md>)', 'docs/nowhere.md'],
    ['[x](<docs/no where.md> "T")', 'docs/no where.md'],
    ['[x](docs/a(b).md)', 'docs/a(b).md'],
    ['[x](docs/a\\)b.md)', 'docs/a)b.md'],
  ];
  for (const [line, target] of cases) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 1, line);
    assert.ok(r.stderr.includes(`line 11: link target "${target}" does not exist`), `${line}\n${r.stderr}`);
  }
});

test('a destination CommonMark does not read as a link is not checked', () => {
  const r = check('[x](<docs/nowhere.md) and [y](docs/a(b.md) and [z](<docs/a<b.md>)\n');
  assert.equal(r.status, 0, r.stderr);
});

test('a code span ends at the next run of as many backticks, and an href inside a quoted attribute is not read', () => {
  const r = check(
    'Write ``a ` [y](docs/nowhere.md) `` and ```b `` <a href="docs/nowhere.md">```.\n\n' +
      '<a title="x href=\'docs/nowhere.md\'" href="docs/guide.md">Guide</a>\n',
  );
  assert.equal(r.status, 0, r.stderr);
});

test('a backslash-escaped backtick does not open a code span; a backslash inside a code span does not stop it closing', () => {
  const read = [
    '\\`[x](docs/nowhere.md)\\`',
    '\\`<a href="docs/nowhere.md">x</a>\\`',
    '\\``[x](docs/nowhere.md)``',
    '`a\\` [x](docs/nowhere.md)',
  ];
  for (const line of read) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 1, line);
    assert.match(r.stderr, /line 11: link target "docs\/nowhere\.md" does not exist/, line);
  }
  for (const line of ['\\\\`[x](docs/nowhere.md)\\\\`', '\\```[x](docs/nowhere.md)``']) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 0, `${line}\n${r.stderr}`);
  }
});

test('a backslash escapes only ASCII punctuation in a link destination, so a space after one ends it', () => {
  // The backslash is text and the space ends the destination; " b.md)" is
  // not a title, so the line holds no link.
  const r = check('[x](docs/a\\ b.md)\n');
  assert.equal(r.status, 0, r.stderr);
  // Before a letter a backslash is text that stays in the destination.
  const letter = check('[x](docs/no\\where.md)\n');
  assert.equal(letter.status, 1);
  assert.ok(letter.stderr.includes('line 11: link target "docs/no\\where.md" does not exist'), letter.stderr);
});

test('the title of a link is not read again as text; links after the link are read', () => {
  for (const line of ['[x](docs/guide.md "](docs/nowhere.md) )")', '[x](docs/guide.md "[y](docs/nowhere.md)")']) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 0, `${line}\n${r.stderr}`);
  }
  const r = check('[x](docs/guide.md "T") and [y](docs/nowhere.md)\n');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /line 11: link target "docs\/nowhere\.md" does not exist/);
});

test('](target) is read only after link text that a [ no backslash escapes opens', () => {
  for (const line of [
    'foo](docs/nowhere.md)',
    '[x\\](docs/nowhere.md)',
    '\\[x](docs/nowhere.md)',
    '[x]y](docs/nowhere.md)',
    '[x](docs/guide.md) y](docs/nowhere.md)',
  ]) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 0, `${line}\n${r.stderr}`);
  }
  for (const line of ['[x\\\\](docs/nowhere.md)', '[x\\]y](docs/nowhere.md)', '[a [b] c](docs/nowhere.md)']) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 1, line);
    assert.match(r.stderr, /line 11: link target "docs\/nowhere\.md" does not exist/, line);
  }
});

test('link text that holds a link is not read as a link; an image\'s text may hold one', () => {
  for (const line of ['[a [b](docs/guide.md) c](docs/nowhere.md)', '[[b](docs/guide.md)](docs/nowhere.md)']) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 0, `${line}\n${r.stderr}`);
  }
  for (const line of ['![a [b](docs/guide.md) c](docs/nowhere.md)', '[![b](docs/guide.md)](docs/nowhere.md)']) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 1, line);
    assert.match(r.stderr, /line 11: link target "docs\/nowhere\.md" does not exist/, line);
  }
});

test('a [ or ] inside an autolink or raw HTML neither opens nor closes link text', () => {
  for (const line of [
    '[see <https://example.org/a]b> here](docs/nowhere.md)',
    '[a <b title="]"> c](docs/nowhere.md)',
    "[a <b title='\"]' data-x=a]b> c](docs/nowhere.md)",
    '[a <!-- ] --> b](docs/nowhere.md)',
    '[a <?x ] ?> b](docs/nowhere.md)',
    '[a <!DOCTYPE ]> b](docs/nowhere.md)',
    '[a <![CDATA[ ] ]]> b](docs/nowhere.md)',
  ]) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 1, line);
    assert.match(r.stderr, /line 11: link target "docs\/nowhere\.md" does not exist/, line);
  }
  for (const line of [
    '<b title="[">x](docs/nowhere.md)',
    '<https://example.org/[>x](docs/nowhere.md)',
    '[a <b title="](docs/nowhere.md)">',
    '[a <b c=](docs/nowhere.md)>',
    // <!--> and <!---> are whole comments, so the ] after one closes the
    // link text.
    '[a <!-->] --> b](docs/nowhere.md)',
    '[a <!--->] --> b](docs/nowhere.md)',
  ]) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 0, `${line}\n${r.stderr}`);
  }
  const wrapped = check('[a <b title="]">\nc](docs/nowhere.md)\n');
  assert.equal(wrapped.status, 1);
  assert.match(wrapped.stderr, /line 12: link target "docs\/nowhere\.md" does not exist/);
});

test('a [ or ] inside raw HTML that ends on a later line of its paragraph neither opens nor closes link text', () => {
  // commonmark.js 0.31.2 and markdown-it 14.1.0 read raw HTML in the lines
  // of a paragraph joined by line breaks, so a tag's quoted value or white
  // space may hold the break, and a comment, processing instruction, CDATA
  // section or declaration may end on a later line. Both render each of
  // these with a link to docs/nowhere.md, on the paragraph's last line.
  for (const body of [
    '[a <b title="]\n"> b](docs/nowhere.md)\n',
    '[a <b title="]\nc\n"> b](docs/nowhere.md)\n',
    '> [a <b title="]\n> "> b](docs/nowhere.md)\n',
    '> [a <b title="]\n"> b](docs/nowhere.md)\n',
    '- [a <b title="]\n  "> b](docs/nowhere.md)\n',
    '[a <!-- ]\n--> b](docs/nowhere.md)\n',
    '[a <? ]\n?> b](docs/nowhere.md)\n',
    '[a <![CDATA[ ]\n]]> b](docs/nowhere.md)\n',
    '[a <!X ]\nb> c](docs/nowhere.md)\n',
    // The > of a block quote that a line goes on with is no part of the
    // paragraph's text, so it ends no tag or declaration, while a > that
    // starts the text of a line 4 or more columns in ends a closing tag.
    '> [a <b\n> title="]"> b](docs/nowhere.md)\n',
    '> [a <!X ]\n> b> c](docs/nowhere.md)\n',
    '[a </b\n    > b](docs/nowhere.md)\n',
    // A backtick inside such a tag opens no code span.
    'x <b title="`\n"> [z](docs/nowhere.md) y`\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    const line = 10 + body.trimEnd().split('\n').length;
    assert.match(r.stderr, new RegExp(`line ${line}: link target "docs/nowhere\\.md" does not exist`), body);
  }
  // They render none of these with a link: the [ or ] is inside raw HTML
  // that ends on the next line, or that line starts inside it and holds no
  // link or definition.
  for (const body of [
    '<b title="[\n">x](docs/nowhere.md)\n',
    'x <!-- [\n-->x](docs/nowhere.md)\n',
    '<b title="x\n[y](docs/nowhere.md)">\n',
    '<b title="x\n[a]: docs/nowhere.md">\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('a < that opens no autolink or raw HTML in its paragraph is text, so a ] after it closes link text', () => {
  for (const line of [
    '[a <b title="]" / > c](docs/nowhere.md)',
    '[a <a:x]y> c](docs/nowhere.md)',
    '[a \\<b title="]"> c](docs/nowhere.md)',
    '[a <!-- ] c](docs/nowhere.md)',
  ]) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 0, `${line}\n${r.stderr}`);
  }
});

test('of a code span, an autolink and raw HTML, the one that starts first holds the others as text', () => {
  for (const line of [
    '[a <https://example.org/`]> c](docs/nowhere.md) `x`',
    '[a <b title="`]"> c](docs/nowhere.md) `x`',
    '<b `x` title="["> c](docs/nowhere.md)',
    '`<b title="`[x](docs/nowhere.md)">',
  ]) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 1, line);
    assert.match(r.stderr, /line 11: link target "docs\/nowhere\.md" does not exist/, line);
  }
  const r = check('[a <b `x` title="]"> c](docs/nowhere.md)\n');
  assert.equal(r.status, 0, r.stderr);
});

test("an inline link's target or title may hold a backtick", () => {
  const target = check('[x](`docs/nowhere.md`)\n');
  assert.equal(target.status, 1);
  assert.ok(target.stderr.includes('line 11: link target "`docs/nowhere.md`" does not exist'), target.stderr);
  const title = check('[x](docs/guide.md "`") and [y](docs/nowhere.md "`")\n');
  assert.equal(title.status, 1);
  assert.match(title.stderr, /line 11: link target "docs\/nowhere\.md" does not exist/);
});

test('an href is read after a backtick inside a tag, a comment, an autolink or a link title, which opens no code span', () => {
  // commonmark.js 0.31.2 and markdown-it 14.1.0 render each of these with
  // the href: the backtick inside the tag, the comment, the autolink or the
  // title is text, so the backtick before y or z opens no code span with it.
  for (const body of [
    '<a title="`" href="docs/nowhere.md">x</a> `y`\n',
    'x <!-- ` --> <a href="docs/nowhere.md">x</a> `y`\n',
    'x <https://example.org/`> <a href="docs/nowhere.md">x</a> `y`\n',
    '[x](docs/guide.md "`") <a href="docs/nowhere.md">y</a> `z`\n',
    '| h |\n| - |\n| <a title="`" href="docs/nowhere.md">x</a> `y` |\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    const line = 10 + body.trimEnd().split('\n').length;
    assert.match(r.stderr, new RegExp(`line ${line}: link target "docs/nowhere\\.md" does not exist`), body);
  }
  // Both render this one without the href: a code span opens at the
  // backtick after the tag and holds the <a>.
  const held = check('<b title="`"> `x <a href="docs/nowhere.md">y</a> `\n');
  assert.equal(held.status, 0, held.stderr);
});

test('an href is read in a tag that starts on an earlier line of its paragraph, and not inside another tag\'s quoted value, a comment or a link title', () => {
  // markdown-it 14.1.0 and commonmark.js 0.31.2 render each of these with
  // the <a>, and parse5 7.3.0, which parses HTML as the HTML standard
  // does, reads a link to docs/nowhere.md in what they render. The href is
  // on the paragraph's last line, in a tag that starts on an earlier line,
  // also in a block quote, in a list item or after a code span that runs on
  // to the line the tag starts on, or in a tag after one that does.
  for (const [body, line] of [
    ['<a title="x\ny" href="docs/nowhere.md">z</a>\n', 12],
    ['x <a title="x"\nhref="docs/nowhere.md">z</a>\n', 12],
    ['<a title="x\ny\nz" href="docs/nowhere.md">w</a>\n', 13],
    ['> <a title="x\n> y" href="docs/nowhere.md">z</a>\n', 12],
    ['- <a title="x\n  y" href="docs/nowhere.md">z</a>\n', 12],
    ['a `x\ny` <a title="p\nq" href="docs/nowhere.md">z</a>\n', 13],
    ['<b title="x\ny">z</b> <a href="docs/nowhere.md">w</a>\n', 12],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`^README: line ${line}: link target "docs/nowhere\\.md" does not exist\\.$`, 'm'), body);
  }
  // parse5 reads no link to docs/nowhere.md in what they render of these:
  // the <a> is inside the quoted value of another tag, which may hold a
  // line break, in a paragraph, a block quote, a heading or a table cell;
  // inside a comment, a processing instruction, a declaration, a CDATA
  // section or a link's title; or it is text, as a backslash escapes its <
  // or no white space follows its quoted value.
  for (const body of [
    '<b title="<a href=\'docs/nowhere.md\'>">x</b>\n',
    '<b title="x\n<a href=\'docs/nowhere.md\'>">\n',
    'x <b title=\'<a href="docs/nowhere.md">\'>y</b>\n',
    '> <b title="<a href=\'docs/nowhere.md\'>">x</b>\n',
    '## <b title="<a href=\'docs/nowhere.md\'>">x</b>\n',
    '| h |\n| - |\n| <b title="<a href=\'docs/nowhere.md\'>">x</b> |\n',
    'x <!-- <a href="docs/nowhere.md"> -->\n',
    'x <? <a href="docs/nowhere.md"> ?>\n',
    'x <!X <a href="docs/nowhere.md">\n',
    'x <![CDATA[ <a href="docs/nowhere.md"> ]]>\n',
    '[x](docs/guide.md "<a href=\'docs/nowhere.md\'>")\n',
    '\\<a href="docs/nowhere.md">x\n',
    '<a href="docs/nowhere.md"y>x</a>\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('an href is read in a tag after the first > inside a processing instruction or CDATA section, or after a --!> inside a comment, where a browser ends it', () => {
  // A browser reads <? and <![CDATA[ as the start of a bogus comment, which
  // ends at the first > after it, and ends a comment at a --!> after its
  // <!--, before the ?>, ]]> or --> at which CommonMark ends each of these.
  // commonmark.js 0.31.2 and markdown-it 14.1.0 (html: true) pass each of
  // these on as raw HTML, and parse5 7.3.0 reads a link to docs/nowhere.md
  // in what they render: in a tag after that end, on its line or on a later
  // line of the paragraph, also in a heading, a table row, a block quote or
  // a list item, in a tag that CommonMark reads as text and the HTML
  // tokenizer as a tag, such as <a b="c"href="docs/nowhere.md">, and after
  // a comment or a bogus comment that ends before the tag.
  for (const [body, line] of [
    ['x <? > <a href="docs/nowhere.md">y</a> ?>\n', 11],
    ['x <![CDATA[ > <a href="docs/nowhere.md">y</a> ]]>\n', 11],
    ['x <!-- --!> <a href="docs/nowhere.md">y</a> -->\n', 11],
    ['x <!----!> <a href="docs/nowhere.md">y</a> -->\n', 11],
    ['x <? >\n<a href="docs/nowhere.md">y</a> ?>\n', 12],
    ['x <? > <a title="z"\nhref="docs/nowhere.md">y</a> ?>\n', 12],
    ['## x <? > <a href="docs/nowhere.md">y</a> ?>\n', 11],
    ['| h |\n| - |\n| x <? > <a href="docs/nowhere.md">y</a> ?> |\n', 13],
    ['> x <? >\n> <a href="docs/nowhere.md">y</a> ?>\n', 12],
    ['- x <![CDATA[ >\n  <a href="docs/nowhere.md">y</a> ]]>\n', 12],
    ["x <? > <A HREF='docs/nowhere.md'>y</A> ?>\n", 11],
    ['x <? > <a b"c href="docs/nowhere.md">y</a> ?>\n', 11],
    ['x <? > <a/href="docs/nowhere.md">y</a> ?>\n', 11],
    ['x <? > <a b="c"href="docs/nowhere.md">y</a> ?>\n', 11],
    ['x <!-- --!> <? > <a href="docs/nowhere.md"> ?> -->\n', 11],
    ['x <? > </> <a href="docs/nowhere.md">y</a> ?>\n', 11],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`^README: line ${line}: link target "docs/nowhere\\.md" does not exist\\.$`, 'm'), body);
  }
  // parse5 reads no link to docs/nowhere.md in what they render of these:
  // the first > after the <? or <![CDATA[ is the tag's own; the --!> of
  // <!--!> and <!---!> takes its dashes from the <!--, so the comment runs
  // on to the -->; the tag is inside a comment or a bogus comment that the
  // rest opens, from <!--, <?, <! or </ and a space, or inside the quoted
  // value of another tag; the href is that of a closing tag; the tag's
  // first attribute starts with =, so the > in its quoted value ends the
  // tag; a quote in an attribute's name opens no value, so the href is
  // inside the quoted value of the next attribute; or the tag's first href
  // is docs/guide.md, as a browser drops a later one.
  for (const body of [
    'x <? <a href="docs/nowhere.md"> ?>\n',
    'x <![CDATA[ <a href="docs/nowhere.md"> ]]>\n',
    'x <!--!> <a href="docs/nowhere.md">y</a> -->\n',
    'x <!---!> <a href="docs/nowhere.md">y</a> -->\n',
    'x <? > <!-- <a href="docs/nowhere.md"> --> ?>\n',
    'x <? > <?x <a href="docs/nowhere.md"> ?>\n',
    'x <? > <!x <a href="docs/nowhere.md"> ?>\n',
    'x <? > </ <a href="docs/nowhere.md"> ?>\n',
    'x <? > <b title="<a href=\'docs/nowhere.md\'>">y</b> ?>\n',
    'x <? > </b href="docs/nowhere.md"> ?>\n',
    'x <? > <a ="z>" href="docs/nowhere.md">y</a> ?>\n',
    'x <? > <a x\' b="y\' href=\'docs/nowhere.md">z</a> ?>\n',
    'x <? > <a href="docs/guide.md" href="docs/nowhere.md">y</a> ?>\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('an href is not read in the text of a <script>, <style>, <textarea>, <title>, <xmp>, <iframe>, <noembed>, <noframes>, <noscript> or <plaintext> element in a paragraph, a heading or a table cell, up to the end tag at which a browser ends the element', () => {
  // A browser reads the text of these elements as text, not as HTML. In the
  // HTML a CommonMark renderer makes of each of these lines, which passes
  // the elements and the <a> on as raw HTML, WebKit (the HTML import of
  // textutil on macOS 26.6.2) reads no link to docs/nowhere.md: the <a> is
  // inside the element, which the line opens, also after where a browser
  // ends a processing instruction, in a heading, a table cell or on the
  // next line of the paragraph, with its name in any case or a / before
  // its >; a tag whose name only starts with the element's, an end tag in
  // a code span, which a renderer writes as text, and </plaintext> end
  // none of them; and in the <script> of each of the last three lines, the
  // first </script>, which follows <!-- and then <script with no --> between
  // them, ends none.
  const NAMES = ['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript', 'plaintext'];
  for (const body of [
    ...NAMES.map((name) => `x <${name}> <a href="docs/nowhere.md">y</a> </${name}>\n`),
    ...NAMES.map((name) => `x <? > <${name}> <a href="docs/nowhere.md">y</a> </${name}> ?>\n`),
    '## x <textarea> <a href="docs/nowhere.md">y</a> </textarea>\n',
    '| h |\n| - |\n| x <textarea> <a href="docs/nowhere.md">y</a> </textarea> |\n',
    'x <textarea>\n<a href="docs/nowhere.md">y</a> </textarea>\n',
    'x <? > <textarea> ?> <a href="docs/nowhere.md">y</a>\n',
    'x <TEXTAREA> <a href="docs/nowhere.md">y</a> </TEXTAREA>\n',
    'x <textarea/> <a href="docs/nowhere.md">y</a> </textarea>\n',
    'x <textarea> </textareax> <a href="docs/nowhere.md">y</a>\n',
    'x <textarea> `</textarea>` <a href="docs/nowhere.md">y</a>\n',
    'x <plaintext> </plaintext> <a href="docs/nowhere.md">y</a>\n',
    'x <script> <!-- <script> </script> <a href="docs/nowhere.md">y</a> --> </script>\n',
    'x <script> <!-- <script> </script> <a href="docs/nowhere.md"> -->\n',
    'x <script> <? <!-- <script> ?> </script> <a href="docs/nowhere.md">y</a>\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // WebKit reads a link to docs/nowhere.md in the HTML of each of these:
  // the <a> follows the end tag at which a browser ends the element, in
  // any case, also inside a comment, a processing instruction or another
  // tag's quoted value, on a later line of the paragraph, in a heading or
  // in a table cell, or in a <script> after <!-- and no <script>; or it
  // comes before the start tag, or after a tag whose name only starts with
  // the element's.
  for (const [body, line] of [
    ['x <textarea> </textarea> <a href="docs/nowhere.md">y</a>\n', 11],
    ['x <textarea> </TEXTAREA> <a href="docs/nowhere.md">y</a>\n', 11],
    ['x <? > <textarea> </textarea> <a href="docs/nowhere.md">y</a> ?>\n', 11],
    ['x <textarea> <!-- </textarea> <a href="docs/nowhere.md">y</a> -->\n', 11],
    ['x <textarea> <? </textarea> <a href="docs/nowhere.md">y</a> ?>\n', 11],
    ['x <textarea> <b title="</textarea><a href=\'docs/nowhere.md\'>">y</b>\n', 11],
    ['x <textarea>\ny </textarea> <a href="docs/nowhere.md">z</a>\n', 12],
    ['## x <style> </style> <a href="docs/nowhere.md">y</a>\n', 11],
    ['| h |\n| - |\n| x <title> </title> <a href="docs/nowhere.md">y</a> |\n', 13],
    ['x <script> <!-- --> </script> <a href="docs/nowhere.md">y</a>\n', 11],
    ['x <script> <? <!-- ?> </script> <a href="docs/nowhere.md">y</a>\n', 11],
    ['x <a href="docs/nowhere.md">y</a> <textarea> z </textarea>\n', 11],
    ['x <textareax> <a href="docs/nowhere.md">y</a>\n', 11],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`^README: line ${line}: link target "docs/nowhere\\.md" does not exist\\.$`, 'm'), body);
  }
});

test('an href whose value is unquoted, or in quotes and holds a line break, is read, without the tabs and line breaks that a browser removes from a URL', () => {
  // CommonMark reads an open tag as raw HTML when an attribute's value is
  // unquoted, or in quotes and holds a line break. A browser reads an
  // unquoted value up to white space or a >, and the URL parser removes
  // each tab, line feed and carriage return from a URL: textutil on macOS
  // 26.6.2 reads <a href=docs/one.md>, and <a href="docs/ with two.md"> on
  // the next line, as links to docs/one.md and docs/two.md. Each of these
  // has a link to docs/nowhere.md, named with the line that holds the quote
  // that opens the href's value, or its first character when it is
  // unquoted: in a paragraph, also in a block quote or a list item, whose
  // > markers and indentation CommonMark leaves out of the paragraph's
  // text, and in a tag that starts on an earlier line; in a heading and a
  // table cell; after a > inside <? or <![CDATA[, or after a --!> inside a
  // comment, where a browser ends it; and on a line of an HTML block or of
  // indented code.
  for (const [body, line] of [
    ['x <a href=docs/nowhere.md>y</a>\n', 11],
    ['x <a href="docs/\nnowhere.md">y</a>\n', 11],
    ["x <a href='docs/\nnowhere.md'>y</a>\n", 11],
    ['x <a href="docs/\r\nnowhere.md">y</a>\r\n', 11],
    ['x <a href="docs/now\there.md">y</a>\n', 11],
    ['> x <a href="docs/\n> nowhere.md">y</a>\n', 11],
    ['- x <a href="docs/\n  nowhere.md">y</a>\n', 11],
    ['x <a href="docs/\n   nowhere.md">y</a>\n', 11],
    ['x <a\nhref=docs/nowhere.md>y</a>\n', 12],
    ['x <a href=\ndocs/nowhere.md>y</a>\n', 12],
    ['x <a href="\ndocs/nowhere.md">y</a>\n', 11],
    ['x <a title=t href=docs/nowhere.md>y</a>\n', 11],
    ['x <A HREF = docs/nowhere.md title="t">y</A>\n', 11],
    ['## x <a href=docs/nowhere.md>y</a>\n', 11],
    ['| h |\n| - |\n| <a href=docs/nowhere.md>x</a> |\n', 13],
    ['x <? > <a href=docs/nowhere.md>y</a> ?>\n', 11],
    ['x <![CDATA[ > <a href=docs/nowhere.md>y</a> ]]>\n', 11],
    ['x <!-- --!> <a href=docs/nowhere.md>y</a> -->\n', 11],
    ['x <? > <a href="docs/\nnowhere.md">y</a> ?>\n', 11],
    ['> x <? > <a href="docs/\n> nowhere.md">y</a> ?>\n', 11],
    ['<div>\n<a href=docs/nowhere.md>x</a>\n</div>\n', 12],
    ['    <a href=docs/nowhere.md>x</a>\n', 11],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`^README: line ${line}: link target "docs/nowhere\\.md" does not exist\\.$`, 'm'), body);
  }
  const anchor = check('x <a href=#no-such-heading>y</a>\n');
  assert.equal(anchor.status, 1);
  assert.match(anchor.stderr, /^README: line 11: anchor "#no-such-heading" has no matching heading in README\.md\.$/m);
  // Each of these links to docs/guide.md, which exists: CommonMark leaves
  // the > of the block quote out of the paragraph's text, the URL parser
  // removes the line break and the tab, and a browser reads the first href
  // of a tag and drops a later one. textutil reads an href of docs/fo, a
  // tab and ur.md as a link to docs/four.md, and <a href=docs/three.md
  // href="docs/other.md"> as one to docs/three.md.
  for (const body of [
    'x <a href=docs/guide.md#setup-steps>y</a>\n',
    'x <a href="docs/\nguide.md">y</a>\n',
    '> x <a href="docs/\n> guide.md">y</a>\n',
    'x <a href="docs/gu\tide.md">y</a>\n',
    '<div>\n<a href="docs/gu\tide.md">x</a>\n</div>\n',
    'x <? > <a href="docs/gu\tide.md">y</a> ?>\n',
    'x <a href=docs/guide.md href="docs/nowhere.md">y</a>\n',
    'x <? > <a href=docs/guide.md href="docs/nowhere.md">y</a> ?>\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // None of these links to docs/nowhere.md: a backslash escapes the <; the
  // tag is inside another tag's quoted value, a comment, a code span or a
  // link's title; the first > after the <? is the tag's own; or the
  // attribute is named data-href.
  for (const body of [
    '\\<a href=docs/nowhere.md>x\n',
    '<b title="<a href=docs/nowhere.md>">x</b>\n',
    'x <!-- <a href=docs/nowhere.md> -->\n',
    '`<a href=docs/nowhere.md>`\n',
    '[x](docs/guide.md "<a href=docs/nowhere.md>")\n',
    'x <? <a href=docs/nowhere.md> ?>\n',
    'x <a data-href=docs/nowhere.md>y</a>\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('an href is read without the spaces and the controls U+0001 to U+001F at the start and the end of its value, which the URL parser removes from a URL', () => {
  // On Node.js 26.12.0, new URL(' https://example.com/x', base) is
  // https://example.com/x, and new URL(' docs/guide.md ', base) is the URL
  // of docs/guide.md beside base, as is one with any of U+0000 to U+001F at
  // the start and the end in place of the spaces. Each of these links to
  // docs/guide.md, which exists, or to the page that holds it, or is
  // absolute, as does the inline link [y]( docs/guide.md ): in a paragraph,
  // also over its lines and in a block quote or in a tag that starts on an
  // earlier line; in a heading and a table cell; after a > inside <?, where
  // a browser ends it, also unquoted; in an image's description that a
  // browser reads as HTML; and on a line of an HTML block, also unquoted,
  // or of indented code.
  for (const body of [
    'p [y]( docs/guide.md )\n',
    'p <a href=" https://example.com/x">y</a>\n',
    'p <a href=" docs/guide.md">y</a>\n',
    'p <a href="docs/guide.md ">y</a>\n',
    "p <a href='  docs/guide.md#setup-steps  '>y</a>\n",
    'p <a href=" //example.com/missing.md">y</a>\n',
    'p <a href="   ">y</a>\n',
    'p <a href="\n docs/guide.md \n">y</a>\n',
    '> x <a href="\n>  docs/guide.md ">y</a>\n',
    'x <a\nhref=" docs/guide.md ">y</a>\n',
    '## <a href=" docs/guide.md ">y</a>\n',
    '| h |\n| - |\n| <a href=" docs/guide.md ">y</a> |\n',
    'x <? > <a href=" docs/guide.md ">y</a> ?>\n',
    'x <? > <a href=\x01docs/guide.md\x1f>y</a> ?>\n',
    '![<b title=">"><a href=" docs/guide.md ">y</a></b>](docs/guide.md)\n',
    '<div><a href=" docs/guide.md ">y</a></div>\n',
    '<div><a href=\x01docs/guide.md\x1f>y</a></div>\n',
    'p\n\n    <a href=" docs/guide.md ">y</a>\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${JSON.stringify(body)}\n${r.stderr}`);
  }
  // A paragraph for each character from U+0001 to U+0020, whose href has
  // that character at the start and the end of its value.
  const ends = Array.from({ length: 0x20 }, (_, i) => String.fromCharCode(i + 1));
  const each = check(ends.map((c) => `p <a href="${c}docs/guide.md${c}">y</a>\n`).join('\n'));
  assert.equal(each.status, 0, each.stderr);
  // A link to a file that does not exist, or to a heading that docs/guide.md
  // does not have, still fails, and the message names its target without
  // the spaces.
  const missing = check('p <a href=" docs/nowhere.md ">y</a>\n');
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /^README: line 11: link target "docs\/nowhere\.md" does not exist\.$/m);
  const anchor = check('p <a href=" docs/guide.md#nope ">y</a>\n');
  assert.equal(anchor.status, 1);
  assert.match(anchor.stderr, /^README: line 11: anchor "#nope" has no matching heading in docs\/guide\.md\.$/m);
  // The URL parser keeps a no-break space or a DEL at the start or the end
  // of a URL, and a space inside it, and keeps the U+FFFD that a browser's
  // tokenizer reads a NUL in an attribute's value as, so none of these
  // links to docs/guide.md.
  const kept = ['\xa0', '\x7f', '\0'].flatMap((c) => [`${c}docs/guide.md`, `docs/guide.md${c}`]);
  for (const value of [...kept, 'docs/ guide.md']) {
    const r = check(`p <a href="${value}">y</a>\n`);
    assert.equal(r.status, 1, JSON.stringify(value));
    assert.match(r.stderr, /^README: line 11: link target ".*" does not exist\.$/m, JSON.stringify(value));
  }
});

test('only a tab, a line feed, a form feed, a carriage return or a space is white space before href, around its = and before its value, as a browser reads a tag', () => {
  // \s also matches a vertical tab, a no-break space, U+1680, U+2000 to
  // U+200A, U+2028, U+2029, U+202F, U+205F, U+3000 and U+FEFF on Node.js
  // 26.12.0. In what commonmark.js 0.31.2 renders of the lines below in a
  // paragraph, a heading or an HTML block, parse5 7.3.0 reads each of them
  // as part of a name or a value: after href=, as the first character of
  // an unquoted value, which holds the quotes of "docs/guide.md" after it;
  // after href, as part of the attribute's name; and after the tag's name
  // or a quoted value, as part of the tag's name or the first character of
  // an attribute's name, so no attribute there is named href. The URL
  // parser keeps each of them at the start of a value but the vertical
  // tab, one of the controls U+0001 to U+001F that it removes there: new
  // URL('\xa0docs/guide.md', 'https://example.com/dir/README.md').pathname
  // is /dir/%C2%A0docs/guide.md.
  const others = Array.from({ length: 0x10000 }, (_, i) => String.fromCharCode(i)).filter((c) => /\s/.test(c) && !'\t\n\f\r '.includes(c));
  for (const c of ['\v', '\xa0', '\u{3000}', '\u{feff}']) assert.ok(others.includes(c), JSON.stringify(c));
  const kept = others.filter((c) => c !== '\v');
  // Blocks whose last line holds an href to a file that does not exist,
  // each with the target that the check names: also in single quotes, in
  // a heading and a table cell, on a line of indented code and after a >
  // inside <?, and after a tab, a form feed or a space, which are white
  // space there.
  const missing = [
    ...kept.flatMap((c) => [
      [`<div><a href=${c}docs/guide.md>y</a></div>`, `${c}docs/guide.md`],
      [`p <a href=${c}docs/guide.md>y</a>`, `${c}docs/guide.md`],
      [`<div><a href=${c}"docs/guide.md">y</a></div>`, `${c}"docs/guide.md"`],
      [`p <a href=${c}"docs/guide.md">y</a>`, `${c}"docs/guide.md"`],
    ]),
    ['<div><a href=\v"docs/guide.md">y</a></div>', '"docs/guide.md"'],
    ['p <a href=\v"docs/guide.md">y</a>', '"docs/guide.md"'],
    ["p <a href=\xa0'docs/guide.md'>y</a>", "\xa0'docs/guide.md'"],
    ['## <a href=\xa0docs/guide.md>y</a>', '\xa0docs/guide.md'],
    ['| h |\n| - |\n| <a href=\xa0docs/guide.md>x</a> |', '\xa0docs/guide.md'],
    ['p\n\n    <a href=\xa0docs/guide.md>y</a>', '\xa0docs/guide.md'],
    ['x <? > <a href=\xa0docs/guide.md>y</a> ?>', '\xa0docs/guide.md'],
    ...['\t', '\f', ' '].flatMap((c) => [
      [`<div><a${c}href${c}=${c}docs/nowhere.md>y</a></div>`, 'docs/nowhere.md'],
      [`p <a${c}href${c}=${c}docs/nowhere.md>y</a>`, 'docs/nowhere.md'],
    ]),
  ];
  let n = 11;
  const failures = missing.map(([block, target]) => {
    n += block.split('\n').length - 1;
    const line = n;
    n += 2;
    return `README: line ${line}: link target "${target}" does not exist.`;
  });
  const r = check(`${missing.map(([block]) => block).join('\n\n')}\n`);
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), failures.join('\n'));
  // None of these holds an href, as a browser reads its tag, but the two
  // after a vertical tab, which link to docs/guide.md.
  const none = [
    ...others.flatMap((c) => [
      `<div><a href${c}=docs/nowhere.md>y</a></div>`,
      `p <a href${c}=docs/nowhere.md>y</a>`,
      `<div><a${c}href=docs/nowhere.md>y</a></div>`,
      `p <a${c}href=docs/nowhere.md>y</a>`,
      `<div><a b="c"${c}href=docs/nowhere.md>y</a></div>`,
      `p <a b="c"${c}href=docs/nowhere.md>y</a>`,
    ]),
    '## <a\xa0href=docs/nowhere.md>y</a>',
    '| h |\n| - |\n| <a\xa0href=docs/nowhere.md>x</a> |',
    'p\n\n    <a\xa0href=docs/nowhere.md>y</a>',
    'x <? > <a\xa0href=docs/nowhere.md>y</a> ?>',
    '<div><a href=\vdocs/guide.md>y</a></div>',
    'p <a href=\vdocs/guide.md>y</a>',
  ];
  const pass = check(`${none.join('\n\n')}\n`);
  assert.equal(pass.status, 0, pass.stderr);
});

test('a link target is read with its character references, as a renderer reads them in a destination and a browser in an href', () => {
  // Each of these links to docs/guide.md, or to its Setup steps heading.
  // The check looked each target up as written, so the first three exited
  // 1 with link target "..." does not exist, and the last with
  // anchor "#setup&" has no matching heading in docs/guide.md.
  for (const line of [
    'p [y](docs/guide&#46;md)',
    'p <a href="docs/gu&#x69;de.md">y</a>',
    'p <a href="&#32;docs/guide.md">y</a>',
    'p <a href="docs/guide.md#setup&#45;steps">y</a>',
  ]) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 0, `${line}\n${r.stderr}`);
  }
});

test('character references are read in each form of link the check reads, and where it reads one', () => {
  const pages = { 'docs/a_b.md': '# A\n', 'docs/a&b.md': '# A\n', 'docs/a&.md': '# A\n' };
  for (const body of [
    // An inline link, its target bare or in <>, with a named reference, or a
    // decimal or hexadecimal one, with x or X, in a paragraph, a heading and
    // a table cell.
    'p [y](docs/guide&period;md) and [z](<docs/gu&#x69;de.md>)\n',
    'p [y](docs/guide&#x2E;md) and [z](docs/guide&#X2e;md)\n',
    'p [y](docs/a&amp;b.md)\n',
    '## [y](docs/guide&#46;md)\n',
    '| h |\n| - |\n| [y](docs/guide&#46;md) |\n',
    // A reference that stands for the # of an anchor, the ? of a query or
    // the : of a scheme.
    'p [y](docs/guide.md&#35;setup&#45;steps) and [z](docs/guide.md&#63;x)\n',
    'p <a href="docs/guide.md&#35;setup-steps">y</a> and <a href="docs/guide.md&#63;x">z</a>\n',
    'p [y](https&#58;//example.com/x)\n',
    // A definition, its target bare or in <>, whose backslash escapes are
    // read too.
    'p [y][g]\n\n[g]: docs/guide&#46;md\n',
    'p [y][g]\n\n[g]: <docs/gu&#x69;de.md>\n',
    'p [y][g]\n\n[g]: docs/a\\_b.md\n',
    // An href in single quotes or unquoted, a numeric reference without its
    // ;, a name a browser reads without its ; before a full stop, and a line
    // feed that a reference stands for, which the URL parser removes.
    "p <a href='docs/guide&#46;md'>y</a> and <a href=docs/guide&period;md>z</a>\n",
    'p <a href="docs/guide&#46md">y</a>\n',
    'p <a href="docs/a&amp.md">y</a>\n',
    'p <a href="docs/guide.md&#10;">y</a>\n',
    // An href on a line of an HTML block or of indented code, and one after
    // a > inside <?, where a browser ends it.
    '<div><a href="docs/gu&#x69;de.md">y</a></div>\n',
    'p\n\n    <a href="docs/gu&#x69;de.md">y</a>\n',
    'x <? > <a href="docs/gu&#x69;de.md">y</a> ?>\n',
  ]) {
    const r = check(body, pages);
    assert.equal(r.status, 0, `${JSON.stringify(body)}\n${r.stderr}`);
  }
});

test('a link target that names no file fails with its character references read, and a reference that a renderer or a browser reads as written is read so', () => {
  const pages = { 'docs/a&b.md': '# A\n' };
  const cases = [
    ['p [y](docs/nowhere&#46;md)', 'link target "docs/nowhere.md" does not exist.'],
    ['p <a href="docs/nowhere&#x2E;md">y</a>', 'link target "docs/nowhere.md" does not exist.'],
    ['p <a href="docs/guide.md#no&#45;such">y</a>', 'anchor "#no-such" has no matching heading in docs/guide.md.'],
    // In a destination, a reference without its ;, one whose & a backslash
    // escapes, and one whose name the table does not have are text.
    ['p [y](docs/guide&#46md)', 'link target "docs/guide&#46md" does not exist.'],
    ['p [y](docs/guide\\&#46;md)', 'link target "docs/guide&#46;md" does not exist.'],
    ['p [y](docs/guide&nosuchname;md)', 'link target "docs/guide&nosuchname;md" does not exist.'],
    // In an attribute's value, a name that a browser reads without its ;
    // is text before a letter, a digit or an =.
    ['p <a href="docs/a&ampb.md">y</a>', 'link target "docs/a&ampb.md" does not exist.'],
  ];
  for (const [line, message] of cases) {
    const r = check(`${line}\n`, pages);
    assert.equal(r.status, 1, line);
    assert.equal(r.stderr.trim(), `README: line 11: ${message}`, line);
  }
});

test('destinationText() reads the backslash escapes and the character references of a link destination as CommonMark reads them', () => {
  const cases = [
    ['docs/guide&#46;md', 'docs/guide.md'],
    ['&#x2E;&#X2e;&#0046;', '...'],
    ['&period;&amp;&AMP;&ThickSpace;&CounterClockwiseContourIntegral;', String.fromCodePoint(0x2e, 0x26, 0x26, 0x205f, 0x200a, 0x2233)],
    // 0, a surrogate and a code point past U+10FFFF are U+FFFD.
    ['&#0;&#xD800;&#xDFFF;&#x110000;&#9999999;', String.fromCodePoint(0xfffd).repeat(5)],
    ['&#x10FFFF;&#1114111;', String.fromCodePoint(0x10ffff, 0x10ffff)],
    // No ;, 8 decimal or 7 hexadecimal digits, no digit, a name the table
    // does not have, or has in other capitals, and an & that a backslash
    // escapes are text.
    ['&#46 &amp &#12345678; &#x1234567; &#; &#x; &nosuchname; &Amp; \\&amp;', '&#46 &amp &#12345678; &#x1234567; &#; &#x; &nosuchname; &Amp; &amp;'],
    // A backslash escapes ASCII punctuation only.
    ['a\\_b\\(c\\)\\d\\\\', 'a_b(c)\\d\\'],
  ];
  for (const [raw, text] of cases) assert.equal(destinationText(raw), text, raw);
});

test('attributeValue() reads the character references of an attribute value as a browser reads them', () => {
  const cases = [
    ['docs/gu&#x69;de.md', 'docs/guide.md'],
    ['&#32;docs/guide.md', ' docs/guide.md'],
    // A numeric reference without its ;.
    ['docs/guide&#46md&#x2E', 'docs/guide.md.'],
    // 0, a surrogate, a code point past U+10FFFF and a long run of digits
    // are U+FFFD; 0x80 to 0x9F are what windows-1252 reads them as, where
    // it reads one.
    ['&#0;&#xD800;&#x110000;&#99999999999999999999;', String.fromCodePoint(0xfffd).repeat(4)],
    ['&#128;&#x9F;&#x81;', String.fromCodePoint(0x20ac, 0x178, 0x81)],
    // The longest name the text starts with, and a name read without its ;
    // before other text than a letter, a digit or an =.
    ['&period;&notin;&amp.&amp;&lt ', `.${String.fromCodePoint(0x2209)}&.&< `],
    // A name read without its ; before a letter, a digit or an =, a name
    // the table does not have, and an & that starts no reference are text.
    ['&ampx &amp1 &amp= &notit; &nosuchname; &# &#x &;', '&ampx &amp1 &amp= &notit; &nosuchname; &# &#x &;'],
  ];
  for (const [raw, text] of cases) assert.equal(attributeValue(raw), text, raw);
});

test('NAMED_REFERENCES holds 2,231 names, 106 of them without their ;', () => {
  const names = [...NAMED_REFERENCES.keys()];
  assert.equal(names.length, 2231);
  assert.equal(names.filter((name) => !name.endsWith(';')).length, 106);
  for (const [name, text] of [['amp;', '&'], ['amp', '&'], ['period;', '.'], ['NewLine;', '\n'], ['fjlig;', 'fj'], ['zwnj;', String.fromCodePoint(0x200c)]]) {
    assert.equal(NAMED_REFERENCES.get(name), text, name);
  }
  assert.equal(NAMED_REFERENCES.has('period'), false);
});

test('a line of 200,000 tags with an href, outside a processing instruction or inside one, is checked without a RangeError', () => {
  // Given as the arguments of one push(), the targets of a line of 130,000
  // such tags threw a RangeError (Maximum call stack size exceeded) on
  // Node.js 26.12.0, and those of a line of 120,000 did not.
  const tags = '<a href="docs/guide.md">'.repeat(200000);
  for (const line of [`x ${tags}`, `x <? >${tags} ?>`]) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 0, r.stderr.slice(0, 500));
  }
});

test('an href inside an image that a destination follows is not read, in a paragraph, a heading or a table cell, and one after a ![ that opens no image is', () => {
  // commonmark.js 0.31.2 writes the description of an image into the alt
  // attribute of the <img>, and markdown-it 14.1.0 writes it there as
  // escaped text, so parse5 7.3.0 reads no link to docs/nowhere.md in what
  // either renders of these: the <a> is in an image that a destination
  // follows, also where the tag starts on an earlier line or the ] or the
  // title is on a later line, in a block quote, in a list item, in the
  // description of another image, in link text, inside a ![ that opens no
  // image, in a heading or in a table cell.
  for (const body of [
    "![<a href='docs/nowhere.md'>x</a>](docs/guide.md)\n",
    '![<a\nhref="docs/nowhere.md">x</a>](docs/guide.md)\n',
    "![<a href='docs/nowhere.md'>x</a>\n](docs/guide.md)\n",
    "![<a href='docs/nowhere.md'>x</a>](docs/guide.md\n\"t\")\n",
    "> ![<a\n> href='docs/nowhere.md'>x</a>](docs/guide.md)\n",
    "- ![<a\n  href='docs/nowhere.md'>x</a>](docs/guide.md)\n",
    "![a ![<a href='docs/nowhere.md'>x</a>](docs/guide.md)](docs/guide.md)\n",
    "![[<a href='docs/nowhere.md'>x</a>](docs/guide.md)](docs/guide.md)\n",
    "[![<a href='docs/nowhere.md'>x</a>](docs/guide.md)](docs/guide.md)\n",
    "![![<a href='docs/nowhere.md'>x</a>](docs/guide.md)] y\n",
    "## ![<a href='docs/nowhere.md'>x</a>](docs/guide.md)\n",
    "| h |\n| - |\n| ![<a href='docs/nowhere.md'>x</a>](docs/guide.md) |\n",
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // Both render these with a link to docs/nowhere.md: the ![ opens no
  // image, as no destination follows its ], the paragraph ends before a ]
  // closes it or a backslash escapes the !, in a paragraph, a heading or a
  // table cell.
  for (const [body, line] of [
    ["![<a href='docs/nowhere.md'>x</a>] y\n", 11],
    ["![<a href='docs/nowhere.md'>x</a>] (docs/guide.md)\n", 11],
    ["![<a href='docs/nowhere.md'>x</a>\nmore\n", 11],
    ["\\![<a href='docs/nowhere.md'>x</a>](docs/guide.md)\n", 11],
    ["## ![<a href='docs/nowhere.md'>x</a>] y\n", 11],
    ["| h |\n| - |\n| ![<a href='docs/nowhere.md'>x</a>] y |\n", 13],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`^README: line ${line}: link target "docs/nowhere\\.md" does not exist\\.$`, 'm'), body);
  }
  // An href after an image is read, and the one inside it is not.
  const after = check("![<a href='docs/nowhere.md'>x</a>](docs/guide.md) <a href='docs/missing.md'>y</a>\n");
  assert.equal(after.status, 1);
  assert.match(after.stderr, /^README: line 11: link target "docs\/missing\.md" does not exist\.$/m);
  assert.doesNotMatch(after.stderr, /nowhere/);
});

test('raw HTML inside an image that a destination follows opens and ends no <script>, <textarea> or other element whose text a browser reads as text, in a paragraph, a heading or a table cell', () => {
  // markdown-it 14.1.0 writes the description of an image as escaped text
  // in the alt attribute of the <img>. WebKit (the HTML import of textutil
  // on macOS 26.6.2) reads a link to docs/nowhere.md in
  // <p><img src="docs/guide.md" alt="&lt;textarea&gt;"> <a href="docs/nowhere.md">y</a></p>,
  // also with each of the other nine names in place of textarea, with the
  // alt text &lt;? &gt; &lt;textarea&gt; ?&gt;, and with the start tag as
  // written in the alt attribute. In the HTML of each of these, with the
  // description as escaped text in the alt attribute, it reads one too:
  // the <a> follows the image, also where the image's ] is on the next
  // line, in a block quote, in link text, in a heading or in a table cell,
  // and after a </textarea> that follows the image and ends the <textarea>
  // before it.
  const NAMES = ['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript', 'plaintext'];
  for (const [body, line] of [
    ...NAMES.map((name) => [`![<${name}>](docs/guide.md) <a href="docs/nowhere.md">y</a>\n`, 11]),
    ['![<? > <textarea> ?>](docs/guide.md) <a href="docs/nowhere.md">y</a>\n', 11],
    ['![<textarea>\n](docs/guide.md) <a href="docs/nowhere.md">y</a>\n', 12],
    ['> ![<textarea>](docs/guide.md) <a href="docs/nowhere.md">y</a>\n', 11],
    ['[![<textarea>](docs/guide.md)](docs/guide.md) <a href="docs/nowhere.md">y</a>\n', 11],
    ['## ![<textarea>](docs/guide.md) <a href="docs/nowhere.md">y</a>\n', 11],
    ['| h |\n| - |\n| ![<textarea>](docs/guide.md) <a href="docs/nowhere.md">y</a> |\n', 13],
    ['x <textarea> ![</textarea>](docs/guide.md) </textarea> <a href="docs/nowhere.md">y</a>\n', 11],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`^README: line ${line}: link target "docs/nowhere\\.md" does not exist\\.$`, 'm'), body);
  }
  // WebKit reads no link to docs/nowhere.md in the HTML of these, with an
  // image's description as escaped text in the alt attribute: the
  // </textarea> in the image ends no <textarea>, and a <textarea> after the
  // image, or after a ![ that opens no image, as no destination follows
  // its ], opens one, as a renderer passes it on as written. Where the alt
  // attribute holds </textarea> as written, WebKit ends the <textarea>
  // there, and reads a link in the first of these and none in the second,
  // whose <textarea> after that end opens another.
  for (const body of [
    'x <textarea> ![</textarea>](docs/guide.md) <a href="docs/nowhere.md">y</a>\n',
    'x <textarea> ![</textarea><textarea>](docs/guide.md) <a href="docs/nowhere.md">y</a>\n',
    '![x](docs/guide.md) <textarea> <a href="docs/nowhere.md">y</a>\n',
    '![<textarea>] <a href="docs/nowhere.md">y</a>\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('an href inside an image whose reference a definition on the page names is not read, and one inside an image whose reference none names is', () => {
  // markdown-it 14.1.0 (html: true) writes the description of an image whose
  // reference a definition on the page names, a tag in it as well, as
  // escaped text into the alt attribute of the <img>, and commonmark.js
  // 0.31.2 writes it there too, so parse5 7.3.0 reads no link to
  // docs/nowhere.md in what either renders of these: the label after the ]
  // names a definition after the image or before it, also one written in
  // other case and white space, one on the line after another definition,
  // one with a title, one in a list item, one above a line of dashes and one
  // of a data:image/png destination, and the image is in a paragraph, a
  // block quote, a list item, link text, the description of a ![ that opens
  // no image, a heading or a table cell.
  for (const body of [
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n[ref]: docs/guide.md\n",
    "[ref]: docs/guide.md\n\n![<a href='docs/nowhere.md'>x</a>][ref]\n",
    "![<a\nhref='docs/nowhere.md'>x</a>][My\n  REF]\n\n[my\tref]: docs/guide.md\n",
    "![<a href='docs/nowhere.md'>x</a>][a b]\n\n[A B]: docs/guide.md\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n[a]: docs/guide.md\n[ref]: <docs/guide.md> \"Guide\"\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n- item\n\n  [ref]: docs/guide.md 'Guide'\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n[ref]: docs/guide.md (Guide)\n---\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n[ref]: data:image/png;base64,x\n",
    "> ![<a href='docs/nowhere.md'>x</a>][ref]\n\n[ref]: docs/guide.md\n",
    "- ![<a href='docs/nowhere.md'>x</a>][ref]\n\n[ref]: docs/guide.md\n",
    "[![<a href='docs/nowhere.md'>x</a>][ref]](docs/guide.md)\n\n[ref]: docs/guide.md\n",
    "![a ![<a href='docs/nowhere.md'>x</a>][ref] b][none]\n\n[ref]: docs/guide.md\n",
    "## ![<a href='docs/nowhere.md'>x</a>][ref]\n\n[ref]: docs/guide.md\n",
    "| h |\n| - |\n| ![<a href='docs/nowhere.md'>x</a>][ref] |\n\n[ref]: docs/guide.md\n",
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // Both render these with a link to docs/nowhere.md, as no definition
  // names the image's reference and the ![ opens no image: the page holds
  // none of that label ([nope] after the ] is looked up, not the
  // description), or what reads as one goes on with the image's paragraph,
  // follows other text of its paragraph, is code, raw HTML or the header row
  // of a table, has more than spaces after its destination or title, or has
  // a title with no space before it or one that does not close.
  for (const body of [
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n[other]: docs/guide.md\n",
    "![<a href='docs/nowhere.md'>x</a>][nope]\n\n[ref]: docs/guide.md\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n[ref]: docs/guide.md\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\ntext\n[ref]: docs/guide.md\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n[a]: docs/guide.md\ntext\n[ref]: docs/guide.md\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n```\n[ref]: docs/guide.md\n```\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n<div>\n[ref]: docs/guide.md\n</div>\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n    [ref]: docs/guide.md\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n[ref]: docs/guide.md | y\n--- | ---\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n[ref]: docs/guide.md junk\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n[ref]: docs/guide.md \"Guide\" junk\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n[ref]: <docs/guide.md>\"Guide\"\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n[ref]: docs/guide.md \"Guide\n",
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /^README: line 11: link target "docs\/nowhere\.md" does not exist\.$/m, body);
  }
  // One of the two renders a link to docs/nowhere.md in each of these, so
  // the href is read. commonmark.js reads no definition with a tab after
  // its ]: and no label longer than 999 characters, and does not make a
  // no-break space in a label a space. markdown-it reads no definition whose
  // destination starts with javascript:, so it reads the line after one as
  // text of that paragraph; it reads the label after a ] up to the ] that
  // closes the [ before b, and a ` in a label as the start of a code span
  // that the ` after c ends; and it reads no image where the ( after the ]
  // starts no destination, where commonmark.js looks up the description.
  for (const body of [
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n[ref]:\tdocs/guide.md\n",
    `![<a href='docs/nowhere.md'>x</a>][${'a'.repeat(1000)}]\n\n[${'a'.repeat(1000)}]: docs/guide.md\n`,
    "![<a href='docs/nowhere.md'>x</a>][a b]\n\n[a b]: docs/guide.md\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n[ref]: javascript:alert(1)\n",
    "![<a href='docs/nowhere.md'>x</a>][ref]\n\n[a]: javascript:alert(1)\n[ref]: docs/guide.md\n",
    "![<a href='docs/nowhere.md'>x</a>][a[b]c]\n\n[<a href='docs/nowhere.md'>x</a>]: docs/guide.md\n",
    "![<a href='docs/nowhere.md'>x</a>][a`b] `c]`\n\n[a`b]: docs/guide.md\n",
    "![<a href='docs/nowhere.md'>x</a>](\n\n[<a href='docs/nowhere.md'>x</a>]: docs/guide.md\n",
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /^README: line 11: link target "docs\/nowhere\.md" does not exist\.$/m, body);
  }
  // A label of [] after the ], or none, is the description, so the
  // definition that names the image holds the same <a> in its label, which
  // neither renders either. Check 4 reads that href on the definition's
  // line, as it reads the hrefs on each line it reads a definition on, and
  // reports that line (13) alone.
  for (const body of [
    "![<a href='docs/nowhere.md'>x</a>][]\n\n[<a href='docs/nowhere.md'>x</a>]: docs/guide.md\n",
    "![<a href='docs/nowhere.md'>x</a>]\n\n[<A HREF='docs/nowhere.md'>X</A>]: docs/guide.md\n",
    "![<a href='docs/nowhere.md'>x</a>] [ref]\n\n[<a href='docs/nowhere.md'>x</a>]: docs/guide.md\n",
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.equal(r.stderr.trim(), 'README: line 13: link target "docs/nowhere.md" does not exist.', body);
  }
  // An href after such an image is read, and the one inside it is not.
  const after = check("![<a href='docs/nowhere.md'>x</a>][ref] <a href='docs/missing.md'>y</a>\n\n[ref]: docs/guide.md\n");
  assert.equal(after.status, 1);
  assert.match(after.stderr, /^README: line 11: link target "docs\/missing\.md" does not exist\.$/m);
  assert.doesNotMatch(after.stderr, /nowhere/);
});

test('the MITRE ATLAS Coverage section and a dated page read no link inside an image whose reference a definition elsewhere on the page names', () => {
  // The definition is below the section and below the dated page's first
  // H2, outside the lines that checks 7 and 9 read links on, and both
  // renderers write the <a> in the image into its alt attribute, so the
  // section links no page and the dated page does not link the README.
  const readme = (definition) =>
    `${withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001 |', " Detail: ![<a href='docs/atlas.md'>mapping</a>][atlas].")}\n${definition}\n`;
  let r = checkCounts(readme('[atlas]: docs/atlas.md'), SUITE, report(SUITE), withPage('| E2E-003 | Outbound TCP |'));
  assert.equal(r.status, 0, r.stderr);
  r = checkCounts(readme('[other]: docs/atlas.md'), SUITE, report(SUITE), withPage('| E2E-003 | Outbound TCP |'));
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), `README: docs/atlas.md line 6: ${SKIPPED_E2E_003}`);

  const page = (definition) => ({
    'docs/AUDIT-2026-06-03.md': `# Audit\n\n> As of 2026-06-03, see ![<a href="../README.md">the README</a>][readme].\n\n## Counts\n\n| npm test total | 245 |\n\n${definition}\n`,
  });
  r = check(DATED_LINK, page('[readme]: ../README.md'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, DATED);
  assert.match(r.stderr, /it must link to the README for the current figures; /);
  r = check(DATED_LINK, page('[other]: ../README.md'));
  assert.equal(r.status, 0, r.stderr);
});

test('raw HTML inside an image whose reference a definition on the page names opens and ends no <script>, <textarea> or other element whose text a browser reads as text, as in an image that a destination follows', () => {
  // commonmark.js 0.31.2 writes the description of such an image into the
  // alt attribute of the <img> as written, and markdown-it 14.1.0 (html:
  // true) writes it there as escaped text. parse5 7.3.0 reads a link to
  // docs/nowhere.md in what each renders of these: the <a> follows the
  // image, also with each of the other nine names in place of textarea,
  // with <? > <textarea> ?> as the description, with the label in other
  // case, with [] or no label after the ] and the description as the
  // definition's label, with the definition above the image, with the
  // image's ] on the next line, and with the image in a block quote, a list
  // item, a heading or a table cell.
  const NAMES = ['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript', 'plaintext'];
  for (const [body, line] of [
    ...NAMES.map((name) => [`![x <${name}>][ref] <a href='docs/nowhere.md'>y</a>\n\n[ref]: docs/guide.md\n`, 11]),
    ["![<? > <textarea> ?>][ref] <a href='docs/nowhere.md'>y</a>\n\n[ref]: docs/guide.md\n", 11],
    ["![x <textarea>][REF] <a href='docs/nowhere.md'>y</a>\n\n[ref]: docs/guide.md\n", 11],
    ["![x <textarea>][] <a href='docs/nowhere.md'>y</a>\n\n[x <textarea>]: docs/guide.md\n", 11],
    ["![x <textarea>] <a href='docs/nowhere.md'>y</a>\n\n[x <textarea>]: docs/guide.md\n", 11],
    ["[ref]: docs/guide.md\n\n![x <textarea>][ref] <a href='docs/nowhere.md'>y</a>\n", 13],
    ["![x <textarea>\n][ref] <a href='docs/nowhere.md'>y</a>\n\n[ref]: docs/guide.md\n", 12],
    ["> ![x <textarea>][ref] <a href='docs/nowhere.md'>y</a>\n\n[ref]: docs/guide.md\n", 11],
    ["- ![x <textarea>][ref] <a href='docs/nowhere.md'>y</a>\n\n[ref]: docs/guide.md\n", 11],
    ["## ![x <textarea>][ref] <a href='docs/nowhere.md'>y</a>\n\n[ref]: docs/guide.md\n", 11],
    ["| h |\n| - |\n| ![x <textarea>][ref] <a href='docs/nowhere.md'>y</a> |\n\n[ref]: docs/guide.md\n", 13],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`^README: line ${line}: link target "docs/nowhere\\.md" does not exist\\.$`, 'm'), body);
  }
  // An end tag in such an image ends no such element either, so the href
  // after the image is not read in these, as in
  // x <textarea> ![</textarea>](docs/guide.md) <a href="docs/nowhere.md">y</a>.
  // markdown-it writes the end tag as escaped text in the alt attribute, and
  // parse5 reads no link to docs/nowhere.md in what it renders; commonmark.js
  // writes it there as written, which ends the element, and parse5 reads one
  // in what it renders. No end tag ends a <plaintext>.
  for (const body of [
    ...NAMES.filter((name) => name !== 'plaintext').map((name) => `x <${name}> ![</${name}>][ref] <a href='docs/nowhere.md'>y</a>\n\n[ref]: docs/guide.md\n`),
    "x <textarea> ![x <textarea> </textarea>][ref] <a href='docs/nowhere.md'>y</a>\n\n[ref]: docs/guide.md\n",
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // With no definition of the label on the page the ![ opens no image, so
  // the start tag opens the <textarea> and the end tag ends it: parse5
  // reads no link to docs/nowhere.md in what either renders of the first,
  // and one in what each renders of the second.
  let r = check("![x <textarea>][ref] <a href='docs/nowhere.md'>y</a>\n\n[other]: docs/guide.md\n");
  assert.equal(r.status, 0, r.stderr);
  r = check("x <textarea> ![</textarea>][ref] <a href='docs/nowhere.md'>y</a>\n\n[other]: docs/guide.md\n");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^README: line 11: link target "docs\/nowhere\.md" does not exist\.$/m);
});

test('an href inside an image is read where a " in raw HTML before it in the description ends the alt attribute that commonmark.js writes the description into, and not where it is then an attribute of the <img>', () => {
  // commonmark.js 0.31.2 writes the raw HTML in the description of an
  // image into the alt attribute of the <img> as written, and markdown-it
  // 14.1.0 (html: true) writes the description there as escaped text, so
  // parse5 7.3.0 reads a link to docs/nowhere.md in what commonmark.js
  // renders of each of these, and no link to it in what markdown-it
  // renders: a " in a tag, a comment, a processing instruction, a CDATA
  // section or a declaration before the <a> ends the attribute's value,
  // and the <img> tag ends at the first > outside a quoted value after it:
  // in the raw HTML that holds the ", also where the rest of that raw HTML
  // holds the <a>; in a later tag, after a ' in the text closes a
  // single-quoted value, also one that a nested link, whose destination is
  // not written, precedes; and with the image's ] or the href on the next
  // line, in a block quote, a list item, link text, a heading or a table
  // cell, and in an image whose reference a definition on the page names.
  // Both render the last of these with the link, as no definition names
  // the reference and the ![ opens no image.
  for (const [body, line] of [
    ['![<b title=">"><a href="docs/nowhere.md">y</a></b>](docs/guide.md)\n', 11],
    ['![<b class="x"><a href="docs/nowhere.md">y</a></b>](docs/guide.md)\n', 11],
    ['![<!-- " --> <a href="docs/nowhere.md">y</a>](docs/guide.md)\n', 11],
    ['![<?x " ?> <a href="docs/nowhere.md">y</a>](docs/guide.md)\n', 11],
    ['![<![CDATA[ " ]]> <a href="docs/nowhere.md">y</a>](docs/guide.md)\n', 11],
    ['![<!DOCTYPE "> <a href="docs/nowhere.md">y</a>](docs/guide.md)\n', 11],
    ["![<b title=\">\" x=\"<a href='docs/nowhere.md'>y</a>\">](docs/guide.md)\n", 11],
    ["![<b x=\"y='\"> <i>'</i> <a href=\"docs/nowhere.md\">y</a>](docs/guide.md)\n", 11],
    ["![<b x=\"y='\"> [t](docs/guide.md) ' <i>x</i> <a href=\"docs/nowhere.md\">y</a>](docs/guide.md)\n", 11],
    ['![<b title=">"><a href="docs/nowhere.md">y</a>\n](docs/guide.md)\n', 11],
    ['![<b title=">"><a\nhref="docs/nowhere.md">y</a></b>](docs/guide.md)\n', 12],
    ['> ![<b title=">"><a href="docs/nowhere.md">y</a></b>](docs/guide.md)\n', 11],
    ['- ![<b title=">"><a href="docs/nowhere.md">y</a></b>](docs/guide.md)\n', 11],
    ['[![<b title=">"><a href="docs/nowhere.md">y</a></b>](docs/guide.md)](docs/guide.md)\n', 11],
    ['## ![<b title=">"><a href="docs/nowhere.md">y</a></b>](docs/guide.md)\n', 11],
    ['| h |\n| - |\n| ![<b title=">"><a href="docs/nowhere.md">y</a></b>](docs/guide.md) |\n', 13],
    ['![<b title=">"><a href="docs/nowhere.md">y</a></b>][ref]\n\n[ref]: docs/guide.md\n', 11],
    ['![<b title=">"><a href="docs/nowhere.md">y</a></b>][ref]\n\n[other]: docs/guide.md\n', 11],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`^README: line ${line}: link target "docs/nowhere\\.md" does not exist\\.$`, 'm'), body);
  }
  // The check names docs/nowhere.md alone in each of these. In the first,
  // the href of the <a> that holds the " is an attribute of the <img>, and
  // the <a> after that tag's end is a link in what commonmark.js renders.
  // In the second, the <textarea> that the rest of the description opens
  // is open to the end of the description, and in the third the
  // single-quoted value that the ' opens runs on past the image: in what
  // markdown-it renders of those two, parse5 reads the link after the
  // image, and in what commonmark.js renders it reads none.
  for (const body of [
    '![<a href="docs/a.md">x</a> <a href="docs/nowhere.md">y</a>](docs/guide.md)\n',
    '![<b title=">"><textarea>](docs/guide.md) <a href="docs/nowhere.md">y</a>\n',
    '![<b x="y=\'">](docs/guide.md) <a href="docs/nowhere.md">y</a>\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.equal(r.stderr.trim(), 'README: line 11: link target "docs/nowhere.md" does not exist.', body);
  }
  // parse5 reads no link to docs/nowhere.md in what either renders of
  // these: the href is an attribute of the <img>, as the " that ends the
  // attribute's value is in its own tag; no raw HTML of the description
  // holds a ", as one in text, in a code span, in an autolink or as
  // &quot; is written escaped, and a ' ends no value; the <a> is inside a
  // single-quoted value of the <img> tag, which the ' after it closes, or
  // which the ' in the title of a nested link, not written, does not; it
  // is in the text of a <textarea> that the rest of the description
  // opens; or the image is in the text of a <textarea> opened before it.
  for (const body of [
    '![<a href="docs/nowhere.md">y</a>](docs/guide.md)\n',
    '![<a href="docs/nowhere.md" x="y">z</a>](docs/guide.md)\n',
    "![<b title='>'><a href='docs/nowhere.md'>y</a></b>](docs/guide.md)\n",
    "![\\\"<a href='docs/nowhere.md'>y</a>](docs/guide.md)\n",
    "![&quot;<a href='docs/nowhere.md'>y</a>](docs/guide.md)\n",
    "![`\"`<a href='docs/nowhere.md'>y</a>](docs/guide.md)\n",
    "![<https://x/\"><a href='docs/nowhere.md'>y</a>](docs/guide.md)\n",
    '![<b x="y=\' "> <a href="docs/nowhere.md">y</a> \'](docs/guide.md)\n',
    '![<b x="y=\'"> [t](docs/guide.md \'q\') <i>x</i> <a href="docs/nowhere.md">y</a>](docs/guide.md)\n',
    '![<b title=">"><textarea><a href="docs/nowhere.md">y</a></textarea></b>](docs/guide.md)\n',
    'x <textarea> ![<b title=">"><a href="docs/nowhere.md">y</a></b>](docs/guide.md)\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('an image whose reference names a definition in a block quote, on the line of a list marker or with its destination on the next line is read as one: a <textarea> in it hides no href after it, and an href in it is not read', () => {
  // commonmark.js 0.31.2 and markdown-it 14.1.0 (html: true) read each of
  // these definitions, so both render the image as an <img> with its
  // description in the alt attribute, and parse5 7.3.0 reads a link to
  // docs/nowhere.md in what each renders of the READMEs of the first loop:
  // the definition is in a block quote, on the line of a list marker, or
  // has its destination on the line after its ]:, with each of the ten
  // names in place of textarea; it is on the line of an ordered list
  // marker, in a list item in a block quote, in a block quote in a list
  // item, in a block quote in a block quote, or on the line of a list
  // marker that ends a paragraph; it starts 4 columns in, in a list item
  // whose text starts there; spaces follow its ]:, a tab or 4 spaces start
  // the next line, a block quote or list item holds both lines, or the
  // next line goes on with their paragraph lazily, also 4 columns in and
  // without the > of two block quotes; a title follows the destination; it
  // follows a definition in its paragraph, one written whole on one line or
  // one with its destination on the next line, also one in a block quote
  // whose paragraph its two lines go on with lazily; or its destination is
  // 2. 4 columns in.
  const NAMES = ['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript', 'plaintext'];
  const ISSUE = ['> [ref]: docs/guide.md\n', '- [ref]: docs/guide.md\n', '[ref]:\ndocs/guide.md\n'];
  const READ = [
    ...ISSUE,
    '1. [ref]: docs/guide.md\n',
    '> - [ref]: docs/guide.md\n',
    '- > [ref]: docs/guide.md\n',
    '>> [ref]: docs/guide.md\n',
    'text\n- [ref]: docs/guide.md\n',
    '10. x\n\n    [ref]: docs/guide.md\n',
    '[ref]:   \ndocs/guide.md\n',
    '[ref]:\n\tdocs/guide.md\n',
    '[ref]:\n    docs/guide.md\n',
    '> [ref]:\n> docs/guide.md\n',
    '> [ref]:\ndocs/guide.md\n',
    '- [ref]:\n  docs/guide.md\n',
    '- [ref]:\ndocs/guide.md\n',
    '> > [ref]:\n    docs/guide.md\n',
    "[ref]:\n<docs/guide.md> 'Guide'\n",
    '[a]: docs/guide.md\n[ref]:\ndocs/guide.md\n',
    '[a]:\ndocs/guide.md\n[ref]: docs/guide.md\n',
    '> [a]: docs/guide.md\n[ref]:\ndocs/guide.md\n',
    '[ref]:\n    2.\n',
  ];
  for (const body of [
    ...NAMES.flatMap((name) => ISSUE.map((definition) => `![x <${name}>][ref] <a href='docs/nowhere.md'>y</a>\n\n${definition}`)),
    ...READ.slice(ISSUE.length).map((definition) => `![x <textarea>][ref] <a href='docs/nowhere.md'>y</a>\n\n${definition}`),
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /^README: line 11: link target "docs\/nowhere\.md" does not exist\.$/m, body);
  }
  // Both write an <a> in the description of such an image into the alt
  // attribute too, so parse5 reads no link to docs/nowhere.md in what
  // either renders of these.
  for (const definition of READ) {
    const body = `![<a href='docs/nowhere.md'>x</a>][ref]\n\n${definition}`;
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // Neither reads a definition in these, so the ![ opens no image: a blank
  // line ends the paragraph before the destination, text follows it, the
  // label follows other text of its paragraph, the label is indented code
  // in its block quote, or a list item or a block quote starts on the next
  // line. parse5 reads no link to docs/nowhere.md in what either renders of
  // the first README of each pair, where the <textarea> hides the href, and
  // one in what each renders of the second.
  for (const definition of [
    '[ref]:\n\ndocs/guide.md\n',
    '[ref]:\ndocs/guide.md junk\n',
    'text\n[ref]:\ndocs/guide.md\n',
    '>     [ref]:\n> docs/guide.md\n',
    '[ref]:\n- docs/guide.md\n',
    '[ref]:\n> docs/guide.md\n',
  ]) {
    let body = `![x <textarea>][ref] <a href='docs/nowhere.md'>y</a>\n\n${definition}`;
    let r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
    body = `![<a href='docs/nowhere.md'>x</a>][ref]\n\n${definition}`;
    r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /^README: line 11: link target "docs\/nowhere\.md" does not exist\.$/m, body);
  }
  // One of the two reads the definition in each of these and the other does
  // not, so one renders a link to docs/nowhere.md and the href is read.
  // commonmark.js reads no definition with a tab after its ]:, and reads a
  // heading where markdown-it reads === on the next line as the
  // destination. markdown-it ends a definition before a list marker 3 or
  // fewer columns in on the next line (2. or *, also in a list item or a
  // block quote), which commonmark.js reads as the destination, and reads
  // no definition whose destination is javascript:alert(1). After a
  // definition, markdown-it reads a line that leaves out the > of its block
  // quote outside the block quote, so the > on the line after it starts
  // another block quote and the definition has no destination; reads a
  // line 4 columns in as indented code; and reads 2. as the start of a
  // list, where commonmark.js reads each such line as text of the
  // paragraph. markdown-it reads a line 4 columns in that leaves out the >
  // of two block quotes, in the inner one, as if it were not indented, so
  // --- there ends that block quote and the definition, where commonmark.js
  // reads --- as the destination.
  for (const definition of [
    '[ref]:\t\ndocs/guide.md\n',
    '[ref]:\n===\n',
    '[ref]:\n2.\n',
    '[ref]:\n*\n',
    '- [ref]:\n  2.\n',
    '> [ref]:\n> 2.\n',
    '[ref]:\njavascript:alert(1)\n',
    '> [a]: docs/guide.md\n[ref]:\n> docs/guide.md\n',
    '[a]: docs/guide.md\n    [ref]: docs/guide.md\n',
    '[a]: docs/guide.md\n2. [ref]: docs/guide.md\n',
    '> > [ref]:\n    ---\n',
  ]) {
    const body = `![<a href='docs/nowhere.md'>x</a>][ref]\n\n${definition}`;
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /^README: line 11: link target "docs\/nowhere\.md" does not exist\.$/m, body);
  }
});

test('an image whose reference names a definition under a table, on a line that commonmark.js reads as text of the paragraph that holds the rows, is not read as one: an href in it is read', () => {
  // commonmark.js 0.31.2 reads no tables: it reads the rows of a table as
  // text of a paragraph, and the line of each of these definitions as text
  // of that paragraph, so it reads no definition there and renders the <a>
  // in the image's description as a link: parse5 7.3.0 reads a link to
  // docs/nowhere.md in what it renders of each README. markdown-it 14.1.0
  // reads the table, then the list item or the line, and the definition,
  // and parse5 reads no such link in what it renders. The definition is on
  // the line of an ordered list marker that starts at a number other than
  // 1, which does not interrupt a paragraph, with its destination on that
  // line or the next, under the delimiter row or a body row, in a block
  // quote or a list item that holds the table, in a second list item, or
  // in the list item of an empty marker; it follows such a definition; it
  // goes on lazily, without the >, with a table in a block quote; or the
  // image's paragraph follows it.
  const IMAGE = "![<a href='docs/nowhere.md'>x</a>][ref]\n";
  for (const [body, line] of [
    ...[
      '| h |\n| - |\n2. [ref]: docs/guide.md\n',
      '| h |\n| - |\n10. [ref]: docs/guide.md\n',
      '| h |\n| - |\n10) [ref]: docs/guide.md\n',
      '| h |\n| - |\n10. [ref]:\n    docs/guide.md\n',
      '| h |\n| - |\n| a | b |\n2. [ref]: docs/guide.md\n',
      '> | h |\n> | - |\n> 2. [ref]: docs/guide.md\n',
      '- | h |\n  | - |\n  2. [ref]: docs/guide.md\n',
      '| h |\n| - |\n2. x\n3. [ref]: docs/guide.md\n',
      '| h |\n| - |\n2.\n   [ref]: docs/guide.md\n',
      '| h |\n| - |\n2. [a]: docs/guide.md\n[ref]: docs/guide.md\n',
      '> | h |\n> | - |\n[ref]: docs/guide.md\n',
      '> | h |\n> | - |\n[ref]:\ndocs/guide.md\n',
    ].map((definition) => [`${IMAGE}\n${definition}`, 11]),
    [`| h |\n| - |\n2. [ref]: docs/guide.md\n\n${IMAGE}`, 15],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`^README: line ${line}: link target "docs/nowhere\\.md" does not exist\\.$`, 'm'), body);
  }
  // Both read the definition in each of these, so parse5 reads no link to
  // docs/nowhere.md in what either renders. commonmark.js reads a list
  // item that starts at 1 or with -, or a block quote, as a block that
  // interrupts the paragraph; a blank line ends the paragraph; 2. on a line
  // that leaves out the indentation of the list item that holds the table
  // starts a list after that item; and === under the rows is the underline
  // of a heading, which ends the paragraph, where markdown-it reads it as a
  // row of the table.
  for (const definition of [
    '| h |\n| - |\n1. [ref]: docs/guide.md\n',
    '| h |\n| - |\n- [ref]: docs/guide.md\n',
    '| h |\n| - |\n> [ref]: docs/guide.md\n',
    '> | h |\n> | - |\n- [ref]: docs/guide.md\n',
    '| h |\n| - |\n\n[ref]: docs/guide.md\n',
    '> | h |\n> | - |\n\n[ref]:\ndocs/guide.md\n',
    '| h |\n| - |\n2. x\n\n   [ref]: docs/guide.md\n',
    '- | h |\n  | - |\n2. [ref]: docs/guide.md\n',
    '| h |\n| - |\n===\n2. [ref]: docs/guide.md\n',
  ]) {
    const body = `${IMAGE}\n${definition}`;
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});
