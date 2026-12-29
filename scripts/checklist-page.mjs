#!/usr/bin/env node
// Writes docs/oasb-1-checklist.md, the OASB-1 checklist as a page, from
// bin/oasb-1-checklist.json, the benchmark's list of the OASB-1 controls.
//
// The list is the file the checklist command (bin/checklist.mjs) prints, and
// the only source of the page: the counts the page states, its Levels table,
// its Verification list and the section of each control are written from the
// list, with the functions the command prints a control with. A control added
// to the list, or a text changed in it, reaches the page when this script is
// run again, and scripts/oasb-1-checklist.test.mjs fails until it is: it
// compares the committed page byte for byte with what checklistPage() returns
// for the list.
//
// With --check the script writes nothing, and says whether the page is the
// one it would write.
//
// Usage: node scripts/checklist-page.mjs [--check] [path/to/repo]
// Exit code 0 when the page was written, or with --check when the page is
// the one the script writes (and for --help); 1 when the list could not be
// read, or with --check when the page differs or is missing.
// `npm run checklist:page` runs it.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGENT_DIR, checklistAt, commandNote, levelHeading, levelsUpTo } from '../bin/checklist.mjs';
import { isMain } from './is-main.mjs';

/** The benchmark's list of the OASB-1 controls, which the page is written from. */
export const CONTROLS = 'bin/oasb-1-checklist.json';

/** The page the script writes. */
export const PAGE = 'docs/oasb-1-checklist.md';

export const USAGE = 'usage: node scripts/checklist-page.mjs [--check] [path/to/repo]';

/** The control whose command the page shows as its example, when the list has it with a command. */
const EXAMPLE = '5.1';

/** What the Verification list says of each kind of verification, in its order. */
const KINDS = [
  ['automated', 'the HackMyAgent checks mapped to the control settle it.'],
  ['manual', 'a person confirms it.'],
  [
    'forward',
    'a person confirms it, and the requirement is ahead of current practice: no artifact convention exists yet for a scanner to confirm it.',
  ],
];

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "A", "A and B" or "A, B and C". */
const series = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

/** The lines of the section of `control`, a control of checklistAt() with its command. */
function controlLines(control) {
  const lines = [
    `### ${control.id} ${control.name}`,
    '',
    `**Category:** ${control.category}. **Verification:** ${control.verification}.`,
    '',
    `**Requirement:** ${control.requirement}`,
    '',
    `**Ask the vendor:** ${control.question}`,
    '',
    '**How to verify:**',
    '',
    ...control.steps.map((step, i) => `${i + 1}. ${step}`),
    '',
    `**Command:** ${commandNote(control)}`,
    '',
  ];
  if (control.command) lines.push('```bash', control.command, '```', '');
  return lines;
}

/**
 * The page for `checklist`, the list as bin/oasb-1-checklist.json holds it:
 * the text of docs/oasb-1-checklist.md, which ends with a line feed.
 */
export function checklistPage(checklist) {
  const ids = checklist.levels.map((l) => l.id);
  const { controls } = checklistAt(checklist, ids[ids.length - 1]);
  const count = (f) => controls.filter(f).length;
  const lowest = ids[0];
  const withCommand = controls.filter((c) => c.command);
  const example = withCommand.find((c) => c.id === EXAMPLE) ?? withCommand[0];
  const lines = [
    '# OASB-1 checklist',
    '',
    `A checklist of the ${plural(controls.length, 'control')} of ${checklist.standard}, the ${checklist.title}, version ${checklist.version}, for a security team that assesses an AI agent: one it runs, or one a vendor supplies. The controls are listed by level, and each gives:`,
    '',
    '- the requirement, as the control states it;',
    '- a question to ask the vendor;',
    '- the steps that verify it;',
    `- the command that checks it, for the ${plural(withCommand.length, 'control')} HackMyAgent maps a check to.`,
    '',
    `The specification is published at [${checklist.spec.replace(/^https?:\/\//, '')}](${checklist.spec}). The same checklist prints in a terminal:`,
    '',
    '```bash',
    `npx @opena2a/oasb checklist              # every control, levels ${series(ids)}`,
    `npx @opena2a/oasb checklist --level ${lowest}   # the controls a run at ${lowest} checks`,
    'npx @opena2a/oasb checklist --json       # the list as JSON',
    '```',
    '',
    'The package npm serves as latest has no `oasb` command yet, so `npx` stops there with `could not determine executable to run`; the command is in the release that [CHANGELOG.md](../CHANGELOG.md) lists first. Until npm serves that release, the same commands run from a clone, with `node bin/oasb.mjs` in place of `npx @opena2a/oasb` and without `npm ci`:',
    '',
    '```bash',
    'git clone https://github.com/opena2a-org/oasb.git',
    'cd oasb',
    `node bin/oasb.mjs checklist --level ${lowest}   # the controls a run at ${lowest} checks`,
    '```',
    '',
    '## Levels',
    '',
    `A level adds its controls to those of the levels below it: a HackMyAgent run at ${ids[1] ?? lowest} checks the controls of ${ids.slice(0, 2).join(' and of ')}.`,
    '',
    '| Level | Name | Controls of the level | Controls a run at the level checks |',
    '|---|---|---|---|',
    ...checklist.levels.map((level) => {
      const upTo = levelsUpTo(checklist, level.id);
      return `| ${level.id} | ${level.name} | ${count((c) => c.level === level.id)} | ${count((c) => upTo.includes(c.level))} |`;
    }),
    '',
    '## Verification',
    '',
    'Each control names how it is verified:',
    '',
    ...KINDS.map(([kind, what]) => `- **${kind}**, ${plural(count((c) => c.verification === kind), 'control')}: ${what}`),
    '',
    'A check mapped to a manual or forward control can fail it but not pass it.',
    '',
    '## The command',
    '',
  ];
  const about =
    `The command of a control runs HackMyAgent at the control's level on the directory that holds the agent's code and configuration, \`${AGENT_DIR}\` below, ` +
    'and prints the control from the JSON report with its status: `passed`, `failed`, `not-applicable`, or `unverified` when no check produced a result for it. ' +
    'The command needs Node.js and jq.';
  if (example) {
    lines.push(
      `${about} For control ${example.id}:`,
      '',
      '```bash',
      example.command,
      '```',
      '',
      `Without jq, \`npx hackmyagent secure ${AGENT_DIR} -b oasb-1 -l ${example.level}\` prints the rating and lists each failed control. HackMyAgent reports a control it maps no check to as unverified: a person confirms it with its steps.`,
    );
  } else {
    lines.push(`${about} HackMyAgent reports a control it maps no check to as unverified: a person confirms it with its steps.`);
  }
  lines.push(
    '',
    '## Source',
    '',
    `The controls are the benchmark's own list, the file \`${CONTROLS}\` of its repository. ` +
      `Their levels, categories, requirements, verification and mapped checks were taken from the OASB-1 catalogue in ${checklist.source} and equal it today. ` +
      "The steps of a control are the catalogue's audit steps for it, with sub-steps joined into their step and commands set as code, less the steps that run HackMyAgent, whose place the command takes, and less the example search patterns and injection payloads of controls 3.1, 5.1 and 5.5. " +
      'The questions are written for this checklist. ' +
      'This page is written from the list, not by hand: `npm run checklist:page`, run in a clone, writes it again after a change to the list. ' +
      '`npm run check:drift`, run in a clone, reports where the catalogue of a hackmyagent release differs from the list, as drift of that release: a difference changes neither the list nor this page.',
    '',
  );
  for (const level of checklist.levels) {
    lines.push(`## ${levelHeading(level, controls)}`, '');
    for (const control of controls.filter((c) => c.level === level.id)) lines.push(...controlLines(control));
  }
  // The last line pushed is the empty one that ends the last section.
  return lines.join('\n');
}

/** The list of the repository at `root`. Throws when it cannot be read or holds no levels or controls. */
export function readChecklist(root) {
  const checklist = JSON.parse(readFileSync(join(root, CONTROLS), 'utf8'));
  if (!Array.isArray(checklist?.levels) || !Array.isArray(checklist?.controls)) {
    throw new Error('it has no list of levels or no list of controls');
  }
  return checklist;
}

/** Runs the script with the command-line arguments `args`, and returns its exit code. */
export function main(args) {
  let check = false;
  const paths = [];
  for (const arg of args) {
    if (arg === '--help' || arg === '-h') {
      console.log(USAGE);
      return 0;
    }
    if (arg === '--check') {
      check = true;
    } else if (arg.startsWith('-') || paths.length > 0) {
      console.error(USAGE);
      return 1;
    } else {
      paths.push(arg);
    }
  }
  const root = resolve(paths[0] ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
  let checklist;
  try {
    checklist = readChecklist(root);
  } catch (err) {
    console.error(`FAIL ${CONTROLS}: ${err.message}`);
    return 1;
  }
  const page = checklistPage(checklist);
  const written = `the ${plural(checklist.controls.length, 'control')} of ${CONTROLS}`;
  if (!check) {
    writeFileSync(join(root, PAGE), page);
    console.log(`Wrote ${PAGE}: ${written}`);
    return 0;
  }
  let committed = null;
  try {
    committed = readFileSync(join(root, PAGE), 'utf8');
  } catch {
    // A page that cannot be read is not the page the script writes.
  }
  if (committed === page) {
    console.log(`${PAGE} is the page of ${written}`);
    return 0;
  }
  console.error(`FAIL ${PAGE} is not the page of ${written}: run \`npm run checklist:page\` and commit the page it writes`);
  return 1;
}

if (isMain(import.meta.url)) process.exitCode = main(process.argv.slice(2));
