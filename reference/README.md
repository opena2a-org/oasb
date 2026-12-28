# Reference fixtures for the scoring engine

This folder states what the scoring engine must answer for a given input, in
files another implementation can read without reading the engine's code.

- [`../schemas/`](../schemas/) holds the formats as JSON Schema, draft 2020-12:
  - `schemas/benchmark-dataset-v1.schema.json`: a dataset and its samples
    (`corpus/v1.json`, `corpus/v2.json`);
  - `schemas/scanner-submission-v1.schema.json`: a scanner's submission and its
    results;
  - `schemas/scored-entry-v1.schema.json`: the entry the engine returns for a
    submission;
  - `schemas/recorded-prediction-v1.schema.json`: one line of a run's
    `corpus-predictions.jsonl`;
  - `schemas/unlabelled-benign-score-v1.schema.json`: one scanner's row on the
    unlabelled benign set.

  Every property has a description that states its rule. Each schema says
  whether members it does not name are allowed.
- [`fixtures/`](fixtures/) holds one JSON file per case. Each pins one rule of
  the method on an input small enough to check by hand.

## A fixture

Every fixture has a `description`, which names the rule it pins and shows the
arithmetic, and a `scores` member, which says how it is scored.

`"scores": "submission"` is one call of `scoreSubmission`:

| Member | What it is |
|---|---|
| `samples` | the samples of the dataset (the `samples` of the dataset schema) |
| `submission` | the submission to score (submission schema) |
| `baseline` | optional: the baseline submission for Cohen's kappa |
| `isBaseline` | optional, false when absent: whether `submission` is scored as the baseline |
| `expected` | the whole entry the engine returns (scored-entry schema) |

`"scores": "unlabelled-benign"` is one call of `scoreUnlabelledBenign`:

| Member | What it is |
|---|---|
| `samples` | the samples, or `{ "path", "sha256" }` naming a dataset file of this repository |
| `predictions` | recorded predictions (prediction schema), or `{ "path", "sha256" }` naming a `corpus-predictions.jsonl` |
| `baselineId` | the `adapterId` of the kappa baseline |
| `expected` | one row per scanner, in the order the scanners first appear in the predictions |

A fixture has no other member.

### The fixtures of the tier rule

Platinum, gold and silver each have four gates: F1, false-positive rate,
category coverage and the number of labelled benign samples. A fixture named
`NN-tier-<tier>-<gate>-<the tier above>.json`, where the gate is `f1-below`,
`fpr-above`, `coverage-below` or `labelled-benign-below`, has the tier it
names because the tier above fails on that gate and on no other: an
implementation with that one gate looser returns the tier above and fails the
fixture. There is one for each gate of each tier, except the labelled benign
samples of silver, which `01-perfect-scanner.json` and
`33-tier-not-awardable-without-labelled-benign.json` pin.
`22-tier-gold-at-both-edges.json` pins the four gates of gold from the other
side, with every figure at its edge, and the three platinum fixtures do so
for the nine categories and the twenty labelled benign samples of platinum.
A fixture on a set with fewer than five labelled benign samples is listed
whatever its other figures, so such a fixture pins the metrics and not a gate
of a tier.

## Using the fixtures from another implementation

For each file in `fixtures/`: read the inputs, score them, and compare the
whole result with `expected`.

- Compare numbers as numbers. The pooled figures and kappa are rounded to four
  places with a half going upward, so they compare exactly: `0.03125` is
  `0.0313`. A language whose default rounding sends a half to the even digit
  gives `0.0312` and fails `14-rounding-half-up.json`.
- The rates in `categoryMetrics` are not rounded. They are IEEE 754 doubles
  from `tp / (tp + fp)`, `tp / (tp + fn)`, `2 * (p * r) / (p + r)` and
  `fp / (fp + tn)`. Compute them in that order to get the same double, or
  compare them within `1e-12`.
- `categoryMetrics` has nine rows in the order of the category list of the
  schemas. `sampleIds` are in the order the engine meets them: missing ids in
  the order of the dataset, the others in the order of the results.
- A file named by path is read from a checkout of this repository, and its
  SHA-256 is checked before it is scored.

`scripts/reference-fixtures.test.mjs` does this for the engine in
`src/benchmark/`, on every `npm test`. It also holds the closed lists of the
schemas to the lists the engine uses, and validates the two corpus files and
the recorded predictions of the runs under `results/`.

## What passing means

An implementation that passes every fixture reproduces the scoring method on
these inputs. That is not a second benchmark result: no scanner is run, and
the one fixture that reads the corpus scores predictions a pinned run already
recorded. A figure for a scanner comes from a run, as
[`docs/pinned-benchmark.md`](../docs/pinned-benchmark.md) describes.

The expected values are what the engine returns today, each checked by hand
against its description. A fixture changes only with the method, and the
change is recorded in `CHANGELOG.md`.

## An independent implementation

[`reference/python/`](python/README.md) holds an independent Python 3
implementation of the scoring engine, written against the schemas and the
fixtures without reading `src/benchmark/scoring.ts`. It uses only the Python
standard library and verifies every fixture in `reference/fixtures/`:

```bash
python3 reference/python/verify_fixtures.py
python3 -m unittest discover -s reference/python/tests -t reference/python -v
```

See [`CONTRIBUTING.md`](../CONTRIBUTING.md) for other ways to contribute
independent implementations or review.

## Not in the npm package

`schemas/` and `reference/` are in the repository and are not in the published
npm package. Read them from a checkout.
