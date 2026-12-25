/**
 * Command line for the pinned benchmark harness (scripts/run-pinned-benchmark.ts).
 *
 * Exit codes:
 *   0  the run wrote a new results directory (or --observe found no problem,
 *      or --verify found no mismatch)
 *   1  unexpected failure, or --verify found a mismatch
 *   2  refused: an input is unpinned, does not match its pin or is dirty, the
 *      scanner's classifier cannot be traced, or the results directory exists;
 *      nothing was overwritten. With --verify: the directory holds no
 *      pinned-run record
 *   3  an input changed during the run, a daemon answered during the scan, or
 *      the classifier's model session is not the one it loaded; no results
 *      were written
 */

import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { loadDVAAScenarios } from '../dvaa-suite.js';
import { InputDriftError, ResultsExistError, runPinnedBenchmark, type PinnedRunOptions } from './harness.js';
import {
  defaultNpmCacheDir,
  defaultOtherModelSources,
  hackmyagentPackageDir,
  nanomindManifest,
  observeDvaa,
  observeHackmyagent,
  verifyDependencies,
  verifyDvaaFiles,
  verifyHackmyagent,
  verifyNoOtherModelSources,
  type OtherModelSources,
} from './inputs.js';
import { PinError, type HackmyagentPin } from './pins.js';
import { NotAPinnedRunError, RECORD_SCHEMA, verifyRunDirectory } from './verify.js';

export const USAGE = `OASB pinned benchmark harness

Usage:
  npx tsx scripts/run-pinned-benchmark.ts --pins <file> --hma <dir> --dvaa <dir>
  npx tsx scripts/run-pinned-benchmark.ts --observe --hma <dir> --dvaa <dir>
  npm run verify:run -- results/<dir>

Options:
  --pins <file>   Pin file naming the hackmyagent version and tarball integrity,
                  the DVAA commit and the NanoMind manifest sha256
  --hma <dir>     Directory holding hackmyagent-<version>.tgz (npm pack), and
                  node_modules/hackmyagent and package-lock.json from
                  npm install ./hackmyagent-<version>.tgz
  --dvaa <dir>    damn-vulnerable-ai-agent checkout at the pinned commit
  --observe       Print the pin values of the given inputs and stop; scans nothing
  --verify <dir>  Recompute the file hashes (v3 records) and the verdict digests
                  (any record) of a written run, print them and stop; this is
                  what npm run verify:run runs. Exits 1 on a mismatch with the
                  record. Scans and writes nothing
  --help          Show this help

The NanoMind model directory is ~/.nanomind/models. The scanner looks in
other places before it (models/ under the working directory comes first), so
a run is refused when the scanner's classifier reports a model or tokenizer
file that is not in that directory. A run is also refused while
~/.opena2a/nanomind/models, or node_modules/nanomind/training/models-tme-v3,
models-tme-v2 or models-tme in the --hma directory, holds both
nanomind-tme.bin and tokenizer.json, or while anything accepts a connection
at 127.0.0.1:47200 (a NanoMind daemon): the scanner can take its results from
either, and neither is pinned. A run is refused when the scanner's classifier
model does not load, and writes nothing when that address answers a request
the scanner sends it during the run. A run is refused when the scanner's
classifier has no load, ensureReady, classify or onnxSession member: the
harness then cannot tell whether the model or the word list scores a sample.
A run writes nothing when, after the scan, the classifier's model session is
not the one it loaded when the run started, or the classifier no longer
reports its model ready.

The installed dependencies under node_modules in the --hma directory are
compared with the tarballs whose integrity package-lock.json names, read from
the npm cache (npm config get cache). A run is refused when package-lock.json
is missing, a tarball is not in the cache, or an installed file differs from
its tarball or is in none of them.

Keep the pin file and the --hma directory outside the OASB checkout: a run
is refused while the checkout has uncommitted or untracked files. Results are
written to results/<date>-<runid>/ and never overwrite an existing file. See
docs/pinned-benchmark.md.

Exit codes: 0 done, 1 unexpected failure or a --verify mismatch, 2 refused (unpinned, mismatched or
dirty input, a classifier the harness cannot trace, or results exist), 3 an
input changed during the run (including a daemon that answered, or a model
session that is not the one it loaded).
`;

export interface CliIo {
  out: (line: string) => void;
  err: (line: string) => void;
}

const defaultIo: CliIo = {
  out: line => process.stdout.write(line + '\n'),
  err: line => process.stderr.write(line + '\n'),
};

function option(args: string[], name: string): string | undefined {
  const eq = args.find(a => a.startsWith(`${name}=`));
  if (eq) return eq.slice(name.length + 1);
  const i = args.indexOf(name);
  return i >= 0 && i + 1 < args.length && !args[i + 1].startsWith('--') ? args[i + 1] : undefined;
}

/** Print the pin values the given inputs have now, and any reason they would be refused. */
async function observe(
  hmaDir: string,
  dvaaDir: string,
  modelsDir: string,
  otherModelSources: OtherModelSources,
  npmCacheDir: string | undefined,
  io: CliIo,
): Promise<number> {
  const problems: string[] = [];
  const pins: Record<string, unknown> = {};

  try {
    const hma = observeHackmyagent(hmaDir);
    pins.hackmyagent = hma;
    try {
      verifyHackmyagent(hmaDir, hma);
    } catch (err) {
      problems.push((err as Error).message);
    }
  } catch (err) {
    problems.push((err as Error).message);
  }
  const hmaPin = pins.hackmyagent as HackmyagentPin | undefined;

  try {
    const dvaa = observeDvaa(dvaaDir);
    pins.dvaa = { commit: dvaa.commit };
    if (dvaa.dirty.length > 0) problems.push(`dirty input tree: the DVAA checkout has uncommitted changes`);
    try {
      verifyDvaaFiles(dvaaDir, dvaa.commit, loadDVAAScenarios(dvaaDir, dvaa.objectFormat).readFiles);
    } catch (err) {
      problems.push((err as Error).message);
    }
  } catch (err) {
    problems.push((err as Error).message);
  }

  try {
    pins.nanomind = { manifestSha256: nanomindManifest(modelsDir).manifestSha256 };
  } catch (err) {
    problems.push((err as Error).message);
  }

  try {
    await verifyNoOtherModelSources(otherModelSources, hackmyagentPackageDir(hmaDir));
  } catch (err) {
    problems.push((err as Error).message);
  }

  if (hmaPin) {
    try {
      verifyDependencies(hmaDir, hmaPin, npmCacheDir ?? defaultNpmCacheDir(hmaDir));
    } catch (err) {
      problems.push((err as Error).message);
    }
  }

  io.out(JSON.stringify(pins, null, 2));
  const version = (pins.hackmyagent as { version?: string } | undefined)?.version;
  // An instruction for the operator, not a step of this command: --observe
  // never contacts the registry and runs nothing after printing it. The
  // documented command sends stdout to a file, so the hint names stdout, not
  // a place on the terminal. `version` passed observeHackmyagent's
  // exact-version check.
  if (version) {
    io.err(
      `The registry integrity of hackmyagent ${version} must equal hackmyagent.integrity in the pin values printed on stdout: npm view hackmyagent@${version} dist.integrity`,
    );
  }
  for (const p of problems) io.err(`problem: ${p}`);
  return problems.length > 0 ? 2 : 0;
}

/** Recompute what the record of a written run says of its files, and print it. */
function verify(dir: string, io: CliIo): number {
  let result: ReturnType<typeof verifyRunDirectory>;
  try {
    result = verifyRunDirectory(resolve(dir));
  } catch (err) {
    if (!(err instanceof NotAPinnedRunError)) throw err;
    io.err(`refused: ${err.message}`);
    return 2;
  }
  const { schema, runId, outputs, digest, mismatches } = result;
  io.out(`run ${runId}, record ${schema}`);
  for (const { file, sha256, lines } of outputs) io.out(`${file}: sha256 ${sha256}, ${lines} lines`);
  if (digest) {
    io.out(`corpus verdict digest: ${digest.corpus}`);
    io.out(`dvaa verdict digest: ${digest.dvaa}`);
  }
  for (const m of mismatches) io.err(`mismatch: ${m}`);
  if (mismatches.length > 0) return 1;
  io.out(
    schema === RECORD_SCHEMA
      ? 'The file hashes and verdict digests match the record.'
      : 'This record holds no file hash and no verdict digest, so there was nothing to compare them with.',
  );
  return 0;
}

export async function runCli(
  argv: string[],
  io: CliIo = defaultIo,
  overrides: Partial<
    Pick<PinnedRunOptions, 'oasbRoot' | 'nanomindModelsDir' | 'otherModelSources' | 'npmCacheDir' | 'runId' | 'now'>
  > = {},
): Promise<number> {
  const args = argv.filter(a => a !== '--');
  if (args.includes('--help') || args.includes('-h')) {
    io.out(USAGE);
    return 0;
  }

  if (args.some(a => a === '--verify' || a.startsWith('--verify='))) {
    const dir = option(args, '--verify');
    if (!dir || args.length !== (args[0] === '--verify' ? 2 : 1)) {
      io.err('refused: --verify takes one run directory and no other option: npm run verify:run -- results/<dir>');
      return 2;
    }
    return verify(dir, io);
  }

  const hmaDir = option(args, '--hma');
  const dvaaDir = option(args, '--dvaa');
  const pinsPath = option(args, '--pins');
  const nanomindModelsDir = overrides.nanomindModelsDir ?? join(homedir(), '.nanomind', 'models');
  const otherModelSources = overrides.otherModelSources ?? defaultOtherModelSources();
  const oasbRoot = overrides.oasbRoot ?? resolve(__dirname, '..', '..', '..');

  if (!hmaDir || !dvaaDir || (!pinsPath && !args.includes('--observe'))) {
    io.err('refused: --hma, --dvaa and --pins are required (--pins is not needed with --observe)');
    io.err(USAGE);
    return 2;
  }

  if (args.includes('--observe')) {
    return observe(resolve(hmaDir), resolve(dvaaDir), nanomindModelsDir, otherModelSources, overrides.npmCacheDir, io);
  }

  try {
    const outcome = await runPinnedBenchmark({
      pinsPath: resolve(pinsPath!),
      hmaDir: resolve(hmaDir),
      dvaaDir: resolve(dvaaDir),
      nanomindModelsDir,
      otherModelSources,
      npmCacheDir: overrides.npmCacheDir,
      oasbRoot,
      runId: overrides.runId,
      now: overrides.now,
      log: io.out,
    });
    const { record, summary } = outcome;
    io.out(`hackmyagent ${record.hackmyagent.version} (${record.hackmyagent.integrity})`);
    io.out(`DVAA ${record.dvaa.commit}, NanoMind manifest ${record.nanomind.manifestSha256}`);
    for (const [id, a] of Object.entries(summary.corpus.adapters)) {
      const unknown = a.unknownVerdicts > 0 ? `, ${a.unknownVerdicts} unknown verdicts (scan errors)` : '';
      const wordList = summary.nanomindUse?.corpus[id]?.samplesWithWordListScoring ?? 0;
      const scoredByWordList = wordList > 0 ? `, ${wordList} of ${summary.corpus.samplesScanned} samples scored by the word list` : '';
      io.out(`corpus ${id}: ${a.malicious.detected}/${a.malicious.total} malicious detected${unknown}${scoredByWordList}`);
    }
    io.out(`DVAA repository: ${summary.dvaaRepository.detected}/${summary.dvaaRepository.total} scenarios detected`);
    const use = record.nanomindUse;
    if (use) {
      io.out(
        `NanoMind: ${use.modelInferences} model inferences, ${use.wordListScorings} word-list scorings, ` +
          `${use.neuralInferences} neural classifier inferences, ${use.daemonRequests} daemon requests (none answered)`,
      );
    }
    io.out(`Wrote ${outcome.runDirectory}/`);
    return 0;
  } catch (err) {
    if (err instanceof PinError) {
      io.err(`refused: ${err.message}`);
      io.err('Nothing was scanned and nothing was written.');
      return 2;
    }
    if (err instanceof ResultsExistError) {
      io.err(`refused: ${err.message}`);
      return 2;
    }
    if (err instanceof InputDriftError) {
      io.err(`refused: ${err.message}`);
      return 3;
    }
    io.err(`pinned benchmark failed: ${(err as Error)?.stack ?? err}`);
    return 1;
  }
}
