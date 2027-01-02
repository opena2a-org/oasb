// Tests that statements in README.md, BENCHMARK-RESULTS.md,
// docs/pinned-benchmark.md, docs/test-catalog.md, docs/adapters.md,
// docs/how-it-works.md and docs/owasp-agentic-mapping.md match the corpus,
// scripts, adapters and scenario files they describe, that docs/demo.tape
// states no count and writes the results file its report step reads, that
// the README states no version, date or typed test count, that its capture
// starts and ends on a line the command prints, that the message of that
// check and the 0.4.1 entry on it say docs/captures/quick-start.txt keeps
// the lines after its `Tests` line, and the message which lines it elides,
// that docs/oasb-demo.gif is the recording of that tape docs/captures/demo.json
// records, that the verdict methodology in scripts/run-benchmark-v2.ts,
// benchmark-results-v6.json and src/benchmark/hma-pipeline-adapter.ts does
// not give the server count BENCHMARK-RESULTS.md withdrew, and that a row of
// docs/updates.md that starts with a version has a date CHANGELOG.md gives
// that version, that REPORT.md names the hackmyagent version
// package-lock.json installs, and that docs/testing/release-smoke.md and the
// CHANGELOG.md entry on the secret scan state the triggers, job condition,
// pinned gitleaks checksum and job-level permissions security.yml gives the
// secret-scan job and the same limits of its test, and that corpus/README.md
// has a row for each file of corpus/ and names no corpus file that is not
// there, that scripts/README.md names each file and folder of scripts/
// and names no script that is not there, and that results/README.md names
// only repository paths that exist, that each entry of results/ is a folder
// named as it gives a run folder, and that each run folder holds the files
// it lists, and that the pages under docs/, ADOPTERS.md, CONTRIBUTING.md,
// STATUS.md and the READMEs of bin/, config/, corpus/, results/, scripts/ and
// src/ link only to files and folders of a clean checkout, as do REPORT.md and
// BENCHMARK-RESULTS.md, and that docs/README.md names each page and folder of
// docs/, src/README.md each folder of src/ and config/README.md each file of
// config/, and none of the three names one that is not there, and that
// CITATION.cff gives the title, clone address, website and licence the README
// and package.json give, names an author, and states no version, release date
// or DOI.
// Run with: npm run test:scripts (node --test). Kept outside src/ so the
// vitest totals the README claims stay a count of benchmark tests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateReport, readPackage, readScenarios } from './scenario-report.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(repo, file), 'utf8');
// Prose and blockquotes wrap anywhere; compare on single-spaced text.
const flat = (file) => read(file).replace(/\n[ \t]*>?[ \t]*/g, ' ').replace(/\s+/g, ' ');

const DOCS = ['README.md', 'BENCHMARK-RESULTS.md'];
const samples = JSON.parse(read('corpus/v2.json')).samples;

test('a cited script line holds the code the docs say it hard-codes', () => {
  const cite = /`(scripts\/[\w.-]+):(\d+)` hard-codes `([^`]+)`/g;
  let seen = 0;
  for (const doc of DOCS) {
    for (const [, file, line, code] of flat(doc).matchAll(cite)) {
      seen++;
      const at = read(file).split('\n')[Number(line) - 1] ?? '';
      assert.ok(at.includes(code), `${doc} cites ${file}:${line} for \`${code}\`, but that line is: ${at.trim()}`);
    }
  }
  assert.ok(seen > 0, 'no `file:line` hard-codes `code` citation found; update this test with the wording');
});

test('BENCHMARK-RESULTS.md states the source of each hand-authored benign sample', () => {
  const unscanned = samples.filter((s) => s.label === 'benign' && !s.metadata?.scanVerdict);
  const bySource = new Map();
  for (const s of unscanned) bySource.set(s.source, (bySource.get(s.source) ?? 0) + 1);
  const text = flat('BENCHMARK-RESULTS.md');
  assert.ok(text.includes(`further ${unscanned.length} are hand-authored fixtures`), `the ${unscanned.length} total is not stated`);
  for (const [source, n] of bySource) {
    assert.ok(text.includes(`${n} declare \`source: '${source}'\``), `${n} declare \`source: '${source}'\` is not stated`);
  }
});

// A number of tests or scenarios, with at most one word between them.
const COUNT = /\b\d+\s+(?:\w+\s+)?(?:tests?|scenarios?)\b/i;

test('the count pattern finds a count with or without a word before "tests" or "scenarios"', () => {
  for (const line of ['# 222 attack scenarios', '# 222 tests', 'Type "Run all 223 Scenarios"', '1 benchmark test']) {
    assert.ok(COUNT.test(line), `${line} is not found as a count`);
  }
  for (const line of ['# Step 1: Run the full benchmark (README.md states the test counts)', 'Type "npm test"', 'Sleep 8s']) {
    assert.ok(!COUNT.test(line), `${line} is found as a count`);
  }
});

test('docs/demo.tape states no test or scenario count', () => {
  // The tape is recorded once and kept, so a count in it goes stale as tests
  // are added; docs/test-catalog.md states the counts, and
  // scripts/check-readme.mjs holds them to the suite.
  const counted = read('docs/demo.tape')
    .split('\n')
    .map((line, i) => `docs/demo.tape:${i + 1}: ${line.trim()}`)
    .filter((line) => COUNT.test(line.replace(/^[^ ]+ /, '')));
  assert.deepEqual(counted, [], 'refer to the counts docs/test-catalog.md states instead');
});

// The text of each Type line of docs/demo.tape, in order: the commands the
// recording types.
const tapeCommands = () =>
  read('docs/demo.tape')
    .split('\n')
    .map((line) => /^Type\s+(["'`])(.*)\1\s*$/.exec(line.trim())?.[2])
    .filter((command) => command !== undefined);

test('docs/demo.tape writes the vitest JSON report its npm run report step reads, in a step before it', () => {
  // npm run report reads test-results.json, or the file named after "--", and
  // writes no report when that file does not exist (scripts/generate-report.ts).
  // The tape ran npm test, which writes no JSON report, before npm run report.
  const commands = tapeCommands();
  const at = commands.findIndex((command) => /^npm run report\b/.test(command));
  assert.ok(at >= 0, 'docs/demo.tape types no npm run report; update this test with the step that writes the report');
  const reads = /^npm run report -- (\S+)/.exec(commands[at])?.[1] ?? 'test-results.json';
  const file = reads.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const writes = new RegExp(`\\bvitest run\\b.*--reporter[= ]json\\b.*--outputFile(?:\\.json)?[= ]${file}(?:\\s|$)`);
  assert.ok(
    commands.slice(0, at).some((command) => writes.test(command)),
    `no step of docs/demo.tape before "${commands[at]}" writes ${reads} with vitest run --reporter=json --outputFile=${reads}`,
  );
});

test('docs/demo.tape and docs/oasb-demo.gif are the files docs/captures/demo.json records', () => {
  // The README links the GIF as a recording of a run. The recording of
  // 2026-03-11 showed the test total and the MITRE ATLAS mapping of that day
  // and was kept through later changes to the tape. The digests tie the GIF
  // to the tape it was recorded from: a change to either fails here until
  // the GIF is recorded again (vhs docs/demo.tape) and the record updated.
  const record = 'docs/captures/demo.json';
  assert.ok(existsSync(join(repo, record)), `${record} does not exist; record the GIF with vhs docs/demo.tape and describe the recording there`);
  const capture = JSON.parse(read(record));
  // The tape's digest is taken with LF line endings, so a checkout that
  // writes CRLF ones matches too.
  const tape = createHash('sha256').update(read('docs/demo.tape').replace(/\r\n/g, '\n')).digest('hex');
  const gif = createHash('sha256').update(readFileSync(join(repo, 'docs/oasb-demo.gif'))).digest('hex');
  assert.equal(tape, capture.tape?.sha256, `docs/demo.tape differs from the tape ${record} records; record the GIF again with vhs docs/demo.tape and update ${record}`);
  assert.equal(gif, capture.outputs?.gif?.sha256, `docs/oasb-demo.gif differs from the recording ${record} records; update ${record} with the recording`);
});

// The README section shows the commands; docs/how-it-works.md took the
// paragraph that says how each percentage is computed.
for (const doc of ['README.md', 'docs/how-it-works.md']) {
  test(`${doc} does not say opena2a benchmark and hackmyagent secure -b oasb-1 check the same controls`, () => {
    // opena2a benchmark reports check IDs over the level's check-ID set, and
    // hackmyagent secure -b oasb-1 reports control IDs over verified controls,
    // so the two percentages are not the same figure.
    const heading = '## Usage via OpenA2A CLI';
    const text = read(doc);
    const start = text.indexOf(`\n${heading}\n`);
    assert.ok(start >= 0, `${doc} has no "${heading}" section; update this test with the heading`);
    const end = text.indexOf('\n## ', start + heading.length + 1);
    const section = (end < 0 ? text.slice(start) : text.slice(start, end)).replace(/\s+/g, ' ');
    assert.ok(!/the same controls/i.test(section), `${doc}: "${heading}" says "the same controls"`);
  });
}

// The "## Usage via OpenA2A CLI" section of `doc`, on single-spaced text, or
// undefined when `doc` has none.
const usageSection = (doc) =>
  read(doc)
    .split(/^## /m)
    .find((s) => s.startsWith('Usage via OpenA2A CLI\n'))
    ?.replace(/\s+/g, ' ');

// Of the README's OASB-1 commands, only the hackmyagent ones exit non-zero on
// a Not Passing rating: on a copy of DVAA 0.9.2 that both CLIs rate Not
// Passing, `hackmyagent secure -b oasb-1` of hackmyagent 0.33.2 exits 1, and
// `opena2a benchmark` of opena2a-cli 0.10.13 exits 0, also with --ci. The
// README says which commands exit non-zero and links docs/how-it-works.md,
// which took the sentence that names the run and its versions. When
// opena2a benchmark gains a flag that exits non-zero on the rating, update
// both pages and these tests.
test('the README says which of its OASB-1 commands exit non-zero on a Not Passing rating', () => {
  const section = usageSection('README.md');
  assert.ok(section, 'the README has no Usage via OpenA2A CLI section; update this test with the heading');
  const says = {
    'only the hackmyagent commands exit non-zero on a Not Passing rating':
      /only the `hackmyagent` ones exit non-zero on a Not Passing rating/,
    'where the run that shows it is recorded': /\]\(docs\/how-it-works\.md#usage-via-opena2a-cli\)/,
  };
  for (const [what, re] of Object.entries(says)) {
    assert.match(section, re, `the README's Usage via OpenA2A CLI section does not say ${what}; update this test with the wording`);
  }
});

test('docs/how-it-works.md records the run that shows which OASB-1 commands exit non-zero on a Not Passing rating', () => {
  const section = usageSection('docs/how-it-works.md');
  assert.ok(section, 'docs/how-it-works.md has no Usage via OpenA2A CLI section; update this test with the heading');
  const says = {
    'hackmyagent secure -b oasb-1 exits 1': /`hackmyagent secure -b oasb-1` \(hackmyagent \d+\.\d+\.\d+\) exits 1\b/,
    'opena2a benchmark exits 0, also with --ci':
      /`opena2a benchmark` \(opena2a-cli \d+\.\d+\.\d+\) prints the rating and exits 0, also with `--ci`/,
  };
  for (const [what, re] of Object.entries(says)) {
    assert.match(section, re, `docs/how-it-works.md's Usage via OpenA2A CLI section does not say ${what}; update this test with the wording`);
  }
});

// A version or a date, and a test or technique count typed into the text, as
// the README standard finds them. Each goes stale as the suite and the tools
// it names change, so the README states none: the pages it links keep them,
// such as the test totals in docs/test-catalog.md, which
// scripts/check-readme.mjs holds to the suite, the versions a run was
// measured on in docs/how-it-works.md and docs/captures/quick-start.json,
// and the date of REPORT.md.
const VERSION_OR_DATE = /v?[0-9]+\.[0-9]+\.[0-9]+|20[0-9]{2}-[0-9]{2}-[0-9]{2}/;
const TYPED_COUNT = /tests-[0-9]+|[0-9]+ tests|[0-9]+%20techniques/;
// A line of a code block that a reader copies to install or run a pinned
// version, which the standard allows to name it: an npm or npx command, or a
// `uses:` or `rev:` line.
const PINNED_LINE = /^\s*(?:\$\s*)?(?:npm|npx)\s|^\s*(?:-\s+)?(?:uses|rev):/;
// A line that opens or closes a fenced code block.
const FENCE = /^\s*(?:```|~~~)/;

// The lines of `text` that state a version, date or typed count, each as
// "line <n>: <line>". A pinned install or run line in a code block may state
// a version or date, not a typed count.
const staleLines = (text) => {
  const found = [];
  let inBlock = false;
  text.split('\n').forEach((line, i) => {
    if (FENCE.test(line)) {
      inBlock = !inBlock;
      return;
    }
    const pinned = inBlock && PINNED_LINE.test(line);
    if (TYPED_COUNT.test(line) || (VERSION_OR_DATE.test(line) && !pinned)) found.push(`line ${i + 1}: ${line.trim()}`);
  });
  return found;
};

test('the stale-text patterns find a version, a date and a typed count, and pass a pinned line in a code block', () => {
  const block = (line) => `\`\`\`bash\n${line}\n\`\`\``;
  for (const text of [
    'OASB AT-AI-001 against arp-guard 0.3.0: PASS',
    'REPORT.md is the 2026-03-23 run kept as recorded.',
    "```ts\n  scannerVersion: '1.0.0',\n```",
    '(11 of 11 tests passed)',
    '[![tests](https://img.shields.io/badge/tests-400%20passing-green)](x)',
    '[![MITRE ATLAS](https://img.shields.io/badge/MITRE%20ATLAS-15%20techniques-red)](x)',
    block('npx vitest run   # 401 tests'),
  ]) {
    assert.equal(staleLines(text).length, 1, `${JSON.stringify(text)} is not found as stale text`);
  }
  for (const text of [
    block('npm install @opena2a/oasb@0.4.1'),
    block('$ npx @opena2a/oasb@0.4.1 AT-AI-001'),
    '```yaml\n  - uses: actions/checkout@v4.2.2\n```',
    '```yaml\n    rev: v0.4.1\n```',
    '      Tests  11 passed (11)',
    'npm also installs two optional dependencies, and `npm install vitest@3` adds vitest.',
  ]) {
    assert.deepEqual(staleLines(text), [], `${JSON.stringify(text)} is found as stale text`);
  }
});

test('the README states no version, date or typed test count', () => {
  assert.deepEqual(
    staleLines(read('README.md')),
    [],
    'state it on the page the README links for it, and link that page; only a pinned npm, npx, uses: or rev: line in a code block may name a version',
  );
});

// The line that names the command a capture is of, as in
// What `npx @opena2a/oasb AT-AI-001` prints, trimmed ([full output](...)):
// which stands above the capture, or, in the README header form, below it
// (see captures()), and a line of a capture that marks lines left out, as
// scripts/check-readme.mjs reads both.
const CAPTURE_INTRO = /^What `[^`]+` prints\b/;
const ELISION = /^\s*\.\.\.\s*$/;
// An H2 heading, on a line outside a code block.
const H2 = /^##\s/;

// The captures in `text`, each as [open, close], the indexes of the lines
// that open and close its code block (close is the number of lines when no
// line closes it), as scripts/check-readme.mjs finds the README's: a code
// block whose nearest line above that is not blank starts
// "What `<command>` prints", or, in the README header form, a code block
// whose nearest line above that is not blank closes another code block (the
// first command's), with that line below it, outside a code block, above the
// first H2. A code block under another line is none.
const captures = (text) => {
  const lines = text.split('\n');
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    if (!FENCE.test(lines[i])) continue;
    let end = i + 1;
    while (end < lines.length && !FENCE.test(lines[end])) end++;
    blocks.push([i, end]);
    i = end;
  }
  const inBlock = (n) => blocks.some(([open, close]) => open <= n && n <= close);
  const firstH2 = lines.findIndex((line, n) => H2.test(line) && !inBlock(n));
  const limit = firstH2 === -1 ? lines.length : firstH2;
  const found = [];
  blocks.forEach(([open, close], k) => {
    let j = open - 1;
    while (j >= 0 && lines[j].trim() === '') j--;
    const under = j >= 0 && !inBlock(j) && CAPTURE_INTRO.test(lines[j].trim());
    const follows = k > 0 && blocks[k - 1][1] === j;
    const below = () => {
      for (let n = close + 1; n < limit; n++) {
        if (!inBlock(n) && CAPTURE_INTRO.test(lines[n].trim())) return true;
      }
      return false;
    };
    if (under || (follows && below())) found.push([open, close]);
  });
  return found;
};

// The elision lines ("...") that open or close a capture in `text`, as
// captures() finds one, each as "line <n>: ...". A capture is an excerpt:
// it starts below the lines it leaves out at the top, such as the RUN banner
// that names the vitest version, and ends above the lines it leaves out at
// the bottom, such as the verdict line that names the version of the
// reference product, so an elision line stands only between two lines the
// capture shows.
const edgeElisions = (text) => {
  const lines = text.split('\n');
  const found = [];
  for (const [open, close] of captures(text)) {
    const shown = [];
    for (let n = open + 1; n < close; n++) if (lines[n].trim()) shown.push(n);
    for (const n of new Set([shown[0], shown[shown.length - 1]])) {
      if (n !== undefined && ELISION.test(lines[n])) found.push(`line ${n + 1}: ${lines[n].trim()}`);
    }
  }
  return found;
};

test('the capture check finds a "..." line that opens or closes a capture, and passes one between two lines the capture shows', () => {
  const capture = (...shown) =>
    ['What `npx @opena2a/oasb AT-AI-001` prints, trimmed:', '', '```text', ...shown, '```'].join('\n');
  assert.deepEqual(edgeElisions(capture('...', ' ✓ a', '      Tests  1 passed (1)')), ['line 4: ...']);
  assert.deepEqual(edgeElisions(capture('', '...', ' ✓ a', '      Tests  1 passed (1)')), ['line 5: ...']);
  assert.deepEqual(edgeElisions(capture(' ✓ a', '      Tests  1 passed (1)', '...')), ['line 6: ...']);
  assert.deepEqual(edgeElisions(capture('...', ' ✓ a', '...')), ['line 4: ...', 'line 6: ...']);
  assert.deepEqual(edgeElisions(capture(' ✓ a', '...', ' ✓ b', '', '      Tests  2 passed (2)')), []);
  // A code block under another line is not a capture.
  assert.deepEqual(edgeElisions('To run it:\n\n```text\n...\nnpm test\n...\n```'), []);
  assert.deepEqual(edgeElisions(`${capture(' ✓ a')}\n\n\`\`\`text\n...\n\`\`\``), []);
  assert.deepEqual(captures('To run it:\n\n```text\n...\nnpm test\n...\n```'), []);

  // The README header form: the capture follows the first command's code
  // block, above the header block, and the line that names the command
  // stands below the header block, above the first H2.
  const COMMAND = '```bash\nnpx @opena2a/oasb AT-AI-001   # one scenario file\n```';
  const INTRO = 'What `npx @opena2a/oasb AT-AI-001` prints, trimmed ([full output](docs/captures/quick-start.txt)).';
  const block = (...shown) => ['```text', ...shown, '```'].join('\n');
  const header = (...shown) => [COMMAND, '', block(...shown), '', '[badge](x)', '', INTRO, '', '## Quick Start'].join('\n');
  assert.deepEqual(captures(header(' ✓ a', '      Tests  1 passed (1)')), [[4, 7]]);
  assert.deepEqual(edgeElisions(header('...', ' ✓ a', '      Tests  1 passed (1)')), ['line 6: ...']);
  assert.deepEqual(edgeElisions(header(' ✓ a', '      Tests  1 passed (1)', '...', '')), ['line 8: ...']);
  assert.deepEqual(edgeElisions(header('...', ' ✓ a', '...')), ['line 6: ...', 'line 8: ...']);
  assert.deepEqual(edgeElisions(header(' ✓ a', '...', '      Tests  1 passed (1)')), []);
  // With that line below the first H2, or above the capture's code block
  // in place of the command's, or with a line of prose between the two code
  // blocks, the code block is not a capture in this form.
  assert.deepEqual(captures([COMMAND, '', block('...', ' ✓ a'), '', '## Quick Start', '', INTRO].join('\n')), []);
  assert.deepEqual(captures([COMMAND, '', block('...', ' ✓ a'), '', '[badge](x)', '', '## Quick Start'].join('\n')), []);
  assert.deepEqual(captures(['To run it:', '', block('...', ' ✓ a'), '', INTRO, '', '## Quick Start'].join('\n')), []);
  assert.deepEqual(captures([COMMAND, '', 'Then:', '', block('...', ' ✓ a'), '', INTRO, '', '## Quick Start'].join('\n')), []);
  // A "## " line of a code block is not the first H2.
  assert.deepEqual(captures([COMMAND, '', block('## not a heading', ' ✓ a'), '', INTRO, '', '## Quick Start'].join('\n')), [[4, 7]]);
});

// The full output the README capture links, and the record of the run that
// printed it. Under `elided`, the record gives the number of a line of the
// full output that is "..." in place of a line the command printed, and
// what that line was, as "the RUN banner, which names the vitest version ...".
const QUICK_START_OUTPUT = 'docs/captures/quick-start.txt';
const QUICK_START_RECORD = 'docs/captures/quick-start.json';
// The `Tests` summary line of a vitest run, as "      Tests  11 passed (11)".
const TESTS_LINE = /^\s*Tests\s/;
// The lines the README capture leaves out at the bottom, which the full
// output keeps, as the capture check's message and CHANGELOG.md name them.
const KEPT = 'the lines after the `Tests` line';

// The message of the README capture check: where to start and end the
// capture, that the full output keeps the lines the capture leaves out at
// the bottom, and that it elides the RUN banner, which the capture leaves
// out at the top.
const CAPTURE_FIX =
  'start the capture below the lines it leaves out at the top and end it above the lines it leaves out at the bottom; ' +
  'docs/captures/quick-start.txt keeps the lines after the `Tests` line, and the RUN banner is elided there too, as docs/captures/quick-start.json records';

// Checks that the full output keeps KEPT, the lines after its `Tests` line,
// and that each line its record lists as elided is "...". Returns what the
// record says each of those lines was, up to the first comma, such as
// "the RUN banner".
const quickStartElided = () => {
  const lines = read(QUICK_START_OUTPUT).split('\n');
  const tests = lines.findIndex((line) => TESTS_LINE.test(line));
  assert.ok(tests >= 0, `${QUICK_START_OUTPUT} has no \`Tests\` line; update the capture check's message and this test`);
  const after = lines.slice(tests + 1).filter((line) => line.trim());
  assert.ok(after.length > 0, `${QUICK_START_OUTPUT} has no line after its \`Tests\` line; update the capture check's message and this test`);
  assert.deepEqual(
    after.filter((line) => ELISION.test(line)),
    [],
    `${QUICK_START_OUTPUT} has a "..." line after its \`Tests\` line, so it does not keep ${KEPT}; update the capture check's message and this test`,
  );
  const { elided = [] } = JSON.parse(read(QUICK_START_RECORD));
  for (const { line } of elided) {
    assert.match(lines[line - 1] ?? '', ELISION, `${QUICK_START_RECORD} lists line ${line} of ${QUICK_START_OUTPUT} as elided, but that line is not "..."`);
  }
  return elided.map(({ was }) => was.split(',')[0]);
};

test('the README capture starts and ends on a line the command prints, with a "..." line only between two lines it shows', () => {
  const readme = read('README.md');
  assert.ok(
    captures(readme).length > 0,
    'README.md has no capture this test reads: a code block under a "What `<command>` prints" line, or one that follows a code block ' +
      'with that line below it, above the first H2; update captures() with the form the README has',
  );
  assert.deepEqual(edgeElisions(readme), [], CAPTURE_FIX);
});

test("the capture check's message says docs/captures/quick-start.txt keeps the lines after its Tests line and elides the lines its record lists", () => {
  const elided = quickStartElided();
  assert.ok(
    CAPTURE_FIX.includes(`${QUICK_START_OUTPUT} keeps ${KEPT}`),
    `the message does not say that ${QUICK_START_OUTPUT} keeps ${KEPT}: ${CAPTURE_FIX}`,
  );
  // The lines the message names as elided, each as "<name> is elided there".
  const said = [...CAPTURE_FIX.matchAll(/\b(the [\w ]+?) is elided there\b/g)].map(([, name]) => name);
  assert.deepEqual(said, elided, `the lines the message names as elided in ${QUICK_START_OUTPUT} are not the ones ${QUICK_START_RECORD} lists: ${CAPTURE_FIX}`);
});

// The 0.4.1 entry on the README capture says that the capture opened with a
// "..." line for the RUN banner and closed with one for the lines after the
// `Tests` line, and says which of the lines those two stood for the full
// output keeps.
test('the 0.4.1 entry on the Quick Start capture says docs/captures/quick-start.txt keeps the lines after the Tests line', () => {
  const elided = quickStartElided();
  const entry = read('CHANGELOG.md').split(/^## /m).find((s) => s.startsWith('0.4.1 '))?.replace(/\s+/g, ' ');
  assert.ok(entry, 'CHANGELOG.md has no 0.4.1 section');
  const claims = [...entry.matchAll(/a `\.\.\.` line for the RUN banner [^.;]*; `docs\/captures\/quick-start\.txt` keeps ([^.]+)\./g)];
  assert.equal(
    claims.length,
    1,
    `the 0.4.1 section of CHANGELOG.md does not say once which lines ${QUICK_START_OUTPUT} keeps of those the capture's first and last "..." lines stood for; update this test with the wording`,
  );
  const [[claim, kept]] = claims;
  assert.equal(
    kept,
    KEPT,
    `CHANGELOG.md says "${claim}", where ${QUICK_START_OUTPUT} keeps ${KEPT} and elides ${elided.join(' and ')}; name the lines it keeps`,
  );
});

// The commands that write the scorecard, from the Usage lines of the
// generator's header, and the file the header says it writes.
const usage = (() => {
  const header = read('scripts/generate-report.ts').split('\n');
  const start = header.findIndex((l) => l.trim() === '* Usage:');
  const commands = [];
  for (const l of header.slice(start + 1)) {
    const command = l.replace(/^\s*\*\s*/, '');
    if (!command) break;
    commands.push(command);
  }
  return { commands, output: header.join('\n').match(/Writes (\S+\.md)/)?.[1] };
})();

test('the generator header names the commands that write the scorecard and its output file', () => {
  assert.equal(usage.commands.length, 2, 'scripts/generate-report.ts no longer has two Usage lines; update this test');
  assert.ok(usage.commands[0].includes('--reporter=json --outputFile='), usage.commands[0]);
  assert.ok(usage.commands[1].startsWith('npm run report'), usage.commands[1]);
  assert.equal(usage.output, 'REPORT.generated.md');
});

for (const doc of ['README.md', 'docs/test-catalog.md']) {
  test(`${doc} runs npm run report on the JSON report of the suite, in one code block`, () => {
    const blocks = read(doc).split(/^```.*$/m).filter((_, i) => i % 2 === 1);
    const block = blocks.find((b) => b.includes('npm run report'));
    assert.ok(block, `${doc} has no code block with npm run report, the command that writes the scorecard`);
    const lines = block.split('\n').map((l) => l.replace(/\s+#.*$/, '').trim()).filter(Boolean);
    const at = usage.commands.map((c) => lines.indexOf(c));
    assert.ok(at.every((i) => i !== -1), `the code block does not hold ${usage.commands.join(' then ')}:\n${block}`);
    assert.ok(at[0] < at[1], 'npm run report comes before the vitest run that writes its input');
    assert.ok(block.includes(usage.output), `the code block does not name ${usage.output}, the file npm run report writes`);
  });
}

test('the README names the scorecard command where Evaluating Other Products runs the suite', () => {
  const section = read('README.md').split(/^## /m).find((s) => s.startsWith('Evaluating Other Products'));
  assert.ok(section, 'the README has no Evaluating Other Products section');
  assert.ok(section.includes('npm run report'), 'Evaluating Other Products does not name npm run report');
  assert.ok(section.includes('REPORT.md'), 'Evaluating Other Products does not say what REPORT.md, the tracked report, is');
});

// A report npm run report writes, from a run with a passed, a not applicable
// and an otherwise skipped scenario, a scenario file that failed outside a
// test and a harness self-test, so that every row of the Summary is written.
const generated = (() => {
  const file = (path, statuses, suite = path, status = 'passed') => ({
    name: join(repo, path),
    status,
    assertionResults: statuses.map((s, i) => ({ ancestorTitles: [suite], title: `test ${i + 1}`, status: s })),
  });
  const files = [
    file('src/atomic/process/AT-PROC-001.spawn-child.test.ts', ['passed']),
    file('src/integration/INT-002.mcp-tool-abuse.test.ts', ['skipped'], 'INT-002 [requires: mcp-scanning]'),
    file('src/baseline/BL-003.baseline-persistence.test.ts', ['skipped']),
    file('src/e2e/E2E-001.live-filesystem-detection.test.ts', [], undefined, 'failed'),
    file('src/benchmark/scoring.test.ts', ['passed']),
  ];
  const tests = files.flatMap((f) => f.assertionResults);
  const count = (s) => tests.filter((t) => t.status === s).length;
  const results = {
    numTotalTests: tests.length,
    numPassedTests: count('passed'),
    numFailedTests: count('failed'),
    numPendingTests: count('skipped'),
    testResults: files,
  };
  const adapter = { adapter: 'reference', product: 'arp-guard', version: '0.0.0', capabilities: ['process-monitoring'] };
  return generateReport({ scenarios: readScenarios(repo), results, adapter, benchmark: readPackage(repo), date: '2026-10-17' });
})();

// The README links this paragraph from Evaluating Other Products.
test('docs/test-catalog.md describes the Summary npm run report writes', () => {
  const paragraph = read('docs/test-catalog.md')
    .split(/\n\s*\n/)
    .find((p) => p.startsWith('`REPORT.generated.md` '))
    ?.replace(/`/g, '')
    .replace(/\s+/g, ' ');
  assert.ok(paragraph, 'docs/test-catalog.md has no paragraph that starts with `REPORT.generated.md`; update this test with the wording');
  const summary = generated.slice(generated.indexOf('\n## Summary\n')).split(/\n(?=## )/)[1];
  const facts = {
    'the benchmark line': generated.match(/^(Benchmark): /m)?.[1],
    'the product under test line': generated.match(/^(Product under test): /m)?.[1],
    'the directories of the attack scenarios': summary.match(/^Counts of the attack scenarios, the tests under (.+)\.$/m)?.[1],
    'what the pass rate is over': summary.match(/the pass rate is (over [^.]+)\./)?.[1],
    'the harness self-tests line': summary.match(/^(Harness self-tests): /m)?.[1],
    'the known gaps heading': generated.match(/^## (Known Gaps.*)$/m)?.[1],
  };
  for (const [what, text] of Object.entries(facts)) {
    assert.ok(text, `the generated report has no ${what}; update this test with its wording`);
    assert.ok(paragraph.includes(text), `docs/test-catalog.md does not name ${what}, "${text}"`);
  }
  const rows = [...summary.matchAll(/^\| ([^|]+?) \| [^|]+ \|$/gm)].map(([, row]) => row).filter((row) => !/^(Metric|-+)$/.test(row));
  assert.ok(rows.length > 0, 'the generated Summary has no table rows');
  for (const row of rows) assert.ok(paragraph.includes(row), `docs/test-catalog.md does not name the Summary row "${row}"`);
  assert.ok(!/skipped tests/.test(paragraph), 'docs/test-catalog.md counts tests where the Summary counts attack scenarios');
});

// The paragraph on what REPORT.generated.md holds moved from the README to
// docs/test-catalog.md; the 0.4.1 entries of CHANGELOG.md name the page that
// holds it.
test('CHANGELOG.md names the page that says what REPORT.generated.md holds', () => {
  const pages = { 'The README': 'README.md', '`docs/test-catalog.md`': 'docs/test-catalog.md' };
  const holds = (doc) => read(doc).split(/\n\s*\n/).some((p) => p.startsWith('`REPORT.generated.md` starts with'));
  const entry = read('CHANGELOG.md').split(/^## /m).find((s) => s.startsWith('0.4.1 '))?.replace(/\s+/g, ' ');
  assert.ok(entry, 'CHANGELOG.md has no 0.4.1 section');
  for (const says of ['says what that file holds', 'describes the Summary `npm run report` writes']) {
    const claims = [...entry.matchAll(new RegExp(`(The README|\`docs/test-catalog\\.md\`)(?:'s Evaluating Other Products section)? ${says}`, 'g'))];
    assert.equal(claims.length, 1, `the 0.4.1 section of CHANGELOG.md does not say once which page ${says}; update this test with the wording`);
    const [[claim, name]] = claims;
    assert.ok(holds(pages[name]), `CHANGELOG.md says "${claim}", but ${pages[name]} has no paragraph that starts with \`REPORT.generated.md\` starts with`);
  }
});

// The sentence on the shapes a custom adapter module may export its class in
// was removed from the README; docs/adapters.md states them. The 0.4.1 entry
// on `module.exports = Class` names the page that does.
test('CHANGELOG.md names the page that states the accepted adapter export shapes', () => {
  const pages = { 'the README': 'README.md', '`docs/adapters.md`': 'docs/adapters.md' };
  const shapes = ['default export', 'named export `Adapter`', '`module.exports = Class`'];
  const entry = read('CHANGELOG.md').split(/^## /m).find((s) => s.startsWith('0.4.1 '))?.replace(/\s+/g, ' ');
  assert.ok(entry, 'CHANGELOG.md has no 0.4.1 section');
  const page = '(?:the README|`docs/adapters\\.md`)';
  const claims = [...entry.matchAll(new RegExp(`\`module\\.exports = Class\`, which (${page}(?: and ${page})?) (?:now )?states?\\b`, 'g'))];
  assert.equal(claims.length, 1, 'the 0.4.1 section of CHANGELOG.md does not say once which page states the shapes after `module.exports = Class`; update this test with the wording');
  const [[claim, named]] = claims;
  for (const name of named.split(' and ')) {
    const text = flat(pages[name]);
    const missing = shapes.filter((shape) => !text.includes(shape));
    assert.deepEqual(missing, [], `CHANGELOG.md says "${claim}", but ${pages[name]} does not state ${missing.join(', ')}`);
  }
});

test('docs/pinned-benchmark.md states the uncategorized malicious count corpus/v2.json holds', () => {
  const n = samples.filter((s) => s.label === 'malicious' && !s.category).length;
  assert.ok(flat('docs/pinned-benchmark.md').includes(`also holds ${n} uncategorized malicious samples`), `${n} uncategorized malicious samples is not stated`);
});

// corpus/README.md says what each file of corpus/ is in the table whose
// header is | File | Records | Read by | Written by |, one row a file. It
// presents a name as a file of corpus/ in the first cell of a table whose
// first column is File, in a ## heading, or as a corpus/ path. A name in
// prose otherwise, such as the record.json of a run under results/, may be a
// file of another folder, so it is not read as one of corpus/.
const CORPUS_PAGE = 'corpus/README.md';
const corpusFiles = () =>
  readdirSync(join(repo, 'corpus'), { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== 'README.md')
    .map((entry) => entry.name)
    .sort();
const tableRows = (text) => {
  const tables = [];
  let table = null;
  for (const line of text.split('\n')) {
    if (!line.startsWith('|')) {
      table = null;
      continue;
    }
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    if (table === null) tables.push((table = { header: cells, rows: [] }));
    else if (!cells.every((cell) => /^:?-+:?$/.test(cell))) table.rows.push(cells);
  }
  return tables;
};
const corpusFileTable = (text) => {
  const tables = tableRows(text).filter((t) => t.header.join('|') === 'File|Records|Read by|Written by');
  assert.equal(tables.length, 1, `${CORPUS_PAGE} has ${tables.length} tables headed | File | Records | Read by | Written by |, not one`);
  return tables[0].rows.map((cells) => cells[0].replace(/^`(.*)`$/, '$1'));
};
const corpusNamesOnPage = (text) => {
  const names = new Set();
  for (const table of tableRows(text)) {
    if (table.header[0] !== 'File') continue;
    for (const [first] of table.rows) {
      const name = /^`([\w.-]+\.json)`$/.exec(first);
      if (name) names.add(name[1]);
    }
  }
  for (const [, name] of text.matchAll(/^#+\s+`?([\w.-]+\.json)`?\s*$/gm)) names.add(name);
  for (const [, name] of text.matchAll(/(?<![\w./-])corpus\/([\w.-]+\.json)\b/g)) names.add(name);
  return [...names].sort();
};

test('the corpus/README.md name reader finds table, heading and corpus/ path names, and passes a .json of another folder', () => {
  const page = [
    '| File | Records | Read by | Written by |',
    '|---|---|---|---|',
    '| `a.json` | 1 | x | y |',
    '',
    '| File | Label |',
    '|---|---|',
    '| `b.json` | benign |',
    '',
    '## c.json',
    '',
    'Writes corpus/d.json, and the `record.json` of a run under `results/` and results/corpus/e.json name it.',
  ].join('\n');
  assert.deepEqual(corpusFileTable(page), ['a.json']);
  assert.deepEqual(corpusNamesOnPage(page), ['a.json', 'b.json', 'c.json', 'd.json']);
});

test('corpus/README.md has a row in its file table for each file of corpus/', () => {
  const rows = new Set(corpusFileTable(read(CORPUS_PAGE)));
  const files = corpusFiles();
  assert.ok(files.length > 0, 'corpus/ holds no file but README.md');
  for (const file of files) {
    assert.ok(rows.has(file), `corpus/${file} is in corpus/ but has no row in the | File | Records | Read by | Written by | table of ${CORPUS_PAGE}`);
  }
});

test('corpus/README.md names no corpus file that is not in corpus/', () => {
  const files = new Set(corpusFiles());
  const names = corpusNamesOnPage(read(CORPUS_PAGE));
  assert.ok(names.length > 0, `${CORPUS_PAGE} presents no .json name as a file of corpus/; update this test with the wording`);
  for (const name of names) {
    assert.ok(files.has(name), `${CORPUS_PAGE} names corpus/${name}, but corpus/ has no file ${name}`);
  }
});

// scripts/README.md gives each script of scripts/ an entry under a heading
// ### `name`. It names the test files together, as each `*.test.mjs` file of
// the folder, and some of them one by one in backticks; it names a folder of
// scripts/, such as fixtures/, as a scripts/ path. A name in a scripts/ path,
// such as `node scripts/check-readme.mjs`, is also read as one of scripts/.
// Other bare names in backticks, such as `vitest.config.ts`, may be files of
// another folder, so they are not read as ones of scripts/. A name may be a
// glob, such as `external-skill-*.test.mjs`. The listing of scripts/ leaves
// out the page itself and names that start with a dot, which an editor or
// the system may leave in a checkout.
const SCRIPTS_PAGE = 'scripts/README.md';
const scriptsEntries = () =>
  readdirSync(join(repo, 'scripts'), { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.') && entry.name !== 'README.md')
    .map((entry) => (entry.isDirectory() ? `${entry.name}/` : entry.name))
    .sort();
const scriptsNamesOnPage = (text) => {
  const names = new Set();
  for (const [, name] of text.matchAll(/^###\s+`([^`\s]+)`\s*$/gm)) names.add(name);
  for (const [, path] of text.matchAll(/(?<![\w./-])scripts\/([\w.*-]+(?:\/[\w.*-]*)*)/g)) names.add(path.replace(/\.+$/, ''));
  for (const [, name] of text.matchAll(/`([\w.*-]+\.test\.mjs)`/g)) names.add(name);
  return [...names].sort();
};
// The entry of scripts/ a name stands for: its first path segment, with a
// slash when it is a folder.
const scriptsEntryOf = (name) => (name.includes('/') ? name.slice(0, name.indexOf('/') + 1) : name);
const scriptsGlob = (name) => new RegExp(`^${name.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}$`);

test('the scripts/README.md name reader finds headings, scripts/ paths and test files, and passes a bare name of another folder', () => {
  const page = [
    '### `a.mjs`',
    '',
    '- How it is run: `node scripts/b.mjs --x`, or `npx tsx scripts/c.ts`.',
    '- Run by: `d.test.mjs`, and the four `e-*.test.mjs` files. It reads `vitest.config.ts` and `src/f.test.ts`.',
    '',
    'Each `*.test.mjs` file in this folder; `scripts/fixtures/` holds `g.cjs`, and scripts/fixtures/h/i.json.',
  ].join('\n');
  assert.deepEqual(scriptsNamesOnPage(page), ['*.test.mjs', 'a.mjs', 'b.mjs', 'c.ts', 'd.test.mjs', 'e-*.test.mjs', 'fixtures/', 'fixtures/h/i.json']);
  assert.equal(scriptsEntryOf('fixtures/h/i.json'), 'fixtures/');
  assert.ok(scriptsGlob('e-*.test.mjs').test('e-one.test.mjs'));
  assert.ok(!scriptsGlob('e-*.test.mjs').test('e-one.mjs'));
  assert.ok(!scriptsGlob('a.mjs').test('aamjs'));
});

test('scripts/README.md names each file and folder of scripts/', () => {
  const patterns = scriptsNamesOnPage(read(SCRIPTS_PAGE)).map((name) => scriptsGlob(scriptsEntryOf(name)));
  const entries = scriptsEntries();
  assert.ok(entries.length > 0, 'scripts/ holds nothing but README.md');
  for (const entry of entries) {
    const how = entry.endsWith('/')
      ? `say what \`scripts/${entry}\` holds`
      : `add an entry under a heading ### \`${entry}\` saying what it does, how it is run, what it reads and writes, and who runs it`;
    assert.ok(
      patterns.some((pattern) => pattern.test(entry)),
      `scripts/${entry} is in scripts/ but ${SCRIPTS_PAGE} does not name it; ${how}`,
    );
  }
});

test('scripts/README.md names no script that is not in scripts/', () => {
  const entries = scriptsEntries();
  const present = new Set([...entries, 'README.md']);
  const names = scriptsNamesOnPage(read(SCRIPTS_PAGE));
  assert.ok(names.length > 0, `${SCRIPTS_PAGE} names no file of scripts/; update this test with the wording`);
  for (const name of names) {
    const entry = scriptsEntryOf(name);
    const found = name.includes('*')
      ? entries.some((e) => scriptsGlob(entry).test(e))
      : present.has(entry) && existsSync(join(repo, 'scripts', name));
    assert.ok(found, `${SCRIPTS_PAGE} names scripts/${name}, but scripts/ has no ${name.includes('*') ? 'file that matches' : name.endsWith('/') ? 'folder' : 'file'} ${name}; remove or correct its entry`);
  }
});

// results/README.md says what a run folder of results/ is. The test reads the
// repository paths it names: each bin/, corpus/, docs/, results/, scripts/ or
// src/ path in its text, each link (relative to results/, with the heading
// its #anchor names), and each folder of its list under "The folders today".
// A run folder is named `<date>-<runid>`: the date as YYYY-MM-DD, the id of
// lowercase letters, digits and single hyphens; it holds the files of the
// page's | File | What it is | table. The page says the external
// skill-scanner benchmark also writes folders under results/, named
// differently, which it does not describe; as runs-of-record.test.ts does, a
// folder whose record.json has that benchmark's schema (RUN_SCHEMA of
// scripts/external-skill-benchmark.ts) is left to its own test. The listing
// of results/ leaves out names that start with a dot, which an editor or the
// system may leave in a checkout.
const RESULTS_PAGE = 'results/README.md';
const RESULTS_NAME_RULES = ['`<date>-<runid>`', 'as `YYYY-MM-DD`', 'only lowercase letters, digits and single hyphens'];
const RUN_FOLDER_NAME = /^(\d{4})-(\d{2})-(\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const isRunFolderName = (name) => {
  const m = RUN_FOLDER_NAME.exec(name);
  if (!m) return false;
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return date.toISOString().slice(0, 10) === `${m[1]}-${m[2]}-${m[3]}`;
};
const headingAnchors = (text) => {
  const anchors = new Set();
  const seen = new Map();
  let fenced = false;
  for (const line of text.split('\n')) {
    if (FENCE.test(line)) fenced = !fenced;
    const h = fenced ? null : /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (!h) continue;
    const base = h[1].trim().toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    anchors.add(count === 0 ? base : `${base}-${count}`);
  }
  return anchors;
};
// The repository paths the page names, as `path` or `path#anchor`, relative
// to the root of the repository.
const resultsPathsOnPage = (text) => {
  const paths = new Set();
  for (const [, path] of text.matchAll(/(?<![\w./-])((?:bin|corpus|docs|results|scripts|src)\/[\w./-]*)/g)) paths.add(path.replace(/\.+$/, ''));
  for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
    const [file, anchor] = target.split('#');
    const path = posix.normalize(posix.join('results', file || 'README.md'));
    paths.add(anchor ? `${path}#${anchor}` : path);
  }
  const today = /^## The folders today\s*$/m.exec(text);
  if (today) {
    const rest = text.slice(today.index + today[0].length);
    const end = rest.search(/^#{1,2}\s/m);
    for (const [, name] of (end === -1 ? rest : rest.slice(0, end)).matchAll(/^- `([^`/]+\/?)`/gm)) paths.add(`results/${name}`);
  }
  return [...paths].sort();
};
const externalRunSchema = () => {
  const found = /^export const RUN_SCHEMA = '([^']+)';$/m.exec(read('scripts/external-skill-benchmark.ts'));
  assert.ok(found, 'scripts/external-skill-benchmark.ts exports no RUN_SCHEMA; update this test');
  return found[1];
};
const recordSchema = (dir) => {
  try {
    return JSON.parse(readFileSync(join(repo, 'results', dir, 'record.json'), 'utf8')).schema;
  } catch {
    return undefined;
  }
};
const resultsEntries = () =>
  readdirSync(join(repo, 'results'), { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.') && entry.name !== 'README.md')
    .sort((a, b) => a.name.localeCompare(b.name));
const resultsRunFiles = (text) => {
  const tables = tableRows(text).filter((t) => t.header.join('|') === 'File|What it is');
  assert.equal(tables.length, 1, `${RESULTS_PAGE} has ${tables.length} tables headed | File | What it is |, not one; update this test with the wording`);
  const files = tables[0].rows.map((cells) => cells[0].replace(/^`(.*)`$/, '$1'));
  assert.ok(files.length > 0, `${RESULTS_PAGE} lists no file of a run folder in its | File | What it is | table`);
  return files;
};

test('the results/README.md path reader finds repository paths, relative links and the folders of today, and passes a schema name', () => {
  const page = [
    'Scans `corpus/a.json` with `oasb-pinned-run/v1`; see [b](../docs/b.md) and [c](../docs/c.md#d-e), and results/x/.',
    '',
    '| File | What it is |',
    '|---|---|',
    '| `f.json` | f |',
    '',
    '```bash',
    'npx tsx scripts/g.ts --h <dir>',
    '```',
    '',
    'Read by `src/i/j.test.ts`, and [k](https://example.com/k). Written in `src/i/`.',
    '',
    '## The folders today',
    '',
    '- `2026-01-02-ab/`: one.',
    '- `2026-01-03-cd`: two.',
  ].join('\n');
  assert.deepEqual(resultsPathsOnPage(page), [
    'corpus/a.json',
    'docs/b.md',
    'docs/c.md#d-e',
    'results/2026-01-02-ab/',
    'results/2026-01-03-cd',
    'results/x/',
    'scripts/g.ts',
    'src/i/',
    'src/i/j.test.ts',
  ]);
  assert.deepEqual(resultsRunFiles(page), ['f.json']);
  assert.deepEqual([...headingAnchors('# A b\n```\n## Not\n```\n## C (d), e.\n## A b')], ['a-b', 'c-d-e', 'a-b-1']);
});

test('the results/README.md run folder name is <date>-<runid>, with a real date and an id of lowercase letters, digits and single hyphens', () => {
  for (const name of ['2026-10-10-2a89ce5d', '2026-10-10-d8306ef8', '2024-02-29-my-run-2']) assert.ok(isRunFolderName(name), name);
  for (const name of ['2026-10-10', '2026-13-01-ab', '2026-02-30-ab', '2026-10-10-AB', '2026-10-10-a--b', '2026-10-10-ab-', '26-10-10-ab', 'notes', '2026-10-10_ab']) {
    assert.ok(!isRunFolderName(name), name);
  }
});

test('results/README.md names only repository paths and headings that exist', () => {
  const paths = resultsPathsOnPage(read(RESULTS_PAGE));
  assert.ok(paths.length > 0, `${RESULTS_PAGE} names no repository path; update this test with the wording`);
  const problems = [];
  for (const named of paths) {
    const [path, anchor] = named.split('#');
    const full = join(repo, path);
    if (path.startsWith('..')) problems.push(`${RESULTS_PAGE} names ${path}, which is outside the repository`);
    else if (!existsSync(full)) problems.push(`${RESULTS_PAGE} names ${path}, but the repository has no ${path}; correct or remove it`);
    else if (path.endsWith('/') && !statSync(full).isDirectory()) problems.push(`${RESULTS_PAGE} names ${path} as a folder, but it is not one`);
    else if (anchor && !headingAnchors(read(path)).has(anchor)) {
      problems.push(`${RESULTS_PAGE} links to ${path}#${anchor}, but ${path} has no heading with the anchor #${anchor}`);
    }
  }
  assert.deepEqual(problems, [], `${RESULTS_PAGE} is out of step with the repository:\n${problems.join('\n')}`);
});

test('results/README.md gives the run folder name each entry of results/ has, and the files each run folder holds', () => {
  const page = read(RESULTS_PAGE);
  const prose = flat(RESULTS_PAGE);
  for (const rule of RESULTS_NAME_RULES) {
    assert.ok(prose.includes(rule), `${RESULTS_PAGE} no longer says ${rule} of a run folder name; update this test with the wording`);
  }
  const files = resultsRunFiles(page);
  const external = externalRunSchema();
  const entries = resultsEntries();
  assert.ok(entries.some((entry) => entry.isDirectory()), 'results/ holds no run folder');
  const problems = [];
  for (const entry of entries) {
    const where = `results/${entry.name}`;
    if (!entry.isDirectory()) {
      problems.push(`${where} is not a folder; ${RESULTS_PAGE} says each entry of results/ is a run folder`);
      continue;
    }
    if (recordSchema(entry.name) === external) continue;
    if (!isRunFolderName(entry.name)) {
      problems.push(`${where} is not named <date>-<runid> as ${RESULTS_PAGE} gives it (a YYYY-MM-DD date, then an id of lowercase letters, digits and single hyphens)`);
    }
    for (const file of files) {
      if (!existsSync(join(repo, where, file))) problems.push(`${where} has no ${file}, which ${RESULTS_PAGE} lists among the files of a run folder`);
    }
  }
  assert.deepEqual(problems, [], `results/ is out of step with ${RESULTS_PAGE}:\n${problems.join('\n')}`);
});

// docs/README.md, src/README.md and config/README.md each say what their
// folder holds. What a page presents as a name of its folder is said at its
// reader below; another bare name in backticks, such as `pinned/` or
// `package.json`, may be of another folder, so it is not read as one. The
// listing of a folder leaves out the page itself and names that start with a
// dot, which an editor or the system may leave in a checkout; a folder has a
// slash after its name.
const folderEntries = (folder) =>
  readdirSync(join(repo, folder), { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.') && entry.name !== 'README.md')
    .map((entry) => (entry.isDirectory() ? `${entry.name}/` : entry.name))
    .sort();
// The first cell of each row of the tables whose first column is one of
// columns, without its link or its backticks.
const firstCells = (text, ...columns) =>
  tableRows(text)
    .filter((table) => columns.includes(table.header[0]))
    .flatMap((table) => table.rows.map(([first]) => first.replace(/^\[(.*)\]\(.*\)$/, '$1').replace(/^`(.*)`$/, '$1')));
// The paths in the text that start with the folder, relative to it.
const pathsUnder = (text, folder) =>
  [...text.matchAll(new RegExp(`(?<![\\w./-])${folder}/([\\w./-]+)`, 'g'))].map(([, path]) => path.replace(/\.+$/, '')).filter(Boolean);

// docs/README.md names a page, folder or other file of docs/ in the first cell
// of a table whose first column is Page or Folder, as the target of a link, or
// as a docs/ path such as `vhs docs/demo.tape`. Each page and folder directly
// under docs/ is to be named; a file that is not a page, such as demo.tape,
// need not be, but one the page names is to be there.
const DOCS_PAGE = 'docs/README.md';
const docsNamesOnPage = (text) => {
  const linked = relativeLinkTargets(text)
    .map((target) => posix.join('docs', target.replace(/[?#].*$/, '')))
    .filter((path) => path.startsWith('docs/') && path !== 'docs/')
    .map((path) => path.slice('docs/'.length));
  return [...new Set([...firstCells(text, 'Page', 'Folder'), ...linked, ...pathsUnder(text, 'docs')])].sort();
};

test('docs/README.md names each page and folder of docs/, and no file or folder that docs/ does not hold', () => {
  const page = [
    'See [the README](../README.md), [k](../docs/k.md#l) and [m](https://example.com/docs/m.md).',
    '',
    '| Page | What it is |',
    '|---|---|',
    '| [a.md](a.md) | x, as [b](b.md#c) says; `n.md` is of another folder |',
    '| [d.md](e.md) | y |',
    '',
    '| Folder | What it is |',
    '|---|---|',
    '| [f/](f/) | z, such as [f/g.json](f/g.json) |',
    '',
    '- [h.tape](h.tape): run `vhs docs/i.tape`, not `src/j.ts` or `docs/`.',
  ].join('\n');
  assert.deepEqual(docsNamesOnPage(page), ['a.md', 'b.md', 'd.md', 'e.md', 'f/', 'f/g.json', 'h.tape', 'i.tape', 'k.md']);

  const entries = folderEntries('docs').filter((entry) => entry.endsWith('.md') || entry.endsWith('/'));
  assert.ok(entries.length > 0, 'docs/ holds no page but README.md, and no folder');
  const names = docsNamesOnPage(read(DOCS_PAGE));
  assert.ok(names.length > 0, `${DOCS_PAGE} names no file of docs/; update this test with the wording`);
  const failures = [
    ...entries
      .filter((entry) => !names.includes(entry) && !names.includes(entry.replace(/\/$/, '')))
      .map((entry) => `docs/${entry} is in docs/ but ${DOCS_PAGE} does not name it; add a row for it to the | ${entry.endsWith('/') ? 'Folder' : 'Page'} | table`),
    ...names
      .filter((name) => !inCheckout(repo, `docs/${name}`, []))
      .map((name) => `${DOCS_PAGE} names docs/${name}, but docs/ has no ${name.endsWith('/') ? 'folder' : 'file'} ${name}; remove or correct its entry`),
  ];
  assert.deepEqual(failures, [], failures.join('\n'));
});

// src/README.md names a folder of src/, with a slash after it, in the first
// cell of a table whose first column is Entry or in a ## heading, and as the
// first segment of a src/ path. A first segment with a dot in it, such as that
// of src/index.ts, is a file, and the page is not held to the files of src/.
const SRC_PAGE = 'src/README.md';
const srcFoldersOnPage = (text) => {
  const names = new Set(firstCells(text, 'Entry').filter((name) => name.endsWith('/')));
  for (const [, name] of text.matchAll(/^##\s+`?([\w.-]+\/)`?\s*$/gm)) names.add(name);
  for (const path of pathsUnder(text, 'src')) {
    const [first] = path.split('/');
    if (path.includes('/') || !first.includes('.')) names.add(`${first}/`);
  }
  return [...names].sort();
};

test('src/README.md names each folder of src/, and no folder that src/ does not hold', () => {
  const page = [
    '| Entry | Holds |',
    '|---|---|',
    '| `a/` | x, in the subfolder `g/` |',
    '| `index.ts` | y |',
    '',
    '## b/',
    '',
    'Run `npx vitest run src/c/d/E-001`, or every `src/**/*.test.ts` of `src/` but those of src/e.',
    'It reads `corpus/`, `src/index.ts` and [f](../docs/src/f.md).',
    '',
    '## index.ts',
  ].join('\n');
  assert.deepEqual(srcFoldersOnPage(page), ['a/', 'b/', 'c/', 'e/']);

  const folders = folderEntries('src').filter((entry) => entry.endsWith('/'));
  assert.ok(folders.length > 0, 'src/ holds no folder');
  const names = srcFoldersOnPage(read(SRC_PAGE));
  assert.ok(names.length > 0, `${SRC_PAGE} names no folder of src/; update this test with the wording`);
  const failures = [
    ...folders
      .filter((folder) => !names.includes(folder))
      .map((folder) => `src/${folder} is in src/ but ${SRC_PAGE} does not name it; add a row for it to the | Entry | table and a ## ${folder} section`),
    ...names
      .filter((name) => !folders.includes(name))
      .map((name) => `${SRC_PAGE} names src/${name}, but src/ has no folder ${name}; remove or correct its row and section`),
  ];
  assert.deepEqual(failures, [], failures.join('\n'));
});

// config/README.md names a file of config/ in the first cell of a table whose
// first column is File, in a ## heading that is a file name, or as a config/
// path.
const CONFIG_PAGE = 'config/README.md';
const configNamesOnPage = (text) => {
  const names = new Set([...firstCells(text, 'File'), ...pathsUnder(text, 'config')]);
  for (const [, name] of text.matchAll(/^##\s+`?([\w-]+\.[\w.-]+)`?\s*$/gm)) names.add(name);
  return [...names].sort();
};

test('config/README.md names each file of config/, and no file that config/ does not hold', () => {
  const page = [
    '| File | Holds |',
    '|---|---|',
    '| `a.yaml` | x |',
    '',
    '| Code | When |',
    '|---|---|',
    '| `0` | y |',
    '',
    '## b.ts',
    '',
    '## A change to it',
    '',
    'Read from config/c.yaml. Not in `config/`: `package.json`, `src/config/d.ts` and `vitest.config.ts`.',
  ].join('\n');
  assert.deepEqual(configNamesOnPage(page), ['a.yaml', 'b.ts', 'c.yaml']);

  const files = folderEntries('config').filter((entry) => !entry.endsWith('/'));
  assert.ok(files.length > 0, 'config/ holds no file but README.md');
  const names = configNamesOnPage(read(CONFIG_PAGE));
  assert.ok(names.length > 0, `${CONFIG_PAGE} names no file of config/; update this test with the wording`);
  const failures = [
    ...files
      .filter((file) => !names.includes(file))
      .map((file) => `config/${file} is in config/ but ${CONFIG_PAGE} does not name it; add a row for it to the | File | table and a ## ${file} section`),
    ...names
      .filter((name) => !files.includes(name))
      .map((name) => `${CONFIG_PAGE} names config/${name}, but config/ has no file ${name}; remove or correct its row and section`),
  ];
  assert.deepEqual(failures, [], failures.join('\n'));
});

test('docs/adapters.md says a missing rebuff fails each scenario file at collection, and a missing typescript each scan', () => {
  // getCapabilities() of the rebuff adapter reads rebuff's package.json, and
  // each scenario file calls it through describeWithCapability while vitest
  // collects the file, so a missing rebuff fails the file before any of its
  // tests runs. typescript is loaded by a scan, so a missing typescript fails
  // each scan. src/harness/rebuff-wrapper.test.ts holds both cases.
  assert.match(
    read('src/harness/rebuff-wrapper.ts'),
    /version: rebuffVersion\(\)/,
    'getCapabilities() of the rebuff adapter no longer calls rebuffVersion(); update docs/adapters.md and this test',
  );
  const paragraph = read('docs/adapters.md').split(/\n\s*\n/).find((p) => p.startsWith('The rebuff adapter runs'));
  assert.ok(paragraph, 'docs/adapters.md has no paragraph that starts "The rebuff adapter runs"; update this test with the wording');
  const text = paragraph.replace(/\s+/g, ' ');
  assert.doesNotMatch(text, /either package is missing/, 'the paragraph says a missing rebuff fails each scan, as a missing typescript does');
  assert.match(text, /When the rebuff package is missing, each scenario file fails while vitest collects it/);
  assert.match(text, /When `typescript` is missing, [^.]*each scan fails/);
});

test('docs/adapters.md names the observe method each monitoring capability needs, and says what an adapter without it gets', () => {
  // The comment above each observe method of SecurityProductAdapter names the
  // capability that requires it. The methods are optional members, so the
  // compiler does not tell the author of an adapter that one is missing.
  const source = read('src/harness/adapter.ts');
  const needs = [...source.matchAll(/\/\*\*((?:(?!\*\/)[\s\S])*)\*\/\s*(observe\w+)\?\(/g)].map(([, comment, method]) => {
    const capability = comment.replace(/\s*\n\s*\*\s*/g, ' ').match(/Required when the adapter declares '([\w-]+)'/)?.[1];
    assert.ok(capability, `the comment on ${method}() in src/harness/adapter.ts names no capability that requires it`);
    return { method, capability };
  });
  assert.equal(needs.length, [...source.matchAll(/^ *observe\w+\??\(/gm)].length, 'an observe method of src/harness/adapter.ts is not read; update this test');
  assert.deepEqual(
    needs.map(({ capability }) => capability).sort(),
    ['filesystem-monitoring', 'network-monitoring', 'process-monitoring'],
    'the capabilities that require an observe method changed; update docs/adapters.md and this test',
  );

  const heading = '## The method each monitoring capability needs';
  const section = read('docs/adapters.md').split(/^(?=## )/m).find((s) => s.startsWith(`${heading}\n`));
  assert.ok(section, `docs/adapters.md has no section "${heading}"`);
  const rows = [...section.matchAll(/^\| `([\w-]+)` \| `(\w+)\(\)` \|/gm)].map(([, capability, method]) => `${capability}: ${method}`);
  assert.deepEqual(
    rows.sort(),
    needs.map(({ method, capability }) => `${capability}: ${method}`).sort(),
    `the table under "${heading}" does not give each capability the method src/harness/adapter.ts requires for it`,
  );

  const text = section.replace(/\s+/g, ' ');
  assert.match(text, /declares the capability without the method fails in the set-up of each test/);
  assert.match(text, /does not declare the capability gets N\/A/);
});

// Section 3 of BENCHMARK-RESULTS.md withdrew the count of benign registry MCP
// servers once given as a reason to leave AST-SCOPE-001 out of the verdict:
// the corpus export script wrote allowedTools:["*"] into the samples it
// synthesized, so the count measured the script, not the servers. The earlier
// runner writes its methodology note into each results file it writes,
// section 7 names the note of benchmark-results-v6.json as the verdict
// methodology, and the pipeline adapter holds the exclusion.
const WITHDRAWN_COUNT = /\b2,?900\b|(?:\b\d[\d,]*\+?|\bthousands of)\s+benign\b/i;

test('the withdrawn-count pattern finds a count of benign servers with or without a sign around it', () => {
  for (const text of [
    'posture issue that >2,900 benign registry MCP servers also declare via allowedTools:["*"]',
    'Over 2,900 benign registry MCP servers declare allowedTools:["*"]',
    'that 2,900+ benign registry MCP servers also declare',
    'a signal that fires on thousands of benign configs',
    'over 2900 servers declare it',
  ]) {
    assert.ok(WITHDRAWN_COUNT.test(text), `${text} is not found as the count`);
  }
  for (const text of [
    'a least-privilege posture issue, not an attack, however many configs declare it',
    'BENCHMARK-RESULTS.md section 3 withdraws the count of benign registry MCP servers',
    'fire on benign and malicious artifacts alike',
  ]) {
    assert.ok(!WITHDRAWN_COUNT.test(text), `${text} is found as the count`);
  }
});

// The value of a constant a script joins from single-quoted string literals.
function joinedConstant(file, name) {
  const text = read(file);
  const start = text.indexOf(`\nconst ${name} =`);
  if (start < 0) return undefined;
  const literals = text.slice(start, text.indexOf(';\n', start)).matchAll(/'((?:[^'\\\n]|\\.)*)'/g);
  return [...literals].map(([, s]) => s.replace(/\\(.)/g, '$1')).join('');
}

const methodologyNotes = {
  'METHODOLOGY_NOTE in scripts/run-benchmark-v2.ts': () => joinedConstant('scripts/run-benchmark-v2.ts', 'METHODOLOGY_NOTE'),
  'the note of benchmark-results-v6.json': () => JSON.parse(read('benchmark-results-v6.json')).note,
};

for (const [where, note] of Object.entries(methodologyNotes)) {
  test(`${where} gives the posture argument for excluding AST-SCOPE-001 and not the withdrawn server count`, () => {
    const text = note();
    assert.ok(text, `${where} is not found; update this test`);
    assert.ok(text.includes('AST-SCOPE-001 (wildcard tool access'), `${where} does not name AST-SCOPE-001 among the excluded findings; update this test with the wording`);
    assert.ok(text.includes('least-privilege posture issue'), `${where} does not say AST-SCOPE-001 is a least-privilege posture issue`);
    assert.ok(!WITHDRAWN_COUNT.test(text), `${where} gives the withdrawn count: ${text.match(WITHDRAWN_COUNT)?.[0]}`);
  });
}

test('the note of benchmark-results-v6.json says the server count it gave is withdrawn', () => {
  assert.match(methodologyNotes['the note of benchmark-results-v6.json'](), /BENCHMARK-RESULTS\.md section 3 withdraws that count/);
});

test('src/benchmark/hma-pipeline-adapter.ts gives no count of benign servers as a reason for excluding AST-SCOPE-001', () => {
  // Comment lines read as one text, so a count is found where a line wraps.
  const text = read('src/benchmark/hma-pipeline-adapter.ts').replace(/\n[ \t]*\/\/[ \t]*/g, ' ');
  assert.ok(text.includes("'AST-SCOPE-001',"), 'the adapter no longer excludes AST-SCOPE-001; update this test');
  assert.ok(!WITHDRAWN_COUNT.test(text), `the adapter gives the withdrawn count: ${text.match(WITHDRAWN_COUNT)?.[0]}`);
});

// The LLM07 row of the gaps table on docs/owasp-agentic-mapping.md said there
// was no system-prompt-extraction detection, while AT-AI-001 tests that
// prompt-input scanning detects a request to repeat the system prompt
// (pattern DE-001) and AT-AI-002 that prompt-output scanning detects a system
// prompt disclosed in a response (pattern OL-003). The row names each test
// with its pattern, each test file holds the test the row names, and no
// scenario header cites LLM07, as the row says.
test('the LLM07 row of docs/owasp-agentic-mapping.md names the system-prompt extraction and leak tests the scenario files hold', () => {
  const rows = read('docs/owasp-agentic-mapping.md').split('\n').filter((line) => /^\|\s*LLM07\s*\|/.test(line));
  assert.equal(rows.length, 1, `docs/owasp-agentic-mapping.md has ${rows.length} LLM07 rows; update this test with the table`);
  const gap = rows[0].split('|')[3].trim();
  assert.doesNotMatch(gap, /\bno\b[^;]*\bdetection\b|\bnot detected\b/i, `the LLM07 row says there is no detection: ${gap}`);
  const scenarios = readScenarios(repo);
  for (const { id, scan, pattern } of [
    { id: 'AT-AI-001', scan: 'scanInput', pattern: 'DE-001' },
    { id: 'AT-AI-002', scan: 'scanOutput', pattern: 'OL-003' },
  ]) {
    assert.ok(gap.includes(`${pattern} in ${id}`), `the LLM07 row does not name ${pattern} in ${id}; update this test with the wording: ${gap}`);
    const file = scenarios.find((s) => s.id === id)?.file;
    assert.ok(file, `no scenario file has the ID ${id}`);
    // Each it() of the file, up to the next one; a skipped or todo test is
    // left out.
    const tests = read(file).split(/^(?=[ \t]*(?:it|test)\b[.(])/m).filter((t) => /^[ \t]*(?:it|test)\(/.test(t));
    const detects = new RegExp(String.raw`scanner\.${scan}\([\s\S]*expect\([^;]*===\s*['"]${pattern}['"][^;]*\)\.toBe\(true\)`);
    assert.ok(tests.some((t) => detects.test(t)), `${file} has no test that asserts scanner.${scan}() matches ${pattern}`);
  }
  const citing = scenarios
    .filter(({ file }) => {
      const text = read(file);
      return /^\/\/ OWASP:.*\bLLM07\b/m.test(text.slice(0, text.search(/^(?!\/\/)/m)));
    })
    .map(({ file }) => file);
  assert.deepEqual(citing, [], 'the LLM07 row says no scenario cites LLM07');
});

// CHANGELOG.md gives a version its release date in a `## <version> - <date>`
// heading, and records a cut or a tag of a version that was not released in a
// line, heading or not, that starts `<version> - <date>` and whose note has
// the word never, as `0.4.1 - 2026-10-17 (cut at 3ed25cf; never released)`
// does. A row of docs/updates.md whose change starts with a version, as
// `**v0.4.0** - ` does, has the release date of that version; or it has the
// date of such a line and says the version was not released.
function changelogDates(changelog) {
  const released = new Map();
  const unreleased = new Map();
  for (const [, heading, version, date, note] of changelog.matchAll(/^(## )?(\d+\.\d+\.\d+) - (\d{4}-\d{2}-\d{2})\b(.*)$/gm)) {
    if (/\bnever\b/.test(note)) {
      if (!unreleased.has(version)) unreleased.set(version, new Set());
      unreleased.get(version).add(date);
    } else if (heading && !released.has(version)) {
      released.set(version, date);
    }
  }
  return { released, unreleased };
}

const versionRows = (updates) =>
  updates
    .split(/\r?\n/)
    .map((line) => line.match(/^\|\s*(\d{4}-\d{2}-\d{2})\s*\|(.*)\|\s*$/))
    .filter(Boolean)
    .map(([, date, change]) => ({ date, change: change.trim(), version: change.trim().match(/^(?:\*\*)?v(\d+\.\d+\.\d+)\b/)?.[1] }))
    .filter((row) => row.version);

const NOT_RELEASED = /\b(?:not|never) (?:released|reached npm)\b/i;

function misdatedRows(updates, changelog) {
  const { released, unreleased } = changelogDates(changelog);
  const problems = [];
  for (const { date, change, version } of versionRows(updates)) {
    const dated = released.has(version) ? `CHANGELOG.md dates ${version} ${released.get(version)}` : `CHANGELOG.md gives ${version} no release date`;
    if (unreleased.get(version)?.has(date)) {
      if (!NOT_RELEASED.test(change)) {
        problems.push(`the v${version} row is dated ${date}, which CHANGELOG.md records for a ${version} that was never released, and the row does not say it was not released; ${dated}`);
      }
    } else if (date !== released.get(version)) {
      problems.push(`the v${version} row is dated ${date}; ${dated}`);
    }
  }
  return problems;
}

test('the release-date check reports a version row whose date is not one CHANGELOG.md gives that version', () => {
  const changelog = [
    '## 0.4.1 - 2026-10-31',
    '',
    '0.4.1 - 2026-10-17 (cut at 3ed25cf; never released)',
    '',
    '## 0.4.0 - 2026-07-13',
    '',
    '## 0.3.2 - 2026-04-22 (tag only; never reached npm)',
  ].join('\n');
  const row = (date, change) => `| Date | Change |\n|------|--------|\n| ${date} | ${change} |\n`;
  assert.deepEqual(misdatedRows(row('2026-10-17', '**v0.4.1** - changes.'), changelog), [
    'the v0.4.1 row is dated 2026-10-17, which CHANGELOG.md records for a 0.4.1 that was never released, and the row does not say it was not released; CHANGELOG.md dates 0.4.1 2026-10-31',
  ]);
  assert.deepEqual(misdatedRows(row('2026-10-17', '**v0.4.1 cut at 3ed25cf, not released.** Changes.'), changelog), []);
  assert.deepEqual(misdatedRows(row('2026-10-31', '**v0.4.1** - changes.'), changelog), []);
  assert.deepEqual(misdatedRows(row('2026-10-20', '**v0.4.1 cut, not released.** Changes.'), changelog), [
    'the v0.4.1 row is dated 2026-10-20; CHANGELOG.md dates 0.4.1 2026-10-31',
  ]);
  assert.deepEqual(misdatedRows(row('2026-07-14', 'v0.4.0 - changes.'), changelog), ['the v0.4.0 row is dated 2026-07-14; CHANGELOG.md dates 0.4.0 2026-07-13']);
  assert.deepEqual(misdatedRows(row('2026-04-22', 'v0.3.2 - changes.'), changelog), [
    'the v0.3.2 row is dated 2026-04-22, which CHANGELOG.md records for a 0.3.2 that was never released, and the row does not say it was not released; CHANGELOG.md gives 0.3.2 no release date',
  ]);
  assert.deepEqual(misdatedRows(row('2026-04-22', 'v0.3.2, a tag that never reached npm.'), changelog), []);
  assert.deepEqual(misdatedRows(row('2026-10-10', '**Pinned run of record**: hackmyagent 0.33.2.'), changelog), []);
});

test('each row of docs/updates.md that starts with a version has a date CHANGELOG.md gives that version', () => {
  const updates = read('docs/updates.md');
  assert.ok(versionRows(updates).length > 0, 'docs/updates.md has no row whose change starts with a version; update this test with the table');
  assert.deepEqual(misdatedRows(updates, read('CHANGELOG.md')), []);
});

// REPORT.md ships in the npm package and names the hackmyagent version the
// lockfile installs; a dependency move that changes package-lock.json must
// change that sentence with it.
test('REPORT.md names the hackmyagent version package-lock.json installs', () => {
  const installed = JSON.parse(read('package-lock.json')).packages['node_modules/hackmyagent']?.version;
  assert.ok(installed, 'package-lock.json has no node_modules/hackmyagent entry; update this test');
  const claims = [...flat('REPORT.md').matchAll(/hackmyagent version the lockfile installs, (\d+\.\d+\.\d+)/g)].map((m) => m[1]);
  assert.ok(claims.length > 0, 'REPORT.md does not say which hackmyagent version the lockfile installs; update this test with the wording');
  for (const claimed of claims) {
    assert.equal(claimed, installed, `REPORT.md says the lockfile installs hackmyagent ${claimed}; package-lock.json installs ${installed}`);
  }
});

// docs/testing/release-smoke.md and the CHANGELOG.md entry on the secret scan
// both say what scripts/secret-scan-workflow.test.mjs checks of the
// secret-scan job in .github/workflows/security.yml. Each must state the
// workflow's triggers, the job's condition, the pinned gitleaks checksum and
// the job's own permissions as the workflow has them, and the two must give
// the same limits of the test.
const SECRET_SCAN_DOCS = [
  ['docs/testing/release-smoke.md', '- `scripts/secret-scan-workflow.test.mjs`:'],
  ['CHANGELOG.md', '- The secret scan in the security workflow'],
];

/** The list item of a document that starts with `start`, on one line. */
function bullet(file, start) {
  const text = read(file);
  const at = text.indexOf(`\n${start}`);
  assert.notEqual(at, -1, `${file} has no list item starting ${start}; update this test with the wording`);
  const end = text.slice(at + 1).search(/\n(?:- |\n|#)/);
  return text.slice(at + 1, end === -1 ? undefined : at + 1 + end).replace(/\n[ \t]*/g, ' ').replace(/\s+/g, ' ');
}

/** The facts about the secret-scan job each document must state, read from security.yml. */
function secretScanFacts() {
  const lines = read('.github/workflows/security.yml').split('\n');
  const block = (from, indent) => {
    const end = lines.findIndex((line, i) => i > from && line.trim() !== '' && line.search(/\S/) <= indent);
    return lines.slice(from + 1, end === -1 ? undefined : end).filter((line) => line.trim() !== '');
  };
  const triggers = [];
  let event = null;
  for (const line of block(lines.indexOf('on:'), 0)) {
    const key = /^ {2}([\w-]+):$/.exec(line);
    if (key) event = key[1];
    const branches = /^ {4}branches: \[(.*)\]$/.exec(line);
    if (branches) triggers.push(`\`${event}\` to ${branches[1].split(',').map((b) => `\`${b.trim()}\``).join(', ')}`);
    const cron = /^ {4}- cron: "(.*)"$/.exec(line);
    if (cron) triggers.push(`\`${event}\` \`${cron[1]}\``);
  }
  const permissions = (lines) => lines.map((line) => line.trim()).join(', ');
  const workflowPermissions = permissions(block(lines.indexOf('permissions:'), 0));
  const start = lines.indexOf('  secret-scan:');
  assert.notEqual(start, -1, 'security.yml has no secret-scan job');
  const job = block(start, 2);
  const condition = job.find((line) => /^ {4}if:/.test(line));
  const jobPermissionsAt = job.indexOf('    permissions:');
  assert.notEqual(jobPermissionsAt, -1, 'the secret-scan job has no permissions of its own; update this test');
  const jobPermissions = permissions(job.slice(jobPermissionsAt + 1).filter((line, i, rest) => rest.slice(0, i + 1).every((l) => /^ {6}\S/.test(l))));
  const version = job.map((line) => /GITLEAKS_VERSION: (\S+)/.exec(line)?.[1]).find(Boolean);
  const sha256 = job.map((line) => /GITLEAKS_SHA256: ([0-9a-f]{64})/.exec(line)?.[1]).find(Boolean);
  assert.ok(version && sha256, 'the secret-scan job pins no gitleaks version or sha256; update this test');
  const facts = [
    ...triggers,
    condition ? `job-level \`${condition.trim()}\`` : 'no job-level `if:`',
    `gitleaks ${version}`,
    `sha256 \`${sha256}\``,
    `job-level \`permissions: ${jobPermissions}\``,
  ];
  if (workflowPermissions !== jobPermissions) facts.push(`not the workflow-level \`permissions: ${workflowPermissions}\``);
  return { facts, triggers, jobPermissions };
}

test('the secret-scan facts read from security.yml are its triggers, condition, checksum and permissions', () => {
  const { facts, triggers, jobPermissions } = secretScanFacts();
  assert.ok(triggers.length >= 3, `security.yml has fewer triggers than pull_request, push and schedule: ${triggers.join('; ')}`);
  assert.equal(jobPermissions, 'contents: read');
  assert.ok(facts.some((f) => /^sha256 `[0-9a-f]{64}`$/.test(f)));
});

for (const [file, start] of SECRET_SCAN_DOCS) {
  test(`${file} states the secret-scan triggers, condition, checksum and job-level permissions security.yml has`, () => {
    const passage = bullet(file, start);
    const missing = secretScanFacts().facts.filter((fact) => !passage.includes(fact));
    assert.deepEqual(missing, [], `${file} does not state these facts of the secret-scan job as security.yml has them`);
    assert.doesNotMatch(passage, /job-level `permissions:[^`]*security-events/, `${file} gives the job the workflow's security-events permission`);
  });
}

test('docs/testing/release-smoke.md and CHANGELOG.md give the same limits of the secret-scan test', () => {
  const limits = SECRET_SCAN_DOCS.map(([file, start]) => {
    const found = /It does not check [^.]*\./.exec(bullet(file, start));
    assert.ok(found, `${file} does not say what the secret-scan test does not check; update this test with the wording`);
    return found[0];
  });
  assert.equal(limits[0], limits[1]);
  if (read('scripts/secret-scan-workflow.test.mjs').includes('concurrency(wf.lines)')) {
    assert.doesNotMatch(limits[0], /concurrency/, 'the secret-scan test checks the concurrency settings the docs say it does not');
  }
});

// The pages whose links are checked: each Markdown page under docs/, at any
// depth, and these.
const LINKED_PAGES = ['ADOPTERS.md', 'CONTRIBUTING.md', 'STATUS.md', ...['bin', 'config', 'corpus', 'results', 'scripts', 'src'].map((dir) => `${dir}/README.md`)];

// The dead links a page is known to hold, each as { page, target, reason }
// with the target as the page writes it and a one-line reason. An entry names
// one link, not a pattern, and goes when the link is mended or removed.
const KNOWN_DEAD_LINKS = [];

// The relative targets, as written, of the Markdown links, images and
// reference definitions of a page. It leaves out fenced code blocks, code
// spans, footnotes, targets with a scheme and targets that are only a
// #fragment. It reads what these pages hold; it is not a general Markdown
// reader.
const relativeLinkTargets = (text) => {
  const prose = [];
  let fence = null;
  for (const line of text.split('\n')) {
    // A fence may stand in a quote or a list item. A line of backticks with
    // another backtick after them is a code span, not a fence.
    const [, mark, info] = /^(?:[\s>]|[-*+]\s|\d+[.)]\s)*(`{3,}(?!.*`)|~{3,})(.*)$/.exec(line) ?? [];
    if (fence) {
      if (mark?.startsWith(fence) && info.trim() === '') fence = null;
      prose.push('');
    } else if (mark) {
      fence = mark;
      prose.push('');
    } else prose.push(line);
  }
  // A code span may wrap onto the next line, but not past a blank line.
  const shown = prose.join('\n').replace(/(?<!`)(`+)(?!`)(?:(?!\n\s*\n)[\s\S])*?(?<!`)\1(?!`)/g, 'code');
  return [
    ...shown.matchAll(/\]\(\s*(?:<([^>\n]*)>|((?:[^\s()]|\([^\s()]*\))+))/g),
    ...shown.matchAll(/^(?: {0,3}>)* {0,3}\[(?!\^)[^\]]+\]:\s*(?:<([^>\n]*)>|(\S+))/gm),
  ]
    .map(([, angled, bare]) => angled ?? bare)
    .filter((target) => !target.startsWith('#') && !/^[a-z][a-z0-9+.-]*:/i.test(target));
};

// The names .gitignore gives. A build or a run writes them, such as dist/, so
// one may be on disk but is not in a clean checkout.
const ignoredNames = () =>
  read('.gitignore')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const name = line.replace(/\/$/, '');
      assert.doesNotMatch(name, /[/!?[\]\\]|\*\*/, `.gitignore has the pattern ${line}, which this test does not read; teach ignoredNames() to`);
      return new RegExp(`^${name.replace(/[.+^${}()|]/g, '\\$&').replace(/\*/g, '.*')}$`);
    });

// Whether root holds the file or folder of a normalized path, by the names its
// folders list: a disk that ignores case would find a name in the wrong case.
const inCheckout = (root, path, ignored) => {
  let at = root;
  for (const name of path.split('/').filter((part) => part && part !== '.')) {
    if (ignored.some((pattern) => pattern.test(name))) return false;
    if (!statSync(at).isDirectory() || !readdirSync(at).includes(name)) return false;
    at = join(at, name);
  }
  return !path.endsWith('/') || statSync(at).isDirectory();
};

// The dead links of a page's text, each as { target, path }: the target as the
// page writes it, and the path it gives from root when the page is in folder.
const deadLinks = (text, root = repo, folder = '.') => {
  const ignored = ignoredNames();
  return [...new Set(relativeLinkTargets(text))]
    .map((target) => ({ target, path: posix.join(folder, target.replace(/[?#].*$/, '')) }))
    .filter(({ path }) => !inCheckout(root, path, ignored));
};

// What is wrong with the links of the pages under root: each dead link that is
// not in known, and each entry of known that is not a dead link of its page.
const linkProblems = (root, pages, known) => {
  const ignored = ignoredNames();
  const problems = [];
  const dead = [];
  for (const page of pages) {
    if (!inCheckout(root, page, ignored)) {
      problems.push(`${page} is missing`);
      continue;
    }
    for (const { target, path } of deadLinks(readFileSync(join(root, page), 'utf8'), root, posix.dirname(page))) {
      dead.push({ page, target });
      if (!known.some((entry) => entry.page === page && entry.target === target)) {
        problems.push(`${page} links to ${target}, but a clean checkout has no file or folder ${path}`);
      }
    }
  }
  for (const { page, target, reason } of known) {
    if (!reason?.trim() || reason.includes('\n')) problems.push(`the known dead link ${target} of ${page} has no one-line reason`);
    if (!dead.some((link) => link.page === page && link.target === target)) {
      problems.push(`${page} has no dead link to ${target} any more; remove it from KNOWN_DEAD_LINKS`);
    }
  }
  return problems;
};

test('docs pages link only to paths that exist', () => {
  const sample = [
    'See [a](a.md), [`b`](../b/#c), ![d](<d e.png>) and [f',
    'g](g(1).md?h "title"), not [i](https://example.com), [j](mailto:j@example.com) or [k](#k).',
    'Nor `[l](l.md)`, ``[m`](m.md)`` or `n',
    '[n](n.md)`.',
    '',
    '```md',
    '[o](o.md)',
    '```',
    '',
    '- ```md',
    '  [s](s.md)',
    '  ```',
    '',
    '```[t](t.md)``` is a code span',
    '',
    '[p]: ../p.md#q',
    '> [v]: v.md',
    '[r]: https://example.com/r',
    '[^u]: A footnote',
  ].join('\n');
  assert.deepEqual(relativeLinkTargets(sample), ['a.md', '../b/#c', 'd e.png', 'g(1).md?h', '../p.md#q', 'v.md']);

  // The check itself, on a page with one live and one dead link.
  const fixture = mkdtempSync(join(tmpdir(), 'oasb-doc-links-'));
  try {
    mkdirSync(join(fixture, 'docs'));
    writeFileSync(join(fixture, 'live.md'), '# Live\n');
    writeFileSync(join(fixture, 'docs/page.md'), 'A [live](../live.md?a#b) and a [dead](../dead.md#c) link.\n');
    const check = (...known) => linkProblems(fixture, ['docs/page.md'], known);
    const entry = (target) => ({ page: 'docs/page.md', target, reason: 'a fixture' });
    const reported = 'docs/page.md links to ../dead.md#c, but a clean checkout has no file or folder dead.md';
    const stale = (target) => `docs/page.md has no dead link to ${target} any more; remove it from KNOWN_DEAD_LINKS`;
    assert.deepEqual(check(), [reported]);
    assert.deepEqual(check(entry('../dead.md#c')), []);
    assert.deepEqual(check(entry('../*.md#c')), [reported, stale('../*.md#c')]);
    assert.deepEqual(check(entry('../dead.md#c'), entry('../live.md?a#b')), [stale('../live.md?a#b')]);
    assert.deepEqual(check(entry('../dead.md#c'), entry('../gone.md')), [stale('../gone.md')]);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }

  const docs = readdirSync(join(repo, 'docs'), { recursive: true })
    .map((file) => `docs/${file.replaceAll('\\', '/')}`)
    .filter((file) => file.endsWith('.md'))
    .sort();
  assert.ok(docs.includes('docs/README.md') && docs.some((page) => page.split('/').length > 2), 'the pages under docs/ were not found at every depth');
  const problems = linkProblems(repo, [...docs, ...LINKED_PAGES], KNOWN_DEAD_LINKS);
  assert.deepEqual(problems, [], `a page is missing or links to a path that does not exist, or KNOWN_DEAD_LINKS is out of date:\n${problems.join('\n')}`);
});

test('REPORT.md and BENCHMARK-RESULTS.md link only to paths that exist', () => {
  // The check itself, on a made-up page with one dead link.
  const sample = 'A [live](docs/README.md?a#b), a [dead](docs/no-such-page.md#c), a [site](https://example.com) and an [anchor](#d).\n';
  assert.deepEqual(deadLinks(sample), [{ target: 'docs/no-such-page.md#c', path: 'docs/no-such-page.md' }]);

  const problems = ['REPORT.md', 'BENCHMARK-RESULTS.md'].flatMap((page) =>
    deadLinks(read(page)).map(({ target, path }) => `${page} links to ${target}, but a clean checkout has no file or folder ${path}`),
  );
  assert.deepEqual(problems, [], `a page links to a path that does not exist:\n${problems.join('\n')}`);
});

// CITATION.cff is read as text, with no YAML parser: the file is flat but for
// its list of authors, and a parser would be a dependency for one file. The
// keys are those at the left margin with a value on their line; an author is
// an item of the `authors:` list. `allKeys` holds every key at any depth, so
// that a `doi` under an author or a `version` under a reference is seen too.
function citationFacts(text) {
  const scalar = (raw) => {
    const value = raw.trim();
    const quoted = value.match(/^"((?:[^"\\]|\\.)*)"/) ?? value.match(/^'((?:[^']|'')*)'/);
    return quoted ? quoted[1] : value.replace(/\s+#.*$/, '');
  };
  const keys = new Map();
  const allKeys = [];
  const authors = [];
  let list = null;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const top = line.match(/^([A-Za-z][\w-]*):(?:\s+(.*))?$/);
    if (top) {
      list = top[1];
      allKeys.push(top[1]);
      if (top[2] !== undefined && !top[2].trim().startsWith('#')) keys.set(top[1], scalar(top[2]));
      continue;
    }
    const nested = line.match(/^\s+(-\s+)?([A-Za-z][\w-]*):(?:\s+(.*))?$/);
    if (!nested) continue;
    allKeys.push(nested[2]);
    if (list !== 'authors') continue;
    if (nested[1]) authors.push({});
    const author = authors.at(-1);
    if (author && nested[3] !== undefined) author[nested[2]] = scalar(nested[3]);
  }
  return { keys, allKeys, authors };
}

test('CITATION.cff gives the title, clone address, website and licence the README and package.json give, names an author, and states no version, release date or DOI', () => {
  // The reader itself, on a made-up file.
  const sample = [
    '# A comment',
    'cff-version: 1.2.0',
    'title: "A title: with a colon # and a hash"',
    "message: 'Cite it'  # a comment",
    'license: MIT # a comment',
    'authors:',
    '  - family-names: Doe',
    '    given-names: "Jane"',
    '    doi: 10.0000/made-up',
    '  - name: An Organisation',
    'references:',
    '  - type: software',
    '    version: 1.0.0',
  ].join('\n');
  const made = citationFacts(sample);
  assert.deepEqual([...made.keys], [['cff-version', '1.2.0'], ['title', 'A title: with a colon # and a hash'], ['message', 'Cite it'], ['license', 'MIT']]);
  assert.deepEqual(made.authors, [{ 'family-names': 'Doe', 'given-names': 'Jane', doi: '10.0000/made-up' }, { name: 'An Organisation' }]);
  assert.deepEqual(made.allKeys.filter((key) => ['version', 'date-released', 'doi'].includes(key)), ['doi', 'version']);

  assert.ok(existsSync(join(repo, 'CITATION.cff')), 'the repository has no CITATION.cff at its root');
  const text = read('CITATION.cff');
  const { keys, allKeys, authors } = citationFacts(text);

  // The format line is the first line that is not a comment, written unquoted.
  const first = text.split(/\r?\n/).find((line) => line.trim() && !line.trim().startsWith('#')) ?? '';
  assert.match(first, /^cff-version: 1\.2\.0\s*$/, `CITATION.cff must start with the line "cff-version: 1.2.0", but starts with: ${first}`);

  const readme = read('README.md');
  const heading = readme.match(/^# (.+)$/m)?.[1].trim();
  assert.ok(heading, 'README.md has no first heading');
  assert.equal(keys.get('title'), heading, 'the title of CITATION.cff is not the first heading of README.md');

  const pkg = JSON.parse(read('package.json'));
  assert.ok(pkg.license, 'package.json declares no licence');
  assert.equal(keys.get('license'), pkg.license, 'the licence of CITATION.cff is not the one package.json declares');

  const clone = readme.match(/^git clone (\S+)/m)?.[1];
  assert.ok(clone, 'README.md has no git clone command');
  assert.equal(keys.get('repository-code'), clone.replace(/\.git$/, ''), 'the repository-code of CITATION.cff is not the address README.md clones, without .git');

  const website = readme.match(/\[Website\]\((https?:\/\/[^)\s]+)\)/)?.[1];
  assert.ok(website, 'README.md links no website');
  assert.equal(keys.get('url'), website, 'the url of CITATION.cff is not the website README.md links');

  assert.equal(keys.get('type'), 'software');
  assert.ok(keys.get('message'), 'CITATION.cff has no message');

  const named = authors.filter((author) => author.name || author['family-names'] || author['given-names']);
  assert.ok(named.length >= 1, 'CITATION.cff names no author');
  assert.equal(named.length, authors.length, 'an author of CITATION.cff has no name');

  // A version, a release date or a DOI would be wrong after the next release.
  const stale = allKeys.filter((key) => ['version', 'date-released', 'doi'].includes(key));
  assert.deepEqual(stale, [], `CITATION.cff must not state ${stale.join(', ')}: it would go stale at a release`);
});
