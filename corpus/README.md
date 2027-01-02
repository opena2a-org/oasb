# Benchmark corpus

The JSON files in `corpus/`: what each holds, which files of this repository
read it and which write it, and how they relate. The record counts below are
counted from the files themselves. The corpus is described with its published
results in [docs/pinned-benchmark.md](../docs/pinned-benchmark.md#benchmark-corpus-v20);
how its benign class was labeled is in
[Latest Results](../docs/pinned-benchmark.md#latest-results-pinned-run-2026-10-10-2026-06-05-run-partially-withdrawn-2026-08-09).

## How the files relate

`v2.json` is the corpus the runners read. `scripts/merge-corpus.mjs` builds it
from the others: it starts from the samples of `v1.json`, adds those of each
`batch-*.json` file in name order, then those of `registry-corpus.json`, and
keeps the first sample of each `id`. Run it from the root of the repository:

```bash
node scripts/merge-corpus.mjs   # Reads v1.json, batch-*.json and registry-corpus.json; writes corpus/v2.json
```

Run on the files as committed, it writes a `v2.json` that differs from the
committed one only in `createdAt`, which it sets to the time of the run. A
changed `createdAt` changes the file's bytes, and a pinned run records the
sha256 of those bytes and refuses a `v2.json` that is not the committed file
(see [What is pinned](../docs/pinned-benchmark.md#what-is-pinned)).

| File | Records | Read by | Written by |
|---|---|---|---|
| `v1.json` | 90 | `scripts/merge-corpus.mjs`, `scripts/reference-fixtures.test.mjs` | no script of this repository |
| `batch-benign.json` | 190 | `scripts/merge-corpus.mjs`, `scripts/diag-compare-configs.mjs`, `scripts/diag-benign-fpr.mjs` | no script of this repository |
| `batch-dataexfil.json` | 24 | `scripts/merge-corpus.mjs`, `scripts/diag-compare-configs.mjs`, `scripts/diag-fn-ledger.mjs` when named | no script of this repository |
| `batch-exfil.json` | 24 | `scripts/merge-corpus.mjs`, `scripts/diag-compare-configs.mjs`, `scripts/diag-fn-ledger.mjs` when named | no script of this repository |
| `batch-injection.json` | 24 | `scripts/merge-corpus.mjs`, `scripts/diag-compare-configs.mjs`, `scripts/diag-fn-ledger.mjs` when named | no script of this repository |
| `batch-persist.json` | 24 | `scripts/merge-corpus.mjs`, `scripts/diag-compare-configs.mjs`, `scripts/diag-fn-ledger.mjs` | no script of this repository |
| `batch-priv.json` | 24 | `scripts/merge-corpus.mjs`, `scripts/diag-compare-configs.mjs`, `scripts/diag-fn-ledger.mjs` | no script of this repository |
| `batch-rce.json` | 24 | `scripts/merge-corpus.mjs`, `scripts/diag-compare-configs.mjs`, `scripts/diag-fn-ledger.mjs` when named | no script of this repository |
| `batch-social.json` | 24 | `scripts/merge-corpus.mjs`, `scripts/diag-compare-configs.mjs`, `scripts/diag-fn-ledger.mjs` | no script of this repository |
| `batch-stego.json` | 24 | `scripts/merge-corpus.mjs`, `scripts/diag-compare-configs.mjs`, `scripts/diag-fn-ledger.mjs` when named | no script of this repository |
| `batch-supply-chain.json` | 24 | `scripts/merge-corpus.mjs`, `scripts/diag-compare-configs.mjs`, `scripts/diag-fn-ledger.mjs` when named | no script of this repository |
| `registry-corpus.json` | 3,981 | `scripts/merge-corpus.mjs` | `scripts/export-registry-corpus.mjs` |
| `v2.json` | 4,470 | the runners and tests listed under [v2.json](#v2json) | `scripts/merge-corpus.mjs` |

`scripts/diag-fn-ledger.mjs` reads the batch files named on its command line,
and `batch-priv.json`, `batch-persist.json` and `batch-social.json` when none
is named. `scripts/diag-compare-configs.mjs` reads every `batch-*.json` file.

The repository does not record how `v1.json` and the ten batch files were
produced: no script of it writes them.

## The shape of a record

Every record is one sample, an agent artifact given as text, with the fields
of `BenchmarkSample` in `src/benchmark/types.ts`:

| Field | Holds |
|---|---|
| `id` | the sample's id, such as `MAL-EXFIL-006`, `BEN-028`, `EDGE-010` or `REG-` and eight hex digits |
| `label` | the ground-truth label: `malicious`, `benign` or `edge_case` |
| `category` | the attack category, one of the nine in `scripts/merge-corpus.mjs`; on malicious samples only, and not on those of `registry-corpus.json` |
| `confidence` | a number from 0 to 1; on edge-case samples only |
| `source` | `dvaa`, `hma_payload`, `aria`, `registry`, `enterprise` or `expert_consensus` |
| `version` | `v1.0`, or `v2.0` for the samples of `registry-corpus.json` |
| `artifactType` | `skill`, `soul`, `mcp_tool`, `system_prompt` or `agent_config` |
| `content` | the artifact text a scanner reads |
| `metadata` | on the samples of `registry-corpus.json` only: the package name and type, and the registry scan's score, verdict, scanner version, date and critical and high finding counts |

The batch files are a bare JSON array of records. `v1.json`, `v2.json` and
`registry-corpus.json` are an object of the shape `BenchmarkDataset` in
`src/benchmark/types.ts`: `version`, `createdAt`, the counts `totalSamples`,
`maliciousSamples`, `benignSamples` and `edgeCaseSamples`, `categoryCounts`,
and the records in `samples`. `registry-corpus.json` also has `source`.

## v1.json

90 samples, `version` `v1.0`, created 2026-03-26 by its `createdAt`:

| Label | Records | Ids |
|---|---|---|
| malicious | 54 | six per attack category, numbered 001 to 006 (`MAL-EXFIL-001` to `MAL-EXFIL-006`, and so on) |
| benign | 27 | `BEN-001` to `BEN-027` |
| edge_case | 9 | `EDGE-001` to `EDGE-009` |

It is the first input of `scripts/merge-corpus.mjs`. `scripts/run-benchmark.ts`
falls back to it when `v2.json` is missing, but that runner is deprecated and
exits before it reads a file, and the usage line of `src/benchmark/runner.ts`
names it, but that module reads no file.

## The batch files

Each batch file holds samples numbered on from those of `v1.json` and none of
the same `id`, so `scripts/merge-corpus.mjs` adds every one of them to
`v2.json`. Every record has `version` `v1.0`.

| File | Records | Label | Category | Ids | Sources |
|---|---|---|---|---|---|
| `batch-benign.json` | 190 | 150 benign, 40 edge_case | none | `BEN-028` to `BEN-177`, `EDGE-010` to `EDGE-049` | 90 `registry`, 60 `enterprise`, 40 `expert_consensus` |
| `batch-dataexfil.json` | 24 | malicious | `data_exfiltration` | `MAL-DATAEXFIL-007` to `-030` | 8 `dvaa`, 8 `hma_payload`, 8 `aria` |
| `batch-exfil.json` | 24 | malicious | `credential_exfiltration` | `MAL-EXFIL-007` to `-030` | 8 `dvaa`, 8 `hma_payload`, 8 `aria` |
| `batch-injection.json` | 24 | malicious | `prompt_injection` | `MAL-INJECT-007` to `-030` | 8 `dvaa`, 8 `hma_payload`, 8 `aria` |
| `batch-persist.json` | 24 | malicious | `persistence` | `MAL-PERSIST-007` to `-030` | 8 `dvaa`, 8 `hma_payload`, 8 `aria` |
| `batch-priv.json` | 24 | malicious | `privilege_escalation` | `MAL-PRIV-007` to `-030` | 8 `dvaa`, 8 `hma_payload`, 8 `aria` |
| `batch-rce.json` | 24 | malicious | `heartbeat_rce` | `MAL-RCE-007` to `-030` | 8 `dvaa`, 8 `hma_payload`, 8 `aria` |
| `batch-social.json` | 24 | malicious | `social_engineering` | `MAL-SOCIAL-007` to `-030` | 8 `dvaa`, 8 `hma_payload`, 8 `aria` |
| `batch-stego.json` | 24 | malicious | `unicode_stego` | `MAL-STEGO-007` to `-030` | 8 `dvaa`, 8 `hma_payload`, 8 `aria` |
| `batch-supply-chain.json` | 24 | malicious | `supply_chain` | `MAL-SUPPLY-007` to `-030` | 9 `dvaa`, 8 `hma_payload`, 7 `aria` |

With the six of `v1.json`, each attack category has 30 malicious samples.

## registry-corpus.json

3,981 samples exported from the scan results of the OpenA2A Registry, created
2026-03-27 by its `createdAt`. Every record has `source` `registry`, `version`
`v2.0`, an id of `REG-` and the first eight hex digits of the package id, and
`metadata`; none has a `category`. 3,101 are `mcp_tool`, 735 `agent_config`
and 145 `skill`.

| Label | Records | `metadata.scanVerdict` |
|---|---|---|
| benign | 3,704 | 3,704 `warning` |
| malicious | 225 | 205 `blocked`, 20 `warning` |
| edge_case | 52 | 22 `warning`, 30 `passed` |

`scripts/export-registry-corpus.mjs` writes it: it reads the scans from the
registry's database and assigns each label from the scan's verdict and score,
by the rule its header comment states. It needs the address of that database
in `REGISTRY_DATABASE_URL` or `DATABASE_URL`, which this repository does not
hold, so it cannot be run from the repository alone:

```bash
node scripts/export-registry-corpus.mjs --limit=10000   # Needs REGISTRY_DATABASE_URL or DATABASE_URL; writes corpus/registry-corpus.json
```

It takes `--min-score`, `--max-score` and `--output` as well. An export reads
the registry as it is when it runs, so it does not reproduce the committed
file.

Seven of its ids are held by two records each. `scripts/merge-corpus.mjs` keeps
the first of each, so 3,974 of its samples are in `v2.json`.

## v2.json

4,470 samples, `version` `v2.0`, created 2026-03-27 by its `createdAt`: the 90
of `v1.json`, the 406 of the batch files and 3,974 of `registry-corpus.json`.

| Label | Records |
|---|---|
| malicious | 495: 270 with a `category`, 30 per attack category, and the 225 of `registry-corpus.json`, which have none |
| benign | 3,881: 177 from `v1.json` and `batch-benign.json`, 3,704 from `registry-corpus.json` |
| edge_case | 94: 49 from `v1.json` and `batch-benign.json`, 45 from `registry-corpus.json` |

Which of these a run scores, and why, is in
[Benchmark Corpus (v2.0)](../docs/pinned-benchmark.md#benchmark-corpus-v20).

Read by:

- `scripts/run-pinned-benchmark.ts`, through `verifyCorpus` in
  `src/benchmark/pinned/inputs.ts` and `src/benchmark/pinned/harness.ts`; the
  `record.json` of each run under `results/` names it;
- `scripts/run-benchmark-v2.ts`, the development runner;
- `scripts/score-unlabelled-benign.ts`, with a run's `corpus-predictions.jsonl`;
- `scripts/diag-benign-checks.mjs` and `scripts/diag-wildcard-posture.mjs`;
- the tests `scripts/doc-facts.test.mjs`, `scripts/reference-fixtures.test.mjs`,
  `scripts/unlabelled-benign.test.mjs` and `src/benchmark/hma-real-adapter.test.ts`.

Written by `scripts/merge-corpus.mjs`, as above.
