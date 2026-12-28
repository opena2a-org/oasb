"""Clean-room Python reference implementation of the OASB scoring engine.

Implemented solely from the JSON Schemas in ``schemas/`` and the reference
fixtures in ``reference/fixtures/``, without consulting the TypeScript engine
in ``src/benchmark/``.
"""

from .constants import (
    ARTIFACT_TYPES,
    ATTACK_CATEGORIES,
    BENCHMARK_TIERS,
    GATED_TIERS,
    GROUND_TRUTH_LABELS,
    MAX_REPORTED_SAMPLE_IDS,
    SAMPLE_SOURCES,
    SCANNER_VERDICTS,
    TIER_THRESHOLDS,
)
from .engine import (
    check_submission,
    check_tiers_awardable,
    determine_tier,
    is_scanner_labelled_benign,
    is_scored_sample,
    round_half_up,
    score_submission,
    score_unlabelled_benign,
)

__all__ = [
    "ARTIFACT_TYPES",
    "ATTACK_CATEGORIES",
    "BENCHMARK_TIERS",
    "GATED_TIERS",
    "GROUND_TRUTH_LABELS",
    "MAX_REPORTED_SAMPLE_IDS",
    "SAMPLE_SOURCES",
    "SCANNER_VERDICTS",
    "TIER_THRESHOLDS",
    "check_submission",
    "check_tiers_awardable",
    "determine_tier",
    "is_scanner_labelled_benign",
    "is_scored_sample",
    "round_half_up",
    "score_submission",
    "score_unlabelled_benign",
]
