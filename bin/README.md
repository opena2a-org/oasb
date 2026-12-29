# The oasb command

The files in `bin/`: what each is, what runs it, what it reads and writes, and
its exit codes. Together they are the `oasb` command of the package:
`package.json` names `bin/oasb.mjs` under `bin`, so npm links it as `oasb`
when it installs `@opena2a/oasb`, and the command is run as
`npx @opena2a/oasb <ID>` or `npx @opena2a/oasb checklist`. `bin` is listed
under `files` in `package.json`, so every file here ships in the npm package,
this page included.

| File | What it is | Run or read by |
|---|---|---|
| `oasb.mjs` | the entry point of the `oasb` command | the `oasb` command of the package; `node bin/oasb.mjs` in a checkout |
| `run-scenario.mjs` | runs one scenario file and prints its verdict | `oasb.mjs`, for any first argument other than `checklist` |
| `checklist.mjs` | prints the OASB-1 checklist | `oasb.mjs`, when the first argument is `checklist` |
| `oasb-1-checklist.json` | the benchmark's list of the OASB-1 controls, which the checklist prints | `checklist.mjs`; `scripts/checklist-page.mjs`; `scripts/control-drift.mjs` |

No npm script of `package.json` runs `oasb.mjs`, `run-scenario.mjs` or
`checklist.mjs`; `npm run check:drift` runs `scripts/control-drift.mjs`, which
reads `oasb-1-checklist.json` and writes nothing, and
`npm run checklist:page` runs `scripts/checklist-page.mjs`, which reads it
and writes `docs/oasb-1-checklist.md`.

In a checkout, after `npm ci` and `npm run build`, the same command runs from
the root of the repository as `node bin/oasb.mjs`:

```bash
node bin/oasb.mjs AT-AI-001                # one scenario file and its verdict
node bin/oasb.mjs --help                   # the usage and the scenario IDs
node bin/oasb.mjs checklist --level L1     # the controls a run at L1 checks
node bin/oasb.mjs checklist --json         # every control, as JSON
```

## oasb.mjs

The file `package.json` names as the `oasb` command; its first line is
`#!/usr/bin/env node`. When the first argument is `checklist`, it imports
`checklist.mjs` and runs its `main` with the arguments after `checklist`;
otherwise it imports `run-scenario.mjs` and runs its `main` with every
argument. It sets the process's exit code to the code that `main` returns, so
its exit codes are those of the two files below.

For `checklist`, it also ignores an `EPIPE` error on stdout, so that a reader
such as `head` that closes the pipe before the list ends is not an error of
the command.

- Run by: the `oasb` command of the package. `scripts/oasb-bin.test.mjs` runs
  it through the `node_modules/.bin/oasb` link of an install layout it builds
  in a temporary directory; `scripts/oasb-1-checklist.test.mjs` runs it as
  `node bin/oasb.mjs checklist` from an empty temporary directory.
- Reads: its arguments. Writes: nothing of its own.

## run-scenario.mjs

Runs one scenario file of the suite, such as `AT-AI-001`, against the adapter
`OASB_ADAPTER` selects, and prints its verdict. A scenario file is a
`<ID>.<name>.test.ts` file under one of the directories `SCENARIO_DIRS` lists
(`src/atomic`, `src/integration`, `src/baseline`, `src/e2e`); the command
takes its ID in any case. It runs that file of the package with vitest and its
verbose reporter, with no vitest config file, and then prints a line that
names the product the adapter declares and the verdict:

```
OASB AT-AI-001 against arp-guard 0.3.0: PASS (11 of 11 tests passed)
```

- Run by: `oasb.mjs`, for any first argument other than `checklist`.
  `scripts/oasb-bin.test.mjs` imports its exports and runs it through the
  command; `scripts/oasb-1-checklist.test.mjs` imports `scenarioFiles`, to
  check that no scenario file has the ID `checklist`; `scripts/check-readme.mjs`
  imports `findScenario` and `verdictLine`, to check a capture of
  `npx @opena2a/oasb <ID>` in the README.
- Reads: the scenario files under `SCENARIO_DIRS` of the package; the
  package's `package.json`, for `--version`; the adapter, through the
  package's built harness, `dist/harness/create-adapter.js`, which
  `npm run build` writes in a checkout, which reads `OASB_ADAPTER`.
- Writes: the vitest run and its own lines, to stdout and stderr. It writes no
  file in the directory it runs from, which `scripts/oasb-bin.test.mjs`
  checks.
- Needs: vitest and, for the default adapter, arp-guard, both optional
  dependencies of the package.

Exit codes:

| Code | When |
|---|---|
| 0 | PASS: a test passed, and nothing failed; also `--help` and `--version` |
| 1 | FAIL: a test failed, or the run failed outside a test |
| 1 | before any test runs: no ID or more than one, an ID no scenario file has, a missing vitest, an adapter that cannot be loaded, or a checkout whose `dist/` does not hold the harness |
| 2 | NOT MEASURED: no test passed or failed, as when each was skipped because the adapter does not declare the surface it tests |

`SCENARIO_DIRS` repeats the list in `scripts/readme-counts.mjs`, since
`scripts/` is not shipped; `scripts/oasb-bin.test.mjs` holds the two lists
equal.

## checklist.mjs

Prints the controls of OASB-1 by level, each with its requirement, a question
to ask the vendor of an agent, the steps that verify it and, where HackMyAgent
maps a check to the control, the `npx hackmyagent secure` command that prints
the control from a HackMyAgent report. It takes `--level L1|L2|L3` (in either
case, also as `--level=<level>`), which prints the controls of the level and
of the levels below it, and `--json`, which prints the same list as JSON.
Without `--level` it prints every control.

- Run by: `oasb.mjs`, when the first argument is `checklist`.
  `scripts/oasb-1-checklist.test.mjs` runs it through `oasb.mjs` and imports
  `CHECKLIST_USAGE`, `levelsUpTo` and `loadChecklist`.
- Reads: `oasb-1-checklist.json`, from beside this file, not from the
  directory it runs from.
- Writes: the list, or with `--help` its options, to stdout; an error and the
  usage to stderr.

Exit codes:

| Code | When |
|---|---|
| 0 | the list, or `--help` |
| 1 | an argument it does not take, or a level other than L1, L2 and L3, with the usage on stderr |

## oasb-1-checklist.json

The benchmark's own list of the OASB-1 controls, as data: the standard
(`OASB-1`), its title, version, specification URL and `source` (the
hackmyagent release the list was taken from), the levels L1, L2 and L3 with
their names, and the controls. Each control has its ID, name, level, category,
requirement, question, steps, verification (`automated`, `manual` or
`forward`) and the HackMyAgent checks mapped to it.

- Read by: `checklist.mjs`, which prints it. `scripts/control-drift.mjs`
  (`npm run check:drift`) compares the OASB-1 catalogue in the hackmyagent
  release `VENDOR.json` pins with it, and prints each difference as drift of
  that release; `scripts/control-list.test.mjs` runs that report, and reads
  the file.
- Written by: a person, in a change to this repository. No script writes it,
  and no release of a scanner is written to it: a difference the report
  prints changes nothing here.
- Held by: `scripts/control-list.test.mjs`, which fails when two controls
  have one id, when a control is at a level other than L1, L2 and L3 or lacks
  one of its texts, or when code under `src/` reads a list of controls from
  the package of a scanner the benchmark grades.

[`docs/oasb-1-checklist.md`](../docs/oasb-1-checklist.md) is the same
checklist as a page, and the page is written from the file:
`npm run checklist:page` (`scripts/checklist-page.mjs`) writes it, and
`scripts/oasb-1-checklist.test.mjs` fails when the committed page is not,
byte for byte, the one that script writes, when a control of the page differs
from the one `node bin/oasb.mjs checklist` prints, as JSON or as text, or
when the counts the page states are not those of its controls. The questions
are in the file, as the other texts of a control are.

`scripts/runner-loads-no-sibling-module.test.mjs` tests `runBenchmark` of the
built `dist/benchmark/runner.js`; it runs and reads no file of `bin/`.
