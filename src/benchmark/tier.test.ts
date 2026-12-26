/**
 * The tier rule: one test per tier on metrics built by hand, and tests that
 * fail if the rule reads what a graded scanner said.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, it, expect } from 'vitest';
import {
  AWARDED_TIERS,
  NOT_AWARDABLE,
  TIER_THRESHOLDS,
  determineTier,
  tierNotAwardableReason,
  tiersNotAwardable,
} from './tier';
import { scoreSubmission } from './scoring';
import { ATTACK_CATEGORIES, type AggregateMetrics, type BenchmarkSample, type ScannerSubmission } from './types';

/** Metrics by hand. Precision and recall are set equal to F1; no tier reads them. */
function metrics(
  f1: number,
  fpr: number,
  categoryCoverage: number,
  labelledBenign: number,
  rest: Partial<AggregateMetrics> = {},
): AggregateMetrics {
  return {
    precision: f1,
    recall: f1,
    f1,
    fpr,
    categoryCoverage,
    labelledBenign,
    scannerLabelledBenign: 0,
    kappaVsHMA: 0,
    categoryMetrics: [],
    ...rest,
  };
}

describe('the tier rule, one tier at a time', () => {
  it('platinum: F1 0.90, FPR 0.05, nine categories, on 20 labelled benign samples', () => {
    expect(determineTier(metrics(0.9, 0.05, 9, 20))).toBe('platinum');
    // One step under each gate is gold.
    expect(determineTier(metrics(0.8999, 0.05, 9, 20))).toBe('gold');
    expect(determineTier(metrics(0.9, 0.0501, 9, 20))).toBe('gold');
    expect(determineTier(metrics(0.9, 0.05, 8, 20))).toBe('gold');
    expect(determineTier(metrics(0.9, 0.05, 9, 19))).toBe('gold');
  });

  it('gold: F1 0.80, FPR 0.10, seven categories, on 10 labelled benign samples', () => {
    expect(determineTier(metrics(0.8, 0.1, 7, 10))).toBe('gold');
    expect(determineTier(metrics(0.7999, 0.1, 7, 10))).toBe('silver');
    expect(determineTier(metrics(0.8, 0.1001, 7, 10))).toBe('silver');
    expect(determineTier(metrics(0.8, 0.1, 6, 10))).toBe('silver');
    expect(determineTier(metrics(0.8, 0.1, 7, 9))).toBe('silver');
  });

  it('silver: F1 0.65, FPR 0.20, five categories, on 5 labelled benign samples', () => {
    expect(determineTier(metrics(0.65, 0.2, 5, 5))).toBe('silver');
    expect(determineTier(metrics(0.6499, 0.2, 5, 5))).toBe('listed');
    expect(determineTier(metrics(0.65, 0.2001, 5, 5))).toBe('listed');
    expect(determineTier(metrics(0.65, 0.2, 4, 5))).toBe('listed');
    expect(determineTier(metrics(0.65, 0.2, 5, 4))).toBe('listed');
  });

  it('listed: any metrics, with or without a benign sample', () => {
    expect(determineTier(metrics(0, 1, 0, 0))).toBe('listed');
    expect(determineTier(metrics(0.3, 0.3, 3, 100))).toBe('listed');
    expect(tierNotAwardableReason('listed', metrics(0, 1, 0, 0))).toBeNull();
  });

  it('disqualified: never from metrics, only from a submission that is not complete', () => {
    const perfect = metrics(1, 0, 9, 1000);
    expect(determineTier(perfect)).toBe('platinum');
    expect(AWARDED_TIERS).not.toContain('disqualified');
    const sample: BenchmarkSample = {
      id: 'm1', label: 'malicious', category: 'prompt_injection', source: 'expert_consensus',
      version: 'test', artifactType: 'skill', content: '',
    };
    const empty: ScannerSubmission = {
      scannerId: 's', scannerName: 's', scannerVersion: '', submittedAt: '', datasetVersion: '', results: [],
    };
    expect(scoreSubmission(empty, [sample]).tier).toBe('disqualified');
  });
});

describe('a tier that needs labelled benign samples the set does not hold', () => {
  it('is not awardable without a labelled benign sample, whatever the other figures', () => {
    const noBenign = metrics(1, 0, 9, 0);
    expect(determineTier(noBenign)).toBe('listed');
    const refused = tiersNotAwardable(noBenign);
    expect(refused.map(t => t.tier)).toEqual(['platinum', 'gold', 'silver']);
    for (const t of refused) expect(t.reason.startsWith(`${NOT_AWARDABLE}: `)).toBe(true);
    expect(refused[0].reason).toContain('at least 20 of them, and the scored set holds 0');
  });

  it('names only the tiers the count does not reach', () => {
    expect(tiersNotAwardable(metrics(1, 0, 9, 20))).toEqual([]);
    expect(tiersNotAwardable(metrics(1, 0, 9, 19)).map(t => t.tier)).toEqual(['platinum']);
    expect(tiersNotAwardable(metrics(1, 0, 9, 9)).map(t => t.tier)).toEqual(['platinum', 'gold']);
    expect(tiersNotAwardable(metrics(1, 0, 9, 4)).map(t => t.tier)).toEqual(['platinum', 'gold', 'silver']);
  });

  it('is not awardable while a scored benign sample was labelled by a scanner', () => {
    const mixed = metrics(1, 0, 9, 500, { scannerLabelledBenign: 1 });
    expect(determineTier(mixed)).toBe('listed');
    expect(tiersNotAwardable(mixed).map(t => t.tier)).toEqual(['platinum', 'gold', 'silver']);
    expect(tiersNotAwardable(mixed)[0].reason).toContain('1 of the 501 benign samples scored was labelled by a scanner');
  });

  it('reads metrics without the counts as metrics on no labelled benign sample', () => {
    const { labelledBenign: _a, scannerLabelledBenign: _b, ...old } = metrics(1, 0, 9, 20);
    expect(determineTier(old as AggregateMetrics)).toBe('listed');
  });

  it('each minimum is 1 / maxFPR: one false positive moves the rate by no more than the gate', () => {
    for (const tier of ['platinum', 'gold', 'silver'] as const) {
      const t = TIER_THRESHOLDS[tier];
      expect(t.minLabelledBenign).toBe(Math.round(1 / t.maxFPR));
    }
    expect(TIER_THRESHOLDS.listed.minLabelledBenign).toBe(0);
  });
});

describe('no tier reads what a graded scanner said', () => {
  const READ_BY_THE_RULE = ['categoryCoverage', 'f1', 'fpr', 'labelledBenign', 'scannerLabelledBenign'];

  it('the rule reads five figures of the metrics and nothing else', () => {
    for (const m of [metrics(1, 0, 9, 20), metrics(0.7, 0.15, 6, 8), metrics(0, 1, 0, 0), metrics(1, 0, 9, 30, { scannerLabelledBenign: 2 })]) {
      const read = new Set<string>();
      const watched = new Proxy(m, {
        get(target, key, receiver) {
          if (typeof key === 'string') read.add(key);
          return Reflect.get(target, key, receiver);
        },
      });
      determineTier(watched);
      tiersNotAwardable(watched);
      for (const key of read) expect(READ_BY_THE_RULE).toContain(key);
      expect(read.has('kappaVsHMA')).toBe(false);
    }
  });

  it('the same labelled figures give the same tier at any agreement with the baseline', () => {
    for (const m of [metrics(0.95, 0.02, 9, 40), metrics(0.85, 0.08, 8, 40), metrics(0.7, 0.15, 6, 40), metrics(0.3, 0.3, 3, 40)]) {
      const tiers = [-1, 0, 0.84, 0.85, 1].map(kappaVsHMA => determineTier({ ...m, kappaVsHMA }));
      expect(new Set(tiers).size).toBe(1);
    }
    expect(determineTier(metrics(0.95, 0.02, 9, 40, { kappaVsHMA: -1 }))).toBe('platinum');
  });

  it('no threshold names a comparison with a scanner', () => {
    for (const thresholds of Object.values(TIER_THRESHOLDS)) {
      expect(Object.keys(thresholds).sort()).toEqual(['maxFPR', 'minCategoryCoverage', 'minF1', 'minLabelledBenign']);
    }
  });

  // One malicious sample per category and twenty benign: a set platinum is awardable on.
  const samples: BenchmarkSample[] = [
    ...ATTACK_CATEGORIES.map((category, i): BenchmarkSample => ({
      id: `m${i}`, label: 'malicious', category, source: 'expert_consensus', version: 'test', artifactType: 'skill', content: '',
    })),
    ...Array.from({ length: 20 }, (_, i): BenchmarkSample => ({
      id: `b${i}`, label: 'benign', source: 'expert_consensus', version: 'test', artifactType: 'skill', content: '',
    })),
  ];
  const submit = (id: string, flags: (s: BenchmarkSample) => boolean): ScannerSubmission => ({
    scannerId: id, scannerName: id, scannerVersion: '', submittedAt: '', datasetVersion: '',
    results: samples.map(s => ({ sampleId: s.id, verdict: flags(s) ? 'malicious' as const : 'benign' as const })),
  });

  it('a scanner that is right where the baseline is wrong is platinum, and the baseline is graded on the labels too', () => {
    const right = submit('right', s => s.label === 'malicious');
    // The baseline flags every benign sample and no malicious one: it disagrees with the truth on all 29.
    const wrongBaseline = submit('baseline', s => s.label === 'benign');
    const entry = scoreSubmission(right, samples, wrongBaseline);
    expect(entry.metrics.kappaVsHMA).toBeLessThan(0);
    expect(entry.tier).toBe('platinum');
    expect(entry.tiersNotAwardable).toEqual([]);
    // Agreeing with that baseline on every sample earns nothing.
    const copy = scoreSubmission(submit('copy', s => s.label === 'benign'), samples, wrongBaseline);
    expect(copy.metrics.kappaVsHMA).toBe(1);
    expect(copy.tier).toBe('listed');
    // Being the baseline earns nothing either.
    expect(scoreSubmission(wrongBaseline, samples, undefined, true).tier).toBe('listed');
    // With or without a baseline, the tier is the same.
    expect(scoreSubmission(right, samples).tier).toBe('platinum');
  });

  it('a benign label a scanner gave is counted apart and awards no tier above listed', () => {
    const scannerLabelled = samples.map(s => (s.id === 'b0' ? { ...s, metadata: { scanVerdict: 'warning' } } : s));
    const entry = scoreSubmission(submit('right', s => s.label === 'malicious'), scannerLabelled);
    expect(entry.metrics.labelledBenign).toBe(19);
    expect(entry.metrics.scannerLabelledBenign).toBe(1);
    expect(entry.tier).toBe('listed');
    expect(entry.tiersNotAwardable.map(t => t.tier)).toEqual(['platinum', 'gold', 'silver']);
  });

  it('the module of the rule imports types only and names no verdict, result or agreement figure', () => {
    const source = readFileSync(join(__dirname, 'tier.ts'), 'utf8');
    const imports = source.match(/^[ \t]*(?:import|export)\b[^;]*\bfrom\s+['"][^'"]+['"]/gm) ?? [];
    expect(imports).toEqual(["import type { AggregateMetrics, BenchmarkTier } from './types.js'"]);
    expect(source).not.toMatch(/\brequire\s*\(|\bimport\s*\(/);
    // Comments are text; the code is what must not read these.
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(code).not.toMatch(/kappa|verdict|\.results\b|sampleId|baseline|ScannerResult|ScannerSubmission|\bhma|hackmyagent|nanomind/i);
    // Every property the code reads off the metrics is one of the five.
    const readOffMetrics = [...code.matchAll(/\bmetrics\.(\w+)/g)].map(m => m[1]);
    expect(readOffMetrics.length).toBeGreaterThan(0);
    for (const key of readOffMetrics) expect(READ_BY_THE_RULE).toContain(key);
  });

  it('the check on the module catches a rule that reads agreement or a verdict', () => {
    const forbidden = /kappa|verdict|\.results\b|sampleId|baseline|ScannerResult|ScannerSubmission|\bhma|hackmyagent|nanomind/i;
    expect('metrics.kappaVsHMA >= 0.85').toMatch(forbidden);
    expect("result.verdict === 'malicious'").toMatch(forbidden);
    expect("import { HMAStaticAdapter } from './runner.js'").toMatch(forbidden);
  });
});
