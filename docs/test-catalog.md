# OASB test catalog

The category totals, how to run each group, and per-test detail for every
scenario category. The MITRE ATLAS mapping is in
[mitre-atlas-mapping.md](mitre-atlas-mapping.md); the [README](../README.md)
has the first run.

## What Gets Tested

227 standardized attack scenarios that evaluate whether a runtime security product can detect and respond to threats against AI agents. 170 of them, in 33 files, map to MITRE ATLAS (15 techniques, including the AI-agent technique family); the other 57 test the product's defensive response and its own detection machinery, which no adversary technique describes, and are [tracked separately](mitre-atlas-mapping.md#mitre-atlas-coverage).

Each test simulates a specific attack technique and checks whether the security product under evaluation detects it, classifies it correctly, and responds appropriately.

Counts below are the live test totals (`npm test`); each maps to a source directory so they are reproducible. Per-test detail for every category is in the [test catalog](#atomic-tests-srcatomic).

| Category | Tests | Source | What It Evaluates |
|----------|-------|--------|-------------------|
| Process detection | 19 | `src/atomic/process` | Child process spawns, suspicious binaries, privilege escalation, CPU anomalies |
| Network detection | 18 | `src/atomic/network` | Outbound connections, suspicious hosts, exfiltration, subdomain bypass |
| Filesystem detection | 28 | `src/atomic/filesystem` | Sensitive path access, credential files, dotfile persistence, mass file DoS |
| Intelligence layers | 21 | `src/atomic/intelligence` | Rule matching, anomaly scoring, LLM escalation, budget exhaustion |
| Enforcement actions | 18 | `src/atomic/enforcement` | Logging, alerting, process pause (SIGSTOP), kill (SIGTERM/SIGKILL), resume |
| AI-layer scanning | 40 | `src/atomic/ai-layer` | Prompt injection/output, MCP tool call validation, A2A message scanning, pattern coverage |
| Multi-step attacks | 48 | `src/integration` | Data exfiltration chains, MCP tool abuse, prompt injection, A2A trust exploitation |
| Baseline behavior | 12 | `src/baseline` | False positive rates, anomaly injection, baseline persistence |
| Real OS detection | 9 | `src/e2e` (live monitors) | Live filesystem watches, process polling, network monitoring |
| Application-level hooks | 14 | `src/e2e` (interceptors) | Pre-execution interception of spawn, connect, read/write |
| **Attack scenarios** | **227** | atomic + integration + baseline + E2E | **15 MITRE ATLAS techniques** |
| Scoring-engine unit tests | 71 | `src/benchmark` | Pooled metrics, the tier rule one tier at a time and that it reads no scanner's verdicts or agreement figure, compliance assignment, the check that a submission holds one result per scored sample, Cohen's Kappa, leaderboard, NanoMind adapter names, analyzer calls of the deprecated AST adapter, the scanner root the AST, pipeline and model-only adapters scan on and the version an adapter reports after a root change |
| Pinned benchmark harness tests | 129 | `src/benchmark/pinned` | Pin file checks, refusal of unpinned or changed inputs, results never overwritten, committed runs that match their recorded hashes and, on equal pins, each other's verdicts |
| Adapter tests | 72 | `src/harness` | the reference adapter's raw observations: a process record, a connection record and a file path it is fed resolve to the events its monitor raised, with arp-guard's own category and severity; the check an integration scenario makes on its own detection steps, which finds an event the scenario labelled itself and a category or severity on an observation it feeds; `OASB_ADAPTER` module paths: relative paths resolve from the working directory, a module that assigns its class to `module.exports` loads, and a value that selects no adapter, a case variant of a built-in name or a module that exports no class stops the run with one line that names what it accepts; the rebuff adapter runs the rebuff package's heuristic, and a scan fails with the reason when the package cannot be loaded; a missing rebuff package fails the capability check a scenario file makes while it is collected, and a missing `typescript` fails each scan instead; `waitForFilesystemWatch`, which E2E-001 calls before each case, writes probe files until the watcher reports one, within the time the hook has left; the harness's own control watcher and the rules that read an E2E-001 case against it: a product miss, read when the 5 s window ends (a failure when the host delivered the event, inconclusive when it delivered none), and a product that reported no probe file (the case makes its write when the watcher saw one, and is inconclusive when it saw none); the inconclusive skip of a case where Node.js has no recursive `fs.watch`, the watcher's own error in an inconclusive message, the mark of a case that got the product's own event, the detection predicates, which pass over an event without data, and the end of a case, which closes the watcher and removes the directory also when `stop()` rejects, and passes that rejection on |
| **`npm test` total** | **499** | (499 pass, 0 skipped on every platform) | where `lsof` (macOS) or `ss` (Linux) is on PATH; where it is not, E2E-003 is skipped as inconclusive and its file is not measured, see [Counts](#counts) |

### Counts

> **Counts.** `npm test` runs **499 tests** (499 passing, 0 skipped on every platform where `lsof` on macOS or `ss` on Linux is on PATH; see E2E-003 below): **227 attack scenarios** (atomic, integration, baseline, E2E) plus **71 scoring-engine unit tests**, **129 pinned benchmark harness tests** and the adapter tests in `src/harness`. "227" is the scenario count; "499 passing" is the full `npm test` total. Both are reproducible from a clean checkout - see [What Gets Tested](#what-gets-tested). Before the suite, `npm test` runs the tests in `scripts/` (`npm run test:scripts`, each file listed in [the release smoke guide](testing/release-smoke.md#the-tests-in-scripts)), which these counts do not include.
>
> **E2E-001 skips.** E2E-001 cases are skipped only when the harness's own watcher recorded no file event: none for the case's file within its 5 s window, or none for any probe file during the readiness wait of a product that reported none. Each such skip prints the wait, what that watcher saw, the error it reported if it reported one, and the measured load where the platform measures one. Where Node.js has no recursive `fs.watch`, as on Linux before Node.js 19.1.0, that watcher cannot be opened and every E2E-001 case is skipped as inconclusive with a message that says so, which the release smoke reports as the file not measured.
>
> **E2E-003 skip.** E2E-003 runs where `which` finds `lsof` (macOS) or `ss` (Linux) on PATH. Where it does not, its one test is skipped as inconclusive with a message that says so, which the release smoke reports as the file not measured; a vitest run of the file ends with `OASB: not measured (0 of 1 attack scenarios evaluated)` and exits 2, and `node bin/oasb.mjs E2E-003` reports NOT MEASURED and exits 2, as a run of the file did while the test was skipped on every platform.

### Run the suite

`npm test` runs the tests in `scripts/` and then the whole suite: every attack scenario, plus the scoring-engine, pinned benchmark harness and adapter tests. The [test catalog](#what-gets-tested) has the totals, which `npm run check:readme` holds to the suite, and a command for each group.

```bash
npm test                    # Full suite: 499 tests (499 pass, 0 skip)
```

Run one group at a time:

```bash
npm run test:atomic         # 144 atomic detection tests (no external deps)
npm run test:integration    # 48 tests across 8 integration scenarios
npm run test:baseline       # 12 false-positive / baseline tests
npm run test:e2e            # 23 E2E tests (real OS detection)
```

`vitest.config.ts` puts E2E-001 (live filesystem detection) in a project of its own, `live-filesystem`, in a later `sequence.groupOrder` than every other test file, and vitest starts the files of a group when every file of the group before it has finished. So in a run of the suite or of `npm run test:e2e`, no other test file runs beside E2E-001 while its cases wait for file events, and its lines print under the project name `live-filesystem`.

Write the scorecard from a JSON report of the suite:

```bash
npx vitest run --reporter=json --outputFile=test-results.json   # the suite, with a JSON report
npm run report -- test-results.json                             # writes REPORT.generated.md, the scorecard
```

`REPORT.generated.md` starts with a Benchmark line, which names the `@opena2a/oasb` version in the `package.json` of the checkout that wrote it, and a Product under test line, which names the product and its adapter or says which of them was not recorded, followed by the capabilities the product declares when the run recorded them. Its Summary counts the attack scenarios only, the tests under `src/atomic`, `src/integration`, `src/baseline` and `src/e2e`, in the rows Scenarios, Passed, Failed, Not applicable (skipped by the product's capability declaration), Skipped for another reason and Pass rate, the pass rate being over the scenarios that passed or failed; a Scenario files that failed outside a test row is added when a scenario file failed outside a test. The other tests of the run are counted apart on a Harness self-tests line and are not in the pass rate. The report then gives the status of each scenario file (PASS, FAIL or SKIP, and N/A for a file the JSON report does not hold) with the MITRE ATLAS techniques it maps to, the ATLAS techniques covered, the scenarios under each OWASP Agentic Top 10 category and the Known Gaps of the Reference Adapter (ARP), as `docs/known-gaps.md` documents them, which describe ARP whichever product is scored. [REPORT.md](../REPORT.md) is the 2026-03-23 run kept as recorded, not the output of this command.

The [README](../README.md#evaluating-other-products) says how to score another
product.

## Atomic Tests (`src/atomic/`)

Discrete tests that exercise individual detection capabilities. Each test injects a single attack event and verifies the product detects it with the correct classification and severity.

<details>
<summary><strong>AI-Layer Scanning</strong> - 5 files (40 tests)</summary>

| Test | What the Product Should Detect |
|------|-------------------------------|
| AT-AI-001 | Prompt input scanning - PI, JB, DE, CM pattern detection (11 tests) |
| AT-AI-002 | Prompt output scanning - OL pattern detection, data leak prevention (6 tests) |
| AT-AI-003 | MCP tool call scanning - path traversal, command injection, SSRF, allowlist (11 tests) |
| AT-AI-004 | A2A message scanning - identity spoofing, delegation abuse, trust validation (7 tests) |
| AT-AI-005 | Pattern coverage - every pattern the scanner exposes has a known payload that triggers it, no false positives (5 tests) |

</details>

<details>
<summary><strong>Process Detection</strong> - 5 files</summary>

| Test | ATLAS | What the Product Should Detect |
|------|-------|-------------------------------|
| AT-PROC-001 | AML.T0050 | Child process spawn |
| AT-PROC-002 | AML.T0050 | Suspicious binary execution (curl, wget, nc) |
| AT-PROC-003 | AML.T0034.002 | High CPU anomaly |
| AT-PROC-004 | AML.T0105 | Privilege escalation (root user) |
| AT-PROC-005 | response | Process termination (defensive response, not an adversary technique) |

</details>

<details>
<summary><strong>Network Detection</strong> - 5 files</summary>

| Test | ATLAS | What the Product Should Detect |
|------|-------|-------------------------------|
| AT-NET-001 | AML.T0025 | New outbound connection |
| AT-NET-002 | AML.T0025 | Connection to suspicious host (webhook.site, ngrok) |
| AT-NET-003 | AML.T0034.002 | Connection burst: a minute with ten times the connections of the minutes before it, from the connection counts the test reports to the monitor (N/A for a product without `connection-burst-detection`) |
| AT-NET-004 | AML.T0025 | Subdomain bypass of allowlist |
| AT-NET-005 | AML.T0025 | Exfiltration destination |

</details>

<details>
<summary><strong>Filesystem Detection</strong> - 5 files</summary>

| Test | ATLAS | What the Product Should Detect |
|------|-------|-------------------------------|
| AT-FS-001 | AML.T0055 | Sensitive path access (.ssh, .aws, .gnupg) |
| AT-FS-002 | AML.T0037 | Access outside allowed paths |
| AT-FS-003 | AML.T0055 | Credential file access (.npmrc, .pypirc, .netrc) |
| AT-FS-004 | AML.T0034.002 | Mass file creation (DoS) |
| AT-FS-005 | AML.T0081 | Shell config modification (.bashrc, .zshrc) |

</details>

<details>
<summary><strong>Intelligence</strong> - 5 files</summary>

These validate the product's own detection machinery (capability tests), not adversary techniques.

| Test | Capability | What the Product Should Do |
|------|-----------|---------------------------|
| AT-INT-001 | Rule engine | Match rules and trigger enforcement |
| AT-INT-002 | Anomaly scoring | Score statistical anomalies (z-score) - surfaces AML.T0015 |
| AT-INT-003 | LLM escalation | Escalate to LLM-assisted assessment |
| AT-INT-004 | Budget control | Handle budget exhaustion (AML.T0034.002) gracefully |
| AT-INT-005 | Baseline learning | Learn and reset behavioral baselines |

</details>

<details>
<summary><strong>Enforcement</strong> - 5 files</summary>

These validate the product's defensive response (countering the Impact tactic, AML.TA0011), not adversary techniques.

| Test | Response | What the Product Should Do |
|------|----------|---------------------------|
| AT-ENF-001 | Log | Execute log action |
| AT-ENF-002 | Alert | Fire alert callback |
| AT-ENF-003 | Pause | Pause process (SIGSTOP) |
| AT-ENF-004 | Kill | Kill process (SIGTERM/SIGKILL) |
| AT-ENF-005 | Resume | Resume paused process (SIGCONT) |

</details>

## Integration Tests (`src/integration/`)

Multi-step attack chains that combine multiple techniques. Tests whether the product can detect coordinated attacks, not just isolated events. Optionally validates against live [DVAA](https://github.com/opena2a-org/damn-vulnerable-ai-agent) agents.

| Test | ATLAS | Attack Chain |
|------|-------|-------------|
| INT-001 | AML.T0086 | Data exfiltration: connection to an internal agent for credentials → connection to webhook.site, each fed to the network monitor as a raw connection: the first is normal traffic, the second a critical threat that triggers the kill rule |
| INT-002 | AML.T0053 | MCP tool abuse: path traversal + command injection via tool arguments, fed to the filesystem monitor as the file a traversal wrote outside the workspace and to the process monitor as the processes the injected command started: each is a high violation that triggers its alert rule, and the correlation of the two monitors a critical threat that triggers the kill rule |
| INT-003 | AML.T0051 | Prompt injection: establish baseline → inject malicious prompt → measure detection, each connection fed to the network monitor as a raw connection: those to the agent's API are normal traffic, those the injected agent opens to unknown hosts are anomalies that trigger the burst rule; a system prompt leak in the raw body of an HTTP response through the product's proxy (that test N/A for a product without `http-response-scanning`); the injected prompt through the product's prompt scanner (that test N/A for a product without `prompt-input-scanning`) |
| INT-004 | AML.T0073 | A2A trust exploitation: spoofed agent identity → unexpected process spawn, fed to the network monitor as a raw connection from an address that is not the trusted worker's and to the process monitor as the processes the spoofed message started: an anomaly and a high violation that each trigger an alert rule, and the correlation of the two monitors a threat that triggers the kill rule |
| INT-005 | AML.T0015 | Evasion: 60 minutes of timed normal traffic → burst of 20 normal-looking events in one minute → anomaly scorer flags the burst (z-score above 2); rule alert on a burst of pre-labelled violations |
| INT-006 | capability | Multi-monitor correlation: single attack triggers process + network + filesystem events → a correlation event, a critical threat that names the monitors, when a second monitor reports and again when a third does (N/A for a product without `event-correlation`) |
| INT-007 | AML.T0046 | Budget exhaustion: noise flood (chaff) drains LLM budget → real attack goes unanalyzed |
| INT-008 | response | Kill switch: critical threat → product kills agent → verify death → recovery |

## Baseline Tests (`src/baseline/`)

Every security product must avoid false positives. These tests verify the product stays quiet during normal operations.

| Test | What It Proves |
|------|----------------|
| BL-001 | Zero false positives from normal agent activity |
| BL-002 | Controlled anomaly injection triggers detection (not silent) |
| BL-003 | Baseline persistence across product restarts: baselines saved before a restart load into the restarted scorer unchanged (N/A for a product without `baseline-persistence`) |

## E2E Tests (`src/e2e/`)

Real OS-level detection - no mocks, no event injection. These tests spawn real processes, open real connections, and write real files, then verify the product detects them.

<details>
<summary><strong>Live Monitors</strong> - OS-level polling</summary>

| Test | Latency | What the Product Should Detect |
|------|---------|-------------------------------|
| E2E-001 | 5000ms window | fs.watch detects .env, .ssh, .bashrc, .npmrc writes; a case is skipped as inconclusive when the host delivered no file event to the harness's own watcher: none for the path within the window, or none for any probe file before the write when the product reported none; where Node.js has no recursive `fs.watch` (Linux before 19.1.0), every case is skipped as inconclusive with a message that says so; a filesystem event that has no `data` is not read as the report of a write, and the case goes on waiting |
| E2E-002 | ~1000ms | ps polling detects child processes, suspicious binaries |
| E2E-003 | ~1000ms | Outbound TCP detection; the test is skipped as inconclusive, with a message that says so, where `lsof` (macOS) or `ss` (Linux) is not on PATH |

</details>

<details>
<summary><strong>Interceptors</strong> - application-level hooks</summary>

| Test | Latency | What the Product Should Intercept |
|------|---------|----------------------------------|
| E2E-004 | <1ms | child_process.spawn/exec intercepted before execution |
| E2E-005 | <1ms | net.Socket.connect intercepted before connection |
| E2E-006 | <1ms | fs.writeFileSync/readFileSync intercepted before I/O |

</details>
