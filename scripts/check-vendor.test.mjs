// Tests for scripts/check-vendor.mjs, the check that holds
// src/benchmark/hma-ids.json to the ids that the hackmyagent release
// VENDOR.json pins gives its checks, families and attack payloads. The check
// leaves bin/oasb-1-checklist.json, the benchmark's own list of the OASB-1
// controls, alone; scripts/control-list.test.mjs tests that list and the
// report of where a scanner's copy differs from it.
// Run with: npm run test:scripts (node --test). Kept outside src/ so the
// vitest totals the README claims stay a count of benchmark tests.
//
// Two of the tests reach the npm registry: one runs the check as npm test
// runs it, and the first of the tests that run the check with --tarball
// packs the pinned release for them. Those run the check on copies of
// VENDOR.json, bin/oasb-1-checklist.json and src/benchmark/hma-ids.json in a
// temporary directory, with a change planted in one of them. Both take the
// tarball from pinnedTarball(): with the copy scripts/fetch-vendor.mjs
// leaves in node_modules/.cache/oasb-vendor/, and only when that copy has
// the pinned integrity, neither reaches the registry. The tests of
// how a step is made and how VENDOR.json, the catalogue module, the taxonomy
// module and a payload module are read use no network, and neither do the
// tests of the cached copy: they run on tarballs they build, with a
// VENDOR.json of their own and a stand-in for npm.

import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { IDS, USAGE, VENDOR, checkVendor, formatIds, loadCatalogue, loadPayloadIds, loadTaxonomy, pack, payloadRef, pinnedTarball, projectIds, readVendor, stepsOf, verifyIntegrity } from './check-vendor.mjs';

/** The benchmark's own list of the OASB-1 controls, which the check must leave alone. */
const COPY = 'bin/oasb-1-checklist.json';

const script = join(dirname(fileURLToPath(import.meta.url)), 'check-vendor.mjs');
const repo = join(dirname(script), '..');
const read = (path) => readFileSync(join(repo, path), 'utf8');
const pin = readVendor(read(VENDOR));
const release = `hackmyagent ${pin.version}`;
const ids = JSON.parse(read(IDS));
const counted = `${ids.checks.length} checks, ${ids.families.length} families, ${ids.payloads.length} payloads`;

const dirs = [];
after(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});
function tempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

let packed = null;
/**
 * The tarball of the pinned release, found on the first call: the copy in
 * the repository's cache folder when it has the pinned integrity, and
 * otherwise packed from the npm registry.
 */
function tarball() {
  packed ??= pinnedTarball(repo, tempDir('oasb-vendor-pack-'));
  return packed;
}

/**
 * A directory that holds VENDOR.json, bin/oasb-1-checklist.json and
 * src/benchmark/hma-ids.json as the repository has them, but with
 * `changes[path](text)` as the text of each file `changes` names.
 */
function scratch(changes = {}) {
  const dir = tempDir('oasb-vendor-repo-');
  for (const path of [VENDOR, COPY, IDS]) {
    mkdirSync(join(dir, dirname(path)), { recursive: true });
    const text = read(path);
    writeFileSync(join(dir, path), changes[path] ? changes[path](text) : text);
  }
  return dir;
}

/** Runs `node scripts/check-vendor.mjs <args>`. */
const check = (args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });

/** Runs the check with --tarball on the pinned release, on the directory `dir`. */
const checkDir = (dir, args = []) => check([...args, '--tarball', tarball(), dir]);

/**
 * `text` with one character changed at `offset` characters into the first
 * `anchor` it holds: `remove` characters (0 or 1) replaced by `insert`. With
 * the line of the change.
 */
function plant(text, anchor, offset, remove, insert) {
  const at = text.indexOf(anchor);
  assert.ok(at >= 0, `the text no longer holds ${JSON.stringify(anchor)}; update this test`);
  assert.ok(remove <= 1 && insert.length <= 1 && remove + insert.length > 0, 'the change is not of one character');
  const i = at + offset;
  const changed = text.slice(0, i) + insert + text.slice(i + remove);
  assert.notEqual(changed, text);
  return { text: changed, line: text.slice(0, i).split('\n').length };
}

test('VENDOR.json pins hackmyagent by an exact version and the sha512 integrity of its tarball', () => {
  assert.match(pin.version, /^\d+\.\d+\.\d+$/);
  assert.match(pin.integrity, /^sha512-/);
  const commit = 'ab'.repeat(20);
  const vendor = (hackmyagent) => JSON.stringify({ hackmyagent });
  for (const version of ['^0.33.2', '~0.33.2', '>=0.33.2', '0.33', '0.33.x', 'latest', 'v0.33.2', ' 0.33.2', '', 33, undefined,
    `github:opena2a-org/hackmyagent#${commit}`, `0.33.2-${commit}`]) {
    assert.throws(() => readVendor(vendor({ version, integrity: pin.integrity })), /^Error: VENDOR\.json: hackmyagent\.version is /, String(version));
  }
  for (const integrity of [undefined, '', 'sha1-AAAA', `sha512-${'A'.repeat(20)}`, pin.integrity.slice(0, -1)]) {
    assert.throws(() => readVendor(vendor({ version: pin.version, integrity })), /^Error: VENDOR\.json: hackmyagent\.integrity is /, String(integrity));
  }
  assert.throws(() => readVendor('{'), /^Error: VENDOR\.json is not JSON: /);
  assert.throws(() => readVendor('{}'), /hackmyagent\.version is undefined/);
});

// Without --tarball the check takes the tarball from pinnedTarball(), as
// tarball() above does.
test('the check packs the pinned release from the npm registry and finds src/benchmark/hma-ids.json to hold its ids, byte for byte', () => {
  const r = check([]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, `${IDS} holds the check ids, families and payload ids of ${release}, the release ${VENDOR} pins, byte for byte: ${counted}\n`);
  assert.equal(r.stderr, '');
});

test('the check does not read the benchmark\'s list of controls: a change to bin/oasb-1-checklist.json, or its absence, is no problem of the check', () => {
  const clean = checkDir(scratch());
  assert.equal(clean.status, 0, clean.stderr);
  const planted = plant(read(COPY), 'cryptographic identity (public', 'cryptographic identit'.length, 1, 'x');
  const dir = scratch({ [COPY]: () => planted.text });
  const r = checkDir(dir);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, clean.stdout);
  assert.equal(readFileSync(join(dir, COPY), 'utf8'), planted.text);
  rmSync(join(dir, COPY));
  assert.deepEqual(checkVendor(dir, tarball).problems, []);
});

test('a tarball that is not the pinned release is refused', () => {
  // The integrity VENDOR.json pins, with one character changed.
  const last = pin.integrity.at(-3);
  const other = `${pin.integrity.slice(0, -3)}${last === 'A' ? 'B' : 'A'}==`;
  let r = checkDir(scratch({ [VENDOR]: (text) => text.replace(pin.integrity, other) }));
  assert.equal(r.status, 1, r.stdout);
  assert.equal(r.stderr, `FAIL the tarball's integrity is ${pin.integrity}, not ${other}, the integrity VENDOR.json pins\n`);
  // The pinned integrity under another version: the tarball's package.json
  // names the release it is.
  r = checkDir(scratch({ [VENDOR]: (text) => text.replace(`"version": "${pin.version}"`, '"version": "0.0.1"') }));
  assert.equal(r.status, 1, r.stdout);
  assert.equal(r.stderr, `FAIL the tarball holds ${release}, not hackmyagent 0.0.1\n`);
});

test('--write writes the ids to src/benchmark/hma-ids.json, and leaves bin/oasb-1-checklist.json as it is', () => {
  // The list of controls is the benchmark's own: --write writes no release
  // of the scanner to it, also when the two differ.
  const planted = plant(read(COPY), 'cryptographic identity (public', 'cryptographic identit'.length, 1, 'x');
  const dir = scratch({ [COPY]: () => planted.text, [IDS]: () => '{}\n' });
  const r = checkDir(dir, ['--write']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, `Wrote ${IDS}: the check ids, families and payload ids of ${release}, ${counted}\n`);
  assert.equal(readFileSync(join(dir, COPY), 'utf8'), planted.text);
  assert.equal(readFileSync(join(dir, IDS), 'utf8'), read(IDS));
});

test('src/benchmark/hma-ids.json holds the ids of the pinned release: an id changed, removed or added fails the check, which names its line', () => {
  assert.equal(ids.source, release, `${IDS} does not name ${release} as its source`);
  for (const list of ['checks', 'families', 'payloads']) {
    assert.ok(ids[list].length > 0, `${IDS} holds no ${list}`);
    assert.deepEqual(ids[list], [...new Set(ids[list])].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)), `the ${list} of ${IDS} are not sorted, each once`);
  }
  // What the references of src/benchmark/controls.ts name: a check, a family
  // and a payload. The payloads have the prefix ATK-.
  assert.ok(ids.checks.includes('SUPPLY-001'));
  assert.ok(ids.families.includes('UNICODE-STEGO'));
  assert.ok(ids.payloads.includes('ATK-PEI-001'));
  assert.deepEqual(ids.payloads.filter((id) => !id.startsWith('ATK-')), []);
  const text = read(IDS);
  const difference = (line) =>
    new RegExp(`^${IDS} does not hold the check ids, families and payload ids of ${release.replace(/\./g, '\\.')}, the release VENDOR\\.json pins\\. The first difference is at line ${line}, column \\d+:\n`);
  const changed = plant(text, '"ATK-PEI-001"', '"ATK-PEI-00'.length, 1, '0');
  const r = checkDir(scratch({ [IDS]: () => changed.text }));
  assert.equal(r.status, 1, r.stdout);
  assert.ok(r.stderr.startsWith('FAIL '), r.stderr);
  assert.match(r.stderr.slice('FAIL '.length), difference(changed.line));
  assert.ok(r.stderr.includes(`\n  ${IDS}: ${JSON.stringify('    "ATK-PEI-000",')}\n  the release: ${JSON.stringify('    "ATK-PEI-001",')}\n`), r.stderr);
  assert.match(r.stderr, /\n1 vendored id problem\n$/);
  const problems = (changedText) => checkVendor(scratch({ [IDS]: () => changedText }), tarball).problems;
  const line = (anchor) => text.slice(0, text.indexOf(anchor)).split('\n').length;
  // A check removed, a family that the release does not have, and a payload
  // written without the prefix.
  for (const [what, from, to] of [
    ['a check removed', '    "SUPPLY-001",\n', ''],
    ['a family added', '    "UNICODE-STEGO",\n', '    "UNICODE-STEGO",\n    "UNICODE-STEGO-X",\n'],
    ['a payload without the prefix', '    "ATK-PEI-001",\n', '    "PEI-001",\n'],
  ]) {
    assert.ok(text.includes(from), `${IDS} no longer holds ${JSON.stringify(from)}; update this test`);
    const found = problems(text.replace(from, to));
    assert.equal(found.length, 1, `${what}: ${JSON.stringify(found)}`);
    assert.match(found[0], difference(line(from) + (what === 'a family added' ? 1 : 0)), what);
  }
});

test('the taxonomy module and a payload module are read as data: none of either runs, and only literals are read', () => {
  const taxonomy = (map) => ['"use strict";', "throw new Error('the module ran');", `const TAXONOMY_MAP = ${map};`, 'exports.getTaxonomyMap = () => TAXONOMY_MAP;'].join('\n');
  assert.deepEqual(loadTaxonomy(taxonomy("{ 'B-002': 'FAMILY-B', 'A-001': 'FAMILY-A', B: 'FAMILY-B' }")), { 'B-002': 'FAMILY-B', 'A-001': 'FAMILY-A', B: 'FAMILY-B' });
  assert.throws(() => loadTaxonomy(taxonomy("{ 'A-001': family() }")), /^Error: the taxonomy module: line 3 holds CallExpression, not a literal$/);
  assert.throws(() => loadTaxonomy(taxonomy('load()')), /^Error: the taxonomy module: TAXONOMY_MAP is not an object literal$/);
  assert.throws(() => loadTaxonomy(taxonomy('{}')), /^Error: the taxonomy module: TAXONOMY_MAP is empty$/);
  assert.throws(() => loadTaxonomy(taxonomy("{ 'A-001': 1 }")), /^Error: the taxonomy module: TAXONOMY_MAP gives check "A-001" the family 1$/);
  assert.throws(() => loadTaxonomy('"use strict";'), /^Error: the taxonomy module declares TAXONOMY_MAP 0 times, not once$/);

  const payloads = (entries) =>
    ['"use strict";', 'exports.ONE_PAYLOADS = void 0;', "throw new Error('the module ran');", `exports.ONE_PAYLOADS = [${entries}];`].join('\n');
  // The other members of a payload, here a regular expression, are not read.
  assert.deepEqual(loadPayloadIds(payloads("{ id: 'ONE-001', successIndicators: [/x/i] }, { 'id': 'ATK-ONE-002' }"), 'one.js'), ['ONE-001', 'ATK-ONE-002']);
  assert.throws(() => loadPayloadIds(payloads("{ id: 'ONE-001' }, { id: 'ONE-' + '002' }"), 'one.js'), /^Error: the payload module one\.js: line 4 is not a payload with an id that is a string literal$/);
  assert.throws(() => loadPayloadIds(payloads("{ name: 'no id' }"), 'one.js'), /line 4 is not a payload with an id/);
  assert.throws(() => loadPayloadIds(payloads('...others'), 'one.js'), /line 4 is not a payload with an id/);
  assert.throws(() => loadPayloadIds('"use strict";\nexports.ONE_PAYLOADS = void 0;', 'one.js'), /^Error: the payload module one\.js assigns no list to an export named <NAME>_PAYLOADS$/);
});

test('a payload id is written with the prefix ATK-, whether or not the release writes it so', () => {
  assert.equal(payloadRef('PEI-001'), 'ATK-PEI-001');
  assert.equal(payloadRef('ATK-PEI-001'), 'ATK-PEI-001');
  const projected = projectIds({ 'B-002': 'FAMILY-B', 'A-001': 'FAMILY-A', 'B-001': 'FAMILY-B' }, ['PEI-002', 'ATK-PEI-001'], '1.2.3');
  assert.deepEqual(projected, { source: 'hackmyagent 1.2.3', checks: ['A-001', 'B-001', 'B-002'], families: ['FAMILY-A', 'FAMILY-B'], payloads: ['ATK-PEI-001', 'ATK-PEI-002'] });
  assert.equal(formatIds(projected), `${JSON.stringify(projected, null, 2)}\n`);
  // One payload under both forms is one id twice.
  assert.throws(() => projectIds({ 'A-001': 'FAMILY-A' }, ['PEI-001', 'ATK-PEI-001'], '1.2.3'), /^Error: two payloads of hackmyagent 1\.2\.3 have the id ATK-PEI-001$/);
});

test('a step is made from its audit step and sub-steps, less a step that runs HackMyAgent', () => {
  const steps = (id, audit) => stepsOf({ id, audit });
  assert.deepEqual(
    steps('1.1', [
      '1. Check the deployment:',
      '   - Look for key files',
      '   - MCP servers in use',
      '2. Check process owner: ps aux | grep agent',
      '3. Run scanners on dependencies:',
      '   - npm audit',
      '   - Read the report',
      '4. Test: Can the agent do this?',
      '5. Run: hackmyagent secure --verbose  (look for X-001)',
    ].join('\n')),
    [
      'Check the deployment: look for key files; MCP servers in use',
      'Check process owner: `ps aux | grep agent`',
      'Run scanners on dependencies: `npm audit`; read the report',
      'Test: Can the agent do this?',
    ],
  );
  // The examples of the steps WITHOUT_EXAMPLES names are left out, with
  // their sub-steps.
  assert.deepEqual(steps('3.1', '1. Review the code\n2. Test with common injection payloads: "one", "two"'), ['Review the code', 'Test with common injection payloads']);
  assert.deepEqual(steps('5.1', '1. Search codebase for common secret patterns:\n   - grep -r "one" .\n2. Check the history'), ['Search codebase for common secret patterns', 'Check the history']);
  assert.throws(() => steps('5.5', '1. Review the logs'), /^Error: control 5\.5 has 0 steps that start "Search logs for credential patterns:", not 1: update WITHOUT_EXAMPLES in scripts\/check-vendor\.mjs$/);
  assert.throws(() => steps('2.1', '1. A step\nnot a step'), /^Error: control 2\.1: line 2 of its audit is neither a step nor a sub-step: "not a step"$/);
  assert.throws(() => steps('2.1', '   - a sub-step first'), /line 1 of its audit is neither a step nor a sub-step/);
});

test('the catalogue module is read as data: none of it runs, and a value that is not a literal is refused', () => {
  const catalogue = (version) =>
    [
      '"use strict";',
      'exports.OASB_1_NAME = exports.OASB_1_VERSION = exports.OASB_1_CATEGORIES = void 0;',
      "throw new Error('the module ran');",
      'exports.OASB_1_CATEGORIES = [{ id: 1, name: \'C\', controls: [',
      "  { id: '1.1', name: 'N', category: 'C', level: 'L1', scored: true, description: 'It\\'s D', audit: '1. S\\n2. T', checkIds: [], verification: 'manual' }] }];",
      `exports.OASB_1_VERSION = ${version};`,
      "exports.OASB_1_NAME = 'STD-1: A Title';",
    ].join('\n');
  // The module throws at its third line when it runs.
  const values = loadCatalogue(catalogue("'1.0.0'"));
  assert.deepEqual(values.categories[0].controls[0], {
    id: '1.1', name: 'N', category: 'C', level: 'L1', scored: true, description: "It's D", audit: '1. S\n2. T', checkIds: [], verification: 'manual',
  });
  assert.equal(values.version, '1.0.0');
  assert.equal(values.name, 'STD-1: A Title');
  assert.throws(() => loadCatalogue(catalogue("(() => { throw new Error('the module ran'); })()")), /^Error: the catalogue module: line 6 holds CallExpression, not a literal$/);
  assert.throws(() => loadCatalogue(catalogue("'1.' + '0.0'")), /^Error: the catalogue module: line 6 holds BinaryExpression, not a literal$/);
  assert.throws(() => loadCatalogue(`${catalogue("'1.0.0'")}\nexports.OASB_1_VERSION = '2.0.0';`), /^Error: the catalogue module assigns exports\.OASB_1_VERSION more than once$/);
  assert.throws(() => loadCatalogue(catalogue("'1.0.0'").replace("exports.OASB_1_NAME = 'STD-1: A Title';", '')), /^Error: the catalogue module assigns no value to exports\.OASB_1_NAME$/);
  assert.throws(() => loadCatalogue(catalogue("'1.0.0'").replace("'STD-1: A Title'", "'no title'")), /^Error: the catalogue module: OASB_1_NAME is "no title", not "<standard>: <title>"$/);
  assert.throws(() => loadCatalogue(catalogue("'1.0.0'").replace('checkIds: []', "checkIds: 'X-001'")), /^Error: the catalogue module: control 1\.1 has no list of checkIds$/);
});

test('an argument the check does not take exits 1 with the usage', () => {
  for (const args of [['--bogus'], ['--tarball'], ['one', 'two']]) {
    const r = check(args);
    assert.equal(r.status, 1, `${args.join(' ')}: ${r.stdout}`);
    assert.equal(r.stderr, `${USAGE}\n`, args.join(' '));
  }
  const r = check(['--help']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, `${USAGE}\n`);
});

// The cached copy of the pinned tarball. These tests use no network and not
// the repository's cache folder: each runs on a temporary directory with a
// VENDOR.json of its own, on small tarballs it builds with tar, and with a
// stand-in for npm first on PATH.
const CACHED = 'node_modules/.cache/oasb-vendor/hackmyagent-0.0.1.tgz';
const fetchScript = join(dirname(script), 'fetch-vendor.mjs');
const integrityOf = (bytes) => `sha512-${createHash('sha512').update(bytes).digest('base64')}`;

/** A tarball of hackmyagent 0.0.1 that holds `text` in one file: its path, bytes and integrity. */
function smallTarball(text) {
  const dir = tempDir('oasb-vendor-small-');
  mkdirSync(join(dir, 'package'));
  writeFileSync(join(dir, 'package', 'package.json'), `${JSON.stringify({ name: 'hackmyagent', version: '0.0.1' })}\n`);
  writeFileSync(join(dir, 'package', 'text.txt'), text);
  const path = join(dir, 'hackmyagent-0.0.1.tgz');
  const r = spawnSync('tar', ['-czf', path, '-C', dir, 'package'], { encoding: 'utf8' });
  assert.equal(r.status, 0, `tar exited ${r.status}: ${r.error ?? r.stderr}`);
  const bytes = readFileSync(path);
  return { path, bytes, integrity: integrityOf(bytes) };
}

/**
 * A directory with a VENDOR.json that pins hackmyagent 0.0.1 by `integrity`
 * and, when `cached` is given, those bytes as the cached copy.
 */
function pinned(integrity, cached) {
  const root = tempDir('oasb-vendor-root-');
  writeFileSync(join(root, VENDOR), `${JSON.stringify({ hackmyagent: { version: '0.0.1', integrity } }, null, 2)}\n`);
  if (cached) {
    mkdirSync(join(root, dirname(CACHED)), { recursive: true });
    writeFileSync(join(root, CACHED), cached);
  }
  return root;
}

/**
 * A stand-in for npm, and the PATH that has it first. Started, it writes its
 * arguments to the file `marker`. With `packs`, a tarball, it then writes
 * that tarball to the directory --pack-destination names, as npm pack does,
 * and exits 0; without, it exits 1.
 */
function standIn(packs) {
  const bin = tempDir('oasb-vendor-npm-');
  const marker = join(bin, 'started');
  const quoted = (path) => `'${path.replaceAll("'", `'\\''`)}'`;
  writeFileSync(
    join(bin, 'npm'),
    [
      '#!/bin/sh',
      `echo "$*" > ${quoted(marker)}`,
      ...(packs ? ['[ "$1" = pack ] && [ "$3" = --pack-destination ] || exit 2', `cp ${quoted(packs.path)} "$4/hackmyagent-0.0.1.tgz"`] : ['echo "npm error stand-in: no registry" >&2', 'exit 1']),
      '',
    ].join('\n'),
  );
  chmodSync(join(bin, 'npm'), 0o755);
  return { marker, path: `${bin}${delimiter}${process.env.PATH}` };
}

/** `run()` with `path` as the PATH of this process, on which pack() finds npm. */
function withPath(path, run) {
  const before = process.env.PATH;
  process.env.PATH = path;
  try {
    return run();
  } finally {
    process.env.PATH = before;
  }
}

test('a cached copy of the pinned integrity is the tarball, and no npm is started', () => {
  const release = smallTarball('the pinned release');
  const root = pinned(release.integrity, release.bytes);
  const npm = standIn(null);
  const found = withPath(npm.path, () => pinnedTarball(root, tempDir('oasb-vendor-pack-')));
  assert.equal(found, join(root, CACHED));
  assert.ok(!existsSync(npm.marker), `npm was started: ${existsSync(npm.marker) && readFileSync(npm.marker, 'utf8')}`);
  verifyIntegrity(readFileSync(found), release.integrity);
  // The stand-in is the npm pack() starts: packing with it fails, and leaves
  // the marker.
  assert.throws(() => withPath(npm.path, () => pack('0.0.1', tempDir('oasb-vendor-pack-'))), /^Error: npm pack hackmyagent@0\.0\.1 failed: npm error stand-in: no registry$/);
  assert.equal(readFileSync(npm.marker, 'utf8').split(' ').slice(0, 3).join(' '), 'pack hackmyagent@0.0.1 --pack-destination');
});

test('a cached copy of another integrity, one that cannot be read, or none is not the tarball: the release is packed, and the copy is left as it is', () => {
  const release = smallTarball('the pinned release');
  const other = smallTarball('another release');
  assert.notEqual(other.integrity, release.integrity);
  const unreadable = pinned(release.integrity);
  mkdirSync(join(unreadable, CACHED), { recursive: true });
  for (const [what, root] of [
    ['a copy of another integrity', pinned(release.integrity, other.bytes)],
    ['a copy that cannot be read', unreadable],
    ['no copy', pinned(release.integrity)],
  ]) {
    const npm = standIn(release);
    const dir = tempDir('oasb-vendor-pack-');
    const found = withPath(npm.path, () => pinnedTarball(root, dir));
    assert.equal(found, join(dir, 'hackmyagent-0.0.1.tgz'), what);
    assert.equal(readFileSync(npm.marker, 'utf8'), `pack hackmyagent@0.0.1 --pack-destination ${dir}\n`, what);
    verifyIntegrity(readFileSync(found), release.integrity);
  }
  // The copy of another integrity is still there, byte for byte.
  const root = pinned(release.integrity, other.bytes);
  withPath(standIn(release).path, () => pinnedTarball(root, tempDir('oasb-vendor-pack-')));
  assert.deepEqual(readFileSync(join(root, CACHED)), other.bytes);
  // When the registry gives a tarball of another integrity too, the check
  // refuses it as before: the cache trusts nothing.
  const refused = pinned(release.integrity, other.bytes);
  assert.throws(
    () => withPath(standIn(other).path, () => checkVendor(refused, () => pinnedTarball(refused, tempDir('oasb-vendor-pack-')))),
    new RegExp(`^Error: the tarball's integrity is ${other.integrity.replace(/[+/]/g, '\\$&')}, not ${release.integrity.replace(/[+/]/g, '\\$&')}, the integrity VENDOR\\.json pins$`),
  );
});

test('scripts/fetch-vendor.mjs writes the packed tarball to the cache folder only when it has the pinned integrity, and changes nothing when a verified copy is there', () => {
  const release = smallTarball('the pinned release');
  const other = smallTarball('another release');
  const fetchInto = (root, npm) => spawnSync(process.execPath, [fetchScript, root], { encoding: 'utf8', env: { ...process.env, PATH: npm.path } });
  // A tarball of another integrity: exit 1, one line, no file.
  let root = pinned(release.integrity);
  let npm = standIn(other);
  let r = fetchInto(root, npm);
  assert.equal(r.status, 1, r.stdout);
  assert.equal(r.stderr, `FAIL the tarball's integrity is ${other.integrity}, not ${release.integrity}, the integrity VENDOR.json pins\n`);
  assert.equal(r.stdout, '');
  assert.ok(existsSync(npm.marker), 'the stand-in npm was not started');
  const folder = join(root, dirname(CACHED));
  assert.deepEqual(existsSync(folder) ? readdirSync(folder) : [], []);
  // The registry out of reach: exit 1, one line, no file.
  r = fetchInto(root, standIn(null));
  assert.equal(r.status, 1, r.stdout);
  assert.equal(r.stderr, 'FAIL npm pack hackmyagent@0.0.1 failed: npm error stand-in: no registry\n');
  assert.deepEqual(existsSync(folder) ? readdirSync(folder) : [], []);
  // The pinned tarball: exit 0, and the copy is the tarball.
  r = fetchInto(root, standIn(release));
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, `Wrote ${CACHED}: the tarball of hackmyagent 0.0.1, with the integrity VENDOR.json pins\n`);
  assert.deepEqual(readdirSync(folder), ['hackmyagent-0.0.1.tgz']);
  assert.deepEqual(readFileSync(join(root, CACHED)), release.bytes);
  // A verified copy is there: exit 0, no npm, and the file is not written again.
  const before = statSync(join(root, CACHED), { bigint: true });
  npm = standIn(null);
  r = fetchInto(root, npm);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, `${CACHED} already holds the tarball of hackmyagent 0.0.1, with the integrity VENDOR.json pins: nothing changed\n`);
  assert.ok(!existsSync(npm.marker), 'npm was started');
  const now = statSync(join(root, CACHED), { bigint: true });
  assert.deepEqual([now.ino, now.mtimeNs], [before.ino, before.mtimeNs]);
  // A copy of another integrity is replaced by the pinned tarball, and kept
  // when the tarball packed is not the pinned one either.
  root = pinned(release.integrity, other.bytes);
  r = fetchInto(root, standIn(other));
  assert.equal(r.status, 1, r.stdout);
  assert.deepEqual(readdirSync(join(root, dirname(CACHED))), ['hackmyagent-0.0.1.tgz']);
  assert.deepEqual(readFileSync(join(root, CACHED)), other.bytes);
  r = fetchInto(root, standIn(release));
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(readFileSync(join(root, CACHED)), release.bytes);
  // An argument the script does not take exits 1 with its usage.
  r = fetchInto('--bogus', standIn(null));
  assert.equal(r.status, 1, r.stdout);
  assert.equal(r.stderr, 'usage: node scripts/fetch-vendor.mjs [path/to/repo]\n');
});
