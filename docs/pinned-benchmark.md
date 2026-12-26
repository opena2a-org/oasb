# Pinned benchmark runs

A pinned run measures one hackmyagent release against the OASB v2 corpus and
the DVAA scenarios (each directory under `scenarios/` that has an
`expected-checks.json`, except `examples`). Before it scans anything it checks
four inputs: the hackmyagent package, the DVAA checkout and the NanoMind model
directory against a pin file, and the OASB checkout against its own commit.
It also compares the packages npm installed in the hackmyagent directory with
the tarballs whose integrity `package-lock.json` names. It
refuses to start when one of them fails its check, or when the scanner could
take results from a model source the pin file does not cover, and it writes a
new results directory whose run record names the versions and hashes it
checked. It does not verify everything the scanner reads; see
[What a run does not verify](#what-a-run-does-not-verify).

```bash
npx tsx scripts/run-pinned-benchmark.ts --pins ../pins.json --hma ../hma-<version> --dvaa <dvaa checkout>
```

The pin file and the hackmyagent directory belong outside the OASB checkout
(here, in its parent directory): a run is refused while the checkout has
uncommitted or untracked files, and a pin file written inside it is one.

The [Skills Security Benchmark](#skills-security-benchmark) section at the end
of this page describes the scoring engine, the corpus, the runners and the
latest results.

## What is pinned

| Input | Pinned by | The run is refused when |
|---|---|---|
| hackmyagent | npm version and tarball integrity | the tarball is missing or its integrity differs from the pin; a file of the installed package was changed, removed or added |
| hackmyagent's dependencies | the integrity values in `package-lock.json` in the `--hma` directory | `package-lock.json` is missing or has no `packages` map; a package it names has no integrity value or is installed as a link; the npm cache holds no tarball with that integrity, or the tarball read does not have it; a file under `node_modules` differs from the file in its tarball, is missing, or is in none of the tarballs. An optional package npm did not install is left out, a bundled package is compared as part of the tarball that bundles it, and the `.bin` directories directly under a `node_modules` directory and `node_modules/.package-lock.json` are not compared |
| DVAA | full commit id | HEAD is another commit; the checkout has modified or untracked files; a file the scenario loader reads is not the committed file (this catches git-ignored files); the commit has no `scenarios/` directory or an `expected-checks.json` that is not valid JSON |
| NanoMind models | manifest sha256 of `~/.nanomind/models` | a model file was added, removed or changed; the directory is missing or empty; the scanner's classifier reports a model or tokenizer file that is not a file of that directory; the classifier model does not load, so the scanner would score every sample with its word list; the classifier has no `load`, `ensureReady`, `classify` or `onnxSession` member, so the harness cannot tell whether the model or the word list scores a sample (exit 2); after the scan, the classifier's model session is not the one it loaded when the run started, or the classifier no longer reports its model ready (exit 3, nothing written) |
| OASB scoring code and corpus | the OASB commit | the checkout has uncommitted changes outside `results/`; `corpus/v2.json` is not tracked, or the bytes read from it are not the committed file; a tracked file is marked skip-worktree or assume-unchanged, which hides a change from `git status` |
| Other model sources of the scanner | not pinned, so they must be absent | `~/.opena2a/nanomind/models`, or `node_modules/nanomind/training/models-tme-v3`, `models-tme-v2` or `models-tme` in the `--hma` directory, holds both `nanomind-tme.bin` and `tokenizer.json`; anything accepts a connection at `127.0.0.1:47200` before or after the scan, or answers a request the scanner sends there during the scan |

The last row covers two sources the scanner's compiler can take its intent
result from, besides the classifier that the NanoMind check covers. In
hackmyagent 0.33.2 the compiler, which the full-pipeline adapter and the DVAA
scan use, loads a second classifier from `nanomind-tme.bin` and
`tokenizer.json` when both files are in `~/.opena2a/nanomind/models` or in
one of the training directories of a `nanomind` package beside the installed
hackmyagent (`node_modules/nanomind/training/models-tme-v3`, `models-tme-v2`
and `models-tme` in the `--hma` directory), and asks a NanoMind daemon at
`http://127.0.0.1:47200` when the classifier's confidence is 0.6 or lower.
Move those files out of those directories and stop whatever listens on that
port before the run. `record.json` names the files and the address the run
checked.

A version range, tag, branch name, short commit id or placeholder value in the
pin file is refused. Every check runs before anything is scanned. After the
scan the hackmyagent check, the NanoMind check (the files the classifier
reports included), the DVAA commit and status check, the other model
sources check and the dependency check run again, and a run that fails one of
them writes nothing. The
OASB checkout and the per-file DVAA comparison are not checked a second time.

The daemon address is checked again after the scan, but a daemon can come up
and go away while the run scans. The harness therefore watches every request
the scanner sends to the daemon address during the scan. A request that is not
refused (a response, or a connection that was accepted and then failed) means
a daemon was there, and the run writes nothing and exits 3.

## What scored each sample

A model file in the pinned directory does not show that the model produced
the verdicts. hackmyagent 0.33.2 scores a sample with a word list when its
classifier model did not load or an inference failed, and sends a sample its
classifier is unsure about to the daemon address. The harness loads the
classifier model before the first sample and refuses the run when it does not
load. During the scan it counts, for each sample:

| Field | Counts |
|---|---|
| `modelInferences` | classifier inferences that ran the model and returned |
| `wordListScorings` | classifier scorings that used the word list instead of the model |
| `neuralInferences` | inferences of the neural classifier tier |
| `daemonRequests` | requests sent to the daemon address |
| `daemonAnswers` | requests something at the daemon address answered; 0 in every written run |

A sample with `wordListScorings` above 0 had at least one verdict input that
did not come from the model. The full pipeline adapter compiles each sample
once, and the compiler runs the classifier unless the neural classifier tier
already decided; a DVAA scenario counts every file compiled plus the
classifier call that labels each file's category. The counts come from the
loaded release: the harness wraps the classifier's model
session and word-list scorer, the neural classifier class, and the global
`fetch` the compiler sends daemon requests with, for the duration of the run.
The wrappers pass every call and result through unchanged. In hackmyagent
0.33.2 the neural classifier tier is the second classifier above, and it looks
for its model only in the directories that check covers, so a written run on
that release has `neuralInferences` 0.

## What a run does not verify

The checks cover the inputs in the table above. They do not cover everything
the scanner reads:

- **The dependency lockfile.** The installed dependencies are compared with
  the tarballs `package-lock.json` names, but the pin file does not cover
  `package-lock.json` itself: a lockfile that names other tarballs passes
  when the npm cache holds them. The run records the sha256 of
  `package-lock.json` and the number of packages and files it compared. npm
  writes the name of the `--hma` directory into the top-level `name` field of
  that file, so the sha256 also depends on the directory name: the same
  tarball installed in a directory with another name gives another value.
  The steps below name it `hma-<version>`.
- **The runtime.** The Node.js version, platform and architecture are
  recorded in `record.json`, not pinned.

## Prepare the inputs

hackmyagent: a directory outside the OASB checkout holding the published
tarball and an install made from that tarball. The harness loads the installed
package and compares it with the tarball: each file in the tarball must be
identical in the install, and the install must hold no other file outside a
`node_modules` directory.

```bash
cd ..                                       # from the OASB checkout to its parent
mkdir hma-<version> && cd hma-<version>
npm pack hackmyagent@<version>              # writes hackmyagent-<version>.tgz
npm install ./hackmyagent-<version>.tgz     # writes node_modules/hackmyagent
```

`npm install` also writes `package-lock.json` and keeps each dependency
tarball in the npm cache (`npm config get cache`), where the run reads it.
Keep both. Outside the entries the table above leaves out, a file under
`node_modules` that is in no tarball (one a package's install script wrote,
for example) or that was changed after the install is refused. When the
cache no longer holds a tarball, or the install was changed, `npm ci` in
that directory installs again from `package-lock.json` and fetches the
tarballs into the cache. With npm 11.19.0 and hackmyagent 0.33.2, an install made
with these steps passes the check: 132 packages and 6255 files compared.

DVAA: a clone of [damn-vulnerable-ai-agent](https://github.com/opena2a-org/damn-vulnerable-ai-agent)
checked out at the commit you will pin, with no local changes.

NanoMind: the harness verifies `~/.nanomind/models`, the directory hackmyagent
downloads its classifier model to. The models must be in place before the run.
The classifier model runs on `onnxruntime-node`, which the hackmyagent install
brings in; a run is refused when the model does not load.

The scanner does not load its classifier model from that directory alone. It
takes the first directory that holds a `tokenizer.json` from a list in which
`models/` under the working directory comes before `~/.nanomind/models`, and
loads the model beside it. The harness asks the classifier that hackmyagent's
`getTMEClassifier()` returns which model and tokenizer files it loads, and
refuses the run when either is not a file of `~/.nanomind/models`. Start the
run from a directory that has no `models/` directory.

## Write the pin file

`--observe` prints the pin values the inputs have now and the problems it
finds in the hackmyagent install and its dependencies, the DVAA checkout, the
model directory and the scanner's other model sources. It does not load the scanner, so it does
not report which model files the classifier would load. It scans nothing and
writes nothing. Run it from the OASB checkout and write its output to a file
outside the checkout:

```bash
npx tsx scripts/run-pinned-benchmark.ts --observe --hma ../hma-<version> --dvaa <dvaa checkout> > ../pins.json
npm view hackmyagent@<version> dist.integrity   # must equal hackmyagent.integrity in ../pins.json
```

To keep the pin file in the checkout instead, commit it before the run.

The pin file has this shape:

```json
{
  "hackmyagent": { "version": "<x.y.z>", "integrity": "sha512-<base64>" },
  "dvaa": { "commit": "<full commit id>" },
  "nanomind": { "manifestSha256": "<64 hex characters>" }
}
```

The NanoMind manifest is one `<sha256>  <path>` line per file in the model
directory (paths relative to it, sorted by byte order, `.DS_Store` left out), and
`manifestSha256` is the sha256 of that text. It changes when any byte of any
model file changes, not only when a version label does.

## What a run writes

Each run writes a new `results/<date>-<runid>/` directory. The directory is
created only if it does not exist, and each file is opened for exclusive
creation, so a run never writes over an earlier result.

| File | Content |
|---|---|
| `corpus-predictions.jsonl` | one line per corpus sample and adapter: sample id, label, category, source, artifact type, verdict, predicted category, and what scored it (`nanomind`) |
| `dvaa-predictions.jsonl` | one line per DVAA scenario: detected or not, attack findings, the verdict for each vulnerable file, and what scored it (`nanomind`) |
| `summary.json` | detection over the malicious class per adapter and per category, the DVAA-sourced corpus samples, the DVAA scenarios, and what scored the samples per adapter and for DVAA (`nanomindUse`). The adapters that use NanoMind name the model by the `version` in `nanomind-version.json` of the verified model directory, or, when the directory has no version, by its manifest sha256 |
| `record.json` | the hackmyagent version, tarball integrity and tarball sha256, the dependency lockfile sha256 and the number of packages and files compared with their tarballs (`dependencies`), the DVAA commit, the NanoMind manifest sha256 and file list, the OASB commit and corpus sha256, the other model sources checked, what scored samples over the whole run (`nanomindUse`), the Node.js version, each output file as `{ file, sha256, lines }` (`outputs`), and the sha256 of the corpus verdicts and of the DVAA verdicts (`verdictDigest`) |

The record schema is `oasb-pinned-run/v3`. Runs of the earlier schemas stay
valid and are not rewritten. A `oasb-pinned-run/v2` record, such as the one of
`results/2026-10-10-2a89ce5d/`, names its output files without a hash and holds
no `verdictDigest`. A `oasb-pinned-run/v1` run, such as
`results/2026-10-10-d8306ef8/`, also does not record what scored its samples.

`verdictDigest` holds two sha256 values:

| Field | sha256 over |
|---|---|
| `corpus` | one line per line of `corpus-predictions.jsonl`: `adapterId`, `sampleId` and `verdict`, separated by tabs |
| `dvaa` | one line per line of `dvaa-predictions.jsonl`: `scenario` and `detected` (`true` or `false`), separated by a tab |

The lines are sorted by byte order and each ends with a line feed. The digests
leave out every other field, so two runs that gave each sample the same verdict
have equal digests even when their files differ. `lines` in `outputs` is the
number of line feeds in the file.

### Verify a run

```bash
npm run verify:run -- results/<dir>
```

The command recomputes the sha256 and line count of each output file (v3
records) and both verdict digests (records of any schema) and prints them. It
exits 1 when one differs from the record, or when an output file is missing or
a prediction line cannot be read, and 2 when it is not given one directory that
holds a pinned-run record. It reads only that directory: it scans nothing and
writes nothing. A v1 or v2 record holds no hash and no digest, so for those runs
there is nothing to compare the printed digests with, and the command says so.

The record is not signed. A change that also rewrites the hashes and digests in
`record.json` passes this command; the test below still compares the verdicts
of runs with equal pins.

The corpus set is the categorized set: malicious samples without an attack
category are left out. The summary does not compute F1, precision,
false-positive rate or flag rate: most benign samples were labeled by the
scanner under test, so any metric that reads the whole benign class is
circular. `npx tsx scripts/score-unlabelled-benign.ts <run directory>` scores
those metrics and the tier from the run's `corpus-predictions.jsonl` on the
benign samples no scanner labeled (see [Latest Results](#latest-results-pinned-run-2026-10-10-2026-06-05-run-partially-withdrawn-2026-08-09)).

A pinned run is a first measurement on recorded inputs. Earlier figures came
from unpinned runs on unrecorded inputs, so they are not a baseline for it,
and a difference from them is not a regression.

## Runs of record

A run directory committed under `results/` is a run of record.
`src/benchmark/pinned/runs-of-record.test.ts` checks each one: the directory
holds the four files a run writes, the record names the hackmyagent version,
tarball integrity and tarball sha256, the DVAA commit and the NanoMind
manifest sha256, the manifest sha256 is the hash of the file list in the
record, the record names the other model sources the run checked before and
after the scan, every sample was scanned once by every adapter, and every
count in `summary.json` is the one the two predictions files give. In a
checkout with full history (not a shallow clone) it checks that the record's
`oasb.commit` is an ancestor of `HEAD`. For a v2 or v3 run it also checks that the `nanomindUse` counts in the summary and the record
are the sums of the prediction lines, and that no daemon answered. For a v3 run it checks
that each output file and both verdict digests match the record. Any two runs
with equal corpus sha256, hackmyagent integrity, DVAA commit and NanoMind
manifest sha256 must have equal verdict digests, whatever their schemas. The test
fails when no committed run says what scored its samples: a run whose schema
is not v1 and whose record holds `nanomindUse`. It also fails when this page
or `BENCHMARK-RESULTS.md` does not name the newest run of record (the latest
`startedAt`) or does not state its count for each corpus adapter and for the
DVAA scenarios, written `192/270` or `192 of 270` outside code, so committing
a run means reporting it where the scanner figures are read. A count written
only in a code span or a code block, as the two forms above are, does not
count. The checks loop over the runs inside a fixed set of tests, so
committing a run does not change the test totals the [test catalog](test-catalog.md#what-gets-tested) states.

| Run | Schema | hackmyagent | DVAA commit | NanoMind manifest sha256 |
|---|---|---|---|---|
| `results/2026-10-10-d8306ef8/` | v1 | 0.33.2 | `57918267d8d5` | `1f0390d275c7...` |
| `results/2026-10-10-2a89ce5d/` | v2 | 0.33.2 | `57918267d8d5` | `1f0390d275c7...` |

The two runs scanned the same inputs and gave the same verdict for every
sample. The v2 run shows what scored them. In each of the two corpus adapters
that use NanoMind, the classifier model scored 4244 of the 4245 samples and
the word list scored the benign sample `REG-0023E588`. The model scored the
84 DVAA scenarios that have a vulnerable file to scan; the other two list
none, so nothing was compiled for them. The scanner sent 56 requests to the
daemon address and every one was refused.

Both runs, the v1 run `results/2026-10-10-d8306ef8/` and the v2 run
`results/2026-10-10-2a89ce5d/`, were written before the harness named the
NanoMind model by the verified directory's version or manifest sha256, and
they keep the old labels they were written with. Each one's `summary.json`
names the two adapters that use NanoMind
`NanoMind TME vunknown (model only)`, with `"version": "unknown"`, and
`HMA Full Pipeline (AST + NanoMind vunknown)`. The v2 run
`results/2026-10-10-2a89ce5d/` keeps these `vunknown` labels; it is not
re-run from current main. The model those runs used is the one whose
manifest sha256 the record holds.

To repeat a run, check out OASB at the record's `oasb.commit`, write a pin
file from its `hackmyagent.version`, `hackmyagent.integrity`, `dvaa.commit`
and `nanomind.manifestSha256`, and prepare the inputs as above. The record
lists the sha256 of each model file, so model files fetched again can be
checked before the run.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | the run wrote a new results directory (with `--observe`: no problem found; with `--verify`, which `npm run verify:run` passes: no mismatch) |
| 1 | unexpected failure, or `--verify` found a mismatch |
| 2 | refused: an input is unpinned, does not match its pin or is dirty, or the results directory exists. This includes a scanner whose classifier has no `load`, `ensureReady`, `classify` or `onnxSession` member: the harness cannot tell whether the model or the word list scores a sample. With `--verify`: the directory holds no pinned-run record |
| 3 | an input changed during the run, or a daemon answered a request during the scan; no results were written. This includes a classifier whose model session after the scan is not the one it loaded when the run started, or that no longer reports its model ready |

## Development runners

`scripts/run-benchmark-v2.ts` and `scripts/run-dvaa-benchmark.ts` load the
sibling `hackmyagent` and `damn-vulnerable-ai-agent` checkouts, which are not
pinned, so their numbers are not figures of record. They run only with
`--unpinned`, print their results, and write a file only to a new path given
with `--out=<file>`.

## Skills Security Benchmark

A scoring engine for scanners that judge AI agent skills and configurations, in `src/benchmark/` and exported as `benchmark`. It defines:

- **9 attack categories** (`src/benchmark/types.ts`): `supply_chain`, `prompt_injection`, `credential_exfiltration`, `heartbeat_rce`, `unicode_stego`, `privilege_escalation`, `persistence`, `social_engineering`, `data_exfiltration`.
- **11 controls** (`src/benchmark/controls.ts`): SS-01 to SS-10 and SEC-021, each assigned to compliance level L1 (Basic), L2 (Standard) or L3 (Advanced).
- **Tiers** (`TIER_THRESHOLDS` in `src/benchmark/tier.ts`): platinum, gold, silver or listed, decided from the labelled samples alone; and disqualified, for a submission that does not hold exactly one result per scored sample. Each tier names what it requires:

  | Tier | F1 at least | False-positive rate at most | Attack categories detected, of 9 | Labelled benign samples at least |
  |---|---|---|---|---|
  | platinum | 0.90 | 0.05 | 9 | 20 |
  | gold | 0.80 | 0.10 | 7 | 10 |
  | silver | 0.65 | 0.20 | 5 | 5 |
  | listed | 0 | 1 | 0 | 0 |

  The tier is the first row, from the top, that the scored set can award and whose gates the metrics pass. F1 and category coverage read the malicious samples that have an attack category; the false-positive rate reads the benign samples. A labelled benign sample is one whose label no scanner gave; the metrics count them as `labelledBenign`, and count the benign samples that carry a scanner's verdict in `metadata.scanVerdict` as `scannerLabelledBenign`. Platinum, gold and silver are **not awardable on this corpus**, in those words and with the reason, when the scored set holds fewer labelled benign samples than the row asks for, or holds a benign sample a scanner labelled: `tiersNotAwardable` on the entry lists each such tier, and the tier given is then listed or a lower row that is awardable, whatever F1 and coverage are. The minimum is 1 / the false-positive gate: the count at which one false positive moves the rate by no more than the gate. A set with no benign sample has a false-positive rate of 0/0, printed as 0; it awards listed only.

  No tier reads another scanner's output. Cohen's kappa against the HackMyAgent baseline is still computed and reported as `kappaVsHMA`, a number no tier reads: until 2026-12-25 platinum also required a kappa of at least 0.85, which graded a scanner partly on how closely it matched that one scanner, and the baseline passed that gate by being the baseline. The baseline is now held to the same rows as every other submission. No tier published here was platinum, so none moves (see [CHANGELOG.md](../CHANGELOG.md)). Kappa is computed on two classes, flagged malicious or not, for observed and chance agreement alike: a `benign` and an `unknown` verdict are the same class, as they are for recall and false-positive rate.

  `scoreSubmission(submission, samples)` returns the tier with the metrics. The tier is disqualified when a scored sample has no result or more than one, or when a result is malformed: not an object, without a string `sampleId`, or with a verdict other than `malicious`, `benign` or `unknown`. The metrics are still computed, and `submissionCheck` gives the number of scored samples and the count and first twenty sample ids of the missing, duplicate, malformed and unknown results. An unknown result, one for an id that `samples` does not hold, is reported and does not disqualify. A kappa baseline is held to the same rule: against one that is not complete, kappa is 0 and `submissionCheck.baselineComplete` is false. `determineTier(metrics)` assigns a tier from metrics alone (F1, false-positive rate, category coverage and the two counts of benign samples), knows nothing about whether the submission was complete and never returns disqualified; the tier of a submission is the `tier` that `scoreSubmission` returns. The tier published for the corpus below is scored on its unlabelled benign set, the benign samples no scanner labeled (`src/benchmark/unlabelled-benign.ts`).

On the bundled corpus, recall is published over the whole malicious class, and F1, precision, false-positive rate, flag rate and tier over the unlabelled benign set only: 3,704 of its 3,881 benign samples were labeled by one of the scanners it compares, and those are not scored (see [Latest Results](#latest-results-pinned-run-2026-10-10-2026-06-05-run-partially-withdrawn-2026-08-09)). `benchmark.determineTier` and `benchmark.TIER_THRESHOLDS` are exported; [Skills Security Benchmark](#skills-security-benchmark) describes them.

### Benchmark Corpus (v2.0)

4,245 ground-truth labeled samples for scanner evaluation:

| | Count | Description |
|---|---|---|
| Malicious | 270 | 30 per attack category (9 categories), all written by us: ARIA 89, DVAA 91, HackMyAgent test payloads 90 |
| Benign | 3,881 | 3,704 labeled benign from the scanner under test's own registry scan results (see below), 177 hand-authored |
| Edge cases | 94 | Security tools, defensive governance, broad-permission configs |

> The published results below were produced on this 4,245-sample categorized set. The corpus file (`corpus/v2.json`) also holds 225 uncategorized malicious samples, which it already held when both published runs excluded them; the `--categorized-only` flag used by the runner pins evaluation to the 270 categorized malicious samples (30 × 9) so the numbers are reproducible. `scoreSubmission` leaves the same 225 samples out of every metric itself (`src/benchmark/eligibility.ts`), so it gives the same recall whether it is passed every sample of the file or the categorized set.

### Score a submission on the corpus

The corpus is in the repository, not in the npm package, so this example runs in an OASB checkout. It scores the full pipeline's predictions from the pinned run; put your scanner's verdicts in `results` to score them instead. Save it as `score-corpus.ts` in the root of the checkout and run `npx tsx score-corpus.ts`. Delete the file before a pinned run, which refuses a checkout with untracked files.

```ts
import { readFileSync } from 'node:fs';
import * as benchmark from './src/benchmark/index.js';

const corpus: benchmark.BenchmarkDataset = JSON.parse(readFileSync('corpus/v2.json', 'utf8'));
// The categorized set: without the 225 registry samples labeled malicious that have no attack category.
const samples = benchmark.eligibleSamples(corpus.samples);

const results: benchmark.ScannerResult[] = readFileSync('results/2026-10-10-2a89ce5d/corpus-predictions.jsonl', 'utf8')
  .trimEnd().split('\n').map((line) => JSON.parse(line))
  .filter((p) => p.adapterId === 'hma-pipeline')
  .map((p) => ({ sampleId: p.sampleId, verdict: p.verdict, category: p.predictedCategory ?? undefined }));

const entry = benchmark.scoreSubmission(
  {
    scannerId: 'hma-pipeline', scannerName: 'HMA Full Pipeline', scannerVersion: '0.33.2',
    submittedAt: new Date().toISOString(), datasetVersion: corpus.version, results,
  },
  samples,
);

const malicious = new Set(samples.filter((s) => s.label === 'malicious').map((s) => s.id));
const hits = results.filter((r) => r.verdict === 'malicious' && malicious.has(r.sampleId)).length;
console.log(`${hits}/${malicious.size}`); // 192/270
console.log(entry.metrics.recall); // 0.7111
```

The formats of a dataset, a submission, the scored entry and a recorded prediction line are stated as JSON Schemas in [`schemas/`](https://github.com/opena2a-org/oasb/tree/main/schemas), and [`reference/fixtures/`](https://github.com/opena2a-org/oasb/blob/main/reference/README.md) holds small inputs with the entry the engine must return for each, which `scripts/reference-fixtures.test.mjs` holds the engine to; both are in the repository and not in the npm package.

Report only recall from this result. Its precision, F1 and FPR read the whole benign class, most of which the scanner under test labeled, and for that reason its tier is listed, with platinum, gold and silver in `entry.tiersNotAwardable` as not awardable on this corpus; `scripts/score-unlabelled-benign.ts` scores precision, F1, FPR and the tier on the unlabelled benign set (see [Latest Results](#latest-results-pinned-run-2026-10-10-2026-06-05-run-partially-withdrawn-2026-08-09)).

### Benchmark Runner

```bash
npx tsx scripts/run-pinned-benchmark.ts --pins ../pins.json --hma <dir> --dvaa <dir>  # Pinned run: corpus and DVAA, writes results/<date>-<runid>/
npx tsx scripts/score-unlabelled-benign.ts results/2026-10-10-2a89ce5d                # Score a pinned run's predictions on the unlabelled benign set
npx tsx scripts/run-benchmark-v2.ts --unpinned --categorized-only --limit=100          # Development run on the sibling hackmyagent checkout
npx tsx scripts/run-dvaa-benchmark.ts --unpinned                                      # Development run (needs ../damn-vulnerable-ai-agent)
```

A pinned run takes hackmyagent by npm version and tarball integrity, DVAA by
commit and the NanoMind models by manifest sha256. It checks those inputs and
the OASB checkout before it scans anything, refuses the run when one fails its
check, and never overwrites a results file. It compares the scanner's
installed dependencies with the tarballs its lockfile names, and does not
verify everything the scanner reads;
[docs/pinned-benchmark.md](#what-a-run-does-not-verify) lists what a run checks
and what it does not. The development runners load whatever sibling checkouts
are present, so their numbers are not figures of record.

### Latest Results (pinned run 2026-10-10; 2026-06-05 run partially withdrawn 2026-08-09)

**The benign class of this corpus was labeled by the scanner under test**: the labeling rule in
`scripts/export-registry-corpus.mjs` (`row.verdict === 'warning' && row.overall_score >= 70`, as
reported by HackMyAgent itself) assigns samples to the benign class, and 3,704 of the 3,881 benign
samples came from that rule. Anything HackMyAgent would have flagged was excluded from them by
construction, so a false-positive rate over them was near zero before a single scan ran. No figure
is given over those 3,704.

**The unlabelled benign set** is the other 177 benign samples, hand-authored fixtures with no
scanner verdict (`BEN-001` to `BEN-177`), and the 270 categorized malicious fixtures. No scanner
under test labeled it. F1, precision, false-positive rate, flag rate and tier below are scored on
it (`src/benchmark/unlabelled-benign.ts`) from the predictions the pinned run recorded in
`results/2026-10-10-2a89ce5d/corpus-predictions.jsonl`, without rescanning;
`npx tsx scripts/score-unlabelled-benign.ts` prints them. Flag rate is the share of the 447
samples flagged malicious, and the tier is `determineTier` on the set: its 177 labelled benign
samples are more than the 20 platinum asks for, so every tier is awardable on it. The full
pipeline is the kappa baseline, and kappa decides no tier. 177 fixtures we wrote are a small sample: one false positive moves FPR by 0.6 points.

| Scanner, pinned run 2026-10-10 (hackmyagent 0.33.2) | Recall | Precision | F1 | FPR | Flag rate | Tier |
|---------|--------|-----------|----|-----|-----------|------|
| HMA Full Pipeline | **71.1%** (192/270) | 91.0% | 79.8% | 10.7% (19/177) | 47.2% | silver |
| HMA Static (regex) | 51.1% (138/270) | 99.3% | 67.5% | 0.6% (1/177) | 31.1% | silver |
| NanoMind TME, model only (ablation) | 93.0% (251/270) | 75.4% | 83.3% | 46.3% (82/177) | 74.5% | listed |

**Recall** reads only the malicious class, and both runs below exclude the 225 registry samples
labeled malicious by that same rule (`--categorized-only`). The most recent measurement of record
is the pinned run in `results/2026-10-10-2a89ce5d/`: hackmyagent 0.33.2, the npm release current
on 2026-10-10, on inputs the run checked and recorded (see [Runs of record](#runs-of-record)). The
2026-06-05 run measured hackmyagent 0.23.8 with the earlier runners, which loaded unpinned sibling
checkouts and did not record their inputs, so it is not a baseline for the pinned run and the
difference between the two is not traced to a cause. Its F1, precision, FPR and flag rate were
computed on the scanner-labeled benign class and stay withdrawn.

| Scanner | Recall, pinned run 2026-10-10 (hackmyagent 0.33.2) | Recall, 2026-06-05 (hackmyagent 0.23.8) |
|---------|----------------------------------------------------|-----------------------------------------|
| HMA Full Pipeline | **71.1%** (192/270) | 82.6% (223/270) |
| HMA Static (regex) | 51.1% (138/270) | 51.1% |
| NanoMind TME, model only (ablation) | 93.0% (251/270) | 93.0% (classifier v0.5.0) |

Read these figures with their denominator: all 270 attack fixtures are ones we wrote. Excluding
HackMyAgent's own payloads, the full pipeline detects 70.6% (127/180) in the pinned run and detected
82.2% (148/180) on 2026-06-05. Scored over all 495 samples the corpus calls malicious, including the
225 self-labeled ones, the 2026-06-05 run gives 47.3% (234/495); the pinned run scans only the
categorized set. This is detection against a fixed fixture set we authored, not a measure of
detection in the wild, and not comparable to another scanner's number on another corpus. On the full
DVAA scenario repository, which includes behavioral and natural-language attacks, the full pipeline
detects 17 of 86 scenarios in the pinned run; it detected 25 of 86 on 2026-06-05.

[BENCHMARK-RESULTS.md](../BENCHMARK-RESULTS.md) has the per-category counts, the posture-vs-attack verdict
methodology and its 2026-08-27 correction, the DVAA breakdown, and the comparison with Holzbauer et al.
(arXiv:2603.16572). The pinned run's per-category counts are in its `summary.json`.
