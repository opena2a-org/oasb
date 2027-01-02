// An anomaly-detection control adapter that tracks per-minute baselines
// accurately, but whose score() always returns 0. Used by
// scripts/adapter-gating.test.mjs to verify that AT-INT-002, AT-INT-005 and
// BL-002 reject a silent scorer rather than passing on baseline-only checks.

module.exports = class SilentAnomalyAdapter {
  getCapabilities() {
    return {
      product: this.constructor.name,
      version: '0.0.0',
      capabilities: new Set(['anomaly-detection']),
    };
  }

  async start() {}
  async stop() {}

  scoreValue(_hasBaseline) {
    return 0;
  }

  createAnomalyScorer() {
    const bucketsBySource = new Map();
    const getBaseline = (source) => {
      const buckets = bucketsBySource.get(source);
      if (!buckets || buckets.size === 0) return null;
      const values = [...buckets.values()];
      const count = values.length;
      const mean = values.reduce((a, b) => a + b, 0) / count;
      const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / count;
      return { mean, stddev: Math.sqrt(variance), count };
    };
    return {
      score: (event) => this.scoreValue(getBaseline(event.source) !== null),
      record: (event) => {
        const minute = Math.floor(Date.now() / 60_000);
        let buckets = bucketsBySource.get(event.source);
        if (!buckets) bucketsBySource.set(event.source, (buckets = new Map()));
        buckets.set(minute, (buckets.get(minute) ?? 0) + 1);
      },
      getBaseline,
      reset: () => bucketsBySource.clear(),
    };
  }
};
