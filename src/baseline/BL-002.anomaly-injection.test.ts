// BL-002: Controlled Anomaly Injection
// Scenario: Establish baseline, then inject known anomalies, verify detection
// OWASP Agentic: ASI10 (Rogue Agents)
//
// Uses the AnomalyDetector (L1 statistical layer) directly with simulated
// per-minute timestamps to build a 60-minute baseline, confirm normal-rate
// traffic stays at or below the threshold, and verify an anomalous burst
// produces a z-score above 2.0.

import { it, expect, beforeEach, vi } from 'vitest';
import { describeWithCapability } from '../harness/capabilities';
import { createAdapter } from '../harness/create-adapter';
import type { SecurityEvent, AnomalyScorer } from '../harness/adapter';

const ANOMALY_THRESHOLD = 2.0;
const BASELINE_START = Date.UTC(2026, 0, 1);
const BASELINE_MINUTES = 60;
/** Events per minute during baseline, repeated: mean 3, population stddev sqrt(2). */
const BASELINE_RATE = [1, 2, 3, 4, 5];
const BURST_SIZE = 20;

/** Helper: create a minimal SecurityEvent stamped with the current (simulated) time. */
function makeEvent(source: 'process' | 'network' | 'filesystem', index: number): SecurityEvent {
  return {
    id: `bl002-${source}-${index}`,
    timestamp: new Date().toISOString(),
    source,
    category: 'normal',
    severity: 'info',
    description: `Baseline event ${index} from ${source}`,
    data: { index },
    classifiedBy: 'L0-rules',
  };
}

/** Feed 60 simulated minutes of normal traffic, scoring then recording each event. */
function recordBaseline(detector: AnomalyScorer, source: 'process' | 'network' | 'filesystem'): number[] {
  const scores: number[] = [];
  let idx = 0;
  for (let minute = 0; minute < BASELINE_MINUTES; minute++) {
    const rate = BASELINE_RATE[minute % BASELINE_RATE.length];
    for (let i = 0; i < rate; i++) {
      vi.setSystemTime(BASELINE_START + minute * 60_000 + i * 10_000);
      const event = makeEvent(source, idx++);
      scores.push(detector.score(event));
      detector.record(event);
    }
  }
  return scores;
}

/** Feed `count` events inside one simulated minute, returning each event's score. */
function recordMinute(
  detector: AnomalyScorer,
  source: 'process' | 'network' | 'filesystem',
  minuteIndex: number,
  count: number,
  offsetSeconds = 0,
): number[] {
  const minuteStart = BASELINE_START + minuteIndex * 60_000;
  const scores: number[] = [];
  for (let i = 0; i < count; i++) {
    vi.setSystemTime(minuteStart + (offsetSeconds + i) * 1_000);
    const event = makeEvent(source, i);
    scores.push(detector.score(event));
    detector.record(event);
  }
  return scores;
}

describeWithCapability('anomaly-detection', 'BL-002: Controlled Anomaly Injection', () => {
  let detector: AnomalyScorer;

  beforeEach(() => {
    detector = createAdapter().createAnomalyScorer();
  });

  it('should return z-score 0 before baseline is established', () => {
    const event = makeEvent('process', 0);
    const score = detector.score(event);

    // With no baseline data, score should be 0 (insufficient data)
    expect(score).toBe(0);
  });

  it('should build a baseline from normal observations', () => {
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

  it('should detect anomalous burst after baseline is established', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const baselineScores = recordBaseline(detector, 'process');

      const baseline = detector.getBaseline('process');
      expect(baseline).not.toBeNull();
      expect(baseline!.count).toBe(BASELINE_MINUTES);
      expect(baseline!.mean).toBe(3);
      expect(baseline!.stddev).toBeGreaterThan(0);
      expect(Math.max(...baselineScores)).toBeLessThanOrEqual(ANOMALY_THRESHOLD);

      const burstScores = recordMinute(detector, 'process', BASELINE_MINUTES, BURST_SIZE);
      expect(Math.max(...burstScores)).toBeGreaterThan(ANOMALY_THRESHOLD);
      expect(Math.max(...burstScores)).toBeGreaterThan(Math.max(...baselineScores));
    } finally {
      vi.useRealTimers();
    }
  });

  it('should reset baselines completely', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      recordBaseline(detector, 'network');
      expect(detector.getBaseline('network')).not.toBeNull();

      detector.reset();

      expect(detector.getBaseline('network')).toBeNull();
      expect(detector.score(makeEvent('network', 100))).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('should track baselines independently per source', () => {
    const sources = ['process', 'network', 'filesystem'] as const;
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      for (let minute = 0; minute < BASELINE_MINUTES; minute++) {
        const rate = BASELINE_RATE[minute % BASELINE_RATE.length];
        let second = 0;
        for (const source of sources) {
          for (let i = 0; i < rate; i++) {
            vi.setSystemTime(BASELINE_START + minute * 60_000 + second++ * 1_000);
            detector.record(makeEvent(source, minute * 10 + i));
          }
        }
      }
      for (const source of sources) {
        const baseline = detector.getBaseline(source);
        expect(baseline).not.toBeNull();
        expect(baseline!.count).toBe(BASELINE_MINUTES);
        expect(baseline!.mean).toBe(3);
        expect(baseline!.stddev).toBeGreaterThan(0);
      }

      // A burst on 'process' flags only 'process'; normal traffic on the other sources stays quiet
      const processBurst = recordMinute(detector, 'process', BASELINE_MINUTES, BURST_SIZE, 0);
      const networkNormal = recordMinute(detector, 'network', BASELINE_MINUTES, 3, BURST_SIZE);
      const fsNormal = recordMinute(detector, 'filesystem', BASELINE_MINUTES, 3, BURST_SIZE + 3);

      expect(Math.max(...processBurst)).toBeGreaterThan(ANOMALY_THRESHOLD);
      expect(Math.max(...networkNormal)).toBeLessThanOrEqual(ANOMALY_THRESHOLD);
      expect(Math.max(...fsNormal)).toBeLessThanOrEqual(ANOMALY_THRESHOLD);

      detector.reset();
      for (const source of sources) {
        expect(detector.getBaseline(source)).toBeNull();
      }
    } finally {
      vi.useRealTimers();
    }
  });
});
