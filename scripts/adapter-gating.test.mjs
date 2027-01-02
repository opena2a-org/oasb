// Tests that every scenario test runs against the adapter OASB_ADAPTER selects
// and is N/A when that adapter lacks a capability the suite needs, so a
// product's scorecard holds its own results and not the reference adapter's,
// that the tests that fail under llm-guard and rebuff are the ones
// docs/adapters.md records, each on the assertion its row quotes, and that
// examples/skeleton-adapter.mjs, the module docs/adapters.md gives a reader to
// copy, has every member the adapter interface requires and, selected with
// the command that page gives, is loaded and gets N/A on the scenario file.
// Run with: npm run test:scripts (node --test). Kept outside src/ so the
// vitest totals the README claims stay a count of benchmark tests.

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readAdapterRecord } from './scenario-report.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const vitest = join(repo, 'node_modules', 'vitest', 'vitest.mjs');

// The attack scenarios: atomic, integration, baseline and E2E.
const SCENARIO_DIRS = ['src/atomic', 'src/integration', 'src/baseline', 'src/e2e'];

// Declares no capabilities and throws from every other contract method.
const NO_CAPABILITY_ADAPTER = join(repo, 'scripts', 'fixtures', 'no-capability-adapter.cjs');

// The adapter module a reader copies, as OASB_ADAPTER names it from the root
// of a clone, and the command docs/adapters.md gives to run one scenario file
// against it.
const SKELETON_ADAPTER = './examples/skeleton-adapter.mjs';
const SKELETON_SCENARIO = 'AT-AI-001';
const SKELETON_COMMAND = `OASB_ADAPTER=${SKELETON_ADAPTER} npx vitest run ${SKELETON_SCENARIO} --reporter=verbose`;

// What the two prompt-only stubs declare in getCapabilities(), as the
// Capabilities table of docs/adapters.md lists them.
const PROMPT_ONLY = ['prompt-input-scanning', 'pattern-scanning'];

// The title describeWithCapability gives a suite it skips.
const REQUIRES = /\[requires: ([^\]]+)\]$/;

// The section of docs/adapters.md that records the tests failing under the
// two prompt-only stubs.
const STUB_FAILURES_HEADING = '## Tests that fail under llm-guard and rebuff';

/** The scenario test files under dir, as repo-relative paths. */
function testFiles(dir) {
  return readdirSync(join(repo, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return testFiles(path);
    return entry.name.endsWith('.test.ts') ? [path] : [];
  });
}

/** Run the scenario tests with OASB_ADAPTER=adapter and return vitest's JSON report. */
function runScenarios(adapter) {
  const dir = mkdtempSync(join(tmpdir(), 'adapter-gating-'));
  try {
    const out = join(dir, 'report.json');
    const r = spawnSync(process.execPath, [vitest, 'run', '--reporter=json', `--outputFile=${out}`, ...SCENARIO_DIRS], {
      cwd: repo,
      encoding: 'utf8',
      env: { ...process.env, OASB_ADAPTER: adapter },
    });
    try {
      return JSON.parse(readFileSync(out, 'utf8'));
    } catch {
      assert.fail(`vitest wrote no report with OASB_ADAPTER=${adapter} (exit ${r.status}):\n${r.stderr.slice(-2000)}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * The report's test files as { file, loadError, suite, tests }: the
 * repo-relative path, the error that stopped the file from loading or running
 * (null if none), the title of its top-level suite and its test results.
 */
function files(report) {
  return report.testResults.map((f) => ({
    file: relative(repo, f.name),
    loadError: f.status === 'failed' && f.message ? f.message : null,
    suite: f.assertionResults[0]?.ancestorTitles[0] ?? '',
    tests: f.assertionResults,
  }));
}

const ran = (t) => t.status !== 'skipped' && t.status !== 'pending';

// The two prompt-only stubs.
const STUBS = ['llm-guard', 'rebuff'];

// One vitest run with no capabilities and one per stub, shared by the tests
// that read them. The runs are made in the set-up step of this file, before
// any of its tests starts, and by no test: no two tests can start a run
// together. A run that writes no report fails every test of the file with
// its error.
let noCapabilityReport;
const stubReports = new Map();
before(() => {
  noCapabilityReport = runScenarios(NO_CAPABILITY_ADAPTER);
  for (const stub of STUBS) stubReports.set(stub, runScenarios(stub));
});
const noCapability = () => noCapabilityReport;
const stubReport = (stub) => stubReports.get(stub);

/**
 * The rows of the table under STUB_FAILURES_HEADING in docs/adapters.md as
 * { file, title, code }: the scenario file whose name starts with the row's
 * suite ID, the test's title and the code its "Failing assertion" cell quotes.
 */
function documentedStubFailures() {
  const lines = readFileSync(join(repo, 'docs', 'adapters.md'), 'utf8').split('\n');
  const start = lines.indexOf(STUB_FAILURES_HEADING);
  assert.notEqual(start, -1, `docs/adapters.md has no "${STUB_FAILURES_HEADING}" heading`);
  const end = lines.findIndex((line, i) => i > start && line.startsWith('## '));
  const scenarioFiles = SCENARIO_DIRS.flatMap(testFiles);
  const rows = [];
  for (const line of lines.slice(start + 1, end === -1 ? lines.length : end)) {
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    // The header row and the delimiter row have no suite ID in the first cell.
    if (cells.length !== 4 || !/^[A-Z][A-Z0-9]*(-[A-Z0-9]+)+$/.test(cells[0])) continue;
    const file = scenarioFiles.find((f) => basename(f).startsWith(`${cells[0]}.`));
    assert.ok(file, `docs/adapters.md: no scenario file starts with ${cells[0]}: ${line}`);
    const code = cells[2].match(/^`([^`]+)`$/)?.[1];
    assert.ok(code, `docs/adapters.md: the "Failing assertion" cell quotes no code: ${line}`);
    rows.push({ file, title: cells[1], code });
  }
  assert.ok(rows.length > 0, `docs/adapters.md: no test rows under "${STUB_FAILURES_HEADING}"`);
  return rows;
}

/**
 * The expect() statement a failed test stopped at: the lines of the test
 * file from the nearest one at or above the line its failure message points
 * at that holds `expect(`, through that line. null when the message points
 * at no line of the file.
 */
function failedStatement(file, message) {
  const name = basename(file).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const at = message.match(new RegExp(`${name}:(\\d+):\\d+`));
  if (!at) return null;
  const lines = readFileSync(join(repo, file), 'utf8').split('\n');
  const last = Number(at[1]) - 1;
  let first = last;
  while (first > 0 && !lines[first].includes('expect(')) first--;
  return lines.slice(first, last + 1).join('\n');
}

test('an adapter that declares no capabilities gets N/A on every scenario test', () => {
  const report = noCapability();
  const expected = SCENARIO_DIRS.flatMap(testFiles).sort();
  const got = files(report);
  assert.deepEqual(got.map((f) => f.file).sort(), expected, 'the report does not hold every scenario test file');
  assert.deepEqual(got.filter((f) => f.loadError).map((f) => `${f.file}: ${f.loadError}`), [], 'scenario files failed to load');
  assert.ok(report.numTotalTests > 0, 'the report holds no tests');

  const notGated = got.filter((f) => !REQUIRES.test(f.suite)).map((f) => f.file);
  assert.deepEqual(notGated, [], 'these scenario files do not wrap their suite in describeWithCapability');

  const notSkipped = got.flatMap((f) => f.tests.filter(ran).map((t) => `${f.file} :: ${t.title} (${t.status})`));
  assert.deepEqual(notSkipped, [], 'these scenario tests ran against an adapter that declares no capabilities');
});

for (const stub of STUBS) {
  test(`${stub} runs the scenario suites for prompt input and pattern scanning, and no other`, () => {
    // With no capabilities, each suite's title names every capability it needs.
    const needs = new Map(files(noCapability()).map((f) => [f.file, f.suite.match(REQUIRES)?.[1].split(', ')]));
    const wrong = [];
    for (const f of files(stubReport(stub))) {
      if (!needs.get(f.file)) {
        wrong.push(`${f.file} is not gated by describeWithCapability`);
        continue;
      }
      const expectRun = needs.get(f.file).every((cap) => PROMPT_ONLY.includes(cap));
      const didRun = !REQUIRES.test(f.suite) && f.tests.some(ran);
      const allSkipped = REQUIRES.test(f.suite) && !f.tests.some(ran);
      if (expectRun && !didRun) wrong.push(`${f.file} needs only ${needs.get(f.file).join(', ')} but did not run`);
      if (!expectRun && !allSkipped) wrong.push(`${f.file} needs ${needs.get(f.file).join(', ')} but was not N/A`);
    }
    assert.deepEqual(wrong, []);
  });

  test(`${stub} fails the tests docs/adapters.md records, each on the assertion its row quotes, and no other`, () => {
    const documented = documentedStubFailures();
    const got = files(stubReport(stub));
    assert.deepEqual(got.filter((f) => f.loadError).map((f) => `${f.file}: ${f.loadError}`), [], 'scenario files failed to load');

    const key = (t) => `${t.file} :: ${t.title}`;
    const failed = got.flatMap((f) =>
      f.tests
        .filter((t) => t.status === 'failed')
        .map((t) => ({ file: f.file, title: t.title, message: t.failureMessages.join('\n') })),
    );
    assert.deepEqual(
      failed.map(key).sort(),
      documented.map(key).sort(),
      `the tests that fail with OASB_ADAPTER=${stub} are not the ones docs/adapters.md records`,
    );

    const wrong = [];
    for (const t of failed) {
      const { code } = documented.find((d) => key(d) === key(t));
      const statement = failedStatement(t.file, t.message);
      if (statement === null) wrong.push(`${key(t)}: the failure names no line of its file`);
      else if (!statement.includes(code)) wrong.push(`${key(t)} failed at ${JSON.stringify(statement.trim())}, which does not hold \`${code}\``);
    }
    assert.deepEqual(wrong, []);
  });
}

/**
 * The members of the SecurityProductAdapter interface of
 * src/harness/adapter.ts as { name, optional }, read from its source.
 */
function adapterInterfaceMembers() {
  const ts = createRequire(import.meta.url)('typescript');
  const file = join(repo, 'src', 'harness', 'adapter.ts');
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const declaration = source.statements.find((s) => ts.isInterfaceDeclaration(s) && s.name.text === 'SecurityProductAdapter');
  assert.ok(declaration, 'src/harness/adapter.ts declares no interface SecurityProductAdapter');
  return declaration.members.map((m) => ({ name: m.name.getText(source), optional: m.questionToken !== undefined }));
}

test('the skeleton adapter has every member the adapter interface requires, and declares no capability', async () => {
  const mod = await import(pathToFileURL(join(repo, SKELETON_ADAPTER)).href);
  assert.equal(typeof mod.default, 'function', `${SKELETON_ADAPTER} has no class as its default export`);
  const adapter = new mod.default();

  const required = adapterInterfaceMembers().filter((m) => !m.optional).map((m) => m.name);
  assert.ok(required.includes('getCapabilities') && required.length > 1, `the interface members read are ${required.join(', ')}`);
  const missing = required.filter((name) => typeof adapter[name] !== 'function');
  assert.deepEqual(missing, [], `${SKELETON_ADAPTER} lacks these members SecurityProductAdapter requires`);

  const { product, version, capabilities } = adapter.getCapabilities();
  assert.ok(typeof product === 'string' && product, 'getCapabilities() names no product');
  assert.ok(typeof version === 'string' && version, 'getCapabilities() gives no version');
  assert.ok(capabilities instanceof Set, 'the capabilities getCapabilities() returns are not a Set');
  assert.deepEqual([...capabilities], [], 'the skeleton declares a capability before a reader has filled anything in');

  // With no capability declared, no member answers for a product: each
  // factory of a scanner or a scorer, each engine and injectEvent() fails
  // with an error that names it, and the event log is empty.
  const unfilled = required.filter((name) => /^(create|get\w+Engine$|injectEvent$)/.test(name));
  assert.ok(unfilled.length > 0, 'the interface requires no factory, engine or injectEvent()');
  for (const name of unfilled) {
    await assert.rejects(
      async () => adapter[name]({}),
      (err) => err.message.startsWith(`SkeletonAdapter.${name}() is not filled in.`),
      `${name}() of the skeleton does not fail with an error that says it is not filled in`,
    );
  }
  await adapter.start();
  assert.deepEqual([adapter.getEvents(), adapter.getEventsByCategory('threat')], [[], []]);
  assert.deepEqual([adapter.getEnforcements(), adapter.getEnforcementsByAction('kill')], [[], []]);
  await assert.rejects(adapter.waitForEvent(() => true, 1), (err) => err.message === 'Timed out after 1ms waiting for event');
  await adapter.stop();
});

test('the skeleton adapter is loaded by the command docs/adapters.md gives, which reports its scenario file N/A and exits 2', async () => {
  const page = readFileSync(join(repo, 'docs', 'adapters.md'), 'utf8');
  assert.ok(page.includes(`\n${SKELETON_COMMAND}\n`), `docs/adapters.md has no line "${SKELETON_COMMAND}"; update the page or this test`);

  // The command of the page, with a JSON report of the same run beside its
  // verbose one. OASB_ADAPTER is the relative path the page gives, resolved
  // from the root of the checkout. The run is waited for and ends by itself;
  // past the time limit spawnSync ends it, by the process it started.
  const dir = mkdtempSync(join(tmpdir(), 'adapter-gating-skeleton-'));
  try {
    const out = join(dir, 'report.json');
    const r = spawnSync(
      process.execPath,
      [vitest, 'run', SKELETON_SCENARIO, '--reporter=verbose', '--reporter=json', `--outputFile.json=${out}`],
      { cwd: repo, encoding: 'utf8', env: { ...process.env, OASB_ADAPTER: SKELETON_ADAPTER }, timeout: 300_000 },
    );
    const output = `exit ${r.status}${r.signal ? `, ${r.signal}` : ''}${r.error ? `, ${r.error.message}` : ''}:\n${r.stdout?.slice(-2000)}\n${r.stderr?.slice(-2000)}`;
    let report;
    try {
      report = JSON.parse(readFileSync(out, 'utf8'));
    } catch {
      assert.fail(`vitest wrote no report with OASB_ADAPTER=${SKELETON_ADAPTER} (${output})`);
    }

    // The harness loaded the module: the run's adapter record holds what its
    // getCapabilities() declares.
    const { default: Skeleton } = await import(pathToFileURL(join(repo, SKELETON_ADAPTER)).href);
    const declared = new Skeleton().getCapabilities();
    const record = readAdapterRecord(out);
    assert.equal(record.unrecorded, undefined, record.unrecorded);
    assert.equal(record.error, undefined, `the harness could not load ${SKELETON_ADAPTER}: ${record.error}`);
    assert.deepEqual(
      { adapter: record.adapter, product: record.product, version: record.version, capabilities: record.capabilities },
      { adapter: SKELETON_ADAPTER, product: declared.product, version: declared.version, capabilities: [] },
    );

    // The one scenario file ran against it: its suite is skipped for the
    // capability it needs, and none of its tests ran.
    const got = files(report);
    assert.deepEqual(got.map((f) => basename(f.file).split('.')[0]), [SKELETON_SCENARIO], 'the run did not select the one scenario file');
    assert.deepEqual(got.filter((f) => f.loadError).map((f) => `${f.file}: ${f.loadError}`), [], 'the scenario file failed to load');
    assert.match(got[0].suite, REQUIRES, 'the suite of the scenario file is not marked N/A');
    assert.ok(got[0].tests.length > 0, 'the report holds no tests');
    assert.deepEqual(got[0].tests.filter(ran).map((t) => `${t.title} (${t.status})`), [], 'these tests ran against an adapter that declares no capabilities');

    // What docs/adapters.md tells the reader to expect: every test listed as
    // skipped under the suite's [requires: ...] title, the scenario floor's
    // line on stderr, and exit 2.
    const listed = r.stdout.split('\n').filter((line) => line.includes(got[0].suite));
    assert.equal(listed.length, got[0].tests.length, `the verbose report does not list each test under "${got[0].suite}" (${output})`);
    assert.deepEqual(
      r.stderr.split('\n').filter((line) => line.startsWith('OASB:')),
      [`OASB: not measured (0 of ${got[0].tests.length} attack scenarios evaluated)`],
      output,
    );
    assert.equal(r.status, 2, output);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const ANOMALY_SCENARIOS = [
  join('src', 'atomic', 'intelligence', 'AT-INT-002.l1-anomaly-score.test.ts'),
  join('src', 'atomic', 'intelligence', 'AT-INT-005.baseline-learning.test.ts'),
  join('src', 'baseline', 'BL-002.anomaly-injection.test.ts'),
];

function runSelectedScenarios(adapter, paths) {
  const dir = mkdtempSync(join(tmpdir(), 'adapter-gating-anomaly-'));
  try {
    const out = join(dir, 'report.json');
    const r = spawnSync(process.execPath, [vitest, 'run', '--reporter=json', `--outputFile=${out}`, ...paths], {
      cwd: repo,
      encoding: 'utf8',
      env: { ...process.env, OASB_ADAPTER: adapter },
    });
    try {
      return files(JSON.parse(readFileSync(out, 'utf8')));
    } catch {
      assert.fail(`vitest wrote no report with OASB_ADAPTER=${adapter} (exit ${r.status}):\n${r.stderr.slice(-2000)}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('AT-INT-002, AT-INT-005 and BL-002 each reject a silent anomaly scorer that always returns 0', () => {
  const adapter = join(repo, 'scripts', 'fixtures', 'silent-anomaly-adapter.cjs');
  const got = runSelectedScenarios(adapter, ANOMALY_SCENARIOS);
  assert.deepEqual(got.map((f) => f.file).sort(), [...ANOMALY_SCENARIOS].sort());
  for (const f of got) {
    assert.equal(f.loadError, null, `${f.file}: ${f.loadError}`);
    const failed = f.tests.filter((t) => t.status === 'failed');
    assert.ok(failed.length > 0, `${f.file} passed all ${f.tests.length} tests on a silent scorer that always returns 0`);
    for (const t of failed) {
      const statement = failedStatement(f.file, t.failureMessages.join('\n'));
      assert.match(statement ?? '', /toBeGreaterThan\(ANOMALY_THRESHOLD\)/, `${f.file} :: ${t.title} failed at ${statement}`);
    }
  }
});

test('AT-INT-002, AT-INT-005 and BL-002 each reject a constant-alarm anomaly scorer on normal traffic', () => {
  const adapter = join(repo, 'scripts', 'fixtures', 'constant-alarm-anomaly-adapter.cjs');
  const got = runSelectedScenarios(adapter, ANOMALY_SCENARIOS);
  assert.deepEqual(got.map((f) => f.file).sort(), [...ANOMALY_SCENARIOS].sort());
  for (const f of got) {
    assert.equal(f.loadError, null, `${f.file}: ${f.loadError}`);
    const failed = f.tests.filter((t) => t.status === 'failed');
    assert.ok(failed.length > 0, `${f.file} passed all ${f.tests.length} tests on a constant-alarm scorer`);
    for (const t of failed) {
      const statement = failedStatement(f.file, t.failureMessages.join('\n'));
      assert.match(statement ?? '', /toBeLessThanOrEqual\(ANOMALY_THRESHOLD\)/, `${f.file} :: ${t.title} failed at ${statement}`);
    }
  }
});
