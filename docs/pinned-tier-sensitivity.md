# Conditional tier stability of the pinned scanner scores

**Supplementary research note, dated 31 December 2026.** This read-only analysis
concerns the run of record `2026-10-10-2a89ce5d` and the scoring-rule snapshot
used in the published [unlabelled-benign results](pinned-benchmark.md). It is not
an alternative leaderboard, a rescoring of the release, or a new detector run.

## Question and data

The point-estimate tiers are deterministic for the evaluated fixtures. How
close are they to a tier boundary, and how sensitive are comparisons to the
composition of these same eligible fixtures? We used only the saved corpus and
recorded predictions; the script verifies both SHA-256 digests before analyzing
anything. The eligible set contains 270 categorized malicious fixtures (nine
categories of 30 each) and 177 hand-authored benign fixtures (107 registry, 70
enterprise). Scanner-labelled benign samples, uncategorized malicious samples
and edge cases are excluded. Each of the three adapters has exactly one
recorded decision for every eligible sample. A malicious verdict is a flag;
an unknown verdict is not a flag, as in the published metrics.

## Methods

- Independently reconstruct the pooled confusion matrix and the number of
  malicious categories with at least one detected sample. Apply the published
  four-decimal rounding and tier gates, including the minimum unlabelled-benign
  count. The tier rule is snapshotted for this dated analysis; a test checks it
  against the official rule without modifying the implementation.
- Draw 20,000 stratified empirical bootstrap samples, keeping each of the 11
  stratum sizes fixed. Sample IDs are drawn with replacement together for all
  three adapters, preserving their paired outcomes. Use Mulberry32 with seed
  `20261229`; the original Python pilot used a different PRNG with the same
  seed, so individual draws are not identical. Report the 2.5th and 97.5th
  percentiles of the unrounded rates and paired F1 differences.
- Independently cross-check marginal tier probabilities by convolving a
  Binomial(n, observed detection fraction) distribution for every malicious
  stratum, carrying the joint state of true-positive count and number of
  nonempty detected categories. Convolve benign false-positive counts
  separately, then evaluate all joint states against the tier gates. This
  avoids Monte Carlo error in the marginal tier probabilities under the same
  empirical bootstrap model. It does not assume independent adapter results.
- Illustrate prevalence sensitivity using the fixed recorded recall and FPR:
  precision(p) = recall × p / (recall × p + FPR × (1 − p)), for hypothetical
  malicious prevalence p of 1%, 5%, and 10%. This is a conditional arithmetic
  illustration rather than a recalibrated operational estimate.

## Results

All point estimates agree with the official published scores. The intervals
are conditional on this fixture set and these recorded predictions.

| Recorded method | TP | FP | F1 | FPR | Official tier | Conditional F1 interval | Conditional FPR interval |
|---|---:|---:|---:|---:|---|---|---|
| HMA full pipeline | 192 | 19 | 79.83% | 10.73% | Silver | 76.07–83.40% | 6.21–15.25% |
| HMA static | 138 | 1 | 67.48% | 0.56% | Silver | 62.44–72.04% | 0.00–1.69% |
| NanoMind model only | 251 | 82 | 83.25% | 46.33% | Listed | 80.86–85.62% | 38.98–53.67% |

The full pipeline misses both Gold rate gates: F1 is approximately 0.17
percentage points below 80%, and FPR is 0.73 points above 10%. As a count-space
illustration, holding true positives and all other gates fixed, 17 rather than
19 false positives would yield 80.17% F1 and 9.60% FPR (two fewer flags on
benign fixtures). This is an illustration of the boundary, not a correction to
any observed verdict or a proposal to promote the full pipeline.

| Method | Gold draws / 20,000 | Silver draws | Listed draws | Exact Gold | Exact Silver | Exact Listed |
|---|---:|---:|---:|---:|---:|---:|
| HMA full pipeline | 4,529 | 15,467 | 4 | 22.809% | 77.181% | 0.010% |
| HMA static | 0 | 16,896 | 3,104 | <0.001% | 84.926% | 15.074% |
| NanoMind model only | 0 | 0 | 20,000 | <0.001% | <0.001% | >99.999% |

No bootstrap draw attains Platinum. The exact Platinum probabilities are
nonzero but below 0.001% for all methods. The exact Gold probability for the
full pipeline agrees with the independent calculation in
[issue #471](https://github.com/opena2a-org/oasb/issues/471). The point tier
remains **Silver**. The listed probability for the static method illustrates
that its low FPR alone does not make the tier insensitive to recall.

Full pipeline minus model-only F1 is −3.42 percentage points, with paired
conditional interval −7.94 to +0.87 points; 5.995% of bootstrap draws place the
full pipeline higher on F1. This interval crosses zero even though the two
methods differ markedly on FPR and tier. Full minus static F1 is +12.35 points,
with interval +7.13 to +17.80 points. These are descriptive, within-fixture
comparisons rather than hypothesis tests or claims of population superiority.

| Hypothetical malicious prevalence | Full pipeline precision | Static precision | Model-only precision |
|---:|---:|---:|---:|
| 1% | 6.27% | 47.75% | 1.99% |
| 5% | 25.85% | 82.64% | 9.55% |
| 10% | 42.40% | 90.95% | 18.23% |

The lower assumed prevalence increases the relative importance of FPR. For
example, the full pipeline flags more malicious fixtures than the static
method, but would have lower precision under the same hypothetical prevalence
and unchanged class-conditional rates. This does not establish which system
should be deployed; actual prevalence and composition are not measured here.

## Reproduce

From a clean checkout, using Node.js and only repository files:

```sh
node scripts/pinned-tier-sensitivity.mjs
```

The command emits aggregate JSON to stdout. It does not write files, contact a
service, execute corpus content, load a scanner, or require model credentials.
The repository test suite independently checks the exact tier distribution,
eligibility, paired resampling, input guards and agreement with the official
thresholds. To run only the supplementary tests:

```sh
node --test scripts/pinned-tier-sensitivity.test.mjs
```

The latter uses the repository's installed development dependency `tsx` for
the rule-agreement test. No additional packages are introduced.

## Limitations

The fixtures are curated rather than sampled probabilistically from a defined
population. Within-stratum draws treat fixture rows as exchangeable; related
or near-duplicate fixtures can reduce effective information. Stratum weights
are held fixed, and the 177 hand-authored benign fixtures do not establish
representative deployment prevalence, benign diversity or drift. Recorded
verdicts are treated as fixed; model stochasticity, repeated runs, changed
scanners and labeling errors are not studied. The bootstrap percentiles are
not confidence intervals for real-world accuracy. Exact probabilities refer
only to the empirical resampling scheme, not the probability of future
certification. Prevalence-adjusted precision assumes class-conditional rates
remain unchanged, an assumption that may not hold under deployment shift.
All official metrics, thresholds, tiers, and run artifacts remain unchanged.

Analysis and software: Anas Bedraoui. ChatGPT assisted in drafting the
analysis, implementing the optional report, and executing reproducibility
checks. No model or scanner was invoked in the supplementary analysis.
