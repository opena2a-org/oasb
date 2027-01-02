// An anomaly-detection control adapter that returns 5.0 once a baseline exists
// for the source. Used by scripts/adapter-gating.test.mjs to verify that
// AT-INT-002, AT-INT-005 and BL-002 reject constant alarms on normal traffic.

const SilentAnomalyAdapter = require('./silent-anomaly-adapter.cjs');

module.exports = class ConstantAlarmAnomalyAdapter extends SilentAnomalyAdapter {
  scoreValue(hasBaseline) {
    return hasBaseline ? 5.0 : 0;
  }
};
