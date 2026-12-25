# Benchmark results

Each folder here is a run folder: the files one run of the pinned benchmark
wrote. The pinned benchmark scans the v2.0 corpus (`corpus/v2.json`) and the
DVAA scenarios with the hackmyagent scanner, on inputs recorded in the run. The
benchmark, its pins and its figures are described in
[docs/pinned-benchmark.md](../docs/pinned-benchmark.md); this page does not
repeat them.

The runs of the external skill-scanner benchmark (`scripts/external-skill-benchmark.ts`)
are also written under `results/`, in folders named differently
(`results/<date>-<corpus>-<instrument>-<arm>-<runId>/` by default). None is
committed today, and this page does not describe them.

## How a folder is named

`<date>-<runid>`, for example `2026-10-10-2a89ce5d`.

- The date is the UTC date of the run's start (`startedAt` in `record.json`),
  as `YYYY-MM-DD`.
- The id is the `runId` option of the harness when one is given;
  otherwise the harness makes it from four random bytes written as
  eight hex characters (`src/benchmark/pinned/harness.ts`). A given id may hold
  only lowercase letters, digits and single hyphens. The id is not a commit or
  a hash of any input; the commits and hashes are in `record.json`.

## What is in a run folder

| File | What it is |
|---|---|
| `corpus-predictions.jsonl` | One line per corpus sample and adapter: sample id, label, category, source, artifact type, verdict, predicted category, and what scored it (`nanomind`). |
| `dvaa-predictions.jsonl` | One line per DVAA scenario: detected or not, attack findings, the verdict for each vulnerable file, and what scored it (`nanomind`). |
| `summary.json` | Detection over the malicious class, per adapter and per category, for the corpus and the DVAA scenarios, and what scored the samples (`nanomindUse`, v2 and v3 runs). It computes no F1, precision or false-positive rate; its `note` says why. |
| `record.json` | The inputs of the run: the schema (`oasb-pinned-run/v1`, `v2` or `v3`), the run id, start and finish times, the OASB commit and corpus sha256, the hackmyagent version, integrity and tarball sha256, the DVAA commit, the NanoMind manifest sha256 and file list, the other model sources checked, the Node.js version, and the names of the three output files. A v2 or v3 record also holds `nanomindUse`. A v3 record gives each output file as `{ file, sha256, lines }` and holds `verdictDigest`, a sha256 of the corpus verdicts and one of the DVAA verdicts. |

The columns of each file are described in
[What a run writes](../docs/pinned-benchmark.md#what-a-run-writes).

## What writes a run folder

`scripts/run-pinned-benchmark.ts`, which calls the harness in
`src/benchmark/pinned/`. Its usage (from `src/benchmark/pinned/cli.ts`):

```bash
npx tsx scripts/run-pinned-benchmark.ts --pins <file> --hma <dir> --dvaa <dir>
npx tsx scripts/run-pinned-benchmark.ts --observe --hma <dir> --dvaa <dir>
```

The second form prints the pin values of the given inputs and writes nothing.
How to prepare the inputs and the pin file is in
[docs/pinned-benchmark.md](../docs/pinned-benchmark.md#prepare-the-inputs).
The harness creates the folder only if it does not exist and opens each file
for exclusive creation, so a run never writes over an earlier result.

## How to check a run folder

```bash
npm run verify:run -- results/<dir>
```

It recomputes the sha256 and line count of each output file (v3 runs) and the
two verdict digests (runs of any schema), prints them, and exits 1 when one
differs from the record. A v1 or v2 record holds none of them, so for those
runs it prints the digests and has nothing to compare them with. What the
digests cover is in
[What a run writes](../docs/pinned-benchmark.md#what-a-run-writes).

## What reads run folders

- `src/benchmark/pinned/runs-of-record.test.ts` reads every folder under
  `results/` except those whose `record.json` has the external benchmark's
  schema. It checks that the folder holds exactly the four files, that the
  folder name is the start date and run id of the record, that the record names
  its inputs, that every count in `summary.json` is the one the two
  predictions files give, that the files of a v3 run match the hashes and
  digests in its record, and that runs with equal pins have equal verdict
  digests.
- `npm run verify:run` (`src/benchmark/pinned/verify.ts`) reads the one run
  folder it is given.
- `scripts/external-skill-benchmark.test.mjs` reads the folders under
  `results/` whose `record.json` has the external benchmark's schema.
- `scripts/score-unlabelled-benign.ts` reads the `corpus-predictions.jsonl` of
  one run folder, given as its argument; without one it reads
  `results/2026-10-10-2a89ce5d`.

The code does not show that anything else reads these files. Whether people or
other repositories read them is not recorded here.

## Are recorded runs edited

The harness never overwrites or edits a run folder after writing it, and
`runs-of-record.test.ts` fails when a summary cannot be recomputed from its
predictions, when a file of a v3 run does not match its record, or when two
runs with equal pins differ in a verdict. The code does not enforce that nobody
edits a committed folder by hand beyond those checks: the record is not signed,
so an edit that also rewrites the hashes in `record.json` is seen only when
another run with equal pins disagrees. Git history of `results/` holds only the commits
that added the two folders below. A run is corrected by a new run, not by
changing an old one.

## The folders today

- `2026-10-10-2a89ce5d/`: the v2 pinned run of record (schema
  `oasb-pinned-run/v2`), started 2026-10-10 on OASB commit `28644f1cef84`,
  with hackmyagent 0.33.2. It records what scored each sample.
- `2026-10-10-d8306ef8/`: the earlier v1 pinned run (schema
  `oasb-pinned-run/v1`), started 2026-10-10 on OASB commit `b9519c65d409`,
  on the same corpus and the same hackmyagent, DVAA and NanoMind inputs. It
  does not record what scored its samples.
