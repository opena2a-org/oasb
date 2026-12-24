/**
 * OASB Benchmark Scoring Engine
 *
 * Computes precision, recall, F1, FPR per attack category and in aggregate.
 * Assigns tier based on published thresholds, and the disqualified tier to a
 * submission that does not hold exactly one result per scored sample.
 * Computes Cohen's Kappa vs HMA baseline.
 */

import { eligibleSamples } from './eligibility.js';
import {
  type AttackCategory,
  type AggregateMetrics,
  type BenchmarkSample,
  type BenchmarkTier,
  type CategoryMetrics,
  type LeaderboardEntry,
  type ScannerResult,
  type ScannerSubmission,
  type SubmissionCheck,
  type SubmissionCheckCount,
  ATTACK_CATEGORIES,
} from './types.js';

// ============================================================================
// Tier Thresholds
// ============================================================================

export interface TierThresholds {
  minF1: number;
  maxFPR: number;
  minCategoryCoverage: number; // out of 9
  minKappa?: number;           // vs HMA baseline
}

export const TIER_THRESHOLDS: Record<BenchmarkTier, TierThresholds> = {
  platinum: { minF1: 0.90, maxFPR: 0.05, minCategoryCoverage: 9, minKappa: 0.85 },
  gold:     { minF1: 0.80, maxFPR: 0.10, minCategoryCoverage: 7 },
  silver:   { minF1: 0.65, maxFPR: 0.20, minCategoryCoverage: 5 },
  listed:   { minF1: 0,    maxFPR: 1.0,  minCategoryCoverage: 0 },
  // Not reached by metrics: scoreSubmission gives it to an incomplete submission.
  disqualified: { minF1: 0, maxFPR: 1.0, minCategoryCoverage: 0 },
};

// ============================================================================
// Scoring Engine
// ============================================================================

/**
 * Score a scanner submission against a labeled benchmark dataset.
 *
 * Only the eligible samples are scored (see eligibility.ts): a malicious
 * sample without an attack category counts in no metric, so the raw samples of
 * corpus/v2.json and its categorized set give the same result.
 *
 * The tier is `disqualified` unless the submission holds exactly one
 * well-formed result per scored sample; `submissionCheck` says what is missing,
 * duplicate, malformed or unknown. The metrics are computed for an incomplete
 * submission too: a sample without a result counts as not flagged, and the
 * later of two results for one sample is read. Kappa is 0 against a baseline
 * that is not complete, as it is without one.
 *
 * @param isHMABaseline  Marks this submission as the HMA reference baseline.
 *   The baseline's Cohen's Kappa is computed against itself (1.0) and the
 *   kappa gate is treated as satisfied; pass the frozen baseline submission
 *   as `hmaBaseline` for every other scanner so all are compared to the same
 *   reference regardless of scoring order.
 */
export function scoreSubmission(
  submission: ScannerSubmission,
  dataset: BenchmarkSample[],
  hmaBaseline?: ScannerSubmission,
  isHMABaseline = false,
): LeaderboardEntry {
  const scored = eligibleSamples(dataset);

  // Build lookup maps
  const sampleMap = new Map<string, BenchmarkSample>();
  for (const sample of scored) {
    sampleMap.set(sample.id, sample);
  }

  const resultMap = resultsBySample(submission);
  const check = checkSubmission(submission, dataset, sampleMap);

  // Per-category breakdown (for the scorecard) and pooled aggregate (authoritative).
  const categoryMetrics = computeCategoryMetrics(sampleMap, resultMap);
  const aggregate = computeAggregateMetrics(sampleMap, resultMap, categoryMetrics);

  // Cohen's Kappa vs the HMA baseline. The baseline trivially agrees with
  // itself, so its self-kappa is 1.0; only cross-scanner kappa is meaningful.
  // Kappa reads only the samples both hold, so a baseline with holes would
  // measure agreement on part of the set: it is not read.
  let kappa = isHMABaseline ? 1 : 0;
  let baselineComplete = isHMABaseline ? check.complete : null;
  if (hmaBaseline && !isHMABaseline) {
    baselineComplete = checkSubmission(hmaBaseline, dataset, sampleMap).complete;
    if (baselineComplete) {
      kappa = computeCohensKappa(resultMap, resultsBySample(hmaBaseline), scored);
    }
  }

  aggregate.kappaVsHMA = kappa;

  // An incomplete submission has not shown what its metrics say.
  const tier = check.complete ? determineTier(aggregate) : 'disqualified';

  return {
    scannerId: submission.scannerId,
    scannerName: submission.scannerName,
    scannerVersion: submission.scannerVersion,
    tier,
    metrics: aggregate,
    submissionCheck: { ...check, baselineComplete },
    submittedAt: submission.submittedAt,
    datasetVersion: submission.datasetVersion,
    isHMABaseline,
  };
}

const VERDICTS: readonly unknown[] = ['malicious', 'benign', 'unknown'] satisfies ScannerResult['verdict'][];

/** Most sample ids a count of the submission check lists. */
const MAX_LISTED_IDS = 20;

/** The `results` of a submission as its caller sent them, or null when they are not a list. */
function resultList(submission: ScannerSubmission): unknown[] | null {
  const results: unknown = submission.results;
  return Array.isArray(results) ? results : null;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** The results by sample id. The later of two results for one sample is kept; an entry that is not an object is passed over. */
function resultsBySample(submission: ScannerSubmission): Map<string, ScannerResult> {
  const map = new Map<string, ScannerResult>();
  for (const entry of resultList(submission) ?? []) {
    if (!isObject(entry)) continue;
    const result = entry as unknown as ScannerResult;
    map.set(result.sampleId, result);
  }
  return map;
}

/**
 * Compare the results of a submission with the samples it is scored on. Ids
 * are compared as exact strings. A result for a sample the dataset holds and
 * the engine does not score is ignored. A result with a malformed verdict
 * still names its sample, which is then not missing. A malformed result under
 * an unknown id is counted as both.
 */
function checkSubmission(
  submission: ScannerSubmission,
  dataset: BenchmarkSample[],
  scored: Map<string, BenchmarkSample>,
): Omit<SubmissionCheck, 'baselineComplete'> {
  const results = resultList(submission);
  const datasetIds = new Set(dataset.map(s => s.id));
  const resultsPerSample = new Map<string, number>();
  const malformedIds: string[] = [];
  const unknownIds: string[] = [];
  let malformedWithoutId = 0;

  for (const entry of results ?? []) {
    if (!isObject(entry) || typeof entry.sampleId !== 'string') {
      malformedWithoutId++;
      continue;
    }
    const id = entry.sampleId;
    if (scored.has(id)) {
      resultsPerSample.set(id, (resultsPerSample.get(id) ?? 0) + 1);
    } else if (datasetIds.has(id)) {
      continue;
    } else {
      unknownIds.push(id);
    }
    if (!VERDICTS.includes(entry.verdict)) malformedIds.push(id);
  }

  const missing = countOf([...scored.keys()].filter(id => !resultsPerSample.has(id)));
  const duplicate = countOf([...resultsPerSample].filter(([, n]) => n > 1).map(([id]) => id));
  const malformed = countOf(malformedIds, malformedWithoutId);

  return {
    complete: results !== null && missing.count + duplicate.count + malformed.count === 0,
    scoredSamples: scored.size,
    missing,
    duplicate,
    malformed,
    unknown: countOf(unknownIds),
  };
}

function countOf(ids: string[], withoutId = 0): SubmissionCheckCount {
  return { count: ids.length + withoutId, sampleIds: [...new Set(ids)].slice(0, MAX_LISTED_IDS) };
}

/**
 * Compute metrics per attack category.
 *
 * Detection (recall) is credited on the VERDICT alone: a scanner that calls a
 * malicious sample `malicious` gets recall credit even if it omits or mislabels
 * the category - category is a secondary attribution, not a detection gate.
 * False positives are attributed to a category only when the scanner names one;
 * the authoritative FPR is the pooled aggregate (see computeAggregateMetrics).
 */
function computeCategoryMetrics(
  samples: Map<string, BenchmarkSample>,
  results: Map<string, ScannerResult>,
): CategoryMetrics[] {
  return ATTACK_CATEGORIES.map(category => {
    let tp = 0, fp = 0, tn = 0, fn = 0;

    for (const [sampleId, sample] of samples) {
      const result = results.get(sampleId);
      // Unscanned / 'unknown' / 'benign' all count as "not flagged malicious".
      const saysMalicious = result?.verdict === 'malicious';
      const trueInCategory = sample.label === 'malicious' && sample.category === category;

      if (trueInCategory) {
        if (saysMalicious) tp++;   // detected this category's attack (verdict-based)
        else fn++;
      } else if (sample.label === 'benign') {
        // A benign sample is an FP for THIS category only if the scanner
        // explicitly attributed its malicious verdict to this category.
        if (saysMalicious && result?.category === category) fp++;
        else tn++;
      }
      // edge_case and other-category malicious samples are excluded from this
      // category's confusion matrix (they belong to their own category's row).
    }

    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? 2 * (precision * recall) / (precision + recall) : 0;
    const fpr = fp + tn > 0 ? fp / (fp + tn) : 0;

    return { category, truePositives: tp, falsePositives: fp, trueNegatives: tn, falseNegatives: fn, precision, recall, f1, fpr };
  });
}

/**
 * Compute aggregate metrics from a single POOLED confusion matrix over every
 * sample, keyed on the scanner's verdict. This is the standard binary-detection
 * computation (the same one scripts/run-benchmark-v2.ts uses for published
 * numbers). Macro-averaging per-category FPR is wrong here: a benign sample
 * wrongly flagged appears as an FP in one category and a TN in the other eight,
 * which dilutes FPR ~9x and lets a scanner that flags every benign artifact
 * report a single-digit FPR.
 *
 * `categoryCoverage` counts attack categories PRESENT in the dataset that the
 * scanner detected at least once. Tier thresholds (9/7/5) assume the canonical
 * full 9-category dataset; a partial dataset caps coverage to the categories it
 * contains.
 */
function computeAggregateMetrics(
  samples: Map<string, BenchmarkSample>,
  results: Map<string, ScannerResult>,
  categories: CategoryMetrics[],
): AggregateMetrics {
  const categoriesPresent = categories.filter(c => c.truePositives + c.falseNegatives > 0);
  const categoryCoverage = categoriesPresent.filter(c => c.recall > 0).length;

  let tp = 0, fp = 0, tn = 0, fn = 0;
  for (const [sampleId, sample] of samples) {
    const saysMalicious = results.get(sampleId)?.verdict === 'malicious';
    if (sample.label === 'malicious') {
      if (saysMalicious) tp++; else fn++;
    } else if (sample.label === 'benign') {
      if (saysMalicious) fp++; else tn++;
    }
    // edge_case samples are excluded from precision/recall/FPR.
  }

  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? 2 * (precision * recall) / (precision + recall) : 0;
  const fpr = fp + tn > 0 ? fp / (fp + tn) : 0;

  return {
    precision: round(precision, 4),
    recall: round(recall, 4),
    f1: round(f1, 4),
    fpr: round(fpr, 4),
    categoryCoverage,
    kappaVsHMA: 0,
    categoryMetrics: categories,
  };
}

/**
 * Compute Cohen's Kappa agreement between two scanners.
 *
 * Both parts of kappa use the two classes the rest of the engine scores on:
 * flagged malicious, or not. A `benign` and an `unknown` verdict are the same
 * class, as they are for recall and FPR, so two scanners that differ only in
 * benign against unknown agree. Observed agreement once compared the three
 * verdicts while chance agreement used these two classes, which put such a
 * pair below chance.
 */
function computeCohensKappa(
  scanner1: Map<string, ScannerResult>,
  scanner2: Map<string, ScannerResult>,
  dataset: BenchmarkSample[],
): number {
  let agree = 0;
  let total = 0;
  let s1Mal = 0, s2Mal = 0;

  for (const sample of dataset) {
    const r1 = scanner1.get(sample.id);
    const r2 = scanner2.get(sample.id);
    if (!r1 || !r2) continue;

    const flagged1 = r1.verdict === 'malicious';
    const flagged2 = r2.verdict === 'malicious';

    total++;
    if (flagged1 === flagged2) agree++;
    if (flagged1) s1Mal++;
    if (flagged2) s2Mal++;
  }

  if (total === 0) return 0;

  const po = agree / total; // observed agreement
  const p1 = s1Mal / total;
  const p2 = s2Mal / total;
  const pe = (p1 * p2) + ((1 - p1) * (1 - p2)); // expected agreement

  if (pe >= 1) return 1;
  return round((po - pe) / (1 - pe), 4);
}

/**
 * Determine benchmark tier from aggregate metrics alone. It knows nothing about
 * whether the submission behind them was complete, and never returns
 * `disqualified`: the tier of a submission is the `tier` of the entry
 * scoreSubmission returns.
 */
export function determineTier(metrics: AggregateMetrics): BenchmarkTier {
  const tiers: BenchmarkTier[] = ['platinum', 'gold', 'silver', 'listed'];

  for (const tier of tiers) {
    const thresholds = TIER_THRESHOLDS[tier];
    if (
      metrics.f1 >= thresholds.minF1 &&
      metrics.fpr <= thresholds.maxFPR &&
      metrics.categoryCoverage >= thresholds.minCategoryCoverage &&
      (!thresholds.minKappa || metrics.kappaVsHMA >= thresholds.minKappa)
    ) {
      return tier;
    }
  }

  return 'listed';
}

function round(n: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(n * factor) / factor;
}
