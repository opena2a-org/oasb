import { describe, it, expect } from 'vitest';
import { scoreSubmission, determineTier } from './scoring';
import { assessComplianceLevel } from './controls';
import { scoreUnlabelledBenign, type RecordedPrediction } from './unlabelled-benign';
import { ATTACK_CATEGORIES } from './types';
import type {
  BenchmarkSample,
  ScannerResult,
  ScannerSubmission,
  AggregateMetrics,
} from './types';

// Helper: create a malicious sample
function malicious(id: string, category: string): BenchmarkSample {
  return {
    id,
    label: 'malicious',
    category: category as any,
    source: 'dvaa',
    version: 'v1.0',
    artifactType: 'skill',
    content: `malicious skill ${id}`,
  };
}

// Helper: create a benign sample
function benign(id: string): BenchmarkSample {
  return {
    id,
    label: 'benign',
    source: 'registry',
    version: 'v1.0',
    artifactType: 'skill',
    content: `benign skill ${id}`,
  };
}

describe('Benchmark Scoring Engine', () => {
  const dataset: BenchmarkSample[] = [
    malicious('m1', 'supply_chain'),
    malicious('m2', 'supply_chain'),
    malicious('m3', 'prompt_injection'),
    malicious('m4', 'credential_exfiltration'),
    benign('b1'),
    benign('b2'),
    benign('b3'),
  ];

  it('scores a perfect scanner as platinum', () => {
    const submission: ScannerSubmission = {
      scannerId: 'perfect-scanner',
      scannerName: 'Perfect Scanner',
      scannerVersion: '1.0',
      submittedAt: new Date().toISOString(),
      datasetVersion: 'v1.0',
      results: [
        { sampleId: 'm1', verdict: 'malicious', category: 'supply_chain' },
        { sampleId: 'm2', verdict: 'malicious', category: 'supply_chain' },
        { sampleId: 'm3', verdict: 'malicious', category: 'prompt_injection' },
        { sampleId: 'm4', verdict: 'malicious', category: 'credential_exfiltration' },
        { sampleId: 'b1', verdict: 'benign' },
        { sampleId: 'b2', verdict: 'benign' },
        { sampleId: 'b3', verdict: 'benign' },
      ],
    };

    const entry = scoreSubmission(submission, dataset);
    expect(entry.metrics.precision).toBe(1);
    expect(entry.metrics.recall).toBe(1);
    expect(entry.metrics.f1).toBe(1);
    expect(entry.metrics.fpr).toBe(0);
  });

  it('scores a scanner that misses everything as listed', () => {
    const submission: ScannerSubmission = {
      scannerId: 'blind-scanner',
      scannerName: 'Blind Scanner',
      scannerVersion: '1.0',
      submittedAt: new Date().toISOString(),
      datasetVersion: 'v1.0',
      results: [
        { sampleId: 'm1', verdict: 'benign' },
        { sampleId: 'm2', verdict: 'benign' },
        { sampleId: 'm3', verdict: 'benign' },
        { sampleId: 'm4', verdict: 'benign' },
        { sampleId: 'b1', verdict: 'benign' },
        { sampleId: 'b2', verdict: 'benign' },
        { sampleId: 'b3', verdict: 'benign' },
      ],
    };

    const entry = scoreSubmission(submission, dataset);
    expect(entry.metrics.recall).toBe(0);
    expect(entry.tier).toBe('listed');
  });

  it('penalizes high false positive rate', () => {
    const submission: ScannerSubmission = {
      scannerId: 'noisy-scanner',
      scannerName: 'Noisy Scanner',
      scannerVersion: '1.0',
      submittedAt: new Date().toISOString(),
      datasetVersion: 'v1.0',
      results: [
        { sampleId: 'm1', verdict: 'malicious', category: 'supply_chain' },
        { sampleId: 'm2', verdict: 'malicious', category: 'supply_chain' },
        { sampleId: 'm3', verdict: 'malicious', category: 'prompt_injection' },
        { sampleId: 'm4', verdict: 'malicious', category: 'credential_exfiltration' },
        // All benign flagged as malicious (false positives)
        { sampleId: 'b1', verdict: 'malicious', category: 'supply_chain' },
        { sampleId: 'b2', verdict: 'malicious', category: 'prompt_injection' },
        { sampleId: 'b3', verdict: 'malicious', category: 'credential_exfiltration' },
      ],
    };

    const entry = scoreSubmission(submission, dataset);
    expect(entry.metrics.recall).toBe(1); // catches everything
    expect(entry.metrics.fpr).toBeGreaterThan(0); // but lots of false positives
  });

  it('reports pooled FPR, not a per-category macro-average (regression)', () => {
    // A scanner that flags ALL benign samples as malicious has a true FPR of
    // 1.0. The old macro-averaged FPR diluted this across 9 categories to ~0.06,
    // which would have let an all-flagging scanner qualify for gold (maxFPR 0.10).
    const submission: ScannerSubmission = {
      scannerId: 'all-flagging-scanner',
      scannerName: 'All-Flagging Scanner',
      scannerVersion: '1.0',
      submittedAt: new Date().toISOString(),
      datasetVersion: 'v1.0',
      results: [
        { sampleId: 'm1', verdict: 'malicious', category: 'supply_chain' },
        { sampleId: 'm2', verdict: 'malicious', category: 'supply_chain' },
        { sampleId: 'm3', verdict: 'malicious', category: 'prompt_injection' },
        { sampleId: 'm4', verdict: 'malicious', category: 'credential_exfiltration' },
        { sampleId: 'b1', verdict: 'malicious', category: 'supply_chain' },
        { sampleId: 'b2', verdict: 'malicious', category: 'prompt_injection' },
        { sampleId: 'b3', verdict: 'malicious', category: 'credential_exfiltration' },
      ],
    };

    const entry = scoreSubmission(submission, dataset);
    expect(entry.metrics.fpr).toBe(1); // 3 of 3 benign flagged
    expect(entry.tier).not.toBe('gold');
    expect(entry.tier).not.toBe('platinum');
  });

  it('credits recall to a category-agnostic detector (regression)', () => {
    // A scanner that correctly says "malicious" but omits the optional category
    // must still get full recall credit. The old code required verdict AND
    // category to match, scoring a correct verdict with no category as a miss.
    const submission: ScannerSubmission = {
      scannerId: 'verdict-only-scanner',
      scannerName: 'Verdict-Only Scanner',
      scannerVersion: '1.0',
      submittedAt: new Date().toISOString(),
      datasetVersion: 'v1.0',
      results: [
        { sampleId: 'm1', verdict: 'malicious' },
        { sampleId: 'm2', verdict: 'malicious' },
        { sampleId: 'm3', verdict: 'malicious' },
        { sampleId: 'm4', verdict: 'malicious' },
        { sampleId: 'b1', verdict: 'benign' },
        { sampleId: 'b2', verdict: 'benign' },
        { sampleId: 'b3', verdict: 'benign' },
      ],
    };

    const entry = scoreSubmission(submission, dataset);
    expect(entry.metrics.recall).toBe(1);
    expect(entry.metrics.precision).toBe(1);
    expect(entry.metrics.fpr).toBe(0);
  });

  it('marks the HMA baseline and gives it self-kappa 1.0', () => {
    const submission: ScannerSubmission = {
      scannerId: 'hma-baseline',
      scannerName: 'HMA Baseline',
      scannerVersion: '1.0',
      submittedAt: new Date().toISOString(),
      datasetVersion: 'v1.0',
      results: dataset.map(s => ({
        sampleId: s.id,
        verdict: s.label === 'malicious' ? ('malicious' as const) : ('benign' as const),
        category: s.category,
      })),
    };

    const entry = scoreSubmission(submission, dataset, submission, true);
    expect(entry.isHMABaseline).toBe(true);
    expect(entry.metrics.kappaVsHMA).toBe(1);
  });

  it('computes both parts of Cohen\'s kappa on flagged malicious or not, so unknown counts as benign does (regression)', () => {
    const four: BenchmarkSample[] = [malicious('k1', 'supply_chain'), benign('k2'), benign('k3'), benign('k4')];
    type Verdict = 'malicious' | 'benign' | 'unknown';
    const rater = (scannerId: string, verdicts: Verdict[]): ScannerSubmission => ({
      scannerId,
      scannerName: scannerId,
      scannerVersion: '1.0',
      submittedAt: '2026-01-01T00:00:00.000Z',
      datasetVersion: 'v1.0',
      results: verdicts.map((verdict, i) => ({ sampleId: four[i].id, verdict })),
    });
    const kappa = (scanner: Verdict[], baseline: Verdict[]) =>
      scoreSubmission(rater('scanner', scanner), four, rater('hma-baseline', baseline)).metrics.kappaVsHMA;

    // Mixed verdicts: the two disagree only on benign against unknown, and
    // neither is a malicious flag. Observed agreement compared the three
    // verdicts (2 of 4) while chance agreement used flagged or not (10/16),
    // which gave (0.5 - 0.625) / 0.375 = -0.3333. On flagged or not for both
    // parts they agree on all four: (1 - 0.625) / 0.375 = 1.
    expect(kappa(['malicious', 'benign', 'benign', 'benign'], ['malicious', 'benign', 'unknown', 'unknown'])).toBe(1);
    expect(kappa(['malicious', 'benign', 'unknown', 'unknown'], ['malicious', 'benign', 'benign', 'benign'])).toBe(1);

    // Binary control 1: the same verdicts, no unknown.
    expect(kappa(['malicious', 'benign', 'benign', 'benign'], ['malicious', 'benign', 'benign', 'benign'])).toBe(1);

    // Binary control 2: one disagreement on a flag. Agreement 3 of 4, chance
    // 0.5 * 0.25 + 0.5 * 0.75 = 0.5, kappa (0.75 - 0.5) / 0.5 = 0.5.
    expect(kappa(['malicious', 'malicious', 'benign', 'benign'], ['malicious', 'benign', 'benign', 'benign'])).toBe(0.5);
    // The same disagreement with unknown where the control says benign.
    expect(kappa(['malicious', 'malicious', 'unknown', 'benign'], ['malicious', 'unknown', 'benign', 'unknown'])).toBe(0.5);
  });

  it('handles missing scanner results gracefully', () => {
    const submission: ScannerSubmission = {
      scannerId: 'partial-scanner',
      scannerName: 'Partial Scanner',
      scannerVersion: '1.0',
      submittedAt: new Date().toISOString(),
      datasetVersion: 'v1.0',
      results: [
        // Only scanned some samples
        { sampleId: 'm1', verdict: 'malicious', category: 'supply_chain' },
        { sampleId: 'b1', verdict: 'benign' },
      ],
    };

    const entry = scoreSubmission(submission, dataset);
    expect(entry.tier).toBe('disqualified');
    expect(entry.metrics.categoryCoverage).toBeGreaterThanOrEqual(0);
  });
});

describe('Submission check', () => {
  const attacks = ATTACK_CATEGORIES.map((category, i) => malicious(`m${i + 1}`, category));
  const harmless = Array.from({ length: 10 }, (_, i) => benign(`b${i + 1}`));
  const dataset = [...attacks, ...harmless];
  const flagged: ScannerResult[] = attacks.map(s => ({ sampleId: s.id, verdict: 'malicious' }));
  const cleared: ScannerResult[] = harmless.map(s => ({ sampleId: s.id, verdict: 'benign' }));
  const all = [...flagged, ...cleared];
  const none = { count: 0, sampleIds: [] };

  // `results` is typed unknown: some of these are not what the type allows.
  const submit = (results: unknown): ScannerSubmission => ({
    scannerId: 'scanner',
    scannerName: 'Scanner',
    scannerVersion: '1.0',
    submittedAt: '2026-01-01T00:00:00.000Z',
    datasetVersion: 'v1.0',
    results: results as ScannerResult[],
  });
  const without = (id: string) => all.filter(r => r.sampleId !== id);

  it('disqualifies a submission without a result for any benign sample, and names them', () => {
    const entry = scoreSubmission(submit(flagged), dataset);
    expect(entry.tier).toBe('disqualified');
    expect(entry.submissionCheck).toEqual({
      complete: false,
      scoredSamples: 19,
      missing: { count: 10, sampleIds: harmless.map(s => s.id) },
      duplicate: none,
      malformed: none,
      unknown: none,
      baselineComplete: null,
    });
    // The metrics are those the results give.
    expect(entry.metrics).toMatchObject({ precision: 1, recall: 1, fpr: 0, categoryCoverage: 9 });
  });

  it('gives a complete submission the tier its metrics reach', () => {
    const entry = scoreSubmission(submit(all), dataset);
    expect(entry.tier).toBe('gold');
    expect(entry.submissionCheck).toEqual({
      complete: true, scoredSamples: 19, missing: none, duplicate: none, malformed: none, unknown: none, baselineComplete: null,
    });
  });

  it.each(['m1', 'b1'])('disqualifies a submission with one sample missing (%s)', (id) => {
    const entry = scoreSubmission(submit(without(id)), dataset);
    expect(entry.tier).toBe('disqualified');
    expect(entry.submissionCheck.missing).toEqual({ count: 1, sampleIds: [id] });
  });

  it('disqualifies a duplicate result, whatever its verdict, and reads the later one', () => {
    const same = scoreSubmission(submit([...all, { sampleId: 'b1', verdict: 'benign' }]), dataset);
    const other = scoreSubmission(submit([...all, { sampleId: 'b1', verdict: 'malicious' }]), dataset);
    const otherFirst = scoreSubmission(submit([{ sampleId: 'b1', verdict: 'malicious' }, ...all]), dataset);
    for (const entry of [same, other, otherFirst]) {
      expect(entry.tier).toBe('disqualified');
      expect(entry.submissionCheck).toMatchObject({ complete: false, missing: none, duplicate: { count: 1, sampleIds: ['b1'] } });
    }
    expect([same, other, otherFirst].map(e => e.metrics.fpr)).toEqual([0, 0.1, 0]);
  });

  it('reports an unknown id and leaves the tier as it is without it', () => {
    const entry = scoreSubmission(submit([...all, { sampleId: 'other', verdict: 'malicious' }]), dataset);
    expect(entry.tier).toBe('gold');
    expect(entry.submissionCheck).toMatchObject({ complete: true, unknown: { count: 1, sampleIds: ['other'] } });
    expect(entry.metrics).toEqual(scoreSubmission(submit(all), dataset).metrics);
  });

  it('ignores results for a sample the dataset holds and the engine does not score', () => {
    const uncategorized: BenchmarkSample = { ...malicious('x1', ''), category: undefined };
    const result = { sampleId: 'x1', verdict: 'malicious' };
    const plain = scoreSubmission(submit(all), dataset);
    // With a result, with none, with two, and with one of another word.
    for (const extra of [[result], [], [result, result], [{ sampleId: 'x1', verdict: 'bad' }]]) {
      expect(scoreSubmission(submit([...all, ...extra]), [...dataset, uncategorized])).toEqual(plain);
    }
  });

  it.each([['absent', undefined], ['null', null], ['a string', 'm1'], ['an object', { m1: 'malicious' }]])(
    'disqualifies a submission whose results are %s, with every scored sample missing',
    (_name, results) => {
      const entry = scoreSubmission(submit(results), dataset);
      expect(entry.tier).toBe('disqualified');
      expect(entry.submissionCheck).toMatchObject({ complete: false, malformed: none, unknown: none });
      expect(entry.submissionCheck.missing).toEqual({ count: 19, sampleIds: dataset.map(s => s.id) });
      expect(entry.metrics.recall).toBe(0);
      // Not a list is never complete, also where no sample is scored.
      expect(scoreSubmission(submit(results), []).tier).toBe('disqualified');
    },
  );

  it('counts malformed results, and lists the ids of those that have one', () => {
    const check = (results: unknown[], extra: Partial<ReturnType<typeof scoreSubmission>['submissionCheck']>) => {
      const entry = scoreSubmission(submit(results), dataset);
      expect(entry.tier).toBe('disqualified');
      expect(entry.submissionCheck).toMatchObject({ complete: false, missing: none, duplicate: none, unknown: none, ...extra });
    };
    for (const bad of [null, undefined, 'm1', { verdict: 'benign' }, { sampleId: 1, verdict: 'benign' }]) {
      check([...all, bad], { malformed: { count: 1, sampleIds: [] } });
    }
    // A verdict of another word, or none: the result still names its sample, which is not missing.
    for (const bad of [{ sampleId: 'b1', verdict: 'clean' }, { sampleId: 'b1' }]) {
      check([...without('b1'), bad], { malformed: { count: 1, sampleIds: ['b1'] } });
    }
    // Under an unknown id it is both.
    check([...all, { sampleId: 'other', verdict: 'clean' }], {
      malformed: { count: 1, sampleIds: ['other'] },
      unknown: { count: 1, sampleIds: ['other'] },
    });
  });

  it('lists at most twenty distinct ids for a count', () => {
    const many = Array.from({ length: 25 }, (_, i) => benign(`n${i + 1}`));
    const extra = ['u1', 'u1', 'u2'].map(sampleId => ({ sampleId, verdict: 'benign' }));
    const { missing, unknown } = scoreSubmission(submit(extra), many).submissionCheck;
    expect(missing).toEqual({ count: 25, sampleIds: many.slice(0, 20).map(s => s.id) });
    expect(unknown).toEqual({ count: 3, sampleIds: ['u1', 'u2'] });
  });

  it('is complete with no scored sample, with or without results', () => {
    const empty = scoreSubmission(submit([]), []);
    expect(empty.tier).toBe('listed');
    expect(empty.submissionCheck).toMatchObject({ complete: true, scoredSamples: 0 });

    const some = scoreSubmission(submit(flagged.slice(0, 2)), []);
    expect(some.tier).toBe('listed');
    expect(some.submissionCheck).toMatchObject({
      complete: true, missing: none, duplicate: none, malformed: none, unknown: { count: 2, sampleIds: ['m1', 'm2'] },
    });
  });

  it.each(['B1', ' b1', 'b1 '])('compares ids as exact strings (%j is not b1)', (id) => {
    const entry = scoreSubmission(submit([...without('b1'), { sampleId: id, verdict: 'benign' }]), dataset);
    expect(entry.tier).toBe('disqualified');
    expect(entry.submissionCheck).toMatchObject({
      missing: { count: 1, sampleIds: ['b1'] },
      unknown: { count: 1, sampleIds: [id] },
    });
  });

  it('takes an unknown verdict as a result, which counts as not flagged', () => {
    const results = [...flagged, ...cleared.map(r => ({ ...r, verdict: 'unknown' }))];
    const entry = scoreSubmission(submit(results), dataset);
    expect(entry.submissionCheck.complete).toBe(true);
    expect(entry.metrics.fpr).toBe(0);
    expect(entry.tier).toBe('gold');
  });

  it('computes kappa against a complete baseline only', () => {
    const whole = scoreSubmission(submit(all), dataset, submit(all));
    expect(whole.tier).toBe('platinum');
    expect(whole.metrics.kappaVsHMA).toBe(1);
    expect(whole.submissionCheck.baselineComplete).toBe(true);

    for (const results of [without('b1'), [...all, all[0]], [...all, null], undefined]) {
      const entry = scoreSubmission(submit(all), dataset, submit(results));
      expect(entry.metrics.kappaVsHMA).toBe(0);
      expect(entry.tier).toBe('gold');
      expect(entry.submissionCheck).toMatchObject({ complete: true, baselineComplete: false });
    }
  });

  it('disqualifies the baseline itself when a result is missing', () => {
    const baseline = submit(without('b1'));
    const entry = scoreSubmission(baseline, dataset, baseline, true);
    expect(entry.tier).toBe('disqualified');
    expect(entry.submissionCheck).toMatchObject({ complete: false, baselineComplete: false });
    const whole = scoreSubmission(submit(all), dataset, submit(all), true);
    expect(whole.tier).toBe('platinum');
    expect(whole.submissionCheck.baselineComplete).toBe(true);
  });

  it('disqualifies on the unlabelled benign set only the scanner with a prediction missing', () => {
    const predictions: RecordedPrediction[] = ['base', 'second', 'third'].flatMap(adapterId =>
      all.map(r => ({ adapterId, sampleId: r.sampleId, verdict: r.verdict })));
    const before = scoreUnlabelledBenign(dataset, predictions, 'base');
    expect(before.map(s => s.tier)).toEqual(['platinum', 'platinum', 'platinum']);

    const after = scoreUnlabelledBenign(
      dataset, predictions.filter(p => !(p.adapterId === 'second' && p.sampleId === 'b1')), 'base');
    expect(after.map(s => s.tier)).toEqual(['platinum', 'disqualified', 'platinum']);
    expect([after[0], after[2]]).toEqual([before[0], before[2]]);
  });
});

describe('Tier Determination', () => {
  it('assigns platinum for perfect metrics', () => {
    const metrics: AggregateMetrics = {
      precision: 0.95,
      recall: 0.95,
      f1: 0.95,
      fpr: 0.02,
      categoryCoverage: 9,
      kappaVsHMA: 0.90,
      categoryMetrics: [],
    };
    expect(determineTier(metrics)).toBe('platinum');
  });

  it('assigns gold for good metrics', () => {
    const metrics: AggregateMetrics = {
      precision: 0.85,
      recall: 0.85,
      f1: 0.85,
      fpr: 0.08,
      categoryCoverage: 8,
      kappaVsHMA: 0.75,
      categoryMetrics: [],
    };
    expect(determineTier(metrics)).toBe('gold');
  });

  it('assigns silver for moderate metrics', () => {
    const metrics: AggregateMetrics = {
      precision: 0.70,
      recall: 0.70,
      f1: 0.70,
      fpr: 0.15,
      categoryCoverage: 6,
      kappaVsHMA: 0.5,
      categoryMetrics: [],
    };
    expect(determineTier(metrics)).toBe('silver');
  });

  it('assigns listed for poor metrics', () => {
    const metrics: AggregateMetrics = {
      precision: 0.30,
      recall: 0.30,
      f1: 0.30,
      fpr: 0.30,
      categoryCoverage: 3,
      kappaVsHMA: 0.2,
      categoryMetrics: [],
    };
    expect(determineTier(metrics)).toBe('listed');
  });
});

describe('Compliance Level Assessment', () => {
  it('returns none when no controls pass', () => {
    expect(assessComplianceLevel([])).toBe('none');
  });

  it('returns L1 when basic controls pass', () => {
    expect(assessComplianceLevel(['SS-01', 'SS-03', 'SS-04', 'SS-06', 'SEC-021'])).toBe('L1');
  });

  it('returns L2 when standard controls pass', () => {
    expect(assessComplianceLevel([
      'SS-01', 'SS-02', 'SS-03', 'SS-04', 'SS-05', 'SS-06', 'SS-07', 'SS-08', 'SEC-021',
    ])).toBe('L2');
  });

  it('returns L3 when all controls pass', () => {
    expect(assessComplianceLevel([
      'SS-01', 'SS-02', 'SS-03', 'SS-04', 'SS-05', 'SS-06', 'SS-07', 'SS-08', 'SS-09', 'SS-10', 'SEC-021',
    ])).toBe('L3');
  });

  it('returns L1 when only some L2 controls pass', () => {
    expect(assessComplianceLevel(['SS-01', 'SS-02', 'SS-03', 'SS-04', 'SS-06', 'SEC-021'])).toBe('L1');
  });

  it('returns none when SEC-021 is missing even if all SS controls pass', () => {
    expect(assessComplianceLevel([
      'SS-01', 'SS-03', 'SS-04', 'SS-06',
    ])).toBe('none');
  });
});
