# Source folders

A map of `src/`, the suite itself: what each folder holds, what runs it, and
what a contributor changes there. For the scenarios and their counts see the
[test catalog](../docs/test-catalog.md); for the harness see the
[test harness](../docs/test-harness.md); for the adapters see
[adapters](../docs/adapters.md); for how a run works see
[how it works](../docs/how-it-works.md).

| Entry | Holds | Run by |
|---|---|---|
| `atomic/` | one scenario file per detection or enforcement check, in the subfolders `ai-layer`, `enforcement`, `filesystem`, `intelligence`, `network` and `process` | `npm run test:atomic` |
| `baseline/` | scenarios that learn a normal agent profile and then inject anomalies (`BL-*`) | `npm run test:baseline` |
| `benchmark/` | the scanner scoring engine and benchmark runner, not scenarios | `npm run build`, then the `benchmark` export; its own `*.test.ts` files run under `npm test` |
| `e2e/` | scenarios against live operating-system activity and the interceptors (`E2E-*`) | `npm run test:e2e` |
| `harness/` | the adapter contract, the adapters and the shared test utilities | imported by the scenarios; its own `*.test.ts` files run under `npm test` |
| `integration/` | multi-step attack chains across several surfaces (`INT-*`) | `npm run test:integration` |
| `index.ts` | the public entry point of the `@opena2a/oasb` package | `npm run build` (`tsc`) compiles it |

`npm test` runs every `src/**/*.test.ts` file, including the ones in
`benchmark/` and `harness/`. One file runs alone with, for example,
`npx vitest run src/atomic/filesystem/AT-FS-001`.

## atomic/

One surface per subfolder, one scenario per file, named `AT-<AREA>-<NNN>.<slug>.test.ts`.
Change it to add or adjust a single-check scenario.

## baseline/

Files named `BL-<NNN>.<slug>.test.ts`. Change it for a scenario about normal
behaviour, false positives or anomaly detection against a learned profile.

## benchmark/

The scoring engine (`scoring.ts`), the rule for which samples it scores
(`eligibility.ts`), the controls (`controls.ts`), the runner (`runner.ts`), the
scanner adapters it runs (`hma-pipeline-adapter.ts`, `hma-real-adapter.ts`) and
the pinned results (`pinned/`). `index.ts` there is what `src/index.ts` exports as `benchmark`. Change it to alter scoring or
to add a scanner to the benchmark; the corpus it reads is in `corpus/`. See
[the pinned benchmark](../docs/pinned-benchmark.md).

## e2e/

Files named `E2E-<NNN>.<slug>.test.ts`. Change it for a scenario that needs
real processes, sockets or files rather than injected events.

## harness/

`adapter.ts` defines `SecurityProductAdapter` and the event types.
`create-adapter.ts` picks the adapter from `OASB_ADAPTER`.
`capabilities.ts` and `capabilities-core.ts` gate scenarios by what an
adapter declares. `arp-wrapper.ts`, `llm-guard-wrapper.ts` and
`rebuff-wrapper.ts` are the adapters; `dvaa-client.ts` and `dvaa-manager.ts`
drive the DVAA targets used by the integration scenarios.

## integration/

Files named `INT-<NNN>.<slug>.test.ts`. Change it for a scenario that
chains events across monitors, or drives a DVAA agent.

## index.ts

Re-exports the adapter contract, capability helpers, `createAdapter`, the
three wrappers, the harness utilities and `benchmark`. Add an export here when
a new public piece is added to `harness/` or `benchmark/`.

## Where a new file goes

- **A new scenario** goes in the folder for its kind: `atomic/<surface>/` for a
  single check, `baseline/`, `integration/` or `e2e/` for the others. Name it
  with the next free number of that folder's prefix and end it in `.test.ts`,
  as `vitest.config.ts` includes `src/**/*.test.ts`. Gate it with
  `describeWithCapability` from `harness/capabilities`, and build the adapter
  with `createAdapter` from `harness/create-adapter`, as the existing files do.
  Register it in the [test catalog](../docs/test-catalog.md), which the
  repository checks.
- **A new adapter** goes in `harness/`, as a class that implements
  `SecurityProductAdapter` from `harness/adapter.ts` and declares its
  capabilities. Select it with `OASB_ADAPTER`, by name in `create-adapter.ts`
  or by a module path; see [adapters](../docs/adapters.md). Export it from
  `index.ts` if it ships with the package. An adapter for the scanner
  benchmark is different: it goes in `benchmark/`.
