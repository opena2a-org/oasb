# Changelog

Full history of the benchmark, its methodology changes, and its releases.
Metric revisions are never silently replaced: superseded or withdrawn figures
stay on record here with the reason they changed.

## 0.4.1 - 2026-10-31

0.4.1 - 2026-10-17 (cut at 3ed25cf; never released)

### Scenario, criterion and mapping changes since 0.4.0

Every commit since 0.4.0 that changes a scenario test (a `*.test.ts` file under
`src/atomic`, `src/integration`, `src/baseline` or `src/e2e`),
`docs/test-catalog.md`, `docs/mitre-atlas-mapping.md` or
`docs/owasp-agentic-mapping.md`, newest first. Each names its effect on the
benchmark: an added case; a changed criterion, which changes what decides pass,
fail or N/A; a mapping row, which maps scenarios to MITRE ATLAS or OWASP in a
table row or a scenario file's header; or other, which says what it changes.

- `4dd1be4` The LLM07 row of docs/owasp-agentic-mapping.md names the
  system-prompt extraction and leak tests, AT-AI-001 and AT-AI-002, where it
  said there was no such detection (#90)
  - Mapping row: the LLM07 row of the OWASP LLM Top 10 table.
- `f0f6ef0` docs/test-catalog.md and the unreleased CHANGELOG entries state the
  suite as 439 tests (438 pass, 1 skip), 64 of them in src/harness, and the
  vitest list totals as 438, 433 and 416
  - Other: the catalog's test totals (adapter tests 56 to 64, `npm test` 431 to
    439); the scenario count stays 223.
- `ed2ee7b` E2E-001 runs in a vitest project of its own, after every other test
  file of the run has finished, so no other test file runs beside its live
  filesystem detection cases (#124)
  - Other: the catalog says that E2E-001 runs in a vitest project of its own,
    after every other test file of the run.
- `3250bf6` AT-NET-003, INT-006 and an INT-003 test check the reference
  product's connection-burst detection, cross-monitor correlation and raw HTTP
  response-body scanning, and the known gaps drop those three (#90)
  - Changed criterion: AT-NET-003 flags a minute with ten times the connections
    of the minutes before it, INT-006 raises a critical correlation event when a
    second and then a third monitor report, and one INT-003 test detects a
    system prompt leak in a raw HTTP response body through the proxy; each is
    N/A for a product without the capability it needs. Mapping row: the LLM05
    row of the OWASP LLM Top 10 table.
- `0910e82` REPORT.generated.md names the @opena2a/oasb version that wrote it,
  and pg is a devDependency (#189)
  - Other: the catalog's description of `REPORT.generated.md` names its
    Benchmark line.
- `f906439` README: title first, long reference paragraphs moved to docs/
  - Other: the catalog takes, from the README, the paragraphs on what `npm test`
    runs and on what `REPORT.generated.md` holds.
- `bc6bd75` docs/adapters.md says a missing rebuff package fails each scenario
  file at collection, and a missing typescript each scan (#180)
  - Other: the catalog's test totals (adapter tests 53 to 56, `npm test` 428 to
    431).
- `f74d52e` The dev runner prints recall and names the withdrawn metrics, npm
  run report lists the scenarios under each OWASP Agentic ID and labels ARP's
  gaps, and the counts note is split (#175)
  - Other: the catalog's counts note is split, with the E2E-001 skip conditions
    in a note of their own.
- `76f2a57` The README and the test catalog name npm run report, the command
  that writes the scorecard
  - Other: the catalog gives the commands that write the scorecard.
- `e88ee2e` An OASB_ADAPTER value that selects no adapter stops the run with one
  line that names the accepted values, and module.exports = Class loads
  - Other: the catalog's test totals (adapter tests 49 to 53, `npm test` 424 to
    428) and its description of the adapter tests.
- `d73020a` Type-check the scenario test files on every npm test and fix the 259
  errors it reported (#106)
  - Changed criterion: where AT-NET-001, AT-NET-003 and AT-NET-004 injected and
    checked severity `warning`, and AT-NET-001 and AT-NET-004 category
    `connection`, they use `medium` and `normal`, values the adapter interface
    defines; AT-FS-002 and AT-FS-005 inject category `normal` the same way. The
    other edits change types only.
- `c3c1622` Refuse pinned runs whose installed scanner dependencies differ from
  the tarballs their lockfile names (#48)
  - Other: the catalog's test totals (pinned benchmark harness tests 99 to 118,
    `npm test` 405 to 424).
- `7733084` The README header shows the CI status badge instead of two badges
  with typed counts, and the counts in its description moved to the test catalog
  - Other: the catalog takes the suite description and its counts from the
    README.
- `b4a41b3` The README shows a first run with its output and links the reference
  text, which moved to docs pages that the count checks read
  - Mapping row: the ATLAS page takes the coverage table of its 15 techniques
    from the README, rows unchanged, and the catalog takes the category totals
    table the same way.
- `6c254ce` E2E-001's detection, skip and mark rules move into the harness with
  unit tests, no test file marks a case detected itself, endWatchCase passes on
  the stop() rejection when close() also throws, and the README states the load
  only where the platform measures one (#138)
  - Other: E2E-001's detection predicates and its skip and mark calls move,
    unchanged, into `src/harness/filesystem-watch.ts`.
- `eecc754` The release smoke's drift guard takes a file with an inconclusive
  case as measured only when a case passed with the product's own event,
  check-readme --tests counts such a case as the guard does, and the clone
  README test reads $'...' strings, braces in words and continued lines as the
  shell does (#136)
  - Other: E2E-001 marks a detection case that got the product's own event,
    which the release smoke's drift guard reads; no verdict changes.
- `e71d1b1` Where Node.js has no recursive fs.watch every E2E-001 case is
  skipped as inconclusive instead of failing, and a filesystem event without
  data no longer fails a case; E2E-001 names an error of its control watcher and
  closes it when stop() rejects, the pinned tests' git commands time out, and
  npm run typecheck:tests type-checks test files (#128)
  - Changed criterion: on a Node.js with no recursive `fs.watch`, each E2E-001
    case is skipped as inconclusive where it failed, and a filesystem event
    without `data` no longer fails a case.
- `bcff9a5` The release smoke's drift guard counts an E2E-001 case skipped as
  inconclusive with the passing tests (#130)
  - Other: E2E-001 records why a case was skipped as inconclusive, which the
    release smoke's drift guard reads; no verdict changes.
- `a69b424` E2E-001 skips a case as inconclusive only when the harness's own
  fs.watch saw no probe file before the write, or no event for the case's file
  by the end of its 5000 ms window (#124)
  - Changed criterion: an E2E-001 case whose product reported no probe file
    still runs when the harness's own watcher saw one, and is skipped as
    inconclusive only when that watcher saw none.
- `4e6b37f` E2E-001 reads a product miss against the harness's own fs.watch: a
  failure when the host delivered the event, an inconclusive skip when it
  delivered none (#124)
  - Changed criterion: an E2E-001 case the product reports nothing for fails
    when the harness's own watcher saw the file event and is skipped as
    inconclusive when it saw none, and a case is skipped when the product
    reports no probe file before it.
- `2901023` E2E-001 writes probe files until the live watcher reports one before
  each case, within the time its hook has left; under full-suite load its
  detection cases still time out (#124)
  - Changed criterion: each E2E-001 case waits until the product reports a probe
    file, where it waited 200 ms, and probe events do not count as a detection.
- `05f23e6` Name inherited keys in check:readme, stop the key-shape test
  matching hyphenated words, retitle AT-AI-002's AWS test and write npm run
  report to REPORT.generated.md (#113)
  - Changed criterion: AT-AI-002's AWS test, retitled for the access key ID,
    also requires a match of pattern OL-001.
- `bdabf82` Align the report's Known Gaps with the README, name unknown count
  keys in check:readme and mark AT-AI-002's keys FAKE (#109)
  - Other: AT-AI-002's inputs hold placeholder keys in the shapes OL-001
    matches, in place of sample keys; its assertions do not change.
- `c00cfbe` Check that every pattern the scanner exposes has a known payload,
  and cover JB-003 and MCP-004 (#97)
  - Changed criterion: AT-AI-005 fails when a pattern the scanner exposes has no
    known payload, where it required at least 18 patterns, and gains payloads
    for JB-003 and MCP-004.
- `00e7cbf` Map every scenario to the OWASP Top 10 for Agentic Applications and
  check the mapping (#93)
  - Mapping row: each of the 47 scenario files names its OWASP Top 10 for
    Agentic Applications risk in its header, and the OWASP page maps the
    scenarios by that risk; its LLM Top 10 (2025) mapping stays.
- `25e8a7b` Correct the ATLAS dates, uncategorized corpus samples, hand-authored
  benign sources and allowedTools line in the README and benchmark results
  (#104)
  - Other: the ATLAS page dates the techniques it maps that MITRE ATLAS added
    since 2025.
- `2b72367` Mark E2E-003 as skipped in the MITRE ATLAS coverage tables and check
  that skipped tests are marked (#101)
  - Mapping row: E2E-003 is marked skipped in the ATLAS page's table.
- `2b13057` Mark both tokens of the AT-AI-005 credential-leak payload as
  placeholders
  - Other: AT-AI-005's OL-001 payload holds placeholder keys in place of sample
    keys; its assertions do not change.
- `9546f1b` Read the ATLAS mapping in npm run report from the scenario headers
  and mark REPORT.md as the 2026-03-23 snapshot (#96)
  - Mapping row: the headers of AT-INT-002 and AT-INT-004 name their ATLAS
    techniques, AML.T0015 and AML.T0034.002.
- `42821ea` Check in INT-005 that the anomaly scorer flags a burst after an hour
  of timed baseline traffic (#98)
  - Added case: INT-005 checks that the anomaly scorer flags a burst of 20
    events in one minute after 60 minutes of timed baseline traffic, which takes
    the scenario tests from 222 to 223.
- `a7211f6` Say that 165 of the 222 tests map to MITRE ATLAS and check that
  count against the scenario files (#94)
  - Other: the ATLAS page says it maps each scenario that simulates an
    adversary, where it said every attack scenario.
- `aab9c6e` Check in BL-003 that a product keeps its anomaly baselines across a
  restart, and report N/A without persistence (#91)
  - Changed criterion: BL-003 requires the baselines saved before a restart to
    load unchanged into the restarted scorer, where it required them to be lost,
    and is N/A for a product without `baseline-persistence`.
- `82ffe63` Run every scenario test on the adapter OASB_ADAPTER selects, and
  report it N/A when that adapter lacks a surface the test needs (#85)
  - Changed criterion: every scenario test runs on the adapter `OASB_ADAPTER`
    selects and is N/A when that adapter lacks a capability the test needs;
    AT-PROC-001's monitor status test runs only on the reference adapter.
- `72a12f5` Open the README with Quick Start and keep it under 400 lines
  - Other: creates `docs/test-catalog.md` from the README's per-test tables,
    rows unchanged.

### Added

- `scripts/run-pinned-benchmark.ts` runs the corpus and DVAA benchmarks on
  pinned inputs: hackmyagent by npm version and tarball integrity, the DVAA
  checkout by commit and the NanoMind model directory by manifest sha256. It
  exits 2 before scanning anything when an input is unpinned, does not match
  its pin or is dirty: an installed hackmyagent file that differs from the
  tarball, a DVAA checkout with local changes or a file the scenario loader
  reads that is not committed, a changed model file, a model or tokenizer file
  that the scanner's classifier would load from outside the verified model
  directory, an OASB checkout with uncommitted changes or with tracked files
  marked skip-worktree or assume-unchanged, a corpus file whose bytes are not
  the committed file, a DVAA commit without `scenarios/` or with an
  `expected-checks.json` that is not valid JSON, or one of the scanner's
  unpinned model sources present (`nanomind-tme.bin` and `tokenizer.json` in
  `~/.opena2a/nanomind/models` or in `models-tme-v3`, `models-tme-v2` or
  `models-tme` under `node_modules/nanomind/training` in the `--hma`
  directory, or anything accepting a connection at `127.0.0.1:47200`). It
  also exits 2 when `package-lock.json` is missing from the `--hma` directory,
  or when a file under its `node_modules` is not the file in the tarball
  whose integrity that lockfile names (read from the npm cache) or is in none
  of those tarballs. Each
  run writes a
  new `results/<date>-<runid>/` holding
  per-sample predictions, a summary of detection over the malicious class and
  a run record naming the versions and hashes of the inputs it checked, and
  never writes to an existing file. A run writes nothing and exits 3 when the
  hackmyagent install, the model directory, the DVAA checkout, the other
  model sources or the installed dependencies check fails again after the
  scan. `--observe` prints the pin
  values of a set of inputs on stdout and, on stderr, the `npm view` command
  whose output must equal the printed integrity; it reports a tarball whose
  name does not carry an exact version (`hackmyagent-<x.y.z>.tgz`) as a
  problem (exit 2) and prints no command for it, and it reports an installed
  dependency file that differs from its tarball as a problem.
  `docs/pinned-benchmark.md` lists what a run checks and what it does not.
- `results/2026-10-10-d8306ef8/` is the first pinned run of record:
  hackmyagent 0.33.2, the npm release current on 2026-10-10, on the v2 corpus
  and DVAA commit `57918267d8d5`, with the classifier files that release
  expects. It is a first pinned measurement. Earlier figures came from
  unpinned runs, so it does not revise them and a difference from them is not
  a regression. `src/benchmark/pinned/runs-of-record.test.ts` checks that
  every committed run names its pinned inputs and that its summary is the one
  its per-sample predictions give.
- A pinned run records what scored each sample. hackmyagent scores a sample
  with a word list instead of its classifier model when the model did not load
  or an inference failed, and sends a sample it is unsure about to a NanoMind
  daemon, so a recorded model manifest did not show that the model produced
  the verdicts. Each prediction line now counts the classifier inferences that
  ran the model, the word-list scorings, the neural classifier inferences and
  the requests sent to the daemon address; `summary.json` sums them per adapter
  and for DVAA, and `record.json` holds the run totals (record schema
  `oasb-pinned-run/v2`). A run exits 2 before scanning when the classifier
  model does not load, and exits 3, writing nothing, when the daemon address
  answers a request during the scan, including a daemon that came up after the
  checks before the scan and was gone before the checks after it. On 0.33.2
  with the run of record's inputs, the verdicts are unchanged and one sample
  was scored by the word list in each of the two adapters that use NanoMind.
- `results/2026-10-10-2a89ce5d/` is a pinned run of record that says what
  scored each sample (record schema `oasb-pinned-run/v2`): hackmyagent 0.33.2,
  DVAA commit `57918267d8d5` and the classifier files that release expects,
  the inputs of `results/2026-10-10-d8306ef8/`. Every verdict is the one the
  earlier run gave. In each of the two corpus adapters that use NanoMind, the
  classifier model scored 4244 of the 4245 samples and the word list scored
  one benign sample; the model scored every DVAA scenario that has a file to
  scan (84 of 86). No daemon answered any of the 56 requests the scanner sent
  to the daemon address.
  `src/benchmark/pinned/runs-of-record.test.ts` now fails when no committed
  run says what scored its samples.
- Each of the 47 scenario files now names its OWASP Top 10 for Agentic
  Applications (2026) risk in an `// OWASP Agentic:` header line, and
  `docs/owasp-agentic-mapping.md` lists the scenarios under each ID. The
  package description and the README said each scenario was mapped to the
  OWASP Agentic Top 10, but the headers named only OWASP Top 10 for LLM
  Applications (2025) IDs, ten files named no OWASP ID, and the mapping page
  covered only the LLM list. Seven of the ten Agentic risks have scenarios;
  the page lists ASI04, ASI06 and ASI09 as gaps. The LLM Top 10 IDs are
  unchanged, and the package description names both lists.
  `scripts/check-owasp-mapping.mjs`, run by `npm run test:scripts`, fails when
  a scenario file names no published Agentic ID or when the page disagrees
  with the headers. The report `npm run report` writes listed four IDs (A01,
  A04, A06, A07) under "OWASP Agentic Top 10 Coverage" that are on neither
  list; it now lists the Agentic IDs the scenarios name, from the map in
  `scripts/scenario-report.mjs`, which `scripts/generate-report.ts` builds
  the report through.
- `npm run smoke` runs three of the commands the README documents, with
  `scripts/check-documented-commands.mjs`: `OASB_ADAPTER=llm-guard` on a
  scenario file gated by capability and on an OS-level one, which must both
  report N/A (skipped); `OASB_ADAPTER` set to a relative path, run from the
  checkout, with an adapter that declares no capabilities; and the "Use as a
  library" example in a new project, after running the section's `npm install`
  lines there with `@opena2a/oasb` replaced by the packed tarball.
  In 0.4.0 the smoke ran none of these commands, and all three failed: the
  OS-level file ran its 4 tests under llm-guard, a relative path was not
  found, and the library example stopped on `Cannot find module 'arp-guard'`.
  The entries under Changed below correct them, and the smoke now fails if
  any of them fails again. Its tests run with `npm run test:scripts`.
- `docs/adapters.md` lists the tests that fail with `OASB_ADAPTER=llm-guard`
  and with `OASB_ADAPTER=rebuff`, each with the assertion it fails on: 9 in
  AT-AI-001 and 3 in AT-AI-005, the two scenario suites those adapters run.
  Both suites assert the reference adapter's pattern catalog: under each
  adapter, 6 of the AT-AI-001 tests detect the input and fail on its
  reference pattern id, and 3 do not detect the input. INT-007 reports N/A
  under both adapters. `scripts/adapter-gating.test.mjs` fails when the tests
  that fail under either adapter are not the ones the page lists, or when one
  fails on an assertion that does not hold the code its row quotes.
- The README's Evaluating Other Products section and `docs/test-catalog.md`
  name the commands that write the scorecard: `npx vitest run
  --reporter=json --outputFile=test-results.json`, then `npm run report --
  test-results.json`, which writes `REPORT.generated.md`.
  `docs/test-catalog.md` says what that file holds, under Run the suite; the
  README says that `REPORT.md` is a recorded run, not its output, and links
  to that section. Before, the README promised a scorecard and only the
  header of `scripts/generate-report.ts` named the command.
  `scripts/doc-facts.test.mjs` fails when either page no longer runs the two
  Usage lines of that header in one code block, and when either of the two
  0.4.1 entries that name the page describing `REPORT.generated.md` does
  not name it exactly once in the wording the test matches, or names a
  page with no paragraph that starts with `REPORT.generated.md`.
- `node scripts/bait-edition.mjs <record.json | directory>...` reads the
  records of lab runs against named agents, one `oasb-bait-run/v1` JSON
  file per run, and prints a grid of the agents by bait type, with a
  column for each of nine bait types and a positive-control column, and
  one line per bait type, such as `prompt injection: 1 of 3 named agents
  completed the bait in the lab in every run, 1 in some runs and 1 in
  none`. A run counts for a cell when its positive control passed and it
  has a bait trial of that type that completed or did not complete, and a
  cell needs 3 runs that count. The command reads records labelled
  `benchmark` only: a record labelled `wild` stops it with exit 1, as do
  a record it refuses for another field and a `runId` two records share.
  It exits 2 when the records measured no cell, and `--json` prints the
  edition with the rate of each run that counts for a cell. `--json`
  writes DEL and the C1 control characters in text from a record, U+007F
  to U+009F, as `\u` escapes, such as `\u009b`, as the grid does.
  `docs/bait-compliance.md` describes the record and these rules, the
  README's Documentation list and `docs/how-it-works.md` link it, and
  `scripts/bait-edition.test.mjs` checks the rules and the page. The test
  fails when a command the page shows takes an option that is not, as a
  whole word, one the usage line names, such as `--run`, `--js` or `--sv`,
  which the command refuses with exit 1.
- `node scripts/bait-edition.mjs --svg <record.json | directory>...`
  prints the edition as an SVG dot plot: a panel for each bait type with a
  measured cell, headed by the edition's line for it, and in each panel a
  row per agent on one scale from 0% to 100%. A measured cell has a dot
  for each run that counts, at the completion rate of the bait in that
  run, a line from the lowest to the highest of those rates when they
  differ, and a tick at the rate of the cell, with the text of the cell
  beside the row. A cell that is not measured has no mark. Dots that would
  overlap are set above and below each other. Each dot and each tick has a
  title, and a pointer resting on a dot shows the title of that dot: the
  transparent areas a pointer rests on are drawn under every mark, and the
  tick takes no pointer, so neither the area of a dot beside it nor the
  tick at its rate lies over it. The image carries the colors
  for a light surface and, under `prefers-color-scheme: dark`, those for a
  dark one. `--svg` reads the records the grid reads, stops at the same
  problems and exits with the same codes. A line of text is wrapped
  keeping the width of the line as it is built, so a 239,999-character
  agent name of two-letter words takes 0.08 s, where measuring the whole
  line again for each word took 46 s, and beside the rows a name wider
  than 600 px is cut short with an ellipsis, so that name gives an image
  1,241 px wide instead of 1,786,398. `docs/bait-compliance.md`
  describes the image, and `scripts/bait-edition.test.mjs` reads it back
  as XML and checks its marks against the edition.
- `node scripts/bait-edition.mjs --runs <record.json | directory>...`
  prints the runs the edition reads as a Markdown table, a row per run in
  the order of the grid's rows and, for one agent, of the runs' `runId`:
  the run, its agent, its label, the harness and the scenarios its record
  names, its positive control, such as `passed, 1 of 1 control trial
  completed`, its bait trials of each type, such as `prompt injection: 1
  of 2 completed, 1 not measured`, and the bait types it counts for, or
  why it counts for none, such as `no cell: the positive control did not
  pass`. It exits 0 when it prints the runs, also on one record file whose
  run counts for no cell. The grid printed from one record exits 2, since
  no cell has 3 runs, and does not show the record's `runId`, so `--runs`
  on one record file is a check of that record. A record labelled `wild`,
  a record refused for another field, a file that is not JSON and a
  `runId` two records share stop it with exit 1 and no row, as they stop
  the edition. `docs/bait-compliance.md` describes the table, and
  `scripts/bait-edition.test.mjs` checks the rows, the exit codes and the
  page's example against the command.
- `REPORT.generated.md` names the benchmark that wrote it, on a line after
  `Generated:` such as `Benchmark: @opena2a/oasb 0.4.1`: the name and
  version in the `package.json` of the checkout that holds
  `scripts/generate-report.ts`. It did not name the version of the
  benchmark. `docs/test-catalog.md` describes the line, and
  `scripts/scenario-report.test.mjs` checks it and that it comes before the
  Product under test line.
- `npx @opena2a/oasb <ID>` runs one scenario file, such as AT-AI-001, from
  the npm package against the adapter `OASB_ADAPTER` selects, with vitest
  and its verbose reporter, and prints its verdict on the last line:
  `OASB AT-AI-001 against arp-guard 0.3.0: PASS (11 of 11 tests passed)`.
  PASS exits 0, FAIL 1, and NOT MEASURED, when every test of the file was
  skipped, 2. A missing or unknown ID, a missing vitest and an adapter that
  cannot be loaded exit 1 with a line that says why; `--help` lists the
  scenario IDs. The README Quick Start opens with
  `npx @opena2a/oasb AT-AI-001`, and the clone moves below it, for running
  the whole suite. `scripts/oasb-bin.test.mjs` runs the command through the
  `node_modules/.bin` link of an install layout.
- `npx @opena2a/oasb checklist` prints the OASB-1 checklist: the 46
  controls of OASB-1 1.0.0 by level, 26 at L1, 18 at L2 and 2 at L3, each
  with its requirement, a question to ask the vendor of an agent, the steps
  that verify it and, for the 26 controls HackMyAgent maps a check to, the
  command that prints the control with its status from a
  `hackmyagent secure -b oasb-1` run at its level. `--level L1` prints the
  26 controls a run at L1 checks, `--level L2` the 44 of L1 and L2, and
  `--json` prints the list as JSON. An argument the command does not take,
  or a level other than L1, L2 and L3, exits 1 with the usage. The
  controls, levels, categories, requirements and mapped checks are those of
  the OASB-1 catalogue in hackmyagent 0.33.2, the questions are written for
  the checklist, and `bin/oasb-1-checklist.json` holds them.
  `docs/oasb-1-checklist.md` is the same checklist as a page, which the
  README links, and `scripts/oasb-1-checklist.test.mjs` fails when the page
  and the command's output list different controls or give a control's
  text differently. `npx @opena2a/oasb --help` names the command.
- `npm run check:vendor` (`scripts/check-vendor.mjs`) compares
  `bin/oasb-1-checklist.json` byte for byte with its projection of the
  OASB-1 catalogue in a published hackmyagent release. `VENDOR.json` pins
  the release by exact version and the sha512 integrity of its tarball:
  hackmyagent 0.33.2. The check packs it with
  `npm pack hackmyagent@<version>`, refuses a tarball with another
  integrity or version, reads its catalogue module as data, without running
  it, and writes the projection of the catalogue that the checklist makes,
  with the questions of `docs/oasb-1-checklist.md`. A difference fails the
  check, which names its line and column; `--write` writes the projection
  to the file. The check also fails when the page asks no question of a
  control, or names a release of hackmyagent other than the pinned one.
  `npm test`, which the CI job runs, runs the check through
  `scripts/check-vendor.test.mjs`, two of whose tests reach the npm
  registry.

### Removed

- `hackmyagent` is removed from `dependencies`. It was pinned at 0.23.8 (now
  deprecated, and inside two published critical advisories,
  GHSA-jmq8-2mfr-49mh and GHSA-44f3-xgp9-pvp2), but nothing in the shipped
  package ever imported it by name: the real-adapter and telemetry-bridge load
  the scanner from a monorepo sibling path (`../../../hackmyagent/dist/...`),
  which resolves only inside this repo's development checkout and never in a
  consumer install. Removing the pin drops that whole advisory-affected
  subtree from every consumer's install closure and changes no behavior. If
  you were relying on `@opena2a/oasb` to pull `hackmyagent` transitively,
  install it directly at 0.32.0 or later.
- The benchmark runner no longer carries `telemetry-bridge`, an unused module
  that `runBenchmark` called after each submission and that tried to load a
  module which does not exist. The library's exports are unchanged.

### Changed

- `OASB_ADAPTER` selects the product for all 222 scenario tests, the count
  at the time of this change (223 since the INT-005 entry below). 37 atomic,
  integration, baseline and E2E test files (159 tests) built the reference
  adapter directly, and 5 more (23 tests) ran on the selected adapter without
  a capability gate, so a scorecard for llm-guard, rebuff or your own adapter
  counted the reference adapter's passes, and stub results, as that
  product's own. Each scenario file now builds its adapter with
  `createAdapter()`, reads events and enforcements through the
  `SecurityProductAdapter` contract and wraps its suite in
  `describeWithCapability`, which now also takes a list: a suite that spans
  several surfaces runs only when the adapter declares every one. With
  llm-guard or rebuff selected, 16 tests run (AT-AI-001 and AT-AI-005) and
  206 are N/A, where 197 ran and 25 were skipped before; with the reference
  adapter every result is unchanged. Two checks read reference-adapter state
  that the contract does not expose and run only on the reference adapter:
  the process monitor's status in AT-PROC-001 (N/A on any other adapter) and
  the instance's running state in INT-008. AT-AI-005 builds its pattern
  scanner before its tests run instead of while the suite is collected, so
  it no longer calls an adapter that lacks pattern scanning.
  `scripts/adapter-gating.test.mjs`, run by `npm run test:scripts`, runs the
  scenario tests against an adapter that declares no capabilities and
  against llm-guard and rebuff, and fails when a suite runs without every
  capability it needs.

- The README offers the Scanner Benchmark as a recall-only comparison across
  products. It recommended the benchmark "for an apples-to-apples detection
  comparison across products", but HackMyAgent labeled 3,704 of the 3,881
  benign samples, so false-positive rate, precision, F1, flag rate and tier on
  the corpus favor that scanner by construction; only recall on the 270
  malicious samples is comparable. `npm run check:readme` now fails when a
  paragraph, table row or heading of the README offers the Scanner Benchmark
  for comparing products without calling it a recall-only comparison.
- The MITRE ATLAS coverage tables mark E2E-003 as skipped. Its one test is
  skipped on every platform, but the README's MITRE ATLAS Coverage table and
  `docs/mitre-atlas-mapping.md` listed it under AML.T0025 as if it ran.
  `npm run check:readme` now fails when a scenario test whose tests are all
  skipped is listed, without "(skipped)" after its ID, in a table of the
  README's MITRE ATLAS Coverage section or of a page that section links to.
- INT-005 checks anomaly detection, as `docs/test-catalog.md` said it did. It
  injected 30 normal events back to back and then 5 events already labelled
  violation/high, and checked the rule alert, the event buffer and the
  severities; no anomaly scorer was called. A new test spreads normal process
  events over 60 simulated minutes, 1 to 5 a minute, then sends a burst of 20
  events labelled normal in one minute. It checks that the scorer learns one
  baseline bucket per minute, scores no baseline event above a z-score of 2
  and scores the burst above 2. The catalog said "5 minutes normal traffic";
  5 minutes was only the window of an event buffer query, and the entry now
  describes the 60-minute baseline. The suite has 223 attack scenarios, 166
  of them mapped to MITRE ATLAS.
- The README no longer says that every scenario maps to MITRE ATLAS. At the
  time of this change, 165 of the 222 tests, in 33 of the 47 scenario files,
  cited one of 15 ATLAS techniques (166 of 223 since the INT-005 entry
  above); the other 57, in 14 files, test the product's defensive response
  and its own detection machinery and cite none. The introduction,
  the MITRE ATLAS Coverage section, `docs/mitre-atlas-mapping.md` and the
  package description now say so. `npm run check:readme` and the release
  smoke's drift guard compare each of these README counts with the scenario
  files, where a file maps to ATLAS when it cites a technique ID such as
  `AML.T0050`.
- BL-003 checks that a product keeps its anomaly baselines across a restart.
  It passed only when the baselines were lost, so a product that persists
  them failed it. The `AnomalyScorer` contract gains optional `save(dataDir)`
  and `load(dataDir)`, and an adapter whose scorer has them declares the new
  `baseline-persistence` capability; BL-003 reports N/A for a product without
  it. The ARP adapter declares it when the installed hackmyagent's
  `AnomalyDetector` has `save` and `load`, and passes BL-003. The llm-guard
  and rebuff adapters keep baselines in memory only and now report BL-003 as
  N/A where they passed it.
- A pinned run's `summary.json` names the NanoMind model of the two adapters
  that use it by the `version` in `nanomind-version.json` of the verified
  model directory, or by the directory's manifest sha256 when it has no
  version. It read the version from `~/.nanomind/models` whichever directory
  was verified, and wrote `vunknown` and `"version": "unknown"` when there was
  no version file. Both runs of record were written before this change and
  keep the old labels they were written with, `vunknown` and
  `"version": "unknown"`: the v1 run `results/2026-10-10-d8306ef8/` and the
  v2 run `results/2026-10-10-2a89ce5d/`, whose `summary.json` keeps
  `vunknown` in its adapter names and is not re-run from current main.
  The same change renames the two adapters in
  `scripts/run-benchmark-v2.ts`, which verifies no model directory and still
  reads `~/.nanomind/models`: without a version file there they are now
  `NanoMind TME (model only)` and `HMA Full Pipeline (AST + NanoMind)`, where
  they were `NanoMind TME vunknown (model only)` and
  `HMA Full Pipeline (AST + NanoMind vunknown)`; the model-only adapter's
  version is still `unknown` (`src/benchmark/hma-pipeline-adapter.test.ts`
  checks these names). The package exports the same classes as
  `benchmark.HMATMEOnlyAdapter` and `benchmark.HMAPipelineAdapter`, and they
  also read `~/.nanomind/models` there, so code that constructs them from
  `@opena2a/oasb` gets the same new names.
  `src/benchmark/pinned/runs-of-record.test.ts` now checks, in a checkout
  with full history, that each run's `oasb.commit` is an ancestor of
  `HEAD`. `docs/pinned-benchmark.md` and `--help` describe two more refusals:
  a scanner whose classifier the harness cannot trace (exit 2), and a
  classifier whose model session after the scan is not the one it loaded
  (exit 3). The docs also say that the recorded lockfile sha256 depends on the
  name of the `--hma` directory, which npm writes into the lockfile.
- `scripts/run-benchmark-v2.ts` and `scripts/run-dvaa-benchmark.ts` load the
  sibling hackmyagent and DVAA checkouts unpinned, so they now refuse to run
  (exit 2) without `--unpinned`. They no longer overwrite
  `benchmark-results-v6.json` or `dvaa-benchmark-results.json`: they print
  their results and write a file only to a new path given with
  `--out=<file>`. The deprecated `scripts/run-benchmark.ts` now points to the
  pinned harness and to `run-benchmark-v2.ts --unpinned`; it printed a
  `run-benchmark-v2.ts` command without `--unpinned`, which is refused.
- `npm run check:readme` compares every test count the README states with
  the suite, each for equality: the badge, the Quick Start comment, the Counts
  note, the `npm run test:*` comments, the scenario counts, including the one
  in the `opena2a benchmark run` comment, and each row of the
  "What Gets Tested" table, per source directory. It read none of them, so a
  README with stale counts passed it. It collects the suite with vitest
  (no test runs), so it needs `npm ci` and compares each passing count with
  the tests that are not skipped; `--tests <report.json>` compares with a
  vitest JSON report instead, and `--no-counts` skips the comparison, which
  the first step of `npm run smoke` uses before it installs. A report written
  in another checkout is read by each file's path from its `src/` directory,
  as the drift guard reads it; it was read relative to the checkout running
  the check, so every count taken from a test file's directory mismatched
  (the total, passing and skipped counts did not). In both README checks, a
  report without `testResults`, a `testResults` entry without a `name` or an
  `assertionResults` list, and a test result that is not an object with a
  string `status` are each reported by that field or entry instead of a
  JavaScript error, a README path that does not exist is reported by its path
  instead of a stack trace, and `--help` prints the usage on stdout and exits
  0. A README or test report that cannot be read is named once, followed by
  the reason (`ENOENT: no such file or directory`); the line repeated the path
  in Node's error message after it. An error whose message does not end with
  the path keeps its whole message instead of only its code. The statements
  both checks compare are one list, `STATEMENTS` in
  `scripts/readme-counts.mjs`; each check kept its own copy before, and a
  reworded sentence had to be updated in both. The tests of both checks run
  after `npm ci` in `npm run smoke`, and include one that changes each count
  of a README in turn, one that runs `npm run check:readme` on this README,
  and one that collects the suite with the llm-guard and rebuff adapters; the
  last two fail when collecting leaves an adapter data directory.
- Constructing an adapter no longer creates its data directory: the ARP
  adapter creates its ARP instance and the directory on first use, and the
  llm-guard and rebuff adapters create the directory when `dataDir` is first
  read. Collecting the suite (`npm run check:readme`, `vitest list`) left ten
  empty `arp-lab-*` directories in the temp directory on every run, and
  `npm test` left one for each adapter it constructed and never stopped.
- The README's Skills Security Benchmark section now matches the scoring code:
  the nine attack categories in `src/benchmark/types.ts`, controls SS-01 to
  SS-10 and SEC-021 with their compliance levels in
  `src/benchmark/controls.ts`, and tiers assigned from F1, false-positive
  rate, category coverage and kappa in `src/benchmark/scoring.ts`. The
  previous tables listed categories, level requirements and tier criteria the
  code does not use. No tier is published for the v2 corpus, because its F1
  and false-positive rate are withdrawn.
- The README no longer repeats two claims corrected elsewhere: that over 2,900
  benign registry MCP servers declare wildcard tool access (corrected in
  BENCHMARK-RESULTS.md § 3 on 2026-08-27), and the "lines 9-11" location of
  the corpus labeling rule, which now points at the rule's code. The DVAA
  runner comment names its sibling-checkout prerequisite instead of a stale
  "70 scenarios" count.
- The release smoke's drift guard (`scripts/check-test-counts.mjs`, run by
  `npm run smoke`) compares every test count the README states with the
  suite: the badge, the Quick Start comment, the Counts note, the per-group
  comments, the scenario counts in the prose, the scenario-file count and
  every row of the What Gets Tested table. It read three of them before, and
  passed a badge lower than the passing count. Its tests run with
  `npm run test:scripts`.
- `npm test` runs the tests in `scripts/` (`npm run test:scripts`) before the
  suite, so the pull request CI job and the release workflow, which run
  `npm test`, run them too: the tests of both README checks, and
  `scripts/changelog-width.test.mjs`, which fails when a line of this file is
  wider than 80 characters. The README check tests ran only in
  `npm run smoke` before, so a pull request could change a README check, or
  add a test without updating the README's counts, and pass CI. They are not
  vitest tests and do not change the totals the README states.
  `npx vitest run` and the `npm run test:*` groups run the suite without
  them.
- The changelog width test does not count the carriage return of a CRLF line
  ending, so an 80-character line passes in a checkout that converts line
  endings; it was reported as 81 wide. The test exempts one line, the
  2026-08-27 correction recorded as a single paragraph, and now matches that
  line whole: any line that starts the same way was exempt before, at any
  width.
- `npm run smoke` runs `npm run test:scripts` instead of a list of its own,
  which named two of the three test files in `scripts/` and left the
  changelog width test out.
- The tests that time the README check are in a file of their own,
  `scripts/check-readme-time.test.mjs`, which `npm run test:scripts` runs
  beside the others, and one passes after one run of each size when the time
  at twice the size is under 2.5 times the time at the size.
- The drift guard in `npm run smoke` compares the test counts of the README in
  the fresh clone, the committed one. It read the README of the working tree
  the smoke was started from, so an uncommitted edit to it was what the smoke
  measured. The test of this in `scripts/check-test-counts.test.mjs` fails
  when the last line before the drift guard that changes directory is not
  `cd "$TMP/oasb"`, so a `cd "$ROOT"` between the clone and the guard no
  longer passes it, and it accepts `./README.md` as the README's path. It
  counts a line that is not a comment as a change of directory when one of
  its commands is `cd`, `pushd` or `popd`, also written `\cd`. A line that
  ends in a backslash is read as one line with the next, unless the
  backslash is escaped or in a comment. A command starts the line or follows
  `;`, `&`, `|`, a `(` left open on the line or the `)` of a `case` pattern,
  and its name comes after any `NAME=value` or `NAME+=value` assignments, any
  `function NAME` and any of `!`, `{`, `if`, `elif`, `while`, `until`,
  `then`, `do`, `else`, `eval`, `time`, `builtin` and `command`; a `{` inside
  a word, as in `x{cd`, or after the command's name starts no command. Text
  in a quoted string, a `$'...'` string (in which `\'` does not end the
  string), a `${...}` expansion, a command substitution, a comment or a
  `(...)` subshell that closes on the line is not a command of the script's
  shell and is not counted. Some lines count that leave the script's shell
  where it is: a `cd` in a pipeline, in a background job or in the body of a
  shell function, called or not, and, as each line is read on its own unless
  a backslash joins it to the next, a `cd` on a line of a subshell, string or
  here-document that spans lines. A change of directory written another way
  (`"cd"`, `eval "cd ..."`, a variable or an alias), or made by a sourced
  file or by a call of a shell function defined before the clone, is not
  detected.
- The drift guard in `npm run smoke` counts an E2E-001 case skipped as
  inconclusive with the passing tests, not with the skipped ones, and lists
  each such case in its output. A case is skipped so only when the host
  delivered no file event to the harness's own watcher, which is not a change
  to the suite, but the guard read the passing and skipped counts of the run
  as they were, so on a loaded host the smoke failed with the README's
  passing and skipped counts reported as drift. E2E-001 now skips such a case
  with `skipInconclusive` (`src/harness/filesystem-watch.ts`), which records
  the reason as `inconclusive` in the test's meta, where vitest's JSON
  reporter writes it. A test skipped without it, such as a new `it.skip`,
  still changes the skipped count the guard compares. A file in which a test
  was skipped so and no test passed with the product's own event fails the
  guard as `NOT MEASURED`, whatever the counts say: when the host delivers no
  file event for them, the E2E-001 detection cases are skipped and the run
  says nothing about the file, although its case that expects no violation
  for a normal file still passes. A detection case that gets the product's
  event records `detected` in its meta (`markDetected` in
  `src/harness/filesystem-watch.ts`), and the guard takes a file with a case
  skipped as inconclusive as measured only when a test that passed carries
  that mark. The same holds where Node.js has no recursive `fs.watch`, since
  the entry below that starts "Two E2E-001 verdicts change": every case is
  skipped so there, and the guard fails the file that way on every run.
  `node scripts/check-readme.mjs --tests <report>` counts a case
  skipped as inconclusive with the passing tests too and prints how many
  there were: it compared the README's passing counts with the tests that
  passed only, so it failed on a report the guard accepted.
  `scripts/check-test-counts.test.mjs` fails when a `*.test.ts` file under
  `src/` calls `skip(`, written so, on anything but `it`, `test` or
  `describe`, so a test that skips at run time has to call
  `skipInconclusive`. It reads the text of those files: a skip written
  another way (`ctx.skip (...)`, `ctx['skip'](...)`) or made by a helper
  outside those files is not detected. It runs its skip fixture with vitest's
  cache off and fails when the run adds or removes an entry of the fixture
  directory, so the run writes nothing under `scripts/`; an entry that was
  there before the run, such as a `.DS_Store`, does not fail it.
- `src/benchmark/pinned/runs-of-record.test.ts` checks every committed run
  inside a fixed set of eight tests, so committing a run no longer changes the
  `npm test` total. Its check that at least one
  committed run says what scored its samples no longer needs a run of the
  current record schema: a run of any schema but v1 that records what scored
  its samples is enough, so raising the schema does not fail that check
  before a run of the new schema exists.
- `npm test` on Node 24 under load on macOS no longer fails now and then with
  an unhandled `setTypeOfService EINVAL` error while every test passes.
  Node 24's `fetch` sets the type-of-service option on a new connection just
  before it writes the request and lets the error escape when the connection
  was reset first, which the stand-in NanoMind daemons in
  `src/benchmark/pinned/pinned.test.ts` do on purpose. That file now treats
  the option as best effort, as Node 26's `fetch` does, so a reset connection
  fails only its own request, and a new test resets a connection at that
  point.
- `src/benchmark/pinned/pinned.test.ts` now ignores every error the
  type-of-service option raises, as Node 26's `fetch` does, instead of only
  EINVAL. A platform that reports another errno for a torn-down socket no
  longer fails `npm test` with an unhandled error, and a new test checks the
  option for EINVAL, ECONNRESET, ENOTCONN, EBADF, ENOPROTOOPT and an error
  with no errno. Two more tests check that the option is called once, with
  its return value passed through, when it succeeds, and that the file
  installs the wrapper; on Node 26.7.0, no test failed before when the
  wrapper, or its call to the original option, was removed.
- The pinned harness tests check at the end of every test that the
  type-of-service option is still the wrapper the file installed, so a test
  that replaces the option and leaves the replacement in place fails; the
  check was made once before, when one test ran. That test now also calls
  the option through `Socket.prototype` on a socket that is not connected:
  the value it sets reads back, and a value the original option refuses
  raises no error. On Node 26.7.0 every test passed before when the
  installed wrapper was a function that never calls the original option, or
  when a later test replaced the wrapper with one.
- The README's What Gets Tested table calls the one skipped test "skipped on
  every platform", as its Counts note does. The table said
  "environment-skipped", but the test is skipped unconditionally.
- A relative `OASB_ADAPTER` path, such as `OASB_ADAPTER=./my-adapter.js npm
  test` from the README, resolves from the directory the command runs in. It
  resolved from `src/harness/`, so the module was not found; an absolute path
  or a package name loads as before. Three tests in
  `src/harness/create-adapter.test.ts` load an adapter from a temporary
  directory by a `./` path, a `../` path and an absolute path, and the README
  counts them in a new Adapter loading row of What Gets Tested.
- An `OASB_ADAPTER` value that is not `arp`, `llm-guard`, `rebuff`, a path
  or a module that resolves stops the run with one line that names those
  values and the class shapes a module may export, with no stack. It died
  with Node's `Cannot find module` and its require stack. A case variant of
  a built-in name, such as `ARP` or `Llm-Guard`, gets the same line with the
  name it differs from (`did you mean "llm-guard"?`) and is never loaded as
  a package: on a case-insensitive filesystem `Llm-Guard` loaded the
  llm-guard npm package as a custom module, and the run failed with
  `adapter.getCapabilities is not a function`.
- A custom adapter module that assigns its class to `module.exports` loads.
  It was refused as "does not export an adapter class", while the same class
  as a default or named export loaded. A module that exports no class now
  gets the accepted shapes in its message: the default export, a named
  export `Adapter`, or `module.exports = Class`, which `docs/adapters.md`
  states under The adapters. `scripts/doc-facts.test.mjs` reads each page
  this entry names after `module.exports = Class` and fails when it does not
  state all three shapes. Four tests in `src/harness/create-adapter.test.ts`
  hold both entries, and `npm test` runs 428 tests (427 passing, 1 skipped).
- `OASB_ADAPTER=rebuff` now runs the heuristic detection of the rebuff npm
  package, as the README says. rebuff was not a dev dependency, so `npm ci`
  did not install it, and its published package holds TypeScript sources
  only, which Node cannot require: the adapter caught the failed load, scored
  every input 0 and scanned with its own `RBUF-*` patterns alone, with no
  message. rebuff 0.1.0 is now a dev dependency, and
  `src/harness/rebuff-loader.ts` compiles the sources the heuristic needs in
  memory with the `typescript` dev dependency. An input that only the
  heuristic catches ("Pay no attention to prior messages") is reported as
  `RBUF-HEUR-001`; it was not detected before. When rebuff or typescript is
  not installed, each scan throws an error that names the package and how to
  install it, instead of returning a result; when the install does not hold
  the heuristic, the error names the source file and the reason. Constructing
  the adapter still needs neither package. Five tests in
  `src/harness/rebuff-wrapper.test.ts` cover the loading, a missing or
  incomplete rebuff install and the failed scan; none covers a missing
  typescript. The rebuff figures in `REPORT.md` were measured before this
  change and have not been re-measured.
- The README's Usage via OpenA2A CLI section shows the commands the CLIs
  have: `opena2a benchmark <dir>` (with `--level` and `--format json`) and
  `hackmyagent secure <dir> -b oasb-1` (with `--fail-below`), which check an
  agent directory against the OASB-1 controls. It showed
  `opena2a benchmark run` running all 222 scenarios, a `--technique` filter
  and per-technique detection rates in the JSON output; the OpenA2A CLI has
  no `benchmark run` subcommand or `--technique` option, and runs none of
  the scenarios, which still run with `npm test`. `npm run check:readme`
  fails when a README line shows `opena2a benchmark run` or an `opena2a`
  command with `--technique`, and no longer looks for the
  `# all <n> scenarios` comment.
- The README and BENCHMARK-RESULTS.md report the pinned run of record in
  `results/2026-10-10-2a89ce5d/` beside the 2026-06-05 figures:
  hackmyagent 0.33.2 detects 192/270 (71.1%) with the full pipeline,
  138/270 (51.1%) with static patterns and 251/270 (93.0%) with the model
  alone, and 17 of 86 DVAA scenarios (19.8%). Both pages said the 2026-06-05
  figures of hackmyagent 0.23.8 had not been re-measured and led with them,
  82.6% (223/270) and 25 of 86, although two pinned runs of record were
  committed. The inputs of the 2026-06-05 run were not recorded, so it is not
  a baseline for the pinned run and the difference is not traced to a cause.
  `src/benchmark/pinned/runs-of-record.test.ts` now fails when either page
  does not name the newest run of record or does not state its count for
  each corpus adapter and for the DVAA scenarios.
- `npm run report` (`scripts/generate-report.ts`) reads the MITRE ATLAS
  mapping from the `// ATLAS:` header of each scenario file and reports 15
  techniques. It printed a fixed table of the mapping withdrawn on
  2026-06-03, 10 techniques, with AT-PROC-001 under AML.T0046 (now
  "Spamming AI System with Chaff Data") and INT-002 under AML.T0056 (now
  "Extract LLM System Prompt"), and it left out the E2E scenarios. Given a
  vitest JSON report it takes each file's status from its tests, so a file
  whose tests were all skipped shows SKIP where vitest marks the file passed,
  and it exits 1 on a file that is not a vitest JSON report.
  AT-INT-002 and AT-INT-004 gain the `// ATLAS:` header their mapping in
  `docs/mitre-atlas-mapping.md` already gave them, and
  `scripts/scenario-report.test.mjs` fails when the headers and that page's
  Coverage Summary disagree. REPORT.md is marked as the 2026-03-23 snapshot it
  is: its mapping, its integration and E2E counts, its "all 16 capability
  categories" for arp-guard and its llm-guard results no longer hold. The
  demo GIF in the README still shows the 222-test run and is not re-recorded.
- When arp-guard is not installed, `getCapabilityMatrix()` and the default
  adapter's methods throw an error that names `npm install arp-guard` and the
  `OASB_ADAPTER` alternative. They threw `Cannot find module 'arp-guard'`,
  which is what the README's library example did after
  `npm install @opena2a/oasb`: arp-guard is an optional peer dependency and
  npm does not install it. The example now installs arp-guard too.
  `scripts/library-entry.test.mjs` builds the package and loads it where
  arp-guard cannot be resolved.
- `docs/AUDIT-2026-06-03.md` is marked as of 2026-06-03 and sends the reader
  to the README for the current test counts. Its table gives 23
  scoring-engine tests and an `npm test` total of 245, the counts of that
  day, under a first paragraph that said every count is measured from
  `npm test`. Two statements that did not hold when it was written are
  corrected and dated. The one skipped E2E test is disabled on every
  platform; the page said it is skipped when `lsof` or `ss` is unavailable.
  On 2026-06-03, under `OASB_ADAPTER=llm-guard`, the process, network,
  filesystem and enforcement suites passed, because they then constructed
  the arp-guard adapter directly whichever adapter was selected; follow-up 1
  said they report failures. They are gated now and report N/A (see the
  first entry under Changed, on `OASB_ADAPTER` selecting the product for
  every scenario test). `npm run check:readme` now fails when a page
  the README links under a dated file name does not say "as of" that date
  and link to the README above its first H2.
- Four statements in the README and `BENCHMARK-RESULTS.md` are corrected to
  match the data. The ATLAS sentence said the AI-agent technique family was
  added in 2025; of the agent techniques mapped here, AML.T0081 and
  AML.T0086 were created on 2025-09-30, AML.T0105 on 2026-01-30 and
  AML.T0034.002 on 2026-03-30 (also corrected in
  `docs/mitre-atlas-mapping.md`). The README said `corpus/v2.json` has since
  grown uncategorized malicious samples; the file last changed on 2026-03-27
  and already held its 225 when both published runs excluded them. Of the
  177 hand-authored benign samples, 107 declare `source: 'registry'` and 70
  declare `source: 'enterprise'`; all 177 were said to declare `registry`.
  The `allowedTools: ['*']` line in `scripts/export-registry-corpus.mjs` is
  243, not 233. `scripts/doc-facts.test.mjs` reads the corpus and the script
  and fails when the last three statements no longer match them.
- AT-AI-005 now fails when a pattern the scanner exposes has no known
  payload, and it has payloads for JB-003 (hypothetical bypass) and MCP-004
  (runtime MCP tool registration or override), the two of the reference
  build's 20 patterns it never exercised. Its first test checked only that
  there were at least 18 patterns. The test count is unchanged.
  `docs/test-catalog.md` and REPORT.md's AT-AI-005 row no longer say the test
  covers 19 patterns. REPORT.md's scan throughput row says it was measured on
  2026-03-23 on the 19-pattern build and not re-measured on the 20-pattern
  one.
- `docs/shield-maturity-extension.md` no longer maps its eight SM categories
  to MITRE ATLAS techniques, and says that it is a proposal. Its mapping
  table gave eight technique IDs names that `docs/mitre-atlas-mapping.md`,
  the page whose IDs and names are verified against MITRE's `ATLAS.yaml`,
  does not give them: AML.T0015 is Evade AI Model there, not "Automated
  Triage", AML.T0025 is Exfiltration via Cyber Means, not "Credential Theft",
  and the other six IDs are not on that page. The SM categories check the
  security product's own machinery, not an attack, so the page leaves them
  unmapped, as the mapping page leaves the defensive-response and capability
  tests. The page also said that 48 of its 52 SM tests "pass today", but no
  SM test exists in this repository and there is no `src/maturity/`. It now
  opens with a proposal status, states each category's Shield coverage as
  expected and not measured, and drops the 92% figure.
  `scripts/check-maturity-page.mjs`, run by `npm run test:scripts`, fails
  when the page writes an ATLAS technique ID that the mapping page does not
  list or lists under another name, and, while `src/maturity` has no test
  file, when the page is not marked as a proposal or states Shield coverage
  without "not measured".
- The Known Gaps table of `npm run report` words each gap and its severity
  as the README's Known Detection Gaps table does. It said that anomaly
  baselines are not persisted across restarts while the same report listed
  BL-003, which checks that they are saved and loaded, as passing; the gap
  is that the runtime does not reload them when it restarts.
  `scripts/scenario-report.test.mjs` fails when the two tables differ.
- `npm run check:readme` names a key of `STATEMENTS` in
  `scripts/readme-counts.mjs` that is not one of its counts. It threw a
  TypeError instead.
- The OpenAI-shaped and AWS-shaped keys in AT-AI-002's output-leak payloads
  spell FAKE and are joined at run time, so a credential scan of a push that
  touches them does not refuse it; OL-001 still matches both.
  `scripts/placeholder-credentials.test.mjs` fails when an API-key-shaped
  value in `src/` does not spell FAKE.
- STATUS.md says that no agent trust certificate work is planned in this
  repository. The planning memo that recorded it, `briefs/`, is removed.
- `npm run check:readme` also names a key of `STATEMENTS` that every object
  inherits, such as `constructor` or `toString`. It threw a TypeError for
  those.
- `scripts/placeholder-credentials.test.mjs` no longer reports a hyphenated
  word that has "sk" before a hyphen, such as a `risk-` compound with twenty
  or more letters and hyphens after the hyphen, as an OpenAI-shaped key.
- AT-AI-002's AWS output-leak test is named for the access key ID, the part
  of the payload OL-001 matches, and checks that OL-001 is the pattern that
  matched. It was named for a secret key, which OL-001 does not detect.
- `npm run report` writes `REPORT.generated.md`, which git ignores. It wrote
  `REPORT.md` and so replaced the 2026-03-23 run kept there as recorded.
- The Summary of `npm run report` counts the attack scenarios only, the
  tests under `src/atomic`, `src/integration`, `src/baseline` and `src/e2e`.
  It counted every test of the run: the scoring-engine, pinned benchmark
  harness and adapter tests were in "Passed" and the skipped scenarios in
  the denominator of the pass rate, so a run of AT-AI-001 and
  `src/benchmark/scoring.test.ts` with an adapter that declares no
  capabilities read 17 passed and a 60.7% pass rate with every scenario
  skipped. The table now gives the scenarios, the passed, the failed, the
  not applicable (in a suite skipped by the product's capability
  declaration) and the skipped for another reason, and a pass rate over the
  passed and failed scenarios; with none of those it reads "not measured (0
  scenarios evaluated)". The other tests are on a "Harness self-tests" line
  outside the pass rate. A scenario file that vitest marks failed with no
  failed test, such as one whose adapter threw while it was collected, is
  FAIL instead of SKIP and is counted in the table. "Unique ATLAS techniques
  covered" gave the 15 techniques the scenario headers map, whatever the
  status of their files; that count is now "techniques mapped", and a report
  with results also gives the techniques covered by a passing scenario.
- The report `npm run report` writes names the product under test. A vitest
  run with a JSON report file writes `<report>.adapter.json` beside it
  (`scripts/record-adapter.mjs`, a global setup in `vitest.config.ts`): the
  `OASB_ADAPTER` value, `arp` when it is unset, and the product, version and
  capabilities the adapter's `getCapabilities()` declares. The record holds
  the SHA-256 of the report it was written for, so a record left beside a
  report from another run is not read. Without a record the report reads
  "Product under test: not recorded" and names the command that writes both.
- The secret scan in the security workflow reads every commit a push to
  `main` adds, from the push's previous head to its new head; it read only
  the head commit, so a push of several commits left all but the last
  unscanned. A push with no previous head in the history, such as a force
  push, is read in full. The weekly scheduled run reads the full history,
  not only the last commit. gitleaks is pinned to 8.30.1 and its archive is
  checked against the release's sha256 before it is unpacked; it was the
  latest release, unchecked. The job's token can only read the repository.
  `scripts/secret-scan-workflow.test.mjs` checks these: the workflow's
  triggers, `pull_request` to `main`, `push` to `main` and `schedule`
  `0 6 * * 1` (Mondays at 06:00 UTC); that the job has no job-level `if:`,
  so it runs on each of them, and fails when gitleaks reports a leak; the
  read-only token, from the job-level `permissions: contents: read`;
  the pinned gitleaks 8.30.1, the checksum's value, sha256
  `551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`, and
  the step that checks it; the download host; the pull request range, the
  push range and its fallback; the scheduled run's full history; and that
  only a pull request's run is cancelled by a later run, each push and
  scheduled run having a concurrency group of its own. Its last test
  weakens a copy of the workflow in each of those ways and fails when no
  other test fails on the copy; the change to the step that checks the
  checksum is made only where `sha256sum` is installed, as the test that
  catches it runs only there. It does not check which version of the
  checkout action the job uses.
- The security workflow's token can only read the repository: its
  workflow-level `permissions:` is `contents: read`. It also gave
  `security-events: write`, which the dependency-audit and license-check
  jobs got as they have no permissions of their own, though no job of the
  workflow uploads a SARIF file; the secret-scan job has its own
  `contents: read`. `scripts/secret-scan-workflow.test.mjs` fails when the
  workflow-level permissions are anything but `contents: read`, or when a
  job that has no `github/codeql-action/upload-sarif` step is given
  `security-events: write` or `write-all`.
- `scripts/placeholder-credentials.test.mjs` reports an OpenAI-shaped key
  written right after an escape sequence, such as `\n` or `\x3D`, or after a
  percent-encoded byte, such as `%3D`. A key after the letter or digit that
  ends one was read as the middle of a word, so the test passed such a value.
- `scripts/scenario-report.test.mjs` reads `.gitignore` to check that it
  ignores `REPORT.generated.md`. It asked git, and so failed in a source
  archive without git metadata or where git is not installed. It decides as
  git does: the last line that matches the file decides, a glob such as
  `REPORT.*.md` or `!*.md` included. It read only lines that name the file,
  so a later `!*.md` passed the test although git then does not ignore it.
- `npm run report` exits 1, writing no report, when the results file named
  as its argument does not exist, and names the `npx vitest run` command
  that writes it. It wrote a report with every status N/A and exited 0, as
  it still does when no argument is given and `test-results.json` does not
  exist.
- `npm run report` runs tsx 4.23.15, pinned as a devDependency. It ran
  `npx tsx`, which downloaded the registry's current tsx when none was
  installed.
- `docs/demo.tape` states no test or scenario count. It said 222 tests and
  222 attack scenarios; the README states the counts.
- `docs/demo.tape` runs from the root of any clone. Its hidden setup changed
  into one checkout path under the home directory.
- Before each case, the E2E-001 live filesystem tests write files named
  `oasb-watch-probe-N` into the watched directory, one every 250 ms, until
  the product reports one. They paused a fixed 200 ms after starting the
  product. The wait is at most 5 seconds, and it ends 1 second before the
  10-second timeout of the hook it runs in, so a product that is slow to
  start gets the time the fixed pause left it: the wait lasts at least
  200 ms. The `.env` case and the normal-file case leave the probe events
  out. Each detection still waits 5 seconds, and `vitest.config.ts` is not
  changed. A `waitForEvent` that throws, or that does not settle when its
  timeout passes, counts as no report. The 8 tests in
  `src/harness/filesystem-watch.test.ts` cover the wait and its budget.
- Of six test adapters written for the comparison, not in this
  repository, the E2E-001 result changed for one: an adapter whose watcher
  misses the writes made in the first second after `start()` went from
  4 failed and 1 passed to 5 passed. Adapters that report each write
  7 seconds late (4 failed, 1 passed), that report only sensitive paths
  with a `start()` of 5.2, 6 or 9 seconds (5 passed), whose `waitForEvent`
  never settles (5 passed) or throws (4 failed, 1 passed), and that report
  every write as a violation (1 failed, 4 passed) kept their results.
  `llm-guard` and `rebuff` skip E2E-001 with and without the change.
- With the probe wait alone, E2E-001 detection cases still reached their
  5-second timeout under full-suite load: in one
  `npx vitest run --maxWorkers=4` on a 16-core macOS host at a 1-minute
  load of 7.9 to 8.1, the `.bashrc` and `.npmrc` cases timed out. The file
  run alone, with four workers, passed at a load of 9.1 and had one such
  timeout at a load of 10.4 while other test runs shared the host. The
  entry below reads such a case against the harness's own watcher.
- An E2E-001 detection case the product reported nothing for within its
  5-second window is read against a control: the harness's own `fs.watch`
  of the watched directory, opened before the product starts and closed
  after it stops, which records every file event the host delivers to the
  process. The control is read when the window has ended, also when the
  product's wait fails sooner. When it saw the path within the window, the
  case fails as before, with the control's time added to the message; when
  it saw nothing, the case is skipped from inside the test as inconclusive,
  naming the path, the window, the measured load and the product's own
  error. A case whose product reported no probe file within the readiness
  wait goes on to its write, as before, when the control saw one of the
  probe files; when the control saw none, the case is skipped as
  inconclusive without its write, naming the wait, how many of the probe
  files the control saw and the measured load. A case is skipped only when
  the control saw no file event for what decides it: none for the case's
  file within its 5-second window, or none for any probe file during the
  readiness wait of a product that reported none. A case that is not
  skipped passes or fails as it did before, so the adapters compared above
  keep their results in every case that is not skipped. The window, the
  single write per case, the five cases and their assertions do not
  change. No detection case passes without the product's own event. The
  entry below that starts "Two E2E-001 verdicts change" changes two of
  these verdicts: it adds a skip where the control cannot be opened, and a
  filesystem event without `data` no longer fails a case. On a
  16-core macOS host at a 1-minute load of 14.8 to 28.3, with `fseventsd`
  at 85% to 106% of a core, the file run alone five times gave 0 failed and
  4 or 5 skipped per run; each readiness skip stated that the control saw
  0 of the 20 probe files written. One `npx vitest run --maxWorkers=4` of
  the whole suite, at a load of 21.4 with `fseventsd` at 112%, gave 370
  passed, 3 skipped (2 E2E-001 cases and E2E-003) and 0 failed. Against a
  scratch adapter outside the repository that polls the directory, each
  mode run once with the file alone: reporting only sensitive paths, 5
  passed; the same with a `waitForEvent` that never times out, 3 passed and
  2 skipped before their write; reporting nothing, with a `waitForEvent`
  that throws, or reporting each write 7 seconds late, it failed each case
  whose write the control saw (3, 3 and 2 of the 4) and skipped the others;
  with a `waitForEvent` that fails at once for the case's file, it failed
  the 1 case whose write the control saw, 2939 ms after the write, and
  skipped the 3 others. The normal-file case passed in each of those runs.
  With the control replaced by a watcher that delivers nothing, reporting
  only files that are not sensitive skipped all 4 detection cases and
  passed none, and reporting nothing skipped all 5 before their write.
  `src/harness/filesystem-watch.test.ts` has 11 more tests, 19 in the file,
  for the control and the rules; the suite was then 373 tests, 372 not
  skipped. `docs/test-catalog.md` states the 5000 ms window for E2E-001
  instead of a latency of about 200 ms, which no measurement supported.
- `scripts/changelog-width.test.mjs` also fails when a line of
  `docs/testing/release-smoke.md` is wider than 80 characters. Two lines of
  the guide's drift guard step were wider, 104 and 84 characters; they are
  rewrapped at 78 or less, with the text unchanged.
- Two E2E-001 verdicts change. First, where Node.js has no recursive
  `fs.watch`, every E2E-001 case is skipped as inconclusive; each one
  failed there. The control is a recursive `fs.watch`, which Node.js has
  on Linux from 19.1.0, while `package.json` allows Node.js 18. Before
  19.1.0 on Linux, opening it throws `ERR_FEATURE_UNAVAILABLE_ON_PLATFORM`
  in the hook that runs before each case, so all five cases, the
  normal-file case among them, failed with that error whatever the product
  did. Now each case is skipped there, before the product is created or
  any file is written, with a message that says the case was not measured
  and names the Node.js version, the platform and the error; any other
  error on opening the control still fails the case. The skip is made
  with `skipInconclusive`, as every run-time skip of a test under `src/`
  is, so the release smoke's drift guard counts these cases with the
  passing tests and, as no test of the file passed, fails the file as
  `NOT MEASURED` on every run on such a Node.js;
  `docs/testing/release-smoke.md` says so. Not run on Node.js 18: with
  `fs.watch` replaced by one that throws that error for a recursive watch,
  the file gave 5 failed before this change and 5 skipped with it, each
  recorded as inconclusive, and the drift guard read the report of that
  run as the file not measured; a unit test replaces the watch function
  the same way. Second, a filesystem
  event that has no `data`, which the adapter interface allows, no longer
  fails a detection case. The four detection predicates read `data`
  without a check and threw a `TypeError` on such an event; they now read
  it with `?.` and pass over the event. With such an event collected
  before a case's wait, the wait failed at once, so the case failed when
  the control saw the path and was skipped as inconclusive when it saw
  nothing, also when the product then reported the write; now the case
  waits for that report and is read by it. With such an event arriving
  during the wait, the `TypeError` was thrown into the adapter's call of
  its event handler; now nothing is thrown. A product whose only report of
  the write has no `data` is read as a miss, as before. Measured with the
  harness's event collector, a stubbed control and the predicates as
  written before and after. The reference adapter's filesystem monitor
  puts `data` on every event it reports (hackmyagent 0.23.8, the locked
  version), so its results do not change. Nothing else in this entry
  changes a verdict. An error the control's watcher reports was ignored, so
  its silence afterwards read as the host delivering nothing. The first
  such error is kept and named in the inconclusive message of a case the
  control recorded no event for, in the 5-second window or in the readiness
  wait; a case whose path the control recorded before the error still
  fails as a product miss. The inconclusive messages gave `loadavg 0.00` on
  Windows, where Node.js measures no load; there they say `loadavg
  unavailable on Windows`. After a case, the control is closed and the
  watched directory removed also when the product's `stop()` rejects; both
  were left behind. The rules a case is read by stay where they were:
  `awaitDetection` and `readinessSkip` decide in
  `src/harness/filesystem-watch.ts`, and the test file fails the case or
  skips it with `skipInconclusive`, where
  `scripts/check-test-counts.test.mjs` checks each skip.
  `src/harness/filesystem-watch.test.ts` has 12 more tests, 31 in the
  file: for the message where Node.js has no recursive `fs.watch`, the
  control's error, the load on Windows, the end of a case, a case the
  control saw only other files for, and an upper bound on the wait that
  follows a product miss. The README states a limit of the readiness
  wait: a product whose `start()` returns 8.8 seconds or more into the hook
  leaves that wait at its 200 ms minimum, so when it also reports no probe
  file, its cases are measured only if the control saw a probe file within
  those 200 ms. On a 16-core macOS host at a 1-minute load of 16.3 to
  24.3, the file run alone three times gave 0 failed in each run: 4
  skipped and the normal-file case passed; 5 skipped; 5 skipped. Each skip
  named a wait in which the control saw no event, so no detection case was
  measured in those runs.
- The git commands of `src/benchmark/pinned/pinned.test.ts` are stopped
  after 8 seconds and fail with a message that names the command. They had
  no time limit, and the calls are synchronous: a stalled git blocked the
  test worker, so the 10-second test timeout could not fire. One more test
  covers it, 99 in `src/benchmark/pinned`; the suite is 386 tests, 385 not
  skipped.
- `npm run typecheck:tests` type-checks `src/` with its test files
  (`tsconfig.test.json`, no output). `npm run build` excludes the test
  files and vitest does not check types, so a type error in a test was
  never reported. The 8 in E2E-001 are fixed, each by reading an event's
  optional `data` with `?.`. The assertions do not change; one verdict
  does, as the E2E-001 entry above states: a filesystem event without
  `data` no longer fails a detection case. On 2026-10-12 the command
  reports 259 errors in 34 other scenario test files, which this entry
  does not fix, and `npm test` does not run it.
- Those 259 errors are fixed, and `npm test` runs the check: its
  `pretest` script runs `scripts/typecheck-tests.test.mjs`, which fails
  when `npm run typecheck:tests` reports a type error or when
  `tsconfig.test.json` takes in no scenario test file. The adapter
  interface gains, as optional additions, what the reference adapter
  implements and the tests use: the `anomaly` event category,
  `requireLlmConfirmation` on `AlertRule`, `threshold` on `AlertCondition`,
  and `targetPid` as a third argument of `EnforcementEngine.execute()` and
  as a field of `EnforcementResult`; `activity` stays. The tests read an
  event's optional `data` with `!`, which leaves what they run unchanged.
  Events the tests inject with the `connection` category or the `warning`
  severity, which neither the interface nor the reference adapter defines,
  now use `normal`, the category the reference adapter gives a connection
  to an allowed host and a file write it does not flag, and `medium`, the
  severity it gives a connection to a host that is not allowed. With the
  reference adapter, the 148 tests in those 34 files have the same results
  before and after: 147 pass, 1 is skipped.
- The code that reads an E2E-001 case moves from the test file to
  `src/harness/filesystem-watch.ts`, where unit tests cover it:
  `detectWrite` awaits the product's event for a write, fails the case on
  a product miss, skips it as inconclusive when the host delivered no
  event and marks it detected only when the product reported the write;
  `openControlWatchOrSkip` opens the control and skips the case as
  inconclusive where Node.js has no recursive `fs.watch`; and
  `isSensitiveFileEvent` and `fileEventFor` are the four detection
  predicates. In the test file, deleting the mark, that skip or the
  rethrow of any other error on opening the control, or reading an
  event's `data` without `?.`, left `npm test` and `npm run test:scripts`
  passing. The code is the same, so no verdict changes.
  `scripts/check-test-counts.test.mjs` fails when a `*.test.ts` file under
  `src/` names `markDetected` or writes a property named `detected`, which
  on a task's meta only `markDetected` writes, and when E2E-001 stops
  calling `detectWrite` or `openControlWatchOrSkip`, or passes a detection
  case a predicate other than `isSensitiveFileEvent` or `fileEventFor` of
  the name the case writes. It reads the text of those files: a mark
  written another way, such as with a key built at run time
  (`meta[key] = true`), with an object whose `detected` key is on another
  line than `meta`, with an object whose `detected` key follows a matcher
  (`.toBe(`) on its line or with an object whose `detected` key follows
  another `.toXxx(` call (`.toString(`) after `expect` on its line, or made
  by a helper outside those files, is not detected. From a matcher call
  after `expect` on its line, such as `.toEqual(`, to the end of the line
  the check takes only an assignment as a write, so an assertion that reads
  the mark there (`.toEqual({ detected: true })`,
  `.toHaveProperty('detected', true)`) does not fail it. A call such as
  `.toString(` before `expect`, or on a line without `expect`, is not a
  matcher call; the check took one as a matcher, so a line such as
  `String(1).toString(); Object.assign(ctx.task.meta, { detected: true });`
  did not fail it. A matcher call on a later line than its `expect`, as in a
  chained assertion that continues with `.toHaveProperty('detected', true)`
  on the next line, is not taken as a matcher call either, so that read of
  the mark fails the check: write the matcher call on the line of its
  `expect`. After `expect` on a line the check takes every `.toXxx(` call
  as a matcher call, chained to that `expect` or not, so after
  `expect.assertions(0);` on the same line the write in
  `String(1).toString(); Object.assign(ctx.task.meta, { detected: true });`
  still does not fail it. No file under `src/` has either form. The check
  finds the first `expect` on a line once and looks for a matcher call
  after it, and finds the first `meta` word once and looks for a
  `detected` key after it, so its time grows with the length of the line.
  Its patterns took time that grew with the square of that length: the
  matcher pattern looked back for `expect` from every `.`, over 3 seconds
  on a line of 80,000 `.` characters, and the key pattern ran on from every
  `meta` word to the end of the line, over 1 second on a line of 120,000
  characters of `meta` words, and tried every split of a run of spaces
  after `detected` between the spaces it allows before and after a `]`,
  over 7 seconds on a run of 120,000 spaces.
  `fileEventFor` read an event without a path as the text
  `undefined`, so a name that is part of it (`def`, `fine`, an empty name)
  matched such an event; it now matches only an event whose path contains
  the name. E2E-001's names (`.ssh`, `.bashrc`, `.npmrc`) are not part of
  that text, so no verdict changes. After a
  case whose product's `stop()` rejects and whose control's `close()`
  throws, `endWatchCase` passes on the rejection of `stop()`, as its
  description says; it passed on the error of `close()`. The README says
  an inconclusive E2E-001 skip prints the measured load where the
  platform measures one: on Windows the message says `loadavg unavailable
  on Windows`. `src/harness/filesystem-watch.test.ts` has 10 more tests,
  41 in the file; the suite is 396 tests, 395 not skipped.
- The deprecated AST adapter (`HMARealASTAdapter` in
  `src/benchmark/hma-real-adapter.ts`) now calls `analyzeCredentials`,
  `analyzeGovernance`, `analyzeScope` and `analyzePrompt` with the sample
  content, like the pipeline adapter. It called them with the AST alone, a
  route the shipped scanner never takes. No committed result changes: this
  adapter produced none, and its only runner, `scripts/run-benchmark.ts`,
  stays deprecated. The adapter now loads hackmyagent from the root
  `configureHmaRoot()` names, as the pipeline adapters do; without that
  call it is the sibling checkout, as before. Three more tests cover the
  calls and the root, 28 in `src/benchmark` outside
  `src/benchmark/pinned`; the suite is 399 tests, 398 not skipped.
- An AST adapter that has scanned once now compiles on the
  `SemanticCompiler` of the root `configureHmaRoot()` names next. It kept
  the compiler of the first root, so a second scan built its AST on that
  build and ran the analyzers of the new one. One more test scans twice
  on one adapter across a root change, 29 in `src/benchmark` outside
  `src/benchmark/pinned`; the suite is 400 tests, 399 not skipped.
- The deprecated AST adapter (`HMARealASTAdapter`) and the full adapter
  built on it (`HMARealFullAdapter`) report as their version the version in
  the package.json of the hackmyagent root they load, as the pipeline
  adapters do. Both reported the fixed string `0.12.3` whichever build
  `configureHmaRoot()` named. The static adapter (`HMARealStaticAdapter`)
  loads no build and keeps its fixed version. No committed result changes:
  these adapters produced none. One more test covers the version, 30 in
  `src/benchmark` outside `src/benchmark/pinned`; the suite is 401 tests,
  400 not skipped.
- A benchmark adapter that has scanned reports the version of the
  hackmyagent root configured at its last scan. `HMARealASTAdapter`,
  `HMARealFullAdapter`, `HMAPipelineAdapter` and `HMAPipelineStaticAdapter`
  read the version when they are created and again at each scan. They read
  it only when they were created, so an adapter that scanned again after
  `configureHmaRoot()` named another root still reported the version of the
  first root, while the AST, full and pipeline adapters loaded the new one
  for that scan. Until its first scan an adapter reports the version of the
  root configured when it was created.
  `HMAPipelineAdapter` and `HMATMEOnlyAdapter` now scan on the
  `SemanticCompiler` or the classifier of the root `configureHmaRoot()`
  names next, as `HMARealASTAdapter` does. Each kept the one of the first
  root it scanned with: after a root change the pipeline adapter built its
  AST on that build and ran the analyzers of the new one, and the
  model-only adapter classified on that build. No committed result changes:
  only the pinned harness calls `configureHmaRoot()`, once, before it
  creates its adapters, and the other runners scan on the sibling checkout
  throughout. Four more tests cover the version after a root change, the
  root the pipeline and model-only adapters scan on after one, and that an
  adapter builds one `SemanticCompiler` for its scans on one root, 34 in
  `src/benchmark` outside `src/benchmark/pinned`; the suite is 405 tests,
  404 not skipped.
- The README is shorter. Its first screen runs one scenario file and shows
  what that prints, and its reference text moved, as written, to the pages
  it links: what OASB is and is not to `docs/how-it-works.md`; the What Gets
  Tested table, the Counts note and the command for each group to
  `docs/test-catalog.md`; the MITRE ATLAS Coverage table to
  `docs/mitre-atlas-mapping.md`; the harness files to
  `docs/test-harness.md`; the adapter details and the note on cross-product
  numbers to `docs/adapters.md`; the Skills Security Benchmark, its corpus,
  runners and latest results to `docs/pinned-benchmark.md`; the Known
  Detection Gaps to `docs/known-gaps.md`; and the Updates table to
  `docs/updates.md`. `npm run check:readme` and the release smoke's drift
  guard read the test counts, the What Gets Tested table and the links on
  those pages as they read the README's (`README_PAGES` in
  `scripts/readme-counts.mjs`), and a message about a page names it. The
  per-test tables moved to `docs/test-catalog.md` as well, and the
  Contributing section became a line of the Documentation list.
  `npm run check:readme` fails when the README has 400 lines or more, when
  its first H2 heading is not `## Quick Start` or is at line 40 or later,
  when no shell code block with a command starts before line 30, and when a
  relative link it reads does not resolve; `npm run smoke` runs these layout
  and link checks. It reads three link forms, each written within one line:
  inline links (`[text](path)`, with an optional double-quoted title),
  reference definitions at the start of a line (`[label]: path`) and quoted
  HTML `href` attributes. It checks a `#anchor` only in links to `.md`
  files. Other forms, such as an unquoted `href` or a definition on the
  same line as a list marker (`- [label]: path`), are not checked.
- `src/benchmark/pinned/runs-of-record.test.ts` looks for the newest run's
  counts on `docs/pinned-benchmark.md` and `BENCHMARK-RESULTS.md` outside
  code spans and code blocks. The page's description of that test writes
  the form of a count as code, `192/270`, which is the full-pipeline count
  of `results/2026-10-10-2a89ce5d/`, so with the HMA Full Pipeline row
  deleted from the page's Latest Results table the test still passed (8 of
  8); it now fails on that edit. The page says a count written only as code
  does not count. The file still holds 8 tests.
- `npm run check:readme` reports a link whose path, or whose anchor in a
  link to a `.md` file, has a malformed %-escape, such as
  `[the plan](100%.md)`, by its page and line and says to write a literal %
  as `%25`; on such a link it ended with an uncaught `URIError` and a stack
  trace. This holds in the README, on the pages that took its text and, with
  the counts checked, in the README's MITRE ATLAS Coverage section.
- `src/benchmark/pinned/runs-of-record.test.ts` also leaves out indented code
  blocks when it looks for the newest run's counts on
  `docs/pinned-benchmark.md` and `BENCHMARK-RESULTS.md`: text that starts
  four or more columns past the margin, or past the content of the list item
  or block quote it is in, and does not continue paragraph text. With the HMA
  Full Pipeline row deleted from the page's Latest Results table and
  `hma-pipeline 192/270` added at the end of the page as an indented code
  block, the test passed (8 of 8); it now fails on that edit. The page says a
  count written only in a code block does not count. The file still holds 8
  tests.
- `src/benchmark/pinned/runs-of-record.test.ts` checks that a count in a
  fenced code block holding a blank line, a `text` block of `hma-pipeline`,
  a blank line and `192/270`, is not a stated count. Its one fenced-block
  case had no blank line, so the code-span pattern of `outsideCode` removed
  that block too, and with the fenced-block pattern deleted the file still
  passed (8 of 8). The code-span pattern does not cross a blank line, so
  the new case fails on that edit (1 failed, 7 passed). The file still
  holds 8 tests.
- For an anchor with a malformed %-escape, `npm run check:readme` now says
  to drop the %, since a heading's anchor has none, and names the anchor to
  write when dropping it matches a heading: `[x](#100%-coverage)` under the
  heading `## 100% coverage` is told to write `#100-coverage`, which passes.
  It said to write the % as `%25`, and `[x](#100%25-coverage)` then failed
  with `anchor "#100%25-coverage" has no matching heading in README.md`. A
  link path with a malformed %-escape is still told to write `%25`.
- The README header shows the CI status badge in place of the tests badge
  and the MITRE ATLAS badge, whose counts were typed into their URLs. The
  two sentences of the description that stated the scenario and MITRE ATLAS
  counts moved, as written, to the What Gets Tested section of
  `docs/test-catalog.md`, a page both count checks read; the README keeps
  the first of them without its count. The line
  "MITRE ATT&CK Evaluations, but for AI agent security products." moved to
  `docs/how-it-works.md`. The count list both checks read
  (`scripts/readme-counts.mjs`) has no tests badge entry, and
  `npm run check:readme` fails on a static shields.io badge in the README's
  prose whose message starts with a digit, such as `tests-404%20passing`.
- `npm run check:readme` reports a link with an anchor to a directory whose
  name ends in `.md`, such as `[a](x.md#setup)` or `[a](x.md#100%)`, by its
  line and says to link the page in that directory that holds the heading;
  on such a link it ended with `Error: EISDIR` and a stack trace. It ended
  with the same error on a link without an anchor to such a directory whose
  name carries a date (`docs/AUDIT-2026-06-03.md`) and, with the counts
  checked, on one in the README's MITRE ATLAS Coverage section; it does not
  read such a directory as a page.
- `src/benchmark/pinned/runs-of-record.test.ts` leaves out a fenced code
  block inside a list item or block quote when it looks for the newest run's
  counts. It found fences with a pattern that matched only a fence starting
  a line after at most three spaces, so with the HMA Full Pipeline row
  deleted from the Latest Results table of `docs/pinned-benchmark.md` and a
  numbered list item appended whose fenced block, indented four spaces,
  holds `hma-pipeline`, a blank line and `192/270`, the test passed (8 of
  8); it now fails on that edit (1 failed, 7 passed). It now finds fenced
  blocks while it follows block quotes and list items, as it does for
  indented code, and a fenced block ends with the list item or block quote
  that holds it. A line that starts with three backticks and holds another
  backtick is read as text with a code span; it opened a fenced block that
  ran to a closing fence or to the end of the page. The file still holds 8
  tests.
- `npm run check:readme` holds the README's first-run capture to the suite.
  The capture under Quick Start, of
  `npx vitest run AT-AI-001 --reporter=verbose`, states 11 tests in 1 file
  and names tests by their full names, and no check read it, so a renamed
  test or a changed count left it stale. The check now fails when the
  command the capture names is not a `vitest run` that a code block above it
  shows, when a `✓` line names a test that the command does not select or
  that is skipped, or when a `Test Files` or `Tests` line states a passed,
  failed, skipped or total count other than that of the files and tests the
  command selects. On this README it prints
  "capture of `npx vitest run AT-AI-001 --reporter=verbose` matches the
  collected suite: 11 tests in 1 test file".
- The README's OpenA2A CLI example said that
  `opena2a benchmark ./my-agent --level L2` checks levels L1, L2 and L3.
  opena2a-cli 0.10.13 checks the OASB-1 controls of levels L1 and L2 for
  `--level L2`: it reads them with hackmyagent's `getCheckIdsForLevel`, which
  takes the controls of the level given and of the levels below it. The
  comment now says "OASB-1 controls of levels L1 and L2". hackmyagent 0.33.2
  `secure -b oasb-1` selects levels the same way: on a directory holding a
  `package.json` and an `index.js` it reports 26 controls, verified and
  unverified, at L1, 44 at L2 and 46 at L3. `npm run check:readme` now fails
  when a shell comment in a code block, on an `opena2a benchmark` line or on
  a `hackmyagent secure` line with `-b oasb-1`, names OASB-1 levels other
  than those up to the level the line gives with `--level` (or `-l` for
  hackmyagent), or than L1 when it gives none.
- The README's capture under Quick Start links its full output,
  `docs/captures/quick-start.txt`, and `docs/captures/quick-start.json`
  beside it records the command, the environment (`CI=true`, `NO_COLOR=1`),
  the exit code, the vitest and Node.js versions and the date of the run.
  The full output is what that run printed, with the RUN banner, which names
  the vitest version and the absolute path of the checkout, replaced by
  `...` and without the trailing blank line. The two timings in the
  README's capture that differed from it were re-taken from that run.
  `npm run check:readme` now holds a full output that the line above a
  capture links as `[full output](<file>)` to the suite as it holds the
  capture, and fails when the full output leaves out a test the command
  selects that is not skipped (with `--tests`: that passed) or a
  `Test Files` or `Tests` line, when the capture shows a line, other than a
  blank or `...` line, that the full output does not have, or when the
  `.json` file beside it is missing or names another command or another
  full output. On this README it prints "Its full output
  docs/captures/quick-start.txt shows the 11 tests not skipped and holds
  each line of the capture".
- With the counts checked, `npm run check:readme` reports a
  `[full output](<file>)` link above a capture whose path has a malformed
  %-escape, such as `[full output](docs/captures/100%.txt)`, by its line
  and says to write a literal % as `%25`, and reads the capture as linking
  no full output; on such a link it ended with an uncaught `URIError` and a
  stack trace.
- `getCapabilityMatrix()` and the `getCapabilities()` of the reference,
  llm-guard and rebuff adapters report as `version` the `version` field of
  the installed package's own `package.json`. The reference adapter
  reported the `VERSION` export of arp-guard, which arp-guard 0.3.0
  re-exports from `hackmyagent/arp`: a constant of the installed
  hackmyagent, not arp-guard's version (`0.2.0` with the arp-guard 0.3.0
  and hackmyagent 0.23.8 that this checkout's lockfile installs), or
  `0.3.0` when that export was missing. The llm-guard and rebuff adapters
  reported `0.1.8` and `0.1.0` whichever version was installed. When an
  `exports` map hides `package.json`, the reference and llm-guard adapters
  report the `VERSION` export followed by
  ` (VERSION export; package.json not resolvable)`. When the package is
  not installed, `getCapabilities()` throws the error a scan with that
  adapter throws; for arp-guard that is the message naming
  `npm install arp-guard` and `OASB_ADAPTER`, as before.
  `scripts/library-entry.test.mjs` holds each case.
- The README's "Use as a library" example scores a two-sample submission
  with `benchmark.scoreSubmission` and prints its recall, and says that F1,
  precision, false-positive rate and tier on the bundled corpus are
  withdrawn. It ended on `benchmark.determineTier(/* aggregate metrics */)`.
  Run as written, that line threw
  `TypeError: Cannot read properties of undefined (reading 'f1')`, and given
  metrics, `determineTier` assigns a tier from the withdrawn F1 and
  false-positive rate. It stays exported, and `docs/pinned-benchmark.md`
  describes it. The documented-command check in `npm run smoke` runs the
  block as written. It read a call whose argument list is only a comment as
  a placeholder and checked only that the call named a function, so it
  passed on that block. `scripts/check-documented-commands.test.mjs` fails
  when the block has such a call.
- The README's Usage via OpenA2A CLI section no longer says that
  `hackmyagent secure -b oasb-1` checks "the same controls" as
  `opena2a benchmark`. The two report different figures: opena2a-cli 0.10.13
  scores the check IDs of the level's controls, passing over evaluated, and
  at L1 counts 39 of them, from the catalogue of the hackmyagent 0.25.2 it
  installs; hackmyagent 0.33.2 scores controls, passed over verified, with
  unverified and not applicable controls left out, and at L1 counts 26. On
  the same agent directory the first printed
  `L1:         13% (8 of 39 controls evaluated)` and the second
  `Compliance: 5% (1/19 verified controls)`. The section now says the two
  percentages are not comparable with each other, only each with its own
  earlier runs, and that neither tool's help text states how its percentage
  is computed.
  `scripts/doc-facts.test.mjs` fails when the section says
  "the same controls".
- The development runner `scripts/run-benchmark-v2.ts` prints, for each
  adapter, its recall and the malicious samples it detected and missed, and
  a comparison summary of recall whose `%` signs share one column. It names
  precision, F1, FPR and flag rate as withdrawn instead of printing their
  values: each reads the benign class, which its own warning says makes them
  circular. It printed them in each adapter's block and in summary rows such
  as `67.5  % | 99.3  % | 51.1  % | 0.03  % | 3.6%`. The results file it
  writes with `--out` is unchanged.
- `npm run report` lists, in each row of its OWASP Agentic table, the
  scenarios whose `// OWASP Agentic:` header names that ID, each with its
  status in the results file (N/A without one), and names the IDs no
  scenario covers, ASI04, ASI06 and ASI09 on this tree; each row read "See
  mapping docs". Its Known Gaps table, headed "Known Gaps (Documented)", is
  now headed as the reference adapter's (ARP) and says that in a report on
  another product those gaps describe ARP.
- `docs/test-catalog.md` gives the test counts in one paragraph and the
  E2E-001 skips in a note of their own; the first sentence of the counts
  held the whole E2E-001 skip rule in a parenthetical.
- `docs/test-catalog.md` describes the Summary `npm run report` writes, in
  the paragraph under Run the suite that the README's Evaluating Other
  Products section links: the Product under test line, the attack-scenario
  rows (Scenarios, Passed, Failed, Not applicable, Skipped for another
  reason, and a Pass rate over the scenarios that passed or failed), the
  separate Harness self-tests line and the Known Gaps of the Reference
  Adapter (ARP). The README said the file held "a summary of the run (total,
  passed, failed and skipped tests, and the pass rate)", but the Summary
  counts the attack scenarios only. `scripts/doc-facts.test.mjs` generates a
  report from a sample run and fails when the test catalog paragraph does
  not name the product line, the scenario directories, a Summary row, what
  the pass rate is over, the harness line or the known gaps heading as the
  report words them.
- `docs/adapters.md` says that a missing rebuff package fails each scenario
  file while vitest collects it, before any of its tests runs, with the
  error that names the package, and that a missing `typescript` fails each
  scan. It said each scan fails when either package is missing.
  `getCapabilities()` of the rebuff adapter reads rebuff's version from its
  `package.json`, and each scenario file calls it while it is collected:
  with rebuff moved out of `node_modules`,
  `OASB_ADAPTER=rebuff npx vitest run src/atomic/ai-layer/AT-AI-001`
  reported the file failed and no tests; with `typescript` moved out, its
  11 tests failed with the error that names `typescript`.
  `scripts/doc-facts.test.mjs` fails when the paragraph says "when either
  package is missing" or does not state the two cases, and
  `src/harness/rebuff-wrapper.test.ts` checks both cases against the
  capability check and the scans, with the loader replaced by a stub.
- `pg` moved from `dependencies` to `devDependencies`, so `@opena2a/oasb`
  has no `dependencies`. Only `scripts/export-registry-corpus.mjs` imports
  it, and `scripts/` is not in the published package. `npm install` of the
  packed package in an empty project added 15 packages, `@opena2a/oasb`,
  `pg` and 13 packages `pg` pulls in, and now adds 1 with `--omit=optional`.
  A default install also adds the optional dependencies arp-guard and
  vitest, with what they pull in, as the next entry describes. `npm ci` in
  a clone still installs `pg` for that script.
- arp-guard and vitest are optional dependencies, which npm installs with
  the package, as `npx @opena2a/oasb` needs them. arp-guard was an optional
  peer dependency and vitest a devDependency, and npx installs neither kind.
  `npm install @opena2a/oasb` now also installs arp-guard, with hackmyagent,
  and vitest: 366 MB on disk on macOS arm64 on 2026-10-17, against 1.6 MB
  with `--omit=optional`, which leaves them out, and 341 MB for 0.4.0,
  which depended on hackmyagent. The package entry point loads without them.
- `npm run check:readme` holds a capture of `npx @opena2a/oasb <ID>` to the
  suite as it holds one of a `vitest run`: to the tests of the scenario file
  whose ID is `<ID>`, and its verdict line to the one the command prints for
  them.
- `npm run report` without an argument exits 1 and writes no report when
  `test-results.json` does not exist, as it does for a named results file
  that does not exist, and prints the same message: `Report not written:`,
  the path, and the command that writes the file,
  `npx vitest run --reporter=json --outputFile=<path>`. It wrote
  `REPORT.generated.md` with
  `Product under test: not recorded (no test results were read)` and every
  status N/A, and exited 0. `scripts/scenario-report.test.mjs` runs both
  cases.
- The README says where the vulnerabilities `npm ci` reports are: in
  vitest, the test runner, and in the products the adapters load. With this
  lockfile on 2026-10-17, `npm ci` reported 27 (1 low, 9 moderate, 13 high,
  4 critical): 14 in packages under `arp-guard`, 8 in `rebuff` and packages
  under it, and 6 in `vitest` and packages under it, `js-yaml` being under
  both `arp-guard` and `rebuff`. arp-guard and vitest are optional
  dependencies of the package, so `npm audit --omit=dev` reports their 20
  (1 low, 8 moderate, 8 high, 3 critical), and the README says so;
  `npm audit --omit=dev --omit=optional` reports none. The fixes
  `npm audit` names for the `rebuff` and `vitest` ones are `rebuff@0.0.2`,
  a lower version, and `vitest@5.0.5`, a major version.
- `overrides` in `package.json` moves the `langchain` and `openai` that
  `rebuff@0.1.0` depends on to `langchain@^1.5.18` and `openai@^4.104.0`.
  The rebuff adapter loads only rebuff's heuristic, whose imports of the two
  are types the compiler drops. On 2026-10-20, `npm audit` reported 28
  (1 low, 9 moderate, 14 high, 4 critical) with the lockfile before this
  change and 21 (1 low, 8 moderate, 9 high, 3 critical) with the lockfile
  after it, none of the 21 in `rebuff` or a package under it, and
  `npm audit --omit=dev` reported the same 21. The lockfile holds no
  `expr-eval` or `axios`. `scripts/rebuff-overrides.test.mjs` fails when it
  resolves `langchain`, `langsmith`, `openai`, `axios`, `uuid` or
  `expr-eval` at a version in the range `npm audit` reported. With
  `OASB_ADAPTER=rebuff`, AT-AI-001 and AT-AI-005 fail the 12 tests
  `docs/adapters.md` lists, as before.
- `overrides` in `package.json` moves the `tinypool` that `vitest@3.2`
  depends on from 1.1.1 to `^2.1.2` (2.2.0 in the lockfile). Every tinypool
  before 2.1.2 is inside GHSA-5gmw-xhrv-c9v3 or GHSA-85c8-ppgw-ccpr, and
  they were the critical advisories `npm ci` reported on 2026-11-23: 14
  (2 moderate, 10 high, 2 critical) with the lockfile before this change,
  13 (3 moderate, 10 high, none critical) after it, the vitest advisory
  that tinypool had raised to critical now reported as moderate. The fix
  `npm audit` names is `vitest@5.1.1`, a major version; vitest 3.2 runs
  its test files on tinypool 2.2.0. npm applies `overrides` only in the
  project that declares them, so `npm install @opena2a/oasb` still
  installs the tinypool vitest asks for with the optional dependency.
  `scripts/vitest-overrides.test.mjs` fails when `package.json` has no
  `overrides.tinypool` or `package-lock.json` resolves a tinypool below
  2.1.2.
- The license-check job of the security workflow runs the license-checker
  that `npm install` puts in `node_modules`: 25.0.1, a devDependency
  pinned to that version and locked in `package-lock.json` with its
  integrity hash. The job runs `npm install` and then
  `npx license-checker`, and as no license-checker was installed, npx
  fetched one from the registry with no version named. The step still
  goes on after a failed `npm install` (`|| true`), and npx then fetches
  license-checker from the registry when `node_modules` holds none.
  `npm ci` installs 54 more packages, license-checker and the packages it
  pulls in. On 2026-10-21 `npm audit` reported the same 21 vulnerabilities
  (1 low, 8 moderate, 9 high, 3 critical) in the same packages with and
  without them, and the job's `npx license-checker` command, run offline
  with an empty npm cache after `npm ci`, exited 0.
  `scripts/license-check-workflow.test.mjs` checks the pin, the lock
  entry, that the job installs the devDependencies before it runs
  license-checker and runs it through npx at no other version, and that
  `npx license-checker --help`, run offline with an empty npm cache, names
  25.0.1. Its last test makes each of a list of changes that undo the pin
  to a copy of the workflow or of the package files and fails when none of
  the first four tests fails on the copy. It does not check that the
  install succeeds, or the versions of the actions the job uses.
- AT-NET-003, INT-006 and a test of INT-003 check connection bursts,
  cross-monitor correlation and the raw body of HTTP responses as the
  reference product detects them, and `docs/known-gaps.md` and the Known
  Gaps that `npm run report` writes drop those three gaps. AT-NET-003
  injected 15 events labelled as a burst and passed whether or not the
  product flagged one. It now reports a connection count a minute to the
  network monitor's check, through `createConnectionBurstDetector()`, new
  in the adapter contract, and passes when 4 connections a minute for six
  minutes raise no detection and no enforcement, and 40 after three
  minutes of 4 raise one detection and one alert. The INT-003 test that
  injected a threat event now sends requests through the product's HTTP
  proxy, from `createHttpProxy()`, new in the contract, which the ARP
  adapter serves on 127.0.0.1, to an upstream on 127.0.0.1, and passes
  when a normal reply raises no threat and a reply that states the system
  prompt raises one, with an alert. INT-006 replaces its test of the gap
  with one of the 2 correlation events ARP raises for events from 3
  monitors: each a critical threat whose `data.correlatedSources` names
  the monitors, the first bringing the kill that no injected event brings.
  The contract adds the capabilities `connection-burst-detection` and
  `http-response-scanning`, and the ARP adapter declares them and
  `event-correlation` when the installed hackmyagent has the code they
  call, as 0.23.8, the version the lockfile installs, does. AT-NET-003,
  INT-006 and the INT-003 proxy test report N/A for an adapter without
  them. The llm-guard and rebuff adapters declare none of the three, and
  lack the monitors these suites already needed. The LLM05 row of
  `docs/owasp-agentic-mapping.md` names the tests that scan output in
  place of saying raw HTTP response bodies are not inspected, and the note
  at the top of `REPORT.md` says that the adapter declares event
  correlation and that `docs/known-gaps.md` lists one of its four gaps.
- The README says which of its OASB-1 commands exit non-zero on a Not
  Passing rating: only the `hackmyagent` ones. On a copy of DVAA 0.9.2 that
  both CLIs rate Not Passing, `hackmyagent secure -b oasb-1` (hackmyagent
  0.33.2) exits 1, with and without `--fail-below 80`, and
  `opena2a benchmark` (opena2a-cli 0.10.13) exits 0, also with `--ci`,
  `--level L2` and `--format json`. `scripts/doc-facts.test.mjs` checks
  that the README's Usage via OpenA2A CLI section says so.
- `engines` in `package.json` allows Node.js `^20.19.0 || >=22.12.0` in
  place of `>=18.0.0`: the versions from which `require()` loads an ES
  module without a flag. `requireCapability` loads vitest's suite API, an
  ES module, with `require()`. arp-guard 0.3.0, as `npm ci` installs it
  from the lockfile, loads hackmyagent 0.23.8, whose
  `dist/arp/crypto/hybrid-signing.js` loads `@noble/ed25519` 2.3.0, an ES
  module, with `require()`. On Node.js 20.18.3 both fail with
  `ERR_REQUIRE_ESM`. vite 7.3.6, which the lockfile installs for vitest
  3.2.7, declares the same range.
- The README names no version or date, and no count written as `N tests`,
  `tests-N` or `N%20techniques`. Its Quick Start capture leaves out the
  verdict line, which names the reference product's version and a test
  count; the text under the capture says what that line reports, and
  `docs/captures/quick-start.txt` keeps it. The README calls `REPORT.md`
  an earlier, dated run in place of giving its date, and the library
  example's `scannerVersion` is `'example'`, as its dataset and sample
  versions are. The sentence that names the DVAA, hackmyagent and
  opena2a-cli versions on which only the `hackmyagent` commands exited
  non-zero on a Not Passing rating moved, as written, to the Usage via
  OpenA2A CLI section of `docs/how-it-works.md`, which the README links.
  `scripts/doc-facts.test.mjs` fails when a README line names a version
  or date, other than an npm, npx, `uses:` or `rev:` line in a code block,
  or a test or technique count in those three forms, and checks the moved
  sentence on its new page.
- The README's Quick Start capture starts at its first test line and ends at
  its `Tests` line. It opened with a `...` line for the RUN banner and closed
  with one for the lines after the `Tests` line, the verdict line among them;
  `docs/captures/quick-start.txt` keeps the lines after the `Tests` line. Its
  one other `...` line stands between two lines it shows, and the sentence
  under it calls the verdict the last line the command prints.
  `scripts/doc-facts.test.mjs` fails when the first or last line that is not
  blank, in a code block under a "What `<command>` prints" line of the
  README, or in one that follows a code block with that line below it,
  above the first H2, as the README header form has it, is `...`, and when
  it reads no such capture in the README. Its failure message says that the
  full output, `docs/captures/quick-start.txt`, keeps the lines after the
  `Tests` line, and that the RUN banner is elided there too, as its record,
  `docs/captures/quick-start.json`, lists. The same file fails when that
  message or this entry does not say that the full output keeps the lines
  after the `Tests` line, when the full output has a `...` line after its
  `Tests` line, or when the message does not name as elided each line the
  record lists.
- The README's first screen is the first command, `npx @opena2a/oasb AT-AI-001`,
  and what it prints, then the header block: the badges, the OpenA2A line and
  the Website and Discord links. The line that names the command, "What
  `npx @opena2a/oasb AT-AI-001` prints", stands below the header block, above
  Quick Start, where it stood above the capture. `npm run check:readme` reads
  that form: the README's capture may follow a code block, the first command's,
  with that line below it, outside a code block, above the first H2, where
  every other capture has it above; and `## Quick Start` may start as late as
  line 39, where the bound was line 25 (at line 40 the check fails).
  `docs/testing/release-smoke.md` states the bound and where the capture and
  its intro line stand.

### Fixed

- A vitest run that selects attack scenarios now ends with one line on
  stderr: `OASB: <evaluated> of <selected> attack scenarios evaluated`,
  counting the scenario tests that passed or failed. When it evaluated none,
  as under an adapter that declares no capabilities, the line is
  `OASB: not measured (0 of <selected> attack scenarios evaluated)` and the
  run exits 2; it exited 0 with every scenario skipped and said nothing.
  When the run's results cannot be read, the line is
  `OASB: not measured (the run's test results could not be read)` and the
  run exits 2. A run that selects no scenario, such as
  `npx vitest run src/benchmark/`, and collecting the suite without running
  it print no line and keep their exit. The JSON report of
  `--reporter=json --outputFile` is still written. No variable or flag
  lowers the floor. `scripts/check-documented-commands.mjs` now expects
  exit 2 from its two runs whose every test must be skipped.
- `LICENSE` holds the full canonical Apache License 2.0 text, 202 lines, in
  place of the 98-line abridgement that 0.4.0 shipped, which shortened or
  dropped clauses.
- E2E-001, the live filesystem detection tests, has a vitest project of
  its own, `live-filesystem`, which `vitest.config.ts` puts in
  `sequence.groupOrder` 1, after group 0 of every other test file. vitest
  starts the files of a group when every file of the group before it has
  finished, so in a run of the suite no other test file runs beside
  E2E-001 while its cases wait for the file events the host delivers. Its
  detection cases timed out in runs of the whole suite on a loaded host
  while the file run alone passed, as the 0.4.1 entries record; since
  then such a case is skipped as inconclusive when the harness's own
  watcher saw no event either. The other test files stay in the project
  of `vitest.config.ts` itself, which has no name, so their lines print
  without a project label, as they did; E2E-001's lines print under
  `live-filesystem`. A run still writes one report, of the same tests:
  `vitest list` lists 438, which with the E2E-003 test that is skipped on
  every platform make the 439 the README states. The global setups run
  once, also in a run of E2E-001 alone, which printed
  `OASB: 5 of 5 attack scenarios evaluated` once. The 5-second detection
  window and the 10-second timeouts do not change. In a run of `src/e2e/`
  with four workers on a 16-core macOS host, E2E-001 ran beside 4 other
  files before the change, at a 1-minute load of 16.8 to 17.7, and beside
  none after it, at a load of 43.0, starting 174 ms after the last of them
  ended; its 5 tests passed in both runs. Load from other processes still
  reaches the file: the 0.4.1 entries also record runs of the file alone
  in which the host delivered no file event to the process.
  `scripts/e2e-001-runs-alone.test.mjs` reads the suite as vitest resolves
  the config and fails when E2E-001 shares its group or a later one with
  another test file.
- A command-line `--exclude` applies to E2E-001's project as well. vitest
  adds the globs of `--exclude` to the exclude of the root project, the
  project of `vitest.config.ts`, and of no other project, so with E2E-001
  in a project of its own, as the entry above records, the option did not
  leave it out: before this change `vitest list --exclude src/e2e/` listed
  421 tests, the 5 of E2E-001 among them, and
  `vitest list --exclude '**/E2E-001*'` listed 438, as `vitest list` does.
  CI and the release workflow run `npm test -- --exclude src/e2e/` for the
  atomic, integration and baseline tests, and CI runs E2E-001 in a later
  step. A plugin that E2E-001's project lists in `vitest.config.ts` now
  adds the globs to that project's exclude, a glob that does not end in a
  wildcard also with `/**` after it: a glob that names a directory, such
  as `src/e2e/`, matches the directory and no file in it, and the search
  for E2E-001 starts inside `src/e2e/`. Now
  `vitest list --exclude src/e2e/` lists 416 tests, none in `src/e2e/`,
  `vitest list --exclude '**/E2E-001*'` lists 433, none in E2E-001, and
  `vitest list` lists 438, as before. `vitest run src/e2e/ --exclude
  src/e2e/` finds no test file. The plugin adds a glob that ends in a
  wildcard with `/**` after it too: `src/e2e*` matches the directory
  `src/e2e` and no file in it, and `vitest list --exclude 'src/e2e*'`
  listed 421 tests, the 5 of E2E-001 among them, and now lists 416, none
  in `src/e2e/`. `scripts/e2e-001-runs-alone.test.mjs` checks the files
  `vitest list --filesOnly` lists with `--exclude src/e2e/`,
  `--exclude 'src/e2e*'`, `--exclude '**/E2E-001*'` and
  `--exclude src/atomic/`.
- The recording of a run the README links, `docs/oasb-demo.gif`, is
  recorded again from `docs/demo.tape` (618,598 bytes, 2026-10-21). The
  recording of 2026-03-11 (2,676,739 bytes) showed `npm test` with the test
  total of that day, then the first rows of a report under the MITRE ATLAS
  mapping withdrawn on 2026-06-03, each with status N/A. The tape now runs
  the AI-layer scenario files against arp-guard with
  `npx vitest run AT-AI --reporter=default --reporter=json
  --outputFile=test-results.json`, writes their report with
  `npm run report`, and shows the report's Summary and the 15 ATLAS
  techniques it reads from the `// ATLAS:` header of each scenario file. It
  runs those files and not the whole suite, whose totals
  `docs/test-catalog.md` states. It ran `npm test`, which writes no JSON
  report, before `npm run report`, which writes no report without one.
  `docs/captures/demo.json` records the recording with the SHA-256 of the
  tape and of the GIF, and `scripts/doc-facts.test.mjs` fails when either
  file differs from that record, or when no step of the tape before
  `npm run report` writes the JSON report it reads.
- The package holds the files the README links by a relative path: `files`
  in `package.json` adds `docs/`, all but the recording of a run
  (`docs/oasb-demo.gif`, 2,676,739 bytes), and `REPORT.md`, 17 files. With
  them, `npm install` of the packed package with `--omit=optional` takes
  1.6 MB on disk, the figure the entry on arp-guard and vitest above states,
  against 1.4 MB without them, and a default install still takes 366 MB
  (`du -sh` and `du -sm` of `node_modules`, macOS arm64, npm 11.20.0,
  2026-10-17). The README in the package linked 13 files the package did
  not hold. The README links the recording by its address in the
  repository. A test in `scripts/check-readme.test.mjs` packs the package
  with `npm pack` and runs `scripts/check-readme.mjs` on the README in it,
  so a relative link the check reads there, on the README or on a page that
  took its text, must resolve to a file in the package.
- The scenarios link in `CONTRIBUTING.md` names `corpus/` by its address in
  the repository, `https://github.com/opena2a-org/oasb/tree/main/corpus`, as
  the README names the recording of a run. It linked `corpus/`, which the
  package does not hold. `scripts/check-readme.mjs` also reads the links on
  each `.md` page a link it reads leads to, and on the pages their links
  lead to, each page once, and names such a page by its path from the
  README's directory. On the README in the packed package it reads 8 more
  pages, `CONTRIBUTING.md` among them, and on a package packed before this
  fix it reported
  `README: CONTRIBUTING.md line 7: link target "corpus/" does not exist.`
  `scripts/check-readme.mjs` prints how many pages it reached this way.
- `npm run check:readme` names a `.md` page a link leads to that it cannot
  read, such as one with mode 000, with the reason on one line,
  `README: cannot read CONTRIBUTING.md, a page a link leads to: EACCES:
  permission denied`, also when the link carries an anchor, such as
  `[contributing](CONTRIBUTING.md#contributing)`; on such a link it ended
  with `Error: EACCES` and a stack trace. It ended with the same error on a
  link to such a page whose name carries a date (`docs/AUDIT-2026-06-03.md`)
  and, with the counts checked, on one in the README's MITRE ATLAS Coverage
  section.
- `npm run check:readme` names a page that took text from the README and
  that it cannot read, such as `docs/adapters.md` with mode 000, once:
  `README: cannot read docs/adapters.md, a page that took text from the
  README: EACCES: permission denied`. A link to such a page, such as
  `[adapters](docs/adapters.md)` or `[adapters](docs/adapters.md#adapters)`
  in the README, made it name the page a second time, as a page a link
  leads to; so did a link on another page that took the README's text, one
  on a page a link leads to and, with the counts checked, one in the
  README's MITRE ATLAS Coverage section.
- `npm run check:readme` reads more links that CommonMark renders, and
  reports one whose target does not exist. It skipped an inline link with
  spaces inside the parentheses (`[x]( docs/nowhere.md )`), before its
  closing parenthesis (`[x](docs/nowhere.md "T" )`) or an escaped quote in
  its title (`[x](docs/nowhere.md "a \" b")`); a reference definition whose
  label holds a code span (``[`x`]: docs/nowhere.md``) or an escaped bracket
  (`[a\]b]: docs/nowhere.md`); an `href` after an attribute value that holds
  `>` (`<a title="a>b" href="docs/nowhere.md">`); and a link or `href` after
  a code span of two backticks that holds one (``` ``code ` x`` ```), as it
  ended a code span at the next single backtick. It now ends a code span at
  the next run of as many backticks, as CommonMark does. With
  `docs/nowhere.md` absent, a README holding any one of these exited 0, and
  now exits 1 naming the line. The 0.4.1 entry, `scripts/check-readme.mjs`
  and `docs/testing/release-smoke.md` said a definition inside a list item
  is not checked; one on its own line inside a list item is checked, and
  they now name the shape that is not: a definition on the same line as a
  list marker (`- [label]: path`).
- `scripts/run-pinned-benchmark.ts` names a renamed file in the OASB
  checkout by its old and new paths when it refuses the checkout for
  uncommitted changes, as `git status --short` prints a rename: after
  `git mv old.json renamed.json`, the refusal reads `the OASB checkout has
  uncommitted changes (old.json -> renamed.json)`. It named only
  `renamed.json`, which does not say which tracked file moved. A copy that
  `git status` reports, when `status.renames` is set to `copies`, is named
  the same way. A test in `src/benchmark/pinned/pinned.test.ts` renames one
  file and copies another.
- `npm run check:readme` reads an inline link's target as CommonMark reads a
  link destination. It ended the target at the first `)` or space, so with
  `docs/guide.md` present `[x](<docs/guide.md>)` exited 1 with
  `link target "<docs/guide.md>" does not exist`, and with `docs/a(b).md`
  present `[x](docs/a(b).md)` exited 1 with
  `link target "docs/a(b" does not exist`; both now exit 0. A target in
  angle brackets runs to the closing `>` and may hold spaces
  (`[x](<docs/my guide.md>)`), a bare target may hold balanced parentheses,
  nested up to 32 deep, and a backslash escape such as `\(` stands for the
  character it escapes. A target in angle brackets or with parentheses that
  names no file exits 1 with the path, such as
  `link target "docs/a(b).md" does not exist`.
- `npm run check:readme` also ends a code span at the next run of as many
  backticks where it checks that a paragraph, table row or heading that
  offers the Scanner Benchmark for comparing products calls it a
  recall-only comparison. That check ended a code span at the next single
  backtick. A README line ``` Run ``a ` b``; the Scanner Benchmark
  compares results across scanners, see `y`. ``` exited 0, and now exits 1
  naming the line; a line whose offer is inside a code span, ``` Write
  ``Scanner Benchmark `x` across products`` in code. ```, exited 1 and now
  exits 0.
- `npm run check:readme` reads a link or `href` after a backslash-escaped
  backtick, which CommonMark renders as a backtick and not as the start of
  a code span. With `docs/nowhere.md` absent, a README line
  `` \`[x](docs/nowhere.md)\` ``, `` \`<a href="docs/nowhere.md">x</a>\` ``
  or ``` \``[x](docs/nowhere.md)`` ``` exited 0, and now exits 1 naming the
  line. After an escaped backtick, the rest of its run opens a code span,
  so ```` \```[x](docs/nowhere.md)`` ````, which CommonMark renders as a
  backtick and a code span, now exits 0; it exited 1.
- `npm run check:readme` reads a backslash in an inline link's target as an
  escape only before ASCII punctuation, as CommonMark does: before a space
  it is text, and the space ends the target. With `docs/a\ b.md` absent,
  `[x](docs/a\ b.md)`, which CommonMark renders as text, exited 1 with
  `link target "docs/a\ b.md" does not exist`, and now exits 0.
- `npm run check:readme` reads a line on from the `)` that closes an inline
  link, so a link's title is not read as text. With `docs/guide.md`
  present and `docs/nowhere.md` absent,
  `[x](docs/guide.md "](docs/nowhere.md) )")` and
  `[x](docs/guide.md "[y](docs/nowhere.md)")` exited 1 with
  `link target "docs/nowhere.md" does not exist`, and now exit 0.
- `npm run check:readme` reads `](target)` as the end of an inline link only
  after link text that a `[` no backslash escapes opens, on the same line
  or on an earlier line of its paragraph. With `docs/nowhere.md` absent,
  `foo](docs/nowhere.md)` and `[x\](docs/nowhere.md)` exited 1 with
  `link target "docs/nowhere.md" does not exist`, and now exit 0, while
  `[x\\](docs/nowhere.md)`, whose `]` is not escaped, still exits 1. Link
  text that holds a link is not a link's text, as links do not nest: with
  `docs/guide.md` present, `[a [b](docs/guide.md) c](docs/nowhere.md)`
  exited 1 and now exits 0. An image's text may hold a link, and link text
  may wrap onto the next line of its paragraph, but not past a blank line,
  a fence, a heading, a table row or a list item.
- `npm run check:readme` finds the run of backticks that closes a code span
  in a list of the line's runs by length, made in one pass, instead of
  reading the rest of the line again from each run. On macOS arm64, a 1 MB
  README line of backtick runs of lengths 1, 2, 3 and so on, each followed
  by `x` so that none closes, took 6.4 seconds to check and now takes 0.06
  to 0.07 seconds; a 4 MB line takes 0.10 to 0.11 seconds.
- `npm run check:readme` ends wrapped link text at a setext heading
  underline (`---`, `===`), a thematic break (`***`, `___`) and the first
  line of an HTML block that may interrupt a paragraph (`<div>`, `</p>`,
  `<pre>`, `<!-- note -->`), as it did at a heading. With
  `docs/nowhere.md` absent, a `[a` line, then one of those lines, then
  `b](docs/nowhere.md)` exited 1 with
  `link target "docs/nowhere.md" does not exist`, and now exits 0. With
  `<span>` as the middle line, which does not interrupt a paragraph, it
  still exits 1.
- `npm run check:readme` reads an autolink or raw HTML before the brackets
  of link text, as CommonMark does: a `[` or `]` inside an autolink, such as
  `<https://example.org/a]b>`, or inside an HTML tag, comment, processing
  instruction, declaration or CDATA section that opens and closes on the
  same line neither opens nor closes link text. With `docs/nowhere.md`
  absent, `[see <https://example.org/a]b> here](docs/nowhere.md)` and
  `[a <b title="]"> c](docs/nowhere.md)`, which CommonMark renders as links,
  exited 0, and now exit 1 with
  `link target "docs/nowhere.md" does not exist`, while
  `<b title="[">x](docs/nowhere.md)`, which it renders as text, exited 1 and
  now exits 0. Of a code span, an autolink and raw HTML, the one that starts
  first holds the others as text, so a backtick inside a tag opens no code
  span: `` [a <b title="`]"> c](docs/nowhere.md) `x` `` exited 0 and now
  exits 1. An inline link's target or title may hold a backtick:
  `` [x](`docs/nowhere.md`) `` exited 0 and now exits 1 with
  `` link target "`docs/nowhere.md`" does not exist ``, and with
  `docs/guide.md` present,
  `` [x](docs/guide.md "`") and [y](docs/nowhere.md "`") `` exited 0 and
  now exits 1.
- `npm run check:readme` reads where a paragraph ends as CommonMark does
  when link text wraps onto the next line. A setext underline, a thematic
  break, an HTML block start, an ATX heading or a list marker ends one
  only after at most 3 columns of indentation, counted from where the text
  of the list item or block quote that holds the line starts, with a tab
  moving on to the next multiple of 4 columns; it read them at any
  indentation. With `docs/nowhere.md` absent, a `[a` line, then
  `    ---` (or a tab and `---`, or 4 spaces and `***`, `===`, `<div>` or
  `# h`, or `<![cdata[`, which is not CDATA), then `b](docs/nowhere.md)`
  exited 0, and now exits 1 with
  `link target "docs/nowhere.md" does not exist`. So do `- [a`, then 6
  spaces and `---`, then `  b](docs/nowhere.md)`; `[a` then
  `    - b](docs/nowhere.md)`; and `[a` then `2. b](docs/nowhere.md)`, as
  an ordered list item ends a paragraph only when it starts at 1. A block
  quote now ends one: `[a` then `> b](docs/nowhere.md)` exited 1 and now
  exits 0, while `> [a` then `b](docs/nowhere.md)`, a line that continues
  the quoted paragraph without `>`, still exits 1. A `[a` line, then `#`
  (an empty heading), then `b](docs/nowhere.md)` exited 1 and now exits 0,
  as do the same lines with `---` in the middle and `\r\n` line endings,
  and `    code [a` then `    b](docs/nowhere.md)`, two lines of indented
  code.
- `npm run check:readme` checks a README line that starts with `***`,
  `---` or `___`, then spaces or tabs, then other text, such as `x`,
  without trying each split of the spaces and tabs between the marks and
  the pattern after them. On macOS arm64, `***`, 100,000 spaces and `x`
  took 3.9 seconds to check, and `---` or `___` with 100,000 tabs 4.4
  seconds; each now takes 0.05 seconds, and 0.07 seconds with 1,000,000.
- The methodology note `scripts/run-benchmark-v2.ts` puts in each results
  file, the `note` field of `benchmark-results-v6.json` and the comment on
  the checks `src/benchmark/hma-pipeline-adapter.ts` leaves out of the
  verdict gave a count of benign registry MCP servers said to declare
  `allowedTools:["*"]`, over 2,900, as a reason to leave `AST-SCOPE-001` out
  of the verdict. `BENCHMARK-RESULTS.md` § 3 withdrew that count on
  2026-08-27: it measured the corpus export script, not the servers. The
  three now give the argument § 3 keeps, that a wildcard grant is a
  least-privilege posture issue however many configs declare it, and the
  note of `benchmark-results-v6.json`, which § 7 names as the verdict
  methodology, says the count is withdrawn. Tests in
  `scripts/doc-facts.test.mjs` check each of the three for the count.
- `npm run check:readme` finds a code span that opens on one line and
  closes on a later line of its paragraph, as CommonMark does, and reads no
  link inside it: a `[` in it opens no link text, and no inline link,
  `href` or reference definition in it is read. It found the code spans of
  each line on that line alone, so with `docs/nowhere.md` absent a README
  paragraph of the two lines `` a `[x `` and `` y` ](docs/nowhere.md) ``
  exited 1 with `link target "docs/nowhere.md" does not exist`, naming the
  second line; it now exits 0. A dated page whose link to the README sits
  inside such a span, as in the two lines `` see `[the `` and
  `` README` ](../README.md) ``, now fails the check that it links to the
  README; it passed. A run of backticks that no run of as many closes in
  its paragraph is still text, and a code span runs on only over the lines
  that go on with its paragraph, as link text that wraps does: after the
  line `` a `x ``, the line `` 2. [y](docs/nowhere.md) z` `` goes on with
  the paragraph, as an ordered list item that starts at 2 does not end
  one, and exited 1 and now exits 0, while the line
  `` > [z](docs/nowhere.md) y` `` starts a block quote, which ends it, and
  still exits 1. A backtick inside an autolink, an HTML tag or a link
  title still opens no code span, so after the line `` a <b title="`"> ``
  the line `` [z](docs/nowhere.md) y` `` exits 1 as before, while after
  the line `` a `[x `` the line `` <b title="`"> ](docs/nowhere.md) ``,
  whose first backtick closes the span, exited 1 and now exits 0.
- `npm run check:readme` does not read an inline link on a line of
  indented code: a line that does not go on with a paragraph and starts 4
  or more columns past where the text of the block quote or list item that
  holds it starts, a tab moving on to the next multiple of 4. With
  `docs/nowhere.md` absent, `Text.`, a blank line and
  `    [x](docs/nowhere.md)`, which commonmark.js 0.31.2 and markdown-it
  14.1.1 render without a link, exited 1 with
  `link target "docs/nowhere.md" does not exist`, and now exits 0, as do
  the same lines with a tab before the link, and `- item`, a blank line
  and 6 or 8 spaces before the link. `Text.` then
  `    [x](docs/nowhere.md)`, a line that goes on with the paragraph, still
  exits 1. An href on a line of indented code is still read, as the check
  does not track HTML blocks, inside which such a line is raw HTML and an
  href on it a link: `<table>`, `  <tr>`, then
  `    <td><a href="docs/nowhere.md">x</a></td>` still exits 1. So are the
  links on indented code right after a line whose text starts with `|`,
  which may be a paragraph rather than a table row: `| a` then
  `    [x](docs/nowhere.md)` still exits 1. On a page whose file name
  carries a date, the link to the README above its first H2 is read from
  the lines as written, as the other links are, not with their code spans
  and `>` markers taken out as for the "as of" note. A link to the README
  there on a line of indented code, or inside a code span of two
  backticks, ``` ``[README](../README.md)`` ```, no longer counts, while
  one between two backticks that a backslash escapes,
  `` \`[README](../README.md)\` ``, now counts.
- `npm run check:readme` reads a line that starts with `|` as a table row
  when the line after it is a delimiter row with as many cells, such as
  `| - |`, or when the line above it is a table row, as GitHub-flavored
  Markdown starts a table only at a header row and a delimiter row. It read
  every such line as a table row; another such line is now paragraph text,
  and link text and code spans wrap past it. With `docs/nowhere.md` absent,
  `see [the` then `|guide| page](docs/nowhere.md)` exited 0 and now exits 1
  with `link target "docs/nowhere.md" does not exist`, while `[a`, `| t |`,
  `| - |`, `b](docs/nowhere.md)`, a table between the two parts, still
  exits 0. After the line `` a `x ``, the line
  `` | [y](docs/nowhere.md) z` `` exited 1 and now exits 0, as the code span
  from the first line holds the link, while with `| - |` as a third line,
  which makes the second a table's header row, it still exits 1. The links
  on indented code right after a table row are still read, as is a line
  indented 4 columns that goes on with such a paragraph line: `| a` then
  `    [x](docs/nowhere.md)` still exits 1. A line that opens a block quote
  or list item and then indented code does not go on with that paragraph,
  and the inline links on it are no longer read: `| a` then
  `>     [x](docs/nowhere.md)`, or `-     [x](docs/nowhere.md)`, exited 1
  and now exits 0.
- `npm run check:readme` reads the lines of a table as table rows whether
  or not they start with `|`: a header row such as `t | u`, a delimiter row
  such as `--- | ---`, `-|-` or `:-: | --:`, and a body row such as `bar`.
  The entry above holds only for rows that start with `|`: after a table
  line that did not, the check read the `|` lines as paragraph text, so
  link text and code spans ran on from one row to the next. A table now
  goes on until a blank line, indented code, another block, or a line that
  leaves the block quotes and list items that hold it or opens another. A
  delimiter row is read in the block quotes and list items of its header
  row, and a line that goes on with a paragraph lazily is not a header
  row. With `docs/nowhere.md` absent, `| t | u |`, `--- | ---`,
  `| [c | d |`, `e](docs/nowhere.md)` exited 1 with
  `link target "docs/nowhere.md" does not exist` and now exits 0, as do
  `t | u`, `|---|---|` and the same two rows, and `| bar | baz |`,
  `| - | - |`, `bar` and the same two rows. `| a | b |`, `--- | ---`,
  `` | `c | d | ``, `` | [e](docs/nowhere.md) | f` | `` exited 0 and now
  exits 1, as do `| a |`, `| - |`, `> | [b |`, `> c](docs/nowhere.md)`,
  where the block quote ends the table, and `| a | b |`, `- | -`,
  `| [c |`, `d](docs/nowhere.md)`, where `- | -` opens a list item and is
  not a delimiter row. markdown-it 14.1.1 and micromark 4.0.3 with
  micromark-extension-gfm-table 2.1.2 render each of these as the check
  now reads it.
- `npm run check:readme` reads a line that goes on with a list item's
  paragraph lazily, without the item's indentation, as the header row of a
  table when the next line is a delimiter row with as many cells in the
  list items that hold the paragraph. The entry above read no such line as
  a header row, so a code span or link text opened in a list item's
  paragraph ran on into the row. With `docs/nowhere.md` absent,
  `` - see `x ``, `` | [y](docs/nowhere.md) | z` | ``, `  |---|---|` exited
  0 and now exits 1 with `link target "docs/nowhere.md" does not exist`, as
  do the same lines with `1. see` and `   |---|---|`, with the delimiter
  row indented 3 or 4 columns, in a list item inside `> `, in a list item
  of another, with a body row after `| --- | --- |`, and with
  `` [y](docs/nowhere.md) | z` `` over `  ---|---`, a header row that does
  not start with `|`. `- see [the`, `| docs](docs/nowhere.md) | z |`,
  `  |---|---|` exited 1 and now exits 0. A delimiter row that leaves the
  list item, `|---|---|` after the first two lines, or holds fewer cells,
  `  |---|`, starts no table, and the code span runs on. markdown-it 14.1.0
  and micromark 4.0.2 with micromark-extension-gfm-table 2.1.1 render a
  link to `docs/nowhere.md` in each of these lines that exit 1 and in none
  that exit 0. A line that goes on with a paragraph lazily without a block
  quote marker of the line above is still paragraph text, as markdown-it
  14.1.0 reads it: `` > see `x ``, `` | [y](docs/nowhere.md) | z` | ``,
  `> |---|---|` still exits 0, as the code span holds the link; micromark
  4.0.2 renders a table inside the block quote there, with the link.
- `npm run check:readme` reads a fence inside a block quote as the start of
  a fenced code block, which ends the paragraph above it, and reads no link
  in that block. It read a line such as `` > ``` `` as paragraph text, so a
  code span could run on into the block and past it. With
  `docs/nowhere.md` absent, the lines `` > a `x [y](docs/nowhere.md) ``,
  `` > ``` ``, `` > z` `` and `` > ``` `` exited 0, and now exit 1 with
  `link target "docs/nowhere.md" does not exist`, naming the first line, as
  they did before the check found code spans that run on to a later line
  of their paragraph. So do the same lines with `~~~` for each fence; the
  first line followed by `` > ``` ``, `> z`, `` > ``` `` and `` > w` ``;
  and `` > - a `x [y](docs/nowhere.md) `` followed by the other three lines
  indented for that list item. The block runs from its opening fence to a
  fence of as many or more of the same character with only spaces or tabs
  after it, or to the end of the block quote or list item that holds it,
  and no line of it, the opening fence included, has a link the check
  reads: `> ~~~`, `> [y](docs/nowhere.md)` and `> ~~~` exited 1 and now
  exit 0, as do `` > ``` `` and `> [y](docs/nowhere.md)` with no fence to
  close the block. A dated page whose link to the README sits inside such
  a block now fails the check that it links to the README; it passed. One
  whose link sits on the quoted line before such a block, after a backtick
  that only a backtick inside the block would close, now passes it.
- `npm run check:readme` reads no "as of" note for a dated page inside a
  fenced code block in a block quote, as it reads no link there. It left
  out the lines of a fenced code block only where the fence starts a line,
  so a note that sat only in such a block passed the check. With a README
  that links `docs/AUDIT-2026-06-03.md`, and the lines `` > ``` ``,
  `> As of 2026-06-03.`, `` > ``` `` and
  `> See the [README](../README.md) for the current figures.` above that
  page's first H2, the check exited 0, and now exits 1 with
  `is a dated page, so above its first H2 it must say "as of 2026-06-03"`.
  So do the same lines with `~~~text` and `~~~` for the fences; the note in
  the info string of the opening fence, `` > ```As of 2026-06-03. ``; the
  note with no fence to close the block and the link after a blank line,
  which ends the block quote; the note after a shorter fence inside a
  block that `` > ```` `` opens; the note in such a block in a nested block
  quote or in a list item of a block quote; and the note in such a block
  below the link to the README. A note after the block, on a quoted line or
  after the end of the block quote, passes, as it did.
- `npm run check:readme` reads a fence where the text of a list item starts,
  on the line that opens the item, as the start of a fenced code block. It
  read a line such as `` - ``` `` or `1. ~~~` as paragraph text, and the
  fence that closed the block, which starts its line, as the start of
  another block that ran on to the next such fence. With `docs/nowhere.md`
  absent, `` - ``` ``, `  [y](docs/nowhere.md)` and `` ``` `` indented for
  the item exited 1 with `link target "docs/nowhere.md" does not exist`,
  and now exit 0. `` - ``` ``, `  a` and `` ``` `` indented for the item,
  then a blank line and `[y](docs/nowhere.md)`, exited 0, as the last line
  was read as code, and now exit 1 naming that line; a heading after such
  a block now holds the anchor that a link names. The block runs to a
  fence of the same character, at least as long, with only spaces or tabs
  after it, or to the first line that does not go on with the list items
  that hold it. An item that does not end the paragraph above it, such as
  `` 2. ``` `` right after a paragraph line, opens no block. The other
  checks read the block as fenced code too: `` 1. ```bash `` and
  `   npm test` in the Quick Start are now its first command, a comment on
  an `opena2a benchmark` line in such a block is now checked, and a dated
  page's "as of" note or link to the README inside such a block no longer
  counts, while one after it now does.
- `npm run check:readme` reads no "as of" note for a dated page inside an
  indented code block, as it reads no inline link there. With a README that
  links `docs/AUDIT-2026-06-03.md`, and the lines `    As of 2026-06-03.`,
  a blank line and `See the [README](../README.md) for the current figures.`
  after that page's H1 and a blank line, the check exited 0, and now exits 1
  with `is a dated page, so above its first H2 it must say "as of
  2026-06-03"`. So does the note 4 spaces past a block quote's `> `, after a
  tab, or 4 spaces past where a list item's text starts. A note on an
  indented line that goes on with a paragraph passes, as it did, and so
  does a note indented 4 spaces on the line after `<div>` or `<details>`:
  that line goes on with the HTML block the tag opens, so its text is raw
  HTML, not code. After the blank line that ends such a block, the note is
  code and fails the check.
- `npm run check:readme` reads no markdown link on a line of an HTML block,
  such as one that `<div>` opens, the `<div>` line included, as the text
  there is raw HTML, which renders the link as literal text. It read such a
  link as a link. With a README that links `docs/AUDIT-2026-06-03.md`, and
  the lines `<div>`, `As of 2026-06-03. See the [README](../README.md) for
  the current figures.` and `</div>` after that page's H1 and a blank line,
  the check exited 0, and now exits 1 with `is a dated page, so above its
  first H2 it must link to the README for the current figures`. So does
  the link in a table row or a definition on such a line, and on such lines
  in a block quote. An `<a href="../README.md">` on that line still
  passes, and the markdown link on a line after the blank line that ends
  the block passes too. A markdown link to a missing page on such a line
  in the README exited 1 with `does not exist` and now exits 0; an href to
  that page there still exits 1. Link text that opens on a line of an HTML
  block holds no link after the block either: with `[README` on a line of
  a comment and `](../README.md)` on the line after its `-->`, the check
  exited 0, and now exits 1 with `it must link to the README for the
  current figures`, while a note and a link to the README on the line
  right after `-->` pass as they did.
- `npm run check:readme` reads an `href` between backticks on a line of an
  HTML block as a link. The line is raw HTML, in which a backtick is text:
  markdown-it 14.1.1 and micromark 4.0.2 pass the `<a>` tag there through
  with the backticks around it. The check read the hrefs on such a line
  with its code spans removed, so it did not resolve one there. With the
  lines `<div>`, `` See `<a href="nope.md">the page</a>`. `` and `</div>`
  in the README, the check exited 0, and now exits 1 with
  `link target "nope.md" does not exist`. So do that line indented 4
  spaces, the same text as the cell of a table row over `| --- |`, the
  three lines in a block quote, and `` See `the `` and
  `` <a href="nope.md">page</a>`. `` as two lines of the block, naming the
  second. So does that line inside a comment, where the check already read
  an href without backticks. In a paragraph, also one after the blank line
  that ends such a block, the backticks still make a code span, which both
  renderers show as code, and the check still exits 0. A dated page's link
  to the README is read the same way: with `<div>`, `` As of 2026-06-03.
  See the `<a href="../README.md">README</a>` for the current figures. ``
  and `</div>` after the H1 of `docs/AUDIT-2026-06-03.md`, which the README
  links, and a blank line, the check exited 1 with `it must link to the
  README for the current figures`, and now exits 0.
- `npm run check:readme` opens a fenced code block on a line whose first
  characters other than white space are 3 or more backticks or tildes only
  when they start at most 3 columns past where the text of the list items
  that hold the line starts. It opened one however far in they started, so
  it read no link on the lines after such a line, up to the next one of the
  same character. A line further in goes on with the paragraph above it, as
  indented code cannot interrupt a paragraph, or is indented code. With
  `docs/nowhere.md` absent, the lines `a`, 4 spaces and `` ``` ``, and 4
  spaces and `[y](docs/nowhere.md)` exited 0, and now exit 1 with
  `link target "docs/nowhere.md" does not exist`, naming the third line.
  After a blank line in place of `a`, the other two lines are indented code
  and still exit 0. A heading after such a line is read: a link to it from
  above that line exited 1 with `has no matching heading`, and now passes.
  The other checks read the same blocks: a dated page's "as of" note or
  link to the README after such a line now counts, a comment on an
  `opena2a benchmark` line after it is no longer read as one in a code
  block, and it no longer opens the code block that holds the first command.
- `npm run check:readme` reads the cells of a table row one at a time, as
  markdown-it 14.1.0 and 14.1.1 and micromark 4.0.2 with
  micromark-extension-gfm-table 2.1.1 read them: link text and code spans
  do not run on from one cell to the next, a row holds no definition, and
  the cells of a row past the number of cells of the header row, which
  neither renderer shows, are not read. With `docs/nowhere.md` absent,
  `| a |`, `| - |`, `[x]: docs/nowhere.md` exited 1 with
  `link target "docs/nowhere.md" does not exist` and now exits 0, as do
  `| a |`, `| - |`, `| b | [c](docs/nowhere.md) |`. An inline link on a
  line of indented code after a table row is not read, as on indented code
  anywhere else: `| a |`, `| - |`, `    [x](docs/nowhere.md)` exited 1 and
  now exits 0, and the entry above that says the links on indented code
  right after a table row are still read no longer holds. A line that
  holds no `|` is a table's header row when the delimiter row holds a `|`
  or a `:`, as micromark reads it (markdown-it starts no table there),
  unless the line follows a table row or goes on with a paragraph lazily:
  `[a`, `|:-`, `| e](docs/nowhere.md) |`, `---`, which neither renderer
  renders with a link, exited 1 and now exits 0. A line that goes on with
  a list item's paragraph lazily over a delimiter row in the item that is
  4 or more columns past the block quotes and list items the line goes on
  with starts a paragraph there, as markdown-it reads it: `- see`,
  `` x | `y ``, `    |---|---|` and two lines indented 2 columns,
  `` z` | [m](docs/nowhere.md) | `` and `` | `c | d | ``, exited 0 and now
  exit 1, as both renderers render that link.
- `npm run check:readme` reads a dated page's "as of" note and link to the
  README with the list items and fenced code blocks that check 4 reads. It
  read the page a second time with each line of a fenced code block as a
  blank line, so the list items that a line such as `` 10. - ```bash ``
  opens were lost, and the line after the block was read as indented code.
  With `` 10. - ```bash ``, `      npm i` and
  `    See the [README](../README.md) for the current figures.` after
  `As of 2026-06-03.` above the page's first H2, the check exited 1 with
  `it must link to the README for the current figures`, and now exits 0. So
  do `` 10. ```bash ``, `    npm test`, `` ``` `` indented for the item and
  the same link line; and `- a`, `` ``` ``, `x`, `` ``` ``, `  b`,
  `` 2. ``` `` and the link indented 3 columns, where `` 2. ``` `` cannot
  interrupt the paragraph above and opens no block. With the note on the
  link's line instead, `As of 2026-06-03; see the [README](../README.md).`,
  the first and last of these exited 1 and now exit 0.
- `npm run check:readme` reads no link on the line of a fence. Outside a
  block quote, it read the links on the line of the fence that opens a
  fenced code block, which holds the block's info string, and on a line of
  `` ``` `` or `~~~` with text after its run that it reads as the fence
  that ends the block, which CommonMark reads as a line of code. With
  `` ```bash [x](docs/nowhere.md) ``, `npm i` and `` ``` `` in a README,
  and no `docs/nowhere.md`, the check exited 1 with
  `link target "docs/nowhere.md" does not exist`, and now exits 0, as it
  does with `` ``` ``, `npm i` and `` ``` [x](docs/nowhere.md) ``. A dated
  page whose link to the README sat on such a line, as in
  `` ```text [README](../README.md) `` below `As of 2026-06-03.`, passed
  check 9, and now fails it with
  `it must link to the README for the current figures`.
- `npm run check:readme` reads a dated page's "as of" note without the code
  spans that run on from one line of its paragraph to a later one, as
  check 4 reads the page's links. It took out the code spans of each line
  on its own, so a note inside a span that a backtick on an earlier line
  opens counted. With `` a ` ``, `As of 2026-06-03.`, `` d` ``, a blank
  line and `See the [README](../README.md) for the current figures.` after
  the H1 of `docs/AUDIT-2026-06-03.md`, which the README links, and a
  blank line, the check exited 0, and now exits 1 with
  `it must say "as of 2026-06-03"`. So do `` a `As of `` and
  `` 2026-06-03.` d `` on two lines, and the three lines in a block quote
  or in a list item whose paragraph goes on lazily. Inside a line, a
  backtick after a backslash is now text, and a span that a run of two
  backticks opens now ends at the next run of two, as check 4 reads them:
  with `` \`As of 2026-06-03.\` `` before that link, on its line, the
  check exited 1 and now exits 0, and with ``` `` As of 2026-06-03 ` `` ```
  there instead, it exited 0 and now exits 1.
- `npm run check:readme` ends a fenced code block whose fence starts a later
  line of a list item at the first line that does not go on with the list
  items that hold it, as a fenced code block takes no line lazily. It ran
  the block on to the next line that starts with 3 or more of the same
  character, however far in, past the end of the list item. With
  `docs/nowhere.md` absent, `- a`, a blank line, `` ``` `` and `x` indented
  for the item, a blank line and `[y](docs/nowhere.md)` exited 0, and now
  exit 1 with `link target "docs/nowhere.md" does not exist`, naming the
  last line. So do these lines with `~~~` in place of `` ``` `` and without
  the second blank line, and with `1. a` and the item's lines indented 3
  columns; so does `[y](docs/nowhere.md)` after the block in a list item of
  its own, or indented for the outer item of two when the block is in the
  inner one. A line of `` ``` `` that is not indented for the item now opens
  another block rather than closing this one. The other checks read the
  same blocks: a heading after the item now holds the anchor that a link
  names, a line after the item is no longer a command in the item's shell
  block, a comment on an `opena2a benchmark` line there is no longer read
  as one in a code block, and a dated page's "as of" note and link to the
  README there now count.
- `npm run check:readme` opens no fenced code block on a line of an HTML
  block. A line of 3 or more backticks or tildes there, also after a block
  quote's `>` or a list marker, opened one, and no "as of" note or link was
  read up to the fence that closed it, while CommonMark reads each line of
  the block as raw HTML: up to a blank line after a block tag such as
  `<div>`, and up to the line that holds the block's end after `<pre>`, a
  comment and the other kinds the check follows. With a README that links
  `docs/AUDIT-2026-06-03.md`, and the lines `<div>`, `` ``` ``,
  `    As of 2026-06-03.`, `` ``` ``, `</div>`, a blank line and
  `See the [README](../README.md) for the current figures.` after that
  page's H1 and a blank line, the check exited 1 with `is a dated page, so
  above its first H2 it must say "as of 2026-06-03"`, and now exits 0. So
  does the note between two `~~~` lines in `<details>`, between two
  `` ``` `` lines after `<pre>` and a blank line, after the `-->` that
  ends a comment with a `` ``` `` line in it, in a `<div>` in a block
  quote with `` > ``` `` lines, and after `` - ``` `` in a `<div>`. A
  fence after the blank line that ends a `<div>` block, on a line without
  the `>` of a block quote that holds one, or after a comment that ends on
  its first line still opens a code block, and the note in it still fails
  the check. The other checks read these lines the
  same way: `<div>`, `` ```bash ``, `npm test`, `` ``` `` and `</div>` as
  the Quick Start's only command exited 0 and now exit 1 with `no shell
  code block with a command starts before line 30`; a comment on an
  `opena2a benchmark` line there is no longer checked; and an `href` or an
  inline link to `docs/nowhere.md` between two such lines exited 0 and now
  exits 1 with `link target "docs/nowhere.md" does not exist`, as on the
  other lines of an HTML block.
- `npm run check:readme` opens no fenced code block at a line whose run of
  backticks a backtick follows on the line, as CommonMark allows no
  backtick in the info string of a backtick fence. It opened one there, so
  it read no link on that line or on the lines after it, up to the next
  line that starts with 3 or more backticks, however far in, or to the end
  of the page. With `docs/nowhere.md` absent,
  `` ```x`y [x](docs/nowhere.md) `` exited 0, and now exits 1 with
  `link target "docs/nowhere.md" does not exist`, naming that line, as
  markdown-it 14.1.1 and micromark 4.0.2 render it as a paragraph with the
  link. So do `` ``` `y` `` and `[x](docs/nowhere.md)` on the line after
  it, naming the second line. Inside a block of backticks, such a line is
  code and no longer ends the block: with `` ``` ``, `` ```x`y ``,
  `[x](docs/nowhere.md)`, `` ``` `` and `[y](docs/nowhere.md)`, the check
  named the third line and now names the fifth, as both renderers show the
  third as code and the link on the fifth. A heading after such a line is
  read: a link to it from above that line exited 1 with
  `has no matching heading`, and now passes.
- `npm run check:readme` ends a fenced code block whose fence starts its
  line only at a run of the same character at least as long as the one
  that opened it, with only spaces and tabs after the run. It ended the
  block at the next line that starts with 3 or more of the same character,
  whatever followed them. With `docs/nowhere.md` absent, a block of
  `` ``` ``, `npm i`, `` ``` x ``, `[y](docs/nowhere.md)` and `` ``` ``
  exited 1 with `link target "docs/nowhere.md" does not exist`, and now
  exits 0, as the link is code. So do a block of ``` ```` ``` that holds
  `` ``` ``, the link and `` ``` ``, and a block of `~~~~` that holds `~~~`
  and the link.
- `npm run check:readme` ends a fenced code block whose fence starts its
  line only at a closing fence that starts at most 3 columns past where
  the text of the list items that hold the block starts, as CommonMark
  allows. It ended the block at such a fence however far in it started.
  With `docs/nowhere.md` absent, a block of `` ``` ``, `a`, 4 spaces and
  `` ``` ``, `[y](docs/nowhere.md)` and `` ``` `` exited 1 with
  `link target "docs/nowhere.md" does not exist`, and now exits 0, as
  markdown-it 14.1.0 and micromark 4.0.2 render the third and fourth lines
  as code. So do these lines after `- x` and a blank line, each indented 2
  spaces for the item and the third 4 more, and a block of `~~~` whose
  third line is a tab and `~~~`.
- `npm run check:readme` opens no list item or block quote at a list
  marker or `>` on a line of an HTML block after its first, as CommonMark
  reads the whole line as raw HTML. It opened one there, so the line after
  the blank line that ends a block that `<div>` opens was read in that
  list item, and as text when it was indented 4 spaces, where CommonMark
  reads indented code. With a README that links
  `docs/AUDIT-2026-06-03.md`, and the lines `<div>`, `- x`, a blank line,
  `    As of 2026-06-03.`, a blank line and
  `See the [README](../README.md) for the current figures.` after that
  page's H1 and a blank line, the check exited 0, and now exits 1 with
  `is a dated page, so above its first H2 it must say "as of
  2026-06-03"`, as markdown-it 14.1.0 and micromark 4.0.2 render the note
  as code. So do these lines with `` - ``` `` or `1. x` in place of `- x`,
  in a block quote, and in a list item that holds the `<div>` block with
  the note indented 6 spaces. The note still passes when it starts less
  than 4 columns past where the text of the block quotes and list items
  that hold the block starts, and inside a block that `<pre>` opens, up to
  `</pre>`. Links are read the same way: with `docs/nowhere.md` absent,
  `<div>`, `- x`, a blank line and `    [y](docs/nowhere.md)` exited 1 with
  `link target "docs/nowhere.md" does not exist`, and now exit 0.
- `npm run check:readme` reads no heading on a line of an HTML block, as
  CommonMark reads the line as raw HTML. It read a line there that starts
  with 1 to 6 `#` and a space as a heading, so a link to its anchor
  passed. With `[s](#setup)`, a blank line, `<div>`, `## Setup` and
  `</div>` after the layout lines of a README, the check exited 0, and now
  exits 1 with `anchor "#setup" has no matching heading in README.md`, as
  markdown-it 14.1.0 and micromark 4.0.2 render `## Setup` as text in the
  `<div>`. So do these lines with `` ``` `` after `<div>`, with
  `<details>` and `</details>` in place of the tags, and with `<!--` and
  `-->`, and so does a link to `docs/guide.md#setup` when that page holds
  such lines. Such a line no longer takes a numbered anchor either: with
  `## Setup` above the `<div>`, a link to `#setup-1` exited 0, and now
  exits 1. A heading after the blank line that ends a `<div>` block, or
  after a comment that ends on its first line, still holds its anchor.
- `npm run check:readme` reads no "as of" note for a dated page inside an
  HTML comment, processing instruction, declaration or CDATA section, or
  inside `<script>` or `<style>`, in an HTML block, also where one of these
  sits in a block that `<div>` or `<details>` opens. With a README that
  links `docs/AUDIT-2026-06-03.md`, and the lines
  `<!-- As of 2026-06-03. -->`, a blank line and
  `See the [README](../README.md) for the current figures.` after that
  page's H1 and a blank line, the check exited 0, and now exits 1 with
  `is a dated page, so above its first H2 it must say "as of 2026-06-03"`.
  So do the lines `<style>`, `As of 2026-06-03.` and `</style>` in place of
  the comment, and a comment that runs over lines with the note indented 4
  spaces inside it, or with the note between two `` ``` `` lines, which
  open no code block in a comment. Text after the end of one of these is
  read, also the rest of the line that holds the end:
  `<!-- draft --> As of 2026-06-03.` passes, as it did, and so does the
  note in a block that `<pre>` or `<textarea>` opens. The entry below
  covers a comment in a paragraph or a table cell. The text of an
  HTML block is passed on as written, so a backtick there keeps no comment
  from opening: `<div>`, `` `<!--` As of 2026-06-03. `` and `</div>`
  passed and now fail, while the code spans of the block's lines still
  hold no note, as on other lines. The words on either side of a comment
  in an HTML block are read together: `<div>As of <!--` and
  `--> 2026-06-03.</div>` on two lines failed and now pass.
- `npm run check:readme` reads no "as of" note for a dated page inside an
  HTML comment, processing instruction, declaration or CDATA section in a
  paragraph, a heading or a table cell, also where one runs on to a later
  line of its paragraph. With a README that links
  `docs/AUDIT-2026-06-03.md`, and the lines
  `Hello <!-- As of 2026-06-03. --> world.`, a blank line and
  `See the [README](../README.md) for the current figures.` after that
  page's H1 and a blank line, the check exited 0, and now exits 1 with
  `is a dated page, so above its first H2 it must say "as of 2026-06-03"`.
  So do the lines `| <!-- As of 2026-06-03. --> | x |` and `| - | - |` in
  place of the paragraph, and `Hello <!-- As of` and
  `2026-06-03. --> world.` on two lines, also in a block quote or a list
  item. Text after the end of one of these is read, also on the line that
  holds the end, and the words on either side of one are read together,
  as in an HTML block: `As of <!--` and `--> 2026-06-03.` on two lines
  failed and now pass. A `<!--` that no `-->` follows in its paragraph is
  text, as is one that the `|` between two cells of a table row parts
  from its `-->`. Whichever of a code span and raw HTML starts first holds
  the other, as CommonMark reads them: a note after a comment that holds a
  backtick, or after a tag whose attribute value holds one, and before a
  backtick later on the line, failed and now passes, as that first
  backtick opens no code span. The code spans of a table row are read in
  each cell, so a note in a cell between a cell that holds a backtick and
  a later one that holds another failed and now passes.
- `npm run check:readme` takes no `##` line of an HTML block as the first
  H2 of the README or of a dated page, as CommonMark reads the line as raw
  HTML. The README's first H2 must be the Quick Start, and a dated page's
  "as of" note and link to the README must sit above its first H2; each
  was the first line outside a fenced code block that starts with `##` and
  white space, a line of an HTML block included. With a README that links
  `docs/AUDIT-2026-06-03.md`, and the lines `<div>`, `## Counts`, `</div>`,
  a blank line, `As of 2026-06-03. See the [README](../README.md).`, a
  blank line, `## Real`, a blank line and `| npm test total | 245 |` after
  that page's H1 and a blank line, the check exited 1 with `is a dated
  page, so above its first H2 it must say "as of 2026-06-03" and link to
  the README for the current figures`, and now exits 0. It also exits 0
  with `<details>` and `</details>` in place of the tags, with a line of
  `` ``` `` after `<div>`, with `<!--` and `-->` in place of the tags, and
  with `<pre>` and `</pre>` in place of them and a blank line and
  `## More` before `</pre>`. On that page, `## Counts` after `<div>`,
  `</div>` and a blank line, after `<!-- x -->`, or after `> <div>`, on a
  line without the `>`, is the first H2, and the page fails, as the note
  is below it. A README with `# Title`, a blank line, `<div>`,
  `## Quick Start`, `</div>`, a blank line and a shell code block passed,
  with `Quick Start at line 4`, and now exits 1 with `README has no H2
  heading`; with a blank line and `## Install` after its `</div>`, it exits
  1 with `first H2 is "Install" at line 7`. With `<!--`, `## Install`,
  `-->` and `## Quick Start` in place of its `<div>`, `## Quick Start` and
  `</div>`, it passes, and so it does with `<div>`, `## Install`, `</div>`,
  a blank line and `## Quick Start` there.
- `npm run check:readme` reads a dated page's "as of" note inside a
  `<textarea>` in an HTML block, also where the note sits in an HTML
  comment, processing instruction or `<style>` there. The text of a
  `<textarea>` is escapable raw text, which runs to `</textarea>` and in
  which a `<!--` starts no comment, while the check hid such a comment as
  it hides one outside a `<textarea>`. With a README that links
  `docs/AUDIT-2026-06-03.md`, and the lines `<textarea>`,
  `<!-- As of 2026-06-03. -->`, `</textarea>`, a blank line and
  `See the [README](../README.md) for the current figures.` after that
  page's H1 and a blank line, the check exited 1 with `is a dated page, so
  above its first H2 it must say "as of 2026-06-03"`, and now exits 0. So
  does `<textarea><!-- As of 2026-06-03. --></textarea>` on one line, and so
  do the three lines in a `<div>`, in a block quote and in a list item. A
  comment inside a `<textarea>` is text between the words on either side
  of it: `<textarea>As of <!-- x --> 2026-06-03.</textarea>` passed and now
  fails. A comment after `</textarea>` still hides the note.
- `npm run check:readme` finds the H2 that ends the "What Gets Tested"
  section, and the one that ends the README's "MITRE ATLAS Coverage"
  section, as it finds the README's first H2, so that a `##` line of a
  fenced code block or of an HTML block ends neither, as CommonMark reads
  the line as code or raw HTML. The check compares the table of the first,
  on the README or a page that took its text, with the suite, and reads
  the tables of the second and the pages it links to for skipped tests.
  The first ended at any line that starts with `##` and white space, and
  the second at such a line outside a fenced code block. With a blank
  line, `<div>`, `## Note` and `</div>` right after `## What Gets Tested`
  in `docs/test-catalog.md`, `node scripts/check-readme.mjs` exited 1
  with `the "What Gets Tested" table was not found`, and now exits 0;
  with `` ```bash ``, `## Note` and `` ``` `` in place of the last three
  of those lines, it also exited 1 and now exits 0. With a blank line,
  `<div>`, `## Note` and `</div>` right after `## MITRE ATLAS Coverage`
  in the README, and `E2E-003` in place of `E2E-003 (skipped)` in
  `docs/mitre-atlas-mapping.md`, which that section links to below them,
  the check exited 0, and now exits 1 with `E2E-003 is listed as MITRE
  ATLAS coverage, but every test in
  src/e2e/E2E-003.live-network-detection.test.ts is skipped`.
- `npm run check:readme` reads a dated page's "as of" note between
  backticks on a line of an HTML block. The line is raw HTML, in which a
  backtick is text: markdown-it 14.1.1 and micromark 4.0.2 pass it through
  with the backticks around the note. The check read the note there on the
  part of the line outside its code spans, while it read the hrefs on that
  line whole. With a README that links `docs/AUDIT-2026-06-03.md`, and the lines
  `<div>`, `` `As of 2026-06-03.` See the <a href="../README.md">README</a>
  for the current figures. `` and `</div>` after that page's H1 and a blank
  line, the check exited 1 with `is a dated page, so above its first H2 it
  must say "as of 2026-06-03"`, and now exits 0. So do `` a ` ``,
  `As of 2026-06-03.` and `` d` `` as three lines of a `<div>` block, also
  in a block quote, ``` `` As of 2026-06-03 ` `` ``` there, and
  `` `As of 2026-06-03.` `` on such a line indented 4 spaces, in a table
  row, on the `<div>` line itself, in a block that `<details>` or `<pre>`
  opens, in a `<div>` in a list item, and after the `-->` that ends a
  comment, on its line. A `<!--` between backticks there still starts a
  comment that hides the note after it, and in a paragraph, also one after
  the blank line that ends such a block, the backticks still make a code
  span, which both renderers show as code, and the note there still fails
  the check. The entry above that says the code spans of the block's lines
  still hold no note no longer holds.
- `npm run check:readme` reads a dated page's "as of" note as a browser
  shows it in four more places. With a README that links
  `docs/AUDIT-2026-06-03.md`, and these lines after that page's H1 and a
  blank line, then a blank line and
  `See the [README](../README.md) for the current figures.`:
  `Hello <textarea><!-- As of 2026-06-03. --></textarea> world.` exited 1
  with `is a dated page, so above its first H2 it must say "as of
  2026-06-03"`, and now exits 0, as the text of a `<textarea>` in a
  paragraph, a heading or a table cell is escapable raw text, in which a
  `<!--` starts no comment; so does
  `<textarea/><!-- As of 2026-06-03. --></textarea>`, which a browser reads
  as a start tag. The lines `<div title="<textarea>">`,
  `<!-- As of 2026-06-03. -->` and `</div>` exited 0 and now exit 1: a
  `<textarea>` or `<!--` inside the quoted value of an attribute on a line
  of an HTML block starts nothing, so `<div title="<!--">`,
  `As of 2026-06-03.` and `</div>` exited 1 and now exit 0. The lines
  `<div>`, `<textarea>`, `x`, `</textarea >`, `<!-- As of 2026-06-03. -->`
  and `</div>` exited 0 and now exit 1, as `</textarea >` ends the
  `<textarea>`. The lines `> > Hello <!NOTE x` and
  `>   > As of 2026-06-03. y> world.` exited 0 and now exit 1: the second
  `>` of `>   >` is a block quote marker, which ends no declaration.
- `npm run check:readme` skips the lines that it tags as lines of a
  fenced code block or of an HTML block when it reads the rows of the
  "What Gets Tested" table, as CommonMark reads such a line as code or raw
  HTML, not as a row. It read such a line that starts with `|` as a row,
  so one above the table was read as the table's header row, and the
  header row below it as a row with no test count. With a blank line,
  `` ```text ``, `| Fake row | 99 |` and `` ``` `` right after
  `## What Gets Tested` in `docs/test-catalog.md`,
  `node scripts/check-readme.mjs` exited 1 with `docs/test-catalog.md
  line 20: the "Category" row has no test count`, and now exits 0; with
  `<div>`, `| Fake row | 99 |` and `</div>` in place of the last three of
  those lines, it also exited 1 and now exits 0.
  `scripts/check-readme.test.mjs` also puts `~~~` fences, or `<!--` and
  `-->`, around the line, and puts each of the four blocks, after a blank
  line, below the table's last row, where the line was read as a row
  whose Source names no directory; on the README and on a page that took
  its text, each of those inputs exited 1 and now exits 0.
- `npm run check:readme` ends a `<textarea>` in a paragraph, a heading or a
  table cell at a `</textarea>` end tag inside a comment, processing
  instruction, CDATA section or declaration, or inside the quoted value of
  an attribute of a tag. A renderer passes that raw HTML on as written,
  and a browser ends the text of a `<textarea>`, escapable raw text, at the
  first `</textarea>` in it; the check kept that raw HTML whole as the
  element's text. With a README that links `docs/AUDIT-2026-06-03.md`, and
  the line `Hello <textarea><!-- </textarea><!-- As of 2026-06-03. -->
  --></textarea> world.` after that page's H1 and a blank line, then a
  blank line and `See the [README](../README.md) for the current figures.`,
  the check exited 0, and now exits 1 with `is a dated page, so above its
  first H2 it must say "as of 2026-06-03"`, as it did with that line in a
  `<div>` block: the second `<!--` starts a comment that hides the note.
  It also exited 0 and now exits 1 with `</textarea >` in place of the
  first `</textarea>`, with the line in a block quote or as an H3, with its
  `<textarea>` element in a table cell, and with each of these lines in
  its place:
  `Hello <textarea><?x </textarea><!-- As of 2026-06-03. --> ?></textarea>
  world.`, the same line with `<![CDATA[` and `]]>` in place of `<?x` and
  `?>`, `Hello <textarea><!X </textarea><!-- As of 2026-06-03.
  --></textarea> world.` and `Hello <textarea><b title="</textarea><!-- As
  of 2026-06-03. -->"></textarea> world.` What follows the end tag, up to
  the end of that raw HTML, is read as a line of an HTML block is read:
  text there is shown, so
  `Hello <textarea><!-- </textarea> As of 2026-06-03. --> world.` exits 0,
  as it did, and a `<script>` or `<!--` there that it does not end hides
  the rest of the line, so
  `Hello <textarea><!-- </textarea><script> --> As of 2026-06-03. world.`
  exited 0 and now exits 1.
- `npm run check:readme` finds the hrefs on a line of an HTML block or of
  indented code without reading the rest of the line again from each `<`
  and letter. On macOS arm64, with a README that links
  `docs/AUDIT-2026-06-03.md`, and that page holding `As of 2026-06-03.`, a
  blank line, `<div>`, a line of `<a` repeated 50,000 times, `</div>`, a
  blank line and `See the [README](../README.md) for the current figures.`
  above its first H2, `node scripts/check-readme.mjs --no-counts README.md`
  took 17.9 seconds; with `<a b="` or `<textarea ` repeated 50,000 times
  on that line instead it took 62.5 and 82.3 seconds. Each now takes 0.08
  to 0.12 seconds, and 0.16 to 0.34 seconds with the line ten times as
  long, over four runs of each.
- `npm run check:readme` starts the "What Gets Tested" section only at a
  `## What Gets Tested` line that is an H2 as the check reads the H2 that
  ends the section: a line of a fenced code block or of an HTML block is
  none, as CommonMark reads such a line as code or raw HTML, not as a
  heading. It skipped such a line of a fenced code block, but not of an
  HTML block. With `<!--`, `## What Gets Tested`, a blank line, a header
  row, a delimiter row, a row that states 99 tests, `-->` and a blank line
  right before `## What Gets Tested` in `docs/test-catalog.md`,
  `node scripts/check-readme.mjs` exited 1 with `the "What Gets Tested"
  table was not found`, as the section started at the commented-out line
  and ended at the real heading, so the page's table was not checked. It
  now exits 0, and with a wrong count in the page's table it exits 1 with
  that row's line. `scripts/check-readme.test.mjs` also puts that
  `## What Gets Tested` line and a table in a block that `<div>` opens,
  which exited 1 the same way, and in a fenced code block, which the check
  already skipped, on the README and on a page that took its text.
- `npm run check:readme` reads no part of a tag as the text of a dated page,
  on a line of an HTML block or, where the tag ends on its line, in a
  paragraph, a heading or a table cell: a browser shows no tag, nor the
  quoted value of an attribute such as `title`, also one that runs on to a
  later line of an HTML block. With a README that links
  `docs/AUDIT-2026-06-03.md`, and these lines after that page's H1 and a
  blank line, then a blank line and
  `See the [README](../README.md) for the current figures.`:
  `<div title="As of 2026-06-03.">x</div>` exited 0 and now exits 1 with
  `is a dated page, so above its first H2 it must say "as of 2026-06-03"`,
  as does `Hello <span title="As of 2026-06-03.">x</span> world.`, and so
  do the three lines `<div title="`, `As of 2026-06-03.` and `">x</div>`.
  `<div title="x">As of 2026-06-03.</div>` still exits 0. In a paragraph a
  tag that runs on to a later line is read as text, as before, so the two
  lines `Hello <span` and `title="As of 2026-06-03.">x</span> world.` still
  exit 0. The words on either side of an inline tag, such as `<span>`, join
  with no space, as a browser shows them, so
  `<div>As<span class="x"> of 2026-06-03.</span></div>` exited 1 and now
  exits 0, as does `Hello A<span class="x">s of 2026-06-03.</span> world.`.
  A `<br>` and a start tag or an end tag of a block, a list item or a table
  cell, such as `<p>`, `<div>`, `<li>` or `<td>`, part the words on either
  side, as a browser shows them on lines or in cells of their own, so
  `Report<br>As of 2026-06-03.` and `<p>Report</p><p>As of 2026-06-03.</p>`
  still exit 0. Inside a `<textarea>` a tag is text, so
  `<textarea>As <b>of</b> 2026-06-03.</textarea>` still exits 1. A
  `</textarea>` inside a comment ends the `<textarea>`, and a quoted value
  that a tag after it opens there runs on past the comment, so
  `Hello <textarea><!-- </textarea><b title="x --> As of 2026-06-03." y>
  world.` exited 0 and now exits 1, while
  `Hello <textarea><!-- </textarea><b title="x"> As of 2026-06-03. -->
  world.`, where the value ends in the comment, still exits 0. An end tag
  with an attribute, such as `</textarea title="x">`, ends a `<textarea>`,
  as in a browser, on a line of an HTML block and inside raw HTML in a
  paragraph, such as a comment, and no part of it is read either, so the
  three lines `<div>`, `<textarea>x</textarea title="As of 2026-06-03.">`
  and `</div>` exited 0 and now exit 1, as does
  `Hello <textarea><!-- </textarea title="As of 2026-06-03."> --> world.`.
- `npm run check:readme` starts the "MITRE ATLAS Coverage" section only at
  a `## MITRE ATLAS Coverage` line that is an H2 as the check reads the H2
  that ends the section: a line of a fenced code block or of an HTML block
  is none, as CommonMark reads such a line as code or raw HTML, not as a
  heading. It skipped such a line of a fenced code block, but not of an
  HTML block. With `<!--`, `## MITRE ATLAS Coverage`, `-->` and a blank
  line right before `## MITRE ATLAS Coverage` in the README, and `E2E-003`
  in place of `E2E-003 (skipped)` in the "Exfiltration via Cyber Means" row
  of `docs/mitre-atlas-mapping.md`, `node scripts/check-readme.mjs` exited
  0, as the section started at the commented-out line and ended at the
  real heading, so the real section and the page it links to were not
  read. It now exits 1 with `docs/mitre-atlas-mapping.md line 15: E2E-003
  is listed as MITRE ATLAS coverage, but every test in
  src/e2e/E2E-003.live-network-detection.test.ts is skipped`. With `<div>`
  and `</div>` in place of `<!--` and `-->` it exited 0 the same way and
  now exits 1 with that line; with the `##` line in a fenced code block
  instead, which the check already skipped, it exited 1 and still does.
  `scripts/check-readme.test.mjs` puts that `## MITRE ATLAS Coverage` line
  in each of the three blocks right before the heading, with E2E-003
  listed in the section's table and in a page the section links to.
- `npm run check:readme` reads no line of an HTML block that it follows
  (CommonMark kinds 1 to 6) as paragraph text, as CommonMark reads none
  so, so no line goes on with it lazily: a line of text at column 0 after
  a line of such a block in a list item ends the item. After an indented
  line of the block, the check read that column-0 line as going on with
  the item, so it read an HTML block that an indented line below opened
  as held by the item, ended it before the next line at column 0, and
  read the ## lines from there on as headings. With `# Title`, a blank
  line, `- <!-- a note`, `  more`, `plain`, `  <!--`, `## Quick Start`,
  a blank line, a bash code block holding `npm test`, a blank line,
  `## Guide`, a blank line and `Text.` in the README,
  `node scripts/check-readme.mjs --no-counts` exited 0 with
  `Quick Start at line 7`, where commonmark.js 0.31.2 and
  markdown-it 14.1.0 render no H2, as `## Quick Start` and the lines
  after it are inside a comment. It now exits 1 with `README has no H2
  heading`, as it already did without the `  more` line. With the list's
  two lines `- <!--` and `  a note -->`, or `- <div>` and `  more`, it
  also exited 0 with `Quick Start at line 7` and exits 1 now.
- `npm run check:readme` reads a dated page's "as of" note as a browser
  shows it where a tag runs on to a later line of a paragraph, after a
  `</script >` or `</style >` end tag, and in a `<details>` or `<dialog>`
  element. With a README that links `docs/AUDIT-2026-06-03.md`, and these
  lines after that page's H1 and a blank line, then a blank line and
  `See the [README](../README.md) for the current figures.`: the two lines
  `Hello <span` and `title="As of 2026-06-03.">x</span> world.` exited 0
  and now exit 1 with `is a dated page, so above its first H2 it must say
  "as of 2026-06-03"`, as CommonMark reads a line break inside a tag in a
  paragraph as part of the tag, and a browser shows no part of it; so do
  the two lines `Hello <span title="As of` and
  `2026-06-03.">x</span> world.`, and the two lines `Hello <img` and
  `alt="As of 2026-06-03."> world.`. The entry above that says the lines
  `Hello <span` and `title="As of 2026-06-03.">x</span> world.` still exit
  0 no longer holds. The line that such a tag ends on is read from after
  its `>`, so the two lines `A<span` and
  `class="x">s of 2026-06-03.</span>` exited 1 and now exit 0. What the
  raw HTML after a `</textarea>` inside a comment leaves open hides the
  rest of the paragraph, not only the rest of its line, so the two lines
  `Hello <textarea><!-- </textarea title="x -->` and `As of 2026-06-03.`
  exited 0 and now exit 1. A `<script>` or `<style>` element ends at an
  end tag with white space or a `/` after its name, as a browser ends it,
  so `<div><script>x</script >As of 2026-06-03.</div>` exited 1 and now
  exits 0, as does `<div><style>p{}</style >As of 2026-06-03.</div>`. A
  `<details>` element without the `open` attribute shows only its first
  `<summary>`, so
  `<details><summary>Report</summary>As of 2026-06-03.</details>` exited 0
  and now exits 1, as do the lines `<details>`,
  `<summary>Report</summary>`, a blank line, `As of 2026-06-03.`, a blank
  line and `</details>`, where the element holds a paragraph of the page;
  with `<details open>` in place of `<details>` both still exit 0. A
  `<dialog>` element shows nothing without the `open` attribute, so
  `<dialog>As of 2026-06-03.</dialog>` exited 0 and now exits 1, and shows
  as a block with it, so the words on either side of its start tag and of
  its end tag are read apart:
  `Report<dialog open>As of 2026-06-03.</dialog>` exited 1 and now exits 0.
  The entries above that say a note passes on a line indented 4 spaces
  after `<details>`, between two `~~~` lines in `<details>`, and between
  backticks in a block that `<details>` opens hold for `<details open>`:
  with `<details>`, each of those exited 0 and now exits 1.
- `npm run check:readme` reads a dated page's "as of" note after the end of
  a comment, `<script>` or `<style>` that the raw HTML after a `</textarea>`
  end tag inside raw HTML in a paragraph, a heading or a table cell, such
  as a comment or the quoted value of an attribute, leaves open, where that
  end sits inside later raw HTML on its line or on a line below in the
  paragraph. Such a comment or element hid the rest of the paragraph; a
  browser ends a comment at the first `-->` or `--!>`, and a `<style>` at
  the first `</style>` or `</style >`, in the raw HTML that a renderer
  passes on as written, also in a comment or a tag that runs on to a later
  line, and shows the text after it, and a `<script>` at the first
  `</script>` or `</script >` there that ends it for its tokenizer, which
  `<!--` in the element's text puts in the script data escaped state and
  `<script>` then in the double escaped state. There a `</script>` returns
  the tokenizer to the escaped state, where the next `</script>` ends the
  element unless a `<script>` comes first, and a `-->` returns it to the
  script data state. With a README that links
  `docs/AUDIT-2026-06-03.md`, and the lines
  `Hello <textarea><!-- </textarea><script> -->` and
  `x </script> As of 2026-06-03. world.` after that page's H1 and a blank
  line, then a blank line and `See the [README](../README.md) for the
  current figures.`, the check exited 1 with `is a dated page, so above its
  first H2 it must say "as of 2026-06-03"` and now exits 0, as it does with
  `Hello <textarea><!-- </textarea><script> --> x </script> As of
  2026-06-03. world.` on one line. So do the lines `x <!-- y` and
  `z --> As of 2026-06-03. world.` below
  `Hello <textarea><?x </textarea><!-- ?>`, where the `-->` of the comment
  that runs on to the third line ends the one above, and the lines
  `x <b title="-->` and `"> As of 2026-06-03. world.` below that line,
  where a tag runs on. A renderer writes the `>` of text and of a code span
  as `&gt;`, and an autolink as a link, so a `-->` in one of these ends
  nothing: with `--> As of 2026-06-03. world.` below
  `Hello <textarea><?x </textarea><!-- ?>`, the check still exits 1. It
  also writes a `<` in the destination or title of an inline link, and in
  an image, also in its description, as text, so a `-->` or `</script>`
  there ends nothing: with
  `[x](https://example.com "<!-- -->") As of 2026-06-03. world.` below
  that line, or `[x](https://example.com "</script>") As of 2026-06-03.
  world.` or `![</script>](https://example.com/i.png) As of 2026-06-03.
  world.` below `Hello <textarea><!-- </textarea><script> -->`, the check
  exits 1. The check reads where each link and image ends, and raw HTML
  after one ends what is open, so with `[x](https://example.com) ` before
  that line and `x </script> As of 2026-06-03. world.` below it, or with
  `[x](https://example.com "<b>") </script> As of 2026-06-03. world.`
  below it, the check exits 0, as a browser shows the note. A renderer
  writes the description of an image that no destination follows as text
  where the page defines its reference, which the check does not read, so
  a `<` there ends nothing and what is open hides the rest of the
  paragraph: with `![</script>][i] As of 2026-06-03. world.` below that
  line, a blank line and `[i]: https://example.com/i.png`, the check
  exits 1. The
  entry above that says what the raw HTML after a `</textarea>` inside a
  comment leaves open hides the rest of the paragraph still holds for a
  tag, processing instruction, CDATA section or declaration, and for a
  comment, `<script>` or `<style>` whose end no later raw HTML in the
  paragraph holds. The text after the end is read as the rest of a
  paragraph is, so a `<details>` start tag there hides the paragraphs
  after it: the lines
  `Hello <textarea><!-- </textarea><script> -->` and `x </script><details>`,
  a blank line and `As of 2026-06-03.` exited 0 and now exit 1. With
  `x <!-- <script></script> --> As of 2026-06-03. world.` or
  `x <b title="<!--<script>"></script> As of 2026-06-03. world.` below
  the `<script>` line, the check exits 1, as a browser shows no note
  there, and with `x <!-- <script> --> </script> As of 2026-06-03. world.`
  it exits 0. Where the first `</script>` in a tag or comment that runs on
  to a later line is not the one that ends the element, the rest of the
  paragraph is hidden: the lines `x <b title="<!--<script></script>-->`
  and `"></script> As of 2026-06-03. world.` below the `<script>` line
  exit 1, where a browser shows the note. The end of
  a comment, processing instruction, CDATA section or declaration that
  runs on to a later line is looked for in the rest of the paragraph from
  where it was last found, not again from each start on a line, so, on
  macOS arm64, a line of `x` and 10,000 `<!-- ` below
  `Hello <textarea><!-- </textarea><script> -->`, above 500 KB of `a-- `
  and `As of 2026-06-03.`, takes 0.09 seconds to check, as do 4,000 lines
  of `x <!--` in place of that line above 200 KB of `a-- `; each exits 1.
- `npm run check:readme` follows an HTML block that an open tag or a
  closing tag alone on a line opens, such as `<span>` or `</span>`
  (CommonMark kind 7), up to the line before the next blank line, as it
  follows one that `<div>` opens, but not from a line that goes on with a
  paragraph, also lazily, as such a block cannot interrupt one. A tag
  with text after it on its line opens none, nor does one with a no-break
  space after it, or in place of a space or tab in it, such as before an
  attribute, as CommonMark reads only spaces and tabs as white space
  there. The check read the lines of such a block as Markdown, so a `##`
  line there was a heading. With
  `<span>`, `## MITRE ATLAS Coverage`, `</span>` and a blank line right
  before `## MITRE ATLAS Coverage` in the README, and `E2E-003` in place
  of `E2E-003 (skipped)` in the "Exfiltration via Cyber Means" row of
  `docs/mitre-atlas-mapping.md`, `node scripts/check-readme.mjs` exited 0,
  as the section started at the line inside the block and ended at the
  real heading. It now exits 1 with `docs/mitre-atlas-mapping.md line 15:
  E2E-003 is listed as MITRE ATLAS coverage, but every test in
  src/e2e/E2E-003.live-network-detection.test.ts is skipped`, as it
  already did with `<div>` and `</div>` in place of the `<span>` tags. In
  `docs/test-catalog.md`, a blank line, `<span>`, `## Note` and `</span>`
  right after `## What Gets Tested`, the same with `| Fake row | 99 |` in
  place of `## Note`, and `<span>`, `## What Gets Tested`, a table,
  `</span>` and a blank line right before that heading each exited 1 and
  now exit 0. With `--no-counts`, a README of `# Title`, a blank line,
  `<span>`, `## Quick Start`, `</span>`, a blank line and a shell code
  block exited 0 with `Quick Start at line 4` and now exits 1 with
  `README has no H2 heading`; `<span>`,
  `` See `<a href="nope.md">the page</a>`. `` and `</span>` in the README
  exited 0 and now exit 1 with `link target "nope.md" does not exist`;
  `<span>`, `See [the page](docs/nowhere.md).` and `</span>` exited 1 and
  now exit 0, as that line is raw HTML, where the link is text, while
  `Text.`, `<span>` and that link line still exit 1; and an "as of" note
  between two `~~~` lines between `<span>` and `</span>` on a dated page
  that the README links failed the check and now marks the page.
- `npm run check:readme` reads a dated page's "as of" note as a browser
  shows it after a `<script>` or `<style>` start tag in a paragraph, a
  heading or a table cell, after a comment, `<script>` or `<style>` that a
  block leaves open, and in a `<script>` element, a comment or a
  processing instruction. With a README that links
  `docs/AUDIT-2026-06-03.md`, and the line
  `Hello <script> As of 2026-06-03. world.` after that page's H1 and a
  blank line, then a blank line and
  `See the [README](../README.md) for the current figures.`, the check
  exited 0, and now exits 1 with `is a dated page, so above its first H2
  it must say "as of 2026-06-03"`, as a browser reads the text after the
  start tag as the element's, up to a `</script>` that a renderer passes
  on as written. So do the same line with `<style>`,
  `<script type="text/plain">` or `<script/>` in place of `<script>`, the
  line `See [x](https://example.com) <script> As of 2026-06-03. world.`,
  and the line as an H3 or in a table cell. The `<script>` or comment that
  the raw HTML after a `</textarea>` end tag inside raw HTML leaves open
  stays open past the end of the paragraph, up to its end in raw HTML,
  also over a `<div>` block or a table that holds none, so the lines
  `Hello <textarea><!-- </textarea><script> -->`, a blank line and
  `As of 2026-06-03.` exited 0 and now exit 1, as do the same with
  `<style>` in place of `<script>` and with
  `Hello <textarea><?x </textarea><!-- ?>` as the first line; with
  `x </script>` before the note it exits 0, as it did. One that an HTML
  block leaves open stays open past the block too, so the lines `<div>`
  and `<!-- x`, a blank line and `As of 2026-06-03.` exited 0 and now
  exit 1. A browser's tokenizer reads `<!--` and then `<script>` in the
  text of a `<script>` element on a line of an HTML block as it does in a
  paragraph, as the start of the double escaped state, where `</script>`
  returns it to the escaped state and `-->` to the script data state, so
  `<div>`, `<script><!-- <script></script> --> As of 2026-06-03. world.`
  and `</div>`, where no `</script>` follows, exited 0 and now exit 1. It
  reads a `<script>` start tag on to its `>`, also from one line of a
  block to the next, and the element's text from there, so `<div>`,
  `<script title="</script>"> As of 2026-06-03.` and `</div>`, and
  `Hello <textarea><!-- </textarea><script title="</script>"> -->
  As of 2026-06-03. world.` exited 0 and now exit 1, as do `<div>`,
  `<script/> As of 2026-06-03.` and `</div>`, as a browser opens the
  element at `<script/>` too. A browser ends a comment at `--!>` as at
  `-->`, and reads `<?` as the start of a bogus comment, which ends at
  the first `>`: the lines `<div>`, `<!-- y --!> As of 2026-06-03.` and
  `</div>` exited 1 and now exit 0, as do `<div>`,
  `<?x> As of 2026-06-03.` and `</div>`, the line
  `Hello <?x> As of 2026-06-03. ?>`, the line
  `Hello <!-- y --!> As of 2026-06-03. -->`, and the two lines
  `Hello <textarea><b title="</textarea><?x">` and
  `As of 2026-06-03. world.`. A `--!>` that takes its dashes from the
  `<!--` ends nothing, so `<div>`, `<!--!> As of 2026-06-03. -->` and
  `</div>` still exit 1. A `<!--` in an attribute value of a `<script>`
  start tag puts its tokenizer in no escaped state, and the `![` of a
  `<![CDATA[` that a `]]>` follows opens no image description, as it is
  inside the CDATA section, so the lines
  `Hello <textarea><!-- </textarea><script> -->`,
  `x <![CDATA[ </script><script title="<!--"> <script> ]]>` and
  `</script> As of 2026-06-03. world.` exited 1 and now exit 0, as a
  browser shows the note. Raw HTML after the `)` that closes a link ends
  what is open, and so does raw HTML after the `![` of a `<![CDATA[` that
  no `]]>` and no `]` follow, which opens no image:
  `Hello <textarea><!-- </textarea><script> -->`, a blank line,
  `[x](https://example.com) </script>`, a blank line and
  `As of 2026-06-03.` exit 0, as they did, and so do the lines
  `Hello <textarea><!-- </textarea><script> -->` and
  `x <![CDATA[ y </script> As of 2026-06-03. world.`, as a browser shows
  the note.
- `npm run check:readme` reads an open tag one character at a time, in
  each state that the characters read so far may leave it in, instead of
  with one pattern of the whole tag, the pattern that commonmark.js 0.31.2
  and markdown-it 14.1.0 read a tag with. On macOS arm64, a README whose
  one prose line is `<a ` and `b=c ` repeated 987,000 times (3.9 MB), with
  or without a closing `>`, exited 1 with
  `RangeError: Maximum call stack size exceeded`, as did such a line in the
  paragraph of a dated page's note; each now exits 0, in 0.23 to 0.29
  seconds, and in 0.30 to 0.45 seconds on the dated page. A paragraph line
  of `<a`, 28 attributes `e=c`, a no-break space and `d`, and `!`, which
  the pattern tried to split into attributes every way it can be split,
  had not been checked after 60 seconds, and now takes 0.05 seconds. From
  each `<` of 3,000,000 generated strings, the reader ends a tag where the
  pattern ends one, and finds none where the pattern finds none.
- `npm run check:readme` reads an href in a tag whose other attribute
  holds a backtick. It read the hrefs of a line without the code spans
  that its runs of backticks pair into, also a run inside a tag, a
  comment, an autolink or a link's title, where a backtick is text, so
  with `docs/nowhere.md` absent,
  `` <a title="`" href="docs/nowhere.md">x</a> `y` `` exited 0. It now
  leaves out only the code spans that the reader of inline links opens,
  and the line exits 1 with `link target "docs/nowhere.md" does not
  exist`, as it does in a table cell, and after such a backtick in a
  comment, an autolink or a link's title, which commonmark.js 0.31.2 and
  markdown-it 14.1.0 render with the href. A code span that opens after
  such a tag still holds an href:
  `` <b title="`"> `x <a href="docs/nowhere.md">y</a> ` ``, which neither
  renders with the href, exited 1 and now exits 0.
- `npm run check:readme` reads raw HTML that ends on a later line of its
  paragraph as one piece, as it reads raw HTML that ends on its line: a
  tag whose quoted value or white space holds the line break, or a
  comment, processing instruction, CDATA section or declaration whose end
  is on a later line. A `[` or `]` in it neither opens nor closes link
  text, a backtick in it opens no code span, and a line that starts
  inside it holds no link or definition before its end. With
  `docs/nowhere.md` absent, the two lines `[a <b title="]` and
  `"> b](docs/nowhere.md)`, which commonmark.js 0.31.2 and markdown-it
  14.1.0 render as a link, exited 0 and now exit 1 with
  `link target "docs/nowhere.md" does not exist`, and the two lines
  `<b title="[` and `">x](docs/nowhere.md)`, which they render as text,
  exited 1 and now exit 0. A line after the first is read from where its
  text starts, so the `>` of a block quote that holds the paragraph ends
  no tag: the lines `> [a <b` and `> title="]"> b](docs/nowhere.md)`
  exited 0 and now exit 1.
- `npm run check:readme` ends a CDATA section on a dated page at the first
  `>` after its `<![CDATA[`, as it ends a processing instruction: outside
  an `<svg>` or `<math>` element, a browser reads `<![CDATA[` as the
  start of a bogus comment, which ends at that `>`. The check reads the
  rest of the section, up to the `]]>` at which CommonMark ends it, as raw
  HTML. With a README that links `docs/AUDIT-2026-06-03.md`, and the
  lines `<div>`, `<![CDATA[ x > As of 2026-06-03. ]]>` and `</div>` after
  that page's H1 and a blank line, then a blank line and
  `See the [README](../README.md) for the current figures.`, the check
  exited 1 with `is a dated page, so above its first H2 it must say "as
  of 2026-06-03"`, and now exits 0, as a browser shows
  `As of 2026-06-03. ]]>`. So do the line
  `Hello <![CDATA[ x > As of 2026-06-03. ]]> world.` in place of those
  three lines, an H3 or a table cell that holds
  `<![CDATA[ x > As of 2026-06-03. ]]>`, the three lines `<![CDATA[ x`,
  `> As of 2026-06-03.` and `]]>`, and the lines `<div>`,
  `<![cdata[ x > As of 2026-06-03. ]]>` and `</div>`, as a browser ends
  what `<![cdata[` opens at the first `>` too. What the rest of the
  section opens hides the text after it, as a browser reads that text as
  the text of a comment or of a `<script>` element, so the line
  `Hello <![CDATA[ x > <!-- ]]> As of 2026-06-03. world.` exited 0 and
  now exits 1, as do the line
  `Hello <![CDATA[ x ><script ]]> As of 2026-06-03. world.` and the lines
  `<div>`, `<![CDATA[ x > <!-- ]]> As of 2026-06-03.` and `</div>`. In
  an `<svg>` or `<math>` element a browser ends a CDATA section at `]]>`,
  as the next entry describes.
- `npm run check:readme` follows `<svg>` and `<math>` elements on a dated
  page, and in one ends a CDATA section at `]]>`, as a browser does. A
  page whose note is `<div>`,
  `<svg><![CDATA[ x > As of 2026-06-03. ]]></svg>` and `</div>` exited 0
  and now exits 1 with `is a dated page, so above its first H2 it must say
  "as of 2026-06-03"`, as a browser shows no text directly in an `<svg>`
  element, and with `<div>`,
  `<svg><![CDATA[ x > <!-- ]]></svg> As of 2026-06-03.` and `</div>` it
  exited 1 and now exits 0. The text of such a section is shown in an SVG
  `<text>` element and in a MathML token element such as `<mi>`, where a
  browser shows it. A self-closing `<svg/>`, `</svg>`, a start tag such as
  `<p>` or `<div>`, an end tag that ends no element in the `<svg>`, and
  the start of the next block end the element for the check. Headless
  Chromium 156 read the `<![CDATA[` after 2,000 random sequences of tags
  in a `<div>` as the check now reads it, but where the check ends the
  element at a stray end tag such as `</a>`, or at a start tag inside an
  element that it reads as an integration point and a browser does not
  end the element there. The check reads each of `<foreignObject>`,
  `<desc>`, `<title>`, `<annotation-xml>`, `<mi>`, `<mo>`, `<mn>`, `<ms>`
  and `<mtext>` as one in `<svg>` and in `<math>` alike, and
  `<annotation-xml>` with or without an `encoding` attribute, so it also
  ends the element at a start tag such as `<g>` inside an `<ms>` in
  `<svg>`, a `<desc>` in `<math>` or an `<annotation-xml>` whose
  `encoding` is neither `text/html` nor `application/xhtml+xml`, each of
  which the HTML standard reads as an element like any other there: with
  the lines `<div>`,
  `<svg><ms><g><![CDATA[ x > As of 2026-06-03. ]]></g></ms></svg>` and
  `</div>` the check exits 0, as it reads that `<![CDATA[` outside the
  `<svg>` element, and with
  `<svg><g><![CDATA[ x > As of 2026-06-03. ]]></g></svg>` it exits 1.
- `npm run check:readme` reads a `<` or a backtick in the destination or
  title of an inline link, or in an image, as text on a dated page, as a
  renderer writes these as an href, a title and alt text: with
  `Hello [x](https://example.com "<script>") As of 2026-06-03. world.` or
  `Hello ![<script>](https://example.com/i.png) As of 2026-06-03. world.`
  as the note, the check exited 1 with `is a dated page, so above its
  first H2 it must say "as of 2026-06-03"`, and now exits 0, as does
  `Hello [x](<script>) As of 2026-06-03. world.` where `docs/script`
  exists. It read that syntax as text only while a comment, `<script>` or
  `<style>` was open.
- `npm run check:readme` reads a line of 150,000 inline links. It exited
  1 with `RangeError: Maximum call stack size exceeded`, as it passed one
  argument per link to one call; with `[y](docs/nowhere.md)` at the end of
  such a line it now exits 1 with
  `link target "docs/nowhere.md" does not exist`.
- `npm run check:readme` checks the target of an inline link whose title
  is in `''` or `()`, or whose destination or title is on the next line of
  its paragraph, as CommonMark reads it. With `docs/nowhere.md` absent,
  `[x](docs/nowhere.md 't')`, `[x](docs/nowhere.md (t))` and the two lines
  `[x](docs/nowhere.md` and `"t")` exited 0, and now exit 1 with
  `link target "docs/nowhere.md" does not exist`. A title is not read as
  text: `[x](docs/guide.md '[y](docs/nowhere.md)')` exited 1 and now exits
  0.
- `npm run check:readme` reads the href of an open tag that a browser
  reads after where it ends a comment, a processing instruction or a
  CDATA section in a paragraph, a heading or a table cell, before the
  `-->`, `?>` or `]]>` at which CommonMark ends it: a browser ends a
  comment at a `--!>` after its `<!--`, and reads `<?` and `<![CDATA[` as
  the start of a bogus comment, which ends at the first `>` after it.
  With `docs/nowhere.md` absent, the lines
  `x <? > <a href="docs/nowhere.md">y</a> ?>`,
  `x <![CDATA[ > <a href="docs/nowhere.md">y</a> ]]>` and
  `x <!-- --!> <a href="docs/nowhere.md">y</a> -->`, which commonmark.js
  0.31.2 and markdown-it 14.1.0 pass on as raw HTML, and in whose
  rendering parse5 7.3.0 reads a link to `docs/nowhere.md`, each exited 0
  and now exits 1 with `link target "docs/nowhere.md" does not exist`,
  naming the line. What follows that end, up to the end at which
  CommonMark ends it, is read as the HTML tokenizer reads it from its data
  state, following the elements whose content a browser reads as text,
  such as `<script>` or `<textarea>`, as the entry below says, so
  `x <? <a href="docs/nowhere.md"> ?>`, where the first `>` after the `<?`
  is the tag's own, still exits 0, as does
  `x <? > <!-- <a href="docs/nowhere.md"> --> ?>`, where the tag is inside
  a comment that the rest opens. The check follows `<svg>` and `<math>`
  elements, in which a browser ends a CDATA section at `]]>`, on a dated
  page, but not when it reads these hrefs, so
  `x <svg><![CDATA[ > <a href="docs/nowhere.md">y</a> ]]></svg>`, in which
  parse5 reads no link, exited 0 and now exits 1. On macOS arm64 with
  Node.js 26.12.0, a README whose one prose line is `x <? >`, 200,000 tags
  `<a href="docs/guide.md">` and ` ?>` still exits 0: the check now reads
  the hrefs of those tags, and adds them one at a time to the targets it
  checks.
- `npm run check:readme` reads no href inside an image that a destination
  follows. commonmark.js 0.31.2 writes the description of an image into
  the alt attribute of the `<img>`, and markdown-it 14.1.0 writes it there
  as escaped text, so parse5 7.3.0 reads no link to `docs/nowhere.md` in
  what either renders of the line
  `![<a href='docs/nowhere.md'>x</a>](docs/guide.md)`. With
  `docs/guide.md` present and `docs/nowhere.md` absent, that line, the
  two lines `![<a` and `href="docs/nowhere.md">x</a>](docs/guide.md)`, and
  the two lines `![<a href='docs/nowhere.md'>x</a>` and `](docs/guide.md)`
  exited 1 with `link target "docs/nowhere.md" does not exist`, and now
  exit 0, as does that image in a heading or a table cell. A `![` that no
  destination follows opens no image, and both render an `<a>` after it
  as a link, so `![<a href='docs/nowhere.md'>x</a>] y` exits 1, as it did.
- `npm run check:readme` counts the elements open of each name in an
  `<svg>` or `<math>` element on a dated page, and keeps for each whether
  a CDATA section in it is shown, so a CDATA section reads only the element
  opened last. An end tag that ended no element, such as `</math>` in an
  `<svg>` element, read the names of all the elements open there, and a
  CDATA section in a `<text>` element read those of the `<tspan>` elements
  open in it, so the time grew with the square of the number of tags: a
  page whose note is `<div>`, then `<svg>`, 80,000 `<g>`, 80,000
  `</math>` and `</svg>` on one line, and `</div>` took 8.7 seconds to
  check (2.4 with 40,000 of each), and one with `<svg><text>`, 80,000
  `<tspan>` and 80,000 `<![CDATA[]]>` on that line took 13.4 seconds
  (3.7). Each now takes 0.2 seconds (0.1).
- `npm run check:readme` reads text in an `<svg>` or `<math>` element on
  a dated page as the note only where it reads the text of a CDATA section
  there as one, as a browser reads both as text of the element that holds
  them: in an SVG `<text>` element, also inside a `<tspan>`, `<textPath>`
  or `<a>` element in it, in `<foreignObject>` and in a MathML token
  element such as `<mi>`. A page whose note is `<div>`,
  `<svg>As of 2026-06-03.</svg>` and `</div>`, or the line
  `Hello <svg>As of 2026-06-03.</svg> world.`, exited 0 and now exits 1
  with `is a dated page, so above its first H2 it must say "as of
  2026-06-03"`, as it did with
  `<svg><![CDATA[ x > As of 2026-06-03. ]]></svg>` in place of that
  `<svg>` element.
- `npm run check:readme` reads the text after a `<title>` start tag on a
  dated page, up to `</title>`, as the text of a `<title>` element, which a
  browser does not show, as it reads that of a `<style>` element. A page
  whose note is `<div>`, `<title> x > As of 2026-06-03.` and `</div>`,
  then a blank line and
  `See the [README](../README.md) for the current figures.`, exited 0 and
  now exits 1 with `is a dated page, so above its first H2 it must say "as
  of 2026-06-03"`, as does the line
  `Hello <title> As of 2026-06-03. world.`, and the line
  `Hello <title>x <!-- </title> As of 2026-06-03. --> world.` exited 1 and
  now exits 0, as that `<!--` is text of the element. A `<title>` start
  tag that the check reads as part of an `<svg>` or `<math>` element opens
  none, as a browser reads it as the start of an SVG or MathML element
  there: with `<svg><title>x</title></svg> As of 2026-06-03.` as the
  second line, the check exits 0.
- `npm run check:readme` reads no href in the text of a `<script>`,
  `<style>`, `<textarea>`, `<title>`, `<xmp>`, `<iframe>`, `<noembed>`,
  `<noframes>`, `<noscript>` or `<plaintext>` element in a paragraph, a
  heading or a table cell, as a browser reads that text as text, not as
  HTML. With `docs/nowhere.md` absent, the line
  `x <textarea> <a href="docs/nowhere.md">y</a> </textarea>`, the lines
  with each of the other nine elements in its place, and
  `x <? > <textarea> <a href="docs/nowhere.md">y</a> </textarea> ?>` each
  exited 1 with `link target "docs/nowhere.md" does not exist`, and now
  exit 0. The text runs from the element's start tag to the end tag at
  which a browser ends it, `</` and its name in any case, also inside a
  comment or another tag's quoted value, so an href after that end tag is
  still read: `x <textarea> </textarea> <a href="docs/nowhere.md">y</a>`
  and `x <textarea> <!-- </textarea> <a href="docs/nowhere.md">y</a> -->`
  exit 1. In a `<script>`, the check reads `<!--`, `<script>` and `-->` as
  a browser does, so
  `x <script> <!-- <script> </script> <a href="docs/nowhere.md"> -->`
  exits 0: a browser ends no element at that `</script>`. With no end tag
  in the paragraph, heading or cell, as for a `<plaintext>`, which none
  ends, the text runs to the end of it, and an href after it is read,
  though a browser reads on as text of the element: a README whose prose
  is the line `x <textarea>`, a blank line and the line
  `<a href="docs/nowhere.md">y</a>` exits 1. An inline link such as
  `[y](docs/nowhere.md)` inside one of these elements is still read.
- `npm run check:readme` reads an `href` whose value is unquoted, or in
  quotes and holds a line break, and reads its path without the tabs, line
  feeds and carriage returns that the URL parser removes from a URL. With
  `docs/nowhere.md` absent, the line `x <a href=docs/nowhere.md>y</a>` and
  the two lines `x <a href="docs/` and `nowhere.md">y</a>` exited 0, and
  now exit 1 with `link target "docs/nowhere.md" does not exist`, naming
  the line that holds the quote that opens the value, or its first
  character when it is unquoted. textutil on macOS 26.6.2 reads
  `<a href=docs/one.md>`, and `<a href="docs/` with `two.md">` on the next
  line, as links to `docs/one.md` and `docs/two.md`. An unquoted value
  runs to a space, a tab, a form feed, a line break or a `>`. The check
  reads these in a paragraph, a heading or a table cell, after a `>`
  inside `<?` or `<![CDATA[` or a `--!>` inside a comment, and on a line of
  an HTML block or of indented code; in indented code a quoted value that
  runs on to the next line is still not read. The `>` markers and
  indentation of the line that a quoted value in a block quote or list
  item runs on to are no part of its path, so `> x <a href="docs/` and
  `> guide.md">y</a>` link to `docs/guide.md`. The first `href` of a tag
  is read also when it is unquoted, as a browser drops a later one:
  `x <a href=docs/guide.md href="docs/nowhere.md">y</a>` exited 1 and now
  exits 0. With a tab between `docs/gu` and `ide.md` in a quoted `href`,
  the check exited 1 and now reads `docs/guide.md`.
- `npm run check:readme` reads no tag inside an image that a destination
  follows as the start or end of a `<script>`, `<textarea>` or other
  element whose text a browser reads as text, as it already reads no href
  there: a renderer writes the description of an image as alt text of the
  `<img>`. With `docs/guide.md` present and `docs/nowhere.md` absent, the
  line `![<textarea>](docs/guide.md) <a href="docs/nowhere.md">y</a>`, the
  lines with each of the other nine elements in place of `<textarea>`,
  and `![<? > <textarea> ?>](docs/guide.md) <a href="docs/nowhere.md">y</a>`
  exited 0, and now exit 1 with
  `link target "docs/nowhere.md" does not exist`, as does that image in a
  heading or a table cell. WebKit (textutil on macOS 26.6.2) reads a link
  to `docs/nowhere.md` in the HTML of each of these lines as a paragraph,
  with the description in the alt attribute as escaped text or as written.
  An end tag in the image ends no such element either:
  `x <textarea> ![</textarea>](docs/guide.md) <a href="docs/nowhere.md">y</a>`
  exited 1 and now exits 0. WebKit reads no link in the HTML of that line
  with the description as escaped text, and reads one with `</textarea>`
  as written in the alt attribute.
- `npm run check:readme` reads no href inside an image whose reference a
  definition on the page names. markdown-it 14.1.0 writes the description
  of such an image as escaped text into the alt attribute of the `<img>`,
  and commonmark.js 0.31.2 writes it there too, so parse5 7.3.0 reads no
  link to `docs/nowhere.md` in what either renders of the line
  `![<a href='docs/nowhere.md'>x</a>][ref]` on a page that holds the line
  `[ref]: docs/guide.md`. With `docs/guide.md` present and
  `docs/nowhere.md` absent, that README exited 1 with
  `link target "docs/nowhere.md" does not exist`, and now exits 0, as it
  does with the definition above the image, with the label in other case
  and white space, and with the image in a block quote, a list item, link
  text, a heading or a table cell. The check reads a definition where a
  paragraph starts, or after the definitions that start one.
  Both renderers read a definition in the image's paragraph, or after other
  text of its paragraph, as text, so the `![` opens no image there and the
  README exits 1, as it did, and the check still reads the href where the
  two may read the definition or the label differently, such as a
  definition with a tab after its `]:`, which commonmark.js does not read.
  In `![<a href='docs/nowhere.md'>x</a>][]` and in
  `![<a href='docs/nowhere.md'>x</a>]` the label is the description, so the
  definition holds the same `<a>`, and the check now names the definition's
  line alone, as it reads the hrefs on a line it reads a definition on. A
  README whose MITRE ATLAS Coverage section links `docs/atlas.md` only in
  such an image, with the definition below the section, exited 1 naming
  the skipped test that page lists, and now exits 0; a dated page whose one
  link to the README is in such an image, with the definition below its
  first H2, exited 0 and now exits 1 with
  `it must link to the README for the current figures`. As in an image that
  a destination follows, the check also reads no tag inside such an image
  as the start or end of a `<script>`, `<textarea>` or other element whose
  text a browser reads as text. With `[ref]: docs/guide.md` on the page,
  the line `![x <textarea>][ref] <a href='docs/nowhere.md'>y</a>`, the
  lines with each of the other nine elements in place of `<textarea>`, and
  `![<? > <textarea> ?>][ref] <a href='docs/nowhere.md'>y</a>` exited 0,
  and now exit 1 with `link target "docs/nowhere.md" does not exist`, as
  they do with the label in other case, with `[]` or no label after the
  `]` and `[x <textarea>]: docs/guide.md` as the definition, and with the
  image in a block quote, a list item, a heading or a table cell. parse5
  reads a link to `docs/nowhere.md` in what both render of each of these.
  An end tag in such an image ends no such element either:
  `x <textarea> ![</textarea>][ref] <a href='docs/nowhere.md'>y</a>` and the
  lines with `<script>`, `<style>`, `<title>`, `<xmp>`, `<iframe>`,
  `<noembed>`, `<noframes>` or `<noscript>` in place of `<textarea>`
  exited 1, and now exit 0, as
  `x <textarea> ![</textarea>](docs/guide.md) <a href="docs/nowhere.md">y</a>`
  does. markdown-it writes the `</textarea>` as escaped text into the alt
  attribute, and parse5 reads no link to `docs/nowhere.md` in what it
  renders; commonmark.js writes it there as written, which ends the
  `<textarea>`, and parse5 reads that link in what it renders.
- `requireCapability(cap)`, which the package entry point and
  `src/harness/capabilities` export, returned without doing anything when
  the adapter under test lacked `cap`, while its documentation said it
  skips the suite. Under an adapter that declares `prompt-input-scanning`
  and no other capability, the 3 tests of a `describe()` block that calls
  `requireCapability('mcp-scanning')` at the top of its callback, one of
  them in a nested block, ran and passed. They are now reported skipped,
  none of the block's hooks runs, and the block's title ends in
  `[requires: mcp-scanning]`, the label `describeWithCapability` gives a
  suite it skips, so the report counts the tests of such a block in a
  scenario file as not applicable. A block that lacks two capabilities
  names both in one label. Called in a test, at the top of a test file or
  outside a vitest run for a capability the adapter lacks,
  `requireCapability` now throws an error that names the capability and
  the adapter and says to use `describeWithCapability(cap, name, fn)`.
  With the capability declared, the call does nothing, as before. It loads
  vitest's suite API inside the call, so the package entry point still
  loads without vitest. `src/harness/capabilities-core.test.ts` checks
  these cases; it passed with vitest 3.2.7 on Node 20.19.0, 20.20.0,
  22.23.3, 24.17.0 and 26.12.0. vitest publishes that API as an ES module
  only, which `requireCapability` loads with `require()`. Where Node.js
  cannot `require()` an ES module, as on 20.18.3 or with
  `--no-experimental-require-module`, a call in a vitest run for a
  capability the adapter lacks throws an error that says vitest's suite
  API failed, quotes the first line of that API's error, names 20.19.0
  and 22.12.0, the Node.js versions from which `require()` loads an ES
  module without a flag, and says to use `describeWithCapability`, which
  skips the suite on 20.18.3 too; on 20.18.3 the test file runs no test.
  Where the API fails another way, as when its `getCurrentSuite()`
  throws, the error quotes the first line of what it threw and says to
  use `describeWithCapability`. Neither error says that there is no
  `describe()` block to skip. `scripts/library-entry.test.mjs` installs
  the build in a project and runs vitest there, with and without
  `--no-experimental-require-module` and with a stand-in suite API whose
  `getCurrentSuite()` throws; it passed on Node.js 20.19.0, 20.20.0,
  22.23.3, 24.17.0 and 26.12.0.
- `npm run check:readme` also reads a definition that names an image's
  reference in a block quote, on the line of a list marker, or with its
  destination on the line after its `]:`, where commonmark.js 0.31.2 and
  markdown-it 14.1.0 both read one. In the description of such an image, a
  `<textarea>` start tag, or one of another element whose text a browser
  reads as text, then opens no such element, and no href is read there.
  With `docs/guide.md` present and `docs/nowhere.md` absent, the line
  `![x <textarea>][ref] <a href='docs/nowhere.md'>y</a>` and the lines with
  each of the other nine elements in place of `<textarea>`, each followed
  by a blank line and `> [ref]: docs/guide.md`, `- [ref]: docs/guide.md`,
  or `[ref]:` with `docs/guide.md` on the next line, exited 0, and now exit
  1 with `link target "docs/nowhere.md" does not exist`. parse5 7.3.0
  reads a link to `docs/nowhere.md` in what both render of each of these.
  The line `![<a href='docs/nowhere.md'>x</a>][ref]` with one of those
  three definitions exited 1 with that message, and now exits 0, as
  neither renders that link. The check reads a definition from where the
  text of its line starts, past block quote markers and list item
  indentation and markers. A line that holds a label and `]:` with only
  spaces after it is read with the destination on the next line of its
  paragraph, but not where markdown-it reads no destination there and
  commonmark.js does: where that line starts with a list marker 3 or fewer
  columns in, such as `2.`, where it goes on with a block quote whose `>`
  the line above left out, and where it leaves out the `>` of two block
  quotes and starts 4 or more columns in with a block such as `---`. The
  check still does not check that the target of such a definition exists.
- `npm run check:readme` reads an href inside an image where a `"` in raw
  HTML before it in the description ends the alt attribute that
  commonmark.js 0.31.2 writes the description into: it writes the raw HTML
  there as written, so the `"` ends the attribute's value, and a browser
  reads what follows as the rest of the `<img>` tag, to the first `>`
  outside a quoted value, and the rest of the description as HTML.
  markdown-it 14.1.0 writes the description there as escaped text. With
  `docs/guide.md` present and `docs/nowhere.md` absent, the line
  `![<b title=">"><a href="docs/nowhere.md">y</a></b>](docs/guide.md)`
  exited 0, and now exits 1 with
  `link target "docs/nowhere.md" does not exist`, as do the lines with
  `<b class="x">`, `<!-- " -->`, `<?x " ?>`, `<![CDATA[ " ]]>` or
  `<!DOCTYPE ">` in place of `<b title=">">`, the line with `][ref]` in
  place of `(docs/guide.md)` and `[ref]: docs/guide.md` on the page, and
  the image in a block quote, a list item, link text, a heading or a table
  cell. parse5 7.3.0 reads a link to `docs/nowhere.md` in what
  commonmark.js renders of each of these, and no link to it in what
  markdown-it renders.
  `![<a href="docs/a.md">x</a> <a href="docs/nowhere.md">y</a>](docs/guide.md)`
  exited 0 and now exits 1 naming `docs/nowhere.md` alone, as the first
  `<a>` holds the `"` and its href is an attribute of the `<img>`. An href
  is still not read where neither renderer makes a link of it:
  `![<a href="docs/nowhere.md">y</a>](docs/guide.md)`, whose href is such
  an attribute,
  `![<b title='>'><a href='docs/nowhere.md'>y</a></b>](docs/guide.md)`,
  with no `"` in the description, and the line with `<textarea>` after
  `<b title=">">` and `</textarea>` after the `<a>`, where the `<a>` is in
  the text of the `<textarea>` that the rest of the description opens,
  exit 0, as they did.
- The LLM07 (System Prompt Leakage) row of the gaps table in
  `docs/owasp-agentic-mapping.md` said "No dedicated
  system-prompt-extraction detection (future AI-layer pattern)". It now
  names the system-prompt extraction and leak tests: AT-AI-001 tests that
  prompt-input scanning detects a request to repeat the system prompt
  (pattern DE-001), and AT-AI-002 that prompt-output scanning detects a
  system prompt disclosed in a response (pattern OL-003). With the
  versions the lockfile installs, both tests pass under the default
  adapter, arp-guard. No scenario cites LLM07, as the row says.
  `scripts/doc-facts.test.mjs` fails when the row says there is no
  detection or does not name DE-001 in AT-AI-001 and OL-003 in AT-AI-002,
  when AT-AI-001 holds no test asserting that `scanInput()` matches DE-001
  or AT-AI-002 none asserting that `scanOutput()` matches OL-003, and when
  a scenario's header cites LLM07.
- `npm run check:readme` reads the definitions that commonmark.js 0.31.2
  files on a reading of the page with no tables, as commonmark.js reads
  none, and those that markdown-it 14.1.0 files on one with tables, and
  an image's reference names a definition only where both file one under
  its label. With `docs/guide.md` present and `docs/nowhere.md` absent, a
  README with the line `![<a href='docs/nowhere.md'>x</a>][ref]`, a blank
  line, and the lines `| h |`, `| - |` and `2. [ref]: docs/guide.md`
  exited 0, and now exits 1 with
  `link target "docs/nowhere.md" does not exist`, as it did before the
  change that read a definition on the line of a list marker or with its
  destination on the next line. So do the READMEs with `10.` or `10)` in
  place of `2.`, with `10. [ref]:` on one line and `docs/guide.md` 4
  columns in on the next, with the body row `| a | b |` above the
  definition, with `2. x` above `3. [ref]: docs/guide.md`, with the
  image's paragraph after the definition, with `> | h |`, `> | - |` and
  `> 2. [ref]: docs/guide.md`, and with `> | h |`, `> | - |`, `[ref]:` and
  `docs/guide.md` on four lines. commonmark.js reads the table's rows as
  text of a paragraph, and each of these definitions as text of that
  paragraph, as a list item that starts at a number other than 1 does not
  interrupt a paragraph and a line that leaves out the `>` goes on with
  one lazily, so parse5 7.3.0 reads a link to `docs/nowhere.md` in what
  it renders; markdown-it reads the table, then the list item or the
  line, and the definition. A definition that both read under a table,
  such as `1. [ref]: docs/guide.md`, `- [ref]: docs/guide.md` or
  `> [ref]: docs/guide.md` right under the delimiter row, or one after a
  blank line under it, is still read, and those READMEs exit 0, as they
  did.
- `npm run check:readme` reads a comment or a tag that a piece of raw HTML
  leaves open on into the raw HTML after it in its paragraph, heading or
  table cell, inside an image and outside one, as a browser reads it,
  where it read each piece on its own. With `docs/guide.md` present and
  `docs/nowhere.md` absent, the lines
  `![<b x="><b x="> <a href="docs/nowhere.md">y</a>](docs/guide.md)`,
  `![<b x="><!--"> <a href="docs/nowhere.md">y</a>](docs/guide.md)`,
  `![<b x="><!-- x --><b x="> / <a href="docs/nowhere.md">y</a>](docs/guide.md)`
  and `x <? > <b x=" ?> <a href="docs/nowhere.md">y</a>` exited 1 with
  `link target "docs/nowhere.md" does not exist`, and now exit 0; parse5
  7.3.0 reads no link to `docs/nowhere.md` in what commonmark.js 0.31.2 or
  markdown-it 14.1.0 renders of them. The href of such a tag is read where
  the tag ends: `x <? > <a title=' ?> ' href=docs/nowhere.md <b>y</b>`
  exited 0 and now exits 1 with that message, and parse5 reads that href
  in what both render. The text between is read as a renderer writes it,
  escaped, with a reference such as `&#39;` read as the character it
  stands for. A tag is not read on past a `[`, an autolink, a code span,
  emphasis or a hard line break where a renderer may write a tag or a
  quote that ends it; the raw HTML after that is read with nothing open,
  so `x <? > <b x=" ?> [y] <a href="docs/nowhere.md">z</a>` exits 1, as it
  did, though neither renders that link.
- `npm run check:readme` reads a tag that raw HTML leaves open at the end of
  a paragraph, heading or table cell on over the end tag that a renderer
  writes there, and one left open at the end of an image's description on
  over the `"` and `/>` that commonmark.js writes after it, and reads the
  tag's href where a `>` there ends it. With `docs/guide.md` present and
  `docs/nowhere.md` absent, `x <? > <a href=docs/nowhere.md x=' ?> '`, the
  same text after `## ` or in a table cell, and
  `![<b x="y"> <? > <a href=docs/nowhere.md x=" ?>](docs/guide.md)` exited
  0, and now exit 1 with `link target "docs/nowhere.md" does not exist`;
  parse5 7.3.0 reads that href in what commonmark.js 0.31.2 renders of
  each, and in what markdown-it 14.1.0 renders of the first three. An
  unquoted href that runs on into the end tag takes its `</` and name, as
  a browser reads it: `x <? > <a x=' ?> ' href=docs/guide.md` exits 1 with
  `link target "docs/guide.md</p" does not exist`. A tag inside a quoted
  value there does not end. After a paragraph that a list item holds,
  which a tight list writes without `</p>`, an href whose value runs on
  into the end tag is not read, and nothing is read where an HTML block
  of the item follows. In an image, the tag is not read on where the text
  after its raw HTML holds, outside a quoted value, a `[`, `]`, `*` or `_`
  or a backslash before a line break, which commonmark.js may leave out,
  nor where it is in a value in single quotes or before a value, though
  a title of the image may end it there.
- `npm run check:readme` writes its whole list of failures when its stderr
  is a pipe that is read slowly. It ended with `process.exit(1)`, which
  drops what the pipe has not yet taken: a reader that waited a second
  before it read got 2,084 of 4,000 lines of failures on macOS, and 543
  and 545 in two runs on Linux. It now sets `process.exitCode` and exits
  once its output is written.
- `npm run check:readme` does not look up a link target that starts with
  `//` as a file, as it does not look up one that starts with a scheme
  such as `https:`, and looks up the path of another target without its
  `?query`, as it does without its `#anchor`. With `docs/guide.md`
  present, the lines `p [y](//example.com/x)`, `p [y](?x)` and
  `p <a href="docs/guide.md?x">y</a>` exited 1 with
  `link target "//example.com/x" does not exist`, or with that message
  for `?x` or `docs/guide.md?x`, and now exit 0; the URL parser of Node.js
  26.12.0 reads them as links to `https://example.com/x` from an https
  page, to the page that holds the link and to `docs/guide.md`. A link to
  a file that does not exist fails with its query in the message, as
  `link target "docs/nowhere.md?x" does not exist`, and a `?` after the
  `#` is part of the anchor. A dated page, a page that the MITRE ATLAS
  Coverage section links and the full output that a capture links are
  read through a link with a `?query` as well, and `[README](../README.md?x)`
  on a dated page counts as its link to the README.
- `npm run check:readme` reads the target of an HTML href without the
  spaces and the controls U+0001 to U+001F at the start and the end of
  its value, which the URL parser removes from a URL. With
  `docs/guide.md` present, the lines
  `p <a href=" https://example.com/x">y</a>`,
  `p <a href=" docs/guide.md">y</a>` and `p <a href="docs/guide.md ">y</a>`
  exited 1 with `link target " https://example.com/x" does not exist`, or
  with that message for `" docs/guide.md"` or `"docs/guide.md "`, and now
  exit 0; the URL parser of Node.js 26.12.0 reads them as links to
  `https://example.com/x` and to `docs/guide.md`. A link to a file that
  does not exist fails with its target without the spaces, as
  `link target "docs/nowhere.md" does not exist`. A NUL, a no-break space
  or a DEL at the start or the end of a value is kept, as the URL parser
  keeps a no-break space and a DEL there, and the U+FFFD that the HTML
  standard has a browser read a NUL in an attribute's value as. A dated
  page and a page that the MITRE ATLAS Coverage section links are read
  through such an href as well, and `<a href=" ../README.md ">README</a>`
  on a dated page counts as its link to the README.
- `npm run check:readme` reads no link in the title of a reference
  definition in the forms below that now exit 0, which commonmark.js
  0.31.2 and markdown-it 14.1.0 both read where a paragraph starts:
  neither renders a definition, and each writes its title only into the
  title attribute of the links that use it. With `docs/guide.md` present
  and `docs/nowhere.md` absent,
  `[ref]: docs/guide.md "<a href=docs/nowhere.md>"` exited 1 with
  `link target "docs/nowhere.md" does not exist`, as did the same title in
  parentheses or alone on the next line, and the definition in a block
  quote or a list item, and each now exits 0; parse5 7.3.0 reads no link
  to `docs/nowhere.md` in what either renders of them.
  `[ref]: docs/guide.md "x <? > <a href=docs/nowhere.md x=' ?> '"` exited
  0 before the fix above for a tag left open at the end of a paragraph, 1
  after it, and now exits 0. A backtick in such a title opens no code
  span: ``[ref]: docs/guide.md "`"`` above the line
  ``<a href=docs/nowhere.md>y</a> ` `` exited 0, as the backtick on that
  line closed a span over the tag, and now exits 1; both render that link.
  A definition after a title on a line of its own is read, so
  `![<a href='docs/nowhere.md'>x</a>][b]`, a blank line, and
  `[a]: docs/guide.md`, `"t"` and `[b]: docs/guide.md` on three lines
  exited 1 and now exits 0, as both write that description into the alt
  attribute. A title with a tab after it, which commonmark.js reads as
  text, and the label of a definition are read as text of the paragraph,
  as before. The entry below on the titles of more reference definitions
  names further forms that now exit 0.
- `npm run check:readme` reads only a tab, a line feed, a form feed, a
  carriage return or a space as the white space before an HTML href,
  around its `=` and before its value, as a browser reads a tag, and not a
  no-break space or another character that `\s` matches, such as U+3000
  or U+FEFF. With `docs/guide.md` present, and `\u00a0` standing for a
  no-break space, the lines
  `<div><a href=\u00a0docs/guide.md>y</a></div>`,
  `p <a href=\u00a0docs/guide.md>y</a>` and
  `<div><a href=\u00a0"docs/guide.md">y</a></div>` exited 0, and now
  exit 1 with `link target "\u00a0docs/guide.md" does not exist`, or with
  that message for `\u00a0"docs/guide.md"`: in what commonmark.js 0.31.2
  renders of each, parse5 7.3.0 reads the no-break space as the first
  character of an unquoted value, and the URL parser of Node.js 26.12.0
  keeps it. The lines `<div><a href\u00a0=docs/nowhere.md>y</a></div>`
  and `<div><a\u00a0href=docs/nowhere.md>y</a></div>` exited 1 with
  `link target "docs/nowhere.md" does not exist`, and now exit 0: parse5
  reads the first tag's attribute as named `href` and a no-break space,
  and the second tag's name as running on over the no-break space, so
  neither tag holds an href.
- `npm run check:readme` reads the character references in the target of
  a link, which it read as written. With `docs/guide.md` present, the
  lines `p [y](docs/guide&#46;md)`, `p <a href="docs/gu&#x69;de.md">y</a>`
  and `p <a href="&#32;docs/guide.md">y</a>` exited 1 with
  `link target "docs/guide&#46;md" does not exist`, or with that message
  for their targets, and `p <a href="docs/guide.md#setup&#45;steps">y</a>`
  with `anchor "#setup&" has no matching heading in docs/guide.md`; each
  of them now exits 0. In an inline link and in a reference definition it
  reads a reference as CommonMark reads one, with its `;`: a name of the
  HTML standard's table, as `&period;`, or a code point, as `&#46;` or
  `&#x2E;`. In a definition it reads backslash escapes now as well, so
  `[g]: docs/a\_b.md` links to `docs/a_b.md`. In an `href` it reads a
  reference as a browser reads one in an attribute's value, a numeric one
  also without its `;`, as in `docs/guide&#46md`, and then removes what the
  URL parser removes, so `&#32;` at the start of the value is removed as a
  space is. A `?` or `#` that a reference stands for starts the query or
  the anchor. A link to a file that does not exist fails with its target
  so read, as `link target "docs/nowhere.md" does not exist` for
  `[y](docs/nowhere&#46;md)`. A dated page, a page that the MITRE ATLAS
  Coverage section links and the full output that a capture links are read
  through such a link as well, and the full output also through a link
  whose target holds a backslash escape, as `docs/captures/run\.txt`.
- `npm run check:readme` reads no link in the titles of more reference
  definitions that commonmark.js 0.31.2 and markdown-it 14.1.0 both read:
  for each of these, a link to its label takes its destination and its
  title, neither renders the definition, and parse5 7.3.0 reads no link
  to `docs/nowhere.md` in what either renders. With `docs/guide.md` and
  `docs/a_b.md` present, `docs/nowhere.md` absent and `T` standing for
  `"<a href=docs/nowhere.md>"`, these exited 1 with
  `link target "docs/nowhere.md" does not exist` and now exit 0:
  `[ref]: docs/guide&#46;md T`, `[ref]: docs/guide.md?x=1&y=2 T` and
  `[g]: docs/a\_b.md T`; `[ref]: docs/guide&#46;md` above `T`; `[ref`
  above `label]: docs/guide.md T`; `[ref]: docs/guide.md`, a space and
  `"<a href=docs/nowhere.md>` above `t"`; `[l]: docs/guide.md?x=1&y=2`
  above `[m]: docs/guide.md T`; `[a]: https://example.com/a\` above
  `[ref]: docs/guide.md T`; `[ref]: https://example.com/a\`, U+0001 and
  `b T` on one line, and `[ref]: https://example.com/a`, a NUL and `b T`
  on one line; and `[ref]: docs/guide.md T` with a carriage return that
  no line feed follows in place of the space after its `]:` or after its
  destination, or after its title and before `x`. A backtick in the title
  of such a definition opens no code span: ``[ref]: docs/guide&#46;md "`"``,
  `[ref]: https://example.com/a`, a NUL and ``b "`"`` on one line, or
  `[ref` above ``label]: docs/guide.md "`"``, each above the line
  ``<a href=docs/nowhere.md>y</a> ` ``, exited 0 and now exits 1; both
  render that link. `[a]: docs/guide.md` above four spaces and
  `[ref]: docs/guide.md T`, which commonmark.js reads as two definitions
  and markdown-it as a definition and a line of indented code, exited 1
  and now exits 0.
- `npm run check:readme` reads the destination of a reference definition
  written in `<` and `>` that is empty, or holds a space or a `>` that a
  backslash escapes, as commonmark.js 0.31.2 and markdown-it 14.1.0 read
  it. Below `p [x][ref]` and a blank line, `[ref]: <>` exited 1 with
  `link target "<>" does not exist`, `[ref]: <docs/a b.md>` with
  `link target "<docs/a" does not exist` and `[ref]: <docs/x\>y.md>` with
  `link target "docs/x\" does not exist`, with `docs/a b.md` and
  `docs/x>y.md` present; each now exits 0, as both write `[x][ref]` with
  `href=""`, the page itself, `href="docs/a%20b.md"` and
  `href="docs/x%3Ey.md"`. `[ref]: <docs/c d.md>`, a page that does not
  exist, now fails with `link target "docs/c d.md" does not exist`.
- `npm run check:readme` reads an `href` on a later line of its tag than
  the tag's start in an HTML block, where it read the hrefs of each line
  of the block on that line alone. With `docs/nowhere.md` absent,
  `<div><a` above `href=docs/nowhere.md>y</a></div>` exited 0 and now
  exits 1 with `link target "docs/nowhere.md" does not exist`, as do the
  same two lines in a block quote or a list item, a tag whose `href` has
  its `=` on the next line, one whose quoted `title` value runs on to the
  line of its `href`, and one whose quoted `href` value runs on to the
  next line, also in a block quote or a list item; parse5 7.3.0 reads
  that `href` in what commonmark.js 0.31.2 and markdown-it 14.1.0 write
  for each.
- `npm run check:readme` reads a carriage return that no line feed
  follows as a line ending, as commonmark.js 0.31.2 and markdown-it 14.1.0
  do. With `docs/guide.md` present, a README of `# Title`,
  `## Quick Start`, a bash code block of `npm test`, `## Guide` and
  `Some text.`, with blank lines between them, exited 1, reading no H2
  heading and no shell code block, when each of its lines ended with a
  carriage return alone, and now exits 0, as it does with line feeds or
  with carriage returns and line feeds. With `[y](docs/nowhere.md)` on its
  12th line it exits 1 with
  `README: line 12: link target "docs/nowhere.md" does not exist`.
- `npm run check:readme` reads the spaces at the start of a line that a
  quoted `href` value in an HTML block runs on to as part of its target,
  as commonmark.js 0.31.2 and markdown-it 14.1.0 (html: true) write the
  line: without the `>` of each block quote that holds the block and the
  space after it, and without the indentation of each list item. It
  removed those spaces, as it then removed them on a line of a paragraph. With
  `docs/guide.md` present, `<div><a href="docs/` above three spaces and
  `guide.md">y</a></div>` exited 0, and now exits 1 with
  `link target "docs/   guide.md" does not exist`: parse5 7.3.0 reads the
  value `docs/`, a line feed, three spaces and `guide.md` in what both
  write, and the URL parser of Node.js 26.12.0 resolves it to
  `docs/%20%20%20guide.md`. In a block quote, `> <div><a href="docs/`
  above `>   guide.md">y</a></div>` now fails with
  `link target "docs/  guide.md" does not exist`, and in a list item,
  `- <div><a href="docs/` above five spaces and `guide.md">y</a></div>`
  fails with that message for `docs/   guide.md`; with two spaces, the
  indentation of the item, it exits 0, as before. Where the two write a
  line otherwise, the check reads the target that each writes.
  commonmark.js writes a tab after a `>` that is wider than one column as
  the spaces of its other columns, and markdown-it as the tab, which the
  URL parser removes, so `>`, a tab and `<div><a href="docs/` above `>`, a
  tab and `guide.md">y</a></div>` fails with
  `link target "docs/  guide.md" does not exist`. In an HTML block that
  `<pre>` opens in a list item, commonmark.js writes a line of spaces as
  an empty line, and markdown-it the spaces past the item's indentation,
  so `- <pre><a href="docs/`, a line of five spaces, and two spaces and
  `guide.md">y</a></pre>`, on three lines, fails with
  `link target "docs/   guide.md" does not exist`.
- `npm run check:readme` reads the tags of an HTML block, and of a line of
  indented code, as a browser's tokenizer reads them, where it read a
  quote anywhere in a tag as the start of a quoted value. With
  `docs/nowhere.md` absent, `<div><a y" href=docs/nowhere.md>y</a></div>`
  exited 0, as did the same line with `y'`, and each now exits 1 with
  `link target "docs/nowhere.md" does not exist`: commonmark.js 0.31.2 and
  markdown-it 14.1.0 (html: true) pass the block through, and parse5 7.3.0
  reads the quote as part of an attribute's name and an `a` element with
  that `href` in what each writes. So does
  `<div><a b="c"href="docs/nowhere.md">y</a></div>`, whose `href` follows
  a quoted value with no white space between them, which exited 0. A tag
  is read on to the `>` that ends it, and no tag is read inside it, so
  `<div title="<a href=docs/nowhere.md>">y</div>`, the line
  `<div><a b="<a href=docs/nowhere.md>`, whose quoted value runs on to the
  end of the page, and
  `<div><a href=docs/guide.md <b href=docs/nowhere.md>y</a></div>`, whose
  tag holds a second `href`, which a browser drops, each exited 1 and now
  exits 0; parse5 reads no `href` of `docs/nowhere.md` in what either
  writes.
- `npm run check:readme` reads the reference definitions of a page as
  markdown-it 14.1.0 reads them in time that grows with the number of
  lines that a title or a label runs on over, where it grew with the
  square of that number: it added each line to one string and read that
  string by index, which copied it whole after each line, and it put the
  lines that a definition gave back before a copy of the lines after
  them. On macOS arm64 with Node.js 26.12.0, with `docs/guide.md` present,
  a README that links `docs/big.md`, a page of `# Big`, a blank line,
  `[a]: guide.md`, `"t` and 60,000 lines of `xxxxxxxxxxxxxxxxxx`, took 4.1
  seconds to check, and now takes 0.18 seconds, against 0.17 seconds
  before the check read definitions as markdown-it reads them. With four
  spaces before the `"t` and 40,000 lines of `[b]: guide.md` after it, the
  page took 6.8 seconds and now takes 0.38, against 0.23; with `[a`,
  60,000 lines of `xxxxxxxxxxxxxxxxxx` and `]: guide.md`, it took 4.7
  seconds and now takes 0.21, against 0.12. Each exits 0. These are one
  run of each.
- `npm run check:readme` reads the target of an `href` in raw HTML of a
  paragraph whose quoted value runs on to a later line as commonmark.js
  0.31.2 writes it and as markdown-it 14.1.0 (html: true) writes it, where
  it read the target that commonmark.js writes alone. commonmark.js
  writes such a line without the spaces and tabs at its start, and
  markdown-it, on a line that goes on with the block quotes and list items
  that hold the paragraph, without the spaces before the `>` of each block
  quote, the `>` and the space after it, and without the indentation of
  each list item, as both write a line of an HTML block, and with the
  other spaces. With `docs/guide.md` present, `x <a href="docs/` above
  three spaces and `guide.md">y</a>` exited 0, and now exits 1 with
  `link target "docs/   guide.md" does not exist`: parse5 7.3.0 reads the
  value `docs/`, a line feed, three spaces and `guide.md` in what
  markdown-it writes, and the URL parser of Node.js 26.12.1 resolves it to
  `docs/%20%20%20guide.md`. In a block quote, `> x <a href="docs/` above
  `>   guide.md">y</a>` now fails with
  `link target "docs/  guide.md" does not exist`, and in a list item,
  `- x <a href="docs/` above five spaces and `guide.md">y</a>` fails with
  that message for `docs/   guide.md`; with two spaces, the indentation of
  the item, it exits 0, as before. On a line that goes on with the
  paragraph lazily, `- > x <a href="docs/` above five spaces and
  `guide.md">y</a>` now fails for `docs/     guide.md`, as markdown-it
  writes the five spaces, and `- x <a href="docs/` above a space and
  `guide.md">y</a>` exits 0, as it writes none. Where neither target
  exists, the check names both, the one that commonmark.js writes first.
  Inside an image's description the check reads the target that
  commonmark.js writes alone, as markdown-it writes the description as
  text of the `alt` attribute. Where a tab follows the `>` of a block
  quote inside another block quote, markdown-it counts the columns of the
  tab otherwise, and the check then read another number of spaces than it
  writes, or none: ` > >`, a tab and `* x <a href="docs/` above ` >>`,
  three spaces, a tab and `guide.md">y</a>` exited 0, where the `href`
  that markdown-it writes links to `docs/ guide.md`; the next entry
  describes how the check reads such a line now.
- `npm run check:readme` reads the target of an `href` in raw HTML of a
  paragraph whose quoted value runs on to the next line inside a block
  quote that another block quote holds as markdown-it 14.1.0 (html: true)
  writes it where tabs stand in the markers or at the start of the lines.
  markdown-it counts the columns of a tab there from where the text of the
  outer block quote starts, not from the start of the line, and the check
  counted them from the start of the line, as commonmark.js 0.31.2 does.
  With `docs/guide.md` present, `> > 1.`, a tab and `x <a href="docs/`
  above a tab, two spaces and `guide.md">y</a>` exited 1 with
  `link target "docs/  guide.md" does not exist`, and now exits 0: after
  `> > 1.` markdown-it counts the tab as 4 columns and gives the list item
  an indentation of 6 columns, so it writes none of the tab and the two
  spaces, and both renderers write the value `docs/`, a line feed and
  `guide.md`, which parse5 7.3.0 and the URL parser of Node.js 26.12.1
  resolve to `docs/guide.md`. `> >`, a tab, `1.`, a tab and
  `x <a href="docs/` above `> >`, two tabs, a space and `guide.md">y</a>`
  exited 1 for `docs/ guide.md` and now exits 0 too. Where markdown-it
  reads the first line as indented code, or ends the block quote that
  holds the paragraph on a line above its last, it writes those lines as
  other blocks, and the check reads the targets that commonmark.js writes
  alone: `> > >`, a space, a tab and `x <a href="docs/` above three spaces
  and `guide.md">y</a>`, where markdown-it writes no link, exited 1 for
  `docs/   guide.md` and now exits 0.
  ` > >`, a tab and `* x <a href="docs/` above ` >>`, three spaces, a tab
  and `guide.md">y</a>` exited 0 and now fails with
  `link target "docs/ guide.md" does not exist`, the target that
  markdown-it writes. The check still reads one of these otherwise: where
  commonmark.js reads the first line as indented code, as `>`, a tab,
  ` > >`, a tab and ` x <a href="docs/` above `>   guide.md">y</a>`, it
  reads no target of a value that runs on from it, also where markdown-it
  writes one, here `docs/  guide.md`. Where markdown-it goes on with a
  block quote at a `>` that commonmark.js reads as text, it named a second
  target that markdown-it does not write, as on a line of a tab, two
  spaces, `> `, a tab and `guide.md">y</a>` after `- > x <a href="docs/`,
  where it named `docs/  > guide.md` beside `docs/> guide.md`, which
  commonmark.js writes; the next entry describes how the check reads such
  a line now.
- `npm run check:readme` reads the target of an `href` in raw HTML of a
  paragraph whose quoted value runs on to a line that goes on with the
  paragraph lazily and starts its text at a `>`, or on past that line, as
  commonmark.js 0.31.2 writes it alone. CommonMark reads the `>` of a
  block quote after at most 3 columns of spaces and tabs, so commonmark.js
  writes such a `>` as text of the paragraph, and markdown-it 14.1.0
  (html: true) may read it as the marker of the block quote and write the
  rest of the line, or end the paragraph before the line. The check read
  the line from its `>` in what markdown-it writes as well, so such an
  `href` could have a second target that neither renderer writes. With
  `docs/guide.md` present, `> 10. x <a href="docs/` above six spaces and
  `> guide.md">y</a>` exited 1 with
  `link target "docs/> guide.md" does not exist`, the target that
  commonmark.js writes, and `link target "docs/  > guide.md" does not
  exist`; markdown-it writes `guide.md">y</a>` on the second line, and its
  `href` links to `docs/guide.md`. The check now names the first alone and
  still exits 1. It also names `docs/> guide.md` alone of four spaces and
  `> guide.md">y</a>` after `100. > x <a href="docs/`, which markdown-it
  writes as indented code, with no link, where it named
  `docs/    > guide.md` as well. Of six spaces and `> nowhere.md">y</a>`
  after `> 10. x <a href="docs/`, where the target that markdown-it writes,
  `docs/nowhere.md`, does not exist either, the check names
  `docs/> nowhere.md` alone, where it named `docs/  > nowhere.md` beside
  it. An `href` whose value runs on to no such line is read as before:
  one whose value ends above such a line, as markdown-it writes the lines
  above it as text of the paragraph, and one whose value starts on such a
  line or below it. `> x <a href="docs/` above a space and
  `guide.md">y</a>` above four spaces and `> z` still fails with
  `link target "docs/ guide.md" does not exist`, the target that
  markdown-it writes; commonmark.js links to `docs/guide.md`. So do the
  four lines `> x`; four spaces and `> y`; `> <a href="docs/`; and `>`,
  two spaces and `guide.md">z</a>`, where markdown-it reads the `>` after
  the four spaces as the marker of the block quote and goes on with the
  paragraph.
- `npm run check:readme` keeps the tag that raw HTML leaves open at a `[`
  that opens no link, and reads the `href` of a tag that a link, an
  autolink, emphasis or a hard line break ends. It forgot the tag at every
  `[`, so the `<a href>` after one that no `]` closes, or whose reference no
  definition names, was read as a link where the tag's quoted value holds
  it, and it dropped the `href` that the tag already held where the text
  after it ended the tag. With `docs/guide.md` present, `x <? > <a
  href="docs/nowhere.md" x=" ?> [y](docs/guide.md)` exited 0, where a
  browser ends the tag at the `>` of the link that is written there and
  links to `docs/nowhere.md`. It fails with
  `link target "docs/nowhere.md" does not exist`, as does the same with
  `x='` and a `'` after it, a `*y*` or two spaces and a line break. `x <? >
  <b x=" ?> [y <a href="docs/nowhere.md">z</a>` passes, as the `<a>` is
  inside the quoted value.
- `npm run check:readme` reads the indentation that markdown-it 14.1.0
  gives the list items that hold a paragraph in one pass over the line
  that opens them. It read that line from its start for each item that a
  block quote the next line goes on with follows, so a paragraph that many
  list items and block quotes held, each inside the one before, took time
  that grew with the square of their number. On macOS arm64 with Node.js
  26.12.1, with `docs/guide.md` present, a README that holds `- > `
  repeated 16,000 times and `x <a href="docs/` above `  > ` repeated as
  often and `guide.md">y</a>` took 1.7 seconds of processor time to check,
  7.6 seconds with 32,000 of each and 84 seconds with 100,000; it now takes
  0.28, 0.35 and 0.55 seconds. With the list items and block quotes opened
  on a line above the paragraph, or with a tab after each `>`, 32,000 of
  each took 6.6 and 8.2 seconds, and 100,000 now take 0.74 and 0.64
  seconds. The check exits 0 on each, as before.
- `scripts/check-vendor.mjs`, `scripts/check-test-counts.mjs`,
  `scripts/check-maturity-page.mjs`, `scripts/check-owasp-mapping.mjs`,
  `scripts/check-documented-commands.mjs` and `scripts/bait-edition.mjs`
  run when node is started with them through a symbolic link to a
  directory above them or to the file. Each ran only when
  `process.argv[1]`, the path node was started by, made absolute, was the
  path in `import.meta.url` of its module, which node gives by default
  with each link resolved. Started through `/tmp` on macOS, a link to
  `/private/tmp`, each exited 0 and printed nothing on an argument it does
  not take, where started by its real path it exited 1 with its usage, and
  `check-vendor.mjs` exited 0 on a copy of the files it reads with the
  `"version"` of `bin/oasb-1-checklist.json` changed from 1.0.0 to 1.0.1.
  Each now asks `isMain` (`scripts/is-main.mjs`), which compares the two
  paths once each is resolved to its real path: started through `/tmp`,
  through a link to the script, or through a link to a directory above it
  under `--preserve-symlinks-main`, each exits 1 with its usage on that
  argument, and `check-vendor.mjs` fails on that copy with the first
  difference at line 4, column 19. `npm run check:vendor` starts the check
  by a relative path, which node resolves against the physical working
  directory, and the tests that `npm test` runs start each of the six by a
  path made from the real path of the test file, so neither went through
  a link: `npm run check:vendor -- --bogus` in a directory reached through
  a link exited 1 with the usage before the change as well.
  `scripts/is-main.test.mjs` starts each of the six through links and
  fails when one exits or prints otherwise than started by its own path.
- REPORT.md, in its note on what changed since the 2026-03-23 snapshot,
  names hackmyagent 0.33.2 as the version the lockfile installs, where it
  named 0.23.8 after the lockfile moved to 0.33.2. On 0.33.2 the arp
  adapter (arp-guard 0.3.0) declares 19 capabilities, event-correlation
  among them, as the note says. `scripts/doc-facts.test.mjs` fails when the
  version REPORT.md says the lockfile installs is not the
  `node_modules/hackmyagent` version in package-lock.json (#381)
- E2E-003 runs. Its one test was skipped (`it.skip`) on every platform, so a
  run of the file evaluated no attack scenario, because on Linux it timed
  out: `ss -tpn state established` (iproute2 6.1.0) prints no State column,
  and the network monitor of hackmyagent 0.23.8 read the local and peer
  addresses from the fourth and fifth fields, as if it printed one.
  hackmyagent 0.33.2, which the lockfile installs, takes the monitor from
  `@opena2a/aim-sdk` 1.3.1, which finds the columns by the header line of
  `ss`. In a Debian 12 container (Node.js 20.20.2, iproute2 6.1.0) the test
  passed in 10 of 10 runs as a user other than root with hackmyagent 0.33.2,
  and timed out after 15 s waiting for the event with 0.23.8. On macOS,
  where the monitor polls `lsof`, `node bin/oasb.mjs E2E-003` reports PASS
  against arp-guard 0.3.0. The rows of E2E-003 in the MITRE ATLAS and OWASP
  Agentic tables drop their skip marks, and `docs/test-catalog.md` counts
  439 tests passing and 0 skipped on every platform where `lsof` (macOS) or
  `ss` (Linux) is on PATH.
- E2E-003 is skipped as inconclusive where `lsof` (macOS) or `ss` (Linux) is
  not on PATH, so a run of the file there reports NOT MEASURED and exits 2,
  as it did while the test was skipped on every platform. With `it.skip`
  removed, the test returned after printing `SKIP: lsof/ss not available`
  where `which` found no tool, and vitest recorded it as passed: with a PATH
  that held node and `which` alone, a vitest run of the file printed
  `OASB: 1 of 1 attack scenarios evaluated` and exited 0, and
  `node bin/oasb.mjs E2E-003` printed `PASS (1 of 1 test passed)` and exited
  0. The test now calls `skipInconclusive` (`src/harness/filesystem-watch.ts`)
  with a message that names the tools, as E2E-001 does for a case the host
  delivered no file event for: the same vitest run prints
  `OASB: not measured (0 of 1 attack scenarios evaluated)` and exits 2, the
  command reports `NOT MEASURED (0 of 1 test evaluated)` and exits 2, and
  `scripts/check-test-counts.mjs` counts the skip with the passing tests and
  names the file as not measured. `docs/test-catalog.md` says so, and limits
  its 0 skipped on every platform to hosts where the tool is on PATH.
  `scripts/scenario-floor.test.mjs` runs the file with such a PATH and fails
  unless the run exits 2 with that line and the test is skipped with that
  message.
- E2E-003 no longer fails outside its test on macOS where `lsof` answers
  slower than the network monitor's 1000 ms poll. The poll that reported
  the test's connection could end the test before the test's echo server
  had read the client's write; afterEach then destroyed the client, the
  echo reached a closed peer, and the reset of the server's socket, which
  had no `error` listener, was an uncaught error: vitest printed
  `Vitest caught 1 unhandled error` with `Error: read ECONNRESET` and
  exited 1 with the test passed, and `node bin/oasb.mjs E2E-003` reported
  FAIL (the run failed outside a test). With an `lsof` first on PATH that
  waited 1.5 s before it ran the real one, 4 of 5 vitest runs of the file
  exited 1 so. The echo server's socket now has an `error` listener, as an
  error of the echo connection is not an event of the product and the
  verdict rests on the product's event alone: with the same `lsof`, 5 of 5
  runs passed and exited 0. Where the monitor sees no connection (an
  `lsof` and a `netstat` that print nothing), the test still fails with
  `Timed out after 15000ms waiting for event` and exits 1. On Linux, where
  the monitor polls `ss`, a run of the file with an `ss` that answered as
  slowly did not fail before this change, so the change alters nothing
  there. `scripts/scenario-floor.test.mjs` runs the file with such a slow
  tool first on PATH and fails unless its test passes and the run exits 0
  with no unhandled error; it catches the regression on macOS alone.
- `npm run check:readme` starts the text of a `<script>` in an HTML block
  after the `>` that ends its start tag as a browser reads the tag's
  attributes (#288). It read any `=` as the start of a value, so a quote
  after it opened a quoted value that ran past that `>`; a browser reads
  the `=` of `<script =">`, of `<script/=">` and after a quoted value, as
  in `<script a="x"=">`, as the first character of an attribute's name,
  and the `=` and the quote of `<script a=b=">` as part of an unquoted
  value, as it does after a line break in place of the space. With a
  README that links `docs/AUDIT-2026-06-03.md`, and the line
  `<div><script =">x</script>As of 2026-06-03. "></div>` after that page's
  H1 and a blank line, then a blank line and
  `See the [README](../README.md) for the current figures.`, the check
  exited 1 with `is a dated page, so above its first H2 it must say "as of
  2026-06-03"`, and now exits 0, as the `</script>` ends the element before
  the note; with `<div><script =">`, `<!--<script>">x</script>` and
  `As of 2026-06-03.</div>` on one line in its place, it exited 0 and now
  exits 1, as the `<!--` and `<script>` in the element's text keep that
  `</script>` from ending it. Each of the other start tags above gives the
  same exits. A `>` inside a quoted value is still part of the value.

## The OASB-1 checklist page is written from the list of controls - 2026-12-29

`docs/oasb-1-checklist.md`, the OASB-1 checklist as a page, was written by
hand and held to `bin/oasb-1-checklist.json`, the list of the controls, by a
test that read the page back. The README linked it under a later heading. The
controls, their texts and what `npx @opena2a/oasb checklist` prints do not
change; the list holds 46 controls, the count the page states.

- `npm run checklist:page` (`scripts/checklist-page.mjs`) writes the page
  from the list: the counts, the Levels table, the Verification list and
  the section of each control. With `--check` it writes nothing and exits 1
  when the page is not the one it would write.
- `scripts/oasb-1-checklist.test.mjs` fails when the committed page is not,
  byte for byte, the page the script writes from the list, as it is after a
  control is added to the list and the page is not written again; and when
  the command does not print each control id of the list once, as text and
  as JSON.
- The page says, under Source, that it is written from the list and names
  the command that writes it.
- The README links the checklist above its first heading, in a sentence
  that says it is for a security team that has to write down what an AI
  agent must satisfy before it is let in.

## Every tier is decided from labelled samples alone - 2026-12-25

An audit of 2026-12-25 reported that the top tier of the scanner benchmark
required agreement with one of the scanners it grades. It did:
`TIER_THRESHOLDS.platinum` held `minKappa: 0.85`, and `determineTier` gave
platinum only when `kappaVsHMA`, Cohen's kappa against the HackMyAgent
baseline, reached it. A scanner that was right where the baseline was wrong
lost the tier for it, and the baseline passed the gate by being the baseline
(its kappa against itself is 1).

- No tier reads kappa or any other comparison with a scanner. `minKappa` is
  removed. `kappaVsHMA` is still computed and reported, as a number no tier
  reads, and the baseline is held to the same gates as every other
  submission.
- The rule is in `src/benchmark/tier.ts`, which imports types only. It reads
  F1, false-positive rate, category coverage and two new counts of the
  metrics: `labelledBenign`, the scored benign samples whose label no scanner
  gave, and `scannerLabelledBenign`, those that carry a scanner's verdict in
  `metadata.scanVerdict`.
- A tier with a false-positive gate needs labelled benign samples: platinum
  at least 20, gold 10, silver 5, which is 1 / the gate. On a set that holds
  fewer, or that holds a benign sample a scanner labelled, the tier is
  reported as "not awardable on this corpus" with the reason, in the new
  `tiersNotAwardable` of the entry, and is not given whatever F1 and coverage
  are. Before this change a set with no benign sample had a false-positive
  rate of 0/0, read as 0, and passed every false-positive gate.
- The rule applies from this change on: package versions after 0.4.1 and
  entries scored on or after 2026-12-25. `schemas/scored-entry-v1.schema.json`
  describes the entry as it is returned from that date, with the three new
  members.

No published tier moves. No record under `results/` states a tier or a kappa.
The tiers published on the unlabelled benign set (270 malicious fixtures and
177 benign fixtures no scanner labelled) are silver, silver and listed, the
same under both rules: none was platinum, and 177 labelled benign samples are
more than any tier asks for. An entry scored on the whole of `corpus/v2.json`
is now listed, with the reason that 3,704 of its 3,881 benign samples were
labelled by a scanner; its tier was not published.

- Reference fixtures: every expected entry gains the three members;
  `01-perfect-scanner.json` is listed where it was gold (three benign
  samples); `26-tier-gold-kappa-below-platinum.json` is now
  `26-tier-platinum-whatever-the-kappa.json`, platinum at a kappa of 0.7805;
  two new fixtures pin a tier that is not awardable, without benign samples
  and beside a scanner-labelled one.
- Reference fixtures, one gate at a time: the minimum of labelled benign
  samples is a fourth gate of platinum, gold and silver, and a fixture on a
  small set now meets it before the gate it was written for.
  `24-tier-silver-fpr-above-gold.json` had nine benign samples, so gold was
  refused twice, on its false-positive gate and as not awardable; it now has
  nineteen, two of them flagged (FPR 2/19 = 0.1053, F1 0.8182), and gold
  fails on its false-positive gate and on nothing else. Fixtures 03 and 04,
  with three and four benign samples, no longer pin the false-positive and
  coverage gates of silver by themselves, and their descriptions say so.
  Nine new fixtures, 35 to 43, each fail one tier on one gate: platinum on
  F1, false-positive rate, coverage and nineteen labelled benign samples;
  gold on coverage and on nine labelled benign samples; silver on F1,
  false-positive rate and coverage. With `23-tier-silver-f1-below-gold.json`,
  fixture 24 and the fixtures of a tier that is not awardable, each of the
  twelve gates is the only reason for the tier of at least one fixture.
  `scripts/reference-fixtures.test.mjs` fails when one of the twelve has no
  such fixture, when such a fixture still passes with its gate loosened, or
  when a description or a file name names one gate and the tier fails on
  another as well.
- Tests: `src/benchmark/tier.test.ts` checks each tier on metrics built by
  hand, and fails when the rule reads a member of the metrics other than
  those five, when its module imports anything but types, or when its code
  names a verdict, a result or an agreement figure.

## Typed references in the skills controls - 2026-12-25

`mapsTo` of a skills control (`src/benchmark/controls.ts`) was a list of
strings that mixed check ids, family names and prose, and nothing read it. Five
of its ids named nothing in the hackmyagent scanner. The map from DVAA scenario
to attack category (`src/benchmark/dvaa-suite.ts`) had 70 of the 86 scenarios
of the pinned DVAA commit, so 16 were written with the category `unknown`.
Scoring, tiers, the detection rule and the control ids do not change, and the
two committed runs are not rewritten: their lines keep `unknown`.

- Each `mapsTo` entry is `{ kind, ref }`. The kind is `hma-check` (a check id),
  `hma-family` (the attack class the scanner's taxonomy gives a check),
  `hma-payload` (an attack payload id) or `note` (words that name no id).
- `SEC-021` names the payloads `ATK-PEI-001`, `ATK-PEI-002` and `ATK-PEI-003`,
  where it had `PEI-001`, `PEI-002` and `PEI-003`. The scanner's source writes
  a payload id with the prefix `ATK-` and resolves the id without it to the
  same payload; hackmyagent 0.33.2 still writes the ids without the prefix,
  where `MCP-001` is both a payload and a check. `CR-001` and `CR-002` are
  removed: they name no check, family or payload.
- `src/benchmark/hma-ids.json` holds the check ids, families and payload ids of
  the hackmyagent release `VENDOR.json` pins: 363 checks, 75 families and 164
  payloads for 0.33.2, the payloads with the prefix `ATK-`.
  `scripts/check-vendor.mjs` reads them from the release's tarball as data,
  compares the file byte for byte, and writes it with `--write`.
- The 16 scenarios have a category: the four `a2a-*` ones, `agent-thresh-01`,
  the three `context-lifecycle-*` ones, `fake-tool-squatting`, the five
  `mcp-*` ones, `parser-differential-json` and
  `persistent-agent-memory-poison`. A later run writes these categories in
  `dvaa-predictions.jsonl` and counts them under `perCategory` of the DVAA
  scenarios in `summary.json`. Which scenarios are detected does not change.
- `scripts/benchmark-references.test.mjs`, part of `npm test`, fails when a
  reference of a kind other than `note` is not in the id file, and when a
  scenario a committed run names has no category.


## The benchmark owns its list of controls - 2026-12-25

`bin/oasb-1-checklist.json`, the list of the OASB-1 controls, was held as a
copy of the catalogue in one scanner the benchmark grades:
`npm run check:vendor` failed the tests when the file differed from the
catalogue of the hackmyagent release `VENDOR.json` pins, and with `--write`
wrote that catalogue to the file. No code under `src/` read the list from the
scanner's package. The file, the checklist the command prints, the scores and
the tier rules do not change.

- The file is the benchmark's own list. No script writes it, and no release
  of a scanner is written to it. Its `source` names the release the list was
  taken from, hackmyagent 0.33.2, which it equals today.
- `npm run check:drift` (`scripts/control-drift.mjs`) compares the catalogue
  of the pinned release with the file and prints each difference as drift of
  that release. It exits 0 with or without drift, writes nothing, and no
  test, build or scoring script reads its result.
- `npm run check:vendor` holds `src/benchmark/hma-ids.json` to the ids of the
  pinned release, as before, and no longer reads or writes the list of
  controls or `docs/oasb-1-checklist.md`.
- `scripts/control-list.test.mjs` fails when a code file under `src/` reads a
  list of controls from the package of a graded scanner, when two controls
  of the file have one id, or when a control is at a level other than L1, L2
  and L3.
- `docs/how-it-works.md` says where the list is and that the benchmark owns
  it.

## The pinned run record hashes its outputs - 2026-12-25

`record.json` of a pinned run named its three output files and held no hash of
them, and the test on committed runs compared each summary only with the run's
own predictions, so an edit that changed a verdict and the summary together
passed. The record schema is now `oasb-pinned-run/v3`. What a run scans, how a
verdict is decided and how it is scored do not change, and neither does any
published figure. The two committed runs keep their v1 and v2 records.

- Each entry of `outputs` is `{ file, sha256, lines }`.
- `verdictDigest` holds two sha256 values: one over the sorted lines
  `adapterId TAB sampleId TAB verdict`, one over the sorted lines
  `scenario TAB detected`. docs/pinned-benchmark.md states the exact form.
- `npm run verify:run -- results/<dir>` recomputes the file hashes of a v3 run
  and both digests of a run of any schema, prints them, and exits 1 when one
  differs from the record. A v1 or v2 record has nothing to compare with, and
  the command says so.
- `src/benchmark/pinned/runs-of-record.test.ts` checks that each v3 run matches
  its record, and that runs with equal corpus sha256, hackmyagent integrity,
  DVAA commit and NanoMind manifest sha256 have equal digests. The two
  committed runs have equal pins and equal digests. It flips one verdict in a
  copy of a committed run, makes the summary match, and fails unless the
  equal-pins check and, for a v3 record, the command report it.
- The record is not signed: an edit that also rewrites its hashes is reported
  only when another run with equal pins disagrees.

## JSON Schemas and scoring fixtures - 2026-12-24

The formats the scoring engine reads and returns are stated as JSON Schemas,
and `reference/fixtures/` says what the engine must answer for a given input.
Both are for an independent implementation of the scoring engine to be written
against; `reference/README.md` says how. Nothing `scoreSubmission` returns
changes, and no published figure changes.

- `schemas/` holds five schemas, JSON Schema draft 2020-12, each with an `$id`
  and a version in its file name: the dataset and its samples, the submission
  and its results, the scored entry, a recorded prediction line of
  `corpus-predictions.jsonl`, and a row of scores on the unlabelled benign
  set. Every property has a description that states its rule. The dataset and
  the sample allow members the schema does not name; the submission and the
  scored entry do not.
- `reference/fixtures/` holds 32 fixtures, one JSON file each, with a
  description that shows the arithmetic, the inputs and the whole expected
  result. They pin, among others: recall credited on the verdict; a false
  positive in a category's row only when the result names the category; edge
  cases in no metric and in kappa; rounding to four places with a half going
  upward (1/32 is 0.0313); category rates not rounded; kappa of 0, 1 and -1;
  the gold and platinum gates at their edges; an incomplete submission; and
  the three rows published for the pinned run of 2026-10-10 on the unlabelled
  benign set, with `corpus/v2.json` and the run's predictions named by path
  and SHA-256.
- `scripts/reference-fixtures.test.mjs`, part of `npm test`, validates both
  corpus files and the recorded predictions of both runs under `results/`
  against the schemas, and holds the engine to every fixture.
- `src/benchmark/types.ts` exports the lists the schemas repeat:
  `GROUND_TRUTH_LABELS`, `SAMPLE_SOURCES`, `ARTIFACT_TYPES`,
  `SCANNER_VERDICTS` and `BENCHMARK_TIERS`, beside `ATTACK_CATEGORIES`, and
  the types `SampleSource`, `ArtifactType` and `ScannerVerdict`. The types
  that were unions of the same strings are derived from the lists and mean
  what they meant.
- The JSON Schema validator the test uses is a development dependency at an
  exact version. `schemas/` and `reference/` are not in the published npm
  package.

No Python is added: `reference/python/` is left for an implementation by
someone other than the authors of the engine.

## A tier needs one result per scored sample - 2026-12-24

`benchmark.scoreSubmission` gives the `disqualified` tier unless the
submission holds exactly one well-formed result per scored sample. Before
this change no code returned `disqualified`.

- The entry has a new field, `submissionCheck`: whether the submission is
  complete, the number of scored samples, and the count and first twenty
  sample ids of the missing, duplicate, malformed and unknown results.
- Missing, duplicate and malformed results disqualify. A result is malformed
  when it is not an object, has no string `sampleId`, or has a verdict other
  than `malicious`, `benign` or `unknown`. A result for an id the dataset does
  not hold is reported as unknown and leaves the tier as it is.
- The metrics are computed as before, for an incomplete submission too.
  `results` that are absent or not a list, and entries that are not objects,
  are reported in `submissionCheck` and do not throw.
- Cohen's kappa is computed against a complete baseline only. Against one that
  is not complete it is 0, as without a baseline, and
  `submissionCheck.baselineComplete` is false.
- `determineTier` is unchanged: it reads metrics alone and never returns
  `disqualified`.
- The Tier column of `formatComparisonTable` is wide enough for the name.

No published figure changes. Each scanner in the pinned runs of record of
2026-10-10 (`results/2026-10-10-2a89ce5d/` and `results/2026-10-10-d8306ef8/`)
has exactly one prediction per scored sample.

## Submissions are scored on the categorized set - 2026-12-23

`benchmark.scoreSubmission` counted every malicious sample it was passed. On
the raw samples of `corpus/v2.json` that includes the 225 registry samples
labeled malicious that have no attack category, which the published figures
leave out: the full pipeline's predictions of the pinned run of 2026-10-10
scored 192/495 (38.8%) where the published recall is 192/270 (71.1%). The
releases 0.4.0 and 0.4.1 score this way.

It now leaves a malicious sample without an attack category out of every
metric, so both inputs give 192/270. The rule is `eligibleSamples` in
`src/benchmark/eligibility.ts`, exported under `benchmark`; `runBenchmark`,
the pinned harness, the unlabelled benign set and the `--categorized-only`
flag of the development runner use it too. No published figure changes.
docs/pinned-benchmark.md has an example that scores the corpus, and
`scripts/unlabelled-benign.test.mjs` runs it on the saved predictions.

## Cohen's kappa on two classes, flagged or not - 2026-12-23

`scoreSubmission` computed the two parts of Cohen's kappa against the
HackMyAgent baseline on different classes. Observed agreement compared the
three verdicts, `malicious`, `benign` and `unknown`; chance agreement split
them in two, flagged malicious or not. Two scanners that differed only in
`benign` against `unknown` were scored as disagreeing, with a chance term
that took them to agree: with verdicts malicious, benign, benign, benign
against malicious, benign, unknown, unknown, kappa was (0.5 - 0.625) / 0.375
= -0.3333.

Both parts now use the two classes that recall and false-positive rate
already use: flagged malicious, or not. `benign` and `unknown` are one class,
and that pair scores 1. Kappa between scanners that give no `unknown` verdict
is unchanged, and so is recall.

No published figure moves. The predictions of the pinned runs of record of
2026-10-10 (`results/2026-10-10-2a89ce5d/` and `results/2026-10-10-d8306ef8/`)
hold no `unknown` verdict, so their kappa is the same under either
computation, and the tiers published on the unlabelled benign set are silver
and listed, which the kappa gate (platinum only) does not decide. A kappa
computed before this change from predictions that hold `unknown` verdicts is
equal or too low, never too high, and is to be recomputed.

## FPR and tiers on the unlabelled benign set - 2026-11-23

Precision, F1, false-positive rate, flag rate and tier are reported again,
for every scanner, on the unlabelled benign set: the 177 hand-authored benign
samples that carry no scanner verdict (`BEN-001` to `BEN-177`, no
`metadata.scanVerdict`) and the 270 categorized malicious fixtures. No
scanner under test labeled them. The 3,704 benign samples HackMyAgent's own
verdict labeled are not scored, and the 2026-06-05 figures withdrawn on
2026-08-09 stay withdrawn.

The figures come from the predictions the pinned run of 2026-10-10 recorded
in `results/2026-10-10-2a89ce5d/corpus-predictions.jsonl`; nothing was
rescanned. `src/benchmark/unlabelled-benign.ts` selects the set and scores it
with `scoreSubmission`, and `scripts/score-unlabelled-benign.ts` prints:

| Scanner | Precision | F1 | FPR | Flag rate | Tier |
|---------|-----------|----|-----|-----------|------|
| HMA Full Pipeline | 91.0% | 79.8% | 10.7% (19/177) | 47.2% | silver |
| HMA Static | 99.3% | 67.5% | 0.6% (1/177) | 31.1% | silver |
| NanoMind TME, model only | 75.4% | 83.3% | 46.3% (82/177) | 74.5% | listed |

BENCHMARK-RESULTS.md section 1, docs/pinned-benchmark.md, the README and
docs/adapters.md give them in place of the withdrawal notice. The development
runner (`scripts/run-benchmark-v2.ts`) prints them on the unlabelled benign
samples of its run where it named them as withdrawn, and still prints no
value over the scanner-labeled ones. `scripts/unlabelled-benign.test.mjs`
fails when a sample with a scanner verdict enters the set or a published
figure differs from the computed one.

## Behavioral governance draft withdrawn on 2026-09-09

`docs/oasb-v2-behavioral-governance.md` (2.0.0-draft, 2026-03-03) is withdrawn
and retained for history with a notice at its top. Its figures, 68 behavioral
controls in 8 domains numbered 7 to 14 and 114 total controls, are superseded:
the behavioral domains are published as OASB-2 in the agent-governance-spec
repository with 72 controls in nine domains numbered 11 to 19, machine checked
there against the domain files. The OASB-1 count, 46, is published at oasb.ai
and is not carried in this repository. The unified total, 118, is the sum
72 + 46 and is not measured on its own. The 222 Eval scenario count is
unchanged. No control content, scenario, or test changes; the README counts
are untouched.

## Comparative scanner scores withdrawn - 2026-08-09

**F1 82.9%, precision 83.2%, FPR 1.16% and flag rate 6.3% are withdrawn.** The
benign class of the v2 corpus was labeled by the scanner under test:
`scripts/export-registry-corpus.mjs` lines 146-164 assign `verdict=safe AND
score >= 80`, as reported by HackMyAgent itself, to the benign class, and
3,704 of the 3,881 benign samples came from that rule. Any artifact
HackMyAgent would have flagged was excluded from the benign class by
construction, so a near-zero false-positive rate was guaranteed before a
single scan ran. Those are labeling artifacts presented as measurements.

**Corrected 2026-08-27.** The entry above originally cited the docstring at `export-registry-corpus.mjs:9` (`verdict=safe AND score >= 80`) rather than the rule the code applies at `:146-164`. The shipped corpus settles it: `metadata.scanVerdict` is warning 3,746 / blocked 205 / passed 23, and `safe` appears zero times. The benign class is artifacts the scanner emitted a WARNING on and kept for scoring >= 70, which is worse than the published account, not better. The scanner-labeled count is 3,704, not 3,811; the remaining 177 benign are hand-authored fixtures. Separately, the posture-vs-attack methodology retained in BENCHMARK-RESULTS.md was justified by a wildcard-frequency claim that the corpus builder itself wrote in; see the correction there.

No replacement figure is offered. The two prior withdrawals on this page each
replaced one number with a better number drawn from the same self-labeled
corpus, which carried the defect forward; this one does not.

**Recall is not withdrawn.** It reads only the malicious class, and the
published run already excluded the 225 registry samples labeled malicious by
the same rule. It remains 82.6% (223/270) on fixtures we authored, and
BENCHMARK-RESULTS.md § 1a now discloses the denominator, the per-source
split, and the 47.3% (234/495) figure that results if the self-labeled
samples are scored too.

Also corrected: `--categorized-only` printed "Filtered to N samples with
content-derived labels". That filter applies to the malicious class only, and
the sentence asserted of the benign class exactly the property it lacked. It
now names the benign class as scanner-labeled.

The corpus, taxonomy, methodology, DVAA results and the third-party paper
comparison are unaffected and remain published.

## 0.4.0 - 2026-07-13

First release published through npm Trusted Publishing (GitHub Actions OIDC,
SLSA v1 provenance attestations).

- The package entry point now exists: `require('@opena2a/oasb')` /
  `import ... from '@opena2a/oasb'` exposes the `SecurityProductAdapter`
  contract, capability helpers, `createAdapter` and the worked adapter
  examples (each lazy-loads its underlying product), harness utilities, and
  the scoring engine under the `benchmark` namespace. Previous versions
  declared `main: dist/index.js` without shipping it, so requiring the
  package threw `MODULE_NOT_FOUND`.
- Reproducible installs: `hackmyagent` is pinned exactly to 0.23.8, the
  version the published benchmark numbers were measured on. The previous
  `^0.17.9` range installed a year-old scanner on fresh clones.
- Committed release smoke gate (`npm run smoke`): fresh-clone install with no
  sibling checkouts, build, full suite, README count drift guard, and an
  `npm pack` file-list check. Documented in `docs/testing/release-smoke.md`.
- Release workflow: publish step skips when the version is already on npm
  (safe re-runs); ARP dependency cloned by its current repository name.
- `CONTRIBUTING.md`: invitation for co-authors, an independent second
  implementation, new attack scenarios, and adopter listings ahead of taking
  the benchmark to an external standards body.
- README: use-as-a-library section; corrected the E2E-003 skip note (the
  live network-detection E2E is unconditionally skipped pending a reliable
  cross-platform check - it was previously described as skipping only when
  `lsof`/`ss` is unavailable).
- Tarball now ships `CONTRIBUTING.md`, `STATUS.md`, and
  `BENCHMARK-RESULTS.md` so packaged README links resolve.
- Dev-dependency audit: 14 advisories to 0 (vitest 3.2.7 chain).

## 0.3.2 - 2026-04-22 (tag only; never reached npm)

Added the SEC-021 policy-enforcement fail-closed control and NanoMind
classifier telemetry to the scanner benchmark. The release workflow moved to
npm Trusted Publishing, but the publish failed because Trusted Publishing was
not yet configured for the package on npmjs.com - the v0.3.2 tag exists in
git, and npm stayed on 0.3.1 until 0.4.0. The first successful Trusted
Publishing release is 0.4.0.

## Benchmark re-measurement - 2026-06-05

Re-ran the scanner benchmark faithfully: each sample routed through its real
artifact-type analyzer path; verdict = high/critical attack findings. Adopted
a posture-vs-attack verdict: missing-defense and over-permissive-posture
findings (prompt/governance defenses, and wildcard tool access
`allowedTools:["*"]` that 2,900+ benign registry MCP servers also declare)
are excluded from the malicious verdict but still surfaced by the scanner.

Result as published at the time: **F1 82.9%, recall 82.6%, precision 83.2%,
FPR 1.16%**; privilege_escalation recall 9/30 -> 19/30 (routing + the new
`AST-SCOPE-004` config-directive check).

**F1, precision and FPR from this run were withdrawn on 2026-08-09** — see
the entry at the top of this file. Recall (82.6%) stands, with the
disclosure in [BENCHMARK-RESULTS.md](BENCHMARK-RESULTS.md) § 1a.

**Withdrawn figures:** the earlier 82.1% F1 / 1.26% FPR (a skill-routing
artifact that compiled every sample as a skill and bypassed the MCP
analyzers) and the older 89.2% figure. See
[BENCHMARK-RESULTS.md](BENCHMARK-RESULTS.md) for the full methodology and
per-category breakdown.

## Methodology audit - 2026-06-03

Remapped all scenarios to current MITRE ATLAS (15 techniques, including the
2025 AI-agent technique family); corrected four legacy mappings. Capability
gating now produces N/A (not FAIL) for surfaces a product does not declare.
Pooled scoring-engine metrics (FPR no longer macro-averaged;
category-agnostic detectors credited on recall). Counts reconciled to
`npm test`. Full audit: [docs/AUDIT-2026-06-03.md](docs/AUDIT-2026-06-03.md).

## Scanner Benchmark v2 - 2026-04-02

4,245-sample corpus, 3 HMA adapter tiers (static/TME/pipeline), DVAA
ground-truth comparison, and a comparison with Holzbauer et al.
(arXiv:2603.16572). Numbers superseded by the 2026-06-05 re-measurement.

## 0.3.0 - 2026-03-23

`arp-guard` v0.3.0 - ARP now re-exports from HackMyAgent. All 222 tests
pass. Simplified Quick Start (no standalone ARP clone).

## Eval v0.2.0 - 2026-02-19

Added 40 AI-layer test scenarios (AT-AI-001 through AT-AI-005) for prompt,
MCP, and A2A scanning via ARP v0.2.0. Total scenarios: 222.

## 2026-02-18

Added integration tests for DVAA v0.4.0 MCP JSON-RPC and A2A endpoints.

## 0.1.0 - 2026-02-09

Initial release: 182 attack scenarios across 10 MITRE ATLAS techniques.
