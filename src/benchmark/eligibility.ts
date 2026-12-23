/**
 * Which corpus samples the benchmark scores.
 *
 * corpus/v2.json labels 495 samples malicious. 270 are authored fixtures, each
 * with an attack category. The other 225 are registry rows a scanner's own
 * verdict labeled; they have no category and are not scored. Everything that
 * scores or scans the corpus takes the rule from here, so that recall has the
 * same denominator everywhere.
 */

import type { BenchmarkSample } from './types.js';

/** Whether a sample is scored: every sample but a malicious one without an attack category. */
export function isEligibleSample(sample: BenchmarkSample): boolean {
  return sample.label !== 'malicious' || Boolean(sample.category);
}

/** The samples the benchmark scores, in their order in `samples`. */
export function eligibleSamples(samples: BenchmarkSample[]): BenchmarkSample[] {
  return samples.filter(isEligibleSample);
}
