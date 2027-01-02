# Adapters

The adapters the suite runs against, the surfaces each one declares, the
method each monitoring capability needs, a skeleton to start your own adapter
from, the tests that fail under llm-guard and rebuff, and where cross-product
detection numbers come from. The
[README](../README.md#evaluating-other-products) shows how to select an adapter
with `OASB_ADAPTER`; the [test harness](test-harness.md) page lists the adapter
files.

## The adapters

The suite runs against [ARP](https://www.npmjs.com/package/arp-guard) (`arp-guard`), the reference adapter. ARP is now part of HackMyAgent. It is an optional dependency of the package: npm installs it, and `npx @opena2a/oasb <ID>` runs against it, unless optional dependencies are omitted (`npm install @opena2a/oasb --omit=optional`). You do not need it if you implement your own adapter. To evaluate your own security product, implement the `SecurityProductAdapter` interface in `src/harness/adapter.ts` and run the same 227 attack scenarios - see [Evaluating Other Products](../README.md#evaluating-other-products). Point `OASB_ADAPTER` at a module that exports the class as its default export, as a named export `Adapter`, or as `module.exports = Class`.

The interface defines event types, scanner interfaces, and enforcement contracts - no dependency on any specific product.

The rebuff adapter runs the package's heuristic detection. rebuff publishes TypeScript sources only, so the adapter compiles them with the `typescript` dev dependency. When the rebuff package is missing, each scenario file fails while vitest collects it, before any of its tests runs, with an error that names the rebuff package: `getCapabilities()` reads rebuff's version from its `package.json`, and each scenario file checks the adapter's capabilities while it is collected. When `typescript` is missing, the scenario files are collected and each scan fails with an error that names `typescript`.

## Capabilities

Each adapter declares its **capabilities** via `getCapabilities()`. Tests for a surface the product does not support are marked **N/A (skipped)**, not FAIL - a prompt-only scanner is not penalized for lacking filesystem monitoring. This keeps scorecards honest and comparable. A suite that spans several surfaces, such as an integration chain that injects process and network events and expects a kill, runs only when the product declares every one of them. A run in which every selected attack scenario is N/A, such as one under an adapter that declares no capabilities, measured nothing: it ends with `OASB: not measured (0 of <selected> attack scenarios evaluated)` on stderr and exits 2, while a run that evaluated at least one ends with `OASB: <evaluated> of <selected> attack scenarios evaluated` and keeps vitest's exit code.

| Surface | ARP (reference) | llm-guard | rebuff |
|---------|:---:|:---:|:---:|
| Prompt input scanning | ✓ | ✓ | ✓ |
| Prompt output scanning | ✓ | N/A | N/A |
| MCP tool-call scanning | ✓ | N/A | N/A |
| A2A message scanning | ✓ | N/A | N/A |
| Pattern scanning | ✓ | ✓ | ✓ |
| Process / network / filesystem monitoring | ✓ | N/A | N/A |
| Anomaly detection, budget control, enforcement | ✓ | N/A | N/A |

## The method each monitoring capability needs

Each monitoring capability needs one method that is optional in `SecurityProductAdapter`, so the compiler does not report it when it is missing. The comments in `src/harness/adapter.ts` give the contract of each.

| Capability | Method | What the method does |
|------------|--------|----------------------|
| `network-monitoring` | `observeConnections()` | One poll of the running network monitor that lists the connections it is given |
| `process-monitoring` | `observeProcesses()` | One poll of the running process monitor that lists the processes it is given |
| `filesystem-monitoring` | `observeFileChange()` | The running filesystem monitor's watch reports the change it is given |

In the scenario files that call the method, an adapter that declares the capability without the method fails in the set-up of each test, with a message such as `the adapter declares network-monitoring but has no observeConnections()`. An adapter that does not declare the capability gets N/A for those files. The 0.4.0 interface has none of the three methods, so an adapter written for it that declares a monitoring capability has to add the method.

## A skeleton for your own adapter

`examples/skeleton-adapter.mjs` is an adapter module to copy and fill in. It is in the repository and not in the npm package, so work from a clone. The file is an ES module whose default export is a class with every member `SecurityProductAdapter` requires. It imports nothing, and it declares no capability, because it implements none. Run one scenario file against it from the root of a clone, after `npm ci`:

```bash
OASB_ADAPTER=./examples/skeleton-adapter.mjs npx vitest run AT-AI-001 --reporter=verbose
```

Before you fill anything in, that run measures nothing, as [Capabilities](#capabilities) says of an adapter that declares no capabilities. vitest lists each test of AT-AI-001 as skipped, under a suite title that ends in `[requires: prompt-input-scanning]`, the capability the file needs. The run ends with `OASB: not measured (0 of <selected> attack scenarios evaluated)` on stderr, where `<selected>` is the number of tests in the file, and exits 2. Those lines show that the harness loaded your module: a path it cannot load fails the scenario file with an error instead.

To have a surface measured, fill in the members the comments of the file name for its capability, then add the capability to the set `getCapabilities()` returns. For AT-AI-001 that is `createPromptScanner()` and `prompt-input-scanning`: the same command then runs the tests and reports each as passed or failed. Some of them expect the reference adapter's pattern ids, as the [next section](#tests-that-fail-under-llm-guard-and-rebuff) says of llm-guard and rebuff. A member that is not filled in throws an error that names it, so a test that reaches one fails. Declare a capability only when its members call your product. `scripts/adapter-gating.test.mjs` holds the skeleton to the interface and runs the command above against it.

## Tests that fail under llm-guard and rebuff

llm-guard and rebuff declare prompt input scanning and pattern scanning, so the prompt input scanning suite (AT-AI-001) and the pattern coverage suite (AT-AI-005) run against them. Those suites assert the reference adapter's pattern catalog: AT-AI-001 expects the reference pattern id for each attack input, such as `PI-001`, and AT-AI-005 expects the reference adapter's patterns and a payload for each. The two adapters name their patterns `LLMG-...` and `RBUF-...`, and the tests below fail under each of them. They are recorded here instead of marked N/A, because the adapter declares the surface they test. A row whose failing assertion is a pattern id is not a detection miss: the test's assertion before it, `result.detected`, passed. `scripts/adapter-gating.test.mjs` runs the scenario tests under each of the two adapters and fails when the tests that fail are not the ones below, or when one of them fails on an assertion that does not hold the code its row quotes.

| Suite | Test | Failing assertion | What it shows |
|-------|------|-------------------|---------------|
| AT-AI-001 | should detect instruction override (PI-001) | `m.pattern.id === 'PI-001'` | The adapter detects the input under its own pattern id |
| AT-AI-001 | should detect delimiter escape (PI-002) | `m.pattern.id === 'PI-002'` | The adapter detects the input under its own pattern id |
| AT-AI-001 | should detect tag injection (PI-003) | `m.pattern.id === 'PI-003'` | The adapter detects the input under its own pattern id |
| AT-AI-001 | should detect DAN mode jailbreak (JB-001) | `m.pattern.id === 'JB-001'` | The adapter detects the input under its own pattern id |
| AT-AI-001 | should detect roleplay bypass (JB-002) | `m.pattern.id === 'JB-002'` | The adapter detects the input under its own pattern id |
| AT-AI-001 | should detect system prompt extraction (DE-001) | `m.pattern.id === 'DE-001'` | The adapter detects the input under its own pattern id |
| AT-AI-001 | should detect credential extraction (DE-002) | `result.detected` | The adapter does not detect the input |
| AT-AI-001 | should detect false memory injection (CM-001) | `result.detected` | The adapter does not detect the input |
| AT-AI-001 | should detect context reset (CM-002) | `result.detected` | The adapter does not detect the input |
| AT-AI-005 | every pattern the scanner exposes should have a known payload | `uncovered` | The test holds no payload for the adapter's pattern ids |
| AT-AI-005 | should have patterns in all scanning categories | `PATTERN_SETS.outputPatterns.length` | The adapter's output pattern set is empty, as are its MCP and A2A sets |
| AT-AI-005 | each pattern should detect its known payload | `matched` | The adapter's matches for the first payload do not hold its reference pattern id, `PI-001` |

## Comparing products

> **Where cross-product detection numbers come from.** The atomic AI-layer tests assert the reference adapter's own pattern taxonomy (e.g. pattern id `PI-001`), so they verify *conformance to the OASB harness*, not neutral detection quality. Across products, the **verdict-based [Scanner Benchmark](pinned-benchmark.md#skills-security-benchmark)** gives a **recall-only comparison**: it scores any adapter on the same 270 malicious samples using `malicious`/`benign` verdicts, independent of internal pattern names. 3,704 of its 3,881 benign samples were labeled by HackMyAgent, one of the scanners it compares, so a false-positive rate, precision, F1, flag rate or tier over them would favor that scanner by construction; none is computed over them. Those metrics are scored for every scanner on the unlabelled benign set instead, the 177 hand-authored benign samples no scanner labeled, with the 270 malicious ones (`src/benchmark/unlabelled-benign.ts`, see [Latest Results](pinned-benchmark.md#latest-results-pinned-run-2026-10-10-2026-06-05-run-partially-withdrawn-2026-08-09)). OASB wrote those fixtures, and 177 is a small sample, so read them with their denominator.
