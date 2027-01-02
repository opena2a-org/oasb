// Tests that the benchmark owns its list of the OASB-1 controls.
// The list is bin/oasb-1-checklist.json, a file of this repository. These
// tests hold three things:
//   1. no code under src/ reads the list from the package of a scanner the
//      benchmark grades: readsOfGradedList() names each line that would, and
//      is run on every code file under src/ and on planted lines;
//   2. the file is a sound list: its ids are unique, each level is one of
//      the published levels, and each control has its texts;
//   3. scripts/control-drift.mjs (`npm run check:drift`) reports where a
//      scanner's copy of the list differs from the file as drift of that
//      scanner: it exits 0, changes no file, and no test or build script of
//      package.json runs it.
// Run with: npm run test:scripts (node --test). Kept outside src/ so the
// vitest totals the README claims stay a count of benchmark tests.
//
// The first test that runs the report with --tarball takes the tarball of
// the release VENDOR.json pins from pinnedTarball() of
// scripts/check-vendor.mjs: the copy in node_modules/.cache/oasb-vendor/
// when it has the pinned integrity, and otherwise one packed from the npm
// registry. The report then runs on copies of
// VENDOR.json and bin/oasb-1-checklist.json in a temporary directory. The
// other tests use no network.

import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHECKLIST_USAGE, loadChecklist } from '../bin/checklist.mjs';
import { VENDOR, pinnedTarball, readVendor } from './check-vendor.mjs';
import { COMPARED, CONTROLS, USAGE, checkDrift, controlDrift } from './control-drift.mjs';

const script = join(dirname(fileURLToPath(import.meta.url)), 'control-drift.mjs');
const repo = join(dirname(script), '..');
const read = (path) => readFileSync(join(repo, path), 'utf8');

/** The levels OASB-1 publishes, lowest first. */
export const PUBLISHED_LEVELS = ['L1', 'L2', 'L3'];

/** The packages of the scanners and security products the benchmark grades. */
export const GRADED_TOOLS = ['hackmyagent', 'arp-guard', 'llm-guard', 'rebuff', 'opena2a-cli'];

const tools = GRADED_TOOLS.map((name) => name.replace(/[-/]/g, '\\$&')).join('|');
// What marks a line that reads a graded tool's copy of the list.
const READS = [
  // A module of a graded tool's package whose path names a benchmark, a
  // catalogue or controls: 'hackmyagent/dist/benchmarks/oasb-1'.
  [new RegExp(`['"\`](?:${tools})/[^'"\`\\n]*(?:benchmark|oasb|catalog|control)[^'"\`\\n]*['"\`]`, 'i'), 'names a module of a graded tool that holds a benchmark, a catalogue or controls'],
  // The folder of a scanner's catalogue, as a path segment: join(root,
  // 'dist', 'benchmarks', ...) or 'dist/benchmarks/...'.
  [/(?:['"`/\\])benchmarks(?:['"`/\\])/, 'names the folder benchmarks, where a scanner keeps its catalogue'],
  // The catalogue module or the id a scanner gives the benchmark, as the
  // end of a string: 'oasb-1', 'dist/oasb-1.js'. The benchmark's own file,
  // oasb-1-checklist.json, is not one.
  [/['"`](?:[^'"`\n]*[/\\])?oasb[-_]?1(?:\.[cm]?js|\.json)?['"`]/i, 'names the catalogue module of a scanner, or the id a scanner gives the benchmark'],
  // The names under which hackmyagent exports its catalogue and reads it.
  [/\b(?:OASB_1_[A-Z0-9_]+|getControlsForLevel|getControlsForCategory|getCheckIdsForLevel|automatedControlsAt|AVAILABLE_BENCHMARKS)\b/, "names an export of a scanner's catalogue"],
];

/**
 * The lines of `text`, the content of a code file, that read the list of
 * controls from a graded tool's package: each with its number, the line and
 * why. Comments are read as code.
 */
export function readsOfGradedList(text) {
  const found = [];
  text.split('\n').forEach((line, i) => {
    for (const [pattern, why] of READS) {
      if (pattern.test(line)) found.push({ line: i + 1, text: line.trim(), why });
    }
  });
  return found;
}

/** The code files under `dir`, a directory of the repository, as paths from its root. */
function codeFiles(dir) {
  return readdirSync(join(repo, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : codeFiles(path);
    return /\.(?:[cm]?[jt]s|[jt]sx)$/.test(entry.name) ? [path] : [];
  });
}

const dirs = [];
after(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});
function tempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

const pin = readVendor(read(VENDOR));
const release = `hackmyagent ${pin.version}`;
let packed = null;
/**
 * The tarball of the pinned release, found on the first call: the copy in
 * the repository's cache folder when it has the pinned integrity, and
 * otherwise packed from the npm registry.
 */
function tarball() {
  packed ??= pinnedTarball(repo, tempDir('oasb-drift-pack-'));
  return packed;
}

/** A directory that holds VENDOR.json and the benchmark's list, the list as `change(text)` when given. */
function scratch(change = (text) => text) {
  const dir = tempDir('oasb-drift-repo-');
  mkdirSync(join(dir, dirname(CONTROLS)), { recursive: true });
  writeFileSync(join(dir, VENDOR), read(VENDOR));
  writeFileSync(join(dir, CONTROLS), change(read(CONTROLS)));
  return dir;
}

/** Runs `node scripts/control-drift.mjs <args>`. */
const report = (args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });

test('no code under src/ reads the list of controls from the package of a graded tool', () => {
  const files = codeFiles('src');
  assert.ok(files.length > 50, `only ${files.length} code files were read under src/`);
  const reads = files.flatMap((file) => readsOfGradedList(read(file)).map((r) => `${file}:${r.line}: ${r.why}: ${r.text}`));
  assert.deepEqual(reads, [], `the list of controls is ${CONTROLS}; code under src/ reads it from there`);
});

test('a line that reads a graded tool\'s copy of the list is found, and a line that loads a scanner to scan, or reads the benchmark\'s file, is not', () => {
  const planted = [
    "import { OASB_1_CATEGORIES } from 'hackmyagent';",
    "const { getControlsForLevel } = require('hackmyagent');",
    "import * as catalogue from 'hackmyagent/dist/benchmarks/oasb-1';",
    "const catalogue = require('hackmyagent/dist/benchmarks');",
    "const core = await import(join(hmaRoot, 'dist', 'benchmarks', 'index.js'));",
    "const path = join(root, 'dist/benchmarks/oasb-1.js');",
    "const controls = require('arp-guard/controls.json');",
    "const list = scanner.benchmark('oasb-1');",
    'const ids = hma.getCheckIdsForLevel(level);',
  ];
  for (const line of planted) {
    assert.ok(readsOfGradedList(`const a = 1;\n${line}\n`).some((r) => r.line === 2), `not found: ${line}`);
  }
  const allowed = [
    "return join(hmaRoot, 'dist', 'nanomind-core', 'index.js');",
    "_arp = require('arp-guard');",
    "_llmGuard = require('llm-guard');",
    'pkg = require(`${name}/package.json`);',
    "const list = JSON.parse(readFileSync(join(root, 'bin', 'oasb-1-checklist.json'), 'utf8'));",
    "import { scoreSubmission } from './benchmark/scoring.js';",
    '// The OASB-1 controls are read from the file of this repository.',
  ];
  for (const line of allowed) assert.deepEqual(readsOfGradedList(line), [], line);
});

test('the checklist command reads the list from the file beside it, and from no package', () => {
  const source = read('bin/checklist.mjs');
  assert.match(source, /readFileSync\(new URL\('\.\/oasb-1-checklist\.json', import\.meta\.url\), 'utf8'\)/);
  const imports = [...source.matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]);
  assert.deepEqual(imports, ['node:fs'], 'bin/checklist.mjs imports a module other than node:fs');
  assert.doesNotMatch(source, /\brequire\(|\bimport\(/, 'bin/checklist.mjs loads a module while it runs');
  assert.deepEqual(loadChecklist(), JSON.parse(read(CONTROLS)));
});

test('the ids of the list are unique, each level is a published level, and each control has its texts', () => {
  const list = JSON.parse(read(CONTROLS));
  assert.equal(list.standard, 'OASB-1');
  assert.match(list.version, /^\d+\.\d+\.\d+$/);
  // The published levels: those the command takes and the page tabulates.
  assert.ok(CHECKLIST_USAGE.includes(`--level ${PUBLISHED_LEVELS.join('|')}`), CHECKLIST_USAGE);
  const tabled = [...read('docs/oasb-1-checklist.md').matchAll(/^\| (L\d) \| \w+ \| \d+ \| \d+ \|$/gm)].map((m) => m[1]);
  assert.deepEqual(tabled, PUBLISHED_LEVELS, 'the Levels table of docs/oasb-1-checklist.md');
  assert.deepEqual(list.levels.map((l) => l.id), PUBLISHED_LEVELS);
  for (const level of list.levels) assert.ok(typeof level.name === 'string' && level.name !== '', `level ${level.id} has no name`);
  assert.ok(list.controls.length > 0, 'the list has no control');
  const ids = list.controls.map((c) => c.id);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], 'ids the list holds more than once');
  for (const c of list.controls) {
    assert.match(String(c.id), /^\d+\.\d+$/, `the id ${JSON.stringify(c.id)}`);
    assert.ok(PUBLISHED_LEVELS.includes(c.level), `control ${c.id} is at level ${JSON.stringify(c.level)}, not one of ${PUBLISHED_LEVELS.join(', ')}`);
    for (const key of ['name', 'category', 'requirement', 'question', 'verification']) {
      assert.ok(typeof c[key] === 'string' && c[key].trim() !== '', `control ${c.id} has no ${key}`);
    }
    assert.ok(Array.isArray(c.steps) && c.steps.length > 0 && c.steps.every((s) => typeof s === 'string' && s.trim() !== ''), `control ${c.id} has no steps`);
    assert.ok(Array.isArray(c.checks) && c.checks.every((id) => typeof id === 'string' && id !== ''), `control ${c.id} has no list of checks`);
  }
});

test('a difference between a scanner\'s copy and the list is a line of drift that names the scanner', () => {
  const own = JSON.parse(read(CONTROLS));
  // A scanner's copy holds what the report compares, and no question.
  const copy = () => ({
    standard: own.standard,
    title: own.title,
    version: own.version,
    controls: own.controls.map((c) => Object.fromEntries(['id', ...COMPARED].map((key) => [key, structuredClone(c[key])]))),
  });
  assert.deepEqual(controlDrift(own, copy(), 'scanner 1.2.3'), []);
  const first = own.controls[0];
  let theirs = copy();
  theirs.controls[0].level = 'L3';
  theirs.controls[0].steps.pop();
  assert.deepEqual(controlDrift(own, theirs, 'scanner 1.2.3'), [
    `control ${first.id} level: scanner 1.2.3 has "L3", ${CONTROLS} has ${JSON.stringify(first.level)}`,
    `control ${first.id} steps: scanner 1.2.3 has ${JSON.stringify(first.steps.slice(0, -1))}, ${CONTROLS} has ${JSON.stringify(first.steps)}`,
  ]);
  theirs = copy();
  theirs.controls.shift();
  theirs.controls.push({ ...theirs.controls[0], id: '99.1', name: 'New Control' });
  theirs.version = '9.9.9';
  assert.deepEqual(controlDrift(own, theirs, 'scanner 1.2.3'), [
    `version: scanner 1.2.3 has "9.9.9", ${CONTROLS} has ${JSON.stringify(own.version)}`,
    `control 99.1 New Control: scanner 1.2.3 has it, ${CONTROLS} does not`,
    `control ${first.id} ${first.name}: ${CONTROLS} has it, scanner 1.2.3 does not`,
  ]);
  theirs = copy();
  theirs.controls.reverse();
  assert.deepEqual(controlDrift(own, theirs, 'scanner 1.2.3'), [`order: scanner 1.2.3 lists the controls in another order than ${CONTROLS}`]);
});

test('the report prints a difference as drift of the pinned release, exits 0 and changes no file', () => {
  // The repository's files: whatever the release holds, the report exits 0
  // and leaves the list as it is.
  const before = read(CONTROLS);
  const clean = report(['--tarball', tarball()]);
  assert.equal(clean.status, 0, clean.stderr);
  assert.equal(clean.stderr, '');
  assert.match(clean.stdout, new RegExp(`(?:^No drift: the OASB-1 controls of ${release} are the \\d+ controls of ${CONTROLS}\\n$|\\n\\d+ differences?, reported as drift of ${release}\\. )`.replace(/\.(?=\d)/g, '\\.')));
  assert.equal(read(CONTROLS), before);
  // A copy of the list with one requirement and one level changed, and a
  // control added: three lines of drift, each from the benchmark's side.
  const changed = JSON.parse(before);
  const first = changed.controls[0];
  const requirement = first.requirement;
  first.requirement = `${requirement} And more.`;
  changed.controls[1].level = changed.controls[1].level === 'L1' ? 'L2' : 'L1';
  changed.controls.push({ ...first, id: '99.1', name: 'Own Control' });
  const text = `${JSON.stringify(changed, null, 2)}\n`;
  const dir = scratch(() => text);
  const { tool, controls, drift } = checkDrift(dir, tarball);
  assert.equal(tool, release);
  assert.equal(controls, changed.controls.length);
  const base = checkDrift(scratch(), tarball).drift;
  const added = drift.filter((line) => !base.includes(line));
  assert.deepEqual(added, [
    `control 99.1 Own Control: ${CONTROLS} has it, ${release} does not`,
    `control ${first.id} requirement: ${release} has ${JSON.stringify(requirement)}, ${CONTROLS} has ${JSON.stringify(first.requirement)}`,
    `control ${changed.controls[1].id} level: ${release} has ${JSON.stringify(JSON.parse(before).controls[1].level)}, ${CONTROLS} has ${JSON.stringify(changed.controls[1].level)}`,
  ]);
  const r = report(['--tarball', tarball(), dir]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stderr, '');
  const lines = r.stdout.trimEnd().split('\n');
  assert.deepEqual(lines.slice(0, -1), drift.map((line) => `DRIFT ${line}`));
  assert.equal(
    lines.at(-1),
    `${drift.length} differences, reported as drift of ${release}. ${CONTROLS} is the benchmark's list: it is not changed, and no score reads this report.`,
  );
  assert.equal(readFileSync(join(dir, CONTROLS), 'utf8'), text);
  // A changed question is no drift: a scanner's copy holds no question.
  const asked = JSON.parse(before);
  asked.controls[0].question = 'Another question?';
  assert.deepEqual(checkDrift(scratch(() => JSON.stringify(asked)), tarball).drift, base);
});

test('the report exits 1 when the comparison cannot be made, and on an argument it does not take', () => {
  const last = pin.integrity.at(-3);
  const other = `${pin.integrity.slice(0, -3)}${last === 'A' ? 'B' : 'A'}==`;
  const dir = scratch();
  writeFileSync(join(dir, VENDOR), read(VENDOR).replace(pin.integrity, other));
  let r = report(['--tarball', tarball(), dir]);
  assert.equal(r.status, 1, r.stdout);
  assert.equal(r.stderr, `FAIL the tarball's integrity is ${pin.integrity}, not ${other}, the integrity VENDOR.json pins\n`);
  r = report(['--tarball', tarball(), scratch(() => '{}\n')]);
  assert.equal(r.status, 1, r.stdout);
  assert.equal(r.stderr, `FAIL ${CONTROLS} has no list of controls\n`);
  for (const args of [['--bogus'], ['--write'], ['--tarball'], ['a', 'b']]) {
    r = report(args);
    assert.equal(r.status, 1, args.join(' '));
    assert.equal(r.stderr, `${USAGE}\n`, args.join(' '));
  }
  r = report(['--help']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, `${USAGE}\n`);
});

test('the report is the check named check:drift, and no test, build or grading script runs it', () => {
  const { scripts } = JSON.parse(read('package.json'));
  assert.equal(scripts['check:drift'], 'node scripts/control-drift.mjs');
  for (const [name, command] of Object.entries(scripts)) {
    if (name !== 'check:drift') assert.doesNotMatch(command, /control-drift\.mjs|check:drift/, `the npm script ${name} runs the drift report`);
  }
  // Under src/, where the scoring engine is, no file names the report.
  for (const file of codeFiles('src')) {
    assert.doesNotMatch(read(file), /control-drift|check:drift/, `${relative(repo, join(repo, file))} names the drift report`);
  }
  // No script but the vendored id check writes with a release of a scanner,
  // and that check names the list only to say it leaves it alone.
  const vendor = read('scripts/check-vendor.mjs');
  assert.doesNotMatch(vendor.replace(/^\/\/.*$/gm, ''), /oasb-1-checklist/, 'scripts/check-vendor.mjs reads or writes the list of controls');
  assert.doesNotMatch(read('scripts/control-drift.mjs'), /writeFileSync|appendFileSync|renameSync|copyFileSync/, 'scripts/control-drift.mjs writes a file');
});
