// Tests that hold the JSON Schemas in schemas/ and the scoring fixtures in
// reference/fixtures/ to the scoring engine and to the data.
// The schemas: each is draft 2020-12 with an $id and a version in its file
// name, gives every property a description, says for every object whether
// other members are allowed, and has no closed list that differs from the
// list src/benchmark/types.ts exports. Every sample of corpus/v1.json and
// corpus/v2.json validates, and every line of corpus-predictions.jsonl in
// each run folder under results/.
// The fixtures: every file in reference/fixtures/ has only the members this
// test knows, its inputs and its expected result validate, and scoreSubmission
// or scoreUnlabelledBenign returns exactly the expected result.
// The gates of a tier: each of the four gates of platinum, gold and silver is
// the only reason for the tier of at least one fixture, which fails when that
// gate alone is loosened; a description that says a tier fails on one gate
// alone, and a file name that names one gate, are held to the expected entry.
// The planted faults: a schema list with one value more, a sample with a
// label outside the list, an expected F1 off by 0.0001 and an expected tier
// one step off are each reported; and the rounding fixture fails on a copy of
// the engine that rounds a half to even.
// Run with: npm run test:scripts (node --test). Kept outside src/ so the
// vitest totals the README claims stay a count of benchmark tests.

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { tsImport } from 'tsx/esm/api';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...path) => readFileSync(join(repo, ...path), 'utf8');
const json = (...path) => JSON.parse(read(...path));
const clone = (value) => JSON.parse(JSON.stringify(value));

const SCHEMA_DIR = 'schemas';
const FIXTURE_DIR = join('reference', 'fixtures');
const DRAFT = 'https://json-schema.org/draft/2020-12/schema';
const RUN_FOLDERS = ['2026-10-10-2a89ce5d', '2026-10-10-d8306ef8'];

const schemaFiles = readdirSync(join(repo, SCHEMA_DIR)).sort();
const schemas = Object.fromEntries(schemaFiles.map((file) => [file, json(SCHEMA_DIR, file)]));
const fixtureFiles = readdirSync(join(repo, FIXTURE_DIR)).sort();

const ajv = new Ajv2020({ allErrors: false, strict: true, allowUnionTypes: true });
for (const schema of Object.values(schemas)) ajv.addSchema(schema);
const validator = (file, pointer = '') => {
  const found = ajv.getSchema(schemas[file].$id + pointer);
  assert.ok(found, `no schema ${file}${pointer}`);
  return found;
};
const validate = {
  dataset: validator('benchmark-dataset-v1.schema.json'),
  sample: validator('benchmark-dataset-v1.schema.json', '#/$defs/sample'),
  submission: validator('scanner-submission-v1.schema.json'),
  result: validator('scanner-submission-v1.schema.json', '#/$defs/result'),
  entry: validator('scored-entry-v1.schema.json'),
  prediction: validator('recorded-prediction-v1.schema.json'),
  unlabelledScore: validator('unlabelled-benign-score-v1.schema.json'),
};

/** What a validator says against a value, as a list of lines; empty when it validates. */
function schemaProblems(check, value, what) {
  if (check(value)) return [];
  return (check.errors ?? []).map((e) => `${what}${e.instancePath} ${e.message}`);
}

async function load(path, name, parent = import.meta.url) {
  const mod = await tsImport(path, parent);
  // tsx loads the module as CommonJS in this package, so its exports can
  // arrive one level down.
  return mod[name] ? mod : mod.default;
}

let types;
let engine;
let thresholds;

before(async () => {
  types = await load('../src/benchmark/types.ts', 'ATTACK_CATEGORIES');
  const scoring = await load('../src/benchmark/scoring.ts', 'scoreSubmission');
  const unlabelled = await load('../src/benchmark/unlabelled-benign.ts', 'scoreUnlabelledBenign');
  engine = { scoreSubmission: scoring.scoreSubmission, scoreUnlabelledBenign: unlabelled.scoreUnlabelledBenign };
  // The object the tier rule reads: scoring.ts gives out the one tier.ts holds.
  thresholds = scoring.TIER_THRESHOLDS;
});

// ---------------------------------------------------------------------------
// The schemas
// ---------------------------------------------------------------------------

/** Each schema object under `schema` that describes a value, with the path to it. */
function* subschemas(schema, path = '#') {
  yield [schema, path];
  for (const [key, child] of Object.entries(schema.properties ?? {})) yield* subschemas(child, `${path}/properties/${key}`);
  for (const [key, child] of Object.entries(schema.$defs ?? {})) yield* subschemas(child, `${path}/$defs/${key}`);
  // An item given by reference is described where it is defined.
  if (schema.items && !schema.items.$ref) yield* subschemas(schema.items, `${path}/items`);
}

/** The property a path ends in, or the property whose items it describes. */
const propertyOf = (path) => path.replace(/\/items$/, '').split('/').pop();

/** The list of the code that a closed list under this property must equal. */
function codeLists(t) {
  return {
    label: t.GROUND_TRUTH_LABELS,
    category: t.ATTACK_CATEGORIES,
    predictedCategory: t.ATTACK_CATEGORIES,
    source: t.SAMPLE_SOURCES,
    artifactType: t.ARTIFACT_TYPES,
    verdict: t.SCANNER_VERDICTS,
    tier: t.BENCHMARK_TIERS,
  };
}

/** Where a closed list of the schemas differs from the list the engine uses. */
function closedListProblems(allSchemas, t) {
  const lists = codeLists(t);
  const problems = [];
  const seen = new Set();
  for (const [file, schema] of Object.entries(allSchemas)) {
    for (const [sub, path] of subschemas(schema)) {
      if (sub.enum) {
        const name = propertyOf(path);
        const want = lists[name];
        seen.add(name);
        // null stands for "none named" beside a list, and is no value of it.
        const got = sub.enum.filter((v) => v !== null);
        if (!want) problems.push(`${file}${path}: a closed list the code has no list for`);
        else if (JSON.stringify(got) !== JSON.stringify([...want])) problems.push(`${file}${path}: ${JSON.stringify(got)} is not ${JSON.stringify(want)}`);
      }
      if (propertyOf(path) === 'categoryCounts') {
        const want = JSON.stringify([...t.ATTACK_CATEGORIES]);
        if (JSON.stringify(Object.keys(sub.properties)) !== want || JSON.stringify(sub.required) !== want || sub.additionalProperties !== false) {
          problems.push(`${file}${path}: its members are not the attack categories`);
        }
      }
    }
  }
  for (const name of Object.keys(lists)) if (!seen.has(name)) problems.push(`no schema has a closed list for ${name}`);
  return problems;
}

test('there is a schema for the dataset, the submission, the scored entry, a recorded prediction and a score on the unlabelled benign set', () => {
  assert.deepEqual(schemaFiles, [
    'benchmark-dataset-v1.schema.json',
    'recorded-prediction-v1.schema.json',
    'scanner-submission-v1.schema.json',
    'scored-entry-v1.schema.json',
    'unlabelled-benign-score-v1.schema.json',
  ]);
});

test('each schema is draft 2020-12, has an $id that ends in its file name, and a version in that name', () => {
  for (const [file, schema] of Object.entries(schemas)) {
    assert.equal(schema.$schema, DRAFT, file);
    assert.match(file, /-v\d+\.schema\.json$/, `${file} has no version in its name`);
    assert.equal(schema.$id, `https://oasb.ai/schemas/${file}`, file);
  }
});

test('every property of every schema has a description that is a sentence', () => {
  for (const [file, schema] of Object.entries(schemas)) {
    for (const [sub, path] of subschemas(schema)) {
      assert.equal(typeof sub.description, 'string', `${file}${path} has no description`);
      assert.match(sub.description, /^[A-Z].*\.$/s, `${file}${path}: its description is not a sentence`);
    }
  }
});

test('every object in a schema says whether members it does not name are allowed, and the schema says so in words', () => {
  for (const [file, schema] of Object.entries(schemas)) {
    assert.match(schema.description, /Members this schema does not name are (not )?allowed/, file);
    for (const [sub, path] of subschemas(schema)) {
      if (sub.type === 'object') assert.equal(typeof sub.additionalProperties, 'boolean', `${file}${path} does not say`);
    }
  }
  const dataset = schemas['benchmark-dataset-v1.schema.json'];
  assert.equal(dataset.additionalProperties, true, 'the dataset must allow other members');
  assert.equal(dataset.$defs.sample.additionalProperties, true, 'a sample must allow other members');
  assert.equal(dataset.$defs.sample.properties.metadata.additionalProperties, true, 'metadata must be open');
});

test('each closed list in a schema equals the list the engine uses', () => {
  assert.deepEqual(closedListProblems(schemas, types), []);
  assert.equal(types.ATTACK_CATEGORIES.length, 9);
});

test('a dataset or sample with a member the schema does not name validates, and a submission with one does not', () => {
  const corpus = json('corpus', 'v1.json');
  assert.deepEqual(schemaProblems(validate.dataset, { ...corpus, license: 'x', samples: [{ ...corpus.samples[0], reviewer: 'x' }] }, 'dataset'), []);
  const submission = { scannerId: 'a', scannerName: 'a', scannerVersion: '1', submittedAt: '', datasetVersion: 'v1.0', results: [{ sampleId: 'x', verdict: 'benign' }] };
  assert.deepEqual(schemaProblems(validate.submission, submission, 'submission'), []);
  assert.notDeepEqual(schemaProblems(validate.submission, { ...submission, note: 'x' }, 'submission'), []);
  assert.notDeepEqual(schemaProblems(validate.submission, { ...submission, results: [{ sampleId: 'x', verdict: 'benign', catgory: 'persistence' }] }, 'submission'), []);
});

// ---------------------------------------------------------------------------
// The data
// ---------------------------------------------------------------------------

for (const file of ['v1.json', 'v2.json']) {
  test(`corpus/${file} and each of its samples validate against the dataset schema`, () => {
    const corpus = json('corpus', file);
    assert.deepEqual(schemaProblems(validate.dataset, corpus, file), []);
    const bad = corpus.samples.flatMap((s) => schemaProblems(validate.sample, s, `sample ${s.id}`));
    assert.deepEqual(bad.slice(0, 5), []);
    assert.equal(corpus.samples.length, corpus.totalSamples);
  });
}

test('corpus/v2.json uses only the fields the sample schema names', () => {
  const named = new Set(Object.keys(schemas['benchmark-dataset-v1.schema.json'].$defs.sample.properties));
  const samples = json('corpus', 'v2.json').samples;
  assert.equal(samples.length, 4470);
  const used = new Set(samples.flatMap((s) => Object.keys(s)));
  assert.deepEqual([...used].filter((k) => !named.has(k)), []);
  assert.equal(samples.filter((s) => s.metadata).length, 3974);
  assert.equal(samples.filter((s) => s.confidence !== undefined).length, 94);
  assert.ok(samples.filter((s) => s.confidence !== undefined).every((s) => s.label === 'edge_case'));
  assert.equal(samples.filter((s) => s.category).length, 270);
  assert.ok(samples.filter((s) => s.category).every((s) => s.label === 'malicious'));
});

const predictionLines = (path) => read(path).trimEnd().split('\n').map((line) => JSON.parse(line));

for (const folder of RUN_FOLDERS) {
  test(`every line of results/${folder}/corpus-predictions.jsonl validates against the prediction schema`, () => {
    const lines = predictionLines(join('results', folder, 'corpus-predictions.jsonl'));
    assert.ok(lines.length > 0);
    const bad = lines.flatMap((p, i) => schemaProblems(validate.prediction, p, `line ${i + 1}`));
    assert.deepEqual(bad.slice(0, 5), []);
  });
}

test('the run folders under results/ are the ones this test reads', () => {
  const folders = readdirSync(join(repo, 'results'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  assert.deepEqual(folders, RUN_FOLDERS);
});

test('a prediction line becomes a result the way docs/pinned-benchmark.md shows, and each such result validates', () => {
  const mapping = '.map((p) => ({ sampleId: p.sampleId, verdict: p.verdict, category: p.predictedCategory ?? undefined }))';
  assert.ok(read('docs', 'pinned-benchmark.md').includes(mapping), 'docs/pinned-benchmark.md no longer shows this mapping');
  const lines = predictionLines(join('results', RUN_FOLDERS[0], 'corpus-predictions.jsonl'));
  const results = clone(lines.map((p) => ({ sampleId: p.sampleId, verdict: p.verdict, category: p.predictedCategory ?? undefined })));
  assert.ok(results.some((r) => r.category) && results.some((r) => !('category' in r)));
  assert.deepEqual(results.flatMap((r, i) => schemaProblems(validate.result, r, `line ${i + 1}`)).slice(0, 5), []);
  // The line itself is not a result: the result schema refuses its members.
  assert.notDeepEqual(schemaProblems(validate.result, lines[0], 'line'), []);
  assert.notDeepEqual(schemaProblems(validate.result, { sampleId: 'x', verdict: 'benign', category: null }, 'result'), []);
});

// ---------------------------------------------------------------------------
// The fixtures
// ---------------------------------------------------------------------------

const MEMBERS = {
  submission: { required: ['description', 'scores', 'samples', 'submission', 'expected'], optional: ['baseline', 'isBaseline'] },
  'unlabelled-benign': { required: ['description', 'scores', 'samples', 'predictions', 'baselineId', 'expected'], optional: [] },
};

/** A file a fixture names by path and SHA-256, read from the repository. */
function referenced(reference, what) {
  assert.deepEqual(Object.keys(reference).sort(), ['path', 'sha256'], `${what}: a file is named by path and sha256 only`);
  const bytes = readFileSync(join(repo, reference.path));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), reference.sha256, `${what}: ${reference.path} is not the file the fixture names`);
  return bytes.toString('utf8');
}

/**
 * Everything wrong with one fixture: a member this test does not know, an
 * input or expected result that does not validate, or a result of the engine
 * that is not the expected one.
 */
function fixtureProblems(name, fixture, scoringEngine) {
  const problems = [];
  const members = MEMBERS[fixture.scores];
  if (!members) return [`${name}: scores is ${JSON.stringify(fixture.scores)}, not one of ${Object.keys(MEMBERS).join(', ')}`];
  for (const key of Object.keys(fixture)) {
    if (!members.required.includes(key) && !members.optional.includes(key)) problems.push(`${name}: a member this test does not know, ${key}`);
  }
  for (const key of members.required) if (!(key in fixture)) problems.push(`${name}: no ${key}`);
  if (problems.length > 0) return problems;
  if (typeof fixture.description !== 'string' || fixture.description.length < 80) problems.push(`${name}: the description does not say what the fixture pins`);

  let samples = fixture.samples;
  if (!Array.isArray(samples)) {
    const dataset = JSON.parse(referenced(samples, name));
    problems.push(...schemaProblems(validate.dataset, dataset, `${name}: dataset`));
    samples = dataset.samples;
  }
  problems.push(...samples.flatMap((s) => schemaProblems(validate.sample, s, `${name}: sample ${s.id}`)).slice(0, 5));

  let actual;
  if (fixture.scores === 'submission') {
    problems.push(...schemaProblems(validate.submission, fixture.submission, `${name}: submission`));
    if (fixture.baseline !== undefined) problems.push(...schemaProblems(validate.submission, fixture.baseline, `${name}: baseline`));
    if (fixture.isBaseline !== undefined && typeof fixture.isBaseline !== 'boolean') problems.push(`${name}: isBaseline is not true or false`);
    problems.push(...schemaProblems(validate.entry, fixture.expected, `${name}: expected`));
    if (problems.length > 0) return problems;
    actual = scoringEngine.scoreSubmission(clone(fixture.submission), clone(samples), fixture.baseline && clone(fixture.baseline), fixture.isBaseline ?? false);
    problems.push(...schemaProblems(validate.entry, clone(actual), `${name}: the entry the engine returns`));
  } else {
    let predictions = fixture.predictions;
    if (!Array.isArray(predictions)) predictions = referenced(predictions, name).trimEnd().split('\n').map((line) => JSON.parse(line));
    problems.push(...predictions.flatMap((p, i) => schemaProblems(validate.prediction, p, `${name}: prediction ${i + 1}`)).slice(0, 5));
    if (typeof fixture.baselineId !== 'string') problems.push(`${name}: baselineId is not a string`);
    if (!Array.isArray(fixture.expected)) problems.push(`${name}: expected is not a list of rows`);
    else problems.push(...fixture.expected.flatMap((row, i) => schemaProblems(validate.unlabelledScore, row, `${name}: expected row ${i + 1}`)));
    if (problems.length > 0) return problems;
    actual = scoringEngine.scoreUnlabelledBenign(samples, predictions, fixture.baselineId);
  }

  // Numbers are compared as numbers: both sides are what JSON holds.
  try {
    assert.deepStrictEqual(clone(actual), fixture.expected);
  } catch (error) {
    problems.push(`${name}: the engine does not return the expected result\n${error.message}`);
  }
  return problems;
}

const fixtures = Object.fromEntries(fixtureFiles.map((file) => [file, json(FIXTURE_DIR, file)]));
const fixtureNamed = (part) => {
  const file = fixtureFiles.find((f) => f.includes(part));
  assert.ok(file, `no fixture named *${part}*`);
  return [file, fixtures[file]];
};

test('reference/fixtures/ holds only fixtures, one JSON file each', () => {
  assert.ok(fixtureFiles.length >= 30, `only ${fixtureFiles.length} fixtures`);
  for (const file of fixtureFiles) assert.match(file, /^\d\d-[a-z0-9-]+\.json$/, file);
});

for (const file of fixtureFiles) {
  test(`fixture ${file}: the inputs and the expected result validate, and the engine returns the expected result`, () => {
    assert.deepEqual(fixtureProblems(file, fixtures[file], engine), []);
  });
}

test('the fixtures cover both scoring functions, a baseline, the baseline itself, every tier and an incomplete submission', () => {
  const all = Object.values(fixtures);
  assert.ok(all.some((f) => f.scores === 'unlabelled-benign' && Array.isArray(f.samples)));
  assert.ok(all.some((f) => f.scores === 'unlabelled-benign' && !Array.isArray(f.samples)));
  assert.ok(all.some((f) => f.baseline && !f.isBaseline));
  assert.ok(all.some((f) => f.isBaseline === true));
  const entries = all.filter((f) => f.scores === 'submission').map((f) => f.expected);
  assert.deepEqual([...new Set(entries.map((e) => e.tier))].sort(), [...types.BENCHMARK_TIERS].sort());
  for (const kind of ['missing', 'duplicate', 'unknown']) assert.ok(entries.some((e) => e.submissionCheck[kind].count > 0), kind);
  assert.ok(entries.some((e) => e.metrics.kappaVsHMA < 0));
  assert.ok(entries.some((e) => e.metrics.kappaVsHMA === 0.85 && e.tier === 'platinum'));
  // No tier reads kappa: platinum under the old gate of 0.85, and for the baseline as for any other.
  assert.ok(entries.some((e) => e.metrics.kappaVsHMA > 0 && e.metrics.kappaVsHMA < 0.85 && e.tier === 'platinum'));
  assert.ok(entries.some((e) => e.isHMABaseline && e.tier === 'platinum' && e.metrics.labelledBenign === 20));
  // A tier with a false-positive gate is not awardable without labelled benign samples, or beside scanner-labelled ones.
  const perfect = (e) => e.metrics.f1 === 1 && e.metrics.fpr === 0 && e.metrics.categoryCoverage === 9 && e.tier === 'listed';
  const refused = (e) => e.tiersNotAwardable.map((t) => t.tier).join(' ') === 'platinum gold silver' && e.tiersNotAwardable.every((t) => t.reason.startsWith('not awardable on this corpus: '));
  assert.ok(entries.some((e) => perfect(e) && refused(e) && e.metrics.labelledBenign === 0 && e.metrics.scannerLabelledBenign === 0));
  assert.ok(entries.some((e) => perfect(e) && refused(e) && e.metrics.labelledBenign === 19 && e.metrics.scannerLabelledBenign === 1));
  assert.ok(entries.some((e) => e.metrics.f1 === 0.8 && e.metrics.fpr === 0.1 && e.metrics.categoryCoverage === 7 && e.tier === 'gold'));
  assert.ok(entries.some((e) => e.metrics.fpr === 0.0313 && e.metrics.categoryMetrics.some((c) => c.recall === 1 / 3)));
});

test('the fixture by reference names the corpus, the predictions of the pinned run and the baseline', () => {
  const [, fixture] = fixtureNamed('unlabelled-benign-pinned-run');
  assert.equal(fixture.samples.path, 'corpus/v2.json');
  assert.equal(fixture.predictions.path, 'results/2026-10-10-2a89ce5d/corpus-predictions.jsonl');
  assert.equal(fixture.baselineId, 'hma-pipeline');
  assert.deepEqual(fixture.expected.map((row) => row.adapterId), ['hma-static-pipeline', 'hma-tme-only', 'hma-pipeline']);
});

// ---------------------------------------------------------------------------
// The gates of a tier
// ---------------------------------------------------------------------------

// The tiers with gates, best first, and the tier below each.
const GATED_TIERS = ['platinum', 'gold', 'silver'];
const TIER_BELOW = { platinum: 'gold', gold: 'silver', silver: 'listed' };
// A gate: the threshold that holds it, the figure of the metrics it reads, and
// how a fixture's file name and its description name it.
const GATES = {
  f1: { threshold: 'minF1', metric: 'f1', inName: 'f1-below', inWords: 'F1' },
  fpr: { threshold: 'maxFPR', metric: 'fpr', inName: 'fpr-above', inWords: 'FPR' },
  coverage: { threshold: 'minCategoryCoverage', metric: 'categoryCoverage', inName: 'coverage-below', inWords: 'coverage' },
  'labelled-benign': { threshold: 'minLabelledBenign', metric: 'labelledBenign', inName: 'labelled-benign-below', inWords: 'the number of labelled benign samples' },
};

/**
 * The gates of one tier these metrics do not pass. Written here from
 * docs/pinned-benchmark.md, not read from tier.ts, so that it says what a
 * fixture claims and not what the engine does.
 */
function gatesFailed(metrics, tier) {
  const t = thresholds[tier];
  const failed = [];
  if (metrics.f1 < t.minF1) failed.push('f1');
  if (metrics.fpr > t.maxFPR) failed.push('fpr');
  if (metrics.categoryCoverage < t.minCategoryCoverage) failed.push('coverage');
  if (metrics.scannerLabelledBenign > 0) failed.push('scanner-labelled-benign');
  else if (metrics.labelledBenign < t.minLabelledBenign) failed.push('labelled-benign');
  return failed;
}

/** The fixtures of a complete submission, as [file, fixture]. */
const scoredOnMetrics = () => fixtureFiles.map((file) => [file, fixtures[file]]).filter(([, f]) => f.scores === 'submission' && f.expected.submissionCheck.complete);

/** The fixtures whose tier is the one below `tier` because `tier` fails on `gate` and on nothing else. */
const isolating = (tier, gate) => scoredOnMetrics().filter(([, f]) => f.expected.tier === TIER_BELOW[tier] && gatesFailed(f.expected.metrics, tier).join(' ') === gate);

/** Runs `body` with one threshold of the tier rule changed, and puts it back. */
function withThreshold(tier, key, value, body) {
  const kept = thresholds[tier][key];
  thresholds[tier][key] = value;
  try {
    return body();
  } finally {
    thresholds[tier][key] = kept;
  }
}

test('a fixture that says a tier fails on one gate alone fails that tier on that gate and on no other', () => {
  const claim = /\b(Platinum|Gold|Silver) fails on (F1|FPR|coverage|the number of labelled benign samples) alone\b/g;
  let claims = 0;
  for (const [file, fixture] of scoredOnMetrics()) {
    for (const [, tierWord, gateWords] of fixture.description.matchAll(claim)) {
      claims++;
      const tier = tierWord.toLowerCase();
      const gate = Object.keys(GATES).find((g) => GATES[g].inWords === gateWords);
      assert.deepEqual(gatesFailed(fixture.expected.metrics, tier), [gate], `${file} says ${tier} fails on ${gateWords} alone`);
      assert.ok(
        !fixture.expected.tiersNotAwardable.some((t) => t.tier === tier) || gate === 'labelled-benign',
        `${file} says ${tier} fails on ${gateWords} alone, and its expected entry reports ${tier} as not awardable`,
      );
    }
  }
  assert.ok(claims >= 2, `only ${claims} fixtures say a tier fails on one gate alone`);
  // The claim is made in these words only, so that every such claim is read above.
  for (const file of fixtureFiles) {
    const said = fixtures[file].description.match(/\bfails? on [^.;:]*\balone\b/g) ?? [];
    const read = fixtures[file].description.match(claim) ?? [];
    assert.equal(said.length, read.length, `${file}: "fails on ... alone" in words this test does not read`);
  }
});

test('a fixture named for one gate of a tier has the tier below it, for that gate and no other reason', () => {
  const named = /^\d\d-tier-(gold|silver|listed)-(f1-below|fpr-above|coverage-below|labelled-benign-below)-(platinum|gold|silver)\.json$/;
  const found = [];
  for (const file of fixtureFiles) {
    // A name that speaks of a gate is written the one way this test reads.
    if (/-(below|above)-/.test(file)) assert.match(file, named, `${file}: a gate is named as <tier>-<gate>-<the tier above>`);
    const match = file.match(named);
    if (!match) continue;
    const [, awarded, inName, tier] = match;
    const gate = Object.keys(GATES).find((g) => GATES[g].inName === inName);
    const { expected } = fixtures[file];
    assert.equal(TIER_BELOW[tier], awarded, `${file}: ${awarded} is not the tier below ${tier}`);
    assert.equal(expected.tier, awarded, file);
    assert.equal(expected.submissionCheck.complete, true, file);
    assert.deepEqual(gatesFailed(expected.metrics, tier), [gate], `${file}: the gates ${tier} fails`);
    assert.deepEqual(gatesFailed(expected.metrics, awarded), [], `${file}: ${awarded} passes every gate`);
    found.push(`${tier} ${gate}`);
  }
  // One fixture for each gate of each tier; silver's count of labelled benign
  // samples is isolated by the fixtures of a tier that is not awardable.
  const wanted = GATED_TIERS.flatMap((tier) => Object.keys(GATES).map((gate) => `${tier} ${gate}`)).filter((g) => g !== 'silver labelled-benign');
  assert.deepEqual(found.sort(), wanted.sort());
});

test('each gate of platinum, gold and silver is the only reason for the tier of a fixture, and that fixture fails when the gate alone is loosened', () => {
  for (const tier of GATED_TIERS) {
    for (const [gate, { threshold, metric }] of Object.entries(GATES)) {
      const pinned = isolating(tier, gate);
      assert.ok(pinned.length > 0, `no fixture is ${TIER_BELOW[tier]} because ${tier} fails on ${gate} and on nothing else`);
      for (const [file, fixture] of pinned) {
        assert.deepEqual(fixtureProblems(file, fixture, engine), [], file);
        // Loosened as far as the figure of this fixture and no further.
        const problems = withThreshold(tier, threshold, fixture.expected.metrics[metric], () => fixtureProblems(file, fixture, engine).join('\n'));
        assert.match(problems, /does not return the expected result/, `${file} passes with the ${gate} gate of ${tier} at ${fixture.expected.metrics[metric]}`);
        assert.equal(withThreshold(tier, threshold, fixture.expected.metrics[metric], () => engine.scoreSubmission(clone(fixture.submission), clone(fixture.samples)).tier), tier, file);
      }
    }
  }
});

test('gold with its false-positive gate at 0.15 fails the fixture of a false-positive rate above gold', () => {
  const [file, fixture] = fixtureNamed('tier-silver-fpr-above-gold');
  assert.equal(thresholds.gold.maxFPR, 0.1);
  assert.deepEqual(fixtureProblems(file, fixture, engine), []);
  assert.ok(!fixture.expected.tiersNotAwardable.some((t) => t.tier === 'gold'), 'gold is reported as not awardable, so its false-positive gate is not what the fixture pins');
  const loosened = withThreshold('gold', 'maxFPR', 0.15, () => engine.scoreSubmission(clone(fixture.submission), clone(fixture.samples)));
  // The tier moves, and not only the gate a reason quotes.
  assert.equal(fixture.expected.tier, 'silver');
  assert.equal(loosened.tier, 'gold');
  assert.match(withThreshold('gold', 'maxFPR', 0.15, () => fixtureProblems(file, fixture, engine).join('\n')), /does not return the expected result/);
});

test('a fixture whose tier is held down by the labelled benign samples alone says so in its description', () => {
  let held = 0;
  for (const [file, { description, expected }] of scoredOnMetrics()) {
    const above = GATED_TIERS.filter((tier) => GATED_TIERS.indexOf(tier) < [...GATED_TIERS, 'listed'].indexOf(expected.tier));
    const byCount = above.filter((tier) => ['labelled-benign', 'scanner-labelled-benign'].includes(gatesFailed(expected.metrics, tier).join(' ')));
    if (byCount.length === 0) continue;
    held++;
    assert.deepEqual(expected.tiersNotAwardable.map((t) => t.tier).filter((t) => byCount.includes(t)), byCount, file);
    assert.match(description, /not awardable/, `${file}: ${byCount.join(', ')} would be awarded but for the labelled benign samples, and the description does not say "not awardable"`);
  }
  assert.ok(held >= 3, `only ${held} such fixtures`);
});

// ---------------------------------------------------------------------------
// Planted faults
// ---------------------------------------------------------------------------

test('a schema list with one value more than the code has is reported', () => {
  const planted = clone(schemas);
  planted['scored-entry-v1.schema.json'].properties.tier.enum.push('bronze');
  assert.match(closedListProblems(planted, types).join('\n'), /scored-entry-v1\.schema\.json#\/properties\/tier: .*bronze/);
  for (const [file, path] of [
    ['benchmark-dataset-v1.schema.json', ['$defs', 'sample', 'properties', 'label']],
    ['benchmark-dataset-v1.schema.json', ['$defs', 'sample', 'properties', 'source']],
    ['benchmark-dataset-v1.schema.json', ['$defs', 'sample', 'properties', 'artifactType']],
    ['scanner-submission-v1.schema.json', ['$defs', 'result', 'properties', 'verdict']],
    ['recorded-prediction-v1.schema.json', ['properties', 'predictedCategory']],
  ]) {
    const copy = clone(schemas);
    path.reduce((at, key) => at[key], copy[file]).enum.push('one_more');
    assert.equal(closedListProblems(copy, types).length, 1, `${file} ${path.join('/')}`);
  }
  const fewer = clone(schemas);
  fewer['benchmark-dataset-v1.schema.json'].$defs.sample.properties.category.enum.pop();
  assert.equal(closedListProblems(fewer, types).length, 1);
});

test('a corpus sample with a label outside the list does not validate', () => {
  const sample = clone(json('corpus', 'v1.json').samples[0]);
  assert.deepEqual(schemaProblems(validate.sample, sample, 'sample'), []);
  sample.label = 'suspicious';
  assert.match(schemaProblems(validate.sample, sample, 'sample').join('\n'), /sample\/label /);
});

test('a fixture whose expected F1 is off by 0.0001 fails', () => {
  const [file, fixture] = fixtureNamed('tier-gold-at-both-edges');
  for (const delta of [0.0001, -0.0001]) {
    const planted = clone(fixture);
    planted.expected.metrics.f1 = Math.round((planted.expected.metrics.f1 + delta) * 1e4) / 1e4;
    assert.match(fixtureProblems(file, planted, engine).join('\n'), /does not return the expected result/);
  }
});

test('a fixture whose expected tier is one step off fails', () => {
  const [file, fixture] = fixtureNamed('tier-gold-at-both-edges');
  for (const tier of ['platinum', 'silver']) {
    const planted = clone(fixture);
    planted.expected.tier = tier;
    assert.match(fixtureProblems(file, planted, engine).join('\n'), /does not return the expected result/);
  }
});

test('a fixture with a member this test does not know fails', () => {
  const [file, fixture] = fixtureNamed('perfect-scanner');
  assert.match(fixtureProblems(file, { ...fixture, note: 'x' }, engine).join('\n'), /a member this test does not know, note/);
  assert.match(fixtureProblems(file, { ...fixture, predictions: [] }, engine).join('\n'), /a member this test does not know, predictions/);
});

test('the rounding fixture fails on a copy of the engine that rounds a half to even', async () => {
  const [file, fixture] = fixtureNamed('rounding-half-up');
  const dir = mkdtempSync(join(tmpdir(), 'oasb-rounding-'));
  try {
    for (const source of ['types.ts', 'eligibility.ts', 'tier.ts']) writeFileSync(join(dir, source), read('src', 'benchmark', source));
    const scoring = read('src', 'benchmark', 'scoring.ts');
    const halfUp = '  return Math.round(n * factor) / factor;';
    assert.ok(scoring.includes(halfUp), 'scoring.ts no longer rounds with Math.round(n * factor) / factor');
    const halfEven = [
      '  const scaled = n * factor;',
      '  const floor = Math.floor(scaled);',
      '  const rest = scaled - floor;',
      '  const rounded = rest > 0.5 ? floor + 1 : rest < 0.5 ? floor : floor % 2 === 0 ? floor : floor + 1;',
      '  return rounded / factor;',
    ].join('\n');
    // The unchanged copy passes, so the failure below comes from the rounding.
    writeFileSync(join(dir, 'scoring.ts'), scoring);
    const same = await load(pathToFileURL(join(dir, 'scoring.ts')).href, 'scoreSubmission');
    assert.deepEqual(fixtureProblems(file, fixture, same), []);

    writeFileSync(join(dir, 'scoring-half-even.ts'), scoring.replace(halfUp, halfEven));
    const changed = await load(pathToFileURL(join(dir, 'scoring-half-even.ts')).href, 'scoreSubmission');
    const problems = fixtureProblems(file, fixture, changed).join('\n');
    assert.match(problems, /does not return the expected result/);
    assert.equal(changed.scoreSubmission(fixture.submission, fixture.samples).metrics.fpr, 0.0312);
    assert.equal(engine.scoreSubmission(fixture.submission, fixture.samples).metrics.fpr, 0.0313);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// The package and the pages
// ---------------------------------------------------------------------------

test('the schema validator is a development dependency at an exact version, and schemas/ and reference/ are not published', () => {
  const pkg = json('package.json');
  assert.match(pkg.devDependencies.ajv ?? '', /^\d+\.\d+\.\d+$/, 'ajv is not a devDependency at an exact version');
  assert.equal(json('package-lock.json').packages[''].devDependencies.ajv, pkg.devDependencies.ajv);
  assert.equal(json('node_modules', 'ajv', 'package.json').version, pkg.devDependencies.ajv);
  for (const entry of pkg.files) assert.doesNotMatch(entry, /^(schemas|reference)\b/, `package.json files lists ${entry}`);
  assert.match(read('reference', 'README.md').replace(/\s+/g, ' '), /not in the published npm package/);
});

test('reference/README.md, CONTRIBUTING.md and docs/pinned-benchmark.md point at the schemas and the fixtures', () => {
  const readme = read('reference', 'README.md');
  for (const file of schemaFiles) assert.ok(readme.includes(`schemas/${file}`), `reference/README.md does not name ${file}`);
  assert.ok(readme.includes('reference/python/'), 'reference/README.md does not say where an independent implementation goes');
  assert.match(readme.replace(/\s+/g, ' '), /not a second benchmark result/);
  // Both pages are in the npm package and schemas/ and reference/ are not, so
  // the links are to the repository: a relative one would not resolve there.
  const readmeUrl = '(https://github.com/opena2a-org/oasb/blob/main/reference/README.md)';
  assert.ok(read('CONTRIBUTING.md').includes(readmeUrl), 'CONTRIBUTING.md does not link to reference/README.md');
  const page = read('docs', 'pinned-benchmark.md');
  assert.ok(page.includes('(https://github.com/opena2a-org/oasb/tree/main/schemas)') && page.includes(readmeUrl), 'docs/pinned-benchmark.md does not name the schemas and the fixtures');
});
