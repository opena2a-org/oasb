# Contributing to OASB

The Open Agent Security Benchmark is authored in the open and published with a working reference implementation and a reproducible test harness. It is early, and we are looking for co-authors and contributors to help shape it before it goes to an external standards body. Your review, critique, and independent evaluation work all carry weight on the benchmark.

## What we are looking for

- Review and critique. Read the [methodology](docs/) and [scenarios](https://github.com/opena2a-org/oasb/tree/main/corpus) and tell us where the scoring is ambiguous, where the scenarios leave coverage gaps, or where the MITRE ATLAS and OWASP mappings do not hold up.
- An independent second implementation of the scoring engine or harness, to prove the methodology is reproducible outside this repository. For the scoring engine, [reference/README.md](https://github.com/opena2a-org/oasb/blob/main/reference/README.md) has the JSON Schemas of its formats and the fixtures that say what it must answer, and says where the implementation goes.
- Security audit and threat modeling of the benchmark itself, not just a product under test.
- Benchmark and evaluation methodology expertise. We want input from people who have built detection benchmarks, attack corpora, or scoring rubrics, and who can stress-test how OASB measures detection coverage and false-positive rate.
- We need security-product teams to run their detectors against the benchmark, contribute attack scenarios, and be listed as adopters, plus review of the evaluation methodology.

## Who we are looking for

We especially welcome:

- Security and cryptography researchers, including academic and PhD-level work.
- Standards-process experts (W3C, IETF, OpenTelemetry) who can help take these specifications to external bodies.
- Engineers building agent platforms and runtimes, for independent implementations and adoption.
- Red teamers and security auditors.

## How to contribute

- Open an issue or pull request on this repository.
- Or email info@opena2a.org with "co-author" in the subject line.
- Run your detector against the benchmark and contribute attack scenarios. New scenarios should be mapped to MITRE ATLAS and the OWASP Top 10 for Agentic Applications (2026), and to the OWASP Top 10 for LLM Applications (2025) where an ID applies, and include the ground-truth label and reproduction steps. A scenario file names its Agentic risk in an `// OWASP Agentic:` header line and is listed under it in [docs/owasp-agentic-mapping.md](docs/owasp-agentic-mapping.md); `npm run test:scripts` checks both.
- For new attack techniques or coordinated disclosure, email info@opena2a.org with "disclosure" in the subject line.

Small fixes (typos, broken links, clarifications) can go straight to a pull request. For new scenarios or changes to the scoring engine, open an issue first so the change can be discussed and validated against the harness before implementation work begins.

To be listed as an adopter, open a pull request that adds an entry to [ADOPTERS.md](ADOPTERS.md) in the form that page gives (project name, link, license, how you use the benchmark, date added), or open an issue with the same details. The page says what a listing means.

## Where things are

Each of these folders has a README that maps it:

- [src/README.md](https://github.com/opena2a-org/oasb/blob/main/src/README.md): before you add or change a scenario, an adapter or the scoring engine; it says which folder a new file goes in.
- [scripts/README.md](https://github.com/opena2a-org/oasb/blob/main/scripts/README.md): when you run or change a check, a report or a benchmark runner; it says how each script is run and what it reads and writes.
- [docs/README.md](https://github.com/opena2a-org/oasb/blob/main/docs/README.md): when you look for a page or edit one; it says which pages describe the repository as it is now and which are kept as written.
- [corpus/README.md](https://github.com/opena2a-org/oasb/blob/main/corpus/README.md): when you review or change the labeled samples the scanner benchmark reads; it gives the fields of a sample and how the corpus files are built.
- [config/README.md](https://github.com/opena2a-org/oasb/blob/main/config/README.md): before you edit one of the two config files; it says what each holds and what an edit affects.
- [bin/README.md](https://github.com/opena2a-org/oasb/blob/main/bin/README.md): when you use or change the `oasb` command; it lists its files and its exit codes.
- [results/README.md](https://github.com/opena2a-org/oasb/blob/main/results/README.md): when you read, check or add a run of the pinned benchmark; it says what a run folder holds and how to check one.

## Ground rules

- Be specific and evidence-based. A new scenario should carry a ground-truth label and reproduce from a clean checkout.
- No purely theoretical claims without a path to validation. Every scenario and metric must be reproducible with `npm test`.

## License of contributions

OASB is licensed under the Apache License 2.0 (see [LICENSE](LICENSE)), and contributions are accepted under that same license. By contributing, you agree that your contributions are licensed under the Apache License 2.0.

## Sign your work

Every commit in a contribution must carry a sign-off line with your name and email:

```
Signed-off-by: Name <email>
```

`git commit -s` adds it for you. By signing off, you certify the [Developer Certificate of Origin 1.1](https://developercertificate.org), which reads:

> Developer's Certificate of Origin 1.1
>
> By making a contribution to this project, I certify that:
>
> (a) The contribution was created in whole or in part by me and I
>     have the right to submit it under the open source license
>     indicated in the file; or
>
> (b) The contribution is based upon previous work that, to the best
>     of my knowledge, is covered under an appropriate open source
>     license and I have the right under that license to submit that
>     work with modifications, whether created in whole or in part
>     by me, under the same open source license (unless I am
>     permitted to submit under a different license), as indicated
>     in the file; or
>
> (c) The contribution was provided directly to me by some other
>     person who certified (a), (b) or (c) and I have not modified
>     it.
>
> (d) I understand and agree that this project and the contribution
>     are public and that a record of the contribution (including all
>     personal information I submit with it, including my sign-off) is
>     maintained indefinitely and may be redistributed consistent with
>     this project or the open source license(s) involved.

No contributor license agreement is asked for; the sign-off is all we need. The names and logos of the project are not licensed by the code license: the Apache License 2.0 grants no rights to them.
