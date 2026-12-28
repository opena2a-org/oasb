/**
 * The hashes a pinned run records of its own output files, and the check that
 * recomputes them (`npm run verify:run -- results/<dir>`).
 *
 * A v3 record holds, for each output file, its sha256 and its number of
 * lines, and a verdict digest: one sha256 over the corpus verdicts and one
 * over the DVAA verdicts. The digests read only who judged what and how, so
 * two runs that gave every sample the same verdict have equal digests even
 * when their files differ in another field. They can be computed for a run of
 * any record format.
 *
 * The record is not signed: a change that also rewrites the hashes in
 * record.json passes this check. The equal-pins test in
 * runs-of-record.test.ts compares the digests of committed runs with each
 * other.
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * v3 adds the sha256 and line count of each output file and the verdict
 * digest. v2 added what scored each sample: `nanomind` on every prediction
 * line, `nanomindUse` in the summary and run totals in the record. A v1 run
 * does not say whether its classifier ran the model or the word list.
 */
export const RECORD_SCHEMA = 'oasb-pinned-run/v3';
export const RECORD_SCHEMA_V2 = 'oasb-pinned-run/v2';
export const RECORD_SCHEMA_V1 = 'oasb-pinned-run/v1';

/** The output files of a run beside record.json. */
export const OUTPUT_FILES = {
  corpusPredictions: 'corpus-predictions.jsonl',
  dvaaPredictions: 'dvaa-predictions.jsonl',
  summary: 'summary.json',
} as const;

export type OutputName = keyof typeof OUTPUT_FILES;

/** An output file as a v3 record describes it. `lines` counts line feeds. */
export interface OutputFile {
  file: string;
  sha256: string;
  lines: number;
}

export interface VerdictDigest {
  /** sha256 over the sorted lines `adapterId TAB sampleId TAB verdict`. */
  corpus: string;
  /** sha256 over the sorted lines `scenario TAB detected`. */
  dvaa: string;
}

/** The directory holds no pinned-run record this version can check. */
export class NotAPinnedRunError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotAPinnedRunError';
  }
}

export function describeOutput(file: string, content: Buffer | string): OutputFile {
  const bytes = typeof content === 'string' ? Buffer.from(content) : content;
  let lines = 0;
  for (const byte of bytes) if (byte === 0x0a) lines++;
  return { file, sha256: createHash('sha256').update(bytes).digest('hex'), lines };
}

/** One digest line per prediction line: the named fields, joined by tabs. */
function digestLines(file: string, text: string, fields: Array<[name: string, type: 'string' | 'boolean']>): string[] {
  const rows = text.split('\n');
  if (rows[rows.length - 1] === '') rows.pop();
  return rows.map((row, i) => {
    let parsed: Record<string, unknown> | null;
    try {
      parsed = JSON.parse(row);
    } catch {
      throw new Error(`${file} line ${i + 1} is not valid JSON`);
    }
    return fields.map(([name, type]) => {
      const value = parsed?.[name];
      // A tab or line feed inside a field could make two lists of verdicts give one digest.
      if (typeof value !== type || /[\t\n]/.test(String(value))) {
        throw new Error(`${file} line ${i + 1} has no ${type} "${name}" without a tab or line feed`);
      }
      return String(value);
    }).join('\t');
  });
}

/** sha256 over the lines in byte order, each ended by a line feed (`LC_ALL=C sort | shasum -a 256`). */
function sortedDigest(lines: string[]): string {
  const sorted = lines.map(line => Buffer.from(`${line}\n`)).sort(Buffer.compare);
  return createHash('sha256').update(Buffer.concat(sorted)).digest('hex');
}

/** The digests of the text of corpus-predictions.jsonl and of dvaa-predictions.jsonl. */
export function verdictDigest(corpusPredictions: string, dvaaPredictions: string): VerdictDigest {
  return {
    corpus: sortedDigest(digestLines(OUTPUT_FILES.corpusPredictions, corpusPredictions, [
      ['adapterId', 'string'], ['sampleId', 'string'], ['verdict', 'string'],
    ])),
    dvaa: sortedDigest(digestLines(OUTPUT_FILES.dvaaPredictions, dvaaPredictions, [
      ['scenario', 'string'], ['detected', 'boolean'],
    ])),
  };
}

export interface RunVerification {
  schema: string;
  runId: string;
  /** The output files as they are now, for a v3 run; empty for v1 and v2. */
  outputs: OutputFile[];
  /** Recomputed from the predictions files; null when they cannot be read. */
  digest: VerdictDigest | null;
  /** Every difference between the record and the files. */
  mismatches: string[];
}

/** Recompute the hashes and digests of the run in `dir` and compare them with its record. */
export function verifyRunDirectory(dir: string): RunVerification {
  let record: any;
  try {
    record = JSON.parse(readFileSync(join(dir, 'record.json'), 'utf-8'));
  } catch (err) {
    throw new NotAPinnedRunError(`${join(dir, 'record.json')} cannot be read: ${(err as Error).message}`);
  }
  const schema = record?.schema;
  if (schema !== RECORD_SCHEMA && schema !== RECORD_SCHEMA_V2 && schema !== RECORD_SCHEMA_V1) {
    throw new NotAPinnedRunError(
      `${join(dir, 'record.json')} has the schema ${JSON.stringify(schema)}, not ${RECORD_SCHEMA_V1}, v2 or v3`,
    );
  }

  const hashed = schema === RECORD_SCHEMA;
  const mismatches: string[] = [];
  const outputs: OutputFile[] = [];
  const content: Partial<Record<OutputName, Buffer>> = {};
  for (const name of Object.keys(OUTPUT_FILES) as OutputName[]) {
    const file = OUTPUT_FILES[name];
    const recorded = record.outputs?.[name];
    const recordedFile = hashed ? recorded?.file : recorded;
    if (recordedFile !== file) {
      mismatches.push(`record.json names ${JSON.stringify(recordedFile)} as outputs.${name}, not "${file}"`);
    }
    let bytes: Buffer;
    try {
      bytes = readFileSync(join(dir, file));
    } catch (err) {
      mismatches.push(`${file} cannot be read: ${(err as Error).message}`);
      continue;
    }
    content[name] = bytes;
    if (!hashed) continue;
    const now = describeOutput(file, bytes);
    outputs.push(now);
    for (const key of ['sha256', 'lines'] as const) {
      if (now[key] !== recorded?.[key]) {
        mismatches.push(`${file} has ${key} ${now[key]}, record.json says ${recorded?.[key] ?? 'nothing'}`);
      }
    }
  }

  let digest: VerdictDigest | null = null;
  if (content.corpusPredictions && content.dvaaPredictions) {
    try {
      digest = verdictDigest(content.corpusPredictions.toString('utf-8'), content.dvaaPredictions.toString('utf-8'));
    } catch (err) {
      mismatches.push(`the verdict digests cannot be computed: ${(err as Error).message}`);
    }
  }
  if (hashed && digest) {
    for (const key of ['corpus', 'dvaa'] as const) {
      const recorded = record.verdictDigest?.[key];
      if (digest[key] !== recorded) {
        mismatches.push(`the ${key} verdict digest is ${digest[key]}, record.json says ${recorded ?? 'nothing'}`);
      }
    }
  }
  // A v3 record relabelled as v1 or v2 would otherwise go unchecked.
  if (!hashed && record.verdictDigest !== undefined) {
    mismatches.push(`record.json has a verdictDigest, which a ${schema} record does not hold`);
  }
  return { schema, runId: String(record.runId), outputs, digest, mismatches };
}
