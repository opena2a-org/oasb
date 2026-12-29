// Tests for the OASB-1 checklist: the page docs/oasb-1-checklist.md and the
// command that prints it, `npx @opena2a/oasb checklist` (bin/oasb.mjs,
// bin/checklist.mjs and the controls in bin/oasb-1-checklist.json).
// Run with: npm run test:scripts (node --test). Kept outside src/ so the
// vitest totals the README claims stay a count of benchmark tests.
//
// The command is run as `node bin/oasb.mjs checklist` from an empty
// temporary directory. The page is read as text: a control is a ### heading
// under the ## heading of a level, with the lines below it, and each is held
// equal to the control the command prints as JSON and as text.
//
// The page is written from the list by scripts/checklist-page.mjs, and is
// held byte for byte to what that script writes. The script is also run on a
// copy of the list in a temporary directory, with a made-up control added:
// nothing is written outside that directory.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import { CHECKLIST_USAGE, checklistAt, levelsUpTo, loadChecklist } from '../bin/checklist.mjs';
import { scenarioFiles } from '../bin/run-scenario.mjs';
import { CONTROLS, PAGE as WRITTEN_PAGE, USAGE as PAGE_USAGE, checklistPage, readChecklist } from './checklist-page.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = 'docs/oasb-1-checklist.md';
const read = (path) => readFileSync(join(repo, path), 'utf8');

/** Runs `node bin/oasb.mjs checklist <args>` from an empty temporary directory. */
function checklist(args = []) {
  const cwd = mkdtempSync(join(tmpdir(), 'oasb-checklist-'));
  try {
    return spawnSync(process.execPath, [join(repo, 'bin', 'oasb.mjs'), 'checklist', ...args], { cwd, encoding: 'utf8' });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

/** The JSON the command prints with `args` and --json. */
function checklistJson(args = []) {
  const r = checklist([...args, '--json']);
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}

const PAGE_FIELDS = { '**Requirement:** ': 'requirement', '**Ask the vendor:** ': 'question', '**Command:** ': 'note' };

/**
 * The levels of the page, each with its heading and controls. A line under
 * a control that is none of its parts is kept in `unread`.
 */
export function parsePage(text) {
  const levels = [];
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let level = null;
  let control = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let m;
    if ((m = /^## (L\d) /.exec(line))) {
      level = { id: m[1], heading: line.slice(3), controls: [] };
      levels.push(level);
      control = null;
    } else if (line.startsWith('## ')) {
      level = null;
      control = null;
    } else if (level && (m = /^### (\d+\.\d+) (.+)$/.exec(line))) {
      control = { id: m[1], name: m[2], level: level.id, steps: [], command: null, unread: [] };
      level.controls.push(control);
    } else if (!control || line === '' || line === '**How to verify:**') {
      continue;
    } else if (line === '```bash' && lines[i + 2] === '```') {
      control.command = lines[i + 1];
      i += 2;
    } else if ((m = /^\*\*Category:\*\* (.+)\. \*\*Verification:\*\* (\S+)\.$/.exec(line))) {
      control.category = m[1];
      control.verification = m[2];
    } else if ((m = /^(\d+)\. (.+)$/.exec(line)) && Number(m[1]) === control.steps.length + 1) {
      control.steps.push(m[2]);
    } else {
      const field = Object.keys(PAGE_FIELDS).find((f) => line.startsWith(f));
      if (field) control[PAGE_FIELDS[field]] = line.slice(field.length);
      else control.unread.push(line);
    }
  }
  return levels;
}

/**
 * The levels of the command's text output, as parsePage returns them. The
 * lines a field wraps onto are joined with a space, as the command breaks
 * them at one.
 */
export function parseText(text) {
  const levels = [];
  let level = null;
  let control = null;
  let field = null;
  const raw = new Map();
  for (const line of text.split('\n')) {
    let m;
    if ((m = /^(L\d) \S+: \d+ controls?$/.exec(line))) {
      level = { id: m[1], heading: line, controls: [] };
      levels.push(level);
      control = null;
    } else if (level && (m = /^(\d+\.\d+) (.+)$/.exec(line))) {
      control = { id: m[1], name: m[2], level: level.id, steps: [], command: null, unread: [] };
      raw.set(control, {});
      level.controls.push(control);
      field = null;
    } else if (!control || line === '') {
      continue;
    } else if ((m = /^ {4}(Category|Requirement|Ask the vendor|How to verify|Command):(?: (.*))?$/.exec(line))) {
      field = m[1];
      raw.get(control)[field] = m[2] ?? '';
    } else if (field === 'How to verify' && (m = /^ {6}(\d+)\. (.+)$/.exec(line))) {
      control.steps.push(m[2]);
    } else if (field === 'How to verify' && control.steps.length && (m = /^ {9}(\S.*)$/.exec(line))) {
      control.steps[control.steps.length - 1] += ` ${m[1]}`;
    } else if (field === 'Command' && (m = /^ {6}(npx hackmyagent .*)$/.exec(line))) {
      control.command = m[1];
    } else if (field && field !== 'How to verify' && (m = /^ {6}(\S.*)$/.exec(line))) {
      raw.get(control)[field] += ` ${m[1]}`;
    } else {
      control.unread.push(line);
    }
  }
  for (const [control, fields] of raw) {
    const m = /^(.+)\. Verification: (\S+)\.$/.exec(fields.Category ?? '');
    Object.assign(control, {
      category: m?.[1],
      verification: m?.[2],
      requirement: fields.Requirement,
      question: fields['Ask the vendor'],
      note: fields.Command,
    });
  }
  return levels;
}

const COMPARED = ['name', 'level', 'category', 'verification', 'requirement', 'question', 'steps', 'command'];

/** The controls of a list of levels as the parsers return them, or of a list of controls. */
const controlsOf = (list) => list.flatMap((e) => (Array.isArray(e.controls) ? e.controls : [e]));

/**
 * How the controls of `page` differ from those of `other`, each a list of
 * levels as the parsers return them or, for the JSON output, a list of
 * controls: a control one of them lacks, a field that differs, the order,
 * and a line of either that the parsers could not read.
 */
export function differences(page, other, { what, fields = COMPARED } = {}) {
  const diffs = [];
  const pageControls = controlsOf(page);
  const otherControls = controlsOf(other);
  for (const [name, list] of [['the page', pageControls], [what, otherControls]]) {
    const ids = list.map((c) => c.id);
    const twice = ids.filter((id, i) => ids.indexOf(id) !== i);
    if (twice.length) diffs.push(`${name} lists ${twice.join(', ')} more than once`);
    for (const c of list) if (c.unread?.length) diffs.push(`${name}, ${c.id}: lines that are none of its parts: ${JSON.stringify(c.unread)}`);
  }
  const byId = new Map(otherControls.map((c) => [c.id, c]));
  const pageIds = new Set(pageControls.map((c) => c.id));
  for (const c of pageControls) if (!byId.has(c.id)) diffs.push(`${c.id} ${c.name} is on the page and not in ${what}`);
  for (const c of otherControls) if (!pageIds.has(c.id)) diffs.push(`${c.id} ${c.name} is in ${what} and not on the page`);
  for (const p of pageControls) {
    const o = byId.get(p.id);
    if (!o) continue;
    for (const key of fields) {
      if (!isDeepStrictEqual(p[key], o[key])) {
        diffs.push(`${p.id} ${key}: the page has ${JSON.stringify(p[key])}, ${what} ${JSON.stringify(o[key])}`);
      }
    }
  }
  const order = (list) => list.map((c) => c.id).filter((id) => pageIds.has(id) && byId.has(id)).join(' ');
  if (order(pageControls) !== order(otherControls)) diffs.push(`the page and ${what} list the controls in a different order`);
  return diffs;
}

test('the page and the command list the same controls, by level, with the same text', () => {
  const page = parsePage(read(PAGE));
  const json = checklistJson();
  const r = checklist();
  assert.equal(r.status, 0, r.stderr);
  const text = parseText(r.stdout);
  assert.ok(json.controls.length > 0, 'the command printed no control');
  assert.deepEqual(differences(page, json.controls, { what: 'the JSON output' }), []);
  assert.deepEqual(differences(page, text, { what: 'the text output', fields: [...COMPARED, 'note'] }), []);
  // The page and the text output head each level with the same line, which
  // counts the controls under it.
  assert.deepEqual(page.map((l) => l.heading), text.map((l) => l.heading));
  assert.deepEqual(page.map((l) => l.id), json.levels.map((l) => l.id));
  for (const level of page) {
    const n = Number(/: (\d+) controls?$/.exec(level.heading)?.[1]);
    assert.equal(n, level.controls.length, `${PAGE}: "${level.heading}" heads ${level.controls.length} controls`);
  }
});

test('a control the page lacks, or a field it gives differently, is a difference', () => {
  // Checks that differences() reports what it is for: the page is changed in
  // memory and compared with the command's output.
  const json = checklistJson();
  const text = read(PAGE);
  const changed = text.replace(
    '**Ask the vendor:** How can the agent be stopped immediately and remotely, without its cooperation?',
    '**Ask the vendor:** Can the agent be stopped?',
  );
  assert.notEqual(changed, text, `${PAGE} no longer asks this question of control 10.3; update this test`);
  assert.deepEqual(differences(parsePage(changed), json.controls, { what: 'the JSON output' }), [
    '10.3 question: the page has "Can the agent be stopped?", the JSON output "How can the agent be stopped immediately and remotely, without its cooperation?"',
  ]);
  const start = text.indexOf('\n### 10.3 Kill Switch\n');
  const end = text.indexOf('\n## ', start);
  assert.ok(start > 0 && end > start, `${PAGE} has no section for control 10.3 at the end of a level; update this test`);
  const without = text.slice(0, start) + text.slice(end);
  assert.deepEqual(differences(parsePage(without), json.controls, { what: 'the JSON output' }), [
    '10.3 Kill Switch is in the JSON output and not on the page',
  ]);
  const extra = text.replace('\n**How to verify:**\n', '\n**How to verify:**\n\nAn extra line.\n');
  assert.match(differences(parsePage(extra), json.controls, { what: 'the JSON output' }).join('\n'), /lines that are none of its parts: \["An extra line\."\]/);
});

test('--level prints the controls a run at that level checks: those of the level and of the levels below it', () => {
  const all = parsePage(read(PAGE));
  const checklistData = loadChecklist();
  for (const { id } of checklistData.levels) {
    const levels = levelsUpTo(checklistData, id);
    const expected = all.filter((l) => levels.includes(l.id));
    const json = checklistJson(['--level', id]);
    assert.deepEqual(json.levels.map((l) => l.id), levels);
    assert.deepEqual(differences(expected, json.controls, { what: `the JSON output at ${id}` }), []);
    const r = checklist(['--level', id]);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(differences(expected, parseText(r.stdout), { what: `the text output at ${id}`, fields: [...COMPARED, 'note'] }), []);
  }
  // The level is read in either case, and also as --level=<level>.
  assert.deepEqual(checklistJson(['--level', 'l2']), checklistJson(['--level', 'L2']));
  assert.deepEqual(checklistJson(['--level=L2']), checklistJson(['--level', 'L2']));
});

test('the counts the page states are those of the controls it lists', () => {
  const text = read(PAGE);
  const controls = parsePage(text).flatMap((l) => l.controls);
  const { levels } = loadChecklist();
  const count = (f) => controls.filter(f).length;
  const says = (re, what) => {
    const m = re.exec(text);
    assert.ok(m, `${PAGE} no longer says ${what}; update this test with its wording`);
    return Number(m[1]);
  };
  assert.equal(says(/^A checklist of the (\d+) controls of OASB-1\b/m, 'how many controls it lists'), controls.length);
  assert.equal(
    says(/for the (\d+) controls HackMyAgent maps a check to\./, 'how many controls have a command'),
    count((c) => c.command !== null),
  );
  // The Levels table has a row for each level, in order: the controls of the
  // level, and those a run at the level checks.
  const rows = [...text.matchAll(/^\| (L\d) \| (\w+) \| (\d+) \| (\d+) \|$/gm)].map((m) => [m[1], m[2], Number(m[3]), Number(m[4])]);
  assert.deepEqual(
    rows,
    levels.map((l) => [l.id, l.name, count((c) => c.level === l.id), count((c) => levelsUpTo({ levels }, l.id).includes(c.level))]),
    `${PAGE}: the Levels table`,
  );
  // The Verification list has a line for each kind, with its count.
  const kinds = [...text.matchAll(/^- \*\*(\w+)\*\*, (\d+) controls?:/gm)].map((m) => [m[1], Number(m[2])]);
  assert.deepEqual(
    kinds,
    ['automated', 'manual', 'forward'].map((kind) => [kind, count((c) => c.verification === kind)]),
    `${PAGE}: the Verification list`,
  );
  // The example under "The command" is the command of the control it names.
  const example = /For control (\d+\.\d+):\n\n```bash\n(.+)\n```/.exec(text);
  assert.ok(example, `${PAGE} gives no example command for a control; update this test`);
  assert.equal(example[2], controls.find((c) => c.id === example[1])?.command);
});

test('each command prints its control from a HackMyAgent run at the control\'s level, and only a control with a mapped check has one', () => {
  for (const c of checklistJson().controls) {
    if (c.checks.length === 0) {
      assert.equal(c.command, null, `${c.id} has no mapped check and a command`);
      continue;
    }
    assert.equal(
      c.command,
      `npx hackmyagent secure ./my-agent -b oasb-1 -l ${c.level} --format json | jq '.categories[].controls[] | select(.controlId == "${c.id}")'`,
    );
  }
});

test('an argument the command does not take, or a level other than L1, L2 and L3, exits 1 with the usage', () => {
  for (const args of [['--level', 'L4'], ['--level'], ['--level='], ['--bogus'], ['L1'], ['--version']]) {
    const r = checklist(args);
    assert.equal(r.status, 1, `checklist ${args.join(' ')}: ${r.stdout}`);
    assert.equal(r.stdout, '', `checklist ${args.join(' ')} printed to stdout`);
    const [why, usage] = r.stderr.split('\n');
    assert.match(why, /^oasb checklist: /, `checklist ${args.join(' ')}`);
    assert.equal(usage, CHECKLIST_USAGE, `checklist ${args.join(' ')}`);
  }
  assert.equal(checklist(['--level', 'L4']).stderr.split('\n')[0], 'oasb checklist: --level takes L1, L2 or L3, not "L4"');
  const r = checklist(['--help']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.split('\n')[0], CHECKLIST_USAGE);
});

test('no scenario file has the ID checklist, so the command hides none', () => {
  const ids = scenarioFiles().map((s) => s.id.toLowerCase());
  assert.ok(ids.length > 0, 'no scenario file was read');
  assert.ok(!ids.includes('checklist'));
});

// The page's first commands are `npx @opena2a/oasb checklist`, which need a
// published version that declares the oasb command. The version npm serves as
// latest, 0.4.0, declares no bin, so npx stops with "could not determine
// executable to run". Until a version with the command is on npm, the page
// says so above its first H2, says which release has it (the one CHANGELOG.md
// lists first, which is package.json's version), and gives the commands that
// print the checklist from a clone. When that release reaches npm, remove the
// note and this test.
test('above its first H2 the page says the package on npm has no oasb command yet, names the release that has it and gives clone commands that print the checklist', () => {
  const header = read(PAGE).split(/^## /m)[0];
  const flat = header.replace(/\s+/g, ' ');
  assert.match(header, /^npx @opena2a\/oasb checklist\b/m, `${PAGE}: the header does not show npx @opena2a/oasb checklist`);
  const note = flat.match(/The package npm serves as latest has no `oasb` command yet[^]*?from a clone[^:]*:/)?.[0];
  assert.ok(note, `above its first H2, ${PAGE} does not say that the package npm serves as latest has no oasb command yet`);
  assert.match(note, /`could not determine executable to run`/, 'the note does not quote the error npx stops with');
  assert.match(note, /the release that \[CHANGELOG\.md\]\(\.\.\/CHANGELOG\.md\) lists first/, 'the note does not name the release that has the command');
  const first = read('CHANGELOG.md').match(/^## (\d+\.\d+\.\d+)\b/m)?.[1];
  const pkg = JSON.parse(read('package.json'));
  assert.equal(first, pkg.version, 'the release CHANGELOG.md lists first is not the version package.json declares the oasb command in');
  assert.equal(pkg.bin?.oasb, 'bin/oasb.mjs', 'package.json does not name bin/oasb.mjs as the oasb command');
  assert.match(header, /^git clone https:\/\/github\.com\/opena2a-org\/oasb\.git$/m, `${PAGE}: the header has no clone command`);
  assert.match(header, /^cd oasb$/m, `${PAGE}: the header does not enter the clone`);
  // Each clone command that prints the checklist runs, from the checkout's
  // bin/oasb.mjs, and exits 0 with the controls of the level it names.
  const lines = [...header.matchAll(/^node bin\/oasb\.mjs checklist((?: --[\w=-]+(?: L\d)?)*)\s*(?:#.*)?$/gm)];
  assert.ok(lines.length > 0, `${PAGE}: the header gives no node bin/oasb.mjs checklist command`);
  const { levels } = loadChecklist();
  for (const [line, flags] of lines) {
    const args = flags.trim().split(/\s+/).filter(Boolean);
    const r = checklist(args);
    assert.equal(r.status, 0, `${line}: ${r.stderr}`);
    if (!args.includes('--level')) continue;
    const level = args[args.indexOf('--level') + 1];
    assert.match(r.stdout, new RegExp(`^OASB-1 checklist: \\d+ controls of OASB-1 \\S+, level ${level}$`, 'm'), line);
    assert.deepEqual(checklistJson(args).levels.map((l) => l.id), levelsUpTo({ levels }, level), line);
  }
});

test('the README links the page above its first H2, in a sentence that says who it is for, and names the command', () => {
  const readme = read('README.md');
  assert.match(readme, /`npx @opena2a\/oasb checklist`/, 'the README does not name npx @opena2a/oasb checklist');
  // The first screen is what stands above the first H2: the link is there,
  // in prose and not in a code block, and its sentence opens with the reader
  // the page is for.
  const first = readme.split(/^## /m)[0].replace(/^(```|~~~)[^]*?^\1.*$/gm, '');
  const link = '[OASB-1 checklist](docs/oasb-1-checklist.md)';
  assert.ok(first.includes(link), 'the README does not link docs/oasb-1-checklist.md above its first H2');
  const sentence = first.split(/\.\s+/).find((s) => s.includes(link));
  assert.match(sentence, /^For a security team that /, `the sentence that links the page does not open with who the page is for: ${sentence}`);
});

test('the committed page is, byte for byte, the page scripts/checklist-page.mjs writes from the list', () => {
  assert.equal(WRITTEN_PAGE, PAGE);
  assert.equal(CONTROLS, 'bin/oasb-1-checklist.json');
  // The list the script reads is the one the command prints.
  const list = readChecklist(repo);
  assert.deepEqual(list, loadChecklist());
  const written = Buffer.from(checklistPage(list), 'utf8');
  const committed = readFileSync(join(repo, PAGE));
  assert.ok(
    written.equals(committed),
    `${PAGE} is not the page scripts/checklist-page.mjs writes from ${CONTROLS}: run npm run checklist:page and commit the page`,
  );
  // The count the page states is the count of controls in the list.
  const stated = Number(/^A checklist of the (\d+) controls of OASB-1\b/m.exec(committed.toString('utf8'))?.[1]);
  assert.equal(stated, list.controls.length);
  assert.equal(JSON.parse(read('package.json')).scripts['checklist:page'], 'node scripts/checklist-page.mjs');
});

/** Runs `node scripts/checklist-page.mjs <args>`. */
function writePage(args) {
  return spawnSync(process.execPath, [join(repo, 'scripts', 'checklist-page.mjs'), ...args], { encoding: 'utf8' });
}

test('a control added to the list fails the page check until the script writes the page again', () => {
  // A made-up control, added to a copy of the list in a temporary directory
  // that holds the committed page.
  const made = {
    id: '99.1',
    name: 'Made-up Control',
    level: 'L2',
    category: 'Made-up Category',
    requirement: 'A made-up agent MUST satisfy a made-up requirement.',
    question: 'Does the made-up agent satisfy the made-up requirement?',
    steps: ['Read the made-up requirement', 'Check the made-up agent against it'],
    verification: 'manual',
    checks: [],
  };
  const list = loadChecklist();
  const longer = { ...list, controls: [...list.controls, made] };
  const committed = read(PAGE);
  // In memory: the page of the longer list is not the committed page.
  assert.notEqual(checklistPage(longer), committed, 'the page of a list with one more control is the committed page');
  const root = mkdtempSync(join(tmpdir(), 'oasb-checklist-page-'));
  try {
    mkdirSync(join(root, 'bin'));
    mkdirSync(join(root, 'docs'));
    writeFileSync(join(root, CONTROLS), `${JSON.stringify(list, null, 2)}\n`);
    writeFileSync(join(root, PAGE), committed);
    // The committed page is the page of the list as it is.
    let r = writePage(['--check', root]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, `${PAGE} is the page of the ${list.controls.length} controls of ${CONTROLS}\n`);
    // With the control added it is not, and the check writes nothing.
    writeFileSync(join(root, CONTROLS), `${JSON.stringify(longer, null, 2)}\n`);
    r = writePage(['--check', root]);
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stderr, new RegExp(`^FAIL docs/oasb-1-checklist\\.md is not the page of the ${longer.controls.length} controls of `));
    assert.equal(readFileSync(join(root, PAGE), 'utf8'), committed, '--check wrote the page');
    // The script writes the page of the longer list: the control is on it,
    // under its level, and the count is that of the longer list.
    r = writePage([root]);
    assert.equal(r.status, 0, r.stderr);
    const page = readFileSync(join(root, PAGE), 'utf8');
    assert.equal(page, checklistPage(longer));
    assert.match(page, new RegExp(`^A checklist of the ${longer.controls.length} controls of OASB-1\\b`, 'm'));
    const levels = parsePage(page);
    assert.deepEqual(differences(levels, checklistAt(longer, 'L3').controls, { what: 'the longer list' }), []);
    const last = levels.find((l) => l.id === made.level).controls.at(-1);
    assert.equal(last.id, made.id);
    assert.equal(last.question, made.question);
    assert.deepEqual(last.steps, made.steps);
    assert.equal(writePage(['--check', root]).status, 0);
    // A page that is missing is not the page the script writes, and a list
    // that cannot be read fails with the file's name.
    rmSync(join(root, PAGE));
    assert.equal(writePage(['--check', root]).status, 1);
    rmSync(join(root, CONTROLS));
    r = writePage([root]);
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stderr, /^FAIL bin\/oasb-1-checklist\.json: /);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  // The committed page of the repository is as it was.
  assert.equal(read(PAGE), committed);
  // An argument the script does not take exits 1 with the usage; --help prints it.
  for (const args of [['--bogus'], ['a', 'b']]) {
    const r = writePage(args);
    assert.equal(r.status, 1, args.join(' '));
    assert.match(r.stderr, /^usage: node scripts\/checklist-page\.mjs /, args.join(' '));
  }
  const help = writePage(['--help']);
  assert.equal(help.status, 0, help.stderr);
  assert.equal(help.stdout, `${PAGE_USAGE}\n`);
});

test('the command prints each control id of the list once, as text and as JSON, and at a level the ids of that level and of the levels below it', () => {
  const list = loadChecklist();
  /** The ids the text output heads a control with, in the order printed. */
  const printed = (text) => [...text.matchAll(/^(\d+\.\d+) \S/gm)].map((m) => m[1]);
  for (const args of [[], ...list.levels.map((l) => ['--level', l.id])]) {
    const levels = args.length ? levelsUpTo(list, args[1]) : list.levels.map((l) => l.id);
    // The ids of the list at those levels, level by level, as the command orders them.
    const ids = levels.flatMap((level) => list.controls.filter((c) => c.level === level).map((c) => c.id));
    assert.ok(ids.length > 0, `the list has no control at ${levels.join(', ')}`);
    const r = checklist(args);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(printed(r.stdout), ids, `checklist ${args.join(' ')}`);
    const json = checklist([...args, '--json']);
    assert.equal(json.status, 0, json.stderr);
    assert.deepEqual(JSON.parse(json.stdout).controls.map((c) => c.id), ids, `checklist ${args.join(' ')} --json`);
  }
  // Without a level the ids are all those of the list, each once.
  const all = printed(checklist().stdout);
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([...all].sort(), list.controls.map((c) => c.id).sort());
});
