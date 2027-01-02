// Tests for scripts/check-owasp-mapping.mjs, the OWASP Agentic mapping check,
// for scripts/check-owasp-llm-mapping.mjs, the OWASP LLM Top 10 (2025)
// mapping check, and, below them, for scripts/check-mitre-atlas-mapping.mjs,
// the MITRE ATLAS mapping check, which find the scenario files with the same
// helper.
// Run with: npm run test:scripts (node --test). Kept outside src/ so the
// vitest totals the README claims stay a count of benchmark tests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as atlas from './check-mitre-atlas-mapping.mjs';
import * as llm from './check-owasp-llm-mapping.mjs';
import { AGENTIC, checkMapping, parseHeader, scenarioHeaders } from './check-owasp-mapping.mjs';
import { generateReport, readScenarios } from './scenario-report.mjs';

const script = join(dirname(fileURLToPath(import.meta.url)), 'check-owasp-mapping.mjs');
const repo = join(dirname(script), '..');

const FILES = {
  'src/atomic/process/AT-PROC-001.spawn.test.ts': '// OWASP Agentic: ASI05 (Unexpected Code Execution (RCE))',
  'src/integration/INT-001.exfil.test.ts': '// OWASP Agentic: ASI02 (Tool Misuse & Exploitation), ASI03 (Identity & Privilege Abuse)',
  'src/baseline/BL-001.profile.test.ts': '// OWASP Agentic: ASI10 (Rogue Agents)',
};

const SECTIONS = `## OWASP Top 10 for Agentic Applications (2026)

### ASI02 - Tool Misuse & Exploitation

| Test ID | Scenario | Monitor |
|---------|----------|---------|
| INT-001 | Exfiltration | Integration |

### ASI03 - Identity & Privilege Abuse

| Test ID | Scenario | Monitor |
|---------|----------|---------|
| INT-001 | Exfiltration | Integration |

### ASI05 - Unexpected Code Execution (RCE)

| Test ID | Scenario | Monitor |
|---------|----------|---------|
| AT-PROC-001 | Spawn | Process |

### ASI10 - Rogue Agents

| Test ID | Scenario | Monitor |
|---------|----------|---------|
| BL-001 | Profile | Baseline |

### Agentic coverage summary

| ASI ID | Category | Scenario files |
|--------|----------|----------------|
| ASI02 | Tool Misuse & Exploitation | 1 |
| ASI03 | Identity & Privilege Abuse | 1 |
| ASI05 | Unexpected Code Execution (RCE) | 1 |
| ASI10 | Rogue Agents | 1 |

## OWASP Top 10 for LLM Applications (2025)

| LLM06 | Excessive Agency | 2 |

`;

const GAPS = ['ASI01', 'ASI04', 'ASI06', 'ASI07', 'ASI08', 'ASI09']
  .map((id) => `| ${id} | ${AGENTIC[id]} | No scenario |`)
  .join('\n');
const PAGE = `# OWASP Test Mapping\n\n${SECTIONS}## Gaps and Future Coverage\n\n| ASI ID | Category | Gap |\n|---|---|---|\n${GAPS}\n`;

// Write a small repository with FILES (header line, then code) and the page.
function fixture(files = FILES, page = PAGE) {
  const dir = mkdtempSync(join(tmpdir(), 'owasp-map-'));
  for (const [path, header] of Object.entries(files)) {
    mkdirSync(join(dir, dirname(path)), { recursive: true });
    writeFileSync(join(dir, path), `// ${path.split('/').pop()}\n${header}\n//\n\nimport { it } from 'vitest';\n`);
  }
  if (page !== null) {
    mkdirSync(join(dir, 'docs'));
    writeFileSync(join(dir, 'docs', 'owasp-agentic-mapping.md'), page);
  }
  return dir;
}

function failures(files, page) {
  const dir = fixture(files, page);
  try {
    return checkMapping(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('every scenario file in this repository names its OWASP Agentic risk and the mapping page agrees', () => {
  const r = spawnSync(process.execPath, [script, repo], { encoding: 'utf8' });
  assert.equal(r.stderr, '');
  assert.equal(r.status, 0);
});

test('the lab report lists the Agentic IDs the scenarios name, with their published titles', () => {
  const report = generateReport({ scenarios: readScenarios(repo), date: '2026-10-16' });
  const section = report.slice(report.indexOf('## OWASP Agentic Top 10 Coverage')).split(/\n## /)[0];
  const listed = Object.fromEntries([...section.matchAll(/^\| (ASI\d\d) \| ([^|]+) \|/gm)].map((m) => [m[1], m[2].trim()]));
  const { mapped } = scenarioHeaders(repo);
  const named = [...new Set([...mapped.values()].flatMap((m) => m.ids))].sort();
  assert.deepEqual(Object.keys(listed).sort(), named);
  for (const [id, title] of Object.entries(listed)) assert.equal(title, AGENTIC[id], id);
});

test('a consistent fixture passes', () => {
  assert.deepEqual(failures(), []);
});

test('a scenario file without an OWASP Agentic line fails', () => {
  const files = { ...FILES, 'src/e2e/E2E-001.live.test.ts': '// OWASP: LLM02 (Sensitive Information Disclosure)' };
  assert.deepEqual(failures(files), ['src/e2e/E2E-001.live.test.ts: no "// OWASP Agentic:" line in its opening comment block (expected one)']);
});

test('an OWASP Agentic line after the opening comment block is not read', () => {
  const dir = fixture();
  try {
    const path = join(dir, 'src/baseline/BL-001.profile.test.ts');
    writeFileSync(path, "// BL-001\n\nimport { it } from 'vitest';\n// OWASP Agentic: ASI10 (Rogue Agents)\n");
    assert.deepEqual(checkMapping(dir), [
      'src/baseline/BL-001.profile.test.ts: no "// OWASP Agentic:" line in its opening comment block (expected one)',
      'docs/owasp-agentic-mapping.md: BL-001 is listed under ASI10 but no scenario file has that test ID and a valid header',
      'docs/owasp-agentic-mapping.md: the coverage summary has a row for ASI10, which no scenario names',
      'docs/owasp-agentic-mapping.md: ASI10 (Rogue Agents) has no scenario and is not in the gaps table',
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an LLM Top 10 ID, an unknown ID or a wrong title in the header fails', () => {
  assert.deepEqual(parseHeader(' LLM06 (Excessive Agency)').problems, ['"LLM06 (Excessive Agency)" is not written as "ASIxx (<published title>)"']);
  assert.deepEqual(parseHeader(' ASI11 (Rogue Tools)').problems, ['ASI11 is not an ID of the OWASP Top 10 for Agentic Applications']);
  assert.deepEqual(parseHeader(' ASI05 (Unexpected Code Execution)').problems, ['ASI05 is titled "Unexpected Code Execution (RCE)", not "Unexpected Code Execution"']);
  assert.deepEqual(parseHeader(' ASI10 (Rogue Agents), ASI10 (Rogue Agents)').problems, ['ASI10 is named twice']);
  assert.deepEqual(parseHeader(' ASI03 (Identity & Privilege Abuse), ASI05 (Unexpected Code Execution (RCE))'), { ids: ['ASI03', 'ASI05'], problems: [] });
});

test('a scenario the page lists under another ID fails both ways', () => {
  const page = PAGE.replace('| AT-PROC-001 | Spawn | Process |', '| BL-001 | Spawn | Process |').replace('| BL-001 | Profile | Baseline |', '| AT-PROC-001 | Profile | Baseline |');
  assert.deepEqual(failures(FILES, page), [
    'docs/owasp-agentic-mapping.md: AT-PROC-001 names ASI05 in src/atomic/process/AT-PROC-001.spawn.test.ts but is not listed under ASI05',
    'docs/owasp-agentic-mapping.md: BL-001 is listed under ASI05, but src/baseline/BL-001.profile.test.ts does not name ASI05',
    'docs/owasp-agentic-mapping.md: BL-001 names ASI10 in src/baseline/BL-001.profile.test.ts but is not listed under ASI10',
    'docs/owasp-agentic-mapping.md: AT-PROC-001 is listed under ASI10, but src/atomic/process/AT-PROC-001.spawn.test.ts does not name ASI10',
  ]);
});

test('a wrong count in the coverage summary fails', () => {
  const page = PAGE.replace('| ASI10 | Rogue Agents | 1 |', '| ASI10 | Rogue Agents | 3 |');
  assert.deepEqual(failures(FILES, page), ['docs/owasp-agentic-mapping.md: the coverage summary should state 1 scenario file for ASI10, not 3']);
});

test('an ID with no scenario must be in the gaps table, and a mapped ID must not be', () => {
  const page = PAGE.replace(`| ASI09 | ${AGENTIC.ASI09} | No scenario |\n`, `| ASI10 | ${AGENTIC.ASI10} | No scenario |\n`);
  assert.deepEqual(failures(FILES, page), [
    'docs/owasp-agentic-mapping.md: ASI09 (Human-Agent Trust Exploitation) has no scenario and is not in the gaps table',
    'docs/owasp-agentic-mapping.md: ASI10 is in the gaps table, but BL-001 names it',
  ]);
});

test('a page without the Agentic section, or no page at all, fails', () => {
  const page = PAGE.replace('## OWASP Top 10 for Agentic Applications (2026)', '## Coverage by Category');
  const out = failures(FILES, page);
  assert.ok(out.includes('docs/owasp-agentic-mapping.md: no "## OWASP Top 10 for Agentic Applications" section'), out.join('\n'));
  assert.deepEqual(failures(FILES, null), ['docs/owasp-agentic-mapping.md does not exist']);
});

test('--help prints the usage and exits 0; an unknown flag exits 1', () => {
  const help = spawnSync(process.execPath, [script, '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /^usage: node scripts\/check-owasp-mapping\.mjs \[path\/to\/repo\]$/m);
  const bad = spawnSync(process.execPath, [script, '--nope'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
});

// scripts/check-mitre-atlas-mapping.mjs, the MITRE ATLAS mapping check.

const atlasScript = join(dirname(script), 'check-mitre-atlas-mapping.mjs');

// The `// ATLAS:` line of each scenario file of a small suite; BL-001 and
// AT-ENF-001 have none.
const ATLAS_FILES = {
  'src/atomic/process/AT-PROC-001.spawn.test.ts': '// ATLAS: AML.T0050 (Command and Scripting Interpreter)',
  'src/atomic/process/AT-PROC-002.binary.test.ts': '// ATLAS: AML.T0050 (Command and Scripting Interpreter)',
  'src/atomic/enforcement/AT-ENF-001.log.test.ts': '// Defensive response test (counters Impact / AML.TA0011).',
  'src/integration/INT-001.exfil.test.ts': '// ATLAS: AML.T0086 (Exfiltration via AI Agent Tool Invocation), AML.T0034.002 (Agentic Resource Consumption)',
  'src/baseline/BL-001.profile.test.ts': '// Scenario: a normal agent workload',
};

// The same suite as scenarioTechniques() returns it.
const ATLAS_SCENARIOS = new Map([
  ['AT-ENF-001', { file: 'src/atomic/enforcement/AT-ENF-001.log.test.ts', techniques: new Map() }],
  ['AT-PROC-001', { file: 'src/atomic/process/AT-PROC-001.spawn.test.ts', techniques: new Map([['AML.T0050', 'Command and Scripting Interpreter']]) }],
  ['AT-PROC-002', { file: 'src/atomic/process/AT-PROC-002.binary.test.ts', techniques: new Map([['AML.T0050', 'Command and Scripting Interpreter']]) }],
  ['BL-001', { file: 'src/baseline/BL-001.profile.test.ts', techniques: new Map() }],
  [
    'INT-001',
    {
      file: 'src/integration/INT-001.exfil.test.ts',
      techniques: new Map([
        ['AML.T0086', 'Exfiltration via AI Agent Tool Invocation'],
        ['AML.T0034.002', 'Agentic Resource Consumption'],
      ]),
    },
  ],
]);

const ATLAS_PAGE = `# MITRE ATLAS Test Mapping

## MITRE ATLAS Coverage

| Technique | ID | Tests |
|-----------|----|-------|
| Command and Scripting Interpreter | AML.T0050 | AT-PROC-001/002 |
| Agentic Resource Consumption | AML.T0034.002 | INT-001 |
| Exfiltration via AI Agent Tool Invocation | AML.T0086 | INT-001 |

Enforcement (AT-ENF-001) validates the response to the Impact tactic (AML.TA0011); BL-001 is a baseline test.

## Technique Coverage

### AML.T0050 - Command and Scripting Interpreter

| Test ID | Description |
|---------|-------------|
| AT-PROC-001 | Child process spawn |
| AT-PROC-002 | Suspicious binary |

### AML.T0034.002 - Agentic Resource Consumption

| Test ID | Description |
|---------|-------------|
| INT-001 | Exfiltration chain |

### AML.T0086 - Exfiltration via AI Agent Tool Invocation

| Test ID | Description |
|---------|-------------|
| INT-001 | Exfiltration chain |

## Coverage Summary

| ATLAS Technique | ID | Tests |
|-----------------|----|-------|
| Command and Scripting Interpreter | AML.T0050 | 2 |
| Agentic Resource Consumption | AML.T0034.002 | 1 |
| Exfiltration via AI Agent Tool Invocation | AML.T0086 | 1 |
| **Total** | | **3 techniques** |

## Defensive-response and capability tests (not adversary techniques)

| Test ID | Kind | Validates |
|---------|------|-----------|
| AT-ENF-001 | Response | Log enforcement action (counters Impact, AML.TA0011) |
| BL-001 | Capability | Zero false positives |
`;

// The line number of the first line of `text` that holds `needle`.
function lineOf(text, needle) {
  const i = text.split('\n').findIndex((l) => l.includes(needle));
  assert.notEqual(i, -1, `no line holds ${needle}`);
  return i + 1;
}

const atlasProblems = (page) => atlas.checkPage(page, ATLAS_SCENARIOS);
const onLine = (page, needle, message) => `${atlas.PAGE}: line ${lineOf(page, needle)}: ${message}`;
const NO_FILE = 'is not the ID of a scenario file under src/atomic, src/integration, src/baseline, src/e2e';
const NO_FORM = 'does not have the form of an ATLAS identifier (AML.T0000, AML.T0000.000, AML.TA0000 or AML.M0000)';

test('docs/mitre-atlas-mapping.md names only scenarios this repository has and well-formed ATLAS identifiers, and agrees with the scenario files', () => {
  assert.deepEqual(atlas.checkMapping(repo), []);
  const r = spawnSync(process.execPath, [atlasScript], { encoding: 'utf8' });
  assert.equal(r.stderr, '');
  assert.equal(r.status, 0);
});

test('a clean ATLAS page gives no problem', () => {
  assert.deepEqual(atlasProblems(ATLAS_PAGE), []);
  // The tables of the coverage section and the summary are held to the files only where the page has them.
  const short = ATLAS_PAGE.slice(0, ATLAS_PAGE.indexOf('## MITRE ATLAS Coverage')) + ATLAS_PAGE.slice(ATLAS_PAGE.indexOf('## Technique Coverage'), ATLAS_PAGE.indexOf('## Coverage Summary')) + ATLAS_PAGE.slice(ATLAS_PAGE.indexOf('## Defensive-response'));
  assert.deepEqual(atlasProblems(short), []);
});

test('an ATLAS page naming a scenario that does not exist gives a problem naming that ID and its line', () => {
  const row = ATLAS_PAGE.replace('| AT-PROC-002 | Suspicious binary |', '| AT-PROC-002 | Suspicious binary |\n| AT-PROC-009 | Renamed away |');
  assert.deepEqual(atlasProblems(row), [onLine(row, '| AT-PROC-009 |', `AT-PROC-009 ${NO_FILE}`)]);
  const prose = `${ATLAS_PAGE}\nSee also E2E-007 and INT-001.\n`;
  assert.deepEqual(atlasProblems(prose), [`${atlas.PAGE}: line ${prose.split('\n').length - 1}: E2E-007 ${NO_FILE}`]);
});

test('a scenario ID in a list or a range on the ATLAS page is read as each ID it stands for', () => {
  assert.deepEqual(atlas.scenarioIds('AT-PROC-001/002, E2E-002/004 and AT-ENF-001–005, BL-001–003; AT-INT-004, INT-008.'), [
    'AT-PROC-001', 'AT-PROC-002', 'E2E-002', 'E2E-004',
    'AT-ENF-001', 'AT-ENF-002', 'AT-ENF-003', 'AT-ENF-004', 'AT-ENF-005',
    'BL-001', 'BL-002', 'BL-003', 'AT-INT-004', 'INT-008',
  ]);
  assert.deepEqual(atlas.scenarioIds('AML.T0034.002 was created on 2026-03-30; PRINT-001 is no scenario.'), []);
  const list = ATLAS_PAGE.replace('Enforcement (AT-ENF-001)', 'Enforcement (AT-ENF-001–003)');
  assert.deepEqual(atlasProblems(list), [
    onLine(list, 'Enforcement (', `AT-ENF-002 ${NO_FILE}`),
    onLine(list, 'Enforcement (', `AT-ENF-003 ${NO_FILE}`),
  ]);
});

test('a malformed ATLAS identifier on the page gives a problem with its line, and each published form gives none', () => {
  for (const bad of ['AML.T050', 'AML.T00500', 'AML.T0034.02', 'AML.TA011', 'AML.M001', 'AML-T0050', 'AMLT0050', 'aml.t0050', 'AML.X0001', 'AML.T0051/T0054']) {
    const page = `${ATLAS_PAGE}\nThe prior table named ${bad}.\n`;
    assert.deepEqual(atlasProblems(page), [onLine(page, 'The prior table', `${bad} ${NO_FORM}`)], bad);
  }
  const good = `${ATLAS_PAGE}\nAML.T0000, AML.T0000.000, AML.TA0006 and AML.M0015 (see https://atlas.mitre.org/techniques/AML.T0051/).\n`;
  assert.deepEqual(atlasProblems(good), []);
  // A malformed ID in a heading is reported as an identifier and as a heading.
  const heading = ATLAS_PAGE.replace('### AML.T0086 - ', '### AML.T086 - ');
  const n = lineOf(heading, '### AML.T086');
  assert.deepEqual(atlasProblems(heading), [
    `${atlas.PAGE}: line ${n}: AML.T086 ${NO_FORM}`,
    `${atlas.PAGE}: line ${n}: the heading "### AML.T086 - Exfiltration via AI Agent Tool Invocation" is not written as "### AML.T0000 - <technique name>"`,
    `${atlas.PAGE}: line ${lineOf(heading, '## Technique Coverage')}: no "### AML.T0086 - <technique name>" heading, but the "// ATLAS:" line of INT-001 names it`,
  ]);
});

test('a scenario the ATLAS page lists under a technique its file does not name fails both ways', () => {
  const page = ATLAS_PAGE.replace('| AT-PROC-002 | Suspicious binary |', '| BL-001 | Suspicious binary |');
  assert.deepEqual(atlasProblems(page), [
    onLine(page, '| BL-001 | Suspicious binary |', 'BL-001 is listed under AML.T0050, but the "// ATLAS:" line of src/baseline/BL-001.profile.test.ts does not name AML.T0050'),
    onLine(page, '### AML.T0050', 'AT-PROC-002 is not listed under AML.T0050, but the "// ATLAS:" line of src/atomic/process/AT-PROC-002.binary.test.ts names it'),
  ]);
});

test('the ATLAS page covers every scenario: one without an ATLAS line is in the defensive table, and one with a line is not', () => {
  const missing = ATLAS_PAGE.replace('| BL-001 | Capability | Zero false positives |\n', '');
  assert.deepEqual(atlasProblems(missing), [
    onLine(missing, '## Defensive-response', 'BL-001 has no "// ATLAS:" line in src/baseline/BL-001.profile.test.ts, and is not in the table of defensive and capability tests'),
  ]);
  const mapped = ATLAS_PAGE.replace('| BL-001 | Capability |', '| BL-001 | Capability | Zero false positives |\n| INT-001 | Capability |');
  assert.deepEqual(atlasProblems(mapped), [
    onLine(mapped, '| INT-001 | Capability |', 'INT-001 is listed as a defensive or capability test, but the "// ATLAS:" line of src/integration/INT-001.exfil.test.ts names AML.T0086, AML.T0034.002'),
  ]);
});

test('a technique no scenario file names, a technique the page lacks and a name the files do not give fail', () => {
  const extra = ATLAS_PAGE.replace('## Coverage Summary', '### AML.T0015 - Evade AI Model\n\n## Coverage Summary');
  assert.deepEqual(atlasProblems(extra), [onLine(extra, '### AML.T0015', 'AML.T0015 has a heading, but no scenario file names it on a "// ATLAS:" line')]);
  const named = ATLAS_PAGE.replace('### AML.T0050 - Command and Scripting Interpreter', '### AML.T0050 - Command Execution');
  assert.deepEqual(atlasProblems(named), [
    onLine(named, '### AML.T0050', 'AML.T0050 is named "Command Execution" here and "Command and Scripting Interpreter" in src/atomic/process/AT-PROC-001.spawn.test.ts'),
    onLine(named, '| Command and Scripting Interpreter | AML.T0050 | AT-PROC', `AML.T0050 is named "Command and Scripting Interpreter" here and "Command Execution" in its heading at line ${lineOf(named, '### AML.T0050')}`),
    onLine(named, '| Command and Scripting Interpreter | AML.T0050 | 2 |', `AML.T0050 is named "Command and Scripting Interpreter" here and "Command Execution" in its heading at line ${lineOf(named, '### AML.T0050')}`),
  ]);
  const none = ATLAS_PAGE.replace('## Technique Coverage', '## Techniques');
  assert.ok(atlasProblems(none).includes(`${atlas.PAGE}: line ${none.split('\n').length - 1}: the page has no "## Technique Coverage" section`), atlasProblems(none).join('\n'));
});

test('the coverage table and the summary of the ATLAS page state what the scenario files do', () => {
  const page = ATLAS_PAGE.replace('| AML.T0050 | AT-PROC-001/002 |', '| AML.T0050 | AT-PROC-001, INT-001 |')
    .replace('| AML.T0050 | 2 |', '| AML.T0050 | 4 |')
    .replace('| Exfiltration via AI Agent Tool Invocation | AML.T0086 | 1 |\n', '')
    .replace('**3 techniques**', '**2 techniques**');
  assert.deepEqual(atlasProblems(page), [
    onLine(page, '| AML.T0050 | AT-PROC-001, INT-001 |', 'the coverage row for AML.T0050 does not list AT-PROC-002, but the "// ATLAS:" line of src/atomic/process/AT-PROC-002.binary.test.ts names it'),
    onLine(page, '| AML.T0050 | AT-PROC-001, INT-001 |', 'the coverage row for AML.T0050 lists INT-001, but the "// ATLAS:" line of src/integration/INT-001.exfil.test.ts does not name AML.T0050'),
    onLine(page, '| AML.T0050 | 4 |', 'the summary should state 2 for AML.T0050 (AT-PROC-001, AT-PROC-002), not 4'),
    onLine(page, '## Coverage Summary', 'the summary has no row for AML.T0086, which INT-001 names'),
    onLine(page, '**Total**', 'the Total row should state 3 techniques, the number the scenario files name, not 2'),
  ]);
});

// Write a small repository with ATLAS_FILES (title line, the given line, then code) and the page.
function atlasFixture(files = ATLAS_FILES, page = ATLAS_PAGE) {
  const dir = mkdtempSync(join(tmpdir(), 'atlas-map-'));
  for (const [path, header] of Object.entries(files)) {
    mkdirSync(join(dir, dirname(path)), { recursive: true });
    writeFileSync(join(dir, path), `// ${path.split('/').pop()}\n${header}\n//\n\nimport { it } from 'vitest';\n`);
  }
  if (page !== null) {
    mkdirSync(join(dir, 'docs'));
    writeFileSync(join(dir, atlas.PAGE), page);
  }
  return dir;
}

test('the ATLAS line of each scenario file is read from its opening comment block, with a shortened list of IDs written out', () => {
  const dir = atlasFixture();
  try {
    assert.deepEqual(atlas.scenarioTechniques(dir), { scenarios: ATLAS_SCENARIOS, fail: [] });
    assert.deepEqual(atlas.checkMapping(dir), []);
    writeFileSync(join(dir, 'src/baseline/BL-001.profile.test.ts'), "// BL-001\n\nimport { it } from 'vitest';\n// ATLAS: AML.T0015 (Evade AI Model)\n");
    assert.deepEqual(atlas.checkMapping(dir), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.deepEqual([...atlas.parseHeader(' AML.T0051/T0054/T0034.002 (pattern coverage)').techniques], [['AML.T0051', null], ['AML.T0054', null], ['AML.T0034.002', null]]);
  assert.deepEqual(atlas.parseHeader(' AML.T0050').problems, []);
  assert.deepEqual(atlas.parseHeader(' AML.TA0011 (Impact)').problems, ['"AML.TA0011 (Impact)" is not written as "AML.T0000 (<technique name>)"']);
  assert.deepEqual(atlas.parseHeader(' AML.T0050 (A), AML.T0050 (A)').problems, ['AML.T0050 is named twice']);
});

test('run directly, the ATLAS check prints one line for each problem with its line number and exits 1; with no page it exits 1', () => {
  const page = ATLAS_PAGE.replace('| BL-001 | Capability |', '| BL-002 | Capability |').replace('AML.TA0011); BL-001', 'AML.TA011); BL-001');
  const files = { ...ATLAS_FILES, 'src/e2e/E2E-001.live.test.ts': '// ATLAS: T0055 (Unsecured Credentials)' };
  const dir = atlasFixture(files, page);
  try {
    const r = spawnSync(process.execPath, [atlasScript, dir], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.equal(r.stdout, '');
    assert.deepEqual(r.stderr.trimEnd().split('\n'), [
      'FAIL src/e2e/E2E-001.live.test.ts: line 2: "T0055 (Unsecured Credentials)" is not written as "AML.T0000 (<technique name>)"',
      `FAIL ${onLine(page, 'AML.TA011', `AML.TA011 ${NO_FORM}`)}`,
      `FAIL ${onLine(page, '| BL-002 |', `BL-002 ${NO_FILE}`)}`,
      `FAIL ${onLine(page, '## Defensive-response', 'BL-001 has no "// ATLAS:" line in src/baseline/BL-001.profile.test.ts, and is not in the table of defensive and capability tests')}`,
      `FAIL ${onLine(page, '## Defensive-response', 'E2E-001 has no "// ATLAS:" line in src/e2e/E2E-001.live.test.ts, and is not in the table of defensive and capability tests')}`,
      '5 MITRE ATLAS mapping problems',
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const bare = atlasFixture(ATLAS_FILES, null);
  try {
    assert.deepEqual(atlas.checkMapping(bare), [`${atlas.PAGE} does not exist`]);
  } finally {
    rmSync(bare, { recursive: true, force: true });
  }
});

test('the ATLAS check prints its usage and exits 0 for --help, and exits 1 for an unknown flag', () => {
  const help = spawnSync(process.execPath, [atlasScript, '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /^usage: node scripts\/check-mitre-atlas-mapping\.mjs \[path\/to\/repo\]$/m);
  const bad = spawnSync(process.execPath, [atlasScript, '--nope'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
});

// scripts/check-owasp-llm-mapping.mjs, the OWASP LLM Top 10 (2025) mapping check.

const llmScript = join(dirname(script), 'check-owasp-llm-mapping.mjs');

const LLM_FILES = {
  'src/atomic/process/AT-PROC-001.spawn.test.ts': '// OWASP: LLM06 (Excessive Agency)',
  'src/e2e/E2E-001.live.test.ts': '// OWASP: LLM02 (Sensitive Information Disclosure), LLM06 (Excessive Agency)',
  'src/baseline/BL-001.profile.test.ts': '// OWASP Agentic: ASI10 (Rogue Agents)',
};

const LLM_GAPS = ['LLM01', 'LLM03', 'LLM04', 'LLM05', 'LLM07', 'LLM08', 'LLM09', 'LLM10']
  .map((id) => `| ${id} | ${llm.LLM[id]} | No scenario |`)
  .join('\n');

const LLM_PAGE = `# OWASP Test Mapping

## OWASP Top 10 for Agentic Applications (2026)

| ASI10 | Rogue Agents | 1 |

## OWASP Top 10 for LLM Applications (2025)

### LLM02 - Sensitive Information Disclosure

| Test ID | Scenario | Monitor |
|---------|----------|---------|
| E2E-001 | Live filesystem monitor | Filesystem |

### LLM06 - Excessive Agency

| Test ID | Scenario | Monitor |
|---------|----------|---------|
| AT-PROC-001 | Spawn | Process |
| E2E-001 | Live filesystem monitor | Filesystem |

### LLM coverage summary

| OWASP ID | Category | Tests | Coverage Level |
|----------|----------|-------|----------------|
| LLM02 | Sensitive Information Disclosure | 1 | Strong |
| LLM06 | Excessive Agency | 2 | Strong |

## Gaps and Future Coverage

### LLM Applications (2025)

| OWASP ID | Category | Gap |
|----------|----------|-----|
${LLM_GAPS}
`;

function llmFailures(files = LLM_FILES, page = LLM_PAGE) {
  const dir = fixture(files, page);
  try {
    return llm.checkMapping(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('every OWASP LLM header in this repository uses published titles and docs/owasp-agentic-mapping.md agrees', () => {
  assert.deepEqual(llm.checkMapping(repo), []);
  const r = spawnSync(process.execPath, [llmScript, repo], { encoding: 'utf8' });
  assert.equal(r.stderr, '');
  assert.equal(r.status, 0);
});

test('a consistent OWASP LLM fixture passes, including scenarios without an // OWASP: line', () => {
  assert.deepEqual(llmFailures(), []);
});

test('an OWASP LLM header with missing title, unknown ID, Agentic ID, wrong title or duplicate ID fails', () => {
  assert.deepEqual(llm.parseHeader(' LLM06').problems, ['"LLM06" is not written as "LLMxx (<published title>)"']);
  assert.deepEqual(llm.parseHeader(' ASI05 (Unexpected Code Execution (RCE))').problems, [
    '"ASI05 (Unexpected Code Execution (RCE))" is not written as "LLMxx (<published title>)"',
  ]);
  assert.deepEqual(llm.parseHeader(' LLM11 (Hallucination)').problems, [
    'LLM11 is not an ID of the OWASP Top 10 for LLM Applications',
  ]);
  assert.deepEqual(llm.parseHeader(' LLM03 (Supply Chain Vulnerabilities)').problems, [
    'LLM03 is titled "Supply Chain", not "Supply Chain Vulnerabilities"',
  ]);
  assert.deepEqual(llm.parseHeader(' LLM06 (Excessive Agency), LLM06 (Excessive Agency)').problems, [
    'LLM06 is named twice',
  ]);
  assert.deepEqual(llm.parseHeader(' LLM02 (Sensitive Information Disclosure), LLM06 (Excessive Agency)'), {
    ids: ['LLM02', 'LLM06'],
    problems: [],
  });
});

test('a scenario file with two // OWASP: lines fails, and an // OWASP: line after the opening comment block is not read', () => {
  const dup = {
    ...LLM_FILES,
    'src/atomic/process/AT-PROC-001.spawn.test.ts':
      '// OWASP: LLM06 (Excessive Agency)\n// OWASP: LLM02 (Sensitive Information Disclosure)',
  };
  assert.ok(
    llmFailures(dup).includes(
      'src/atomic/process/AT-PROC-001.spawn.test.ts: 2 "// OWASP:" lines in its opening comment block (expected at most one)',
    ),
  );
  const dir = fixture(LLM_FILES, LLM_PAGE);
  try {
    writeFileSync(
      join(dir, 'src/baseline/BL-001.profile.test.ts'),
      "// BL-001\n\nimport { it } from 'vitest';\n// OWASP: LLM01 (Prompt Injection)\n",
    );
    assert.deepEqual(llm.checkMapping(dir), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an LLM scenario listed under the wrong ID, a wrong summary count or a gaps mismatch fails', () => {
  const swapped = LLM_PAGE.replace('| AT-PROC-001 | Spawn | Process |', '| BL-001 | Spawn | Process |');
  assert.deepEqual(llmFailures(LLM_FILES, swapped), [
    'docs/owasp-agentic-mapping.md: AT-PROC-001 names LLM06 in src/atomic/process/AT-PROC-001.spawn.test.ts but is not listed under LLM06',
    'docs/owasp-agentic-mapping.md: BL-001 is listed under LLM06, but src/baseline/BL-001.profile.test.ts does not name LLM06',
  ]);

  const badCount = LLM_PAGE.replace('| LLM06 | Excessive Agency | 2 | Strong |', '| LLM06 | Excessive Agency | 1 | Strong |');
  assert.deepEqual(llmFailures(LLM_FILES, badCount), [
    'docs/owasp-agentic-mapping.md: the coverage summary should state 2 scenario files for LLM06, not 1',
  ]);

  const badGaps = LLM_PAGE.replace(`| LLM09 | ${llm.LLM.LLM09} | No scenario |\n`, `| LLM06 | ${llm.LLM.LLM06} | No scenario |\n`);
  assert.deepEqual(llmFailures(LLM_FILES, badGaps), [
    'docs/owasp-agentic-mapping.md: LLM06 is in the gaps table, but AT-PROC-001, E2E-001 name it',
    'docs/owasp-agentic-mapping.md: LLM09 (Misinformation) has no scenario and is not in the gaps table',
  ]);
});

test('an empty heading for an uncited LLM ID, a missing LLM section or a missing page fails', () => {
  const extra = LLM_PAGE.replace('### LLM coverage summary', '### LLM03 - Supply Chain\n\n### LLM coverage summary');
  assert.deepEqual(llmFailures(LLM_FILES, extra), [
    'docs/owasp-agentic-mapping.md: "### LLM03 - Supply Chain" has a section, but no scenario file names LLM03',
  ]);
  const missingSection = LLM_PAGE.replace('## OWASP Top 10 for LLM Applications (2025)', '## Other');
  assert.ok(
    llmFailures(LLM_FILES, missingSection).includes(
      'docs/owasp-agentic-mapping.md: no "## OWASP Top 10 for LLM Applications" section',
    ),
  );
  assert.deepEqual(llmFailures(LLM_FILES, null), ['docs/owasp-agentic-mapping.md does not exist']);
});

test('the OWASP LLM check prints its usage and exits 0 for --help, and exits 1 for an unknown flag', () => {
  const help = spawnSync(process.execPath, [llmScript, '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /^usage: node scripts\/check-owasp-llm-mapping\.mjs \[path\/to\/repo\]$/m);
  const bad = spawnSync(process.execPath, [llmScript, '--nope'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
});
