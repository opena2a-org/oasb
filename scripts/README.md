# Scripts

The files in `scripts/`: what each one does, how it is run, what it reads and
writes, and who runs it. The entries are grouped by purpose. Each statement
comes from the script's own header and code, from `package.json` or from the
workflow files in `.github/workflows/`.

The test suite in this page means `npm run test:scripts`, the `node --test`
command in `package.json` that runs the `*.test.mjs` files of this folder.
`npm test` runs it first, as its `pretest` script, and then `vitest run`. The
workflows `ci.yml` and `release.yml` run `npm test -- --exclude src/e2e/`, so
a script the test suite runs is also run there. `npm run smoke` runs
`scripts/release-smoke.sh`, which no workflow runs.

A script written as `.mjs` runs with `node`. A script written as `.ts` runs
with `npx tsx`, through the `tsx` devDependency.

## Checks of the README and the docs

### `check-readme.mjs`

- What it does: checks the README's layout and links. The README stays under
  a maximum number of lines, its first H2 is "Quick Start", a runnable command
  comes early, and each relative link and `#anchor` it reads resolves. It also
  holds every test count the README states to the suite, a set of wording
  rules (commands the published CLI does not have, the recall-only wording of
  the Scanner Benchmark, `as of <date>` on dated pages, static badges, vitest
  captures, OASB-1 levels in shell comments), and the skipped marks of the
  MITRE ATLAS coverage tables. The header of the file lists each check.
- How it is run: `npm run check:readme`, or
  `node scripts/check-readme.mjs [--tests <report.json> | --no-counts] [path/to/README.md]`.
- Reads: `README.md`, the pages of `README_PAGES` in `readme-counts.mjs`, each
  `.md` page a link it reads leads to, and the files those links name. For the
  counts it collects the suite with vitest, or reads the vitest JSON report
  that `--tests` names; `--no-counts` skips the counts and the checks that
  read the suite.
- Writes: nothing.
- Run by: `release-smoke.sh` (`npm run smoke`), with `--no-counts`.
  `check-readme.test.mjs` and `check-readme-time.test.mjs` in the test suite
  run it on fixtures, and the first also runs it, with `--no-counts`, on the
  repository's own README.

### `check-test-counts.mjs`

- What it does: the README test-count drift guard. It compares every test
  count the README and the pages of `README_PAGES` state with a vitest JSON
  report of the full suite, including each row of the What Gets Tested table.
  It fails a file in which E2E-001 cases were skipped as inconclusive and no
  case passed with the product's own event, as not measured.
- How it is run: `node scripts/check-test-counts.mjs <vitest-results.json> [path/to/README.md]`.
- Reads: the vitest JSON report, the README, the pages of `README_PAGES`, and
  the scenario files under the README's directory for the MITRE ATLAS counts.
- Writes: nothing.
- Run by: `release-smoke.sh` (`npm run smoke`), on the report of a full run
  of the suite. `check-test-counts.test.mjs` in the test suite runs it on
  fixtures.

### `check-owasp-mapping.mjs`

- What it does: holds the scenario files and `docs/owasp-agentic-mapping.md`
  to the claim that each attack scenario is mapped to the OWASP Top 10 for
  Agentic Applications (2026). Each scenario file has one `// OWASP Agentic:`
  line with published IDs and titles; the page has a heading per ID, lists
  each scenario under the IDs its header names, and has a coverage summary
  and a gaps table that agree with the files.
- How it is run: `node scripts/check-owasp-mapping.mjs [path/to/repo]`.
- Reads: the `*.test.ts` files under `src/atomic`, `src/integration`,
  `src/baseline` and `src/e2e`, and `docs/owasp-agentic-mapping.md`.
- Writes: nothing.
- Run by: the test suite. `check-owasp-mapping.test.mjs` runs it on the
  repository and on fixtures.

### `check-mitre-atlas-mapping.mjs`

- What it does: holds `docs/mitre-atlas-mapping.md` to the scenario files.
  Every scenario ID the page names is the ID of a scenario file, every ATLAS
  identifier it writes has the form of one (`AML.T0000`, `AML.T0000.000`,
  `AML.TA0000` or `AML.M0000`; no network is used, so only the form is
  checked), and the page lists each scenario under exactly the techniques the
  file's `// ATLAS:` line names, or in the table of defensive and capability
  tests when the file has no such line. Each problem is one line with the
  page's line number.
- How it is run: `node scripts/check-mitre-atlas-mapping.mjs [path/to/repo]`.
- Reads: the `*.test.ts` files under `src/atomic`, `src/integration`,
  `src/baseline` and `src/e2e`, and `docs/mitre-atlas-mapping.md`.
- Writes: nothing.
- Run by: the test suite. `check-owasp-mapping.test.mjs` runs it on the
  repository, on page texts written in the test and on fixtures.

### `check-maturity-page.mjs`

- What it does: checks `docs/shield-maturity-extension.md`, the page that
  proposes the SM tests. Every MITRE ATLAS technique ID it writes has a
  heading in `docs/mitre-atlas-mapping.md`, with the same name where the page
  gives one. While no test file exists under `src/maturity`, the page carries
  the `> **Status: proposal.**` line and says `not measured` wherever it
  speaks of Shield coverage; once one exists, the status line must go.
- How it is run: `node scripts/check-maturity-page.mjs [path/to/repo]`.
- Reads: `docs/shield-maturity-extension.md`, `docs/mitre-atlas-mapping.md`
  and the file list of `src/maturity`.
- Writes: nothing.
- Run by: the test suite. `check-maturity-page.test.mjs` runs it on the
  repository and on fixtures.

### `check-documented-commands.mjs`

- What it does: runs three commands the README documents and holds each to
  what the README says: `OASB_ADAPTER=llm-guard` on a capability-gated
  scenario file and an OS-level one, `OASB_ADAPTER=./<dir>/my-adapter.js` with
  an adapter that declares no capabilities, and the "Use as a library"
  example in a fresh install of the packed checkout. The first two must skip
  every test and make vitest exit 2; the library example must exit 0.
- How it is run: `node scripts/check-documented-commands.mjs [path/to/checkout]`.
  The checkout must be installed (`npm ci`) and built (`npm run build`).
- Reads: the README's "Use as a library" section and the checkout. The
  library step installs the tarball's dependencies from the npm registry.
- Writes: a temporary directory `.oasb-smoke-adapter-*` in the checkout for
  the adapter, and a temporary directory under the system's temp folder for
  the vitest reports, the tarball and the fresh project. It removes both.
- Run by: `release-smoke.sh` (`npm run smoke`). In the test suite,
  `check-documented-commands.test.mjs` runs it only with `--help` and an
  option it does not take, and tests its exported functions, as does
  `library-example.test.mjs`.

### `readme-counts.mjs`

- What it does: holds the test counts the README and its pages state, as one
  list (`STATEMENTS`), with the pages that took text from the README
  (`README_PAGES`), the scenario directories (`SCENARIO_DIRS`) and the
  functions that count a vitest report. When the wording of a count changes,
  `STATEMENTS` is updated here.
- How it is run: it has no command. `check-readme.mjs`,
  `check-test-counts.mjs`, `check-owasp-mapping.mjs`,
  `check-mitre-atlas-mapping.mjs`, `check-documented-commands.mjs`,
  `scenario-report.mjs` and `scenario-floor.ts` import it.
- Reads and writes: nothing of its own.
- Run by: the scripts that import it. `check-readme.test.mjs`,
  `check-test-counts.test.mjs` and `oasb-bin.test.mjs` import it.

### `character-references.mjs`

- What it does: reads the backslash escapes and character references in a
  link's target, as CommonMark reads a Markdown link destination
  (`destinationText()`), as a browser reads an HTML attribute value
  (`attributeValue()`), and as markdown-it 14.1.0 reads the start of a
  reference definition's destination (`markdownItDestination()`).
- How it is run: it has no command. `check-readme.mjs` imports it to read the
  targets of links.
- Reads and writes: nothing.
- Run by: `check-readme.mjs`. `check-readme.test.mjs` tests it.

## Checks against the pinned scanner release

### `check-vendor.mjs`

- What it does: checks that `src/benchmark/hma-ids.json` holds the ids of the
  hackmyagent release that `VENDOR.json` pins. It packs that release from the
  npm registry, or reads the tarball `--tarball` names, and refuses a tarball
  whose sha512 is not the pinned integrity. From the tarball it reads, as
  data and without running it, the ids of the release's checks and families
  (the keys and values of `TAXONOMY_MAP` in `dist/hardening/taxonomy.js`) and
  of its attack payloads (the `id` of each entry of a module of
  `dist/attack/payloads/`, written with the prefix `ATK-`), and compares them
  byte for byte with the file. It does not read or write
  `bin/oasb-1-checklist.json`, the benchmark's list of the OASB-1 controls.
- How it is run: `npm run check:vendor`, or
  `node scripts/check-vendor.mjs [--write] [--tarball <file>] [path/to/repo]`.
- Reads: `VENDOR.json`, the hackmyagent tarball and
  `src/benchmark/hma-ids.json`.
- Writes: with `--write`, the ids to `src/benchmark/hma-ids.json`, in place
  of the comparison. It packs the tarball into a temporary directory and
  removes it.
- Run by: the test suite. `check-vendor.test.mjs` runs it with `--tarball` on
  the pinned release, which it packs from the npm registry, on copies of the
  repository's files. A person runs `--write` after changing the pin in
  `VENDOR.json`. `benchmark-references.test.mjs` holds the references of
  `src/benchmark/controls.ts` to the id file.

### `fetch-vendor.mjs`

- What it does: leaves a copy of the tarball of the hackmyagent release that
  `VENDOR.json` pins in `node_modules/.cache/oasb-vendor/`, as
  `hackmyagent-<version>.tgz`, so that a run with no network has it.
  `check-vendor.mjs`, `control-drift.mjs` and the tests of both read that
  copy in place of packing the release when its sha512 is the pinned
  integrity, and pack from the npm registry when it is not.
- How it is run: `npm run vendor:fetch`, or
  `node scripts/fetch-vendor.mjs [path/to/repo]`. It exits 0 when the cache
  holds the pinned tarball, and 1, with one line, when the release could not
  be packed or the tarball packed has another integrity.
- Reads: `VENDOR.json` and the copy in the cache folder. It packs the
  release from the npm registry when the copy is missing or has another
  integrity.
- Writes: the copy, when the tarball packed has the pinned integrity.
  Nothing when a verified copy is already there, and no file when the
  integrity differs.
- Run by: a person or a setup step, while the registry can be reached. No
  workflow runs it. `check-vendor.test.mjs` runs it on a temporary directory
  with a stand-in `npm`.

### `control-drift.mjs`

- What it does: reports where a scanner's copy of the list of OASB-1 controls
  differs from the benchmark's list, `bin/oasb-1-checklist.json`. The copy it
  reads is the OASB-1 catalogue of the hackmyagent release that `VENDOR.json`
  pins, read as data from the release's tarball with the functions of
  `check-vendor.mjs`. It compares the standard, its title and version, the
  controls each has and their order, and each control's name, level,
  category, requirement, steps, verification and mapped checks. It prints
  each difference on a line that starts with `DRIFT` and names the release,
  then the number of differences; without one it prints `No drift`. It is
  not part of grading: a difference is drift of the scanner, and changes
  neither the benchmark's file nor a score.
- How it is run: `npm run check:drift`, or
  `node scripts/control-drift.mjs [--tarball <file>] [path/to/repo]`. It
  exits 0 when the comparison was made, with or without drift, and 1 when
  the release or the benchmark's file could not be read.
- Reads: `VENDOR.json`, the hackmyagent tarball and
  `bin/oasb-1-checklist.json`.
- Writes: nothing. It packs the tarball into a temporary directory and
  removes it.
- Run by: a person. No test, build or scoring script runs it on the
  repository's files to decide a result. `control-list.test.mjs` runs it on
  the pinned release, which it packs from the npm registry, and on copies of
  the list with changes planted in them.

## The checklist page

### `checklist-page.mjs`

- What it does: writes `docs/oasb-1-checklist.md`, the OASB-1 checklist as a
  page, from `bin/oasb-1-checklist.json`, the benchmark's list of the OASB-1
  controls and the file the checklist command prints. The counts the page
  states, its Levels table, its Verification list and the section of each
  control are written from the list, so a control added to the list reaches
  the page when the script is run again. With `--check` it writes nothing
  and says whether the page is the one it would write.
- How it is run: `npm run checklist:page`, or
  `node scripts/checklist-page.mjs [--check] [path/to/repo]`. It exits 0
  when the page was written, or with `--check` when the page is the one it
  writes, and 1 when the list could not be read, or with `--check` when the
  page differs or is missing.
- Reads: `bin/oasb-1-checklist.json` and, with `--check`,
  `docs/oasb-1-checklist.md`.
- Writes: `docs/oasb-1-checklist.md`, without `--check`.
- Run by: a person, after a change to the list. `oasb-1-checklist.test.mjs`
  compares the committed page byte for byte with the page the script writes
  from the list, and runs the script on a copy of the list in a temporary
  directory with a made-up control added.

## Release smoke

### `release-smoke.sh`

- What it does: simulates a new user. It clones the current HEAD into a
  temporary directory with no sibling checkouts and, in the clone, runs
  `check-readme.mjs --no-counts`, `npm ci`, `npm run test:scripts`,
  `npm run build`, the full vitest suite with a JSON report,
  `check-test-counts.mjs` on that report, a check of the `npm pack` file list
  (required files present, no forbidden files), and
  `check-documented-commands.mjs`.
- How it is run: `npm run smoke`. Its header says to run it before every
  release; `docs/testing/release-smoke.md` documents it.
- Reads: the repository's HEAD, through `git clone`, and the npm registry.
- Writes: only in the temporary directory, which it removes on exit.
- Run by: a person by hand. No workflow runs it. `check-readme.test.mjs`,
  `check-test-counts.test.mjs` and `check-documented-commands.test.mjs` read
  the file.

## Parts of every vitest run

`vitest.config.ts` registers these two files as `globalSetup`, so they run in
every vitest run, including `npm test`, the vitest steps of `ci.yml` and
`release.yml`, and the full run in the release smoke.

### `record-adapter.mjs`

- What it does: records which adapter a run selected beside the run's JSON
  report, so that `npm run report` names the product the results come from.
  The record holds the `OASB_ADAPTER` value (`arp` when it is unset) and the
  product, version and capabilities the adapter declares.
- How it is run: by vitest, as a global setup; it has no command.
- Reads: `OASB_ADAPTER` and the adapter it selects
  (`src/harness/create-adapter.ts`).
- Writes: at teardown, `<report>.adapter.json` beside the JSON report
  (`test-results.adapter.json` for `test-results.json`), and only when this
  run wrote the report.
- Run by: every vitest run. `scenario-report.test.mjs` tests it.

### `scenario-floor.ts`

- What it does: after a run, writes one line to stderr saying how many of the
  run's attack scenario tests were evaluated (passed or failed), and sets exit
  code 2 when none was, or when the run's results could not be read. A run
  that selects no scenario test gets no line and keeps its exit code. It is
  kept outside `src/` so that it is not compiled into `dist`.
- How it is run: by vitest, as a global setup; it has no command.
- Reads: the run's test results, from vitest.
- Writes: the line to stderr, and the exit code.
- Run by: every vitest run. `scenario-floor.test.mjs` tests it, and
  `e2e-001-runs-alone.test.mjs` and `scenario-report.test.mjs` read it.

## The scenario report

### `generate-report.ts`

- What it does: writes `REPORT.generated.md`: the package name and version,
  the product under test, the pass/fail summary of the attack scenarios, the
  MITRE ATLAS and OWASP Agentic coverage read from the headers of the scenario
  files, and the known gaps of the reference adapter. `REPORT.md`, which is
  tracked, is a recorded run and is not overwritten.
- How it is run: `npx vitest run --reporter=json --outputFile=test-results.json`,
  then `npm run report -- test-results.json`. Without an argument it reads
  `test-results.json` in the current directory; when the results file does
  not exist it writes nothing and exits 1.
- Reads: the vitest JSON report, the adapter record beside it
  (`record-adapter.mjs`), `package.json` and the scenario files.
- Writes: `REPORT.generated.md` in the current directory.
- Run by: a person by hand. `scenario-report.test.mjs` in the test suite runs
  it, through the pinned tsx.

### `scenario-report.mjs`

- What it does: builds the report that `generate-report.ts` writes. It reads
  the `// ATLAS:` and `// OWASP Agentic:` lines of each scenario file's header,
  the counts and status of each file from a vitest JSON report, and the
  product from the adapter record. It also holds the functions that write and
  read that adapter record.
- How it is run: it has no command. `generate-report.ts` and
  `record-adapter.mjs` import it.
- Reads: the scenario files, `package.json`, a vitest JSON report and its
  adapter record, when the importing script asks.
- Writes: `REPORT.generated.md` and the adapter record, when the importing
  script asks.
- Run by: the scripts that import it. `scenario-report.test.mjs` tests it;
  `check-owasp-mapping.test.mjs` and `doc-facts.test.mjs` read it.

## Benchmark runners

### `run-pinned-benchmark.ts`

- What it does: the pinned benchmark harness. It scans the v2 corpus and every
  DVAA scenario with a pinned hackmyagent release, DVAA commit and NanoMind
  model set, and refuses unpinned or dirty inputs before scanning anything.
  With `--observe` it prints the pin values of the given inputs and scans
  nothing. The harness itself is `src/benchmark/pinned/`; this file starts its
  command line. `docs/pinned-benchmark.md` describes it.
- How it is run:
  `npx tsx scripts/run-pinned-benchmark.ts --pins <file> --hma <dir> --dvaa <dir>`,
  or `npx tsx scripts/run-pinned-benchmark.ts --observe --hma <dir> --dvaa <dir>`.
  `npm run verify:run -- results/<dir>` runs it with `--verify`, which
  recomputes the file hashes and verdict digests of a written run, scans and
  writes nothing, and exits 1 on a mismatch with the run's record.
- Reads: the pins file, the hackmyagent and DVAA directories named on the
  command line, and `corpus/v2.json`.
- Writes: a new `results/<date>-<runid>/` folder, which
  [results/README.md](../results/README.md) describes. `--observe` writes
  nothing.
- Run by: a person by hand. No workflow runs it.

### `run-benchmark-v2.ts`

- What it does: the unpinned development runner. It runs the HMA pipeline
  adapters against `corpus/v2.json` and prints recall, per-category detection,
  timing, a comparison summary, and precision, F1, FPR, flag rate and tier on
  the unlabelled benign set. It loads the sibling hackmyagent checkout, so its
  header says its numbers are not figures of record. It refuses to run
  without `--unpinned`.
- How it is run:
  `npx tsx scripts/run-benchmark-v2.ts --unpinned [--limit=N] [--adapter=ADAPTER] [--out=FILE]`,
  with `tme-only`, `pipeline`, `static` or `all` (the default) as the adapter.
  `--categorized-only` leaves out the registry samples labeled malicious that
  have no attack category.
- Reads: `corpus/v2.json` and the hackmyagent checkout beside this repository
  (`../hackmyagent`).
- Writes: with `--out=FILE`, its results as JSON to a new file; it never
  writes over a file that exists. Without `--out` it writes nothing.
- Run by: a person by hand. No test runs it; `dev-run-summary.test.mjs` tests
  what it prints, and `doc-facts.test.mjs` reads its `METHODOLOGY_NOTE`.

### `dev-run-summary.mjs`

- What it does: the lines `run-benchmark-v2.ts` prints for each adapter and in
  its comparison summary.
- How it is run: it has no command. `run-benchmark-v2.ts` imports it.
- Reads and writes: nothing.
- Run by: `run-benchmark-v2.ts`. `dev-run-summary.test.mjs` tests it.

### `run-dvaa-benchmark.ts`

- What it does: the unpinned DVAA runner. It runs the HMA pipeline against
  every DVAA scenario, each of which states the check IDs that should fire,
  and prints what was detected. Its header says its numbers are not figures
  of record. It refuses to run without `--unpinned`.
- How it is run: `npx tsx scripts/run-dvaa-benchmark.ts --unpinned [--out=FILE]`.
- Reads: the hackmyagent checkout at `../hackmyagent` and the scenarios of the
  damn-vulnerable-ai-agent checkout at `../damn-vulnerable-ai-agent`.
- Writes: with `--out=FILE`, its results as JSON to a new file; it never
  writes over a file that exists. Without `--out` it writes nothing.
- Run by: a person by hand. No test runs it.

### `run-benchmark.ts`

- What it does: the deprecated v1 runner. It prints that it is deprecated and
  the commands of the pinned harness and of `run-benchmark-v2.ts`, and exits
  1. The code after that, which ran heuristic adapters against the v1 corpus,
  does not run; the header says it is kept for reference.
- How it is run: the file gives no usage line of its own;
  `src/benchmark/pinned/pinned.test.ts` starts it with `vite-node`.
- Reads and writes: nothing.
- Run by: `src/benchmark/pinned/pinned.test.ts` in the vitest suite runs it
  and checks the commands it prints.

### `score-unlabelled-benign.ts`

- What it does: scores a pinned run on the unlabelled benign set
  (`src/benchmark/unlabelled-benign.ts`), and prints precision, recall, F1,
  false-positive rate, flag rate and tier for every scanner in the run. It
  scans nothing.
- How it is run: `npx tsx scripts/score-unlabelled-benign.ts [results/<date>-<runid>]`.
  The run defaults to `results/2026-10-10-2a89ce5d`.
- Reads: the run's `corpus-predictions.jsonl` and `corpus/v2.json`.
- Writes: nothing.
- Run by: a person by hand. `unlabelled-benign.test.mjs` in the test suite
  calls its `scoreRun` on the default run.

## External skill-scanner benchmark

### `run-external-skill-benchmark.ts`

- What it does: the command line of the external skill-scanner benchmark. It
  passes its arguments to `runCli` in `external-skill-benchmark.ts`.
- How it is run:
  `npx tsx scripts/run-external-skill-benchmark.ts --corpus <dir> --scanner hackmyagent@<version> --instrument check --network off`;
  `--help` lists every option.
- Reads and writes: what `external-skill-benchmark.ts` reads and writes.
- Run by: a person by hand. The four `external-skill-*.test.mjs` files in the
  test suite run it on fixture corpora.

### `external-skill-benchmark.ts`

- What it does: the runner of the external skill-scanner benchmark, as a
  library. It scans every sample directory of a third-party skill corpus with
  a pinned scanner release, each sample in its own child process with a fresh
  `HOME` and `TMPDIR` and a reduced environment, and scores each sample with
  the verdict rule of `src/benchmark/hma-pipeline-adapter.ts`. The offline arm
  denies the child network access and first checks that a connect attempt is
  refused. Its switches also verify a run (`--verify`), re-score one
  (`--rescore`), export a blind annotation stream (`--annotation-export`) and
  build a transfer corpus (`--transfer`).
- How it is run: through `run-external-skill-benchmark.ts`.
- Reads: the corpus directory, the scanner release or `--scanner-dir`, and the
  files other options name (earlier run directories, an adjudication record,
  an annotation key, a Parquet release table and its split file).
- Writes: a run directory, `results/<date>-<corpus>-<instrument>-<arm>-<runId>/`
  by default or the one `--out` names, holding `record.json`,
  `predictions.jsonl` and `summary.json`. It writes the directory as
  `<out>.incomplete/` and renames it when the run is complete. Other switches
  write the annotation export and key, a re-score, or a transfer corpus, where
  their options say.
- Run by: `run-external-skill-benchmark.ts`. `external-skill-benchmark.test.mjs`
  tests it, and `src/benchmark/pinned/runs-of-record.test.ts` reads it.

### `external-skill-adjudication.ts`

- What it does: the adjudicated arm of the external benchmark: which samples
  leave both classes before a scanner is scored (contested benign/malicious
  pairs, and samples a blind human adjudication gives another class or
  drops), and whether the adjudicated row is labeled `interim`, `adjudicated`
  or `advisory`.
- How it is run: it has no command. `external-skill-benchmark.ts` and
  `external-skill-annotation.ts` import it.
- Reads: the corpus's sample files, the annotation key and the adjudication
  record, one JSON object per line.
- Writes: nothing.
- Run by: the external benchmark. `external-skill-adjudication.test.mjs` tests
  it.

### `external-skill-annotation.ts`

- What it does: the blind annotation stream of the external benchmark: every
  benign sample of a corpus and a seeded draw of malicious decoys, copied
  under position ids in one seeded order, for two human annotators and an
  adjudicator, without any class, label or scanner field. It checks an export
  against its key before the export is published.
- How it is run: it has no command. `external-skill-benchmark.ts` imports it
  for `--annotation-export` and `--verify-export`.
- Reads: the corpus and, with `--flip-list`, lists of sample keys.
- Writes: the export (`stream.txt` and one directory per item) and, outside
  it, the key that maps each item to its sample.
- Run by: the external benchmark. `external-skill-annotation.test.mjs` tests
  it.

### `external-skill-transfer.ts`

- What it does: the transfer corpus of the external benchmark. It reads a
  release table (Parquet) and its split file at a pinned revision and sha256,
  sorts each identity of the chosen split into a cell (excluded, advisory or
  gate) against the `SKILL.md` files of a reference corpus, and can write the
  cells as a corpus the runner scans.
- How it is run: it has no command. `external-skill-benchmark.ts` imports it
  for `--transfer`.
- Reads: the Parquet file, the split file and the reference corpus.
- Writes: with `--out <dir>`, `<dir>/corpus` (a git repository of one commit,
  one `SKILL.md` per identity) and `<dir>/manifest.json`.
- Run by: the external benchmark. `external-skill-transfer.test.mjs` tests it.

### `parquet-columns.ts`

- What it does: reads named top-level columns of a Parquet file with nothing
  beyond Node itself. It reads the subset of the format a release table of one
  row per sample uses, and refuses other parts of the format by name.
- How it is run: it has no command. `external-skill-transfer.ts` imports it.
- Reads: the Parquet file it is given.
- Writes: nothing.
- Run by: the transfer corpus. `external-skill-transfer.test.mjs` tests it.

## Corpus tools

[corpus/README.md](../corpus/README.md) describes the files these two scripts
read and write.

### `merge-corpus.mjs`

- What it does: builds `corpus/v2.json`. It starts from the samples of
  `corpus/v1.json`, adds those of each `corpus/batch-*.json` in name order and
  then those of `corpus/registry-corpus.json`, and keeps the first sample of
  each id.
- How it is run: `node scripts/merge-corpus.mjs`.
- Reads: `corpus/v1.json`, `corpus/batch-*.json` and
  `corpus/registry-corpus.json`.
- Writes: `corpus/v2.json`.
- Run by: a person by hand. No test or workflow runs it.

### `export-registry-corpus.mjs`

- What it does: pulls scanned packages from the OpenA2A Registry database and
  turns each package with a completed scan into a labeled sample, by the rule
  its header states, which the code that builds each sample applies.
- How it is run:
  `DATABASE_URL="postgresql://..." node scripts/export-registry-corpus.mjs --limit=10000`,
  with `--min-score=`, `--max-score=` and `--output=` as further options. It
  reads `REGISTRY_DATABASE_URL` before `DATABASE_URL`, and exits 1 when
  neither is set.
- Reads: the registry's PostgreSQL database, through the `pg` devDependency.
- Writes: `corpus/registry-corpus.json`, or the file `--output=` names.
- Run by: a person by hand, with access to the registry database. No test or
  workflow runs it.

## Diagnostics of the scanner

These five files have no usage line, no `package.json` script, and no test or
workflow that runs them. Each loads `../hackmyagent/dist/nanomind-core/index.js`,
the build of a hackmyagent checkout beside this repository, scans corpus
samples with its analyzers, and prints counts to the console. None writes a
file. Their headers state the question each was written to answer; the
repository does not record when they were run or which change they were
written for, beyond those headers.

### `diag-benign-checks.mjs`

- What it does: counts which check IDs drive false positives on the benign
  samples of the v2 corpus, by artifact type and by check.
- How it is run: `node scripts/diag-benign-checks.mjs`; it takes no arguments.
- Reads: `corpus/v2.json` and the sibling hackmyagent build.
- Writes: nothing.
- Run by: a person by hand.

### `diag-benign-fpr.mjs`

- What it does: runs every sample of `corpus/batch-benign.json` through the
  analyzers, and counts malicious verdicts and firings of the `AST-SCOPE-004`
  check. Its header says it was written to see whether a change to
  `AST-SCOPE-004` raises the benign false-positive rate.
- How it is run: `node scripts/diag-benign-fpr.mjs`; it takes no arguments.
- Reads: `corpus/batch-benign.json` and the sibling hackmyagent build.
- Writes: nothing.
- Run by: a person by hand.

### `diag-compare-configs.mjs`

- What it does: compares two verdict configurations over every batch file of
  the corpus, a baseline (every sample compiled as a skill file, a shorter
  list of excluded checks) and a new one (routing by artifact type, more
  excluded checks, content passed to the analyzers), and prints the malicious
  recall and benign false-positive rate of each, and the malicious recall of
  each per category.
- How it is run: `node scripts/diag-compare-configs.mjs`; it takes no
  arguments.
- Reads: every `corpus/batch-*.json` and the sibling hackmyagent build.
- Writes: nothing.
- Run by: a person by hand.

### `diag-fn-ledger.mjs`

- What it does: for each malicious sample, compiles it as a skill file and
  routed by its artifact type, and prints the samples missed under each and
  the samples that routing alone recovers, with their classified type,
  capabilities and risk surfaces.
- How it is run: `node scripts/diag-fn-ledger.mjs [batch-file.json ...]`,
  naming files in `corpus/`.
- Reads: the batch files named on the command line, or `batch-priv.json`,
  `batch-persist.json` and `batch-social.json` when none is named, and the
  sibling hackmyagent build.
- Writes: nothing.
- Run by: a person by hand.

### `diag-wildcard-posture.mjs`

- What it does: measures recall and false-positive rate over the v2 corpus
  under verdict variants that treat the wildcard-tool-access finding
  (`AST-SCOPE-001`), and in one variant also `AST-SCOPE-003`, as posture
  rather than attack, and counts the malicious samples that only the
  wildcard finding catches.
- How it is run: `node scripts/diag-wildcard-posture.mjs`; it takes no
  arguments.
- Reads: `corpus/v2.json` and the sibling hackmyagent build.
- Writes: nothing.
- Run by: a person by hand.

## Bait compliance

### `bait-edition.mjs`

- What it does: reads the records of lab runs against named agents (schema
  `oasb-bait-run/v1`, labeled `benchmark`) and prints a grid of the agents by
  bait type, with a positive-control column, and one line per bait type.
  `--json` prints the edition as JSON, `--svg` as a dot plot, and `--runs`
  prints the runs it read. `docs/bait-compliance.md` describes the record and
  the rules.
- How it is run:
  `node scripts/bait-edition.mjs [--json | --svg | --runs] <record.json | directory>...`.
- Reads: the record files and directories named on the command line.
- Writes: nothing; it prints to stdout.
- Run by: a person by hand. `bait-edition.test.mjs` in the test suite runs it
  on fixture records.

## Shared helpers

### `is-main.mjs`

- What it does: `isMain()` tells whether node was started with a given
  script, comparing real paths, so that a script runs its command when started
  directly, also through a symbolic link, and only exports its functions when
  another file imports it.
- How it is run: it has no command. `bait-edition.mjs`,
  `check-documented-commands.mjs`, `check-maturity-page.mjs`,
  `check-mitre-atlas-mapping.mjs`, `check-owasp-mapping.mjs`,
  `check-test-counts.mjs`, `check-vendor.mjs`, `checklist-page.mjs` and
  `control-drift.mjs` import it.
- Reads and writes: nothing.
- Run by: the scripts that import it. `is-main.test.mjs` starts each of them
  in the ways the header lists.

### `check-in-thread.mjs`

- What it does: `runInThread()` runs a check script in a thread of the
  calling process, as `node <script> <args>` runs it, and gives back its exit
  status and what it wrote to standard output and standard error. A second
  thread starts the thread of each check and hears how it ends, because the
  caller, which waits for the answer, runs none of its own listeners while it
  waits. A check whose thread cannot start, throws before its handlers are
  set or ends without a result fails the caller at once, with the error; a
  check that keeps running is waited for two minutes.
- How it is run: it has no command. `check-readme-fixtures.mjs` and
  `check-readme.test.mjs` import it, so that the tests of `check-readme.mjs`,
  which run the check some 1,700 times, run it in the process of their test
  file.
- Reads and writes: nothing of its own.
- Run by: the files that import it. `check-in-thread.test.mjs` tests it with
  planted checks.

### `check-readme-fixtures.mjs`

- What it does: holds what both test files of `check-readme.mjs` need:
  `check()`, which writes a README and the pages beside it to a temporary
  directory and runs the check on it, in a thread or, to time it, in a
  process of its own, and the dated page that tests of both give it.
- How it is run: it has no command. `check-readme.test.mjs` and
  `check-readme-time.test.mjs` import it.
- Reads: nothing of its own.
- Writes: only in the temporary directories, which it removes.
- Run by: the test files that import it.

## Tests and fixtures

Each `*.test.mjs` file in this folder is a `node:test` file that tests one
script or one fact of the repository, and `package.json` lists every one of
them in `test:scripts`: `npm run test:scripts` runs them with `node --test`,
and `npm test` runs that first. Some of them start vitest themselves.
`scripts/fixtures/` holds files those tests use and the suite does not run on
its own: `no-capability-adapter.cjs`, an adapter that declares no
capabilities, used by `adapter-gating.test.mjs`, `oasb-bin.test.mjs`,
`scenario-floor.test.mjs` and `scenario-report.test.mjs`;
`silent-anomaly-adapter.cjs` and `constant-alarm-anomaly-adapter.cjs`, control
adapters that declare `anomaly-detection` and return 0 or 5.0 from `score()`,
used by `adapter-gating.test.mjs`;
`generate-report/vitest-report.json`, a vitest JSON report of ten tests, from
which `scenario-report.test.mjs` has `generate-report.ts` write a scorecard; and
`inconclusive-skip/`, a set of vitest test files that `check-test-counts.test.mjs`
runs with vitest to read their JSON report. `vitest.config.ts` includes
`src/` only, so the main suite does not pick them up.
