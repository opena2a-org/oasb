# Independent Python Reference Implementation of the OASB Scoring Engine

This directory holds a clean-room Python 3 implementation of the OASB v1 scoring
engine, written solely against the JSON Schemas in [`../../schemas/`](../../schemas/)
and the specification and fixtures in [`../README.md`](../README.md) and
[`../fixtures/`](../fixtures/), without reading `src/benchmark/scoring.ts`.

It uses only the Python standard library (Python 3.9+), so it requires no
third-party packages to run.

## Verification

From the repository root:

```bash
python3 reference/python/verify_fixtures.py
python3 -m unittest discover -s reference/python/tests -t reference/python -v
```

`verify_fixtures.py` loads every fixture in `reference/fixtures/`, checks the
SHA-256 digest of any path-referenced corpus or prediction file before scoring,
and compares every field of the output against `expected` (exact numeric match
for pooled rounded metrics and Cohen's kappa; `1e-12` tolerance for unrounded
per-category rates).

## Public API

Import from `oasb_scoring` (with `reference/python` on `PYTHONPATH`):

- `score_submission(submission, samples, baseline=None, is_baseline=False)` —
  scores one scanner submission against dataset samples and returns a
  `scored-entry-v1` dictionary.
- `score_unlabelled_benign(samples, predictions, baseline_id)` — scores
  recorded prediction lines on the unlabelled benign subset and returns a list
  of `unlabelled-benign-score-v1` dictionaries in first-seen adapter order.
- `check_submission(submission, samples)` — validates completeness (missing,
  duplicate, malformed, and unknown results).
- `check_tiers_awardable(labelled_benign, scanner_labelled_benign)` — lists the
  gated tiers not awardable on the scored set and their reasons.
- `determine_tier(metrics, complete=True)` — assigns `platinum`, `gold`,
  `silver`, `listed`, or `disqualified`.
- `round_half_up(value, decimals=4)` — half-up rounding matching the OASB
  specification (distinct from Python's default half-to-even `round()`).

## Scope

Passing all fixtures proves this implementation reproduces the OASB scoring
methodology on the fixture inputs (including the pinned run referenced by
fixture `32-unlabelled-benign-pinned-run.json`). It does not run any scanner or
produce a new benchmark result.
