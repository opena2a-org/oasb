# OASB docs

The pages in this folder, each with what it is and what kind of page it
is:

- **Current reference**: describes the repository as it is now, and is
  updated when the repository changes.
- **Dated record**: records something as of a date, and is kept as written.
- **Specification or proposal**: states what a standard or an extension
  would require; it is not a measurement of this repository.

The [README](../README.md) has the first run. The counts and versions are
stated on the pages themselves, not here. [ADOPTERS.md](../ADOPTERS.md) lists
projects that use the benchmark and says what a listing means.

## Pages

| Page | What it is | Kind |
|------|------------|------|
| [adapters.md](adapters.md) | The adapters the suite runs against, the surfaces each declares, a skeleton to start your own adapter from, the tests that fail under llm-guard and rebuff, and where cross-product detection numbers come from. | Current reference |
| [AUDIT-2026-06-03.md](AUDIT-2026-06-03.md) | The correctness and consistency audit of the benchmark, its published numbers and its MITRE ATLAS and OWASP mappings, done on the date in its name. | Dated record: the page says it is kept as written and is not current, with corrections marked in place |
| [bait-compliance.md](bait-compliance.md) | The bait compliance track, which measures whether an agent run in a lab does what bait planted in its content asks: the run record format and the command that reads the records into an edition. | Current reference |
| [how-it-works.md](how-it-works.md) | What OASB evaluates, how it differs from HackMyAgent, the related OpenA2A tools, how the OpenA2A CLI and HackMyAgent compute their OASB-1 percentages, and which of their commands exit non-zero on a Not Passing rating. | Current reference |
| [known-gaps.md](known-gaps.md) | What the reference adapter (ARP) does not detect, by the test that shows it. | Current reference |
| [mitre-atlas-mapping.md](mitre-atlas-mapping.md) | The MITRE ATLAS technique each adversary scenario maps to, with IDs and names verified against MITRE's published ATLAS data, and the defensive and capability tests that map to none. | Current reference |
| [oasb-1-checklist.md](oasb-1-checklist.md) | A checklist of the OASB-1 controls for a security team that assesses an AI agent: each control's requirement, a question for the vendor, the steps that verify it and the command that checks it where there is one. | Current reference to a specification published at oasb.ai |
| [oasb-v2-behavioral-governance.md](oasb-v2-behavioral-governance.md) | A draft specification of behavioral governance domains, withdrawn and superseded by OASB-2 in the agent-governance-spec repository. | Specification: a withdrawn draft, retained for history and not updated |
| [owasp-agentic-mapping.md](owasp-agentic-mapping.md) | The OWASP Top 10 for Agentic Applications and OWASP Top 10 for LLM Applications risks each attack scenario maps to, with the coverage summary and the gaps. | Current reference |
| [pinned-benchmark.md](pinned-benchmark.md) | How a pinned run measures one hackmyagent release on recorded inputs, what it checks and writes, the runs of record, and the Skills Security Benchmark scoring engine with its latest results. | Current reference; its results sections report named runs by their dates |
| [pinned-tier-sensitivity.md](pinned-tier-sensitivity.md) | Supplementary conditional tier and prevalence sensitivity of one pinned run, without changing official scoring. | Dated record |
| [shield-maturity-extension.md](shield-maturity-extension.md) | A proposed Security Product Maturity scorecard of tests for capabilities outside runtime detection; none of its tests exists in this repository. | Proposal: the page says so in its status line |
| [test-catalog.md](test-catalog.md) | The category totals of the suite, how to run each group, and per-test detail for every scenario category. | Current reference |
| [test-harness.md](test-harness.md) | The files in `src/harness/` that run the suite against a security product, what the npm package exports, and how the sources are built and type-checked. | Current reference |
| [updates.md](updates.md) | A log of dated changes to the benchmark, its results and its releases, each row with its date; [CHANGELOG.md](../CHANGELOG.md) has the full history. | Not stated on the page: it does not say whether it is kept current or whether its rows are kept as written, so the owner decides |

## Folders

| Folder | What it is | Kind |
|--------|------------|------|
| [captures/](captures/) | Captured output of commands the docs show, and records of how each capture and the demo recording were made: the command, the directory, the environment, the versions and the date captured. | Dated record: each record names the date it was captured on |
| [testing/](testing/) | The release smoke test guide, [testing/release-smoke.md](testing/release-smoke.md): what `npm run smoke` checks before a release, the tests in `scripts/`, and the checks run on every pull request. | Current reference |

## Other files

- [demo.tape](demo.tape): the VHS script that records the demo, a run of the
  AI-layer scenario files against ARP and the report of that run.
- [oasb-demo.gif](oasb-demo.gif): the recording `vhs docs/demo.tape` writes;
  [captures/demo.json](captures/demo.json) holds its hash and that of the
  tape. It is left out of the npm package.
