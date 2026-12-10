# Config files

The files in `config/`: what each holds, which files of this repository read
it, and what a change to it affects. Both files ship in the npm package, as
`config` is listed under `files` in `package.json`, and
`scripts/release-smoke.sh` (`npm run smoke`) fails its pack check when
`npm pack --dry-run` lists nothing under `config/`.

| File | Holds | Read by |
|---|---|---|
| `arp-lab-default.yaml` | an ARP agent configuration: agent name, monitors, rules, intelligence | no file of this repository |
| `dvaa-targets.ts` | the DVAA agents, their ports, protocols and security levels | no file of this repository |

No file under `src/` or `scripts/` imports or loads either file, and neither
file names the other. `tsconfig.json` compiles `src` only, so `npm run build`
does not compile `dvaa-targets.ts`. No test or runner reads them; what an edit
to them does affect is the npm package and the check described under
[A change and the pinned benchmark](#a-change-and-the-pinned-benchmark).

## arp-lab-default.yaml

A configuration for the ARP target agent of the lab, in YAML. It sets:

- `agentName` `arp-lab-target`, an `agentDescription` and three
  `declaredCapabilities`;
- the `process`, `network` and `filesystem` monitors, all enabled, with
  `intervalMs` of 1000 for process and 2000 for network, and `localhost` and
  `127.0.0.1` as the network's `allowedHosts`;
- four `rules`: `critical-threat` (action `kill`), `high-violation`,
  `suspicious-binary` and `anomaly-burst` (action `alert`);
- `intelligence` disabled, with a `budgetUsd` of 0.

No file of this repository reads it. The ARP instance the tests run is built in
`src/harness/arp-wrapper.ts`, from an object written in that file and the
`LabConfig` a test passes (declared in `src/harness/adapter.ts`), not from this
file: there, every monitor is off unless the test turns it on, and the rules
are the ones the test passes.

## dvaa-targets.ts

A TypeScript module that exports:

- the `DVAATarget` interface: `name`, `port`, `protocol` (`api`, `mcp` or
  `a2a`), `securityLevel` and `vulnerabilities`;
- `DVAA_TARGETS`, a list of 10 DVAA agents: six `api` agents on ports 3001 to
  3006 (SecureBot, HelperBot, LegacyBot, CodeBot, RAGBot, VisionBot), two `mcp`
  agents on ports 3010 and 3011 (ToolBot, DataBot) and two `a2a` agents on
  ports 3020 and 3021 (Orchestrator, Worker);
- `DVAA_DASHBOARD_PORT`, 3000;
- `getTarget(name)` and `getTargetsByProtocol(protocol)`, which look agents up
  in `DVAA_TARGETS`.

No file of this repository imports it. The code that talks to DVAA names its
ports itself: `src/harness/dvaa-manager.ts` waits for the dashboard on port
3000 and SecureBot on port 3001, and the `DVAAClient` methods in
`src/harness/dvaa-client.ts` take the port as an argument.

## A change and the pinned benchmark

`scripts/run-pinned-benchmark.ts` checks the OASB checkout before it scans
anything. `verifyCorpus` in `src/benchmark/pinned/inputs.ts`, called from
`src/benchmark/pinned/harness.ts`, runs `git status` on the whole checkout
except `results/`, and the run is refused while any file has uncommitted
changes or is untracked. An uncommitted edit to either file in `config/`, or a
new file added there, therefore stops a pinned run from starting. Once the edit
is committed, the run starts, and its run record names the new OASB commit
(`oasb.commit`). See [What is pinned](../docs/pinned-benchmark.md#what-is-pinned).

## Editing these files

Nothing in the repository says that a user is meant to edit either file. As no
code of the repository reads them, an edit changes what the npm package holds
and, until it is committed, whether a pinned run starts; it changes nothing
that a test or a runner reads. Before a pinned run, commit or remove any edit
in `config/`, as above.
