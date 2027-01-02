# Release smoke test

Run before every release (tag push), after the version bump commit:

```bash
npm run smoke
```

The script (`scripts/release-smoke.sh`) simulates a first-time user and guards
the claims this repository publishes:

1. **Fresh-clone install.** Clones the current HEAD into a temp directory with
   no sibling checkouts and runs `npm ci`. Catches dependencies that only
   resolve because of local state (a sibling `../arp` checkout, a stale
   `node_modules`, an unpinned range that drifted from the measured version).
   Before installing, `scripts/check-readme.mjs` (also `npm run check:readme`,
   which compares the test counts too, see step 3) checks the README layout:
   under 400 lines, "Quick Start" is the first H2
   and starts before line 40, a shell command appears before line 30, and
   the relative links it reads resolve, in the README, in the pages that
   took its text (`README_PAGES` in `scripts/readme-counts.mjs`) and in each
   other `.md` page a reader reaches from them by those links, each link
   from the directory of the file it is in. It reads three link forms:
   inline links (`[text](path)`, with an optional title in `""`, `''` or
   `()`, and a path written `<path>` or holding balanced parentheses,
   `[text](docs/a(b).md)`), whose path and title may start on the next line
   of their paragraph, reference definitions at the start of a line
   (`[label]: path`), written within one line, whose path written `<path>`
   may be empty or hold spaces, and HTML `href` attributes, quoted or not
   (`href="path"`, `href='path'` or `href=path`). It reads the path of an
   `href` without the tabs and line breaks that a browser removes from a
   URL: in a paragraph and in an HTML block a quoted value may run on to
   the next line. In an HTML block the renderers leave out only the spaces
   before the `>` of each block quote, the `>` and a space after it, and
   the indentation of each list item, so the other spaces at the start of
   the line are part of the path. In a paragraph commonmark.js leaves out
   the spaces and tabs at the start of that line, and markdown-it, on a
   line that goes on with the block quotes and list items that hold the
   paragraph, only those markers and that indentation, as in an HTML
   block, counting the columns of a tab in a block quote inside another
   from where the text of the outer block quote starts; the check reads
   the path that each writes. Where markdown-it reads the first line as
   indented code, or ends a block quote that holds the paragraph on a line
   above its last, it writes those lines as other blocks, and the check
   reads the path that commonmark.js writes. It reads that path alone too
   of a value that runs on to a line that goes on with the paragraph lazily
   and starts its text at a `>`, or on past that line, as commonmark.js
   writes that `>` as text, where markdown-it may read it as the marker of
   a block quote that holds the paragraph, or end the paragraph before that
   line; a value that runs on to no such line, one that ends above it or
   starts on it or below it, is read as on any other line.
   It reads one kind of input otherwise: where commonmark.js reads the
   first line as indented code and the value runs on from it, the check
   reads no path, also where markdown-it writes one.
   `<div><a href="docs/` above three spaces and
   `guide.md">y</a></div>`, and `x <a href="docs/` above three spaces and
   `guide.md">y</a>`, fail with
   `link target "docs/   guide.md" does not exist`. On a line of indented
   code an `href` is read when its value ends on that line. In an HTML
   block a tag may run on over its lines, and a quote in an attribute's
   name opens no quoted value, as a browser reads the tag: `<div><a` above
   `href=docs/nowhere.md>y</a></div>`, and
   `<div><a y" href=docs/nowhere.md>y</a></div>`, fail with
   `link target "docs/nowhere.md" does not exist`. It reads the path
   without the spaces and the controls U+0001 to U+001F that a browser
   removes from the start and the end of a URL as well:
   `href=" docs/guide.md "` links to `docs/guide.md`.
   It reads the character references in a path as a renderer and a browser
   read them: `[y](docs/guide&#46;md)` and `href="docs/gu&#x69;de.md"` link
   to `docs/guide.md`.
   It checks a `#anchor` only in links to `.md`
   files. Other forms, such as a definition on the same line as a list
   marker (`- [label]: path`), are not checked. A linked `.md` page whose
   file name carries a date (`docs/AUDIT-2026-06-03.md`) must say "as of"
   that date and link to the README above its first H2: its counts are those
   of that day and nothing compares them with the suite. Reference detail
   belongs in `docs/` (for example `docs/test-catalog.md`), linked from the
   README.
   This step runs the checker with `--no-counts`: vitest is not installed
   yet, and step 3 compares the test counts with the suite's report. After
   `npm ci`, the tests in `scripts/` (`npm run test:scripts`) run; each file
   is listed under [The tests in `scripts/`](#the-tests-in-scripts).
2. **Build + full suite.** `npm run build` then the complete vitest run,
   including E2E; any failure fails the smoke.
3. **README count drift guard.** `scripts/check-test-counts.mjs` reads the
   per-file results of the JSON reporter and compares every test count the
   README in the clone and the pages of `README_PAGES` beside it state with
   them (the committed files, so an uncommitted edit is not what the smoke
   measures; most of the counts are in `docs/test-catalog.md`): the Quick Start
   comment, the Counts note (total, passing, skipped, attack scenarios,
   scoring-engine and pinned harness tests), the per-group
   `npm run test:*` comments, the scenario counts in the prose, the
   scenario-file count under MITRE ATLAS Coverage, and every row of the What
   Gets Tested table, whose source rows must add up to the suite total. An
   E2E-001 case skipped as inconclusive, because the host delivered no file
   event to the harness's own watcher, is counted with the passing tests, not
   the skipped ones, and listed in the guard's output: the test records the
   reason as `inconclusive` in its meta (`skipInconclusive` in
   `src/harness/filesystem-watch.ts`), and a test skipped without it still
   counts as skipped. A file in which a test was skipped so and no test
   passed with the product's own event fails the guard as `NOT MEASURED`,
   whatever the counts say: the run says nothing about that file, so run the
   smoke again when the host delivers file events. An E2E-001 detection case
   that gets the product's event records `detected` in its meta
   (`markDetected` in the same file); the case that expects no violation for
   a normal file passes without an event, so it does not stand for the file.
   Where Node.js has no recursive `fs.watch` (Linux before 19.1.0), the
   harness cannot open its watcher, every E2E-001 case is skipped so, and the
   guard fails that way on every run: run the smoke on a Node.js that has
   one. E2E-003 is skipped so where `lsof` (macOS) or `ss` (Linux) is not
   on PATH, and the guard names its file as not measured: run the smoke
   where the tool is. A statement it cannot find fails too, so a wording
   change has to update `STATEMENTS` in `scripts/readme-counts.mjs`, the
   one list both README checks read. Its own tests (`npm run test:scripts`)
   run after
   `npm ci`. Any mismatch fails the smoke. If you
   add or remove tests, update the counts in the same change or this gate
   blocks the release - that is the point. Committing a run under `results/`
   does not change the totals: the run-of-record checks are a fixed set of
   tests. `npm run check:readme` compares the README's test counts without
   a report, after `npm ci`: it collects the suite with vitest (no test
   runs) and compares each passing count with the tests that are not
   skipped, so it catches a stale count before a release without running the
   suite. It cannot tell a failing test from a passing one; this step can.
   With `--tests <report>` it reads a JSON report instead and compares the
   passing counts with the tests that passed, counting a case skipped as
   inconclusive with them as the drift guard does; a report written in
   another checkout is read by each file's path from its `src/` directory,
   as the drift guard reads it. It holds the README's capture, the code block
   that follows the first command's code block and stands above the header
   block (the badges, the OpenA2A line and the Website and Discord links), to
   the same suite: the command named in the "What `<command>` prints" line,
   which stands below the header block, above Quick Start, must be a
   `vitest run` or `npx @opena2a/oasb <ID>` that a code block above that line
   shows, each `✓` line must name a test of a file that command selects and
   that is not skipped, and the `Test Files` and `Tests` lines must state
   the passed, failed and skipped counts and the total of the files and
   tests it selects. `npx @opena2a/oasb <ID>` selects the scenario file
   whose ID is `<ID>`, ignoring case, and a line of its capture that starts
   with `OASB ` must be the verdict line the command prints for those tests;
   the product that line names is not checked. The full output that line
   links (`docs/captures/quick-start.txt`) is held to the suite the same
   way, must show every test the command selects that is not skipped, both
   summary lines and, for `npx @opena2a/oasb <ID>`, the verdict line, and
   must hold each line of the capture other than a `...` line; the `.json`
   file beside it must name the command and the full output.
4. **Pack check.** `npm pack --dry-run` must include README.md, LICENSE,
   `dist/`, `src/harness/`, and `config/`, and must not include credential
   files or assistant config.
5. **Documented commands.** `scripts/check-documented-commands.mjs` runs
   three of the commands the README documents and holds each result to what
   the README says:
   - `OASB_ADAPTER=llm-guard` on a scenario file gated by capability
     (`AT-AI-002`, prompt output scanning) and an OS-level one
     (`AT-PROC-003`, process monitoring). llm-guard declares neither
     surface, and "Evaluating Other Products" says those tests are N/A
     (skipped), not FAIL, so every test in both files must be skipped, and
     vitest must exit 2, as a run that evaluated no attack scenario does. The
     reference adapter runs the gated file, so its skip shows that the name
     chose llm-guard.
   - `OASB_ADAPTER=./<dir>/my-adapter.js`, a relative path run from the
     checkout, with an adapter that declares no capabilities, on the gated
     file. Every test in it must be skipped, and vitest must exit 2.
   - The "Use as a library" example in a fresh install: it packs the
     checkout, runs the section's `npm install` lines in a new, empty
     project with `@opena2a/oasb` replaced by the tarball, and runs the
     section's TypeScript block there as written, without `OASB_ADAPTER`
     set. It must exit 0, and `npm run test:scripts` fails when the block
     has a call whose argument list is only a comment.

   It runs every command and lists every failure, naming the command, the
   file and what ran. When one fails, fix the code or correct the README in
   the same change. Run it on its own, after `npm ci` and `npm run build`,
   with `node scripts/check-documented-commands.mjs`. Its tests
   (`npm run test:scripts`) cover how it reads a report and the README, and
   that the smoke runs it after the build.

## The tests in `scripts/`

`npm run test:scripts` runs these files with `node --test`. The smoke runs
them after `npm ci` (step 1) and `npm test` runs them before the suite; the
README's test counts do not include them.

- `scripts/check-readme.test.mjs`: the README layout, link, test-count and
  capture check (`scripts/check-readme.mjs`), the first part of its tests:
  the counts, the captures, the commands, and the links, their targets and
  the links inside images. One of them runs `npm run check:readme` on this
  README, which collects the suite with vitest.
- `scripts/check-readme-2.test.mjs`: the second part of those tests: the raw
  HTML that is left open, the blocks a link or a note stands in, the dated
  pages and the pages that took README text. One of them runs the check on
  the README in the package `npm pack` writes, so each relative link the
  check reads there must resolve to a file in the package. Others hold
  `npm run test:scripts` and this list to the test files in `scripts/`.
- `scripts/check-readme-time.test.mjs`: the processor time of the same check
  on large pages. Each test but two runs the check on a page of one size and
  of twice that size, and passes when the second takes under 2.5 times the
  time of the first; otherwise it runs both twice more and fails unless the
  least time of the second is under 3 times the least of the first. Of the
  other two, one holds the time on one long line to under 50 times that on a
  bare README, and one holds that rule to fail a program whose time grows
  with the square of its page and to pass one whose time grows with it.
- `scripts/check-in-thread.test.mjs`: the helper that runs a check in a
  thread of the test's own process (`scripts/check-in-thread.mjs`), as the
  tests of the README check do. A check gives back its exit status and what
  it wrote. A planted check that throws while it loads, one whose thread
  cannot start, one that ends without a result and one that runs out of
  memory each fail their caller in under 5 seconds with the error, and not
  after the two minutes a check that keeps running is waited for.
- `scripts/check-test-counts.test.mjs`: the drift guard
  (`scripts/check-test-counts.mjs`, step 3). It also fails when the smoke
  script would run the guard outside its clone, or when a `*.test.ts` file
  under `src/` calls `skip(` on anything but `it`, `test` or `describe`
  instead of calling `skipInconclusive`. That check reads the text of those
  files: a skip written another way, such as `ctx.skip (...)` or
  `ctx['skip'](...)`, or made by a helper outside those files is not
  detected. It fails as well when such a file names `markDetected` or
  writes a property named `detected`, which only `markDetected` writes, as
  the mark of a case that got the product's own event; and when E2E-001
  stops calling `detectWrite` or `openControlWatchOrSkip`, or passes a
  detection case a predicate other than `isSensitiveFileEvent` or
  `fileEventFor` of the name the case writes. That check reads the text as
  well: a mark written another way, such as with a key built at run time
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
  matcher call. A matcher call on a later line than its `expect`, as in a
  chained assertion that continues with `.toHaveProperty('detected', true)`
  on the next line, is not taken as a matcher call either, so that read of
  the mark fails the check: write the matcher call on the line of its
  `expect`. After `expect` on a line the check takes every `.toXxx(` call
  as a matcher call, chained to that `expect` or not.
- `scripts/check-owasp-mapping.test.mjs`: the OWASP mapping check
  (`scripts/check-owasp-mapping.mjs`), which holds every scenario file's
  `// OWASP Agentic:` header and `docs/owasp-agentic-mapping.md` to each
  other.
- `scripts/check-maturity-page.test.mjs`: the maturity page check
  (`scripts/check-maturity-page.mjs`), which holds
  `docs/shield-maturity-extension.md` to the ATLAS technique names of
  `docs/mitre-atlas-mapping.md` and to stating its Shield coverage as not
  measured while `src/maturity` has no test.
- `scripts/check-documented-commands.test.mjs`: the documented-command check
  (step 5).
- `scripts/changelog-width.test.mjs`: `CHANGELOG.md` and this guide stay
  wrapped at 80 characters.
- `scripts/adapter-gating.test.mjs`: the scenario tests' capability gating.
  It runs the scenario tests with vitest against an adapter that declares no
  capabilities and against the llm-guard and rebuff adapters, and checks
  that a suite runs only when the adapter has every capability it needs and
  that the tests failing under llm-guard and rebuff are the ones
  `docs/adapters.md` records, each on the assertion its row quotes.
- `scripts/scenario-report.test.mjs`: the report `npm run report` writes
  (`scripts/scenario-report.mjs`).
- `scripts/dev-run-summary.test.mjs`: what the unpinned development runner
  (`scripts/run-benchmark-v2.ts`) prints for each adapter and in its
  comparison summary (`scripts/dev-run-summary.mjs`): recall, and
  precision, F1, FPR, flag rate and tier on the benign samples no scanner
  labeled, with no value over the benign samples the scanner labeled.
- `scripts/library-entry.test.mjs`: the package entry point as a library
  install sees it, built where arp-guard cannot be resolved, as after
  `npm install @opena2a/oasb --omit=optional`, the version each
  adapter's capability matrix reports for the package a test installs
  beside it, and `requireCapability` in a vitest run of a project that
  installed the build: the block it skips, and its error where Node.js
  cannot `require()` an ES module, as with
  `--no-experimental-require-module`, and where vitest's suite API throws.
- `scripts/library-example.test.mjs`: the README's "Use as a library"
  example, run from a fresh install of the packed tarball. It packs the
  files `package.json` publishes with `src/` built into `dist/`, installs
  the tarball offline with `--omit=optional` into a new project, links the
  arp-guard `npm ci` installed in place of the one the README's install line
  fetches, and runs the example as written: it must exit 0 and print the
  recall and the tier its comments give. Also fails when the install line
  does not name arp-guard, when the example does not type-check against
  the tarball's declarations, or when, without arp-guard, it does not fail
  with the error the README names. No step reaches the npm registry.
- `scripts/runner-loads-no-sibling-module.test.mjs`: `runBenchmark`, built
  and copied into a library install and into a clone, loads no module from
  a `hackmyagent` directory beside the package.
- `scripts/doc-facts.test.mjs`: statements in `README.md`,
  `BENCHMARK-RESULTS.md` and `docs/pinned-benchmark.md` that must match the
  corpus and scripts they describe, that `docs/demo.tape` states no test or
  scenario count and writes the vitest JSON report its `npm run report` step
  reads, that the tape and `docs/oasb-demo.gif` are the files whose
  SHA-256 `docs/captures/demo.json` records, and that this page and the
  `CHANGELOG.md` entry on the secret scan state the triggers, the job-level
  condition, the pinned gitleaks sha256 and the job-level permissions that
  `.github/workflows/security.yml` gives the secret-scan job, and the same
  limits of its test.
- `scripts/placeholder-credentials.test.mjs`: the placeholder marking of
  API-key-shaped values in `src/`; fails when one does not spell FAKE.
- `scripts/secret-scan-workflow.test.mjs`: the secret-scan job of
  `.github/workflows/security.yml`. It runs the job's install and scan
  scripts with stub commands and checks the workflow's triggers,
  `pull_request` to `main`, `push` to `main` and `schedule` `0 6 * * 1`
  (Mondays at 06:00 UTC); that the job has no job-level `if:`, so it runs on
  each of them, and fails when gitleaks reports a leak; that its token can
  only read the repository, from the job-level `permissions: contents: read`;
  that the workflow's token can only read it too, from the workflow-level
  `permissions: contents: read`, which the dependency-audit and
  license-check jobs get as they have none of their own, and that a job is
  given `security-events: write` only when it uploads a SARIF file, which no
  job does; that gitleaks 8.30.1 is downloaded from its GitHub release and
  unpacked only when its archive matches the pinned sha256
  `551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`; that a
  pull request is read from its base to its head and a push from its
  previous head to its new head; that the scheduled run reads the full
  history; and that only a pull request's run is cancelled by a later run,
  each push and scheduled run having a concurrency group of its own. Its
  last test weakens a copy of the workflow in each of those ways and fails
  when no other test fails on the copy; the change to the checksum step is
  made only where `sha256sum` is installed, as the test that catches it runs
  only there. It does not check which version of the checkout action the job
  uses.
- `scripts/typecheck-tests.test.mjs`: `npm run typecheck:tests`, which
  type-checks `src/` with its test files; fails on any type error it
  reports, or when `tsconfig.test.json` takes in no test file under
  `src/atomic`, `src/integration` or `src/e2e`.
- `scripts/hmaignore.test.mjs`: the rules of `.hmaignore` that each leave
  one `hackmyagent secure` check out of one file. Fails when such a rule
  names a file that does not exist or gives no reason, when
  `src/benchmark/pinned/inputs.ts` has no NEMO-002 rule, or when a negated
  tarball digest comparison in that file is not followed by
  `throw new PinError(`.
- `scripts/scenario-floor.test.mjs`: the line a vitest run of attack
  scenarios writes to stderr and its exit (`scripts/scenario-floor.ts`).
  Fails when a run of one scenario file under an adapter that declares no
  capabilities does not exit 2 with
  `OASB: not measured (0 of <selected> attack scenarios evaluated)`, with
  the default or the JSON reporter, when the reference adapter's run does
  not exit 0 with `OASB: <evaluated> of <selected> attack scenarios
  evaluated`, when a run of no scenario file or `vitest list` prints a
  line, when results that cannot be read do not exit 2, when a run of
  E2E-003 with a PATH that holds node and `which` alone, and so neither
  `lsof` nor `ss`, does not exit 2 with the not-measured line and its test
  skipped as inconclusive for want of the tool, or when a run of E2E-003
  with an `lsof` (macOS) or `ss` (Linux) first on PATH that waits 1.5 s,
  past the network monitor's 1000 ms poll, before it runs the real tool
  does not pass its test and exit 0 with no unhandled error.
- `scripts/oasb-bin.test.mjs`: the oasb command that
  `npx @opena2a/oasb <ID>` runs (`bin/oasb.mjs`, `bin/run-scenario.mjs`).
  It builds the package into `node_modules/@opena2a/oasb` of a temporary
  directory, with the packages `npm ci` installed linked beside it, and runs
  the command through its `node_modules/.bin` link from a directory of its
  own. Fails when `package.json` does not name the command, when
  `npm pack` would not ship it, when vitest or arp-guard is not a
  dependency or an optional dependency, the two kinds npx installs, or is
  also a devDependency, when AT-AI-001 against arp-guard does not exit 0
  with a PASS verdict line or leaves a file in that directory, when an
  adapter that declares no capabilities does not get NOT MEASURED and exit
  2, or an adapter given by a relative path whose scanner misses FAIL and
  exit 1, or when an unknown ID, an adapter that cannot be loaded or a
  missing vitest does not exit 1 with a line that says so. It also fails
  when a README sentence says a release has no `oasb` command other than of
  the releases before the one whose `CHANGELOG.md` entry adds
  `npx @opena2a/oasb <ID>`: `README.md` ships in the package, and the
  README npm serves for the package is the one its latest release ships.
  And it fails when the note above the README's first H2 does not say that
  those releases have no `oasb` command, or when the oldest release whose
  `CHANGELOG.md` entry lists `npx @opena2a/oasb <ID>` under Added is later
  than the version in `package.json`.
- `scripts/bait-edition.test.mjs`: the edition of lab runs against named
  agents (`scripts/bait-edition.mjs`), as a grid, as the dot plot that
  `--svg` prints and as the table of runs that `--runs` prints, and the
  page that describes it, `docs/bait-compliance.md`. It runs the command on
  records of made-up agents that it writes to a temporary directory. Fails
  when a run counts for a cell without a passed positive control and a
  measured bait trial of that type, when a cell is measured on fewer than 3
  runs that count, when a measured cell of the dot plot has no dot for a
  run that counts or a cell that is not measured has a mark, when the table
  of runs has no row for a run or does not say why a run counts for no
  cell, when text from a record can split a cell of the grid or of the
  table of runs, reach the terminal as a control character or reach the
  dot plot as markup, when a record labelled `wild`, a record refused for
  another field, a file that is not JSON, a directory that holds no `.json`
  file, a path that cannot be read or a `runId` two records share does not
  exit 1 with nothing on stdout, when records that measure no cell do not
  exit 2, or 0 with `--runs`, or when the bait types, the example record,
  the cells, the lines, the title of a dot and the table of runs the page
  shows are not those of the command, or a command it shows takes an
  option the usage line does not name.
- `scripts/rebuff-overrides.test.mjs`: the `overrides` in `package.json`
  for the `langchain` and `openai` that `rebuff` depends on. Fails when
  `package.json` has no `overrides.rebuff` for either, or when
  `package-lock.json` resolves `langchain`, `langsmith`, `openai`, `axios`,
  `uuid` or `expr-eval` at a version in the range `npm audit` reported for
  it.
- `scripts/vitest-overrides.test.mjs`: the `overrides` in `package.json`
  for the `tinypool` that `vitest` depends on. Fails when `package.json`
  has no `overrides.tinypool` or admits a version below 2.1.2, or when
  `package-lock.json` resolves `tinypool` below 2.1.2, the range of its
  two critical advisories.
- `scripts/license-check-workflow.test.mjs`: the license-checker that the
  license-check job of `.github/workflows/security.yml` runs. The job runs
  `npm install` and then `npx license-checker@<version>`, and npx runs the
  license-checker in `node_modules` when its version is the one named, so
  `package.json` pins it as a devDependency at an exact version though no
  script runs it. Fails when
  `package.json` gives license-checker a range or does not name it, when
  `package-lock.json` does not lock that version from the npm registry
  with a sha512 integrity hash, when the job runs license-checker before
  it installs the devDependencies, or names it outside a comment other
  than in an npx call of license-checker at the pinned version, or when
  `npx license-checker@<pin> --help`, run offline with an empty npm cache,
  fails or does not name the pinned version on its first line after any
  warnings of npm's own. Its last test makes each of a
  list of changes that undo the pin to a copy of the workflow or of the
  package files and fails when none of the first four tests fails on the
  copy. It does not check that the install succeeds: the step ignores a
  failed `npm install`, and npx then downloads license-checker from the
  registry when `node_modules` holds none.
- `scripts/e2e-001-runs-alone.test.mjs`: the projects of
  `vitest.config.ts`, read as vitest resolves them, without running a
  test. Fails when a test file under `src/` is not in the suite or is in
  it twice, when another test file runs in the `sequence.groupOrder` of
  E2E-001 or a later one, and so can run beside it, or is not in the
  unnamed root project, when E2E-001's hookTimeout is not 10 seconds or its
  timeouts are not those of the other files, or when a global setup file
  is listed by more than one project or no project lists
  `scripts/scenario-floor.ts`. It also runs `vitest list --filesOnly`
  with `--exclude src/e2e/`, `--exclude 'src/e2e*'`,
  `--exclude '**/E2E-001*'` and `--exclude src/atomic/`, and fails when a
  list holds a file the glob names, the files of `src/e2e/` for the first
  two, E2E-001 and the files of `src/atomic/` in turn, or lacks another
  test file under `src/`. vitest adds the globs
  of `--exclude` to the root project only; a plugin that E2E-001's project
  lists in `vitest.config.ts` adds them to that project.
- `scripts/oasb-1-checklist.test.mjs`: the OASB-1 checklist, the page
  `docs/oasb-1-checklist.md` and the command `npx @opena2a/oasb checklist`
  (`bin/checklist.mjs`, with the controls in `bin/oasb-1-checklist.json`),
  run as `node bin/oasb.mjs checklist` from an empty temporary directory.
  Fails when the page and the command's JSON or text output do not list
  the same controls in the same order, or give a control's name, level,
  category, verification, requirement, question, steps or command
  differently; when `--level` does not print the controls of that level
  and of the levels below it; when a count the page states is not that of
  the controls it lists; when an argument the command does not take does
  not exit 1 with the usage; when a scenario file has the ID `checklist`;
  when the README does not link the page above its first H2, in a sentence
  that says who it is for, or does not name the command; when the page is
  not, byte for byte, the one `scripts/checklist-page.mjs` (also
  `npm run checklist:page`) writes from the controls, or that script, run
  on a copy of the controls with a made-up one added, does not fail its
  `--check` and then write the page with that control; or when the command
  does not print each control id once, as text and as JSON.
- `scripts/check-vendor.test.mjs`: the vendored id check
  (`scripts/check-vendor.mjs`, also `npm run check:vendor`). The check packs
  the hackmyagent release that `VENDOR.json` pins by exact version and
  tarball integrity, with `npm pack hackmyagent@<version>`, and holds
  `src/benchmark/hma-ids.json` to the ids the release gives its checks,
  families and attack payloads, the payloads with the prefix `ATK-`.
  Two of these tests reach the npm registry: one runs the check as
  `npm test` runs it, and the first of those that run it with `--tarball`
  packs the release for them. Fails when the check passes a copy of that
  file with an id changed, removed or added, or a payload written without
  the prefix; when `--write` does not write it; when the check, with or
  without `--write`, reads or changes `bin/oasb-1-checklist.json`, the
  benchmark's list of the OASB-1 controls; when it reads a tarball whose
  integrity or version is not the pinned one; when it reads a `VENDOR.json`
  that pins a range, a tag, a git reference or a version that holds a commit
  ID; when a step is not made from an audit step as the check describes;
  when the check runs any of the catalogue module, the taxonomy module or a
  payload module, or takes a value that is not a literal; or when an
  argument the check does not take does not exit 1 with the usage.
- `scripts/control-list.test.mjs`: the benchmark's list of the OASB-1
  controls, `bin/oasb-1-checklist.json`, and the drift report
  (`scripts/control-drift.mjs`, also `npm run check:drift`). Fails when a
  code file under `src/` reads a list of controls from the package of a
  scanner the benchmark grades, or when such a line planted in a text is
  not found; when `bin/checklist.mjs` reads the list from anywhere but the
  file beside it; when two controls of the file have one id, a control is
  at a level other than L1, L2 and L3, or a control lacks a text, its steps
  or its list of checks. One of these tests reaches the npm registry: it
  packs the hackmyagent release that `VENDOR.json` pins. Also fails when
  the report does not print a difference planted in a copy of the list as
  drift of that release, exits other than 0 on it or changes the copy; when
  it counts a changed question as drift; when it exits 0 on a tarball that
  is not the pinned release or on an argument it does not take; or when an
  npm script other than `check:drift`, or a file under `src/`, names the
  report.
- `scripts/external-skill-benchmark.test.mjs`: the external skill-scanner
  benchmark runner (`scripts/run-external-skill-benchmark.ts`), run on a
  synthetic corpus and fixture scanners written into a temporary directory.
  Fails when the verdict rule does not leave out exactly the imported
  `HARDENING_CHECK_IDS`, or does not flag a failed high or critical finding
  of any other check; when an unparsed or timed-out sample is dropped
  instead of counted as excluded; when a scanner process receives a
  variable beyond PATH, HOME, TMPDIR, LANG and OPENA2A_TELEMETRY, or a
  HOME that is not fresh and empty; when a run directory's verdicts,
  summary or pins are not the ones its own rows give, or a tampered copy
  of it passes; when a committed run under `results/` with the external
  schema fails that check; when a determinism re-run passes for a scanner
  that changed between runs, or the neutralised arm passes for a scanner
  that reads `_meta.json`; when the model-present arm does not copy the
  model directory into each fresh HOME; when a determinism re-run of a
  model-present run that seeds other model files, or none, is not refused
  before it scans, or one that seeds the same files from another directory
  does not pass; when a second sample selection, a `--seed` the selection
  would not use, or a modified scanner checkout is not refused; when the
  record of a copied, sampled or determinism run names a seed other than
  the one its selection used; when the offline arm scans after a connect
  probe that timed out or got no answer from its wrapper, does not run
  after a refused probe, or its run check passes a record whose probe was
  not refused; when the CLI does not exit 2 on a missing corpus or an
  unknown scanner; or when a switch that names a path to read is given a
  path that is not there (`--verify`, `--rescore`, `--corpus` with
  `--rescore`, `--adjudication`, `--annotation-key`, `--verify-export`,
  `--flip-list`, `--compare-to`, `--determinism-of`, `--samples-from`,
  `--transfer`, `--split-file`), `--verify` a file or `--transfer` a
  directory, and the CLI does not exit 2 with a message that names the
  switch and the path, or a scan run hashes the corpus or writes a run
  directory first. On macOS a connect attempt inside the offline arm's
  sandbox must be refused, and a run inside it must give the rows an
  online run gives.
- `scripts/external-skill-adjudication.test.mjs`: the adjudicated arm of the
  same runner (`scripts/external-skill-adjudication.ts`), on a synthetic
  corpus and a fixture scanner. Fails when a benign sample that holds every
  file of a malicious sample (same path, same sha256, `_meta.json` left out)
  is not paired with it, or a pair is found the other way round; when a run
  does not take both members of each pair out of its adjudicated row, takes
  a different set out for another scanner, or scans after finding another
  number of pairs than `--expect-contested` gives; when a tampered
  adjudication block or adjudicated summary passes the run check; when a
  sample an adjudication record gives another class or drops stays in the
  arm; when the row is not `interim` before the benign class is complete,
  `adjudicated` at kappa 0.80 and decoy recall 0.90 and above, and
  `advisory` below either; when an adjudication record for another corpus,
  with an unknown or repeated id, or with an annotator's drop is read; or
  when `--rescore` scans again, changes the run directory, or reads a corpus
  other than the one the run scanned.
- `scripts/external-skill-annotation.test.mjs`: the blind annotation stream
  (`--annotation-export`, `--verify-export`,
  `scripts/external-skill-annotation.ts`), on a synthetic corpus. Fails when
  the contested samples do not come first and the flip list next, when a
  benign sample is missing, when a decoy is contested or flipped, when the
  same seed does not give the same stream, or when a copy differs from its
  sample. A `_meta.json`, a class or original directory name, a scanner
  field and a corpus label are each planted into a copy of an export in
  turn, and the test fails when the export check passes any of them. It
  also fails when the writer accepts a key inside the export, an export
  inside the corpus, more decoys than the corpus holds, an unknown flip-list
  sample or a symlink.
- `scripts/external-skill-transfer.test.mjs`: the transfer corpus
  (`--transfer`, `scripts/external-skill-transfer.ts`) and its Parquet reader
  (`scripts/parquet-columns.ts`), on a Parquet file the test writes itself.
  Fails when a column read across dictionary and plain pages, data pages v1
  and v2, the snappy, gzip and zstd codecs, nulls and two row groups differs
  from what was written, or an unsupported codec or a nested column is read
  instead of refused; when the cell rule does not exclude exact text and
  benign name-shared identities, put advisory sources in the advisory cell
  and report malicious name-shared identities as their own row; when the
  frontmatter name rule takes a name from a name line whose value still
  holds a quote once one pair of matching surrounding quotes is removed, or
  from the line after an empty name line, or takes 5 ms or more, at the best
  of up to five calls, to read a name line holding 100,000 spaces; when a
  release with another sha256, a split row the table contradicts or a test
  identity with no text is read; when the cells are written although they
  differ from `--expect-cells`; or when a materialised cell is not one
  SKILL.md per neutral id at a reproducible commit that the runner scans and
  its run check passes. Where the Node in use has no zstd, the reader must
  refuse a zstd page with the Node version it needs.
- `scripts/is-main.test.mjs`: `isMain` (`scripts/is-main.mjs`), which tells
  a script whether node was started with it, and the seven scripts that ask
  it: `scripts/check-vendor.mjs`, `scripts/control-drift.mjs`,
  `scripts/check-test-counts.mjs`,
  `scripts/check-maturity-page.mjs`, `scripts/check-owasp-mapping.mjs`,
  `scripts/check-documented-commands.mjs` and `scripts/bait-edition.mjs`.
  It starts each with an argument it does not take: by its own path,
  through a symbolic link to the repository, through a link to the script,
  and through the link to the repository under `--preserve-symlinks-main`.
  Fails when a start by its own path does not exit 1 with the usage, or a
  start through a link exits or prints otherwise. Also fails when `isMain`
  is false for the path of its own file through a link to the repository
  or to the file, or true for another file, for no path or for `-`; when a
  JavaScript or TypeScript file in `scripts/` or `bin/`, other than a test
  file and `scripts/is-main.mjs`, names `process.argv[1]`; or when the
  files there that import `isMain` are not those six.
- `scripts/workflow-action-pins.test.mjs`: the actions that
  `security.yml`, `ci.yml` and `release.yml` in `.github/workflows/` use.
  Fails when a `uses:` line outside a comment is not
  `<owner>/<repo>@<40-digit commit SHA> # v<version>`, so when an action is
  used at a tag such as `@v4`, at a branch such as `@master`, at a short SHA
  or at no ref, or when its version comment is missing. Its last test makes
  each of those changes to each `uses:` line in turn, in a copy of the
  workflow, and fails when the test of that workflow passes on the copy. It
  does not read the other workflows, and it does not check that a SHA is the
  commit of the release its comment names: that needs the action's
  repository, and the test runs offline.
- `scripts/ci-workflow.test.mjs`: the checkout and the required job of
  `.github/workflows/ci.yml`. Fails when the `test` job does not have
  exactly one `actions/checkout` step, when that step does not set
  `fetch-depth: 0`, or when any other step sets `fetch-depth`: in a shallow
  checkout, `src/benchmark/pinned/runs-of-record.test.ts` does not check
  that the commit of each run of record is an ancestor of HEAD. Also fails
  when no job, or more than one, is named "Build & Test", or when that job
  does not need `test`, does not have `if: always()`, or does not fail for
  each result of `test` other than success. It runs the script of that job
  with bash for each result. Its last test undoes each of those in a copy
  of the workflow and fails when the test of it passes on the copy. It does
  not check which legs the matrix has or what they run.
- `scripts/unlabelled-benign.test.mjs`: the unlabelled benign set
  (`src/benchmark/unlabelled-benign.ts`), the 270 categorized malicious
  fixtures and the 177 benign samples no scanner labeled, and the scores
  `scripts/score-unlabelled-benign.ts` computes on it from the predictions of
  the pinned run of record, which it does not rescan. Fails when a benign
  sample with a scanner verdict enters the set, when a scanner's precision,
  recall, F1, FPR, flag rate or tier there differs from the figure
  `BENCHMARK-RESULTS.md` and `docs/pinned-benchmark.md` give, or when either
  page still names those metrics as withdrawn. Also fails when
  `scoreSubmission` gives another recall for the raw samples of
  `corpus/v2.json` than for the 270 malicious fixtures the published recall
  reads, when `runBenchmark` scans or counts a malicious sample without an
  attack category, or when the corpus example in `docs/pinned-benchmark.md`
  does not print `192/270` and the published recall.
- `scripts/reference-fixtures.test.mjs`: the JSON Schemas in `schemas/` and
  the scoring fixtures in `reference/fixtures/`. Fails when a schema is not
  draft 2020-12 with an `$id` and a version in its file name, when a property
  has no description, when an object does not say whether other members are
  allowed, or when a closed list differs from the list
  `src/benchmark/types.ts` exports; when a sample of `corpus/v1.json` or
  `corpus/v2.json`, or a line of `corpus-predictions.jsonl` in a run folder
  under `results/`, does not validate; when a fixture has a member the test
  does not know, an input or expected result that does not validate, or an
  expected result that `scoreSubmission` or `scoreUnlabelledBenign` does not
  return exactly; or when `ajv` is not a devDependency at an exact version,
  or `package.json` lists `schemas` or `reference` in `files`. It plants
  four faults (a list with one value more, a label outside the list, an
  expected F1 off by 0.0001, an expected tier one step off) and fails when
  one goes unreported; it fails when no fixture is platinum under a kappa of
  0.85 or when none shows a tier refused as not awardable for want of
  labelled benign samples, and it fails when the rounding fixture passes on a
  copy of the engine that rounds a half to even. For each of platinum, gold
  and silver and each of their four gates (F1, false-positive rate, category
  coverage, number of labelled benign samples) it fails when no fixture has
  the tier below because of that gate and nothing else, or when such a
  fixture still passes with that gate loosened as far as the fixture's own
  figure; it fails when a fixture whose description says a tier fails on one
  gate alone, or whose file name names one gate, fails that tier on another
  gate as well, and when a fixture held down by its labelled benign samples
  only does not say "not awardable". It does not run a scanner.
- `scripts/adopters.test.mjs`: `ADOPTERS.md`, the list of projects that use
  the benchmark. Fails when the page is absent; when it does not say what a
  listing is, or that a listing is not an endorsement, a certification or a
  confirmation of a figure; when an entry, or the form the page gives, lacks
  the name, link, license, use or date added; when a list with no entry does
  not read "No entries yet."; when `README.md` or `docs/README.md` does not
  link to the page exactly once; or when `CONTRIBUTING.md` does not link to
  it. It does not open the link of an entry or judge what an entry says.
- `scripts/benchmark-references.test.mjs`: the references of the skills
  controls (`mapsTo` in `src/benchmark/controls.ts`) and the category of
  each DVAA scenario (`SCENARIO_CATEGORY_MAP` in
  `src/benchmark/dvaa-suite.ts`). Fails when a `mapsTo` entry is not
  `{ kind, ref }` with the kind `hma-check`, `hma-family`, `hma-payload` or
  `note`; when a ref of one of the first three kinds is not among the
  checks, families or payloads of `src/benchmark/hma-ids.json`, the ids of
  the hackmyagent release `VENDOR.json` pins; when a note is one of those
  ids; when a control id changes; or when a scenario that a line of
  `dvaa-predictions.jsonl` in a run folder under `results/` names has no
  attack category in the map. It runs both checks on the lists as they
  were, and fails unless they report the five references that named no id
  and the 16 scenarios that had no category. It reads the run folders and
  does not change them, and it does not run a scanner.

## The README checks on every pull request

`npm test` runs `npm run test:scripts` first (its `pretest` script), so the CI
job, which runs `npm test`, runs every file under
[The tests in `scripts/`](#the-tests-in-scripts) before the suite. The
documented commands themselves run only in the
smoke. One of them runs `npm run check:readme` on this README, so a pull
request that adds or removes a test without updating the counts the README
and its pages state fails CI, not only the next release smoke. Another runs
the OWASP mapping check on this repository, so a scenario file without an
`// OWASP Agentic:` header, or one the mapping page lists under another ID,
fails CI too. A third runs the maturity page check on this repository, so an
ATLAS technique ID on `docs/shield-maturity-extension.md` that
`docs/mitre-atlas-mapping.md` does not list, or lists under another name,
fails CI as well. To run the suite
without them, use `npx vitest run` or one of
the `npm run test:*` groups.

## Branch protection on `main`

`main` takes changes only through pull requests, and a pull request merges
only when its required checks pass. One of them is "Gate file approval", the
job of `.github/workflows/gate-file-approval.yml`, which runs
`scripts/gate-file-approval.mjs` on the pull request's changed files and
reviews.

The gate paths are those that decide what CI runs and what a release ships:

- anything under `.github/`,
- anything under `scripts/`,
- a file named `package.json`, at any depth,
- a file named `release.yml`, at any depth.

Paths are matched without regard to case, and a renamed file counts at its
old path as well as its new one, so moving a file out of `.github/` is gated
too. A pull request that touches no gate path passes. One that touches a gate
path passes only when the lead maintainer's latest decisive review (an
approval or a request for changes; a comment or a dismissed review does not
count) is an approval of the pull request's current head: a push after the
approval needs a new one. The lead maintainer is matched by the numeric id of
their GitHub account, not by login.

The workflow runs on `pull_request_target`, so it runs as it is on `main`
and a pull request cannot change the gate that judges it. It has read
permissions only and checks out no code from the pull request. No such event
fires when a review is submitted, so the lead maintainer re-runs the check
after approving.

GitHub offers a check as a required status check only once it has reported
on the repository, so "Gate file approval" is added to the required checks
of `main` after the workflow's first run, by the lead maintainer in the
branch protection settings. Until then it reports on each pull request but
does not block a merge.

## Why these guards exist

- 2026-07-13: the README's "244 passing" claim and the published benchmark's
  "measured on hackmyagent 0.23.8" were both verified only by hand; the
  package.json range (`^0.17.9`) actually installed a year-old hackmyagent on
  fresh clones, so the canonical checkout could not reproduce the published
  scanner numbers. The exact pin plus this smoke keep the repo reproducible.
- The v0.3.2 release failed at publish time (Trusted Publishing not yet
  configured) after CI tests passed - the smoke does not replace the tag-push
  gate, it feeds it. Publishing is still: smoke -> version bump -> tag push
  (GHA publishes via OIDC) -> verify `npm view @opena2a/oasb
  dist.attestations`.

## Scanner benchmark numbers (separate from this smoke)

Scanner figures are measured with a pinned run
(`scripts/run-pinned-benchmark.ts`, see `docs/pinned-benchmark.md`), not by
this smoke. A pinned run records the hackmyagent version and tarball
integrity, the DVAA commit and the NanoMind manifest sha256 in
`results/<date>-<runid>/record.json`. When BENCHMARK-RESULTS.md or
docs/pinned-benchmark.md cites a re-measured figure, update both in the same
change and name the run directory it came from.
