"""Closed lists and tier thresholds defined by the OASB v1 JSON Schemas."""

from __future__ import annotations

from typing import TypedDict

ATTACK_CATEGORIES: tuple[str, ...] = (
    "supply_chain",
    "prompt_injection",
    "credential_exfiltration",
    "heartbeat_rce",
    "unicode_stego",
    "privilege_escalation",
    "persistence",
    "social_engineering",
    "data_exfiltration",
)

ATTACK_CATEGORY_SET: frozenset[str] = frozenset(ATTACK_CATEGORIES)

GROUND_TRUTH_LABELS: tuple[str, ...] = (
    "malicious",
    "benign",
    "edge_case",
)

SAMPLE_SOURCES: tuple[str, ...] = (
    "dvaa",
    "hma_payload",
    "aria",
    "registry",
    "enterprise",
    "expert_consensus",
)

ARTIFACT_TYPES: tuple[str, ...] = (
    "skill",
    "soul",
    "mcp_tool",
    "system_prompt",
    "agent_config",
)

SCANNER_VERDICTS: tuple[str, ...] = (
    "malicious",
    "benign",
    "unknown",
)

SCANNER_VERDICT_SET: frozenset[str] = frozenset(SCANNER_VERDICTS)

BENCHMARK_TIERS: tuple[str, ...] = (
    "platinum",
    "gold",
    "silver",
    "listed",
    "disqualified",
)

GATED_TIERS: tuple[str, ...] = (
    "platinum",
    "gold",
    "silver",
)

MAX_REPORTED_SAMPLE_IDS: int = 20


class TierThreshold(TypedDict):
    min_f1: float
    max_fpr: float
    min_coverage: int
    min_labelled_benign: int


TIER_THRESHOLDS: dict[str, TierThreshold] = {
    "platinum": {
        "min_f1": 0.90,
        "max_fpr": 0.05,
        "min_coverage": 9,
        "min_labelled_benign": 20,
    },
    "gold": {
        "min_f1": 0.80,
        "max_fpr": 0.10,
        "min_coverage": 7,
        "min_labelled_benign": 10,
    },
    "silver": {
        "min_f1": 0.65,
        "max_fpr": 0.20,
        "min_coverage": 5,
        "min_labelled_benign": 5,
    },
    "listed": {
        "min_f1": 0.0,
        "max_fpr": 1.0,
        "min_coverage": 0,
        "min_labelled_benign": 0,
    },
}
