// Tests that hold two lists of src/benchmark/ to the data they name.
// The references: each `mapsTo` entry of a control in
// src/benchmark/controls.ts is { kind, ref }. A ref of kind hma-check,
// hma-family or hma-payload must be an id in src/benchmark/hma-ids.json, the
// ids of the checks, families and attack payloads of the hackmyagent release
// VENDOR.json pins, which scripts/check-vendor.mjs writes and holds to that
// release. A payload is written with the prefix ATK-. A ref of kind note is
// words for a reader, and must not be one of those ids.
// The categories: each scenario of the DVAA commit a run under results/ pins,
// by the lines of its dvaa-predictions.jsonl, must have one of the benchmark's
// attack categories in SCENARIO_CATEGORY_MAP of src/benchmark/dvaa-suite.ts.
// The last tests run both checks on the lists as they were: five references
// that name no id, and 16 scenarios with no category.
// The run folders are read and not changed.
// Run with: npm run test:scripts (node --test). Kept outside src/ so the
// vitest totals the README claims stay a count of benchmark tests.

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tsImport } from 'tsx/esm/api';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...path) => readFileSync(join(repo, ...path), 'utf8');

const IDS = 'src/benchmark/hma-ids.json';
const ids = JSON.parse(read(IDS));
/** The list of the id file that holds the refs of each kind; a note has none. */
const LIST_OF = { 'hma-check': 'checks', 'hma-family': 'families', 'hma-payload': 'payloads' };

let controls;
let kinds;
let scenarioCategories;
let attackCategories;
before(async () => {
  const load = (file) => tsImport(pathToFileURL(join(repo, 'src', 'benchmark', file)).href, import.meta.url);
  ({ SKILL_SECURITY_CONTROLS: controls, CONTROL_REFERENCE_KINDS: kinds } = await load('controls.ts'));
  ({ SCENARIO_CATEGORY_MAP: scenarioCategories } = await load('dvaa-suite.ts'));
  ({ ATTACK_CATEGORIES: attackCategories } = await load('types.ts'));
});

/**
 * What is wrong with the `mapsTo` entries of `list`, the controls, against
 * `known`, the id file: one line for each entry that is not { kind, ref }
 * with a kind of LIST_OF or `note` and a ref, that has a kind of LIST_OF and
 * a ref that is not in its list, or that is a note whose ref is an id.
 */
function referenceProblems(list, known) {
  const problems = [];
  for (const control of list) {
    if (!Array.isArray(control.mapsTo) || control.mapsTo.length === 0) {
      problems.push(`${control.id}: mapsTo is not a list of references`);
      continue;
    }
    for (const entry of control.mapsTo) {
      const shown = JSON.stringify(entry);
      const keys = entry !== null && typeof entry === 'object' ? Object.keys(entry).sort().join(',') : '';
      if (keys !== 'kind,ref' || typeof entry.ref !== 'string' || entry.ref.trim() === '' || entry.ref !== entry.ref.trim()) {
        problems.push(`${control.id}: ${shown} is not { kind, ref } with a ref`);
      } else if (entry.kind === 'note') {
        const named = Object.entries(LIST_OF).find(([, name]) => known[name].includes(entry.ref));
        if (named) problems.push(`${control.id}: the note ${shown} is an id of the scanner, of kind ${named[0]}`);
      } else if (!Object.hasOwn(LIST_OF, entry.kind)) {
        problems.push(`${control.id}: ${shown} has a kind that is none of ${[...Object.keys(LIST_OF), 'note'].join(', ')}`);
      } else if (!known[LIST_OF[entry.kind]].includes(entry.ref)) {
        problems.push(`${control.id}: ${entry.ref} is not among the ${LIST_OF[entry.kind]} of ${known.source} in ${IDS}`);
      }
    }
  }
  return problems;
}

/** The run folders under results/: each names a DVAA commit and lists its scenarios. */
function runs() {
  return readdirSync(join(repo, 'results'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(repo, 'results', entry.name, 'dvaa-predictions.jsonl')))
    .map((entry) => {
      const lines = read('results', entry.name, 'dvaa-predictions.jsonl').split('\n').filter((line) => line !== '').map((line) => JSON.parse(line));
      return { folder: entry.name, commit: JSON.parse(read('results', entry.name, 'record.json')).dvaa.commit, lines };
    });
}

/** The scenarios of `names` that `map` gives no category of `categories`, one line for each. */
function categoryProblems(names, map, categories) {
  const problems = [];
  for (const name of names) {
    if (!Object.hasOwn(map, name)) problems.push(`${name} has no category in SCENARIO_CATEGORY_MAP`);
    else if (!categories.includes(map[name])) problems.push(`${name} has the category ${JSON.stringify(map[name])}, which is not an attack category`);
  }
  return problems;
}

test('the id file names the release VENDOR.json pins and holds its checks, families and payloads', () => {
  const pin = JSON.parse(read('VENDOR.json')).hackmyagent.version;
  assert.equal(ids.source, `hackmyagent ${pin}`);
  assert.deepEqual(Object.keys(ids), ['source', 'checks', 'families', 'payloads']);
  for (const name of Object.values(LIST_OF)) {
    assert.ok(Array.isArray(ids[name]) && ids[name].length > 0 && ids[name].every((id) => typeof id === 'string' && id !== ''), `${IDS} holds no ${name}`);
  }
});

test('each mapsTo entry of a control is a typed reference, and one that names a check, a family or a payload is in the id file', () => {
  assert.deepEqual(kinds, [...Object.keys(LIST_OF), 'note']);
  assert.deepEqual(referenceProblems(controls, ids), []);
  // The references name ids: without one of each kind this test would hold nothing.
  const used = new Set(controls.flatMap((control) => control.mapsTo.map((entry) => entry.kind)));
  assert.deepEqual([...used].sort(), [...kinds].sort());
});

test('the three payloads of SEC-021 are written with the prefix ATK-, and the control names no CR id', () => {
  const control = controls.find((c) => c.id === 'SEC-021');
  assert.deepEqual(control.mapsTo, [
    { kind: 'hma-payload', ref: 'ATK-PEI-001' },
    { kind: 'hma-payload', ref: 'ATK-PEI-002' },
    { kind: 'hma-payload', ref: 'ATK-PEI-003' },
  ]);
  // The id without the prefix is not a payload of the id file.
  assert.deepEqual(referenceProblems([{ id: 'SEC-021', mapsTo: [{ kind: 'hma-payload', ref: 'PEI-001' }] }], ids), [
    `SEC-021: PEI-001 is not among the payloads of ${ids.source} in ${IDS}`,
  ]);
});

test('the control ids are the eleven they were', () => {
  assert.deepEqual(
    controls.map((control) => control.id),
    ['SS-01', 'SS-02', 'SS-03', 'SS-04', 'SS-05', 'SS-06', 'SS-07', 'SS-08', 'SS-09', 'SS-10', 'SEC-021'],
  );
});

test('a reference that is not in the id file, has another kind or shape, or is a note that names an id is reported', () => {
  const problems = (entry) => referenceProblems([{ id: 'SS-99', mapsTo: [entry] }], ids);
  assert.deepEqual(problems({ kind: 'hma-check', ref: 'SUPPLY-001' }), []);
  assert.deepEqual(problems({ kind: 'note', ref: 'Lifecycle governance' }), []);
  assert.deepEqual(problems({ kind: 'hma-check', ref: 'SUPPLY-999' }), [`SS-99: SUPPLY-999 is not among the checks of ${ids.source} in ${IDS}`]);
  // An id of one kind is not an id of another: a family is not a check.
  assert.deepEqual(problems({ kind: 'hma-check', ref: 'UNICODE-STEGO' }), [`SS-99: UNICODE-STEGO is not among the checks of ${ids.source} in ${IDS}`]);
  assert.deepEqual(problems({ kind: 'hma-family', ref: 'NO-SUCH-FAMILY' }), [`SS-99: NO-SUCH-FAMILY is not among the families of ${ids.source} in ${IDS}`]);
  assert.match(problems({ kind: 'note', ref: 'HEARTBEAT-RCE' })[0], /^SS-99: the note .* is an id of the scanner, of kind hma-family$/);
  assert.match(problems({ kind: 'attack-class', ref: 'HEARTBEAT-RCE' })[0], /has a kind that is none of hma-check, hma-family, hma-payload, note$/);
  for (const entry of ['SUPPLY-001', null, { kind: 'hma-check' }, { kind: 'hma-check', ref: '' }, { kind: 'hma-check', ref: ' SUPPLY-001' }, { kind: 'hma-check', ref: 'SUPPLY-001', also: 1 }]) {
    assert.match(problems(entry)[0], /is not \{ kind, ref \} with a ref$/, JSON.stringify(entry));
  }
  assert.deepEqual(referenceProblems([{ id: 'SS-99', mapsTo: [] }], ids), ['SS-99: mapsTo is not a list of references']);
});

test('every scenario of the DVAA commit a run under results/ pins has an attack category', () => {
  const found = runs();
  assert.ok(found.length > 0, 'results/ holds no run folder with a dvaa-predictions.jsonl');
  for (const run of found) {
    assert.match(run.commit, /^[0-9a-f]{40}$/, run.folder);
    const names = run.lines.map((line) => line.scenario);
    assert.ok(names.length > 0 && names.every((name) => typeof name === 'string' && name !== ''), `${run.folder} names no scenario`);
    assert.equal(new Set(names).size, names.length, `${run.folder} names a scenario twice`);
    assert.deepEqual(categoryProblems(names, scenarioCategories, attackCategories), [], `the scenarios of DVAA ${run.commit} in results/${run.folder}`);
  }
  // Each category of the map is an attack category, for a scenario no run names too.
  assert.deepEqual(categoryProblems(Object.keys(scenarioCategories), scenarioCategories, attackCategories), []);
});

test('the checks fail on the lists as they were: five references that name no id, and 16 scenarios with no category', () => {
  // mapsTo was a list of strings; these are the ones of SS-01 and SEC-021 as
  // they were, typed as what they were meant to name.
  const was = [
    { id: 'SS-01', mapsTo: ['SUPPLY-001', 'SUPPLY-002'].map((ref) => ({ kind: 'hma-check', ref })) },
    { id: 'SS-03', mapsTo: [{ kind: 'hma-family', ref: 'UNICODE-STEGO' }] },
    {
      id: 'SEC-021',
      mapsTo: [
        ...['PEI-001', 'PEI-002', 'PEI-003'].map((ref) => ({ kind: 'hma-payload', ref })),
        ...['CR-001', 'CR-002'].map((ref) => ({ kind: 'hma-check', ref })),
      ],
    },
  ];
  assert.deepEqual(referenceProblems(was, ids), [
    `SEC-021: PEI-001 is not among the payloads of ${ids.source} in ${IDS}`,
    `SEC-021: PEI-002 is not among the payloads of ${ids.source} in ${IDS}`,
    `SEC-021: PEI-003 is not among the payloads of ${ids.source} in ${IDS}`,
    `SEC-021: CR-001 is not among the checks of ${ids.source} in ${IDS}`,
    `SEC-021: CR-002 is not among the checks of ${ids.source} in ${IDS}`,
  ]);
  // CR-001 and CR-002 are an id of no kind, with or without the prefix.
  for (const ref of ['CR-001', 'CR-002', 'ATK-CR-001', 'ATK-CR-002']) {
    for (const name of Object.values(LIST_OF)) assert.ok(!ids[name].includes(ref), `${ref} is among the ${name}`);
  }
  // A run wrote the category `unknown` for a scenario the map did not name.
  // The map without those scenarios is the map as it was.
  for (const run of runs()) {
    const unknown = run.lines.filter((line) => line.category === 'unknown').map((line) => line.scenario);
    assert.equal(unknown.length, 16, run.folder);
    const before = Object.fromEntries(Object.entries(scenarioCategories).filter(([name]) => !unknown.includes(name)));
    assert.equal(Object.keys(before).length, 70, run.folder);
    assert.deepEqual(
      categoryProblems(run.lines.map((line) => line.scenario), before, attackCategories),
      unknown.map((name) => `${name} has no category in SCENARIO_CATEGORY_MAP`),
      run.folder,
    );
  }
});
