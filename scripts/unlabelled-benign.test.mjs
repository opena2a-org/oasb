// Tests for the unlabelled benign set (src/benchmark/unlabelled-benign.ts) and
// its scores on the pinned run of record (scripts/score-unlabelled-benign.ts),
// and that BENCHMARK-RESULTS.md and docs/pinned-benchmark.md give those scores.
// Also tests that the scoring engine leaves out the malicious samples without
// an attack category (src/benchmark/eligibility.ts), so that recall is over the
// 270 fixtures, and that the corpus example in docs/pinned-benchmark.md runs.
// Nothing is scanned: the run's own corpus-predictions.jsonl is read.
// Run with: npm run test:scripts (node --test). Kept outside src/ so the
// vitest totals the README claims stay a count of benchmark tests.

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tsImport } from 'tsx/esm/api';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(repo, file), 'utf8');
const flat = (file) => read(file).replace(/\n[ \t]*>?[ \t]*/g, ' ').replace(/\s+/g, ' ');

async function load(path, name) {
  const mod = await tsImport(path, import.meta.url);
  // tsx loads the module as CommonJS in this package, so its exports can
  // arrive one level down.
  return mod[name] ? mod : mod.default;
}

let lib;
let cli;
let scores;
const samples = JSON.parse(read('corpus/v2.json')).samples;

before(async () => {
  lib = await load('../src/benchmark/unlabelled-benign.ts', 'unlabelledBenignSet');
  cli = await load('./score-unlabelled-benign.ts', 'scoreRun');
  scores = Object.fromEntries(cli.scoreRun(repo).map((s) => [s.adapterId, s]));
});

test('the unlabelled benign set is the 270 categorized malicious fixtures and the 177 benign samples no scanner labeled', () => {
  const set = lib.unlabelledBenignSet(samples);
  const benign = set.filter((s) => s.label === 'benign');
  assert.equal(set.filter((s) => s.label === 'malicious').length, 270);
  assert.ok(set.every((s) => s.label !== 'edge_case'));
  assert.ok(set.filter((s) => s.label === 'malicious').every((s) => s.category));
  assert.equal(benign.length, 177);
  assert.ok(benign.every((s) => s.metadata?.scanVerdict === undefined), 'a benign sample in the set carries a scanner verdict');
  const sources = {};
  for (const s of benign) sources[s.source] = (sources[s.source] ?? 0) + 1;
  assert.deepEqual(sources, { registry: 107, enterprise: 70 });
  const labelled = samples.filter((s) => s.label === 'benign' && lib.hasScannerVerdict(s));
  assert.equal(labelled.length, 3704);
  assert.ok(labelled.every((s) => !set.includes(s)));
});

test('a benign sample with a scanner verdict is left out and one without it is kept', () => {
  const base = { source: 'registry', version: 't', artifactType: 'skill', content: '' };
  const set = lib.unlabelledBenignSet([
    { ...base, id: 'a', label: 'benign', metadata: { scanVerdict: 'warning' } },
    { ...base, id: 'b', label: 'benign' },
    { ...base, id: 'c', label: 'malicious' },
    { ...base, id: 'd', label: 'malicious', category: 'persistence' },
    { ...base, id: 'e', label: 'edge_case' },
  ]);
  assert.deepEqual(set.map((s) => s.id), ['b', 'd']);
});

test('every scanner in the pinned run of record is scored on the set, from the run\'s own predictions', () => {
  assert.deepEqual(Object.keys(scores).sort(), ['hma-pipeline', 'hma-static-pipeline', 'hma-tme-only']);
  for (const s of Object.values(scores)) {
    assert.equal(s.maliciousTotal, 270);
    assert.equal(s.benignTotal, 177);
  }
});

// The figures BENCHMARK-RESULTS.md and docs/pinned-benchmark.md publish.
const PUBLISHED = {
  'hma-pipeline': { detected: 192, falsePositives: 19, precision: 0.91, recall: 0.7111, f1: 0.7983, fpr: 0.1073, flagRate: 0.472, tier: 'silver', row: 'HMA Full Pipeline' },
  'hma-static-pipeline': { detected: 138, falsePositives: 1, precision: 0.9928, recall: 0.5111, f1: 0.6748, fpr: 0.0056, flagRate: 0.311, tier: 'silver', row: 'HMA Static' },
  'hma-tme-only': { detected: 251, falsePositives: 82, precision: 0.7538, recall: 0.9296, f1: 0.8325, fpr: 0.4633, flagRate: 0.745, tier: 'listed', row: 'NanoMind TME, model only' },
};

for (const [id, want] of Object.entries(PUBLISHED)) {
  test(`${id} scores what the docs publish on the unlabelled benign set`, () => {
    const s = scores[id];
    for (const key of ['detected', 'falsePositives', 'precision', 'recall', 'f1', 'fpr', 'flagRate', 'tier']) {
      assert.equal(s[key], want[key], `${id} ${key}`);
    }
  });
}

const pct = (n) => `${(n * 100).toFixed(1)}%`;

for (const doc of ['BENCHMARK-RESULTS.md', 'docs/pinned-benchmark.md']) {
  test(`${doc} gives each scanner's precision, F1, FPR, flag rate and tier on the unlabelled benign set`, () => {
    const text = read(doc);
    for (const want of Object.values(PUBLISHED)) {
      const row = text.split('\n').find((line) => line.startsWith(`| ${want.row}`) && line.includes(`(${want.falsePositives}/177)`));
      assert.ok(row, `${doc} has no unlabelled-benign row for ${want.row}`);
      const cells = row.split('|').map((c) => c.trim().replace(/\*/g, ''));
      for (const value of [pct(want.precision), pct(want.f1), `${pct(want.fpr)} (${want.falsePositives}/177)`, pct(want.flagRate), want.tier]) {
        assert.ok(cells.includes(value), `${doc}: the ${want.row} row does not give ${value}: ${row}`);
      }
    }
  });

  test(`${doc} no longer withdraws F1, precision, FPR and flag rate`, () => {
    const text = flat(doc);
    assert.doesNotMatch(text, /\|\s*withdrawn\s*\|/);
    assert.doesNotMatch(text, /F1, precision, false-positive rate and flag rate are withdrawn/);
  });
}

test('the tier on the set follows the published thresholds', async () => {
  const scoring = await load('../src/benchmark/scoring.ts', 'determineTier');
  for (const s of Object.values(scores)) {
    const tier = scoring.determineTier({ f1: s.f1, fpr: s.fpr, categoryCoverage: s.categoryCoverage, labelledBenign: s.benignTotal, scannerLabelledBenign: 0, kappaVsHMA: s.kappaVsBaseline, precision: s.precision, recall: s.recall, categoryMetrics: [] });
    assert.equal(tier, s.tier, s.adapterId);
  }
});

// The saved predictions of one scanner in the pinned run, as a submission.
function savedSubmission(adapterId) {
  const results = read('results/2026-10-10-2a89ce5d/corpus-predictions.jsonl')
    .trimEnd().split('\n').map((line) => JSON.parse(line))
    .filter((p) => p.adapterId === adapterId)
    .map((p) => ({ sampleId: p.sampleId, verdict: p.verdict, category: p.predictedCategory ?? undefined }));
  return { scannerId: adapterId, scannerName: adapterId, scannerVersion: '', submittedAt: '', datasetVersion: '', results };
}

for (const [id, want] of Object.entries(PUBLISHED)) {
  test(`${id}'s saved predictions score ${want.detected}/270 on the raw corpus samples and on the categorized set`, async () => {
    const { scoreSubmission } = await load('../src/benchmark/scoring.ts', 'scoreSubmission');
    const categorized = samples.filter((s) => s.label !== 'malicious' || s.category);
    assert.equal(samples.length - categorized.length, 225);
    const raw = scoreSubmission(savedSubmission(id), samples);
    assert.equal(raw.metrics.recall, want.recall);
    const sum = (key) => raw.metrics.categoryMetrics.reduce((n, c) => n + c[key], 0);
    assert.equal(sum('truePositives'), want.detected);
    assert.equal(sum('truePositives') + sum('falseNegatives'), 270);
    assert.deepEqual(raw, scoreSubmission(savedSubmission(id), categorized));
  });
}

test('a malicious sample without an attack category counts in no metric, flagged or not, and not in kappa', async () => {
  const { scoreSubmission } = await load('../src/benchmark/scoring.ts', 'scoreSubmission');
  const base = { source: 'registry', version: 't', artifactType: 'skill', content: '' };
  const kept = [
    { ...base, id: 'a', label: 'malicious', category: 'persistence' },
    { ...base, id: 'b', label: 'malicious', category: 'persistence' },
    { ...base, id: 'c', label: 'benign' },
    { ...base, id: 'd', label: 'benign' },
  ];
  const stubs = [{ ...base, id: 'x', label: 'malicious' }, { ...base, id: 'y', label: 'malicious' }];
  const submission = (verdicts) => ({
    ...savedSubmission('none'),
    results: Object.entries(verdicts).map(([sampleId, verdict]) => ({ sampleId, verdict })),
  });
  const scanner = submission({ a: 'malicious', b: 'benign', c: 'malicious', d: 'benign', x: 'malicious', y: 'benign' });
  const baseline = submission({ a: 'malicious', b: 'malicious', c: 'benign', d: 'benign', x: 'benign', y: 'malicious' });
  const { metrics } = scoreSubmission(scanner, [...kept, ...stubs], baseline);
  assert.deepEqual([metrics.recall, metrics.precision, metrics.fpr], [0.5, 0.5, 0.5]);
  assert.deepEqual(metrics, scoreSubmission(scanner, kept, baseline).metrics);
});

test('runBenchmark scans and counts only the samples that are scored', async () => {
  const { runBenchmark } = await load('../src/benchmark/runner.ts', 'runBenchmark');
  const base = { source: 'registry', version: 't', artifactType: 'skill', content: '' };
  const scanned = [];
  const adapter = {
    id: 'made-up', name: 'Made-up scanner', version: '0',
    scan: async (_content, sampleId) => {
      scanned.push(sampleId);
      return { sampleId, verdict: 'malicious' };
    },
  };
  const run = await runBenchmark([
    { ...base, id: 'a', label: 'malicious', category: 'persistence' },
    { ...base, id: 'x', label: 'malicious' },
    { ...base, id: 'c', label: 'benign' },
  ], [adapter]);
  assert.deepEqual(scanned, ['a', 'c']);
  assert.equal(run.sampleCount, 2);
});

test('the corpus example in docs/pinned-benchmark.md prints the published 192/270 and recall', () => {
  const doc = read('docs/pinned-benchmark.md').replace(/\r\n/g, '\n');
  const section = doc.split('### Score a submission on the corpus\n')[1];
  assert.ok(section, 'docs/pinned-benchmark.md has no "Score a submission on the corpus" section');
  const code = /```ts\n([\s\S]*?)```/.exec(section)[1];
  assert.ok(code.includes("'./src/"), 'the example does not import the scoring engine of the checkout');
  const dir = mkdtempSync(join(tmpdir(), 'oasb-corpus-example-'));
  try {
    // Written outside the checkout, so its import of src/ is made absolute.
    const file = join(dir, 'score-corpus.ts');
    writeFileSync(file, code.replace("'./src/", `'${pathToFileURL(repo).href}/src/`));
    const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), file], { cwd: repo, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.stdout.trimEnd().split('\n'), ['192/270', '0.7111']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
