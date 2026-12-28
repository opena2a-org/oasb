"""Loader and verifier for OASB reference fixtures."""

from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path
from typing import Any

from .engine import score_submission, score_unlabelled_benign

UNROUNDED_RATE_TOLERANCE = 1e-12


def default_repo_root() -> Path:
    """Return the repository root containing ``reference/`` and ``schemas/``."""
    return Path(__file__).resolve().parents[3]


def _verify_sha256(path: Path, expected_sha256: str) -> bytes:
    raw = path.read_bytes()
    actual = hashlib.sha256(raw).hexdigest()
    if actual != expected_sha256:
        raise ValueError(
            f"SHA-256 mismatch for {path}: expected {expected_sha256}, got {actual}"
        )
    return raw


def _resolve_samples(spec: Any, repo_root: Path) -> list[dict[str, Any]]:
    if isinstance(spec, list):
        return spec
    if isinstance(spec, dict) and "path" in spec and "sha256" in spec:
        raw = _verify_sha256(repo_root / spec["path"], spec["sha256"])
        dataset = json.loads(raw.decode("utf-8"))
        return dataset["samples"]
    raise ValueError(f"Unsupported samples specification: {type(spec)!r}")


def _resolve_predictions(spec: Any, repo_root: Path) -> list[dict[str, Any]]:
    if isinstance(spec, list):
        return spec
    if isinstance(spec, dict) and "path" in spec and "sha256" in spec:
        raw = _verify_sha256(repo_root / spec["path"], spec["sha256"])
        lines = raw.decode("utf-8").splitlines()
        return [json.loads(line) for line in lines if line.strip()]
    raise ValueError(f"Unsupported predictions specification: {type(spec)!r}")


def compare_values(
    actual: Any,
    expected: Any,
    path: str = "$",
    *,
    allow_float_tolerance: bool = False,
) -> list[str]:
    """Deeply compare scored output against expected fixture output.

    Numbers are compared numerically (so ``1`` and ``1.0`` match, while booleans
    never match ints). Unrounded rates inside ``categoryMetrics`` are compared
    within ``1e-12`` per ``reference/README.md``; all rounded pooled metrics and
    kappa values are compared exactly.
    """
    diffs: list[str] = []
    if isinstance(expected, bool) or isinstance(actual, bool):
        if type(actual) is not type(expected) or actual != expected:
            diffs.append(f"{path}: expected {expected!r}, got {actual!r}")
        return diffs

    if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
        if allow_float_tolerance:
            if not math.isclose(
                float(actual), float(expected), rel_tol=0.0, abs_tol=UNROUNDED_RATE_TOLERANCE
            ):
                diffs.append(f"{path}: expected {expected!r}, got {actual!r}")
        else:
            if float(actual) != float(expected):
                diffs.append(f"{path}: expected {expected!r}, got {actual!r}")
        return diffs

    if type(actual) is not type(expected):
        diffs.append(
            f"{path}: expected type {type(expected).__name__} ({expected!r}), "
            f"got {type(actual).__name__} ({actual!r})"
        )
        return diffs

    if isinstance(expected, dict):
        exp_keys = set(expected.keys())
        act_keys = set(actual.keys())
        for missing in sorted(exp_keys - act_keys):
            diffs.append(f"{path}.{missing}: missing key")
        for extra in sorted(act_keys - exp_keys):
            diffs.append(f"{path}.{extra}: unexpected key")
        for key in expected:
            if key in actual:
                child_tol = allow_float_tolerance or (
                    ".categoryMetrics[" in path
                    and key in ("precision", "recall", "f1", "fpr")
                )
                diffs.extend(
                    compare_values(
                        actual[key],
                        expected[key],
                        f"{path}.{key}",
                        allow_float_tolerance=child_tol,
                    )
                )
        return diffs

    if isinstance(expected, list):
        if len(actual) != len(expected):
            diffs.append(
                f"{path}: expected list of length {len(expected)}, got {len(actual)}"
            )
            return diffs
        for idx, (act_item, exp_item) in enumerate(zip(actual, expected)):
            diffs.extend(
                compare_values(
                    act_item,
                    exp_item,
                    f"{path}[{idx}]",
                    allow_float_tolerance=allow_float_tolerance,
                )
            )
        return diffs

    if actual != expected:
        diffs.append(f"{path}: expected {expected!r}, got {actual!r}")
    return diffs


def evaluate_fixture(fixture: dict[str, Any], repo_root: Path | None = None) -> Any:
    """Evaluate one parsed fixture dictionary and return the engine output."""
    root = repo_root if repo_root is not None else default_repo_root()
    mode = fixture["scores"]
    samples = _resolve_samples(fixture["samples"], root)
    if mode == "submission":
        return score_submission(
            fixture["submission"],
            samples,
            baseline=fixture.get("baseline"),
            is_baseline=bool(fixture.get("isBaseline", False)),
        )
    if mode == "unlabelled-benign":
        predictions = _resolve_predictions(fixture["predictions"], root)
        return score_unlabelled_benign(samples, predictions, fixture["baselineId"])
    raise ValueError(f"Unknown fixture scoring mode: {mode!r}")


def verify_fixture_file(path: Path, repo_root: Path | None = None) -> list[str]:
    """Run one fixture file and return a list of discrepancy strings (empty = pass)."""
    fixture = json.loads(path.read_text(encoding="utf-8"))
    actual = evaluate_fixture(fixture, repo_root=repo_root)
    return compare_values(actual, fixture["expected"])


def verify_all_fixtures(repo_root: Path | None = None) -> tuple[int, dict[str, list[str]]]:
    """Run every fixture in ``reference/fixtures/`` and return ``(count, failures)``."""
    root = repo_root if repo_root is not None else default_repo_root()
    fixture_dir = root / "reference" / "fixtures"
    files = sorted(fixture_dir.glob("*.json"))
    failures: dict[str, list[str]] = {}
    for file_path in files:
        diffs = verify_fixture_file(file_path, repo_root=root)
        if diffs:
            failures[file_path.name] = diffs
    return len(files), failures
