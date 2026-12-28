"""Independent Python implementation of the OASB v1 scoring engine.

Every rule implemented here is derived from the JSON Schemas in ``schemas/``
and the specification in ``reference/README.md``.
"""

from __future__ import annotations

import math
from typing import Any, Mapping, Sequence

from .constants import (
    ATTACK_CATEGORIES,
    ATTACK_CATEGORY_SET,
    GATED_TIERS,
    MAX_REPORTED_SAMPLE_IDS,
    SCANNER_VERDICT_SET,
    TIER_THRESHOLDS,
    TierThreshold,
)


def round_half_up(value: float, decimals: int = 4) -> float:
    """Round a number to ``decimals`` places with ties (0.5) rounded upward.

    Matches ``round(n * 10**decimals) / 10**decimals`` with half going toward
    positive infinity (as required by fixture ``14-rounding-half-up.json``),
    normalizing negative zero to ``0.0``.
    """
    factor = 10**decimals
    rounded = math.floor(value * factor + 0.5) / factor
    return 0.0 if rounded == 0.0 else rounded


def is_scored_sample(sample: Mapping[str, Any]) -> bool:
    """Return True if a dataset sample is scored by the engine.

    Every sample is scored except a malicious sample without a valid attack
    category.
    """
    if sample.get("label") == "malicious":
        category = sample.get("category")
        return isinstance(category, str) and category in ATTACK_CATEGORY_SET
    return True


def is_scanner_labelled_benign(sample: Mapping[str, Any]) -> bool:
    """Return True if a benign sample's label came from a scanner verdict.

    Per ``benchmark-dataset-v1.schema.json`` and ``scored-entry-v1.schema.json``,
    a benign sample is scanner-labelled when ``metadata.scanVerdict`` is present
    and not ``None``.
    """
    if sample.get("label") != "benign":
        return False
    metadata = sample.get("metadata")
    return isinstance(metadata, Mapping) and metadata.get("scanVerdict") is not None


def _dedupe_samples(samples: Sequence[Mapping[str, Any]]) -> dict[str, Mapping[str, Any]]:
    """Index samples by id, keeping the later entry when an id repeats."""
    by_id: dict[str, Mapping[str, Any]] = {}
    for sample in samples:
        by_id[sample["id"]] = sample
    return by_id


def _record_id(ids: list[str], seen: set[str], sample_id: str) -> None:
    if sample_id not in seen:
        seen.add(sample_id)
        if len(ids) < MAX_REPORTED_SAMPLE_IDS:
            ids.append(sample_id)


def _inspect_submission(
    submission: Mapping[str, Any],
    all_by_id: Mapping[str, Mapping[str, Any]],
    scored_samples: Sequence[Mapping[str, Any]],
) -> tuple[dict[str, Any], dict[str, Mapping[str, Any]]]:
    """Validate a submission against scored samples and build its result map."""
    scored_ids = {s["id"] for s in scored_samples}
    results = submission.get("results")

    result_map: dict[str, Mapping[str, Any]] = {}
    duplicate_count = 0
    duplicate_ids: list[str] = []
    duplicate_seen: set[str] = set()

    malformed_count = 0
    malformed_ids: list[str] = []
    malformed_seen: set[str] = set()

    unknown_count = 0
    unknown_ids: list[str] = []
    unknown_seen: set[str] = set()

    results_is_list = isinstance(results, list)
    if results_is_list:
        for item in results:
            if not isinstance(item, Mapping):
                malformed_count += 1
                continue
            sample_id = item.get("sampleId")
            verdict = item.get("verdict")
            if not isinstance(sample_id, str) or not sample_id:
                malformed_count += 1
                continue
            if not isinstance(verdict, str) or verdict not in SCANNER_VERDICT_SET:
                malformed_count += 1
                _record_id(malformed_ids, malformed_seen, sample_id)
                continue

            if sample_id not in all_by_id:
                unknown_count += 1
                _record_id(unknown_ids, unknown_seen, sample_id)
                continue

            if sample_id not in scored_ids:
                # Sample is in the dataset but not scored (e.g. uncategorised malicious).
                continue

            if sample_id in result_map:
                if sample_id not in duplicate_seen:
                    duplicate_count += 1
                    _record_id(duplicate_ids, duplicate_seen, sample_id)
            result_map[sample_id] = item

    missing_count = 0
    missing_ids: list[str] = []
    for sample in scored_samples:
        sid = sample["id"]
        if sid not in result_map:
            missing_count += 1
            if len(missing_ids) < MAX_REPORTED_SAMPLE_IDS:
                missing_ids.append(sid)

    complete = (
        results_is_list
        and missing_count == 0
        and duplicate_count == 0
        and malformed_count == 0
    )

    check = {
        "complete": complete,
        "scoredSamples": len(scored_samples),
        "missing": {"count": missing_count, "sampleIds": missing_ids},
        "duplicate": {"count": duplicate_count, "sampleIds": duplicate_ids},
        "malformed": {"count": malformed_count, "sampleIds": malformed_ids},
        "unknown": {"count": unknown_count, "sampleIds": unknown_ids},
        "baselineComplete": None,
    }
    return check, result_map


def check_submission(
    submission: Mapping[str, Any],
    samples: Sequence[Mapping[str, Any]],
) -> dict[str, Any]:
    """Check a submission's results against a dataset's samples."""
    all_by_id = _dedupe_samples(samples)
    scored_samples = [s for s in all_by_id.values() if is_scored_sample(s)]
    check, _ = _inspect_submission(submission, all_by_id, scored_samples)
    return check


def check_tiers_awardable(
    labelled_benign: int,
    scanner_labelled_benign: int,
    thresholds: Mapping[str, TierThreshold] = TIER_THRESHOLDS,
) -> list[dict[str, str]]:
    """Return the gated tiers that cannot be awarded on this corpus, best first."""
    total_benign = labelled_benign + scanner_labelled_benign
    not_awardable: list[dict[str, str]] = []
    for tier in GATED_TIERS:
        gate = thresholds[tier]
        max_fpr = gate["max_fpr"]
        min_benign = gate["min_labelled_benign"]
        if scanner_labelled_benign > 0:
            verb = "was" if scanner_labelled_benign == 1 else "were"
            reason = (
                f"not awardable on this corpus: its false-positive gate "
                f"(at most {max_fpr}) is read on labelled benign samples, "
                f"and {scanner_labelled_benign} of the {total_benign} benign "
                f"samples scored {verb} labelled by a scanner"
            )
            not_awardable.append({"tier": tier, "reason": reason})
        elif labelled_benign < min_benign:
            reason = (
                f"not awardable on this corpus: its false-positive gate "
                f"(at most {max_fpr}) is read on labelled benign samples, "
                f"at least {min_benign} of them, and the scored set holds "
                f"{labelled_benign}"
            )
            not_awardable.append({"tier": tier, "reason": reason})
    return not_awardable


def determine_tier(
    metrics: Mapping[str, Any],
    *,
    complete: bool = True,
    thresholds: Mapping[str, TierThreshold] = TIER_THRESHOLDS,
) -> str:
    """Determine the benchmark tier from rounded aggregate metrics."""
    if not complete:
        return "disqualified"

    f1 = metrics["f1"]
    fpr = metrics["fpr"]
    coverage = metrics["categoryCoverage"]
    labelled_benign = metrics["labelledBenign"]
    scanner_labelled_benign = metrics["scannerLabelledBenign"]

    for tier in GATED_TIERS:
        gate = thresholds[tier]
        if (
            scanner_labelled_benign == 0
            and labelled_benign >= gate["min_labelled_benign"]
            and f1 >= gate["min_f1"]
            and fpr <= gate["max_fpr"]
            and coverage >= gate["min_coverage"]
        ):
            return tier
    return "listed"


def _compute_cohens_kappa(
    scored_samples: Sequence[Mapping[str, Any]],
    sub_map: Mapping[str, Mapping[str, Any]],
    base_map: Mapping[str, Mapping[str, Any]],
) -> float:
    """Compute binary Cohen's kappa over scored samples held by both submissions."""
    n = 0
    agree = 0
    sub_flagged = 0
    base_flagged = 0
    for sample in scored_samples:
        sid = sample["id"]
        if sid not in sub_map or sid not in base_map:
            continue
        n += 1
        a = sub_map[sid].get("verdict") == "malicious"
        b = base_map[sid].get("verdict") == "malicious"
        if a == b:
            agree += 1
        if a:
            sub_flagged += 1
        if b:
            base_flagged += 1

    if n == 0:
        return 0.0

    po = agree / n
    pa = sub_flagged / n
    pb = base_flagged / n
    pe = pa * pb + (1.0 - pa) * (1.0 - pb)
    if pe == 1.0:
        return 1.0
    return round_half_up((po - pe) / (1.0 - pe), 4)


def score_submission(
    submission: Mapping[str, Any],
    samples: Sequence[Mapping[str, Any]],
    baseline: Mapping[str, Any] | None = None,
    is_baseline: bool = False,
    *,
    thresholds: Mapping[str, TierThreshold] = TIER_THRESHOLDS,
) -> dict[str, Any]:
    """Score a scanner submission against dataset samples.

    Returns a dictionary conforming to ``scored-entry-v1.schema.json``.
    """
    all_by_id = _dedupe_samples(samples)
    scored_samples = [s for s in all_by_id.values() if is_scored_sample(s)]
    submission_check, result_map = _inspect_submission(
        submission, all_by_id, scored_samples
    )

    tp = 0
    fp = 0
    tn = 0
    fn = 0
    labelled_benign = 0
    scanner_labelled_benign = 0

    cat_tp = {cat: 0 for cat in ATTACK_CATEGORIES}
    cat_fp = {cat: 0 for cat in ATTACK_CATEGORIES}
    cat_fn = {cat: 0 for cat in ATTACK_CATEGORIES}

    for sample in scored_samples:
        label = sample.get("label")
        res = result_map.get(sample["id"])
        flagged = res is not None and res.get("verdict") == "malicious"

        if label == "malicious":
            category = sample["category"]
            if flagged:
                tp += 1
                cat_tp[category] += 1
            else:
                fn += 1
                cat_fn[category] += 1
        elif label == "benign":
            if is_scanner_labelled_benign(sample):
                scanner_labelled_benign += 1
            else:
                labelled_benign += 1

            if flagged:
                fp += 1
                pred_cat = res.get("category") if res is not None else None
                if isinstance(pred_cat, str) and pred_cat in ATTACK_CATEGORY_SET:
                    cat_fp[pred_cat] += 1
            else:
                tn += 1
        # edge_case samples do not enter precision, recall, F1 or FPR.

    total_benign = labelled_benign + scanner_labelled_benign

    precision_raw = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall_raw = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1_raw = (
        2.0 * (precision_raw * recall_raw) / (precision_raw + recall_raw)
        if (precision_raw + recall_raw) > 0
        else 0.0
    )
    fpr_raw = fp / (fp + tn) if (fp + tn) > 0 else 0.0

    category_metrics: list[dict[str, Any]] = []
    category_coverage = 0
    for cat in ATTACK_CATEGORIES:
        c_tp = cat_tp[cat]
        c_fp = cat_fp[cat]
        c_fn = cat_fn[cat]
        c_tn = total_benign - c_fp
        if c_tp > 0:
            category_coverage += 1

        c_prec = c_tp / (c_tp + c_fp) if (c_tp + c_fp) > 0 else 0.0
        c_rec = c_tp / (c_tp + c_fn) if (c_tp + c_fn) > 0 else 0.0
        c_f1 = 2.0 * (c_prec * c_rec) / (c_prec + c_rec) if (c_prec + c_rec) > 0 else 0.0
        c_fpr = c_fp / (c_fp + c_tn) if (c_fp + c_tn) > 0 else 0.0
        category_metrics.append(
            {
                "category": cat,
                "truePositives": c_tp,
                "falsePositives": c_fp,
                "trueNegatives": c_tn,
                "falseNegatives": c_fn,
                "precision": c_prec,
                "recall": c_rec,
                "f1": c_f1,
                "fpr": c_fpr,
            }
        )

    if is_baseline:
        kappa = 1.0
        submission_check["baselineComplete"] = submission_check["complete"]
    elif baseline is None:
        kappa = 0.0
        submission_check["baselineComplete"] = None
    else:
        base_check, base_map = _inspect_submission(baseline, all_by_id, scored_samples)
        submission_check["baselineComplete"] = base_check["complete"]
        if base_check["complete"]:
            kappa = _compute_cohens_kappa(scored_samples, result_map, base_map)
        else:
            kappa = 0.0

    metrics = {
        "precision": round_half_up(precision_raw, 4),
        "recall": round_half_up(recall_raw, 4),
        "f1": round_half_up(f1_raw, 4),
        "fpr": round_half_up(fpr_raw, 4),
        "categoryCoverage": category_coverage,
        "labelledBenign": labelled_benign,
        "scannerLabelledBenign": scanner_labelled_benign,
        "kappaVsHMA": kappa,
        "categoryMetrics": category_metrics,
    }

    tiers_not_awardable = check_tiers_awardable(
        labelled_benign, scanner_labelled_benign, thresholds=thresholds
    )
    tier = determine_tier(
        metrics, complete=submission_check["complete"], thresholds=thresholds
    )

    return {
        "scannerId": submission["scannerId"],
        "scannerName": submission["scannerName"],
        "scannerVersion": submission["scannerVersion"],
        "tier": tier,
        "tiersNotAwardable": tiers_not_awardable,
        "metrics": metrics,
        "submissionCheck": submission_check,
        "submittedAt": submission["submittedAt"],
        "datasetVersion": submission["datasetVersion"],
        "isHMABaseline": bool(is_baseline),
    }


def score_unlabelled_benign(
    samples: Sequence[Mapping[str, Any]],
    predictions: Sequence[Mapping[str, Any]],
    baseline_id: str,
    *,
    thresholds: Mapping[str, TierThreshold] = TIER_THRESHOLDS,
) -> list[dict[str, Any]]:
    """Score recorded predictions on the unlabelled benign subset.

    The subset keeps every scored malicious sample and every benign sample whose
    ``metadata.scanVerdict`` is absent or ``None``. Rows are returned in the
    order each ``adapterId`` first appears in ``predictions``, conforming to
    ``unlabelled-benign-score-v1.schema.json``.
    """
    deduped = _dedupe_samples(samples)
    subset_samples: list[Mapping[str, Any]] = []
    malicious_total = 0
    benign_total = 0

    for sample in deduped.values():
        label = sample.get("label")
        if label == "malicious" and is_scored_sample(sample):
            subset_samples.append(sample)
            malicious_total += 1
        elif label == "benign" and not is_scanner_labelled_benign(sample):
            subset_samples.append(sample)
            benign_total += 1

    subset_ids = {s["id"] for s in subset_samples}

    grouped: dict[str, list[dict[str, Any]]] = {}
    for pred in predictions:
        adapter_id = pred["adapterId"]
        if adapter_id not in grouped:
            grouped[adapter_id] = []
        sample_id = pred["sampleId"]
        if sample_id not in subset_ids:
            continue
        result: dict[str, Any] = {
            "sampleId": sample_id,
            "verdict": pred["verdict"],
        }
        pred_cat = pred.get("predictedCategory")
        if pred_cat is not None:
            result["category"] = pred_cat
        grouped[adapter_id].append(result)

    submissions: dict[str, dict[str, Any]] = {
        adapter_id: {
            "scannerId": adapter_id,
            "scannerName": adapter_id,
            "scannerVersion": "",
            "submittedAt": "",
            "datasetVersion": "",
            "results": results,
        }
        for adapter_id, results in grouped.items()
    }
    baseline_sub = submissions.get(baseline_id)

    total_samples = malicious_total + benign_total
    rows: list[dict[str, Any]] = []
    for adapter_id, submission in submissions.items():
        entry = score_submission(
            submission,
            subset_samples,
            baseline=baseline_sub,
            is_baseline=(adapter_id == baseline_id),
            thresholds=thresholds,
        )
        # Count detected and false positives on the subset using the same last-wins map.
        res_map = {r["sampleId"]: r for r in submission["results"]}
        detected = sum(
            1
            for s in subset_samples
            if s["label"] == "malicious"
            and res_map.get(s["id"], {}).get("verdict") == "malicious"
        )
        false_positives = sum(
            1
            for s in subset_samples
            if s["label"] == "benign"
            and res_map.get(s["id"], {}).get("verdict") == "malicious"
        )
        flag_rate = (
            round_half_up((detected + false_positives) / total_samples, 4)
            if total_samples > 0
            else 0.0
        )

        metrics = entry["metrics"]
        rows.append(
            {
                "adapterId": adapter_id,
                "maliciousTotal": malicious_total,
                "detected": detected,
                "benignTotal": benign_total,
                "falsePositives": false_positives,
                "precision": metrics["precision"],
                "recall": metrics["recall"],
                "f1": metrics["f1"],
                "fpr": metrics["fpr"],
                "flagRate": flag_rate,
                "categoryCoverage": metrics["categoryCoverage"],
                "kappaVsBaseline": metrics["kappaVsHMA"],
                "tier": entry["tier"],
            }
        )
    return rows
