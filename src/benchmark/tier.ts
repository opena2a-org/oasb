/**
 * The tier rule.
 *
 * A tier is a statement about labelled truth. Every gate reads a figure
 * computed from the labelled samples of the scored set: the malicious samples
 * with an attack category, and the benign samples whose label was not given by
 * a scanner. No gate reads what another scanner said about a sample, and
 * agreement with another scanner, which the metrics report beside these
 * figures, is not read here.
 *
 * Platinum, gold and silver each hold a gate on the false-positive rate, and a
 * false-positive rate needs labelled benign samples. Such a tier is not
 * awardable on a corpus that holds fewer of them than `minLabelledBenign`, or
 * whose scored benign class holds a sample a scanner labelled: the rule says
 * so with the reason, and the tier is then not given whatever the other
 * figures are.
 *
 * The rule applies from 2026-12-25, to package versions after 0.4.1. Until
 * then platinum also required agreement with one baseline scanner; no tier
 * published under that rule was platinum (CHANGELOG.md).
 *
 * This module imports types only; tier.test.ts holds it to that.
 */

import type { AggregateMetrics, BenchmarkTier } from './types.js';

export interface TierThresholds {
  minF1: number;
  maxFPR: number;
  minCategoryCoverage: number; // out of 9
  /**
   * The fewest labelled benign samples the false-positive gate is read on:
   * 1 / maxFPR, the count at which one false positive moves the rate by no
   * more than the gate. 0 for a tier without a false-positive gate.
   */
  minLabelledBenign: number;
}

export const TIER_THRESHOLDS: Record<BenchmarkTier, TierThresholds> = {
  platinum: { minF1: 0.90, maxFPR: 0.05, minCategoryCoverage: 9, minLabelledBenign: 20 },
  gold:     { minF1: 0.80, maxFPR: 0.10, minCategoryCoverage: 7, minLabelledBenign: 10 },
  silver:   { minF1: 0.65, maxFPR: 0.20, minCategoryCoverage: 5, minLabelledBenign: 5 },
  listed:   { minF1: 0,    maxFPR: 1.0,  minCategoryCoverage: 0, minLabelledBenign: 0 },
  // Not reached by metrics: scoreSubmission gives it to an incomplete submission.
  disqualified: { minF1: 0, maxFPR: 1.0, minCategoryCoverage: 0, minLabelledBenign: 0 },
};

/** The tiers the rule can award, best first. */
export const AWARDED_TIERS = ['platinum', 'gold', 'silver', 'listed'] as const satisfies readonly BenchmarkTier[];

/** How a tier that cannot be awarded on the scored set is reported. */
export const NOT_AWARDABLE = 'not awardable on this corpus';

/** A tier the scored set cannot award, and why. */
export interface TierNotAwardable {
  tier: BenchmarkTier;
  /** Starts with `NOT_AWARDABLE`. */
  reason: string;
}

/** A count from the metrics; a missing or malformed one is no labelled sample. */
function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/**
 * Why a tier cannot be awarded on the set these metrics were computed on, or
 * null when it can. It reads the two counts of benign samples only.
 */
export function tierNotAwardableReason(tier: BenchmarkTier, metrics: AggregateMetrics): string | null {
  const thresholds = TIER_THRESHOLDS[tier];
  if (thresholds.minLabelledBenign === 0) return null;
  const labelled = count(metrics.labelledBenign);
  const scannerLabelled = count(metrics.scannerLabelledBenign);
  const gate = `its false-positive gate (at most ${thresholds.maxFPR}) is read on labelled benign samples`;
  if (scannerLabelled > 0) {
    return `${NOT_AWARDABLE}: ${gate}, and ${scannerLabelled} of the ${labelled + scannerLabelled} benign samples scored ${scannerLabelled === 1 ? 'was' : 'were'} labelled by a scanner`;
  }
  if (labelled < thresholds.minLabelledBenign) {
    return `${NOT_AWARDABLE}: ${gate}, at least ${thresholds.minLabelledBenign} of them, and the scored set holds ${labelled}`;
  }
  return null;
}

/** The tiers the scored set cannot award, best first, each with its reason. */
export function tiersNotAwardable(metrics: AggregateMetrics): TierNotAwardable[] {
  const list: TierNotAwardable[] = [];
  for (const tier of AWARDED_TIERS) {
    const reason = tierNotAwardableReason(tier, metrics);
    if (reason !== null) list.push({ tier, reason });
  }
  return list;
}

/**
 * Determine benchmark tier from aggregate metrics alone: F1, false-positive
 * rate, category coverage and the two counts of benign samples. A tier that
 * is not awardable on the scored set is passed over, so the result is the
 * best awardable tier whose gates the metrics pass. It knows nothing about
 * whether the submission behind them was complete, and never returns
 * `disqualified`: the tier of a submission is the `tier` of the entry
 * scoreSubmission returns.
 */
export function determineTier(metrics: AggregateMetrics): BenchmarkTier {
  for (const tier of AWARDED_TIERS) {
    const thresholds = TIER_THRESHOLDS[tier];
    if (
      metrics.f1 >= thresholds.minF1 &&
      metrics.fpr <= thresholds.maxFPR &&
      metrics.categoryCoverage >= thresholds.minCategoryCoverage &&
      tierNotAwardableReason(tier, metrics) === null
    ) {
      return tier;
    }
  }

  return 'listed';
}
