// The tests that time scripts/check-readme.mjs: each holds the processor time
// of the check on a large page to a bound. The other tests of the check are
// in check-readme.test.mjs. They run there one after another, and these took
// near half of that file's time, so in a file of their own node --test runs
// them beside the rest.
// Run with: npm run test:scripts (node --test).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, DATED, DATED_LINK, datedPage } from './check-readme-fixtures.mjs';

// A timed test holds the growth of the check's processor time with its
// input: it checks the same kind of page at two sizes, the size n that the
// test names and 2n, and holds the time at 2n under GROWTH times the time
// at n (assertCheckTime). A check that reads its input in linear time takes
// about twice the time at twice the size, and less where the start of its
// process is most of it; one whose time grows with the square of the size
// takes about four times. Both times are of the same host, one just after
// the other, so a slower or a busier one moves both and not their ratio.
// A call that passes clearly stops after one run of each size: with the time
// at 2n under EARLY times the time at n, the check passes. EARLY is 2.5, as
// a fault that grows with the square gives about 4, and would need the one
// run at n slowed by 60% to read 2.5. Any other call goes on to TIMED_RUNS
// runs of each size and holds the least time at 2n under GROWTH times the
// least at n: what a run adds to the time its work needs (a cold cache, a
// slower core) is above zero, so the least of some runs is the closest to
// that time. The runs of the two sizes are made in turn, so that what slows
// the host for a while slows runs of both.
// These tests held the time at n under 50 times that of one run of the
// check on the bare README, about 50 ms, which moved with the runner: on
// ubuntu-latest with Node.js 20, 2,588 ms for the page of 50,000 list items
// and 50,000 blank lines was 38 ms over 50 times a bare README of 51 ms.
// The start of the process, those 50 ms, is in both times and pulls their
// ratio towards 1, so the growth shows where the work at n is well over
// it; the times that the comments of these tests record for the behaviour
// each guards against are of 3.3 seconds and more at n.
const GROWTH = 3;
const EARLY = 2.5;
const TIMED_RUNS = 3;

// Assert that the check of the page that `what` names takes under GROWTH
// times the processor time at size 2n that it takes at size n, or under
// EARLY times in the first run of each, which ends the call.
// `timed(size)` runs the check on the page of that size with cpuTime,
// asserts what the test holds of its result, and gives it back.
function assertCheckTime(n, timed, what) {
  const least = new Map([[n, Infinity], [2 * n, Infinity]]);
  for (let run = 0; run < TIMED_RUNS; run++) {
    for (const size of least.keys()) {
      const r = timed(size);
      assert.ok(Number.isFinite(r.cpuMs), `the check wrote no processor time for ${what} at size ${size}`);
      least.set(size, Math.min(least.get(size), r.cpuMs));
    }
    if (run === 0 && least.get(2 * n) < EARLY * least.get(n)) return;
  }
  const [once, twice] = least.values();
  assert.ok(
    twice < GROWTH * once,
    `${twice.toFixed(0)} ms of processor time for ${what} at size ${2 * n}, over ${GROWTH} times the ${once.toFixed(0)} ms at size ${n}`,
  );
}

// One timed test keeps the bound that all of them had: the processor time
// of the check on its input under CPU_RATIO times that of the check on the
// bare README, HEAD alone with docs/guide.md as check('') writes them, run
// on the same host just after it (assertCheckTimeOfBare). Its line of
// backtick runs of lengths 1, 2, 3, ... holds about the square root of
// twice its length in runs, and the behaviour it guards against read the
// line once for each run, so its time grew with the length to the power
// 1.5: 2.8 times at twice the length, which GROWTH lets pass.
const CPU_RATIO = 50;

// Assert that the check's process wrote its processor time, `r.cpuMs` of
// check() with cpuTime, for the input that `what` names, and that it is
// under CPU_RATIO times that of the check on the bare README, run here.
function assertCheckTimeOfBare(r, what) {
  assert.ok(Number.isFinite(r.cpuMs), `the check wrote no processor time for ${what}`);
  const bare = check('', {}, [], { cpuTime: true });
  assert.equal(bare.status, 0, bare.stderr);
  assert.ok(Number.isFinite(bare.cpuMs), 'the check wrote no processor time for the bare README');
  assert.ok(
    r.cpuMs < CPU_RATIO * bare.cpuMs,
    `${r.cpuMs.toFixed(0)} ms of processor time for ${what}, over ${CPU_RATIO} times the ${bare.cpuMs.toFixed(0)} ms of the bare README`,
  );
}

// A line of backtick runs of lengths 1, 2, 3, ..., each followed by x, so
// that no run closes another, about `size` characters long.
const unclosedRuns = (size) => {
  const runs = [];
  for (let length = 1, total = 0; total < size; total += length + 1, length++) runs.push(`${'`'.repeat(length)}x`);
  return runs.join('');
};

test(`a 1 MB line of backtick runs of different lengths, none of them closed, is checked in under ${CPU_RATIO} times the processor time of the bare README`, () => {
  // Each run was read to the end of the line for a run of its length: this
  // line took 6.4 seconds. A line of twice the length holds 1.4 times the
  // runs, so that took 2.8 times as long, under GROWTH: this test holds the
  // time of the line against the bare README's (assertCheckTimeOfBare).
  const line = unclosedRuns(1 << 20);
  const r = check(`${line}\n`, {}, [], { cpuTime: true });
  const what = `a line of ${line.length} characters`;
  assert.equal(r.status, 0, r.stderr);
  assertCheckTimeOfBare(r, what);
});

test(`a line of 100,000 tags inside a <textarea> or <script>, which no end tag ends or one ends at the end of the line, is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // The end tag of the element is searched for with one searcher() of the
  // paragraph, so the line is not read again from each tag inside it. The
  // href after the </textarea> at the end of the last line is the only
  // one read on it.
  const tags = (n) => '<a href="docs/nowhere.md">'.repeat(n);
  for (const [line, failures] of [
    [(n) => `x <textarea>${tags(n)}`, 0],
    [(n) => `x <script>${'<!-- --><a href="docs/nowhere.md">'.repeat(n)}`, 0],
    [(n) => `x <textarea>${tags(n)}</textarea><a href="docs/nowhere.md">`, 1],
  ]) {
    const timed = (n) => {
      const r = check(`${line(n)}\n`, {}, [], { cpuTime: true });
      assert.equal(r.status, failures === 0 ? 0 : 1, r.stderr.slice(0, 500));
      assert.equal((r.stderr.match(/link target "docs\/nowhere\.md" does not exist/g) ?? []).length, failures, r.stderr.slice(0, 500));
      return r;
    };
    assertCheckTime(100000, timed, `a line of tags after ${JSON.stringify(line(0).slice(0, 12))}${failures === 0 ? '' : ' that an end tag ends'}`);
  }
});

test(`an href with 100,000 spaces at the start and the end of its value, or 200,000 inside it, is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // The spaces at each end of the value are read in a loop: on Node.js
  // 26.12.0 a search for [\x01-\x20]+$ took 12.6 seconds over docs/guide.md,
  // 200,000 spaces and an x, as it went on from each space of the run to
  // the end of the run. Each value is read in a paragraph and on a line of
  // an HTML block; the first links to docs/guide.md, which exists.
  for (const [value, status, where] of [
    [(n) => `${' '.repeat(n)}docs/guide.md${' '.repeat(n)}`, 0, 'at the ends of'],
    [(n) => `docs/guide.md${' '.repeat(2 * n)}x`, 1, 'inside'],
  ]) {
    for (const body of [(n) => `x <a href="${value(n)}">y</a>\n`, (n) => `<div><a href="${value(n)}">y</a></div>\n`]) {
      const timed = (n) => {
        const r = check(body(n), {}, [], { cpuTime: true });
        assert.equal(r.status, status, r.stderr.slice(0, 500));
        return r;
      };
      assertCheckTime(100000, timed, `spaces ${where} an href after ${JSON.stringify(body(0).slice(0, 5))}`);
    }
  }
});

test(`a line of a tag of 50,000 attributes href=a, each after a no-break space, is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // A tag in a paragraph is tested for an href at each index that an h or
  // an H follows, as a line of an HTML block or of indented code was tested
  // at each index. An unquoted value runs on past a no-break space, so a test
  // that read the whole value, and read a no-break space before href= as
  // white space, as \s does, would read the rest of the line from each
  // no-break space. The line is checked in an HTML block, as indented code
  // and in a paragraph. The tag's first href is docs/guide.md, which
  // exists; parse5 7.3.0 reads the first no-break space after it as the
  // first character of an attribute's name and the others as part of that
  // attribute's unquoted value.
  const tag = (n) => `<a href="docs/guide.md"${' href=a'.repeat(n)}>x</a>`;
  for (const body of [(n) => `<div>\n${tag(n)}\n</div>\n`, (n) => `    ${tag(n)}\n`, (n) => `x ${tag(n)}\n`]) {
    const timed = (n) => {
      const r = check(body(n), {}, [], { cpuTime: true });
      assert.equal(r.status, 0, r.stderr.slice(0, 500));
      return r;
    };
    assertCheckTime(50000, timed, `a tag of attributes href=a after ${JSON.stringify(body(0).slice(0, 4))}`);
  }
});

test(`a paragraph that 100,000 list items and as many block quotes hold, each inside the one before, whose quoted href value runs on to the next line is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // paragraphLead() asks markdownItIndent() about each list item that a
  // block quote the line goes on with follows, and markdownItIndent() read
  // the line that opens the item from its start, over every holder before
  // the item, once for each item asked about, so the time grew with the
  // square of the number of items. On macOS arm64 with Node.js 26.12.1,
  // the first page below took 1.7 seconds of processor time with 16,000
  // list items and block quotes, 7.6 seconds with 32,000 and 84 seconds
  // with 100,000; the second and the third took 6.6 and 8.2 seconds with
  // 32,000. Each item now holds the state of its opening line in it, and
  // the reading of an item goes on from the innermost item before it that
  // was read, so the three pages take 0.55, 0.74 and 0.64 seconds.
  // The bound is on the processor time of the check's process, not on the
  // wall time of its spawn, which also holds the time the process waits
  // for a processor on a loaded host.
  const pages = [
    (n) => `${'- > '.repeat(n)}x <a href="docs/\n${'  > '.repeat(n)}guide.md">y</a>\n`,
    (n) => `${'- > '.repeat(n)}a\n${'  > '.repeat(n)}x <a href="docs/\n${'  > '.repeat(n)}guide.md">y</a>\n`,
    (n) => `${'- >\t'.repeat(n)}x <a href="docs/\n${'  >\t'.repeat(n)}guide.md">y</a>\n`,
  ];
  pages.forEach((body, i) => {
    const which = `page ${i + 1} of list items and block quotes`;
    const timed = (n) => {
      const r = check(body(n), {}, [], { cpuTime: true });
      assert.equal(r.status, 0, `${which}\n${r.stderr.slice(0, 500)}`);
      return r;
    };
    assertCheckTime(100000, timed, which);
  });
});

test(`a page with a reference definition whose title or label runs on over 40,000 or 60,000 lines is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // markdown-it 14.1.0 reads a title, and a label, on over the lines after
  // it, up to the quote or the ] that closes it or to the end of its
  // paragraph, and the check reads them so.
  // It added each line to one string and read that string by index, which
  // copied it whole after each line added, and it put the lines that a
  // definition gave back before a copy of the lines after them. On Node.js
  // 26.12.0 these pages took 4.1, 6.8 and 4.7 seconds to check, and 0.17,
  // 0.23 and 0.12 seconds before the check read definitions as markdown-it
  // does.
  // The bound is on the processor time of the check's process, not on the
  // wall time of its spawn. On Node.js 26.12.1, in 16 spawns of the second
  // page made four at a time on a host with a load average of 34 on 16
  // cores, the wall time went over 2 seconds in 12 while the processor time
  // stayed between 0.89 and 1.04 seconds; before the check read these pages
  // in linear time, it used over 4 seconds of processor time on each of
  // them, in each of two runs.
  for (const [big, lines] of [
    [(n) => `# Big\n\n[a]: guide.md\n"t\n${'xxxxxxxxxxxxxxxxxx\n'.repeat(n)}`, 60000],
    [(n) => `# Big\n\n[a]: guide.md\n    "t\n${'[b]: guide.md\n'.repeat(n)}`, 40000],
    [(n) => `# Big\n\n[a\n${'xxxxxxxxxxxxxxxxxx\n'.repeat(n)}]: guide.md\n`, 60000],
  ]) {
    const timed = (n) => {
      const r = check('See [the big page](docs/big.md).\n', { 'docs/big.md': big(n) }, [], { cpuTime: true });
      assert.equal(r.status, 0, r.stderr.slice(0, 500));
      return r;
    };
    assertCheckTime(lines, timed, `a page that starts ${JSON.stringify(big(1).slice(0, 24))}`);
  }
});

test(`a 1 MB line of text and then 4,000 images, each with a tag whose unquoted href runs on into the " after its description, is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // Read in a copy of the line up to that " for each image, the check ran
  // out of memory on this line on Node.js 26.12.0.
  const unit = "![<b x=\"y\"> <? > <a x=' ?> ' href=docs/guide.md](docs/guide.md) ";
  // The size is the number of images; the text before them grows with it,
  // 1 MB to 4,000 images, as the copies were of the text for each image.
  const timed = (images) => {
    const line = 'abc '.repeat(((1 << 20) / 4) * (images / 4000)) + unit.repeat(images);
    const r = check(`${line}\n`, {}, [], { cpuTime: true });
    assert.equal(r.status, 1);
    assert.equal(r.stderr.trim().split('\n').length, images);
    return r;
  };
  assertCheckTime(4000, timed, 'a line of text and then images');
});

test(`a 1 MB line of comment, processing instruction, CDATA and declaration openings that nothing closes is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // Searched for from each opening, as a regular expression per opening
  // searches, the end of each one is read to the end of the line; on such a
  // line that did not finish in 20 seconds.
  const unit = '<!--<?<![CDATA[<!A';
  const timed = (size) => {
    const r = check(`${unit.repeat(Math.ceil(size / unit.length))}\n`, {}, [], { cpuTime: true });
    assert.equal(r.status, 0, r.stderr);
    return r;
  };
  assertCheckTime(1 << 20, timed, 'a line of openings that nothing closes');
});

test(`a line of ***, --- or ___ and 100,000 spaces or tabs before text is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // The spaces and tabs could be split between the last mark and a [ \t]*
  // after the marks in every way: these three lines took 12.9 seconds.
  const timed = (n) => {
    const lines = ['***' + ' '.repeat(n) + 'x', '---' + '\t'.repeat(n) + 'x', '___' + '\t'.repeat(n) + 'x'];
    const r = check(`${lines.join('\n\n')}\n`, {}, [], { cpuTime: true });
    assert.equal(r.status, 0, r.stderr);
    return r;
  };
  assertCheckTime(100000, timed, 'three lines of marks and spaces or tabs');
});

test(`an ATX heading, in a block quote or a list item too, or a fence whose info string holds a #, with 100,000 spaces or tabs before text is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // The #s that close a heading were searched for from each space or tab of
  // a run that no #s follow, on to the end of the run: these five lines
  // took 24.7 seconds.
  const timed = (n) => {
    const lines = ['## a' + ' '.repeat(n) + 'b', '> ## a' + '\t'.repeat(n) + 'b', '- # a' + ' '.repeat(n) + 'b', '## a' + '\t'.repeat(n) + 'b ##', '```js' + ' '.repeat(n) + '#b\n```'];
    const r = check(`${lines.join('\n\n')}\n`, {}, [], { cpuTime: true });
    assert.equal(r.status, 0, r.stderr);
    return r;
  };
  assertCheckTime(100000, timed, 'five lines of a heading or a fence and spaces or tabs');
});

test(`a line of 50,000 list markers before text is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // A thematic break was tried at each list marker and read to the end of
  // the line before it failed: these four lines took 41.5 seconds.
  const timed = (n) => {
    const lines = ['- '.repeat(n) + 'x', '* '.repeat(n) + 'x', '-\t'.repeat(n) + 'x', '- '.repeat(n) + 'x - - -'];
    const r = check(`${lines.join('\n\n')}\n`, {}, [], { cpuTime: true });
    assert.equal(r.status, 0, r.stderr);
    return r;
  };
  assertCheckTime(50000, timed, 'four lines of list markers');
});

test(`a page that opens 50,000 list items and then holds 50,000 blank lines, or lines of a lone >, is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // Each such line went on with the list items one at a time, and the list
  // of them was copied for each line: these two pages took 14.5 seconds.
  const timed = (n) => {
    const deep = ' '.repeat(2 * n);
    const pages = {
      'docs/blank.md': `${'+ '.repeat(n)}x\n${'\n'.repeat(n)}${deep}[a\n${deep}b](nowhere.md)\n`,
      'docs/quoted.md': `> ${'+ '.repeat(n)}x\n${'>\n'.repeat(n)}> ${deep}[a\n> ${deep}b](nowhere.md)\n`,
    };
    const r = check('[blank](docs/blank.md) and [quoted](docs/quoted.md)\n', pages, [], { cpuTime: true });
    // Those lines go on with every list item, so the line after them that
    // is indented into the innermost one is paragraph text, and its link
    // text wraps onto the next line.
    assert.equal(r.status, 1);
    assert.deepEqual(r.stderr.trim().split('\n'), [
      `README: docs/blank.md line ${n + 3}: link target "nowhere.md" does not exist.`,
      `README: docs/quoted.md line ${n + 3}: link target "nowhere.md" does not exist.`,
    ]);
    return r;
  };
  assertCheckTime(50000, timed, 'two pages of list items and then blank lines or lines of a lone >');
});

test(`assertCheckTime fails a stand-in for the check whose time grows with the square of its page, and passes one whose time grows with the page`, () => {
  // What the timed tests guard against, done on purpose by a program that
  // stands in for the check here and nowhere else: on a page that opens n
  // list items and then holds n blank lines, the first stand-in goes on
  // with the list items one at a time for each blank line, n times n
  // steps, which is 4 times the steps at 2n; the second takes 25,000 steps
  // for each blank line, as the first does at the n of this test, which is
  // twice the steps at 2n. At 25,000 the steps take some five times the
  // start of the process, so the time at 2n is near 4 and near 2 times the
  // time at n: on macOS arm64 with Node.js 26.13.1, in two runs, 3,153 and
  // 2,749 ms to 871 and 801 ms, 3.6 and 3.4 times, for the first stand-in
  // and 1,420 and 1,359 ms to 802 and 728 ms, 1.8 and 1.9 times, for the
  // second. So the second passes on its first run of each size, two starts,
  // and the first is judged on three runs of each, six starts.
  const standIn = (steps) => `
    import { readFileSync } from 'node:fs';
    const lines = readFileSync(process.argv.at(-1), 'utf8').split('\\n');
    const items = new Uint32Array(lines.find((line) => line.startsWith('+ ')).length / 2).fill(2);
    let columns = 0;
    for (const line of lines.slice(lines.findIndex((line) => line.startsWith('+ ')))) {
      if (line === '') for (let item = 0; item < ${steps}; item++) columns += items[item % items.length];
    }
    process.exitCode = columns > 0 ? 0 : 1;
  `;
  const dir = mkdtempSync(join(tmpdir(), 'check-readme-'));
  try {
    const starts = new Map();
    const timed = (program) => (n) => {
      starts.set(program, (starts.get(program) ?? 0) + 1);
      const r = check(`${'+ '.repeat(n)}x\n${'\n'.repeat(n)}`, {}, [], { cpuTime: true, program });
      assert.equal(r.status, 0, r.stderr);
      return r;
    };
    const square = join(dir, 'square.mjs');
    writeFileSync(square, standIn('items.length'));
    assert.throws(
      () => assertCheckTime(25000, timed(square), 'the stand-in of n times n steps'),
      (error) => {
        assert.ok(error instanceof assert.AssertionError, String(error));
        assert.match(error.message, new RegExp(`^\\d+ ms of processor time for the stand-in of n times n steps at size 50000, over ${GROWTH} times the \\d+ ms at size 25000$`));
        return true;
      },
    );
    assert.equal(starts.get(square), 6, 'the stand-in of n times n steps was not started six times');
    const linear = join(dir, 'linear.mjs');
    writeFileSync(linear, standIn('25000'));
    assertCheckTime(25000, timed(linear), 'the stand-in of 25,000 steps a line');
    assert.equal(starts.get(linear), 2, 'the stand-in of 25,000 steps a line was not started twice');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test(`a line that goes on with 50,000 list items through 100,000 spaces or 50,000 tabs is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // The spaces and tabs before the text were read again for each list item
  // that the line went on with: these two pairs of lines took 15.7 seconds.
  const timed = (n) => {
    const pairs = ['+ '.repeat(n) + 'x\n' + ' '.repeat(2 * n) + 'y', '-\t'.repeat(n) + 'x\n' + '\t'.repeat(n) + 'y'];
    const r = check(`${pairs.join('\n\n')}\n`, {}, [], { cpuTime: true });
    assert.equal(r.status, 0, r.stderr);
    return r;
  };
  assertCheckTime(50000, timed, 'two pairs of lines');
});

test(`a page that opens 100,000 list items, or block quotes, and then holds 100,000 lines of a lone | is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // Each | line goes on with the paragraph lazily, and the next line holds
  // only the characters of a delimiter row, so tableHeader() read it with
  // a copy of the list of containers, made for each such line: these two
  // pages took 5.4 to 15.3 seconds in four runs, and the block quote page
  // 5.4 seconds alone while a lazy line that leaves out a block quote
  // marker was read as a header row.
  // The bound is on the processor time of the check's process, not on the
  // wall time of its spawn. On Node.js 26.12.1, in 16 spawns of the check
  // on these two pages made eight at a time on a host with a load average
  // of 19.8 to 21.0 on 16 cores, the wall time went over 2 seconds in 12
  // while the processor time stayed between 0.80 and 0.95 seconds; before
  // the check read these pages in linear time, it used 9.6 and 17.7 seconds
  // of processor time on them, in two spawns made one at a time.
  const timed = (n) => {
    const pages = {
      'docs/items.md': `${'+ '.repeat(n)}x\n${'|\n'.repeat(n)}`,
      'docs/quoted.md': `${'> '.repeat(n)}x\n${'|\n'.repeat(n)}`,
    };
    const r = check('[items](docs/items.md) and [quoted](docs/quoted.md)\n', pages, [], { cpuTime: true });
    assert.equal(r.status, 0, r.stderr);
    return r;
  };
  assertCheckTime(100000, timed, 'two pages of list items or block quotes and then lines of a lone |');
});

test(`a line of an HTML block of 50,000 tag starts that no > follows is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // Each < was read on to the end of the line for an href, so the time grew
  // with the square of the line's length: the page with the line of <a took
  // 17.8 seconds to check.
  const see = 'See the [README](../README.md) for the current figures.';
  for (const unit of ['<a', '<a b="', '<textarea ']) {
    const timed = (n) => {
      const r = check(DATED_LINK, datedPage(`As of 2026-06-03.\n\n<div>\n${unit.repeat(n)}\n</div>\n\n${see}\n`), [], { cpuTime: true });
      assert.equal(r.status, 0, r.stderr);
      return r;
    };
    assertCheckTime(50000, timed, `a line of ${unit}`);
  }
  // A tag that no > ends reads on past the other < on the line to an href,
  // and a tag that a > ends holds no href after it.
  const open = check(`<div>\n${'<a'.repeat(50000)} href="docs/nowhere.md">x</a>\n</div>\n`);
  assert.equal(open.status, 1);
  assert.match(open.stderr, /^README: line 12: link target "docs\/nowhere\.md" does not exist\.$/m);
  const ended = check(`<div>\n${'<a>'.repeat(50000)} href="docs/nowhere.md"\n</div>\n`);
  assert.equal(ended.status, 0, ended.stderr);
});

test(`a line of a tag whose attributes hold no-break spaces is checked, in a code block and at the start of a paragraph, in under ${GROWTH} times the processor time at twice the size`, () => {
  // A no-break space matched both the white space between attributes and an
  // unquoted value in the pattern that read a tag alone on a line, which
  // tried every way such a line splits into attributes: in a code block,
  // the line of 28 of them and >x took 15.5 seconds to check. That time
  // doubled with each attribute more, so the line of 56 of them is checked
  // with a time limit.
  const line = (n, end) => `<a${' e=c d'.repeat(n)}${end}`;
  for (const body of [(n) => `\`\`\`text\n${line(n, '>x')}\n\`\`\`\n`, (n) => `\`\`\`text\n${line(n, '!')}\n\`\`\`\n`, (n) => `${line(n, '>x')}\n`]) {
    const timed = (n) => {
      const r = check(body(n), {}, [], { cpuTime: true, timeout: 30_000 });
      assert.equal(r.signal, null, `the check of ${n} attributes did not finish in 30 seconds`);
      assert.equal(r.status, 0, r.stderr);
      return r;
    };
    assertCheckTime(28, timed, JSON.stringify(body(1)));
  }
});

test(`a 4 MB line of a tag of 1,000,000 attributes in a code block is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // A pattern of the whole tag threw a RangeError (Maximum call stack size
  // exceeded) on such a line, with > or >x at its end, and the check exited
  // 1 with its stack.
  for (const end of ['>', '>x']) {
    const timed = (n) => {
      const r = check(`\`\`\`text\n<a${' b=c'.repeat(n)}${end}\n\`\`\`\n`, {}, [], { cpuTime: true });
      assert.equal(r.status, 0, r.stderr);
      return r;
    };
    assertCheckTime(1000000, timed, `a line of a tag of attributes ending in ${end}`);
  }
});

test(`a 3.9 MB line of a tag of 987,000 attributes outside a code block is checked in under ${GROWTH} times the processor time at twice the size, also above a dated page's first H2`, () => {
  // The inline reader read a tag with one pattern of the whole tag, which
  // threw a RangeError (Maximum call stack size exceeded) on such a line,
  // with or without a > at its end, and the check exited 1 with its stack;
  // so did the reader of a dated page's note, which reads a tag that runs
  // on to a later line of its paragraph.
  // The bound is on the processor time of the check's process, not on the
  // wall time of its spawn. On Node.js 26.12.1, in 32 spawns of the four
  // checks this test makes, eight of each, made four at a time on a host
  // with a load average of 19.9 to 21.8 on 16 cores, the wall time went
  // over 2 seconds in 4 while the processor time stayed between 398 and
  // 815 ms; in 32 more made under taskpolicy -c background, the wall time
  // went over 2 seconds in 12 and the processor time stayed between 633
  // and 1,556 ms.
  const see = 'See the [README](../README.md) for the current figures.';
  for (const end of ['', '>']) {
    const line = (n) => `<a ${'b=c '.repeat(n)}${end}`;
    for (const [body, pages, where] of [
      [(n) => `${line(n)}\n`, () => ({}), ''],
      [() => DATED_LINK, (n) => datedPage(`As of 2026-06-03.\n${line(n)}\nx\n\n${see}\n`), ' on a dated page'],
    ]) {
      const timed = (n) => {
        const r = check(body(n), pages(n), [], { cpuTime: true });
        assert.equal(r.status, 0, r.stderr);
        return r;
      };
      assertCheckTime(987000, timed, `a line of a tag of attributes${end && ` ending in ${end}`}${where}`);
    }
  }
});

test(`a paragraph line of a tag whose attributes hold no-break spaces, and that no > ends, is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // The inline reader's pattern of the whole tag tried every way such a line
  // splits into attributes before it failed: with <a, 24 attributes e=c, a
  // no-break space and d, and !, the check took 8.2 seconds, and with 28 of
  // them it had not finished after 60 seconds; so it is run here with a
  // time limit, with 28 of them and with 56.
  const timed = (n) => {
    const r = check(`<a${' e=c d'.repeat(n)}!\n`, {}, [], { cpuTime: true, timeout: 30_000 });
    assert.equal(r.signal, null, `the check of ${n} attributes did not finish in 30 seconds`);
    assert.equal(r.status, 0, r.stderr);
    return r;
  };
  assertCheckTime(28, timed, 'a paragraph line of a tag that no > ends');
});

test(`a line of 10,000 comment starts, or 4,000 lines of one, that nothing below ends, in a paragraph that a <script> left open after a </textarea> hides, is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // The end of a comment that runs on to a later line was looked for in the
  // rest of the paragraph from each start on the line, so the time grew
  // with the starts times the length of the lines below: the first page
  // took 17.6 seconds to check, the second 3.3 seconds.
  const see = 'See the [README](../README.md) for the current figures.';
  // The size is the number of comment starts; the text below them grows
  // with it, 12.5 times a-- and a space to each start.
  for (const [intro, starts, what] of [
    [(n) => `Hello <textarea><!-- </textarea><script> -->\nx ${'<!-- '.repeat(n)}\n${'a-- '.repeat(12.5 * n)}\nAs of 2026-06-03.\n\n${see}\n`, 10000, 'a line of comment starts'],
    [(n) => `Hello <textarea><!-- </textarea><script> -->\n${'x <!--\n'.repeat(n)}${'a-- '.repeat(12.5 * n)}\nAs of 2026-06-03.\n\n${see}\n`, 4000, 'lines of a comment start'],
  ]) {
    const timed = (n) => {
      const r = check(DATED_LINK, datedPage(intro(n)), [], { cpuTime: true });
      assert.equal(r.status, 1, r.stderr);
      assert.match(r.stderr, DATED);
      return r;
    };
    assertCheckTime(starts, timed, what);
  }
});

test(`a dated page with 80,000 tags open in an <svg> element and as many end tags that end none, or CDATA sections, is checked in under ${GROWTH} times the processor time at twice the size`, () => {
  // An end tag that ended no element read the names of all the elements
  // open in foreign content, and each CDATA section read those of the
  // <tspan> elements open above the <text> element, so the time grew with
  // the square of the number of tags.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const line of [(n) => `<svg>${'<g>'.repeat(n)}${'</math>'.repeat(n)}</svg>`, (n) => `<svg><text>${'<tspan>'.repeat(n)}${'<![CDATA[]]>'.repeat(n)}`]) {
    const timed = (n) => {
      const r = check(DATED_LINK, datedPage(`<div>\n${line(n)}\n</div>\n\nAs of 2026-06-03. ${see}`), [], { cpuTime: true });
      assert.equal(r.status, 0, r.stderr);
      return r;
    };
    assertCheckTime(80000, timed, line(1).slice(0, 16));
  }
});
