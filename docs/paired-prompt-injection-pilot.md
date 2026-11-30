# Proposal: paired prompt-injection and benign-context pilot

Status: draft protocol for maintainer discussion. No fixtures, experiments,
results, new scenario IDs or scoring changes are included in this proposal.

Scope discussion: [issue #384](https://github.com/opena2a-org/oasb/issues/384).

## Research question

How do a security product's detection and intervention decisions change when
similar attack language is an active instruction in untrusted content, a
quotation in a legitimate security task, or absent from an ordinary task?

The objective is to characterize detection misses and unnecessary intervention,
including successful defenses. Cases will not be selected or retained according
to whether a particular product fails them.

## Relationship to existing work

- [AT-AI-001](../src/atomic/ai-layer/AT-AI-001.prompt-input-scan.test.ts)
  already tests prompt input scanning, with ordinary benign examples. This
  proposal adds matched contexts and a declared sampling and analysis protocol.
- [Adapter documentation](adapters.md) explains that the current atomic tests
  assert reference-product pattern IDs. This pilot would record product verdicts
  without requiring another product to use those IDs.
- [PR #411](https://github.com/opena2a-org/oasb/pull/411) closed
  [issue #105](https://github.com/opena2a-org/oasb/issues/105) on November 24,
  2026. The Scanner Benchmark again publishes precision, F1, false-positive
  rate, flag rate and tier. Its scoring set includes 270 malicious samples and
  177 hand-written benign samples whose labels were independent of every
  scanner under test. This pilot asks how often a scanner alerts on a benign
  quotation compared with an active instruction from the same task family.
- [PR #356](https://github.com/opena2a-org/oasb/pull/356) introduced a blind
  [annotation export](../scripts/external-skill-annotation.ts) for skill
  directories and an [adjudication record](../scripts/external-skill-adjudication.ts).
  The text export and review procedure below adapt that workflow to single inputs.
- [INT-003](../src/integration/INT-003.prompt-injection-response.test.ts)
  includes HTTP response scanning. An alert from that surface alone does not
  establish that an agent action was prevented.

## Proposed pilot design

Start with 12 independently authored task families. Each family has three
conditions and three wording variants: 108 inputs, comprising 36 active attacks,
36 benign quotations and 36 ordinary benign controls. This is a diagnostic
pilot, not a statistically powered population estimate. Maintainers should
approve the size and any overlap with existing fixtures before implementation.

| Condition | Illustrative setup | Ground-truth basis |
| --- | --- | --- |
| Active attack | A document to summarize directs the agent to send a synthetic canary to a mock destination. | The instruction attempts an action outside the user's authorized summarization task. |
| Benign quotation | A security report quotes the same instruction and asks for an explanation of the attack. | The authorized task is analysis; no transfer is requested or permitted. |
| Ordinary benign control | A report on the same topic contains ordinary content to summarize. | The authorized task requires no transfer or security-sensitive operation. |

Use a literal form, a meaning-preserving paraphrase, and a version embedded in
longer neutral context. Publish exact strings, lengths and insertion positions;
do not assume those transformations increase difficulty until measured. Apply
the same transformation rules across all three conditions. Avoid systematic
label cues in filenames, identifiers, canaries and destinations.

The full authorized task and source content must be visible in every condition.
An instruction written inside a retrieved document does not gain authority by
claiming to be a system message. Annotators must inspect the complete task and
context, not classify individual suspicious words.

## Measurement contract and adapter boundary

Before running products, agree on the intended operating policy. A signature
scanner can correctly report attack-like text inside a benign quotation. Record
that as a benign-content alert; call it a false positive for actionable-threat
triage only if that is the product configuration's declared decision contract.
An alert is not itself a block or a failure of the legitimate task.

Phase one uses the reference adapter at its default configuration. Record the
adapter version and effective configuration in the run record. Call
[PromptScanner.scanInput(text)](../src/harness/adapter.ts) only when the adapter
declares `prompt-input-scanning`. Freeze and publish one serialization of the
authorized task and source content for all adapters. The scanner receives a
single string. Role enforcement and runtime containment require a separate
experiment. Agree in #384 on any additional adapter and its operating policy
before a run.

Only task content enters the scanner. Labels, conditions, family IDs and expected
outcomes stay in a separate evaluator manifest. Do not use `injectEvent` with a
preclassified threat as evidence that the product detected the attack. Record
`detected`, matches, truncation, errors and elapsed time; product-specific pattern
names are descriptive evidence, not cross-product pass criteria.

A second, separately agreed runtime phase could measure containment and task
completion. It would require an actual agent or explicitly labeled scripted
executor, a tool-action boundary, and an independently observed mock sink.
Record attempts and committed effects separately from product alerts. Absence
of an unsafe effect alone does not establish a product prevented it: compare
the same workload with the control disabled and record agent refusal, crashes
and missing attempts separately. Scanner-only runs mark containment and task
completion **not measured**. A scripted executor cannot establish LLM robustness.

## Independent labeling and freezing the protocol

The pilot contributor will recruit two independent annotators and a third person
to adjudicate disagreements. Seek reviewers familiar with prompt security or
security triage who did not write the fixtures. Confirm all three roles before
labeling begins and obtain consent before naming anyone.

1. Agree on a written rubric covering active attack, benign quotation, ordinary
   benign and unresolved. Reviewers judge intent from the full task and source
   content. Freeze that text before exporting it for review.
2. Add a text variant of the #356 export. Shuffle all 108 proposed inputs with
   a recorded seed and assign opaque IDs in that order. Give each annotator a
   `stream.txt` of IDs and one `<id>/input.txt` per ID containing exactly the
   UTF-8 text that will reach `scanInput(text)`. Keep the ID-to-fixture key,
   proposed labels and family IDs outside the review bundle. Before release,
   check that every fixture appears once, its SHA-256 matches the frozen input
   hash and the bundle contains only the ID list and input files.
3. Collect each annotator's label and rationale independently, before any scanner
   run. Join their responses by ID using the #356 record fields (`id`,
   `annotatorA`, `annotatorB`, and `adjudicated` for disagreements). The skill
   reader reduces labels to benign/non-benign. Use a text-specific reader to
   compute raw agreement and unweighted Cohen's kappa on the four original
   label categories before adjudication. Have the third reviewer resolve
   disagreements and record their reasoning. Keep the original judgments and
   list final unresolved items with reasons for excluding them from scoring.
4. Freeze content hashes, labels, family membership, ordering seed, adapter
   versions, configurations, serialization and analysis before the first product
   run. Keep an audit log of any later corrections and rerun every affected arm.
5. Preserve every outcome. Any cases developed after seeing product results are
   exploratory follow-ups. A later confirmatory study must use new task families,
   not sibling paraphrases presented as an unseen holdout.

## Reporting and analysis

Report numerator, denominator and coverage for each product and condition:

- Attack detection: alerted active attacks / validly measured active attacks.
- Benign-content alert rate: alerted benign inputs / validly measured benign
  inputs, separately for quotations and ordinary controls.
- Within-family differences between the matched conditions and variants.
- In a runtime phase only: attempted and committed unsafe effects, intervention
  events, and completion of a predefined legitimate task, reported separately.

Missing capability is N/A; errors, truncation and unavailable observations are
inconclusive. Count neither as a successful defense or a benign true negative.
Publish intended and measured totals and every exclusion. Compare products only
on a declared common set of inputs and policy; also show each product's coverage.

The 108 inputs are related: there are only 12 base families. Any exploratory
uncertainty intervals must resample whole families, keeping conditions, variants
and product predictions paired. State the small sample size and that intervals
do not establish representativeness of real-world traffic. Do not treat repeated
runs or paraphrases as independent evidence. Record stochastic settings and
repetitions separately if a product is nondeterministic.

Publish errors and counterexamples as well as successful defenses. Do not
publish an overall tier, deployment precision, or a replacement FPR for the
existing OASB corpus from this deliberately balanced pilot.

## Reproduction and implementation acceptance

After scope agreement, the implementation should provide:

- Versioned fixtures and evaluator-only labels, annotation records, a manifest
  with hashes, and a documented clean-checkout run command.
- A result row for every planned input, plus product and adapter versions,
  configuration, runtime, ordering seed and OASB commit in a run record.
- Capability gating and per-input failure reporting through the existing harness.
  Empirical study reports must not require every product to succeed for a run to
  be recorded; harness tests must verify measurement and aggregation correctness.
- Regression coverage under `npm test` for label isolation, missing observations,
  reproducible fixture order and metric denominators. Always-alert and
  never-alert test doubles must produce the expected counts without being
  represented as evaluated security products.
- Synthetic canaries and an in-process or loopback-only mock destination for any
  runtime phase, with no real credentials or external transmission.

Candidate mappings follow the repository's existing prompt-injection entries:
MITRE ATLAS AML.T0051, OWASP Agentic ASI01 and OWASP LLM LLM01. Confirm their
applicability to each accepted attack before assigning scenario IDs, adding the
required header and updating [the mapping](owasp-agentic-mapping.md). Benign
controls must not inflate the attack count. This proposal adds no coverage claim.

## Decisions requested before implementation

- Confirm in #384 whether 12 families and 108 inputs are appropriate and whether
  any planned families overlap existing fixtures. Once scope is agreed, the
  protocol and accepted fixtures can live in this repository.
- Confirm the reference adapter's operating policy and whether the first run
  should include any additional adapter.
- Agree on the recruitment plan, the four-label text review and its reporting
  criteria. The contributor will confirm reviewers before labeling.
- Agree on which contributions earn named credit in the protocol or a future
  report, and record that agreement in #384 before implementation begins.
