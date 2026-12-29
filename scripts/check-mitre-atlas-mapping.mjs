#!/usr/bin/env node
// MITRE ATLAS mapping check.
//
// docs/mitre-atlas-mapping.md is the page a reader uses to find the scenario
// for an ATLAS technique. This check holds the page to the scenario files (a
// *.test.ts under src/atomic, src/integration, src/baseline or src/e2e, found
// as scripts/check-owasp-mapping.mjs finds them):
//   1. every scenario ID the page names, in a table or in its prose, written
//      whole (`AT-PROC-001`), as a list (`AT-PROC-001/002`) or as a range
//      (`AT-ENF-001–005`), is the ID of a scenario file;
//   2. every ATLAS identifier the page writes has the form of one: a
//      technique `AML.T0000`, a sub-technique `AML.T0000.000`, a tactic
//      `AML.TA0000` or a mitigation `AML.M0000`. Only the form is checked, so
//      the check uses no network: whether MITRE publishes the ID is not read;
//   3. the page and the scenario files agree on which scenario maps to which
//      technique.
//
// Check 3 applies for both of the reasons it could:
//   - the scenario files themselves name their techniques. A file that
//     simulates an adversary has a `// ATLAS:` line in the comment block it
//     starts with, such as `// ATLAS: AML.T0050 (Command and Scripting
//     Interpreter)`; 33 of the 47 files have one;
//   - the page says it covers every scenario: its coverage line counts the
//     tests of every scenario file, those that map to a technique and "the
//     other" tests, "listed below the table", so a scenario file is either
//     under a technique or in the table of defensive and capability tests.
// So under "## Technique Coverage" each `### <ID> - <name>` heading lists
// exactly the scenarios whose `// ATLAS:` line names that ID, under the name
// the files give it; the table of "## MITRE ATLAS Coverage" and the counts of
// "## Coverage Summary", where the page has them, say the same; and the table
// of "## Defensive-response and capability tests" lists exactly the scenario
// files with no `// ATLAS:` line.
//
// Each problem is one line. A problem of the page starts with the page's path
// and line number; a problem of a scenario file's `// ATLAS:` line starts
// with that file's path and line number.
//
// Usage: node scripts/check-mitre-atlas-mapping.mjs [path/to/repo]
// Exit code 0 when there is no problem (and for --help), 1 otherwise. Run by
// npm run test:scripts, from scripts/check-owasp-mapping.test.mjs.

import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { testFiles } from './check-owasp-mapping.mjs';
import { isMain } from './is-main.mjs';
import { SCENARIO_DIRS } from './readme-counts.mjs';

export const PAGE = 'docs/mitre-atlas-mapping.md';
const HEADER = '// ATLAS:';

const USAGE = 'usage: node scripts/check-mitre-atlas-mapping.mjs [path/to/repo]';

// A scenario ID, with the numbers a list (`/002`) or a range (`–005`) adds.
const SCENARIO = /\b(AT-[A-Z]+-|INT-|BL-|E2E-)(\d+)((?:[/–]\d+)*)/g;
const SCENARIO_ID = /^(?:AT-[A-Z]+|INT|BL|E2E)-\d+$/;
// Anything written as an ATLAS identifier, well formed or not: `AML` and a
// digit after at most a separator and a letter or two, or `AML.` and a word,
// with the `/T0000` parts of a shortened list.
const ATLAS_TOKEN = /\bAML(?:[.\-_]?(?:TA|T|M)?\d[A-Za-z0-9]*|\.[A-Za-z0-9]+)(?:\.[A-Za-z0-9]+)*(?:\/(?:TA|T|M)\d[A-Za-z0-9.]*[A-Za-z0-9])*/gi;
const TECHNIQUE = 'AML\\.T\\d{4}(?:\\.\\d{3})?';
const ATLAS_ID = new RegExp(`^(?:${TECHNIQUE}|AML\\.TA\\d{4}|AML\\.M\\d{4})$`);
const TECHNIQUE_ID = new RegExp(`^${TECHNIQUE}$`);
const HEADING = /^### (\S+) - (.+?)\s*$/;
// One part of a `// ATLAS:` line: an ID with its name, or a shortened list of
// IDs (`AML.T0051/T0054`) with a note in place of a name.
const HEADER_PART = new RegExp(`^(${TECHNIQUE})((?:/T\\d{4}(?:\\.\\d{3})?)*)(?: \\((.+)\\))?$`);

const SECTIONS = [
  ['coverage', /^## MITRE ATLAS Coverage\s*$/],
  ['techniques', /^## Technique Coverage\s*$/],
  ['summary', /^## Coverage Summary\s*$/],
  ['defensive', /^## Defensive-response and capability tests\b/],
];

/** The scenario IDs a text names, a list or a range written out in full. */
export function scenarioIds(text) {
  const ids = [];
  for (const m of text.matchAll(SCENARIO)) {
    const width = m[2].length;
    const write = (n) => `${m[1]}${String(n).padStart(width, '0')}`;
    let last = Number(m[2]);
    ids.push(m[1] + m[2]);
    for (const [, sep, digits] of m[3].matchAll(/([/–])(\d+)/g)) {
      const n = Number(digits);
      // A range that would not end is not written out: its end alone is.
      if (sep === '–' && n > last && n - last <= 100) {
        for (let i = last + 1; i < n; i++) ids.push(write(i));
      }
      ids.push(m[1] + digits);
      last = n;
    }
  }
  return ids;
}

/** The techniques a `// ATLAS:` value names, each with its name or null, or the problems with it. */
export function parseHeader(value) {
  const techniques = new Map();
  const problems = [];
  for (const part of value.trim().split(/,\s*(?=AML)/i)) {
    const m = part.match(HEADER_PART);
    if (!m) {
      problems.push(`"${part}" is not written as "AML.T0000 (<technique name>)"`);
      continue;
    }
    const prefix = m[1].slice(0, 'AML.'.length);
    const ids = [m[1], ...m[2].split('/').filter(Boolean).map((id) => prefix + id)];
    for (const id of ids) {
      if (techniques.has(id)) problems.push(`${id} is named twice`);
      techniques.set(id, ids.length === 1 ? (m[3] ?? null) : null);
    }
  }
  return { techniques, problems };
}

/**
 * Each scenario file's ID, with the techniques its `// ATLAS:` line names:
 * none for a file without the line.
 */
export function scenarioTechniques(root) {
  const fail = [];
  const scenarios = new Map();
  const files = SCENARIO_DIRS.flatMap((dir) => testFiles(join(root, dir))).sort();
  for (const file of files) {
    const rel = file.slice(root.length + 1).replace(/\\/g, '/');
    const id = basename(file).split('.')[0];
    if (!SCENARIO_ID.test(id)) {
      fail.push(`${rel}: the file name does not start with a test ID`);
      continue;
    }
    if (scenarios.has(id)) {
      fail.push(`${rel}: test ID ${id} is used by ${scenarios.get(id).file} too`);
      continue;
    }
    const techniques = new Map();
    const lines = readFileSync(file, 'utf8').split('\n');
    let headers = 0;
    for (let i = 0; i < lines.length && lines[i].startsWith('//'); i++) {
      const line = lines[i].replace(/\r$/, '');
      if (!line.startsWith(HEADER)) continue;
      if (++headers > 1) {
        fail.push(`${rel}: line ${i + 1}: a second "${HEADER}" line in its opening comment block (expected at most one)`);
        continue;
      }
      const parsed = parseHeader(line.slice(HEADER.length));
      for (const p of parsed.problems) fail.push(`${rel}: line ${i + 1}: ${p}`);
      for (const [technique, name] of parsed.techniques) techniques.set(technique, name);
    }
    scenarios.set(id, { file: rel, techniques });
  }
  if (files.length === 0) fail.push(`no scenario files under ${SCENARIO_DIRS.join(', ')}`);
  return { scenarios, fail };
}

/**
 * Every problem of the page `text`, given the scenario files as
 * scenarioTechniques() returns them: a Map of scenario ID to
 * { file, techniques: Map of technique ID to its name or null }.
 */
export function checkPage(text, scenarios) {
  const fail = [];
  const at = (n, message) => fail.push(`${PAGE}: line ${n}: ${message}`);
  const lines = text.split('\n').map((line) => line.replace(/\r$/, ''));

  // What the scenario files say: the scenarios of each technique, and each
  // name the files give it.
  const want = new Map(); // technique ID -> Set of scenario IDs
  const named = new Map(); // technique ID -> Map of name -> a file that gives it
  for (const [id, { file, techniques }] of scenarios) {
    for (const [technique, name] of techniques) {
      if (!want.has(technique)) want.set(technique, new Set());
      want.get(technique).add(id);
      if (name === null) continue;
      if (!named.has(technique)) named.set(technique, new Map());
      if (!named.get(technique).has(name)) named.get(technique).set(name, file);
    }
  }
  const list = (ids) => [...ids].join(', ');
  const fileOf = (id) => scenarios.get(id).file;

  const sectionLine = {}; // section -> the line of its heading
  const headings = new Map(); // technique ID -> { line, name, listed: Set }
  const defensive = new Map(); // scenario ID -> line
  let section = null;
  let current = null;

  // The rows of the coverage table ({ line, technique, name, tests }) and of
  // the summary ({ line, technique, name, count }), compared once the
  // headings are read.
  const rows = [];
  let total = null; // { line, count } of the summary's Total row

  lines.forEach((line, i) => {
    const n = i + 1;

    // 1. Scenario IDs the suite does not have.
    for (const id of new Set(scenarioIds(line))) {
      if (!scenarios.has(id)) at(n, `${id} is not the ID of a scenario file under ${SCENARIO_DIRS.join(', ')}`);
    }
    // 2. ATLAS identifiers that do not have the form of one.
    for (const [token] of line.matchAll(ATLAS_TOKEN)) {
      if (!ATLAS_ID.test(token)) {
        at(n, `${token} does not have the form of an ATLAS identifier (AML.T0000, AML.T0000.000, AML.TA0000 or AML.M0000)`);
      }
    }

    // 3. What the page maps to what.
    if (line.startsWith('## ')) {
      section = SECTIONS.find(([, re]) => re.test(line))?.[0] ?? null;
      current = null;
      if (section && section in sectionLine) at(n, `a second "${line}" section`);
      else if (section) sectionLine[section] = n;
      return;
    }
    if (section === 'techniques' && line.startsWith('### ')) {
      const h = line.match(HEADING);
      current = null;
      if (!h || !TECHNIQUE_ID.test(h[1])) at(n, `the heading "${line}" is not written as "### AML.T0000 - <technique name>"`);
      else if (headings.has(h[1])) at(n, `${h[1]} has a heading at line ${headings.get(h[1]).line} too`);
      else headings.set((current = h[1]), { line: n, name: h[2], listed: new Set() });
      return;
    }
    const cells = line.match(/^\|(.*)\|\s*$/)?.[1].split('|').map((c) => c.trim());
    if (!cells) return;
    if (section === 'techniques' && current && SCENARIO_ID.test(cells[0])) {
      const { listed } = headings.get(current);
      if (listed.has(cells[0])) at(n, `${cells[0]} is listed twice under ${current}`);
      listed.add(cells[0]);
      if (!scenarios.has(cells[0])) return; // reported by check 1
      if (!scenarios.get(cells[0]).techniques.has(current)) {
        at(n, `${cells[0]} is listed under ${current}, but the "${HEADER}" line of ${fileOf(cells[0])} does not name ${current}`);
      }
    } else if (section === 'defensive' && SCENARIO_ID.test(cells[0])) {
      if (defensive.has(cells[0])) at(n, `${cells[0]} is listed twice in the table of defensive and capability tests`);
      defensive.set(cells[0], n);
      const cited = scenarios.get(cells[0])?.techniques;
      if (cited?.size > 0) {
        at(n, `${cells[0]} is listed as a defensive or capability test, but the "${HEADER}" line of ${fileOf(cells[0])} names ${list(cited.keys())}`);
      }
    } else if (section === 'coverage' && TECHNIQUE_ID.test(cells[1] ?? '')) {
      rows.push({ line: n, technique: cells[1], name: cells[0], tests: new Set(scenarioIds(cells[2] ?? '')) });
    } else if (section === 'summary' && TECHNIQUE_ID.test(cells[1] ?? '')) {
      if (/^\d+$/.test(cells[2] ?? '')) rows.push({ line: n, technique: cells[1], name: cells[0], count: Number(cells[2]) });
      else at(n, `the summary row for ${cells[1]} states no number of tests`);
    } else if (section === 'summary' && /^\*\*Total\*\*$/.test(cells[0])) {
      const m = cells.at(-1).match(/^\*\*(\d+) techniques?\*\*$/);
      if (m) total = { line: n, count: Number(m[1]) };
      else at(n, 'the Total row of the summary states no number of techniques');
    }
  });

  // The headings against the files.
  const last = Math.max(lines.length - (lines.at(-1) === '' ? 1 : 0), 1);
  if (!('techniques' in sectionLine)) at(last, 'the page has no "## Technique Coverage" section');
  const here = sectionLine.techniques ?? last;
  for (const [technique, ids] of want) {
    const heading = headings.get(technique);
    const naming = `the "${HEADER}" line${ids.size === 1 ? '' : 's'} of ${list(ids)} ${ids.size === 1 ? 'names' : 'name'} it`;
    if (!heading) {
      if ('techniques' in sectionLine) at(here, `no "### ${technique} - <technique name>" heading, but ${naming}`);
      continue;
    }
    for (const id of ids) {
      if (!heading.listed.has(id)) at(heading.line, `${id} is not listed under ${technique}, but the "${HEADER}" line of ${fileOf(id)} names it`);
    }
    for (const [name, file] of named.get(technique) ?? []) {
      if (name !== heading.name) at(heading.line, `${technique} is named "${heading.name}" here and "${name}" in ${file}`);
    }
  }
  for (const [technique, heading] of headings) {
    if (!want.has(technique)) at(heading.line, `${technique} has a heading, but no scenario file names it on a "${HEADER}" line`);
  }

  // The coverage table and the summary against the files and the headings.
  const seen = { tests: new Set(), count: new Set() };
  for (const row of rows) {
    const kind = 'tests' in row ? 'tests' : 'count';
    const table = kind === 'tests' ? 'the coverage table' : 'the summary';
    if (seen[kind].has(row.technique)) at(row.line, `${table} has a second row for ${row.technique}`);
    seen[kind].add(row.technique);
    const ids = want.get(row.technique) ?? new Set();
    const heading = headings.get(row.technique);
    if (ids.size === 0) {
      at(row.line, `${table} has a row for ${row.technique}, but no scenario file names it on a "${HEADER}" line`);
      continue;
    }
    if (heading && row.name !== heading.name) {
      at(row.line, `${row.technique} is named "${row.name}" here and "${heading.name}" in its heading at line ${heading.line}`);
    }
    if (kind === 'count') {
      if (row.count !== ids.size) at(row.line, `the summary should state ${ids.size} for ${row.technique} (${list(ids)}), not ${row.count}`);
      continue;
    }
    for (const id of ids) {
      if (!row.tests.has(id)) at(row.line, `the coverage row for ${row.technique} does not list ${id}, but the "${HEADER}" line of ${fileOf(id)} names it`);
    }
    for (const id of row.tests) {
      if (scenarios.has(id) && !ids.has(id)) {
        at(row.line, `the coverage row for ${row.technique} lists ${id}, but the "${HEADER}" line of ${fileOf(id)} does not name ${row.technique}`);
      }
    }
  }
  for (const [kind, key, table] of [['tests', 'coverage', 'the coverage table'], ['count', 'summary', 'the summary']]) {
    if (!(key in sectionLine)) continue;
    for (const [technique, ids] of want) {
      if (!seen[kind].has(technique)) at(sectionLine[key], `${table} has no row for ${technique}, which ${list(ids)} ${ids.size === 1 ? 'names' : 'name'}`);
    }
  }
  if (total && total.count !== want.size) {
    at(total.line, `the Total row should state ${want.size} technique${want.size === 1 ? '' : 's'}, the number the scenario files name, not ${total.count}`);
  }

  // The page covers every scenario: one that names no technique is in the
  // table of defensive and capability tests.
  const unmapped = [...scenarios].filter(([, { techniques }]) => techniques.size === 0).map(([id]) => id);
  for (const id of unmapped) {
    if (defensive.has(id)) continue;
    const where = 'defensive' in sectionLine ? 'is not in the table of defensive and capability tests' : 'the page has no "## Defensive-response and capability tests" section to list it in';
    at(sectionLine.defensive ?? last, `${id} has no "${HEADER}" line in ${fileOf(id)}, and ${where}`);
  }

  return fail;
}

/** Every problem of the scenario files' `// ATLAS:` lines and of the page. */
export function checkMapping(root) {
  const { scenarios, fail } = scenarioTechniques(root);
  const pagePath = join(root, PAGE);
  if (!existsSync(pagePath)) return [...fail, `${PAGE} does not exist`];
  return [...fail, ...checkPage(readFileSync(pagePath, 'utf8'), scenarios)];
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(USAGE);
    process.exit(0);
  }
  if (args.length > 1 || args.some((a) => a.startsWith('-'))) {
    console.error(USAGE);
    process.exit(1);
  }
  const root = resolve(args[0] ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
  const failures = checkMapping(root);
  if (failures.length > 0) {
    for (const f of failures) console.error(`FAIL ${f}`);
    console.error(`${failures.length} MITRE ATLAS mapping problem${failures.length === 1 ? '' : 's'}`);
    process.exit(1);
  }
  console.log('MITRE ATLAS mapping: the page names only scenarios the suite has and well-formed ATLAS identifiers, and agrees with the scenario files');
}
