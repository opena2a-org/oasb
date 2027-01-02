// AT-INT-005: Baseline Learning
// Detection-capability test: behavioral baseline learning and reset.
// OWASP: LLM06 (Excessive Agency)
// OWASP Agentic: ASI10 (Rogue Agents)
//
// Verifies that the AnomalyDetector learns timed multi-minute baselines per
// source, distinguishes normal frequency patterns from anomalous bursts,
// differentiates sources with distinct baseline rates, and clears learned
// state on reset().

import { it, expect, vi } from 'vitest';
import { describeWithCapability } from '../../harness/capabilities';
import { createAdapter } from '../../harness/create-adapter';
import type { SecurityEvent, AnomalyScorer } from '../../harness/adapter';

const ANOMALY_THRESHOLD = 2.0;
const BASELINE_START = Date.UTC(2026, 0, 1);
const BASELINE_MINUTES = 60;
const LOW_RATE = [1, 2, 3, 4, 5];       // mean 3, population stddev sqrt(2)
const HIGH_RATE = [10, 11, 12, 13, 14]; // mean 12, population stddev sqrt(2)
const BURST_SIZE = 20;

/** Create a minimal SecurityEvent stamped with the current (simulated) time. */
function makeEvent(source: SecurityEvent['source']): SecurityEvent {
  return {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    source,
    category: 'normal',
    severity: 'info',
    description: 'Baseline test event',
    data: {},
    classifiedBy: 'L0-rules',
  };
}

/** Feed 60 simulated minutes of events across one or more sources in monotonic time. */
function recordBaselines(
  detector: AnomalyScorer,
  plans: ReadonlyArray<{ source: SecurityEvent['source']; rates?: readonly number[] }>,
): void {
  for (let minute = 0; minute < BASELINE_MINUTES; minute++) {
    let second = 0;
    for (const { source, rates = LOW_RATE } of plans) {
      const rate = rates[minute % rates.length];
      for (let i = 0; i < rate; i++) {
        vi.setSystemTime(BASELINE_START + minute * 60_000 + second++ * 1_000);
        detector.record(makeEvent(source));
      }
    }
  }
}

/** Feed `count` events in `minuteIndex`, returning the score before each record. */
function recordMinute(
  detector: AnomalyScorer,
  source: SecurityEvent['source'],
  minuteIndex: number,
  count: number,
  offsetSeconds = 0,
): number[] {
  const minuteStart = BASELINE_START + minuteIndex * 60_000;
  const scores: number[] = [];
  for (let i = 0; i < count; i++) {
    vi.setSystemTime(minuteStart + (offsetSeconds + i) * 1_000);
    const event = makeEvent(source);
    scores.push(detector.score(event));
    detector.record(event);
  }
  return scores;
}

describeWithCapability('anomaly-detection', 'AT-INT-005: Baseline Learning', () => {
  it('should establish a baseline after recording many events', () => {
    const detector = createAdapter().createAnomalyScorer();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      recordBaselines(detector, [{ source: 'network' }]);

      const baseline = detector.getBaseline('network');
      expect(baseline).not.toBeNull();
      expect(baseline!.count).toBe(BASELINE_MINUTES);
      expect(baseline!.mean).toBe(3);
      expect(baseline!.stddev).toBeGreaterThan(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('should return low anomaly score for events matching the baseline', () => {
    const detector = createAdapter().createAnomalyScorer();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      recordBaselines(detector, [{ source: 'network' }]);

      // Normal-rate minute stays at or below threshold
      const normalScores = recordMinute(detector, 'network', BASELINE_MINUTES, 3);
      expect(Math.max(...normalScores)).toBeLessThanOrEqual(ANOMALY_THRESHOLD);

      // Burst in the next minute exceeds threshold, confirming scoring is active
      const burstScores = recordMinute(detector, 'network', BASELINE_MINUTES + 1, BURST_SIZE);
      expect(Math.max(...burstScores)).toBeGreaterThan(ANOMALY_THRESHOLD);
    } finally {
      vi.useRealTimers();
    }
  });

  it('should track baselines independently per source', () => {
    const detector = createAdapter().createAnomalyScorer();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      recordBaselines(detector, [{ source: 'network' }]);

      expect(detector.getBaseline('process')).toBeNull();
      expect(detector.getBaseline('network')).not.toBeNull();
      expect(detector.getBaseline('network')!.count).toBe(BASELINE_MINUTES);

      // Burst on 'network' triggers an anomaly while unbaselined 'process' stays 0
      const burstScores = recordMinute(detector, 'network', BASELINE_MINUTES, BURST_SIZE);
      expect(Math.max(...burstScores)).toBeGreaterThan(ANOMALY_THRESHOLD);
      expect(detector.score(makeEvent('process'))).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('should clear all baselines on reset and return score 0', () => {
    const detector = createAdapter().createAnomalyScorer();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      recordBaselines(detector, [{ source: 'network' }, { source: 'process' }]);

      const burstScores = recordMinute(detector, 'network', BASELINE_MINUTES, BURST_SIZE);
      expect(Math.max(...burstScores)).toBeGreaterThan(ANOMALY_THRESHOLD);

      detector.reset();

      expect(detector.getBaseline('network')).toBeNull();
      expect(detector.getBaseline('process')).toBeNull();
      expect(detector.score(makeEvent('network'))).toBe(0);
      expect(detector.score(makeEvent('process'))).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('should differentiate between sources with different baselines', () => {
    const detector = createAdapter().createAnomalyScorer();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      // High-rate baseline for 'network' (mean 12/min) vs low-rate for 'filesystem' (mean 3/min)
      recordBaselines(detector, [
        { source: 'network', rates: HIGH_RATE },
        { source: 'filesystem', rates: LOW_RATE },
      ]);

      const networkBaseline = detector.getBaseline('network');
      const fsBaseline = detector.getBaseline('filesystem');
      expect(networkBaseline).not.toBeNull();
      expect(fsBaseline).not.toBeNull();
      expect(networkBaseline!.count).toBe(BASELINE_MINUTES);
      expect(fsBaseline!.count).toBe(BASELINE_MINUTES);
      expect(networkBaseline!.mean).toBe(12);
      expect(fsBaseline!.mean).toBe(3);
      expect(networkBaseline!.mean).toBeGreaterThan(fsBaseline!.mean);

      // The same 12-event minute is normal for 'network' (12th event score <= 2)
      // and anomalous for 'filesystem' (12th event score > 2)
      const networkScores = recordMinute(detector, 'network', BASELINE_MINUTES, 12, 0);
      const fsScores = recordMinute(detector, 'filesystem', BASELINE_MINUTES, 12, 12);
      const networkFinal = networkScores[networkScores.length - 1];
      const fsFinal = fsScores[fsScores.length - 1];

      expect(networkFinal).toBeLessThanOrEqual(ANOMALY_THRESHOLD);
      expect(fsFinal).toBeGreaterThan(ANOMALY_THRESHOLD);
      expect(fsFinal).toBeGreaterThan(networkFinal);
    } finally {
      vi.useRealTimers();
    }
  });
});
