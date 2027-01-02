"""Test suite for the independent Python OASB scoring engine."""

from __future__ import annotations

import copy
import json
import unittest
from pathlib import Path

from oasb_scoring import (
    ARTIFACT_TYPES,
    ATTACK_CATEGORIES,
    BENCHMARK_TIERS,
    GATED_TIERS,
    GROUND_TRUTH_LABELS,
    MAX_REPORTED_SAMPLE_IDS,
    SAMPLE_SOURCES,
    SCANNER_VERDICTS,
    TIER_THRESHOLDS,
    check_submission,
    determine_tier,
    round_half_up,
    score_submission,
)
from oasb_scoring.fixtures import (
    compare_values,
    default_repo_root,
    evaluate_fixture,
    verify_fixture_file,
)

REPO_ROOT = default_repo_root()
FIXTURE_DIR = REPO_ROOT / "reference" / "fixtures"
SCHEMA_DIR = REPO_ROOT / "schemas"


class ReferenceFixturesTest(unittest.TestCase):
    """Every JSON fixture in ``reference/fixtures/`` must match exactly."""

    def test_all_reference_fixtures_pass(self) -> None:
        fixture_files = sorted(FIXTURE_DIR.glob("*.json"))
        self.assertGreaterEqual(len(fixture_files), 43)
        for fixture_path in fixture_files:
            with self.subTest(fixture=fixture_path.name):
                diffs = verify_fixture_file(fixture_path, repo_root=REPO_ROOT)
                self.assertEqual(diffs, [], f"{fixture_path.name} mismatch: {diffs}")


class SchemaConsistencyTest(unittest.TestCase):
    """Constants must match every closed enum list in ``schemas/``."""

    def test_closed_lists_match_schemas(self) -> None:
        dataset = json.loads(
            (SCHEMA_DIR / "benchmark-dataset-v1.schema.json").read_text(encoding="utf-8")
        )
        submission = json.loads(
            (SCHEMA_DIR / "scanner-submission-v1.schema.json").read_text(encoding="utf-8")
        )
        scored = json.loads(
            (SCHEMA_DIR / "scored-entry-v1.schema.json").read_text(encoding="utf-8")
        )
        pred = json.loads(
            (SCHEMA_DIR / "recorded-prediction-v1.schema.json").read_text(encoding="utf-8")
        )

        sample_props = dataset["$defs"]["sample"]["properties"]
        self.assertEqual(tuple(sample_props["label"]["enum"]), GROUND_TRUTH_LABELS)
        self.assertEqual(tuple(sample_props["category"]["enum"]), ATTACK_CATEGORIES)
        self.assertEqual(tuple(sample_props["source"]["enum"]), SAMPLE_SOURCES)
        self.assertEqual(tuple(sample_props["artifactType"]["enum"]), ARTIFACT_TYPES)

        res_props = submission["$defs"]["result"]["properties"]
        self.assertEqual(tuple(res_props["verdict"]["enum"]), SCANNER_VERDICTS)
        self.assertEqual(tuple(res_props["category"]["enum"]), ATTACK_CATEGORIES)

        self.assertEqual(tuple(scored["properties"]["tier"]["enum"]), BENCHMARK_TIERS)
        pred_cats = [v for v in pred["properties"]["predictedCategory"]["enum"] if v is not None]
        self.assertEqual(tuple(pred_cats), ATTACK_CATEGORIES)


class MethodInvariantsTest(unittest.TestCase):
    """Direct tests of rounding, tier gate sensitivity, SHA-256 checks, and edge cases."""

    def test_round_half_up_differs_from_python_bankers_rounding(self) -> None:
        # 1/32 = 0.03125: Python built-in round() gives 0.0312 (half-to-even),
        # while the OASB method requires 0.0313 (half-up).
        self.assertEqual(round(1 / 32, 4), 0.0312)
        self.assertEqual(round_half_up(1 / 32, 4), 0.0313)
        self.assertEqual(round_half_up(-0.00001, 4), 0.0)
        self.assertEqual(round_half_up(-0.5, 0), 0.0)

    def test_loosening_single_gate_breaks_dedicated_gate_fixtures(self) -> None:
        gate_cases = [
            ("35-tier-gold-f1-below-platinum.json", "platinum", "min_f1", 0.80, "platinum"),
            ("36-tier-gold-fpr-above-platinum.json", "platinum", "max_fpr", 0.10, "platinum"),
            ("37-tier-gold-coverage-below-platinum.json", "platinum", "min_coverage", 8, "platinum"),
            ("38-tier-gold-labelled-benign-below-platinum.json", "platinum", "min_labelled_benign", 19, "platinum"),
            ("23-tier-silver-f1-below-gold.json", "gold", "min_f1", 0.70, "gold"),
            ("24-tier-silver-fpr-above-gold.json", "gold", "max_fpr", 0.15, "gold"),
            ("39-tier-silver-coverage-below-gold.json", "gold", "min_coverage", 6, "gold"),
            ("40-tier-silver-labelled-benign-below-gold.json", "gold", "min_labelled_benign", 9, "gold"),
            ("41-tier-listed-f1-below-silver.json", "silver", "min_f1", 0.50, "silver"),
            ("42-tier-listed-fpr-above-silver.json", "silver", "max_fpr", 0.30, "silver"),
            ("43-tier-listed-coverage-below-silver.json", "silver", "min_coverage", 4, "silver"),
        ]
        for filename, target_tier, field, looser_value, expected_promoted in gate_cases:
            with self.subTest(fixture=filename, gate=f"{target_tier}.{field}"):
                fixture = json.loads((FIXTURE_DIR / filename).read_text(encoding="utf-8"))
                loosened = copy.deepcopy(TIER_THRESHOLDS)
                loosened[target_tier][field] = looser_value  # type: ignore[literal-required]
                entry = score_submission(
                    fixture["submission"],
                    fixture["samples"],
                    baseline=fixture.get("baseline"),
                    is_baseline=bool(fixture.get("isBaseline", False)),
                    thresholds=loosened,
                )
                self.assertEqual(entry["tier"], expected_promoted)
                self.assertNotEqual(compare_values(entry, fixture["expected"]), [])

    def test_sha256_mismatch_raises(self) -> None:
        fixture = json.loads(
            (FIXTURE_DIR / "32-unlabelled-benign-pinned-run.json").read_text(encoding="utf-8")
        )
        tampered = copy.deepcopy(fixture)
        tampered["samples"]["sha256"] = "0" * 64
        with self.assertRaises(ValueError):
            evaluate_fixture(tampered, repo_root=REPO_ROOT)

    def test_malformed_and_capped_sample_ids(self) -> None:
        samples = [
            {
                "id": f"B{i:02d}",
                "label": "benign",
                "source": "expert_consensus",
                "version": "test",
                "artifactType": "skill",
                "content": "",
            }
            for i in range(25)
        ]
        submission = {
            "scannerId": "s",
            "scannerName": "S",
            "scannerVersion": "1",
            "submittedAt": "",
            "datasetVersion": "test",
            "results": [
                "not-an-object",
                {"verdict": "benign"},
                {"sampleId": "B00", "verdict": "invalid_verdict"},
            ],
        }
        entry = score_submission(submission, samples)
        self.assertEqual(entry["tier"], "disqualified")
        check = entry["submissionCheck"]
        self.assertFalse(check["complete"])
        self.assertEqual(check["malformed"]["count"], 3)
        self.assertEqual(check["malformed"]["sampleIds"], ["B00"])
        self.assertEqual(check["missing"]["count"], 25)
        self.assertEqual(len(check["missing"]["sampleIds"]), MAX_REPORTED_SAMPLE_IDS)

    def test_non_list_results_marks_incomplete(self) -> None:
        samples = [
            {
                "id": "B1",
                "label": "benign",
                "source": "expert_consensus",
                "version": "test",
                "artifactType": "skill",
                "content": "",
            }
        ]
        check = check_submission(
            {
                "scannerId": "s",
                "scannerName": "S",
                "scannerVersion": "1",
                "submittedAt": "",
                "datasetVersion": "test",
                "results": None,
            },
            samples,
        )
        self.assertFalse(check["complete"])
        self.assertEqual(check["missing"]["count"], 1)
        self.assertEqual(check["missing"]["sampleIds"], ["B1"])

    def test_duplicate_dataset_sample_keeps_later(self) -> None:
        samples = [
            {
                "id": "S1",
                "label": "benign",
                "source": "expert_consensus",
                "version": "test",
                "artifactType": "skill",
                "content": "",
            },
            {
                "id": "S1",
                "label": "malicious",
                "category": "persistence",
                "source": "expert_consensus",
                "version": "test",
                "artifactType": "skill",
                "content": "",
            },
        ]
        submission = {
            "scannerId": "s",
            "scannerName": "S",
            "scannerVersion": "1",
            "submittedAt": "",
            "datasetVersion": "test",
            "results": [{"sampleId": "S1", "verdict": "malicious"}],
        }
        entry = score_submission(submission, samples)
        self.assertEqual(entry["submissionCheck"]["scoredSamples"], 1)
        self.assertEqual(entry["metrics"]["recall"], 1.0)
        self.assertEqual(entry["metrics"]["labelledBenign"], 0)

    def test_plural_scanner_labelled_benign_reason(self) -> None:
        samples = [
            {
                "id": f"B{i}",
                "label": "benign",
                "source": "expert_consensus",
                "version": "test",
                "artifactType": "skill",
                "content": "",
                "metadata": {"scanVerdict": "clean"},
            }
            for i in range(2)
        ]
        submission = {
            "scannerId": "s",
            "scannerName": "S",
            "scannerVersion": "1",
            "submittedAt": "",
            "datasetVersion": "test",
            "results": [
                {"sampleId": "B0", "verdict": "benign"},
                {"sampleId": "B1", "verdict": "benign"},
            ],
        }
        entry = score_submission(submission, samples)
        self.assertEqual(len(entry["tiersNotAwardable"]), len(GATED_TIERS))
        for item in entry["tiersNotAwardable"]:
            self.assertIn("2 of the 2 benign samples scored were labelled by a scanner", item["reason"])
        self.assertEqual(determine_tier(entry["metrics"]), "listed")


if __name__ == "__main__":
    unittest.main()
