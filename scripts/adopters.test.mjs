// Tests ADOPTERS.md, the list of projects that use the benchmark: that the
// page is there, that it says what a listing is and what it is not, that the
// form it gives and each entry have the five fields (name, link, license, use
// and date added), that a list with no entry says so, that README.md and
// docs/README.md each link to it once and that CONTRIBUTING.md links to it.
// The tests after the first make each of those changes to a copy of the pages
// and check that it is reported.
// It does not open the link of an entry or judge what an entry says.
// Run with: npm run test:scripts (node --test). Kept outside src/ so the
// vitest totals the README claims stay a count of benchmark tests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = ['ADOPTERS.md', 'README.md', 'docs/README.md', 'CONTRIBUTING.md'];

const IS = "A listing is a description of how a project uses the benchmark, in the adopter's own words.";
const IS_NOT = 'A listing is not an endorsement, a certification, or a confirmation of any figure the adopter states.';
const NO_ENTRIES = 'No entries yet.';
const LIST = '\n## Entries\n';
// The fields of an entry after its name, which is its heading.
const FIELDS = ['Link', 'License', 'Use', 'Added'];

/** The text of each page by its path, without the pages that are absent. */
const readPages = () =>
  Object.fromEntries(PAGES.filter((page) => existsSync(join(repo, page))).map((page) => [page, readFileSync(join(repo, page), 'utf8').replace(/\r\n/g, '\n')]));

const isDate = (value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

/**
 * The entries of a text as { name, fields, stray }: a ### heading starts one,
 * a `- Label: value` line gives a field, and an indented line goes on with
 * the field above it. `stray` holds the lines that are none of these; those
 * before the first heading are in an entry whose name is null.
 */
function entriesOf(text) {
  const entries = [{ name: null, fields: [], stray: [] }];
  for (const line of text.split('\n')) {
    const entry = entries.at(-1);
    const heading = /^###(?:\s+(.*))?$/.exec(line);
    const field = /^- ([A-Za-z]+):(.*)$/.exec(line);
    if (heading) entries.push({ name: (heading[1] ?? '').trim(), fields: [], stray: [] });
    else if (field && entry.name !== null) entry.fields.push({ label: field[1], value: field[2].trim() });
    else if (/^\s+\S/.test(line) && entry.fields.length) {
      const last = entry.fields.at(-1);
      last.value = `${last.value} ${line.trim()}`.trim();
    } else if (line.trim()) entry.stray.push(line);
  }
  return entries;
}

/** What is wrong with the names and fields of the entries of a text. */
function entryProblems(text, what) {
  const [before, ...entries] = entriesOf(text);
  const problems = before.stray.map((line) => `${what} has a line outside an entry: ${line}`);
  if (!entries.length) problems.push(`${what} has no entry`);
  for (const { name, fields, stray } of entries) {
    const entry = name ? `the entry ${name}` : 'an entry';
    if (!name) problems.push(`${what}: an entry has no name`);
    for (const label of FIELDS) {
      const given = fields.filter((field) => field.label === label);
      if (given.length > 1) problems.push(`${what}: ${entry} has more than one ${label}`);
      if (!given.some(({ value }) => value)) problems.push(`${what}: ${entry} has no ${label}`);
    }
    for (const { label } of fields) if (!FIELDS.includes(label)) problems.push(`${what}: ${entry} has a field ${label}, which the form does not have`);
    for (const line of stray) problems.push(`${what}: ${entry} has a line that is no field: ${line}`);
  }
  return problems;
}

/** What is wrong with the list part of ADOPTERS.md. */
function listProblems(list) {
  if (list.trim() === NO_ENTRIES) return [];
  const problems = entryProblems(list, 'the list');
  for (const { name, fields } of entriesOf(list).slice(1)) {
    const value = (label) => fields.find((field) => field.label === label)?.value;
    if (value('Link') && !/^https?:\/\/\S+$/.test(value('Link'))) problems.push(`the list: the Link of the entry ${name} is not one http or https URL`);
    if (value('Added') && !isDate(value('Added'))) problems.push(`the list: the Added of the entry ${name} is not a date as YYYY-MM-DD`);
  }
  return problems;
}

/** How many links to ADOPTERS.md a page shows, outside comments and code. */
const linksTo = (text, target) =>
  text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^ {0,3}(`{3,}|~{3,})[\s\S]*?^ {0,3}\1/gm, '')
    .replace(/`[^`\n]*`/g, 'code')
    .split(/\]\(([^)\s]+)\)/)
    .filter((part, i) => i % 2 === 1 && part.replace(/#.*$/, '') === target).length;

/** What is wrong with the pages, given as readPages() gives them. */
function problemsOf(pages) {
  const problems = [];
  for (const page of PAGES) if (pages[page] === undefined) problems.push(`${page} is absent`);

  const page = pages['ADOPTERS.md'];
  if (page !== undefined) {
    const at = page.indexOf(LIST);
    const about = at < 0 ? page : page.slice(0, at);
    const flat = about.replace(/\s+/g, ' ');
    for (const sentence of [IS, IS_NOT]) if (!flat.includes(sentence)) problems.push(`ADOPTERS.md does not say "${sentence}"`);
    const form = /^```md\n([\s\S]*?)^```$/m.exec(about);
    problems.push(...(form ? entryProblems(form[1], 'the form') : ['ADOPTERS.md does not give the form of an entry']));
    problems.push(...(at < 0 ? ['ADOPTERS.md has no "## Entries" list'] : listProblems(page.slice(at + LIST.length))));
  }

  for (const [from, target] of [['README.md', 'ADOPTERS.md'], ['docs/README.md', '../ADOPTERS.md']]) {
    const links = linksTo(pages[from] ?? '', target);
    if (links !== 1) problems.push(`${from} has ${links} links to ADOPTERS.md, not 1`);
  }
  if (linksTo(pages['CONTRIBUTING.md'] ?? '', 'ADOPTERS.md') < 1) problems.push('CONTRIBUTING.md does not link to ADOPTERS.md');
  return problems;
}

const ENTRY = ['### Example', '', '- Link: https://example.com/project', '- License: MIT', '- Use: Runs the suite', '  on each release.', '- Added: 2026-01-31', ''];

/** The pages of the repository, the list of ADOPTERS.md being `list`. */
function withList(list) {
  const pages = readPages();
  const page = pages['ADOPTERS.md'] ?? '';
  assert.ok(page.includes(LIST), 'ADOPTERS.md has no "## Entries" list');
  return { ...pages, 'ADOPTERS.md': `${page.slice(0, page.indexOf(LIST))}${LIST}\n${list}\n` };
}

test('ADOPTERS.md says what a listing means, each entry has the five fields, and the READMEs and CONTRIBUTING.md link to it', () => {
  assert.deepEqual(problemsOf(readPages()), []);
});

test('an absent ADOPTERS.md is reported', () => {
  const { 'ADOPTERS.md': _, ...pages } = readPages();
  assert.deepEqual(problemsOf(pages), ['ADOPTERS.md is absent']);
});

test('an ADOPTERS.md without the sentence on what a listing is, or is not, is reported', () => {
  for (const sentence of [IS, IS_NOT]) {
    const pages = withList(NO_ENTRIES);
    const wrapped = new RegExp(sentence.replace(/[.]/g, '\\.').replace(/ /g, '\\s+'));
    const without = pages['ADOPTERS.md'].replace(wrapped, '');
    assert.notEqual(without, pages['ADOPTERS.md'], `ADOPTERS.md does not say "${sentence}"`);
    assert.deepEqual(problemsOf({ ...pages, 'ADOPTERS.md': without }), [`ADOPTERS.md does not say "${sentence}"`]);
  }
});

test('an entry with the five fields passes, and one that lacks any of them is reported', () => {
  assert.deepEqual(problemsOf(withList(ENTRY.join('\n'))), []);
  assert.deepEqual(problemsOf(withList([...ENTRY, ...ENTRY].join('\n'))), []);

  const changed = (from, to) => problemsOf(withList(ENTRY.join('\n').replace(from, to)));
  assert.deepEqual(changed('### Example', '###'), ['the list: an entry has no name']);
  for (const [label, line] of [['Link', /- Link: .*\n/], ['License', /- License: .*\n/], ['Use', /- Use: .*\n.*\n/], ['Added', /- Added: .*\n/]]) {
    const reported = [`the list: the entry Example has no ${label}`];
    assert.deepEqual(changed(line, ''), reported, `${label} left out`);
    assert.deepEqual(changed(line, `- ${label}:\n`), reported, `${label} left empty`);
  }
  // A second entry is read as the first is.
  assert.deepEqual(problemsOf(withList([...ENTRY, ...ENTRY.filter((line) => !line.startsWith('- License'))].join('\n'))), ['the list: the entry Example has no License']);
});

test('a list that is empty, that has an entry in another form or that keeps "No entries yet." beside one is reported', () => {
  assert.deepEqual(problemsOf(withList('')), ['the list has no entry']);
  assert.deepEqual(problemsOf(withList('- Example, https://example.com')), ['the list has a line outside an entry: - Example, https://example.com', 'the list has no entry']);
  assert.deepEqual(problemsOf(withList([NO_ENTRIES, '', ...ENTRY].join('\n'))), [`the list has a line outside an entry: ${NO_ENTRIES}`]);
  assert.deepEqual(problemsOf(withList(ENTRY.join('\n').replace('2026-01-31', '2026-02-31'))), ['the list: the Added of the entry Example is not a date as YYYY-MM-DD']);
  assert.deepEqual(problemsOf(withList(ENTRY.join('\n').replace('https://', ''))), ['the list: the Link of the entry Example is not one http or https URL']);
});

test('a page that does not link to ADOPTERS.md, or a README that links to it twice, is reported', () => {
  const pages = withList(NO_ENTRIES);
  for (const [page, target] of [['README.md', 'ADOPTERS.md'], ['docs/README.md', '../ADOPTERS.md'], ['CONTRIBUTING.md', 'ADOPTERS.md']]) {
    const link = `](${target})`;
    const count = (n) => (page === 'CONTRIBUTING.md' ? 'CONTRIBUTING.md does not link to ADOPTERS.md' : `${page} has ${n} links to ADOPTERS.md, not 1`);
    assert.deepEqual(problemsOf({ ...pages, [page]: pages[page].replaceAll(link, '](LICENSE)') }), [count(0)]);
    const twice = problemsOf({ ...pages, [page]: `${pages[page]}\n[again${link}\n` });
    assert.deepEqual(twice, page === 'CONTRIBUTING.md' ? [] : [count(2)]);
    // A link in a comment or in code is not one a reader can follow.
    for (const hidden of [`<!-- [x${link} -->`, `\`[x${link}\``, `\`\`\`md\n[x${link}\n\`\`\``]) {
      assert.deepEqual(problemsOf({ ...pages, [page]: `${pages[page]}\n${hidden}\n` }), []);
    }
  }
});
