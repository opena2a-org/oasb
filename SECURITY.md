# Security policy

Where to report a vulnerability in the code this repository ships, what such a
report covers, and what the attack samples in the repository are.

## Reporting a vulnerability

To report a vulnerability privately, email info@opena2a.org with "disclosure"
in the subject line. It is the channel [CONTRIBUTING.md](CONTRIBUTING.md#how-to-contribute)
gives for coordinated disclosure.

An issue or a pull request on this repository is public, so use the email
address for anything that should stay private until it is fixed.

[STATUS.md](STATUS.md) states the stage of the repository and what that stage
means for security patches.

## What is in scope

The code this repository ships:

- `src/`: the harness, the adapters, the scoring engine and the benchmark
  runner ([src/README.md](src/README.md)).
- `bin/`: the `oasb` command of the package, which `package.json` names as
  `bin/oasb.mjs` and npx runs ([bin/README.md](bin/README.md)).
- `scripts/`: the scripts of the repository ([scripts/README.md](scripts/README.md)).
- The published package, `@opena2a/oasb`.

A report is in scope when the fault is in that code itself: in what the
harness, the command or a script does when it runs.

## What is not a vulnerability

The repository is a security benchmark, and part of it is malicious on
purpose:

- The files under `corpus/` are labelled samples for scanners to be scored
  on. The ones labelled malicious are attack payloads by design
  ([corpus/README.md](corpus/README.md)).
- The attack scenarios under `src/` (`src/atomic/`, `src/baseline/`,
  `src/integration/` and `src/e2e/`) simulate an adversary so that a security
  product can be tested on detecting it.
- The credentials in those files are placeholders, not credentials of any
  account. `scripts/placeholder-credentials.test.mjs` fails when an
  API-key-shaped value in `src/` does not spell FAKE.

A scanner that flags these files has found the test data of the benchmark, not
a vulnerability in it. A new attack technique is welcome as a contribution:
CONTRIBUTING.md gives the same email address and subject line for it.

A finding about a product the adapters load, such as arp-guard, belongs with
the maintainers of that product. The [README](README.md#quick-start) says
which vulnerabilities `npm ci` reports and that they are in vitest, the test
runner, and in the products the adapters load.
