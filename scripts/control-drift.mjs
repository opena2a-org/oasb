#!/usr/bin/env node
// Control drift report.
//
// bin/oasb-1-checklist.json is the benchmark's own list of the OASB-1
// controls: their ids, names, levels, categories, requirements, questions,
// steps, verification and mapped checks. No scanner's release is its source,
// and nothing writes a scanner's list to it.
//
// A scanner the benchmark grades may carry a copy of the list. This report
// says where such a copy differs from the benchmark's file. A difference is
// drift of the scanner: it is printed with the scanner's name and release,
// it changes no file, and it does not fail the report. The report is not
// part of grading: no score and no tier reads it.
//
// The one copy it reads today is the OASB-1 catalogue of hackmyagent, the
// module dist/benchmarks/oasb-1.js of the release VENDOR.json pins by exact
// version and tarball integrity. The report:
//   1. packs that release from the npm registry with
//      `npm pack hackmyagent@<version>` (or reads the tarball --tarball
//      names, or the verified copy in node_modules/.cache/oasb-vendor/,
//      as pinnedTarball() of scripts/check-vendor.mjs does), and refuses a
//      tarball that is not the pinned release;
//   2. reads the catalogue module as data, without running any of it
//      (loadCatalogue() of scripts/check-vendor.mjs);
//   3. compares the catalogue with the benchmark's file: the standard, its
//      title and its version; the controls each has and their order; and of
//      each control the name, level, category, requirement (the catalogue's
//      description), verification, mapped checks (its checkIds) and steps
//      (its audit steps, as stepsOf() of scripts/check-vendor.mjs makes
//      them). The questions, the level names and the specification URL are
//      in the benchmark's file only, and are not compared.
//
// Usage: node scripts/control-drift.mjs [--tarball <file>] [path/to/repo]
// Exit code 0 when the comparison was made, with or without drift (and for
// --help); 1 when it could not be made: the release or the benchmark's file
// could not be read. `npm run check:drift` runs it.
// scripts/control-list.test.mjs tests it in npm run test:scripts.

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import { CATALOGUE, loadCatalogue, member, openRelease, pinnedTarball, stepsOf } from './check-vendor.mjs';
import { isMain } from './is-main.mjs';

/** The benchmark's list of the OASB-1 controls. */
export const CONTROLS = 'bin/oasb-1-checklist.json';

export const USAGE = 'usage: node scripts/control-drift.mjs [--tarball <file>] [path/to/repo]';

/** What the report compares of a control, beside its id. */
export const COMPARED = ['name', 'level', 'category', 'requirement', 'steps', 'verification', 'checks'];

/**
 * The controls of `catalogue`, a scanner's OASB-1 catalogue as
 * loadCatalogue() returns it, in the shape of the benchmark's file, with the
 * standard, its title and its version. A control has no question: the
 * catalogue holds none.
 */
export function catalogueControls(catalogue) {
  const [, standard, title] = /^(\S+): (.+)$/.exec(catalogue.name);
  const controls = catalogue.categories
    .flatMap((category) => category.controls)
    .map((c) => ({
      id: c.id,
      name: c.name,
      level: c.level,
      category: c.category,
      requirement: c.description,
      steps: stepsOf(c),
      verification: c.verification,
      checks: [...c.checkIds],
    }));
  return { standard, title, version: catalogue.version, controls };
}

/**
 * Where `theirs`, a scanner's copy of the list (from catalogueControls()),
 * differs from `own`, the benchmark's list: one line for each difference of
 * the standard, its title or its version, each control only one of them
 * has, each compared field of a control that differs, and the order of the
 * controls both have. `tool` names the scanner and its release.
 */
export function controlDrift(own, theirs, tool) {
  const drift = [];
  const q = (value) => JSON.stringify(value);
  for (const key of ['standard', 'title', 'version']) {
    if (own[key] !== theirs[key]) drift.push(`${key}: ${tool} has ${q(theirs[key])}, ${CONTROLS} has ${q(own[key])}`);
  }
  const ownById = new Map(own.controls.map((c) => [c.id, c]));
  const theirIds = new Set(theirs.controls.map((c) => c.id));
  for (const c of theirs.controls) if (!ownById.has(c.id)) drift.push(`control ${c.id} ${c.name}: ${tool} has it, ${CONTROLS} does not`);
  for (const c of own.controls) if (!theirIds.has(c.id)) drift.push(`control ${c.id} ${c.name}: ${CONTROLS} has it, ${tool} does not`);
  for (const t of theirs.controls) {
    const o = ownById.get(t.id);
    if (!o) continue;
    for (const key of COMPARED) {
      if (!isDeepStrictEqual(o[key], t[key])) drift.push(`control ${t.id} ${key}: ${tool} has ${q(t[key])}, ${CONTROLS} has ${q(o[key])}`);
    }
  }
  const order = (list, other) => list.map((c) => c.id).filter((id) => other.has(id)).join(' ');
  if (order(own.controls, theirIds) !== order(theirs.controls, ownById)) drift.push(`order: ${tool} lists the controls in another order than ${CONTROLS}`);
  return drift;
}

/**
 * Compares the OASB-1 catalogue of the release VENDOR.json of the repository
 * at `root` pins, read from the tarball `tarballFor(version)` returns, with
 * the benchmark's list. Returns the scanner and its release, the number of
 * controls of the benchmark's list and the drift. Reads only. Throws when
 * the release or the benchmark's file cannot be read.
 */
export function checkDrift(root, tarballFor) {
  const { release, tarball } = openRelease(root, tarballFor);
  const own = JSON.parse(readFileSync(join(root, CONTROLS), 'utf8'));
  if (!Array.isArray(own?.controls)) throw new Error(`${CONTROLS} has no list of controls`);
  const theirs = catalogueControls(loadCatalogue(member(tarball, CATALOGUE)));
  return { tool: release, controls: own.controls.length, drift: controlDrift(own, theirs, release) };
}

/** Runs the report with the command-line arguments `args`, and returns its exit code. */
export function main(args) {
  let tarball = null;
  const paths = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      console.log(USAGE);
      return 0;
    }
    if (arg === '--tarball' && i + 1 < args.length) {
      tarball = resolve(args[++i]);
    } else if (arg.startsWith('-') || paths.length > 0) {
      console.error(USAGE);
      return 1;
    } else {
      paths.push(arg);
    }
  }
  const root = resolve(paths[0] ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
  const dir = mkdtempSync(join(tmpdir(), 'oasb-drift-'));
  try {
    const { tool, controls, drift } = checkDrift(root, () => tarball ?? pinnedTarball(root, dir));
    if (drift.length === 0) {
      console.log(`No drift: the OASB-1 controls of ${tool} are the ${controls} controls of ${CONTROLS}`);
      return 0;
    }
    for (const line of drift) console.log(`DRIFT ${line}`);
    console.log(
      `${drift.length} difference${drift.length === 1 ? '' : 's'}, reported as drift of ${tool}. ` +
        `${CONTROLS} is the benchmark's list: it is not changed, and no score reads this report.`,
    );
    return 0;
  } catch (err) {
    console.error(`FAIL ${err.message}`);
    return 1;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (isMain(import.meta.url)) process.exitCode = main(process.argv.slice(2));
