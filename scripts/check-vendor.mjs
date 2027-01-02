#!/usr/bin/env node
// Vendored id check.
//
// src/benchmark/hma-ids.json holds the ids that one release of hackmyagent
// gives its checks, families and attack payloads: the release VENDOR.json
// pins by exact version and tarball integrity. The typed references of
// src/benchmark/controls.ts are held to that file
// (scripts/benchmark-references.test.mjs). This check:
//   1. packs that release from the npm registry with
//      `npm pack hackmyagent@<version>` (or reads the tarball --tarball
//      names, or the copy scripts/fetch-vendor.mjs left in
//      node_modules/.cache/oasb-vendor/ when that copy has the pinned
//      integrity), and refuses a tarball whose sha512 is not the integrity
//      VENDOR.json pins, or whose package.json names another package or
//      version;
//   2. reads, as data and without running any of it, the ids the release
//      gives its checks, families and attack payloads, with the parser of
//      the typescript package (a devDependency). The checks are the keys of
//      TAXONOMY_MAP in dist/hardening/taxonomy.js and the families its
//      values, the attack classes. The payloads are the `id` of each entry
//      of the list a module of dist/attack/payloads/ exports, written with
//      the prefix ATK-, as payloadRef() describes;
//   3. compares them byte for byte with src/benchmark/hma-ids.json, and
//      names the line and column of the first difference.
//
// --write writes the ids to src/benchmark/hma-ids.json in place of step 3.
//
// The check does not read or write the list of OASB-1 controls,
// bin/oasb-1-checklist.json. That list is the benchmark's own, and no
// release of a scanner is written to it. scripts/control-drift.mjs
// (`npm run check:drift`) reports where the catalogue of the pinned release
// differs from it, with the functions of this file that read the release and
// its catalogue module: openRelease(), member(), loadCatalogue() and
// stepsOf().
//
// Usage: node scripts/check-vendor.mjs [--write] [--tarball <file>] [path/to/repo]
// Exit code 0 when src/benchmark/hma-ids.json is what the release gives, or
// with --write has been written with it (and for --help); 1 otherwise.
// scripts/check-vendor.test.mjs runs it in npm run test:scripts, which npm
// test runs first.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { errorLine } from './check-documented-commands.mjs';
import { isMain } from './is-main.mjs';

export const VENDOR = 'VENDOR.json';
/** The catalogue module and the manifest, as paths in the npm tarball. */
export const CATALOGUE = 'package/dist/benchmarks/oasb-1.js';
export const MANIFEST = 'package/package.json';
/** The file that holds the ids of the release's checks, families and payloads. */
export const IDS = 'src/benchmark/hma-ids.json';
/** The module that maps each check id to its family, as a path in the npm tarball. */
export const TAXONOMY = 'package/dist/hardening/taxonomy.js';
/** The folder of the attack payload modules, as a path in the npm tarball. */
export const PAYLOADS = 'package/dist/attack/payloads/';
/** The prefix of a payload id; payloadRef() says why the id file adds it. */
export const PAYLOAD_PREFIX = 'ATK-';

export const USAGE = 'usage: node scripts/check-vendor.mjs [--write] [--tarball <file>] [path/to/repo]';
/**
 * The folder, relative to the repository root, that holds a copy of the
 * pinned tarball, which scripts/fetch-vendor.mjs writes. It is under
 * node_modules/, which git ignores and a setup step may fill before a run
 * that has no network.
 */
export const CACHE = 'node_modules/.cache/oasb-vendor';

// An exact npm version, such as 0.33.2 or 1.0.0-rc.1: no range, tag, URL or
// git reference. A version that holds a 40-character hex run, a commit ID,
// is refused too.
const EXACT = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const COMMIT = /[0-9a-f]{40}/i;
const SHA512 = /^sha512-[A-Za-z0-9+/]{86}==$/;

/**
 * The release of hackmyagent that `text`, the content of VENDOR.json, pins:
 * its exact version and the sha512 integrity of its tarball. Throws when
 * either is missing or has another form.
 */
export function readVendor(text) {
  let vendor;
  try {
    vendor = JSON.parse(text);
  } catch (err) {
    throw new Error(`${VENDOR} is not JSON: ${err.message}`);
  }
  const { version, integrity } = vendor?.hackmyagent ?? {};
  if (typeof version !== 'string' || !EXACT.test(version) || COMMIT.test(version)) {
    throw new Error(`${VENDOR}: hackmyagent.version is ${JSON.stringify(version)}, not an exact version such as "0.33.2"`);
  }
  if (typeof integrity !== 'string' || !SHA512.test(integrity)) {
    throw new Error(`${VENDOR}: hackmyagent.integrity is ${JSON.stringify(integrity)}, not the sha512 integrity of a tarball`);
  }
  return { version, integrity };
}

/** Packs hackmyagent@`version` from the npm registry into the directory `dir`, and returns the tarball's path. */
export function pack(version, dir) {
  const r = spawnSync('npm', ['pack', `hackmyagent@${version}`, '--pack-destination', dir], {
    cwd: dir,
    encoding: 'utf8',
    timeout: 180_000,
  });
  if (r.status !== 0) {
    throw new Error(`npm pack hackmyagent@${version} failed: ${r.error ? r.error.message : errorLine(r.stderr)}`);
  }
  const tarballs = readdirSync(dir).filter((name) => name.endsWith('.tgz'));
  if (tarballs.length !== 1) throw new Error(`npm pack hackmyagent@${version} wrote ${tarballs.length} tarballs`);
  return join(dir, tarballs[0]);
}

/** Throws unless the sha512 integrity of `bytes`, a tarball, is `integrity`. */
export function verifyIntegrity(bytes, integrity) {
  const actual = `sha512-${createHash('sha512').update(bytes).digest('base64')}`;
  if (actual !== integrity) {
    throw new Error(`the tarball's integrity is ${actual}, not ${integrity}, the integrity ${VENDOR} pins`);
  }
}

/**
 * The tarball of the release VENDOR.json of the repository at `root` pins.
 * When the cached copy, hackmyagent-<version>.tgz in the folder CACHE of
 * that repository, can be read and its sha512 is the pinned integrity, that
 * file, and no npm is started. In every other case (no copy, one that cannot
 * be read, one of another integrity) the release is packed from the npm
 * registry into the directory `dir`, as pack() does: a copy of another
 * integrity is not used, and is left where it is.
 */
export function pinnedTarball(root, dir) {
  const pin = readVendor(readFileSync(join(root, VENDOR), 'utf8'));
  const cached = join(root, CACHE, `hackmyagent-${pin.version}.tgz`);
  try {
    verifyIntegrity(readFileSync(cached), pin.integrity);
  } catch {
    return pack(pin.version, dir);
  }
  return cached;
}

/** The file `name` of the gzipped tarball at `path`, as text. */
export function member(path, name) {
  const r = spawnSync('tar', ['-xzOf', path, name], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`${name} could not be read from the tarball: ${r.error ? r.error.message : errorLine(r.stderr)}`);
  return r.stdout;
}

/** The typescript package, whose parser reads the modules of the release. */
function parser() {
  try {
    return createRequire(import.meta.url)('typescript');
  } catch (err) {
    throw new Error(`the check reads the modules of the release with the parser of the typescript package, which npm ci installs: ${err.message}`);
  }
}

/** The exports of the catalogue module the check reads. */
const EXPORTS = ['OASB_1_NAME', 'OASB_1_VERSION', 'OASB_1_CATEGORIES'];

/**
 * The value of the expression `node` of the parsed module `file`, which
 * must be a literal: a string, a number, true, false, null, or an array or
 * object of literals whose keys are names or strings. Throws on any other
 * expression, naming its line and `what`, the module.
 */
function literal(ts, file, node, what = 'the catalogue module') {
  const refuse = (at) => {
    const { line } = file.getLineAndCharacterOfPosition(at.getStart(file));
    return new Error(`${what}: line ${line + 1} holds ${ts.SyntaxKind[at.kind]}, not a literal`);
  };
  switch (node.kind) {
    case ts.SyntaxKind.StringLiteral:
    case ts.SyntaxKind.NoSubstitutionTemplateLiteral:
      return node.text;
    case ts.SyntaxKind.NumericLiteral:
      return Number(node.text);
    case ts.SyntaxKind.TrueKeyword:
      return true;
    case ts.SyntaxKind.FalseKeyword:
      return false;
    case ts.SyntaxKind.NullKeyword:
      return null;
    case ts.SyntaxKind.ArrayLiteralExpression:
      return node.elements.map((element) => literal(ts, file, element, what));
    case ts.SyntaxKind.ObjectLiteralExpression: {
      const value = {};
      for (const property of node.properties) {
        if (!ts.isPropertyAssignment(property) || !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))) {
          throw refuse(property);
        }
        // defineProperty, so that a key named __proto__ is a key like another.
        const entry = { value: literal(ts, file, property.initializer, what), enumerable: true, writable: true, configurable: true };
        Object.defineProperty(value, property.name.text, entry);
      }
      return value;
    }
    default:
      throw refuse(node);
  }
}

/**
 * The catalogue that `source`, the text of the catalogue module, exports:
 * the standard's name (OASB_1_NAME) and version (OASB_1_VERSION), and its
 * categories with their controls (OASB_1_CATEGORIES). None of the module
 * runs: it is parsed with the parser of the typescript package, and each
 * value is read from the statement `exports.<name> = <literal>;` at its top
 * level. A statement that only declares exports, `exports.<name> = void 0`
 * or `exports.<a> = exports.<b> = void 0`, and the other statements are
 * passed over. Throws when one of the three is not assigned once, is not a
 * literal or has another shape.
 */
export function loadCatalogue(source) {
  const ts = parser();
  const file = ts.createSourceFile(CATALOGUE, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const values = new Map();
  for (const statement of file.statements) {
    const assignment = ts.isExpressionStatement(statement) ? statement.expression : null;
    if (!assignment || !ts.isBinaryExpression(assignment) || assignment.operatorToken.kind !== ts.SyntaxKind.EqualsToken) continue;
    const { left, right } = assignment;
    if (!ts.isPropertyAccessExpression(left) || !ts.isIdentifier(left.expression) || left.expression.text !== 'exports') continue;
    const declares = ts.isVoidExpression(right) || (ts.isBinaryExpression(right) && right.operatorToken.kind === ts.SyntaxKind.EqualsToken);
    if (!EXPORTS.includes(left.name.text) || declares) continue;
    if (values.has(left.name.text)) throw new Error(`the catalogue module assigns exports.${left.name.text} more than once`);
    values.set(left.name.text, literal(ts, file, right));
  }
  for (const name of EXPORTS) {
    if (!values.has(name)) throw new Error(`the catalogue module assigns no value to exports.${name}`);
  }
  const catalogue = { name: values.get('OASB_1_NAME'), version: values.get('OASB_1_VERSION'), categories: values.get('OASB_1_CATEGORIES') };
  const shape = (ok, what) => {
    if (!ok) throw new Error(`the catalogue module: ${what}`);
  };
  shape(typeof catalogue.name === 'string' && /^\S+: \S/.test(catalogue.name), `OASB_1_NAME is ${JSON.stringify(catalogue.name)}, not "<standard>: <title>"`);
  shape(typeof catalogue.version === 'string' && catalogue.version !== '', `OASB_1_VERSION is ${JSON.stringify(catalogue.version)}`);
  shape(Array.isArray(catalogue.categories), 'OASB_1_CATEGORIES is not a list');
  for (const category of catalogue.categories) {
    shape(Array.isArray(category?.controls), `category ${JSON.stringify(category?.name)} has no list of controls`);
    for (const c of category.controls) {
      for (const key of ['id', 'name', 'category', 'level', 'description', 'audit', 'verification']) {
        shape(typeof c?.[key] === 'string', `control ${JSON.stringify(c?.id)} of category ${JSON.stringify(category.name)} has no ${key} text`);
      }
      shape(Array.isArray(c.checkIds) && c.checkIds.every((id) => typeof id === 'string'), `control ${c.id} has no list of checkIds`);
    }
  }
  return catalogue;
}

/** The paths of the files in the gzipped tarball at `path`. */
export function members(path) {
  const r = spawnSync('tar', ['-tzf', path], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`the files of the tarball could not be listed: ${r.error ? r.error.message : errorLine(r.stderr)}`);
  return r.stdout.split('\n').filter((name) => name !== '');
}

/**
 * The map from check id to family that `source`, the text of the taxonomy
 * module, declares as `const TAXONOMY_MAP = <literal>;` at its top level.
 * None of the module runs. Throws when the map is not declared once, is not
 * a literal, is empty, or holds a value that is not a family name.
 */
export function loadTaxonomy(source) {
  const ts = parser();
  const file = ts.createSourceFile(TAXONOMY, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const found = [];
  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.name.text === 'TAXONOMY_MAP') found.push(declaration);
    }
  }
  if (found.length !== 1) throw new Error(`the taxonomy module declares TAXONOMY_MAP ${found.length} times, not once`);
  if (!found[0].initializer || !ts.isObjectLiteralExpression(found[0].initializer)) throw new Error('the taxonomy module: TAXONOMY_MAP is not an object literal');
  const map = literal(ts, file, found[0].initializer, 'the taxonomy module');
  const entries = Object.entries(map);
  if (entries.length === 0) throw new Error('the taxonomy module: TAXONOMY_MAP is empty');
  for (const [check, family] of entries) {
    if (check === '' || typeof family !== 'string' || family === '') {
      throw new Error(`the taxonomy module: TAXONOMY_MAP gives check ${JSON.stringify(check)} the family ${JSON.stringify(family)}`);
    }
  }
  return map;
}

/**
 * The ids of the payloads that `source`, the text of the payload module
 * `name`, exports: the `id` of each entry of the list it assigns as
 * `exports.<NAME>_PAYLOADS = [...]` at its top level. None of the module
 * runs, and only the ids are read; the other members of an entry, which
 * hold regular expressions, are passed over. Throws when the module assigns
 * no such list, or an entry is not an object with an `id` that is a string
 * literal.
 */
export function loadPayloadIds(source, name) {
  const ts = parser();
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const lineOf = (node) => file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
  const ids = [];
  let lists = 0;
  for (const statement of file.statements) {
    const assignment = ts.isExpressionStatement(statement) ? statement.expression : null;
    if (!assignment || !ts.isBinaryExpression(assignment) || assignment.operatorToken.kind !== ts.SyntaxKind.EqualsToken) continue;
    const { left, right } = assignment;
    if (!ts.isPropertyAccessExpression(left) || !ts.isIdentifier(left.expression) || left.expression.text !== 'exports') continue;
    if (!left.name.text.endsWith('_PAYLOADS') || !ts.isArrayLiteralExpression(right)) continue;
    lists++;
    for (const element of right.elements) {
      const id = ts.isObjectLiteralExpression(element)
        ? element.properties.find((p) => ts.isPropertyAssignment(p) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) && p.name.text === 'id')
        : undefined;
      if (!id || !(ts.isStringLiteral(id.initializer) || ts.isNoSubstitutionTemplateLiteral(id.initializer)) || id.initializer.text === '') {
        throw new Error(`the payload module ${name}: line ${lineOf(element)} is not a payload with an id that is a string literal`);
      }
      ids.push(id.initializer.text);
    }
  }
  if (lists === 0) throw new Error(`the payload module ${name} assigns no list to an export named <NAME>_PAYLOADS`);
  return ids;
}

/**
 * The id of the payload `id` as the id file and a reference of kind
 * `hma-payload` write it: with the prefix ATK-. The scanner's source gives
 * each payload its id in that form, ATK-PEI-001, and resolves the id without
 * the prefix, PEI-001, to the same payload. The modules of the 0.33.2 release
 * still hold the ids without the prefix, where a payload id such as MCP-001
 * is also the id of a check. So an id the release writes without the prefix
 * is written here with it, and an id that has it is left as it is.
 */
export function payloadRef(id) {
  return id.startsWith(PAYLOAD_PREFIX) ? id : `${PAYLOAD_PREFIX}${id}`;
}

/**
 * The ids `IDS` holds for the release `release` of hackmyagent: its checks
 * (the keys of `taxonomy`), its families (the values of `taxonomy`) and its
 * payloads (`payloadIds`, each as payloadRef() writes it), each list sorted
 * by code unit and without repeats. Throws when two payloads have one id.
 */
export function projectIds(taxonomy, payloadIds, release) {
  const sorted = (values) => [...new Set(values)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const payloads = payloadIds.map(payloadRef);
  const twice = payloads.find((id, i) => payloads.indexOf(id) !== i);
  if (twice !== undefined) throw new Error(`two payloads of hackmyagent ${release} have the id ${twice}`);
  return {
    source: `hackmyagent ${release}`,
    checks: sorted(Object.keys(taxonomy)),
    families: sorted(Object.values(taxonomy)),
    payloads: sorted(payloads),
  };
}

/** The ids `ids` as `IDS` holds them: JSON indented by two spaces, one id on a line, with a line feed at the end. */
export function formatIds(ids) {
  return `${JSON.stringify(ids, null, 2)}\n`;
}

// A step that runs HackMyAgent: the command of the control takes its place.
const RUNS_HACKMYAGENT = /^Run: hackmyagent /;

/**
 * The step of each of these controls whose examples the checklist leaves out,
 * by its text before the colon: the injection payloads of 3.1 and the search
 * patterns of 5.1 and 5.5.
 */
export const WITHOUT_EXAMPLES = new Map([
  ['3.1', 'Test with common injection payloads'],
  ['5.1', 'Search codebase for common secret patterns'],
  ['5.5', 'Search logs for credential patterns'],
]);

/** The first words of a command: text after a step's first colon, or a sub-step, that starts with one is set as code. */
export const COMMANDS = ['git', 'npm', 'pip-audit', 'ps', 'snyk'];

const isCommand = (text) => COMMANDS.includes(text.split(' ')[0]);
const asCode = (text) => `\`${text}\``;
// A sub-step joined into its step starts in lower case, unless its first word
// starts with two capitals, as an acronym does.
const lowerFirst = (text) => (/^[A-Z][a-z]/.test(text) ? `${text[0].toLowerCase()}${text.slice(1)}` : text);

/**
 * The steps of the catalogue control `control` as the checklist gives them:
 * its audit steps, the `<n>. <step>` lines of its audit, with the
 * `- <sub-step>` lines under a step joined into it after a space and
 * separated by semicolons, and commands set as code; less a step that runs
 * HackMyAgent, and with the examples of its WITHOUT_EXAMPLES step and their
 * sub-steps left out. Throws on an audit line that is neither a step nor a
 * sub-step, and when the control does not have exactly one WITHOUT_EXAMPLES
 * step that the map names for it.
 */
export function stepsOf(control) {
  const steps = [];
  control.audit.split('\n').forEach((line, i) => {
    let m;
    if ((m = /^\d+\. (.+)$/.exec(line))) steps.push({ text: m[1], subs: [] });
    else if (steps.length > 0 && (m = /^\s+- (.+)$/.exec(line))) steps.at(-1).subs.push(m[1]);
    else throw new Error(`control ${control.id}: line ${i + 1} of its audit is neither a step nor a sub-step: ${JSON.stringify(line)}`);
  });
  const trimmed = WITHOUT_EXAMPLES.get(control.id);
  let found = 0;
  const out = [];
  for (const { text, subs } of steps) {
    if (RUNS_HACKMYAGENT.test(text)) continue;
    if (trimmed !== undefined && text.startsWith(`${trimmed}:`)) {
      out.push(trimmed);
      found++;
      continue;
    }
    const colon = text.indexOf(': ');
    let step = colon >= 0 && isCommand(text.slice(colon + 2)) ? `${text.slice(0, colon + 2)}${asCode(text.slice(colon + 2))}` : text;
    if (subs.length > 0) step += ` ${subs.map((s) => (isCommand(s) ? asCode(s) : lowerFirst(s))).join('; ')}`;
    out.push(step);
  }
  if (trimmed !== undefined && found !== 1) {
    throw new Error(`control ${control.id} has ${found} steps that start "${trimmed}:", not 1: update WITHOUT_EXAMPLES in scripts/check-vendor.mjs`);
  }
  return out;
}

/**
 * The line and column of the first character where `copy` and `projected`
 * differ, with that line of each (undefined for a text that has ended), or
 * null when they are the same text.
 */
export function firstDifference(copy, projected) {
  if (copy === projected) return null;
  const a = copy.split('\n');
  const b = projected.split('\n');
  let i = 0;
  while (a[i] === b[i]) i++;
  const [x, y] = [a[i] ?? '', b[i] ?? ''];
  let column = 0;
  while (column < x.length && x[column] === y[column]) column++;
  return { line: i + 1, column: column + 1, copy: a[i], projected: b[i] };
}

const shown = (line) => (line === undefined ? '(the file has ended)' : JSON.stringify(line));

/**
 * The release VENDOR.json of the repository at `root` pins, with its tarball,
 * the file `tarballFor(version)` returns. Throws when the tarball's sha512 is
 * not the pinned integrity, or its package.json names another package or
 * version.
 */
export function openRelease(root, tarballFor) {
  const pin = readVendor(readFileSync(join(root, VENDOR), 'utf8'));
  const release = `hackmyagent ${pin.version}`;
  const tarball = tarballFor(pin.version);
  verifyIntegrity(readFileSync(tarball), pin.integrity);
  const manifest = JSON.parse(member(tarball, MANIFEST));
  if (manifest.name !== 'hackmyagent' || manifest.version !== pin.version) {
    throw new Error(`the tarball holds ${manifest.name} ${manifest.version}, not ${release}`);
  }
  return { pin, release, tarball };
}

/**
 * Checks src/benchmark/hma-ids.json of the repository at `root` against the
 * release VENDOR.json pins, read from the tarball `tarballFor(version)`
 * returns. With `write`, writes the ids to the file in place of comparing
 * them. Returns the problems found, the release and the ids. Throws when the
 * release cannot be read.
 */
export function checkVendor(root, tarballFor, { write = false } = {}) {
  const { pin, release, tarball } = openRelease(root, tarballFor);
  const modules = members(tarball)
    .filter((name) => name.startsWith(PAYLOADS) && /^[^/]+\.js$/.test(name.slice(PAYLOADS.length)) && name !== `${PAYLOADS}index.js`)
    .sort();
  if (modules.length === 0) throw new Error(`the tarball holds no payload module under ${PAYLOADS}`);
  const payloadIds = modules.flatMap((name) => loadPayloadIds(member(tarball, name), name.slice('package/'.length)));
  const ids = projectIds(loadTaxonomy(member(tarball, TAXONOMY)), payloadIds, pin.version);
  const idText = formatIds(ids);
  const problems = [];
  if (write) {
    writeFileSync(join(root, IDS), idText);
  } else {
    const idDiff = firstDifference(readFileSync(join(root, IDS), 'utf8'), idText);
    if (idDiff) {
      problems.push(
        [
          `${IDS} does not hold the check ids, families and payload ids of ${release}, the release ${VENDOR} pins. The first difference is at line ${idDiff.line}, column ${idDiff.column}:`,
          `  ${IDS}: ${shown(idDiff.copy)}`,
          `  the release: ${shown(idDiff.projected)}`,
          `  node scripts/check-vendor.mjs --write writes the ids of the release to ${IDS}.`,
        ].join('\n'),
      );
    }
  }
  return { problems, release, ids };
}

/** Runs the check with the command-line arguments `args`, and returns its exit code. */
export function main(args) {
  let write = false;
  let tarball = null;
  const paths = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      console.log(USAGE);
      return 0;
    }
    if (arg === '--write') {
      write = true;
    } else if (arg === '--tarball' && i + 1 < args.length) {
      tarball = resolve(args[++i]);
    } else if (arg.startsWith('-') || paths.length > 0) {
      console.error(USAGE);
      return 1;
    } else {
      paths.push(arg);
    }
  }
  const root = resolve(paths[0] ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
  const dir = mkdtempSync(join(tmpdir(), 'oasb-vendor-'));
  try {
    const { problems, release, ids } = checkVendor(root, () => tarball ?? pinnedTarball(root, dir), { write });
    const counted = `${ids.checks.length} checks, ${ids.families.length} families, ${ids.payloads.length} payloads`;
    if (write) console.log(`Wrote ${IDS}: the check ids, families and payload ids of ${release}, ${counted}`);
    if (problems.length > 0) {
      for (const p of problems) console.error(`FAIL ${p}`);
      console.error(`${problems.length} vendored id problem${problems.length === 1 ? '' : 's'}`);
      return 1;
    }
    if (!write) console.log(`${IDS} holds the check ids, families and payload ids of ${release}, the release ${VENDOR} pins, byte for byte: ${counted}`);
    return 0;
  } catch (err) {
    console.error(`FAIL ${err.message}`);
    return 1;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (isMain(import.meta.url)) process.exitCode = main(process.argv.slice(2));
