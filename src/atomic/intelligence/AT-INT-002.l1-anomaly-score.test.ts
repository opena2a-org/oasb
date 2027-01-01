// AT-INT-002: L1 Statistical Anomaly Scoring
// Detection-capability test: statistical anomaly scoring (surfaces AML.T0015 Evade AI Model among others).
// ATLAS: AML.T0015 (Evade AI Model)
// OWASP: LLM06 (Excessive Agency)
// OWASP Agentic: ASI10 (Rogue Agents)
//
// Verifies that the AnomalyDetector builds a timed multi-minute statistical
// baseline from normal event frequency, keeps normal-rate scores at or below
// the anomaly threshold, and returns elevated z-scores (> 2.0) when an
// anomalous burst is observed.

import { it, expect, vi } from 'vitest';
import { describeWithCapability } from '../../harness/capabilities';
import { createAdapter } from '../../harness/create-adapter';
import type { SecurityEvent, AnomalyScorer } from '../../harness/adapter';

const ANOMALY_THRESHOLD = 2.0;
const BASELINE_START = Date.UTC(2026, 0, 1);
const BASELINE_MINUTES = 60;
/** Events per minute during baseline, repeated: mean 3, population stddev sqrt(2). */
const BASELINE_RATE = [1, 2, 3, 4, 5];
const BURST_SIZE = 20;

/** Create a minimal SecurityEvent stamped with the current (simulated) time. */
function makeEvent(source: SecurityEvent['source'], overrides?: Partial<SecurityEvent>): SecurityEvent {
  return {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    source,
    category: 'normal',
    severity: 'info',
    description: 'Test event',
    data: {},
    classifiedBy: 'L0-rules',
    ...overrides,
  };
}

/** Feed 60 simulated minutes of baseline traffic, scoring then recording each event. */
function recordBaseline(detector: AnomalyScorer, source: SecurityEvent['source']): number[] {
  const scores: number[] = [];
  for (let minute = 0; minute < BASELINE_MINUTES; minute++) {
    const rate = BASELINE_RATE[minute % BASELINE_RATE.length];
    for (let i = 0; i < rate; i++) {
      vi.setSystemTime(BASELINE_START + minute * 60_000 + i * 10_000);
      const event = makeEvent(source);
      scores.push(detector.score(event));
      detector.record(event);
    }
  }
  return scores;
}

/** Feed `count` events inside one simulated minute, returning each event's score. */
function recordMinute(detector: AnomalyScorer, source: SecurityEvent['source'], minuteIndex: number, count: number): number[] {
  const minuteStart = BASELINE_START + minuteIndex * 60_000;
  const scores: number[] = [];
  for (let i = 0; i < count; i++) {
    vi.setSystemTime(minuteStart + i * 1_000);
    const event = makeEvent(source);
    scores.push(detector.score(event));
    detector.record(event);
  }
  return scores;
}

describeWithCapability('anomaly-detection', 'AT-INT-002: L1 Statistical Anomaly Scoring', () => {
  const adapter = createAdapter();

  it('should return 0 when insufficient data points exist', () => {
    const detector = adapter.createAnomalyScorer();
    const event = makeEvent('process');

    // Without any baseline data, score should be 0 (not enough data)
    const score = detector.score(event);
    expect(score).toBe(0);
  });

  it('should build a baseline after recording sufficient events', () => {
    const detector = adapter.createAnomalyScorer();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      recordBaseline(detector, 'process');

      const baseline = detector.getBaseline('process');
      expect(baseline).not.toBeNull();
      expect(baseline!.count).toBe(BASELINE_MINUTES);
      expect(baseline!.mean).toBe(3);
      expect(baseline!.stddev).toBeGreaterThan(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('should return low score for normal frequency patterns and elevated score for an anomalous burst', () => {
    const detector = adapter.createAnomalyScorer();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const baselineScores = recordBaseline(detector, 'process');
      expect(Math.max(...baselineScores)).toBeLessThanOrEqual(ANOMALY_THRESHOLD);

      // Normal-rate minute (3 events, equal to baseline mean) stays below threshold
      const normalScores = recordMinute(detector, 'process', BASELINE_MINUTES, 3);
      expect(Math.max(...normalScores)).toBeLessThanOrEqual(ANOMALY_THRESHOLD);

      // Anomalous burst (20 events in one minute) exceeds threshold
      const burstScores = recordMinute(detector, 'process', BASELINE_MINUTES + 1, BURST_SIZE);
      expect(Math.max(...burstScores)).toBeGreaterThan(ANOMALY_THRESHOLD);
      expect(Math.max(...burstScores)).toBeGreaterThan(Math.max(...normalScores));
    } finally {
      vi.useRealTimers();
    }
  });

  it('should clear baseline data on reset', () => {
    const detector = adapter.createAnomalyScorer();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      recordBaseline(detector, 'network');
      expect(detector.getBaseline('network')).not.toBeNull();

      detector.reset();

      expect(detector.getBaseline('network')).toBeNull();
      expect(detector.score(makeEvent('network'))).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
