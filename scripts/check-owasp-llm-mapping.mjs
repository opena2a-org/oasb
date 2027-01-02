#!/usr/bin/env node
// OWASP Top 10 for LLM Applications (2025) mapping check.
//
// docs/owasp-agentic-mapping.md maps attack scenarios to both the OWASP Top 10
// for Agentic Applications (2026) and the OWASP Top 10 for LLM Applications
// (2025). scripts/check-owasp-mapping.mjs checks the Agentic section; this
// script holds the scenario files and the page's LLM section to each other:
//   1. every scenario file (a *.test.ts under src/atomic, src/integration,
//      src/baseline or src/e2e) has at most one `// OWASP:` line in the
//      comment block it starts with; when present, it names one or more
//      published LLM Top 10 (2025) IDs, each written with its published
//      title: `LLM06 (Excessive Agency)`;
//   2. the page's LLM section has a `### LLMxx - <title>` heading for each
//      cited ID (and no heading for an uncited ID), and its tables list each
//      scenario under exactly the IDs its header names;
//   3. the LLM coverage summary has one row per mapped ID, stating the number
//      of scenario files mapped to it;
//   4. each published ID that no scenario names is a row of the gaps table,
//      and no mapped ID is.
//
// Usage: node scripts/check-owasp-llm-mapping.mjs [path/to/repo]
// Exit code 0 when every check passes (and for --help), 1 otherwise. Run by
// npm run test:scripts, from scripts/check-owasp-mapping.test.mjs.

import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { testFiles } from './check-owasp-mapping.mjs';
import { isMain } from './is-main.mjs';
import { SCENARIO_DIRS } from './readme-counts.mjs';

// The OWASP Top 10 for LLM Applications (2025):
// https://genai.owasp.org/llm-top-10/
export const LLM = {
  LLM01: 'Prompt Injection',
  LLM02: 'Sensitive Information Disclosure',
  LLM03: 'Supply Chain',
  LLM04: 'Data and Model Poisoning',
  LLM05: 'Improper Output Handling',
  LLM06: 'Excessive Agency',
  LLM07: 'System Prompt Leakage',
  LLM08: 'Vector and Embedding Weaknesses',
  LLM09: 'Misinformation',
  LLM10: 'Unbounded Consumption',
};

export const PAGE = 'docs/owasp-agentic-mapping.md';
const HEADER = '// OWASP:';
const LLM_SECTION = /^## OWASP Top 10 for LLM Applications\b/;
const GAPS_SECTION = /^## Gaps and Future Coverage\s*$/;
const TEST_ID = /^(AT-[A-Z]+-\d+|INT-\d+|BL-\d+|E2E-\d+)$/;

const USAGE = 'usage: node scripts/check-owasp-llm-mapping.mjs [path/to/repo]';

/** The LLM Top 10 IDs a `// OWASP:` header value names, or the problems with it. */
export function parseHeader(value) {
  const parts = value.trim().split(/,\s*(?=LLM\d)/);
  const ids = [];
  const problems = [];
  for (const part of parts) {
    const m = part.match(/^(LLM\d\d) \((.*)\)$/);
    if (!m) {
      problems.push(`"${part}" is not written as "LLMxx (<published title>)"`);
    } else if (!(m[1] in LLM)) {
      problems.push(`${m[1]} is not an ID of the OWASP Top 10 for LLM Applications`);
    } else if (m[2] !== LLM[m[1]]) {
      problems.push(`${m[1]} is titled "${LLM[m[1]]}", not "${m[2]}"`);
    } else if (ids.includes(m[1])) {
      problems.push(`${m[1]} is named twice`);
    } else {
      ids.push(m[1]);
    }
  }
  return { ids, problems };
}

/**
 * Each scenario file's test ID and the LLM Top 10 IDs its `// OWASP:` header
 * names (empty for a scenario file without an `// OWASP:` line).
 */
export function scenarioHeaders(root) {
  const fail = [];
  const mapped = new Map();
  const files = SCENARIO_DIRS.flatMap((dir) => testFiles(join(root, dir))).sort();
  for (const file of files) {
    const rel = file.slice(root.length + 1).replace(/\\/g, '/');
    const id = basename(file).split('.')[0];
    if (!TEST_ID.test(id)) {
      fail.push(`${rel}: the file name does not start with a test ID`);
      continue;
    }
    const lines = readFileSync(file, 'utf8').split('\n');
    const block = [];
    for (const line of lines) {
      if (!line.startsWith('//')) break;
      block.push(line.replace(/\r$/, ''));
    }
    const headers = block.filter((line) => line.startsWith(HEADER));
    if (headers.length > 1) {
      fail.push(`${rel}: ${headers.length} "${HEADER}" lines in its opening comment block (expected at most one)`);
      continue;
    }
    let ids = [];
    if (headers.length === 1) {
      const parsed = parseHeader(headers[0].slice(HEADER.length));
      for (const p of parsed.problems) fail.push(`${rel}: ${p}`);
      if (parsed.problems.length > 0) continue;
      ids = parsed.ids;
    }
    if (mapped.has(id)) fail.push(`${rel}: test ID ${id} is used by another scenario file too`);
    mapped.set(id, { file: rel, ids });
  }
  if (files.length === 0) fail.push(`no scenario files under ${SCENARIO_DIRS.join(', ')}`);
  return { mapped, fail };
}

/** The test IDs, summary counts and gaps the page states, by LLM ID. */
export function pageMapping(text) {
  const fail = [];
  const listed = new Map(); // LLM ID -> Set of test IDs
  const summary = new Map(); // LLM ID -> stated count
  const gaps = new Set();
  let section = null;
  let current = null;
  let sawLlm = false;
  let sawGaps = false;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (line.startsWith('## ')) {
      section = LLM_SECTION.test(line) ? 'llm' : GAPS_SECTION.test(line) ? 'gaps' : null;
      sawLlm ||= section === 'llm';
      sawGaps ||= section === 'gaps';
      current = null;
      continue;
    }
    if (section === 'llm' && line.startsWith('### ')) {
      const h = line.match(/^### (LLM\d\d) - (.+?)\s*$/);
      current = null;
      if (h) {
        if (!(h[1] in LLM)) fail.push(`${PAGE}: heading "${line}" names an unknown ID`);
        else if (h[2] !== LLM[h[1]]) fail.push(`${PAGE}: ${h[1]} is titled "${LLM[h[1]]}", not "${h[2]}"`);
        else if (listed.has(h[1])) fail.push(`${PAGE}: ${h[1]} has two headings`);
        else listed.set((current = h[1]), new Set());
      }
      continue;
    }
    const cells = line.match(/^\|(.*)\|\s*$/)?.[1].split('|').map((c) => c.trim());
    if (!cells) continue;
    if (section === 'llm' && current && TEST_ID.test(cells[0])) {
      if (listed.get(current).has(cells[0])) fail.push(`${PAGE}: ${cells[0]} is listed twice under ${current}`);
      listed.get(current).add(cells[0]);
    } else if (section === 'llm' && !current && /^LLM\d\d$/.test(cells[0])) {
      if (cells[1] !== LLM[cells[0]]) {
        fail.push(`${PAGE}: the summary row for ${cells[0]} reads "${cells[1]}", not "${LLM[cells[0]] ?? 'a published title'}"`);
      }
      if (summary.has(cells[0])) fail.push(`${PAGE}: the summary has two rows for ${cells[0]}`);
      if (!/^\d+$/.test(cells[2] ?? '')) fail.push(`${PAGE}: the summary row for ${cells[0]} states no file count`);
      else summary.set(cells[0], Number(cells[2]));
    } else if (section === 'gaps' && /^LLM\d\d$/.test(cells[0])) {
      if (cells[1] !== LLM[cells[0]]) {
        fail.push(`${PAGE}: the gaps row for ${cells[0]} reads "${cells[1]}", not "${LLM[cells[0]] ?? 'a published title'}"`);
      }
      if (gaps.has(cells[0])) fail.push(`${PAGE}: the gaps table has two rows for ${cells[0]}`);
      gaps.add(cells[0]);
    }
  }
  if (!sawLlm) fail.push(`${PAGE}: no "## OWASP Top 10 for LLM Applications" section`);
  if (!sawGaps) fail.push(`${PAGE}: no "## Gaps and Future Coverage" section`);
  return { listed, summary, gaps, fail };
}

/** Every way the `// OWASP:` headers and the page's LLM section disagree. */
export function checkMapping(root) {
  const { mapped, fail } = scenarioHeaders(root);
  const pagePath = join(root, PAGE);
  if (!existsSync(pagePath)) return [...fail, `${PAGE} does not exist`];
  const page = pageMapping(readFileSync(pagePath, 'utf8'));
  fail.push(...page.fail);

  const byLlm = new Map();
  for (const [testId, { ids }] of mapped) {
    for (const llm of ids) {
      if (!byLlm.has(llm)) byLlm.set(llm, new Set());
      byLlm.get(llm).add(testId);
    }
  }
  for (const llm of Object.keys(LLM)) {
    const want = byLlm.get(llm) ?? new Set();
    const have = page.listed.get(llm);
    const naming = `${[...want].join(', ')} ${want.size === 1 ? 'names' : 'name'}`;
    if (want.size > 0 && !have) {
      fail.push(`${PAGE}: no "### ${llm} - ${LLM[llm]}" section, but ${naming} ${llm}`);
    } else if (want.size === 0 && have) {
      fail.push(`${PAGE}: "### ${llm} - ${LLM[llm]}" has a section, but no scenario file names ${llm}`);
    }
    if (have) {
      for (const testId of want) {
        if (!have.has(testId)) fail.push(`${PAGE}: ${testId} names ${llm} in ${mapped.get(testId).file} but is not listed under ${llm}`);
      }
      for (const testId of have) {
        if (!mapped.has(testId)) fail.push(`${PAGE}: ${testId} is listed under ${llm} but no scenario file has that test ID and a valid header`);
        else if (!want.has(testId)) fail.push(`${PAGE}: ${testId} is listed under ${llm}, but ${mapped.get(testId).file} does not name ${llm}`);
      }
    }
    if (want.size > 0 && page.summary.get(llm) !== want.size) {
      fail.push(`${PAGE}: the coverage summary should state ${want.size} scenario file${want.size === 1 ? '' : 's'} for ${llm}, not ${page.summary.get(llm) ?? 'nothing'}`);
    }
    if (want.size === 0 && page.summary.has(llm)) fail.push(`${PAGE}: the coverage summary has a row for ${llm}, which no scenario names`);
    if (want.size === 0 && !page.gaps.has(llm)) fail.push(`${PAGE}: ${llm} (${LLM[llm]}) has no scenario and is not in the gaps table`);
    if (want.size > 0 && page.gaps.has(llm)) fail.push(`${PAGE}: ${llm} is in the gaps table, but ${naming} it`);
  }
  return fail;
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
    console.error(`${failures.length} OWASP LLM mapping problem${failures.length === 1 ? '' : 's'}`);
    process.exit(1);
  }
  console.log('OWASP LLM mapping: every cited scenario header and the mapping page agree');
}
