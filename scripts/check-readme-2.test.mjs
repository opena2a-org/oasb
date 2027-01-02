// Tests for scripts/check-readme.mjs, the second part of two: the raw HTML that
// is left open, the blocks a link or a note stands in, the dated pages, the
// pages that took README text, the README in the packed package, and the
// lists of the test files of scripts/. The first part is
// check-readme.test.mjs, whose header says how the tests are divided.
// Run with: npm run test:scripts (node --test).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, checkCounts, COUNTED, DATED, DATED_LINK, datedPage, HEAD, repo, report, script, SOURCES, SUITE, withAtlas, withPage } from './check-readme-fixtures.mjs';

test('a comment or a tag that raw HTML leaves open is read on into the raw HTML after it, as a browser reads it, inside an image and outside one', () => {
  // parse5 7.3.0 reads no link to docs/nowhere.md in what commonmark.js
  // 0.31.2 or markdown-it 14.1.0 (html: true) renders of these: the <a> is
  // inside the quoted value of a tag or inside a comment that raw HTML
  // before it leaves open, inside an image, where commonmark.js writes the
  // raw HTML of the description as written, and outside one, also where
  // the text between holds emphasis, a code span, an autolink, a link
  // whose <a> holds the raw HTML, or a line break, and in a block quote, a
  // list item, a heading or a table cell.
  for (const body of [
    '![<b x="><b x="> <a href="docs/nowhere.md">y</a>](docs/guide.md)\n',
    '![<b x="><!--"> <a href="docs/nowhere.md">y</a>](docs/guide.md)\n',
    '![<b x="><!-- x --><b x="> / <a href="docs/nowhere.md">y</a>](docs/guide.md)\n',
    'x <? > <b x=" ?> <a href="docs/nowhere.md">y</a>\n',
    "![<b x=\"'><b y='\"> <a href=\"docs/nowhere.md\">z</a>](docs/guide.md)\n",
    '![<b x=\'"><b y="\'> [t](docs/guide.md) <a href="docs/nowhere.md">z</a>](docs/guide.md)\n',
    '![<b x=\'"><b y="\'> *t* `u` <a href="docs/nowhere.md">z</a>](docs/guide.md)\n',
    "![<b x=\"'><b y='\"> `&#39;` <a href=\"docs/nowhere.md\">z</a>](docs/guide.md)\n",
    '![<b x="><textarea x="> <a href="docs/nowhere.md">y</a>](docs/guide.md)\n',
    'x <? > <!-- ?> <a href="docs/nowhere.md">y</a>\n',
    'x <!-- --!> <b x=" --> <a href="docs/nowhere.md">y</a>\n',
    'x <![CDATA[ > <b x=" ]]> <a href="docs/nowhere.md">y</a>\n',
    'x <? > </b x=" ?> <a href="docs/nowhere.md">y</a>\n',
    "x <? > <b x=' ?> <a href=\"docs/nowhere.md\" title='t'>z</a>\n",
    'x <? > <b x=" ?> *y* <a href="docs/nowhere.md">z</a>\n',
    'x <? > <b x=" ?> `"` <a href="docs/nowhere.md">y</a>\n',
    "x <? > <b x=' ?> _y_ <a href=\"docs/nowhere.md\">z</a>\n",
    "x <? > <b x=' ?> <https://x.y/> <a href=\"docs/nowhere.md\">z</a>\n",
    "x <? > <b x=' ?> `&#39;` <a href=\"docs/nowhere.md\">z</a>\n",
    'x <? > <textarea x=" ?> <a href="docs/nowhere.md">y</a>\n',
    '[x <? > <b x=" ?> y](docs/guide.md) <a href="docs/nowhere.md">z</a>\n',
    'x <? > <b x=" ?>\n<a href="docs/nowhere.md">y</a>\n',
    '> x <? > <b x=" ?>\n> <a href="docs/nowhere.md">y</a>\n',
    '- x <? > <b x=" ?> <a href="docs/nowhere.md">y</a>\n',
    '## x <? > <b x=" ?> <a href="docs/nowhere.md">y</a>\n',
    '| h |\n| - |\n| x <? > <b x=" ?> <a href="docs/nowhere.md">y</a> |\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // parse5 reads an href to docs/nowhere.md in what one or both render of
  // each of these: after a --> that ends the comment; on the tag that is
  // open, after a ' in the text, also one that &#39; stands for, ends its
  // value, or after the value its raw HTML opened before the href ends; in
  // a <textarea> start tag that ends there, after the </textarea>; and
  // where a link, an autolink, an image, a code span that holds the ' that
  // ends the value, emphasis or a hard line break writes a tag or a quote
  // that ends the value or the tag, where the check reads the raw HTML after
  // it with nothing open.
  for (const [body, line] of [
    ['x <? > <!-- ?> <a href="docs/nowhere.md">y</a> <!-- --> <a href="docs/nowhere.md">z</a>\n', 11],
    ['![<b x="><!--"> <a href="docs/nowhere.md">y</a> <!-- --> <a href="docs/nowhere.md">z</a>](docs/guide.md)\n', 11],
    ["x <? > <b x=' ?> ' <a href=\"docs/nowhere.md\">z</a>\n", 11],
    ["x <? > <b x=' ?> &#39; <a href=\"docs/nowhere.md\">z</a>\n", 11],
    ["x <? > <a title=' ?> ' href=docs/nowhere.md <b>y</b>\n", 11],
    ["x <? > <a x=' ?> 'href&#61;docs/nowhere.md <b>y</b>\n", 11],
    ['x <? > <b href="docs/nowhere.md" x=" ?> y <i x="">z</i>\n', 11],
    ["![<b x=\"'><b y='\"> ' <a href=\"docs/nowhere.md\">z</a>](docs/guide.md)\n", 11],
    ["![<b x=\"'><b y='\"> &#39; <a href=\"docs/nowhere.md\">z</a>](docs/guide.md)\n", 11],
    ["![<b x=\"y='\"> &#39;<i>z</i><a href=\"docs/nowhere.md\">y</a>](docs/guide.md)\n", 11],
    ['![<b x="><textarea x="> <a href="docs/nowhere.md">y</a> z</textarea> <a href="docs/nowhere.md">w</a>](docs/guide.md)\n', 11],
    ['x <? > <textarea x=" ?> <a href="docs/nowhere.md">y</a> z</textarea> <a href="docs/nowhere.md">w</a>\n', 11],
    ['x <? > <b x=" ?> [l](docs/guide.md) <a href="docs/nowhere.md">y</a>\n', 11],
    ['x <? > <b x=" ?> <https://example.com> <a href="docs/nowhere.md">y</a>\n', 11],
    ['x <? > <b x=" ?> ![i](docs/guide.md) <a href="docs/nowhere.md">y</a>\n', 11],
    ["x <? > <b x=' ?> `'` <a href=\"docs/nowhere.md\">z</a>\n", 11],
    ["x <? > <b x=' ?> ' *y* <a href=\"docs/nowhere.md\">z</a>\n", 11],
    ["x <? > <b x=' ?> '  \n<a href=\"docs/nowhere.md\">y</a>\n", 12],
    ["x <? > <b x=' ?> '\\\n<a href=\"docs/nowhere.md\">y</a>\n", 12],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.equal(r.stderr.trim(), `README: line ${line}: link target "docs/nowhere.md" does not exist.`, body);
  }
});

test('a tag that raw HTML leaves open stays open at a [ that opens no link, and ends at one that does, with the href it already holds read', () => {
  // parse5 7.3.0 reads no link to docs/nowhere.md in what commonmark.js
  // 0.31.2 or markdown-it 14.1.0 (html: true) renders of these: a [ that
  // opens no link or image, because no ] closes it, no definition names its
  // reference, or a link or an image inside a link's text holds it, is text,
  // so the <a> after it is inside the quoted value of x, or inside a tag
  // that no > has ended; and a link whose destination holds no ' writes no
  // quote that ends a value in single quotes.
  for (const body of [
    'x <? > <b x=" ?> [y <a href="docs/nowhere.md">z</a>\n',
    'x <? > <b x=" ?> [y] <a href="docs/nowhere.md">z</a>\n',
    'x <? > <b x=" ?> [y][ref] <a href="docs/nowhere.md">z</a>\n',
    "x <? > <b x=' ?> [y](docs/guide.md) <a href=\"docs/nowhere.md\">z</a>\n",
    'x <? > <a href="docs/guide.md" x=\' ?> [y] <a href="docs/nowhere.md">z</a>\n',
    'x <? > <a href="docs/nowhere.md" x=\' ?> [y]\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // parse5 reads an href to docs/nowhere.md in what one or both render of
  // each of these: the tag that raw HTML leaves open ends at the next >,
  // which a link, an autolink, a code span that holds the ' that ends the
  // value, emphasis or a hard line break writes or comes after, and its href
  // is read where it is complete; a [ of a link in a value in double quotes
  // writes a " that ends the value; the <a> after a [ that opens no link is
  // read in a tag that a ' has already left unquoted.
  for (const [body, line] of [
    ['x <? > <a href="docs/nowhere.md" x=" ?> [y](docs/guide.md)\n', 11],
    ['x <? > <a href="docs/nowhere.md" x=" ?> ![y](docs/guide.md)\n', 11],
    ['x <? > <a href="docs/nowhere.md" x=" ?> [y][ref]\n\n[ref]: docs/guide.md\n', 11],
    ['x <? > <a href="docs/nowhere.md" x=" ?> <https://example.com>\n', 11],
    ["x <? > <a href=\"docs/nowhere.md\" x=' ?> [y](it's.md)\n", 11],
    ["x <? > <a href=\"docs/nowhere.md\" x=' ?> ' [y]\n", 11],
    ["x <? > <a href=\"docs/nowhere.md\" x=' ?> ' *y*\n", 11],
    ["x <? > <a href=\"docs/nowhere.md\" x=' ?> '  \ny\n", 12],
    ["x <? > <a href=\"docs/nowhere.md\" x=' ?> `'`\n", 11],
    ["x <? > <b x=' ?> ' [y <a href=\"docs/nowhere.md\">z</a>\n", 11],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`^README: line ${line}: link target "docs/nowhere\\.md" does not exist\\.$`, 'm'), body);
  }
});

test('a tag that raw HTML leaves open ends at the end tag after its paragraph, heading or table cell, or at the " and /> after the description of an image, unless it is inside a quoted value there', () => {
  // parse5 7.3.0 reads an href to docs/nowhere.md in what commonmark.js
  // 0.31.2 or markdown-it 14.1.0 (html: true), or both, render of each of
  // these: the </p>, </li>, </h2>, </h1> or </td> after the text, or the
  // start tag of the list after it, ends the <a> tag; inside an image,
  // where commonmark.js writes the raw HTML of the description as written,
  // the " that ends the alt attribute ends the value of x, and the /> after
  // it ends the tag, also where a title follows.
  for (const [body, line] of [
    ["x <? > <a href=docs/nowhere.md x=' ?> '\n", 11],
    ["## x <? > <a href=docs/nowhere.md x=' ?> '\n", 11],
    ["## x <? > <a href=docs/nowhere.md x=' ?> ' ##\n", 11],
    ["| h |\n| - |\n| x <? > <a href=docs/nowhere.md x=' ?> ' |\n", 13],
    ["> x <? > <a href=docs/nowhere.md x=' ?> '\n", 11],
    ["- x <? > <a href=docs/nowhere.md x=' ?> '\n", 11],
    ["- x <? > <a href=docs/nowhere.md x=' ?> '\n  - y\n", 11],
    ["x <? > <a href=docs/nowhere.md x=' ?>\ny '\n", 12],
    ["x <? > <a href=docs/nowhere.md x=' ?> '\n===\n", 11],
    ['![<b x="y"> <? > <a href=docs/nowhere.md x=" ?>](docs/guide.md)\n', 11],
    ['![<b x="y"> <? > <a href=docs/nowhere.md x=" ?>](docs/guide.md "t")\n', 11],
    ['![<b x="y"> <? > <a href=docs/nowhere.md x=" ?> _z_](docs/guide.md)\n', 11],
    ['![<b x="y"> <? > <a href=docs/nowhere.md x=" ?>][ref]\n\n[ref]: docs/guide.md\n', 11],
    ['![<b x="y"> <? > <a href=docs/nowhere.md x=" ?>\nz](docs/guide.md)\n', 12],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.equal(r.stderr.trim(), `README: line ${line}: link target "docs/nowhere.md" does not exist.`, body);
  }
  // An unquoted href that runs on into the end tag takes its </ and name,
  // or the " after the description of an image, as parse5 reads it.
  for (const [body, line, target] of [
    ["x <? > <a x=' ?> ' href=docs/guide.md\n", 11, 'docs/guide.md</p'],
    ["x <? > <a x=' ?> ' href=\n", 11, '</p'],
    ["x <? > <a x=' ?> ' href=docs/guide.md\n---\n", 11, 'docs/guide.md</h2'],
    ["### x <? > <a x=' ?> ' href=docs/guide.md ###\n", 11, 'docs/guide.md</h3'],
    ["| x <? > <a x=' ?> ' href=docs/guide.md |\n| - |\n", 11, 'docs/guide.md</th'],
    ["| h |\n| - |\n| x <? > <a x=' ?> ' href=docs/guide.md |\n", 13, 'docs/guide.md</td'],
    ["![<b x=\"y\"> <? > <a x=' ?> ' href=docs/guide.md](docs/guide.md)\n", 11, 'docs/guide.md"'],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.equal(r.stderr.trim(), `README: line ${line}: link target "${target}" does not exist.`, body);
  }
  // parse5 reads no href to a missing file in what either renders of these:
  // the tag is inside a quoted value at the end tag or at the ", or the "
  // opens a value; a tight list writes a line break, which ends the value
  // of the href, or the HTML block of the item, whose quote keeps the tag
  // open, after the text; inside an image, commonmark.js leaves out the *
  // of emphasis, the brackets of an empty link or the backslash of a line
  // break, so the ' after it opens the value of y; and a heading's #s after
  // a backslash are its text.
  for (const body of [
    "x <? > <a href=docs/guide.md x=' ?> '\n",
    'x <? > <a href=docs/nowhere.md x=" ?>\n',
    '| h |\n| - |\n| x <? > <a href=docs/nowhere.md x=" ?> |\n',
    "![<b x=\"y\"> <? > <a href=docs/nowhere.md x=' ?>](docs/guide.md)\n",
    "![<b x=\"y\"> <? > <a href=docs/nowhere.md x=' ?> ' y=](docs/guide.md)\n",
    "- x <? > <a x=' ?> ' href=docs/guide.md\n  - y\n",
    "- x <? > <a href=docs/nowhere.md x=' ?> '\n  <div title='>\n",
    "![<b x=\"y\"> <? > <a href=docs/nowhere.md x=' ?>' y=*'z*](docs/guide.md)\n",
    "![<b x=\"y\"> <? > <a href=docs/nowhere.md x=' ?>' y=[](docs/guide.md)'z](docs/guide.md)\n",
    "![<b x=\"y\"> <? > <a href=docs/nowhere.md x=' ?>' y=\\\n'z](docs/guide.md)\n",
    "## x <? > <a x=' ?> ' href=docs/guide.md \\##\n",
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('no link is read in the title of a reference definition, also a title alone on the next line or a definition in a block quote or a list item, and nothing in a title runs on to the text after it', () => {
  // commonmark.js 0.31.2 and markdown-it 14.1.0 (html: true) read a
  // reference definition in each of these, render nothing for it, and write
  // its title only into the title attribute of the links that use it, so
  // parse5 7.3.0 reads no link to docs/nowhere.md in what either renders: a
  // title in "", '' or () holds the tag, on the line of the destination or
  // alone on the next line of the paragraph, also 4 columns in or after a
  // destination on the line after the ]:, in a block quote or a list item,
  // also where the title's line goes on with the paragraph lazily; the
  // title holds an inline link; a definition follows a title on a line of
  // its own, so the description of the image whose reference it names is
  // alt text; or a backtick in a title opens no code span, so the code span
  // after the definition holds the tag.
  for (const body of [
    '[ref]: docs/guide.md "<a href=docs/nowhere.md>"\n',
    "[ref]: docs/guide.md \"x <? > <a href=docs/nowhere.md x=' ?> '\"\n",
    "[ref]: docs/guide.md '<a href=docs/nowhere.md>'\n",
    '[ref]: docs/guide.md (<a href=docs/nowhere.md>)\n',
    "[ref]: docs/guide.md (x <? > <a href=docs/nowhere.md x=' ?> ')\n",
    '[ref]: docs/guide.md\n"<a href=docs/nowhere.md>"\n',
    "[ref]: docs/guide.md\n\"x <? > <a href=docs/nowhere.md x=' ?> '\"\n",
    "[ref]: docs/guide.md\n(x <? > <a href=docs/nowhere.md x=' ?> ')\n",
    '[ref]: docs/guide.md\n    "<a href=docs/nowhere.md>"\n',
    '[ref]:\ndocs/guide.md\n"<a href=docs/nowhere.md>"\n',
    '> [ref]: docs/guide.md "<a href=docs/nowhere.md>"\n',
    "> [ref]: docs/guide.md \"x <? > <a href=docs/nowhere.md x=' ?> '\"\n",
    '> [ref]: docs/guide.md\n> "<a href=docs/nowhere.md>"\n',
    '> [ref]: docs/guide.md\n"<a href=docs/nowhere.md>"\n',
    '> [ref]:\ndocs/guide.md\n> "<a href=docs/nowhere.md>"\n',
    '- [ref]: docs/guide.md "<a href=docs/nowhere.md>"\n',
    "- [ref]: docs/guide.md \"x <? > <a href=docs/nowhere.md x=' ?> '\"\n",
    '- [ref]: docs/guide.md\n  "<a href=docs/nowhere.md>"\n',
    '- [ref]: docs/guide.md\n"<a href=docs/nowhere.md>"\n',
    '[ref]: docs/guide.md "[x](docs/nowhere.md)"\n',
    '[a]: docs/guide.md\n"<a href=docs/nowhere.md>"\n[b]: docs/guide.md "<a href=docs/nowhere.md>"\n',
    "![<a href='docs/nowhere.md'>x</a>][b]\n\n[a]: docs/guide.md\n\"t\"\n[b]: docs/guide.md\n",
    '[ref]: docs/guide.md "`"\nx `<a href=docs/nowhere.md>`\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // parse5 reads a link to docs/nowhere.md in what one or both render of
  // each of these, and the check reads it: text follows the title on its
  // line, or a tab, and commonmark.js reads no title that a tab follows; a
  // title follows a definition that has one; the definition follows text
  // of its paragraph; the text after the definition holds a tag left open
  // at the end of the paragraph, or one after a backtick that would close
  // a code span the title's backtick opened; markdown-it reads no
  // definition whose destination is javascript:x; or markdown-it reads
  // [b]: on a line that leaves out the > of the block quote above outside
  // it, and the > on the next line starts a block quote that holds the
  // title as text.
  for (const [body, line] of [
    ['[ref]: docs/guide.md "<a href=docs/nowhere.md>" junk\n', 11],
    ['[ref]: docs/guide.md\n"<a href=docs/nowhere.md>" junk\n', 12],
    ['[ref]: docs/guide.md "<a href=docs/nowhere.md>"\t\n', 11],
    ['[ref]: docs/guide.md\n"<a href=docs/nowhere.md>"\t\n', 12],
    ['[ref]: docs/guide.md "t"\n"<a href=docs/nowhere.md>"\n', 12],
    ['text\n[ref]: docs/guide.md "<a href=docs/nowhere.md>"\n', 12],
    ["[ref]: docs/guide.md \"t\"\nx <? > <a href=docs/nowhere.md x=' ?> '\n", 12],
    ['[ref]: docs/guide.md "`"\n<a href=docs/nowhere.md>y</a> `\n', 12],
    ['[ref]: javascript:x "<a href=docs/nowhere.md>"\n', 11],
    ['> [a]: docs/guide.md\n[b]: docs/guide.md\n> "<a href=docs/nowhere.md>"\n', 13],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.equal(r.stderr.trim(), `README: line ${line}: link target "docs/nowhere.md" does not exist.`, body);
  }
});

test('no link is read in the title of a definition whose destination holds a & or a backslash, a NUL or a carriage return, or whose label or title runs over two lines', () => {
  // commonmark.js 0.31.2 and markdown-it 14.1.0 (html: true) read each of
  // these as a reference definition: a link to its label takes its
  // destination and its title, and neither writes anything for the
  // definition itself, so parse5 7.3.0 reads no link to docs/nowhere.md in
  // what either renders. The destination holds a character reference, a &
  // or a backslash escape, also with the title alone on the next line; the
  // label or the title runs over two lines; the definition follows one
  // whose destination holds a & or ends its line with a backslash; the
  // destination holds a backslash before U+0001, or a NUL, which both write
  // as %EF%BF%BD; or a carriage return with no line feed after it ends the
  // line after the ]:, after the destination or after the title, where both
  // read the x after it as a paragraph. The check exited 1 on each.
  const title = '"<a href=docs/nowhere.md>"';
  for (const [body, pages] of [
    [`[ref]: docs/guide&#46;md ${title}\n`],
    [`[ref]: docs/guide.md?x=1&y=2 ${title}\n`],
    [`[g]: docs/a\\_b.md ${title}\n`, { 'docs/a_b.md': '# A b\n' }],
    [`[ref]: docs/guide&#46;md\n${title}\n`],
    [`[ref\nlabel]: docs/guide.md ${title}\n`],
    ['[ref]: docs/guide.md "<a href=docs/nowhere.md>\nt"\n'],
    [`[l]: docs/guide.md?x=1&y=2\n[m]: docs/guide.md ${title}\n`],
    [`[a]: https://example.com/a\\\n[ref]: docs/guide.md ${title}\n`],
    [`[ref]: https://example.com/a\\\u0001b ${title}\n`],
    [`[ref]: https://example.com/a\u0000b ${title}\n`],
    [`[ref]:\rdocs/guide.md ${title}\n`],
    [`[ref]: docs/guide.md\r${title}\n`],
    [`[ref]: docs/guide.md ${title}\rx\n`],
  ]) {
    const r = check(body, pages);
    assert.equal(r.status, 0, `${JSON.stringify(body)}\n${r.stderr}`);
  }
});

test('a backtick in the title of a definition whose destination holds a & or a NUL, or whose label runs over two lines, opens no code span', () => {
  // commonmark.js 0.31.2 and markdown-it 14.1.0 (html: true) read the
  // definition in each, and parse5 7.3.0 reads a link to docs/nowhere.md in
  // what each writes for the line after it. The check exited 0 on each.
  for (const [body, line] of [
    ['[ref]: docs/guide&#46;md "`"\n<a href=docs/nowhere.md>y</a> `\n', 12],
    ['[ref]: https://example.com/a\u0000b "`"\n<a href=docs/nowhere.md>y</a> `\n', 12],
    ['[ref\nlabel]: docs/guide.md "`"\n<a href=docs/nowhere.md>y</a> `\n', 13],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, JSON.stringify(body));
    assert.equal(r.stderr.trim(), `README: line ${line}: link target "docs/nowhere.md" does not exist.`, JSON.stringify(body));
  }
});

test('the destination of a definition in < and > may be empty, or hold a space or a > that a backslash escapes', () => {
  // commonmark.js 0.31.2 and markdown-it 14.1.0 (html: true) write [x][ref]
  // with href="", href="docs/a%20b.md" and href="docs/x%3Ey.md" for the
  // first three, and with href="docs/c%20d.md" and href="docs/x%3Ez.md",
  // pages that do not exist, for the other two. The check read the targets
  // "<>", "<docs/a", "docs/x\", "<docs/c" and "docs/x\".
  for (const [destination, pages] of [
    ['<>', {}],
    ['<docs/a b.md>', { 'docs/a b.md': '# A b\n' }],
    ['<docs/x\\>y.md>', { 'docs/x>y.md': '# X y\n' }],
  ]) {
    const r = check(`p [x][ref]\n\n[ref]: ${destination}\n`, pages);
    assert.equal(r.status, 0, `${destination}\n${r.stderr}`);
  }
  for (const [destination, target] of [
    ['<docs/c d.md>', 'docs/c d.md'],
    ['<docs/x\\>z.md>', 'docs/x>z.md'],
  ]) {
    const r = check(`p [x][ref]\n\n[ref]: ${destination}\n`);
    assert.equal(r.status, 1, destination);
    assert.equal(r.stderr.trim(), `README: line 13: link target "${target}" does not exist.`, destination);
  }
});

test('no link is read in the title of a definition on a line indented 4 columns after a definition, which markdown-it reads as indented code', () => {
  // commonmark.js 0.31.2 reads the second line as a definition and writes
  // nothing for it, and markdown-it 14.1.0 (html: true) writes it inside
  // <pre><code>, so parse5 7.3.0 reads no link to docs/nowhere.md in what
  // either writes. The check exited 1.
  const r = check('[a]: docs/guide.md\n    [ref]: docs/guide.md "<a href=docs/nowhere.md>"\n');
  assert.equal(r.status, 0, r.stderr);
});

test('an href on a later line of its tag than the tag\'s start in an HTML block is read', () => {
  // commonmark.js 0.31.2 and markdown-it 14.1.0 (html: true) pass each HTML
  // block through, also in a block quote or a list item, and parse5 7.3.0
  // reads a link to docs/nowhere.md in what each writes: the href, the =
  // after it or a quoted value before it runs on to the next line of the
  // tag, or the href's value runs on to the next line, which the URL parser
  // reads without its line break. The check exited 0 on each.
  for (const [body, line] of [
    ['<div><a\nhref=docs/nowhere.md>y</a></div>\n', 12],
    ['> <div><a\n> href=docs/nowhere.md>y</a></div>\n', 12],
    ['- <div><a\n  href=docs/nowhere.md>y</a></div>\n', 12],
    ['<div><a href\n=docs/nowhere.md>y</a></div>\n', 12],
    ['<div><a title="x\ny" href=docs/nowhere.md>y</a></div>\n', 12],
    ['<div><a href="docs/\nnowhere.md">y</a></div>\n', 11],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.equal(r.stderr.trim(), `README: line ${line}: link target "docs/nowhere.md" does not exist.`, body);
  }
  // With an href to a page that exists the tag passes, and after a blank
  // line, which ends the HTML block, both write the href=docs/nowhere.md>
  // after it as text of a paragraph, where parse5 reads no link.
  for (const body of ['<div><a\nhref=docs/guide.md>y</a></div>\n', '<div><a\n\nhref=docs/nowhere.md>y</a></div>\n']) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('the spaces at the start of a line that a quoted href value runs on to in an HTML block are part of its target', () => {
  // commonmark.js 0.31.2 and markdown-it 14.1.0 (html: true) write a line of
  // an HTML block after its first without the > and the space after it of
  // each block quote that holds the block and without the indentation of
  // each list item, and keep the other spaces at its start. parse5 7.3.0
  // reads them in the href's value in what each writes, and the URL parser
  // of Node.js 26.12.0 keeps them: it resolves docs/, a line feed, three
  // spaces and guide.md to docs/%20%20%20guide.md. Here they are in a block
  // quote, a list item or both, after a tab, which the URL parser removes,
  // after the tab that a list item's indentation takes, in the value of an
  // href on the second line of its tag, and on a line of spaces in an HTML
  // block that <pre> opens. The check exited 0 on each, as it removed the
  // spaces as it removes them in a paragraph.
  for (const [body, target, line] of [
    ['<div><a href="docs/\n   guide.md">y</a></div>\n', 'docs/   guide.md', 11],
    ['> <div><a href="docs/\n>   guide.md">y</a></div>\n', 'docs/  guide.md', 11],
    ['- <div><a href="docs/\n     guide.md">y</a></div>\n', 'docs/   guide.md', 11],
    ['> - <div><a href="docs/\n>    guide.md">y</a></div>\n', 'docs/ guide.md', 11],
    ['<div><a href="docs/\n\t guide.md">y</a></div>\n', 'docs/ guide.md', 11],
    ['-\t<div><a href="docs/\n\t  guide.md">y</a></div>\n', 'docs/  guide.md', 11],
    ['<div><a\n   href="docs/\n   guide.md">y</a></div>\n', 'docs/   guide.md', 12],
    ['<pre><a href="docs/\n   \nguide.md">y</a></pre>\n', 'docs/   guide.md', 11],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.equal(r.stderr.trim(), `README: line ${line}: link target "${target}" does not exist.`, body);
  }
  // Both write each of these with docs/, a line feed and guide.md as the
  // value, which links to docs/guide.md: the spaces are the indentation of
  // the list item, or the > and the space after it, and a tab after a >
  // that is one column wide, as here after a > two columns in, is that space.
  for (const body of [
    '- <div><a href="docs/\n  guide.md">y</a></div>\n',
    '1. <div><a href="docs/\n   guide.md">y</a></div>\n',
    '> <div><a href="docs/\n> guide.md">y</a></div>\n',
    '  > <div><a href="docs/\n  >\tguide.md">y</a></div>\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // The two write these lines otherwise. commonmark.js writes the columns
  // of a tab after a > that the > does not take as spaces, and markdown-it
  // writes the tab, which the URL parser removes; and in an HTML block that
  // <pre> opens in a list item, commonmark.js writes a line of spaces as an
  // empty line, and markdown-it the spaces past the item's indentation. The
  // check reads the target that each writes, and names each that does not
  // exist.
  for (const [body, targets] of [
    ['>\t<div><a href="docs/\n>\tguide.md">y</a></div>\n', ['docs/  guide.md']],
    ['> <div><a href="docs/\n>\tguide.md">y</a></div>\n', ['docs/  guide.md']],
    ['- <pre><a href="docs/\n     \n  guide.md">y</a></pre>\n', ['docs/   guide.md']],
    ['>\t<div><a href="docs/\n>\tnowhere.md">y</a></div>\n', ['docs/  nowhere.md', 'docs/nowhere.md']],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.deepEqual(
      r.stderr.trim().split('\n'),
      targets.map((target) => `README: line 11: link target "${target}" does not exist.`),
      body,
    );
  }
});

test('the spaces at the start of a line that a quoted href value of a paragraph runs on to are read as each renderer writes them', () => {
  // commonmark.js 0.31.2 writes a line of a paragraph after its first
  // without the spaces and tabs at its start. markdown-it 14.1.0 (html:
  // true) writes it without the spaces before the > of each block quote
  // that the line goes on with, up to the innermost, the > and the space
  // after it, and the indentation of the list items outside that block
  // quote; without the indentation of the list items inside the innermost
  // block quote that holds the paragraph, or of those that hold it where no
  // block quote does; and with the other spaces at its start in raw HTML.
  // parse5 7.3.0 reads docs/, a line feed and guide.md in the href's value
  // in what commonmark.js writes of the first body, and docs/, a line feed,
  // three spaces and guide.md in what markdown-it writes, which the URL
  // parser of Node.js 26.12.1 resolves to docs/%20%20%20guide.md. Here
  // the spaces are in a block quote, a list item or both, on a line that
  // goes on with them lazily, after a tab that follows a >, after the tab
  // that a list item's indentation takes, in a setext heading, after a
  // --!> that ends a comment for a browser, and on lines that end in a
  // carriage return and a line feed. The check exited 0 on each, as it read
  // the target that commonmark.js writes alone.
  for (const [body, target] of [
    ['x <a href="docs/\n   guide.md">y</a>\n', 'docs/   guide.md'],
    ['> x <a href="docs/\n>   guide.md">y</a>\n', 'docs/  guide.md'],
    ['- x <a href="docs/\n     guide.md">y</a>\n', 'docs/   guide.md'],
    ['> x <a href="docs/\n   guide.md">y</a>\n', 'docs/   guide.md'],
    ['- > x <a href="docs/\n     guide.md">y</a>\n', 'docs/     guide.md'],
    ['- > x <a href="docs/\n guide.md">y</a>\n', 'docs/ guide.md'],
    ['> > x <a href="docs/\n>   guide.md">y</a>\n', 'docs/  guide.md'],
    ['> - > - x <a href="docs/\n>       guide.md">y</a>\n', 'docs/    guide.md'],
    ['> x <a href="docs/\n>\t guide.md">y</a>\n', 'docs/ guide.md'],
    ['- x <a href="docs/\n\t guide.md">y</a>\n', 'docs/   guide.md'],
    ['x <a href="docs/\n   guide.md">y</a>\n===\n', 'docs/   guide.md'],
    ['x <!-- --!> <a href="docs/\n   guide.md">y</a> -->\n', 'docs/   guide.md'],
    ['x <a href="docs/\r\n   guide.md">y</a>\r\n', 'docs/   guide.md'],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.equal(r.stderr.trim(), `README: line 11: link target "${target}" does not exist.`, body);
  }
  // In each of these the href links to docs/guide.md in what both write:
  // markdown-it leaves out the indentation of the list item, also on a line
  // that goes on with it lazily, and the > and the space after it, and on
  // the sixth it writes the tab after the line feed, which the URL parser
  // removes. Inside an image commonmark.js writes the tag, whose href links
  // to docs/guide.md, and markdown-it writes the description as text of the
  // alt attribute, where it makes no link.
  for (const body of [
    '- x <a href="docs/\n  guide.md">y</a>\n',
    '1. x <a href="docs/\n   guide.md">y</a>\n',
    '- x <a href="docs/\n guide.md">y</a>\n',
    '> - x <a href="docs/\n>  guide.md">y</a>\n',
    '> x <a href="docs/\n> guide.md">y</a>\n',
    'x <a href="docs/\n\tguide.md">y</a>\n',
    '![<b title=">"><a href="docs/\n   guide.md">y</a>](docs/guide.md)\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // Where neither target exists, the check names each, the one that
  // commonmark.js writes first. A line break in text between two pieces of
  // raw HTML, which the quoted value of a tag that starts after the > of a
  // <? runs on over, is followed by none of the spaces in what either
  // writes, so the check names one target there, with the line where the
  // tag ends, on which the check reads its href.
  for (const [body, targets, line] of [
    ['x <a href="docs/\n   nowhere.md">y</a>\n', ['docs/nowhere.md', 'docs/   nowhere.md'], 11],
    ["x <? > <a href=\"docs/ ?>\n   guide.md <b title='\"'>y\n", ["docs/ ?>guide.md <b title='"], 12],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.deepEqual(
      r.stderr.trim().split('\n'),
      targets.map((target) => `README: line ${line}: link target "${target}" does not exist.`),
      body,
    );
  }
});

test('a quoted href value of a paragraph that runs on to the next line in a block quote inside another is read as markdown-it counts the columns of a tab there', () => {
  // In a block quote inside another, markdown-it 14.1.0 counts the columns
  // of a tab from where the text of the outer block quote starts, not from
  // the start of the line as commonmark.js 0.31.2 does. After > > 1. it
  // counts a tab as 4 columns, gives the list item an indentation of 6
  // columns, and so writes none of the tab and two spaces at the start of
  // the next line of the first body below. In each of the first three
  // bodies, commonmark.js and markdown-it (html: true) write docs/, a line
  // feed and guide.md as the href's value, which parse5 7.3.0 and the URL
  // parser of Node.js 26.12.1 resolve to docs/guide.md. In the other three,
  // commonmark.js writes that value and markdown-it writes no link: it
  // reads the first line of the fourth and the fifth as indented code, and
  // ends the block quote inside the list item of the sixth on its first
  // line. The check exited 1 on each but the fifth, reading a target with
  // spaces in it.
  for (const body of [
    '> > 1.\tx <a href="docs/\n\t  guide.md">y</a>\n',
    '> >\t1.\tx <a href="docs/\n> >\t\t guide.md">y</a>\n',
    '>  >2) x <a href="docs/\n >  > \t  guide.md">y</a>\n',
    '> > > \tx <a href="docs/\n   guide.md">y</a>\n',
    '> > - \tx <a href="docs/\n> >    guide.md">y</a>\n',
    '> > 1.\t> x <a href="docs/\n> >     >\t guide.md">y</a>\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${JSON.stringify(body)}\n${r.stderr}`);
  }
  // Where markdown-it writes spaces there, the check names the target that
  // it writes: docs/, a line feed, a space and guide.md in the first body
  // below, and docs/, a line feed, two spaces, a tab and guide.md in the
  // second, where commonmark.js writes docs/, a line feed and guide.md.
  // The check exited 0 on both. In the third, both write docs/, a line
  // feed and nowhere.md, and the check named docs/  nowhere.md as well.
  for (const [body, target] of [
    [' > >\t* x <a href="docs/\n >>   \tguide.md">y</a>\n', 'docs/ guide.md'],
    ['> >2) x <a href="docs/\n> \t>\t \tguide.md">y</a>\n', 'docs/  guide.md'],
    ['> > 1.\tx <a href="docs/\n\t  nowhere.md">y</a>\n', 'docs/nowhere.md'],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, JSON.stringify(body));
    assert.equal(r.stderr.trim(), `README: line 11: link target "${target}" does not exist.`, JSON.stringify(body));
  }
});

test('a quoted href value of a paragraph that runs on to a line that goes on with it lazily and whose text starts at a > names the target that commonmark.js writes alone', () => {
  // CommonMark reads the > of a block quote after at most 3 columns of
  // spaces and tabs, so a line of six spaces and > guide.md">y</a> after
  // > 10. x <a href="docs/ goes on with the paragraph lazily, and
  // commonmark.js 0.31.2 writes > guide.md">y</a> on it: the href's value
  // is docs/, a line feed and > guide.md, which parse5 7.3.0 and the URL
  // parser of Node.js 26.12.1 resolve to docs/> guide.md. markdown-it
  // 14.1.0 (html: true) reads that > as the marker of the block quote and
  // writes guide.md">y</a> on the line, so its href links to docs/guide.md.
  // The check named docs/  > guide.md as well, which neither writes.
  // In the first six bodies the href that markdown-it writes links to
  // docs/guide.md too; in the last three markdown-it ends the paragraph
  // before the second line and writes no link: the second line is indented
  // code past the list item of 100., a list item that - guide.md">y</a>
  // starts, and blank. The check names the target that commonmark.js
  // writes alone.
  for (const [body, target] of [
    ['> 10. x <a href="docs/\n      > guide.md">y</a>\n', 'docs/> guide.md'],
    ['> 10. x <a href="docs/\r\n      > guide.md">y</a>\r\n', 'docs/> guide.md'],
    ['> x <a href="docs/\n    > guide.md">y</a>\n', 'docs/> guide.md'],
    [`> x <a href="docs/\n${' '.repeat(40)}> guide.md">y</a>\n`, 'docs/> guide.md'],
    ['> > x <a href="docs/\n>     > guide.md">y</a>\n', 'docs/> guide.md'],
    ['- > x <a href="docs/\n\t  > \tguide.md">y</a>\n', 'docs/> guide.md'],
    ['100. > x <a href="docs/\n    > guide.md">y</a>\n', 'docs/> guide.md'],
    ['> 10. x <a href="docs/\n      > - guide.md">y</a>\n', 'docs/> - guide.md'],
    ['> 10. x <a href="docs/\n      >\n> ">y</a>\n', 'docs/>'],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, JSON.stringify(body));
    assert.equal(r.stderr.trim(), `README: line 11: link target "${target}" does not exist.`, JSON.stringify(body));
  }
  // A line that goes on with every block quote and list item that holds the
  // paragraph is read as before, where its text starts at a > too: after
  // - x <a href="docs/, markdown-it writes the four spaces past the item's
  // indentation and > guide.md">y</a> on a line of six spaces and
  // > guide.md">y</a>, and its href links to docs/    > guide.md, which the
  // check names after docs/> guide.md. On a line that goes on lazily past
  // the > of the inner block quote, which both read as its marker, both
  // link to docs/guide.md.
  const r = check('- x <a href="docs/\n      > guide.md">y</a>\n');
  assert.equal(r.status, 1);
  assert.deepEqual(r.stderr.trim().split('\n'), [
    'README: line 11: link target "docs/> guide.md" does not exist.',
    'README: line 11: link target "docs/    > guide.md" does not exist.',
  ]);
  const lazy = check('> - > - x <a href="docs/\n>   > guide.md">y</a>\n');
  assert.equal(lazy.status, 0, lazy.stderr);
});

test('a quoted href value of a paragraph that ends above a line that goes on with it lazily and whose text starts at a > names the target that markdown-it writes', () => {
  // markdown-it 14.1.0 (html: true) writes the lines of such a paragraph
  // above that line as its text, with the spaces and tabs that
  // paragraphLead() reads, whether it then reads the > as the marker of
  // the block quote and goes on with the paragraph, as on a line of four
  // spaces and > z after > x <a href="docs/ above a space and
  // guide.md">y</a>, or ends the paragraph before the line, as after
  // 100. x <a href="docs/ above eight spaces and guide.md">y</a>, where it
  // writes that line as indented code. So its hrefs link to docs/ guide.md
  // and docs/   guide.md, which do not exist, where commonmark.js 0.31.2
  // links to docs/guide.md on each: the check names the target that
  // markdown-it writes. It once read every href of such a paragraph as
  // commonmark.js writes it alone, and exited 0 on each of these bodies.
  for (const [body, target] of [
    ['> x <a href="docs/\n guide.md">y</a>\n    > z\n', 'docs/ guide.md'],
    ['100. x <a href="docs/\n        guide.md">y</a>\n    > z\n', 'docs/   guide.md'],
    ['> 10. x <a href="docs/\n>       guide.md">y</a>\n      > z\n', 'docs/  guide.md'],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, JSON.stringify(body));
    assert.equal(r.stderr.trim(), `README: line 11: link target "${target}" does not exist.`, JSON.stringify(body));
  }
  // In one paragraph, an href whose value ends above that line has the
  // target that markdown-it writes, and one whose value runs on to the
  // line is read as commonmark.js writes it alone: after
  // > x <a href="docs/, a line of a space and guide.md">y</a> <a href="docs/
  // and a line of four spaces and > guide.md">z</a>, markdown-it links to
  // docs/ guide.md and docs/guide.md, and commonmark.js to docs/guide.md
  // and docs/> guide.md.
  const both = check('> x <a href="docs/\n guide.md">y</a> <a href="docs/\n    > guide.md">z</a>\n');
  assert.equal(both.status, 1);
  assert.deepEqual(both.stderr.trim().split('\n'), [
    'README: line 11: link target "docs/ guide.md" does not exist.',
    'README: line 12: link target "docs/> guide.md" does not exist.',
  ]);
  // A value that runs on from above that line to past it is read as
  // commonmark.js writes it alone as well: of > x <a href="docs/ above a
  // space and gui above four spaces and > de.md">y</a>, markdown-it writes
  // de.md">y</a> on the third line, so its href links to docs/ guide.md,
  // which the check does not name, and commonmark.js to docs/gui> de.md.
  const over = check('> x <a href="docs/\n gui\n    > de.md">y</a>\n');
  assert.equal(over.status, 1);
  assert.equal(over.stderr.trim(), 'README: line 11: link target "docs/gui> de.md" does not exist.');
});

test('a quoted href value of a paragraph that starts on or below a line that goes on with it lazily and whose text starts at a > names the target that markdown-it writes', () => {
  // In these bodies markdown-it 14.1.0 (html: true) reads the > of such a
  // line as the marker of the block quote that holds the paragraph and
  // goes on with the paragraph: it writes y of the line of four spaces and
  // > y after > x, where commonmark.js 0.31.2 writes > y. An href whose
  // value starts on that line, or below it, and runs on to the next line
  // links to docs/ guide.md in what markdown-it writes, which does not
  // exist, and to docs/guide.md in what commonmark.js writes: the check
  // names the target that markdown-it writes. It once read the value of
  // such an href as commonmark.js writes it alone, and exited 0 on each of
  // these bodies.
  for (const [body, line] of [
    ['> x\n    > y\n> <a href="docs/\n>  guide.md">z</a>\n', 13],
    ['> x\n    > <a href="docs/\n guide.md">y</a>\n', 12],
    ['> > x\n>     > y\n> > <a href="docs/\n> >  guide.md">z</a>\n', 13],
    ['- > x\n\t  > y\n  > <a href="docs/\n  >  guide.md">z</a>\n', 13],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, JSON.stringify(body));
    assert.equal(r.stderr.trim(), `README: line ${line}: link target "docs/ guide.md" does not exist.`, JSON.stringify(body));
  }
  // A value that starts below such a line and runs on to another one is
  // read as commonmark.js writes it alone, as one that runs on to the
  // first: of > x, four spaces and > y, > <a href="docs/ and four spaces
  // and > guide.md">z</a>, commonmark.js links to docs/> guide.md and
  // markdown-it to docs/guide.md.
  const second = check('> x\n    > y\n> <a href="docs/\n    > guide.md">z</a>\n');
  assert.equal(second.status, 1);
  assert.equal(second.stderr.trim(), 'README: line 13: link target "docs/> guide.md" does not exist.');
});

test("a quote in an attribute's name in an HTML block opens no quoted value, and no tag is read inside another", () => {
  // commonmark.js 0.31.2 and markdown-it 14.1.0 (html: true) pass each of
  // these blocks through, and parse5 7.3.0, which reads a tag as the HTML
  // standard has a browser's tokenizer read it, reads an a element with an
  // href of docs/nowhere.md in what each writes: a quote in an attribute's
  // name is part of the name, and a name may follow a quoted value with no
  // white space before it. The check read the quote as the start of a
  // quoted value, and so read no href after it, and exited 0 on each.
  for (const body of [
    '<div><a y" href=docs/nowhere.md>y</a></div>\n',
    "<div><a y' href=docs/nowhere.md>y</a></div>\n",
    '<div><a b="c"href="docs/nowhere.md">y</a></div>\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.equal(r.stderr.trim(), 'README: line 11: link target "docs/nowhere.md" does not exist.', body);
  }
  // parse5 reads no href of docs/nowhere.md in what they write of these:
  // the <a> is inside a quoted value, also one that runs on to the end of
  // the page, or the href is the second of its tag, which a browser drops.
  // The check read the tag inside the value, or the second href, and
  // exited 1 on each.
  for (const body of [
    '<div title="<a href=docs/nowhere.md>">y</div>\n',
    '<div><a b="<a href=docs/nowhere.md>\n',
    '<div><a href=docs/guide.md <b href=docs/nowhere.md>y</a></div>\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('a carriage return with no line feed after it ends a line', () => {
  // commonmark.js 0.31.2 and markdown-it 14.1.0 (html: true) read the
  // ## Quick Start heading, the bash code block and the link of this README
  // with each of these line endings. With carriage returns alone the check
  // read no H2 heading and no shell code block.
  const lines = ['# Title', '', '## Quick Start', '', '```bash', 'npm test', '```', '', '## Guide', '', 'Some text.'];
  const dir = mkdtempSync(join(tmpdir(), 'check-readme-'));
  try {
    mkdirSync(join(dir, 'docs'));
    writeFileSync(join(dir, 'docs', 'guide.md'), '# Guide\n\n## Setup steps\n');
    for (const ending of ['\n', '\r\n', '\r']) {
      for (const [link, status, stderr] of [
        [[], 0, ''],
        [['[y](docs/nowhere.md)'], 1, 'README: line 12: link target "docs/nowhere.md" does not exist.'],
      ]) {
        writeFileSync(join(dir, 'README.md'), [...lines, ...link, ''].join(ending));
        const r = spawnSync(process.execPath, [script, '--no-counts', join(dir, 'README.md')], { encoding: 'utf8' });
        assert.equal(r.status, status, `${JSON.stringify(ending)}\n${r.stderr}`);
        assert.equal(r.stderr.trim(), stderr, JSON.stringify(ending));
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a list of failures longer than a pipe holds reaches a reader that waits before it reads, whole', async () => {
  // Ended by process.exit(1), the check dropped what the pipe had not taken:
  // 2,084 of these 4,000 lines reached such a reader on macOS.
  const dir = mkdtempSync(join(tmpdir(), 'check-readme-'));
  try {
    mkdirSync(join(dir, 'docs'));
    writeFileSync(join(dir, 'docs', 'guide.md'), '# Guide\n\n## Setup steps\n');
    writeFileSync(join(dir, 'README.md'), `${HEAD}${'[x](docs/nowhere.md) '.repeat(4000)}\n`);
    const child = spawn(process.execPath, [script, '--no-counts', join(dir, 'README.md')], { stdio: ['ignore', 'ignore', 'pipe'] });
    // Paused before its listener is added, the pipe is not read; with a
    // listener, Node does not drain it when the check exits.
    child.stderr.pause();
    const chunks = [];
    child.stderr.on('data', (chunk) => chunks.push(chunk));
    let timer;
    await Promise.race([once(child, 'exit'), new Promise((done) => (timer = setTimeout(done, 1000)))]);
    clearTimeout(timer);
    const closed = once(child, 'close');
    child.stderr.resume();
    const [status] = await closed;
    const lines = Buffer.concat(chunks).toString('utf8').trim().split('\n');
    assert.equal(status, 1);
    assert.equal(lines.length, 4000);
    assert.ok(lines.every((l) => l === 'README: line 11: link target "docs/nowhere.md" does not exist.'), lines.at(-1));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('link text may wrap onto the next line of its paragraph, but not into another block', () => {
  for (const body of [
    'See the [release smoke\nguide](docs/nowhere.md).\n',
    '- See the [release smoke\n  guide](docs/nowhere.md).\n',
    '> See the [release smoke\n> guide](docs/nowhere.md).\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /line 12: link target "docs\/nowhere\.md" does not exist/, body);
  }
  for (const body of [
    'See the [release smoke\n\nguide](docs/nowhere.md).\n',
    '## A [heading\nguide](docs/nowhere.md)\n',
    '| a | b |\n| - | - |\n| [c | d |\ne](docs/nowhere.md)\n',
    '- a [b\n- c](docs/nowhere.md)\n',
    '```\n[a\n```\nb](docs/nowhere.md)\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('link text wraps past a line that starts with | when no delimiter row makes it a table header', () => {
  for (const body of [
    'see [the\n|guide| page](docs/nowhere.md)\n',
    '> see [the\n> | guide | page](docs/nowhere.md)\n',
    // A delimiter row with a different number of cells does not start a table.
    'see [the\n| guide | page](docs/nowhere.md)\n| - |\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /line 12: link target "docs\/nowhere\.md" does not exist/, body);
  }
  // A link that opens on a | line that is paragraph text wraps onto the next line.
  const opened = check('| see [the\nguide](docs/nowhere.md) |\n');
  assert.equal(opened.status, 1);
  assert.match(opened.stderr, /line 12: link target "docs\/nowhere\.md" does not exist/);
  // With a delimiter row, the | line is a table header and the rows below are table rows.
  for (const body of ['[a\n| t |\n| - |\nb](docs/nowhere.md)\n', '[a\n|t|u|\n|:-|-:|\n| [c | d |\ne](docs/nowhere.md)\n']) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('the lines of a table are table rows whether or not they start with |, up to the line that ends the table', () => {
  // markdown-it 14.1.1 and micromark 4.0.3 with micromark-extension-gfm-table
  // 2.1.2 render none of these with a link: the header row, the delimiter
  // row or a body row does not start with |, and the lines after it are
  // still rows of the table, so link text does not run on from one row to
  // the next. A header row ends the paragraph above it.
  for (const body of [
    '| t | u |\n--- | ---\n| [c | d |\ne](docs/nowhere.md)\n',
    't | u\n|---|---|\n| [c | d |\ne](docs/nowhere.md)\n',
    'a | b\n-|-\n| [c | d |\ne](docs/nowhere.md)\n',
    'a | b\n:-: | --:\n| [c | d |\ne](docs/nowhere.md)\n',
    '| bar | baz |\n| - | - |\n| bar | baz |\nbar\n| [c | d |\ne](docs/nowhere.md)\n',
    '[a\nt | u\n--- | ---\nb](docs/nowhere.md)\n',
    '> a | b\n> -|-\n> [c\n> d](docs/nowhere.md)\n',
    '- a | b\n  -|-\n  [c\n  d](docs/nowhere.md)\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // Both render each of these with a link to docs/nowhere.md: a code span
  // does not run on from one row to the next; a line that opens a block
  // quote or list item, or leaves the block quote that holds the table,
  // ends it; a line that goes on with a block quote's paragraph lazily is
  // not a header row; and a delimiter row that opens a list item (- | -),
  // is indented 4 columns, opens a block quote the header row is not in, or
  // is a setext underline (-), or a header row indented 4 columns that goes
  // on with a paragraph, starts no table.
  for (const [body, n] of [
    ['| a | b |\n--- | ---\n| `c | d |\n| [e](docs/nowhere.md) | f` |\n', 14],
    ['| a |\n| - |\n> | [b |\n> c](docs/nowhere.md)\n', 14],
    ['| a |\n| - |\n- | [b |\n  c](docs/nowhere.md)\n', 14],
    ['| a |\n| - |\n- [b\n  c](docs/nowhere.md)\n', 14],
    ['> | a |\n> | - |\n| [b |\nc](docs/nowhere.md)\n', 14],
    ['> foo\n| a | b |\n| - | - |\n[c\nd](docs/nowhere.md)\n', 15],
    ['| a | b |\n- | -\n| [c |\nd](docs/nowhere.md)\n', 14],
    ['| a | b |\n    --- | ---\n| [c |\nd](docs/nowhere.md)\n', 14],
    ['| a | b |\n> | - | - |\n| [c | d |\ne](docs/nowhere.md)\n', 14],
    ['| a |\n-\n| [b |\nc](docs/nowhere.md)\n', 14],
    ['foo\n    a | b\n-|-\n[c\nd](docs/nowhere.md)\n', 15],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`line ${n}: link target "docs/nowhere\\.md" does not exist`), body);
  }
});

test("a line that goes on with a list item's paragraph lazily is a table header row when a delimiter row in the list item follows it, and one that leaves out a block quote marker is paragraph text", () => {
  // markdown-it 14.1.0 and micromark 4.0.2 with micromark-extension-gfm-table
  // 2.1.1 render each of these with a link to docs/nowhere.md: the header
  // row goes on with the list item's paragraph lazily, without the item's
  // indentation, and the delimiter row is in the list item, indented by
  // the item's width or by up to 2 columns more, so the code span opened
  // in the paragraph does not run on into the row. The header row need not
  // start with |.
  for (const [body, n] of [
    ['- see `x\n| [y](docs/nowhere.md) | z` |\n  |---|---|\n', 12],
    ['1. see `x\n| [y](docs/nowhere.md) | z` |\n   |---|---|\n', 12],
    ['- see `x\n| [y](docs/nowhere.md) | z` |\n   |---|---|\n', 12],
    ['- see `x\n| [y](docs/nowhere.md) | z` |\n    |---|---|\n', 12],
    ['> - see `x\n> | [y](docs/nowhere.md) | z` |\n>   |---|---|\n', 12],
    ['- a\n  - see `x\n  | [y](docs/nowhere.md) | z` |\n    |---|---|\n', 13],
    ['- see `x\n| [y](docs/nowhere.md) | z` |\n  | --- | --- |\n  | c | d |\n', 12],
    ['- see `x\n[y](docs/nowhere.md) | z`\n  ---|---\n', 12],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`line ${n}: link target "docs/nowhere\\.md" does not exist`), body);
  }
  // Both render none of these with a link: link text opened in the
  // paragraph does not run on into the header row; and a delimiter row
  // that leaves the list item, or holds fewer cells than the header row,
  // starts no table, so the code span runs on through the | line.
  for (const body of [
    '- see [the\n| docs](docs/nowhere.md) | z |\n  |---|---|\n',
    '- see `x\n| [y](docs/nowhere.md) | z` |\n|---|---|\n',
    '- see `x\n| [y](docs/nowhere.md) | z` |\n  |---|\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // A line that goes on with a paragraph lazily without a block quote
  // marker of the line above, with or without a list item's indentation,
  // is paragraph text, as markdown-it 14.1.0 reads it: no table starts at
  // it, so the code span opened in the paragraph runs on through the | line
  // and holds the link. micromark 4.0.2 with micromark-extension-gfm-table
  // 2.1.1 starts a table inside the block quote at such a line and renders
  // the link; the check reads these three as markdown-it does.
  for (const body of [
    '> see `x\n| [y](docs/nowhere.md) | z` |\n> |---|---|\n',
    '- > see `x\n| [y](docs/nowhere.md) | z` |\n  > |---|---|\n',
    '> - see `x\n| [y](docs/nowhere.md) | z` |\n>   |---|---|\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // On such a line, link text wraps as onto any other line of the
  // paragraph: markdown-it 14.1.0 renders the first of these with a link
  // and micromark 4.0.2 without one. Both render the other three as the
  // check reads them: a link to docs/nowhere.md on the line named, and
  // none to docs/missing.md, which a code span holds.
  for (const [body, n] of [
    ['> see [the\n| docs](docs/nowhere.md) | z |\n> |---|---|\n', 12],
    ['> see\n[y](docs/guide.md) | z`\n> | --- | --- |\n>  | `c | d |\n>  | [e](docs/nowhere.md) | f` |\n', 15],
    ['- > see `x\n  y](docs/guide.md) | z\n  > |:-|:-|\n  >   | `c | d |\n| [e](docs/nowhere.md) | f` |\n', 15],
    ['>> see\n   [y](docs/nowhere.md) | z`\n>> |:-|:-|\n    x | y\n    [k](docs/missing.md) `\n', 12],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.deepEqual(r.stderr.trim().split('\n'), [`README: line ${n}: link target "docs/nowhere.md" does not exist.`], body);
  }
});

test("a line that goes on with a list item's paragraph lazily over a delimiter row 4 or more columns past the containers the line goes on with starts a paragraph there", () => {
  // The delimiter row is in the list item, so the lazy line ends the
  // item's paragraph and the item. markdown-it 14.1.0 and 14.1.1 start no
  // table there, as the delimiter row is 4 or more columns past the block
  // quotes and list items the lazy line goes on with, and read the lazy
  // line and the lines after it as one paragraph after the list item.
  // micromark 4.0.2 with micromark-extension-gfm-table 2.1.1 reads a table
  // in the list item, with the lines after the delimiter row as body rows.
  // Both render a link to docs/nowhere.md on the line named, and the code
  // span that runs on from the lazy line in markdown-it does not hold it.
  for (const [body, n] of [
    ['- see\nx | `y\n    |---|---|\n  z` | [m](docs/nowhere.md) |\n  | `c | d |\n', 14],
    ['- see\nx | `y\n     |---|---|\n  z` | [m](docs/nowhere.md) |\n  | `c | d |\n', 14],
    ['- see\nx | `y\n\t|---|---|\n  z` | [m](docs/nowhere.md) |\n  | `c | d |\n', 14],
    ['1. see\nx | `y\n    |---|---|\n   z` | [m](docs/nowhere.md) |\n   | `c | d |\n', 14],
    ['- a\n  - see\n  x | `y\n      |---|---|\n    z` | [m](docs/nowhere.md) |\n    | `c | d |\n', 15],
    ['> - see\n> x | `y\n>     |---|---|\n>   z` | [m](docs/nowhere.md) |\n>   | `c | d |\n', 14],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.deepEqual(r.stderr.trim().split('\n'), [`README: line ${n}: link target "docs/nowhere.md" does not exist.`], body);
  }
});

test('a header row that holds no | starts a table when its delimiter row holds a | or a :, unless the line follows a table row or goes on with a paragraph lazily', () => {
  // markdown-it 14.1.0 and 14.1.1 read the first two lines of each of these
  // as a paragraph and the third as the header row of a table under the
  // delimiter row ---. micromark 4.0.2 with micromark-extension-gfm-table
  // 2.1.1 reads the first line as the header row of a table, the third as
  // a body row, and --- as a thematic break. Neither renders a link.
  for (const body of ['[a\n|:-\n| e](docs/nowhere.md) |\n---\n', '[a\n:-\n| e](docs/nowhere.md) |\n---\n']) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // markdown-it starts no table at a header row that holds no |, and
  // renders a link to docs/nowhere.md in each of these, while micromark
  // starts one at the line above the delimiter row and renders no link.
  // The check reads them as micromark does.
  for (const body of ['[a\nb](docs/nowhere.md)\n:-\n', 'abc\n|:-\n| [x |\ny](docs/nowhere.md) |\n']) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // micromark starts no table at a line that follows a table row and
  // leaves the block quote or list item that holds the table, nor does the
  // check, at such a header row that holds no |; and a line that goes on
  // with a list item's paragraph lazily and holds no | is paragraph text,
  // as markdown-it reads it. Both renderers render a link to
  // docs/nowhere.md on the line named.
  for (const [body, n] of [
    ['> | a |\n> | - |\nabc\n:-\n[x\ny](docs/nowhere.md)\n', 16],
    ['1. | a |\n   | - |\nabc\n:-\n[x\ny](docs/nowhere.md)\n', 16],
    ['1. see\nabc\n   :-\n  | [e](docs/guide.md) | f` |\n z` | [m](docs/nowhere.md) |\n', 15],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.deepEqual(r.stderr.trim().split('\n'), [`README: line ${n}: link target "docs/nowhere.md" does not exist.`], body);
  }
});

test('the cells of a table row are read one at a time, and a row holds no definition and no cell past those of its header row', () => {
  // markdown-it 14.1.0 and 14.1.1, and micromark 4.0.2 with
  // micromark-extension-gfm-table 2.1.1, read the text of each cell of a
  // row on its own, show as many cells of a row as its table's header row
  // holds, and read a line of a table that looks like a definition as a
  // row, its cells holding its text. Neither renders a link in any of
  // these: link text does not run on from one cell to the next, the link
  // in the third is in a second cell of a table of one column, and no
  // definition is read on a row.
  for (const body of [
    '| a | b |\n| - | - |\n| [c | d](docs/nowhere.md) |\n',
    '| [a | b](docs/nowhere.md) |\n| - | - |\n',
    '| a |\n| - |\n| b | [c](docs/nowhere.md) |\n',
    '| a |\n| - |\n[x]: docs/nowhere.md\n',
    '| a | b |\n| - | - |\n[x]: docs/nowhere.md\n',
    '[x]: docs/nowhere.md | b\n| - | - |\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // Both render a link here: a code span does not run on from one cell to
  // the next, and a | after a backslash is text in a cell.
  for (const body of ['| a | b |\n| - | - |\n| `c | [d](docs/nowhere.md) ` |\n', '| a |\n| - |\n| [c \\| d](docs/nowhere.md) |\n']) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.deepEqual(r.stderr.trim().split('\n'), ['README: line 13: link target "docs/nowhere.md" does not exist.'], body);
  }
});

test('link text does not wrap past a setext underline, a thematic break or an HTML block start', () => {
  for (const middle of ['---', '===', '***', '___', '- - -', '<div>', '</p>', '<!-- note -->', '<pre>', '> ---']) {
    const body = `[a\n${middle}\nb](docs/nowhere.md)\n`;
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // Link text that closes before the underline is still read, and a tag
  // that cannot interrupt a paragraph does not end it.
  for (const body of ['[a\nb](docs/nowhere.md)\n---\n', '[a\n<span>\nb](docs/nowhere.md)\n']) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /link target "docs\/nowhere\.md" does not exist/, body);
  }
});

test('link text wraps past a line that 4 or more columns of indentation make paragraph text', () => {
  // A block that may end a paragraph starts after at most 3 columns of
  // indentation, and a tab moves on to column 4. <![cdata[ is not CDATA.
  for (const middle of ['    ---', '\t---', '    ***', '    ===', '    <div>', '    # h', '<![cdata[']) {
    const body = `[a\n${middle}\nb](docs/nowhere.md)\n`;
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /line 13: link target "docs\/nowhere\.md" does not exist/, body);
  }
  const item = check('[a\n    - b](docs/nowhere.md)\n');
  assert.equal(item.status, 1);
  assert.match(item.stderr, /line 12: link target "docs\/nowhere\.md" does not exist/);
  for (const middle of ['   ---', '   ***', '   ===', '   <div>', '   # h', '<![CDATA[']) {
    const body = `[a\n${middle}\nb](docs/nowhere.md)\n`;
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  assert.equal(check('[a\n   - b](docs/nowhere.md)\n').status, 0);
});

test('indentation is counted from the text of the list item or block quote that holds the line', () => {
  // 6 spaces are 4 past the text of "- [a", and 4 spaces after "> " are 4
  // past the quote's text, so the --- is paragraph text there.
  for (const body of ['- [a\n      ---\n  b](docs/nowhere.md)\n', '> [a\n>     ---\n> b](docs/nowhere.md)\n']) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /line 13: link target "docs\/nowhere\.md" does not exist/, body);
  }
  // The text of the inner item starts in column 4, so 4 spaces and --- end
  // its paragraph, as 3 spaces after "> " end a quoted one.
  for (const body of ['- x\n  - [a\n    ---\n    b](docs/nowhere.md)\n', '> [a\n>    ---\n> b](docs/nowhere.md)\n']) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // A list item with nothing on its first line ends at a blank line, so the
  // paragraph after it is not in the item and its --- is 4 columns in.
  const r = check('-\n\n  [a\n    ---\n  b](docs/nowhere.md)\n');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /line 15: link target "docs\/nowhere\.md" does not exist/);
});

test('a block quote ends the paragraph above it, and a line after a quoted paragraph continues it', () => {
  for (const body of ['[a\n> b](docs/nowhere.md)\n', '> [a\n> > b](docs/nowhere.md)\n', '- [a\n  > b](docs/nowhere.md)\n']) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // A line of paragraph text continues the paragraph without the > or the
  // indentation of the block that holds it.
  for (const body of ['> [a\nb](docs/nowhere.md)\n', '> > [a\n> b](docs/nowhere.md)\n', '- [a\nb](docs/nowhere.md)\n']) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /line 12: link target "docs\/nowhere\.md" does not exist/, body);
  }
});

test('a list item ends a paragraph only when it holds text and, if ordered, starts at 1', () => {
  for (const body of ['[a\n2. b](docs/nowhere.md)\n', '[a\n10) b](docs/nowhere.md)\n']) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /line 12: link target "docs\/nowhere\.md" does not exist/, body);
  }
  const empty = check('[a\n+ \nb](docs/nowhere.md)\n');
  assert.equal(empty.status, 1);
  assert.match(empty.stderr, /line 13: link target "docs\/nowhere\.md" does not exist/);
  // A line that does not continue the block quote holding the paragraph
  // starts a list at any number.
  for (const body of ['[a\n1. b](docs/nowhere.md)\n', '[a\n- b](docs/nowhere.md)\n', '> [a\n2. b](docs/nowhere.md)\n']) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('link text does not wrap past an empty ATX heading or an underline that \\r\\n ends, or between lines of indented code', () => {
  for (const body of ['[a\n#\nb](docs/nowhere.md)\n', '[a\r\n---\r\nb](docs/nowhere.md)\r\n', '    code [a\n    b](docs/nowhere.md)\n']) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  const r = check('[a\r\nb](docs/nowhere.md)\r\n');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /line 12: link target "docs\/nowhere\.md" does not exist/);
});

test('an inline link on a line of indented code is not read; one on a paragraph line indented as far is, and so is an href', () => {
  // Indented code starts 4 or more columns past where the text of the block
  // quote or list item that holds the line starts, a tab moving on to column
  // 4, on a line that does not go on with a paragraph. Its text is shown as
  // written, so it holds no inline link. Inside an HTML block such a line is
  // raw HTML, where an inline link is text too, but an href is a link. A
  // line whose text starts with | may be a paragraph, not a table row, and
  // then the line indented 4 columns after it goes on with that paragraph.
  for (const body of [
    'Text.\n\n    [x](docs/nowhere.md)\n',
    'Text.\n\n\t[x](docs/nowhere.md)\n',
    '- item\n\n        [x](docs/nowhere.md)\n',
    '- item\n\n      [x](docs/nowhere.md)\n',
    '1.     [x](docs/nowhere.md)\n\n   text\n\n       [y](docs/nowhere.md)\n',
    '> Text.\n>\n>     [x](docs/nowhere.md)\n',
    'Text.\n>     [x](docs/nowhere.md)\n',
    '```\nx\n```\n    [x](docs/nowhere.md)\n',
    '### Heading\n    [x](docs/nowhere.md)\n',
    '<div>\n    [x](docs/nowhere.md)\n</div>\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  for (const [body, n] of [
    ['Text.\n    [x](docs/nowhere.md)\n', 12],
    ['- item\n\n    [x](docs/nowhere.md)\n', 13],
    ['> Text.\n>\n>    [x](docs/nowhere.md)\n', 13],
    ['> Text.\n    [x](docs/nowhere.md)\n', 12],
    ['    code\n[x](docs/nowhere.md)\n', 12],
    ['<table>\n  <tr>\n    <td><a href="docs/nowhere.md">x</a></td>\n  </tr>\n</table>\n', 13],
    ['<p align="center">\n    <a href="docs/nowhere.md"><img src="logo.png"></a>\n</p>\n', 12],
    ['<pre>\ntext\n\n    <a href="docs/nowhere.md">x</a>\n</pre>\n', 14],
    ['| a\n    [x](docs/nowhere.md)\n', 12],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`line ${n}: link target "docs/nowhere\\.md" does not exist`), body);
  }
});

test('an inline link on a line of indented code after a table row is not read', () => {
  // markdown-it 14.1.0 and 14.1.1, and micromark 4.0.2 with
  // micromark-extension-gfm-table 2.1.1, end a table at a line indented 4
  // or more columns past the block quotes and list items that hold it, and
  // render that line as a code block, with no link.
  const r = check('| a |\n| - |\n    [x](docs/nowhere.md)\n');
  assert.equal(r.status, 0, r.stderr);
  // Both render the link to docs/one.md and none to docs/two.md: the last
  // two lines are a code block, after a table whose header row goes on
  // with the list item's paragraph lazily.
  const lazy = check('- see\n| [y](docs/one.md) | z |\n  -|-\n      | `c | d |\n      | [e](docs/two.md) | f` |\n');
  assert.equal(lazy.status, 1);
  assert.deepEqual(lazy.stderr.trim().split('\n'), ['README: line 12: link target "docs/one.md" does not exist.']);
});

test('a line that opens a block quote or list item and then indented code after a | line that is paragraph text holds no inline link', () => {
  // With no delimiter row after it, the | line is paragraph text. A block
  // quote or list item interrupts that paragraph, and 4 more columns after
  // its marker start indented code inside it, shown as written. A line that
  // goes on with the block quote and the paragraph is paragraph text.
  for (const body of ['| a\n>     [x](docs/nowhere.md)\n', '| a\n-     [x](docs/nowhere.md)\n', '- | a\n  >     [x](docs/nowhere.md)\n']) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  const r = check('> | a\n>     [x](docs/nowhere.md)\n');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /line 12: link target "docs\/nowhere\.md" does not exist/);
});

test('an inline link indented 4 or more columns after a | line that is paragraph text is read where that line keeps a list item or a paragraph open', () => {
  // A line that starts with | is paragraph text when no table row precedes
  // it and no delimiter row with as many cells follows it, also where it
  // goes on with a list item's paragraph lazily. The list item then stays
  // open, and after a blank line the line indented 5 columns, 3 past the
  // item's text, is a paragraph in it. After b, | - | - | has 2 cells to
  // b's 1, no delimiter row follows | a | b |, and no ordered list that
  // starts at 2, empty list item or indented code interrupts a paragraph,
  // so the line after two tabs goes on with b's paragraph.
  for (const [body, n] of [
    ['* item\n| a\n\n     [x](docs/nowhere.md)\n', 14],
    ['b\n| - | - |\n| a | b |\n2) two\n1.\n\t\t[x](docs/nowhere.md)\n', 16],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`line ${n}: link target "docs/nowhere\\.md" does not exist`), body);
  }
});

test('a code span may run on to a later line of its paragraph, and a [ or a link inside it is not read', () => {
  // markdown-it 14.1.0 renders none of these with a link or a definition.
  for (const body of [
    'a `[x\ny` ](docs/nowhere.md)\n',
    'a `[x\nb](docs/nowhere.md)\nc` d\n',
    // `` has no closing run of two backticks, so it is text, and the ` after
    // it opens a span that the ` on the next line closes.
    'a `` b `[x\ny` ](docs/nowhere.md)\n',
    '> a `[x\n> y` ](docs/nowhere.md)\n',
    '- a `[x\n  y` ](docs/nowhere.md)\n',
    'a `x\n[y](docs/nowhere.md)\nz`\n',
    'a `x\n<a href="docs/nowhere.md">y</a>\nz`\n',
    'a `x\n[y]: docs/nowhere.md\nz`\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // markdown-it 14.1.0 renders each of these with the link or definition:
  // after a span that closes on the next line; after a run that no run of as
  // many backticks closes; after a blank line, a list item, a heading, a
  // table row, a fence, a thematic break, a setext underline or an HTML block
  // start, which a span does not run past; and after an escaped backtick,
  // which opens none.
  for (const [body, line] of [
    ['a `x\ny` [z](docs/nowhere.md)\n', 12],
    ['a ``[x\ny` ](docs/nowhere.md)\n', 12],
    ['a `x\n\n[z](docs/nowhere.md) y`\n', 13],
    ['- a `x\n- [z](docs/nowhere.md) y`\n', 12],
    ['a `x\n## [z](docs/nowhere.md) y`\n', 12],
    ['a `x\n| a | b |\n| - | - |\n| [z](docs/nowhere.md) | y` |\n', 14],
    ['a `x\n```\nb\n```\n[z](docs/nowhere.md) y`\n', 15],
    ['a `x\n***\n[z](docs/nowhere.md) y`\n', 13],
    ['a `x\n---\n[z](docs/nowhere.md) y`\n', 13],
    ['a `x\n<!-- c -->\n[z](docs/nowhere.md) y`\n', 13],
    ['a \\`x\n[z](docs/nowhere.md) y`\n', 12],
    ['a `x\n\n[y]: docs/nowhere.md\nz`\n', 13],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`line ${line}: link target "docs/nowhere\\.md" does not exist`), body);
  }
});

test('a code span runs on to the lines that go on with its paragraph as link text does, and no further', () => {
  // An ordered list item that starts at 2 and a --- after 4 spaces do not
  // end a paragraph, and a line without > goes on with a quoted paragraph,
  // so the span from the first line holds the [ or the link.
  for (const body of [
    'a `x\n2. [y](docs/nowhere.md) z`\n',
    'a `x\n    ---\n[y](docs/nowhere.md) z`\n',
    '> a `[x\ny` ](docs/nowhere.md)\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // A block quote ends the paragraph above it, and a quote inside a quote
  // ends a quoted one, so the span does not run on to the link.
  for (const body of ['a `x\n> [z](docs/nowhere.md) y`\n', '> a `x\n> > [z](docs/nowhere.md) y`\n']) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /line 12: link target "docs\/nowhere\.md" does not exist/, body);
  }
});

test('a code span runs on past a line that starts with | when no delimiter row makes it a table header, and not past a header', () => {
  // No delimiter row with as many cells follows the | line, so it is text of
  // the paragraph, and the span from the first line holds the link.
  for (const body of [
    'a `x\n| [y](docs/nowhere.md) z`\n',
    'a `x\n|guide|\n[y](docs/nowhere.md) z`\n',
    '> a `x\n> | [y](docs/nowhere.md) z`\n',
    '- a `x\n  | [y](docs/nowhere.md) z`\n',
    'a `x\n| [y](docs/nowhere.md) | z` |\n| - |\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // A delimiter row with as many cells makes the | line a table's header
  // row, which ends the paragraph above it, so the span does not run on.
  for (const body of ['a `x\n| [z](docs/nowhere.md) y` |\n| - |\n', '> a `x\n> | [z](docs/nowhere.md) y` |\n> | - |\n']) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /line 12: link target "docs\/nowhere\.md" does not exist/, body);
  }
});

test('a backtick inside an autolink, a tag or a link title opens no code span on to a later line, and a span that opens holds the tags after it', () => {
  // markdown-it 14.1.0 and commonmark.js 0.31.2 render each of these with the
  // link or the href of the second line, as the backtick on the first line
  // is part of a tag, an autolink or a link title.
  for (const body of [
    'a <b title="`">\n[z](docs/nowhere.md) y`\n',
    'a <https://example.org/`>\n[z](docs/nowhere.md) y`\n',
    '[x](docs/guide.md "`")\n[z](docs/nowhere.md) y`\n',
    'a <b title="`">\n<a href="docs/nowhere.md">y</a> z`\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /line 12: link target "docs\/nowhere\.md" does not exist/, body);
  }
  // They render none of these with a link or an href: a code span holds the
  // [ or the tag, from the first line to a backtick on the second, which may
  // sit in a tag's attribute, as it does in the first.
  for (const body of [
    'a `[x\n<b title="`"> ](docs/nowhere.md)\n',
    'a `x <a href="docs/nowhere.md">\ny`\n',
    'a `x\ny` `<a href="docs/nowhere.md">`\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('a fence inside a block quote ends the paragraph above it, so a backtick there opens no code span past it', () => {
  // A fence of backticks, or of tildes, which a backtick may follow, after
  // the > of the quote that holds the paragraph, after the indentation of a
  // list item in that quote, after a quote inside the quote or inside a list
  // item, after a tab or after 3 more spaces, ends the paragraph, and the
  // backtick before the link has no run to close it there, also when one
  // follows the block.
  for (const body of [
    '> a `x [y](docs/nowhere.md)\n> ```\n> z`\n> ```\n',
    '> a `x [y](docs/nowhere.md)\n> ~~~\n> z`\n> ~~~\n',
    '> - a `x [y](docs/nowhere.md)\n>   ```\n>   z`\n>   ```\n',
    '> a `x [y](docs/nowhere.md)\n> ```\n> z\n> ```\n> w`\n',
    '> a `x [y](docs/nowhere.md)\n> ~~~ z`\n',
    '> > a `x [y](docs/nowhere.md)\n> > ```\n> > z`\n',
    '- > a `x [y](docs/nowhere.md)\n  > ```\n  > z`\n',
    '> a `x [y](docs/nowhere.md)\n>\t```\n> z`\n',
    '> a `x [y](docs/nowhere.md)\n>    ```\n> z`\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, /line 11: link target "docs\/nowhere\.md" does not exist/, body);
  }
  // None of these is a fence, and each goes on with the paragraph, so the
  // backtick before the link opens a span that the one after it closes:
  // backticks with a backtick after them, backticks 4 columns past the text
  // of the quote, and an ordered list item that starts at 2.
  for (const body of [
    '> a `x [y](docs/nowhere.md)\n> ```z`\n',
    '> a `x [y](docs/nowhere.md)\n>     ```\n> z`\n',
    '> a `x [y](docs/nowhere.md)\n> 2. ```\n> z`\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('no line of a fenced code block inside a block quote has links, to its closing fence or the end of the quote or list item that holds it', () => {
  // The block runs on past a fence of the other character, a shorter one,
  // one with text after it or one 4 columns in, past a blank quoted line, a
  // > and lines indented for a list item that holds the block or its quote,
  // and to the end of the page when no fence closes it. Its opening fence
  // holds no link.
  for (const body of [
    '> ```\n> [y](docs/nowhere.md)\n> ```\n',
    '> ~~~\n> [y](docs/nowhere.md)\n> ~~~\n',
    '> ~~~\n> <a href="docs/nowhere.md">y</a>\n> ~~~\n',
    '> ```\n> [y](docs/nowhere.md)\n',
    '> ```js [y](docs/nowhere.md)\n> a\n> ```\n',
    '> ~~~\n> ```\n> [y](docs/nowhere.md)\n> ~~~\n',
    '> ````\n> ```\n> [y](docs/nowhere.md)\n',
    '> ```\n> ``` x\n> [y](docs/nowhere.md)\n> ```\n',
    '> ```\n>     ```\n> [y](docs/nowhere.md)\n',
    '> ```\n>\n> [y](docs/nowhere.md)\n> ```\n',
    '> ```\n> > ```\n> [y](docs/nowhere.md)\n',
    '> - ```\n>\n>   [y](docs/nowhere.md)\n',
    '- > ```\n  > [y](docs/nowhere.md)\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // A fence of the same character at least as long, after at most 3 spaces,
  // closes it; a line without > ends the quote and the block, as a blank
  // line does, and a line not indented for the list item ends the item.
  for (const [body, line] of [
    ['> ```\n> a\n> ````\n> [y](docs/nowhere.md)\n> ```\n', 14],
    ['> ```\n> a\n>    ```\n> [y](docs/nowhere.md)\n', 14],
    ['> ```\n> a\n[y](docs/nowhere.md)\n', 13],
    ['> ```\n> a\n\n[y](docs/nowhere.md)\n', 14],
    ['> - ```\n> [y](docs/nowhere.md)\n', 12],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`line ${line}: link target "docs/nowhere\\.md" does not exist`), body);
  }
});

test('a fenced code block whose fence starts its line runs on past a shorter fence and a fence with text after it', () => {
  // The link's line is in the block: after a fence with text after it,
  // inside a block of 4 backticks after a fence of 3, and inside a block of
  // 4 tildes after a fence of 3.
  for (const body of [
    '```\nnpm i\n``` x\n[y](docs/nowhere.md)\n```\n',
    '````\n```\n[y](docs/nowhere.md)\n```\n````\n',
    '~~~~\n~~~\n[y](docs/nowhere.md)\n~~~~\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // A run of the same character at least as long, with only spaces and tabs
  // after it, closes the block, and the line after it is read.
  for (const [body, line] of [
    ['````\na\n`````\n[y](docs/nowhere.md)\n', 14],
    ['```\na\n``` \t\n[y](docs/nowhere.md)\n', 14],
    ['~~~\na\n~~~~\n[y](docs/nowhere.md)\n', 14],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`line ${line}: link target "docs/nowhere\\.md" does not exist`), body);
  }
});

test('a fenced code block whose fence starts its line runs on past a fence 4 or more columns past where the text of the list items that hold it starts', () => {
  // Such a fence is code, not a closing fence: 4 spaces or a tab in at the
  // top level, and 4 columns past where the text of a bullet or an ordered
  // list item starts. The link's line is in the block.
  for (const body of [
    '```\na\n    ```\n[y](docs/nowhere.md)\n```\n',
    '~~~\na\n\t~~~\n[y](docs/nowhere.md)\n~~~\n',
    '- x\n\n  ```\n  a\n      ```\n  [y](docs/nowhere.md)\n  ```\n',
    '1. x\n\n   ```\n   a\n       ```\n   [y](docs/nowhere.md)\n   ```\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // A fence at most 3 columns past where that text starts closes the block,
  // and the line after it is read.
  for (const [body, line] of [
    ['```\na\n   ```\n[y](docs/nowhere.md)\n', 14],
    ['- x\n\n  ```\n  a\n     ```\n  [y](docs/nowhere.md)\n', 16],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`line ${line}: link target "docs/nowhere\\.md" does not exist`), body);
  }
});

test('no line after a fence where the text of a list item starts has links, to its closing fence or the end of the list items that hold it', () => {
  // The fence follows the marker of a list item that the line opens: a
  // bullet or an ordered item, after a tab, after a second marker, in an
  // item that a bullet opens inside another or that starts at 1 after a
  // paragraph. The block runs on past a blank line, a shorter fence, one of
  // the other character, one with text after it and one 4 columns past the
  // item's text, and to the end of the page when no fence closes it.
  for (const body of [
    '- ```\n  [y](docs/nowhere.md)\n  ```\n',
    '1. ~~~\n   [y](docs/nowhere.md)\n   ~~~\n',
    '1) ```\n   [y](docs/nowhere.md)\n   ```\n',
    '* ```js\n  <a href="docs/nowhere.md">y</a>\n  ```\n',
    '-\t```\n\t[y](docs/nowhere.md)\n\t```\n',
    '- - ```\n    [y](docs/nowhere.md)\n    ```\n',
    '- a\n  - ```\n    [y](docs/nowhere.md)\n    ```\n',
    'a\n1. ```\n   [y](docs/nowhere.md)\n   ```\n',
    '- ```\n\n  [y](docs/nowhere.md)\n  ```\n',
    '- ````\n  ```\n  [y](docs/nowhere.md)\n  ````\n',
    '- ```\n  ~~~\n  [y](docs/nowhere.md)\n  ```\n',
    '- ```\n  ``` x\n  [y](docs/nowhere.md)\n  ```\n',
    '- ```\n      ```\n  [y](docs/nowhere.md)\n  ```\n',
    '- ```\n  [y](docs/nowhere.md)\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // A fence of the same character at least as long, at most 3 spaces past
  // the item's text and with only spaces after it, closes the block, and the
  // lines after it are read: in the item, after a blank line, or in the next
  // list item. A line not indented for the item ends the item, and so the
  // block. None of the last three is a fence: an ordered item that starts at
  // 2 does not end the paragraph above it, 5 spaces after a marker start
  // indented code, and a backtick may not follow a run of them.
  for (const [body, line] of [
    ['- ```\n  a\n  ```\n  [y](docs/nowhere.md)\n', 14],
    ['- ```\n  a\n   ```\n  [y](docs/nowhere.md)\n', 14],
    ['- ````\n  a\n  `````\n  [y](docs/nowhere.md)\n', 14],
    ['- ~~~\n  a\n  ~~~  \n  [y](docs/nowhere.md)\n', 14],
    ['- ```\n  a\n  ```\n\n[y](docs/nowhere.md)\n', 15],
    ['- ```\n  a\n  ```\n- [y](docs/nowhere.md)\n', 14],
    ['- ```\n  a\n[y](docs/nowhere.md)\n', 13],
    ['- ```\n- [y](docs/nowhere.md)\n', 12],
    ['a\n2. ```\n[y](docs/nowhere.md)\n', 13],
    ['-     ```\n  [y](docs/nowhere.md)\n', 12],
    ['- ``` `\n  [y](docs/nowhere.md)\n', 12],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`line ${line}: link target "docs/nowhere\\.md" does not exist`), body);
  }
});

test('no link is read on the opening or closing line of a fenced code block, and one after the block is', () => {
  // What follows the run of an opening fence is the block's info string,
  // and a line of ``` or ~~~ with text after its run closes no block as
  // CommonMark reads it, so it is code. The fence starts the line, is
  // indented for the list item that holds it, or follows a list marker.
  for (const body of [
    '```bash [x](docs/nowhere.md)\nnpm i\n```\n',
    '```\nnpm i\n``` [x](docs/nowhere.md)\n',
    '~~~ [x](docs/nowhere.md)\nnpm i\n~~~\n',
    '~~~\nnpm i\n~~~ [x](docs/nowhere.md)\n',
    '```html <a href="docs/nowhere.md">x</a>\nnpm i\n```\n',
    '```\nnpm i\n``` <a href="docs/nowhere.md">x</a>\n',
    '- a\n\n  ```bash [x](docs/nowhere.md)\n  npm i\n  ```\n',
    '- ```bash [x](docs/nowhere.md)\n  npm i\n  ```\n',
    '1. ~~~ [x](docs/nowhere.md)\n   npm i\n   ~~~\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // The link on the line after the block is read, and the one on its
  // opening fence is not.
  for (const body of [
    '```bash [x](docs/nowhere.md)\nnpm i\n```\n[y](docs/nowhere.md)\n',
    '- ```bash [x](docs/nowhere.md)\n  npm i\n  ```\n  [y](docs/nowhere.md)\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.deepEqual(r.stderr.trim().split('\n'), ['README: line 14: link target "docs/nowhere.md" does not exist.'], body);
  }
});

test('a fenced code block whose fence starts a later line of a list item ends with the list items that hold it, and the lines after it are read', () => {
  // The block ends at a line that is not indented for the list item that
  // holds it: the link's line, after a blank line or none, in a bullet or
  // an ordered item and in a block of backticks or of tildes; a list item
  // that the link's line opens; the link's line indented for the outer item
  // of two, when the block is in the inner one; and a fence of the same
  // character, which opens another block, closed on the line above the
  // link, rather than closing this one.
  for (const [body, line] of [
    ['- a\n\n  ```\n  x\n\n[y](docs/nowhere.md)\n', 16],
    ['- a\n\n  ~~~\n  x\n[y](docs/nowhere.md)\n', 15],
    ['1. a\n\n   ```\n   x\n\n[y](docs/nowhere.md)\n', 16],
    ['- a\n  ```\n  x\n- [y](docs/nowhere.md)\n', 14],
    ['- a\n  - b\n\n    ```\n    x\n\n  [y](docs/nowhere.md)\n', 17],
    ['- a\n\n  ```\n  x\n```\n```\n[y](docs/nowhere.md)\n', 17],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`line ${line}: link target "docs/nowhere\\.md" does not exist`), body);
  }
  // The block holds a line indented for the list items that hold it, past
  // one blank line or two, in the inner item of two and further in. A fence
  // that is not indented for the item opens a block that holds the link, and
  // a line 4 columns in that is not indented for an item 5 columns wide is
  // indented code.
  for (const body of [
    '- a\n\n  ```\n  x\n\n  [y](docs/nowhere.md)\n',
    '- a\n\n  ```\n\n\n  [y](docs/nowhere.md)\n',
    '- a\n  - b\n\n    ```\n    x\n\n    [y](docs/nowhere.md)\n',
    '- a\n\n  ```\n  x\n      [y](docs/nowhere.md)\n',
    '- a\n\n  ```\n  x\n```\n[y](docs/nowhere.md)\n```\n',
    '10.  a\n\n     ```\n     x\n    [y](docs/nowhere.md)\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // A heading after the list item is not in the block, so a link to it
  // resolves.
  const r = check('See [next](#next).\n\n- a\n\n  ```\n  x\n## Next\n');
  assert.equal(r.status, 0, r.stderr);
});

test('a heading after a fenced code block in a list item holds its anchor', () => {
  // The fence that closes the block starts its line, and was read as the
  // start of another block, which ran on to the end of the page.
  const r = check('See [next](#next).\n\n- ```\n  a\n  ```\n\n## Next\n');
  assert.equal(r.status, 0, r.stderr);
});

test('a # line of an HTML block holds no anchor, and a heading after the block does', () => {
  // CommonMark reads each line of the block as raw HTML: in a block that
  // <div> or <details> opens, up to a blank line, also after a line of ```
  // there, and in a comment, up to -->. GitHub shows such a line as text,
  // with no heading and no anchor, so it does not count for #setup-1 either.
  for (const [body, anchor, where] of [
    ['[s](#setup)\n\n<div>\n## Setup\n</div>\n', '#setup', 'README.md'],
    ['[s](#setup)\n\n<div>\n```\n## Setup\n</div>\n', '#setup', 'README.md'],
    ['[s](#setup)\n\n<details>\n## Setup\n</details>\n', '#setup', 'README.md'],
    ['[s](#setup)\n\n<!--\n## Setup\n-->\n', '#setup', 'README.md'],
    ['[s](#setup-1)\n\n## Setup\n\n<div>\n## Setup\n</div>\n', '#setup-1', 'README.md'],
    ['[s](docs/guide.md#setup)\n', '#setup', 'docs/guide.md'],
  ]) {
    const r = check(body, { 'docs/guide.md': '# Guide\n\n<div>\n## Setup\n</div>\n' });
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`^README: line 11: anchor "${anchor}" has no matching heading in ${where.replace('.', '\\.')}\\.$`, 'm'), body);
  }
  // A blank line ends a <div> block, and a comment that ends on its first
  // line is that line alone: the heading after each holds the anchor.
  for (const body of ['[s](#setup)\n\n<div>\n</div>\n\n## Setup\n', '[s](#setup)\n\n<!-- x -->\n## Setup\n']) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test("a ## line of an HTML block is not the README's first H2, and a ## line after the block is", () => {
  // CommonMark reads each line of the block as raw HTML: in a block that
  // <div> opens, or <span> alone on a line (kind 7), up to a blank line, and
  // in a comment, up to -->. No heading starts on such a line, so it is not
  // the Quick Start.
  const dir = mkdtempSync(join(tmpdir(), 'check-readme-'));
  try {
    const run = (readme) => {
      writeFileSync(join(dir, 'README.md'), readme);
      return spawnSync(process.execPath, [script, '--no-counts', join(dir, 'README.md')], { encoding: 'utf8' });
    };
    const command = '\n```bash\nnpm test\n```\n';
    for (const tag of ['div', 'span']) {
      const none = run(`# Title\n\n<${tag}>\n## Quick Start\n</${tag}>\n${command}`);
      assert.equal(none.status, 1, tag);
      assert.match(none.stderr, /^README: README has no H2 heading; the first one must be "## Quick Start"\.$/m, tag);
      const other = run(`# Title\n\n<${tag}>\n## Quick Start\n</${tag}>\n\n## Install\n${command}`);
      assert.equal(other.status, 1, tag);
      assert.match(other.stderr, /^README: first H2 is "Install" at line 7; it must be "Quick Start"\.$/m, tag);
    }
    // The line that holds a comment's --> ends the block, and a blank line
    // ends a <div> or <span> block: the ## line after each is the first H2.
    for (const [readme, at] of [
      [`# Title\n\n<!--\n## Install\n-->\n## Quick Start\n${command}`, 6],
      [`# Title\n\n<div>\n## Install\n</div>\n\n## Quick Start\n${command}`, 7],
      [`# Title\n\n<span>\n## Install\n</span>\n\n## Quick Start\n${command}`, 7],
    ]) {
      const r = run(readme);
      assert.equal(r.status, 0, `${readme}\n${r.stderr}`);
      assert.match(r.stdout, new RegExp(`, Quick Start at line ${at}, `), readme);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a line at column 0 after an HTML block in a list item ends the list, also after an indented line of the block, so an HTML block that a line below opens holds the ## lines after it', () => {
  // A line of an HTML block is raw HTML, not paragraph text, so no line
  // goes on with it lazily: plain, at column 0, ends the list item and
  // starts a paragraph, which the indented <!-- below interrupts with a
  // comment that runs to the end of the file. commonmark.js 0.31.2 and
  // markdown-it 14.1.0 render no H2 for any of these: in a comment, after
  // an indented line of it or after the indented line that ends it, and
  // in a block that <div> opens, after an indented line of it.
  const dir = mkdtempSync(join(tmpdir(), 'check-readme-'));
  try {
    const run = (readme) => {
      writeFileSync(join(dir, 'README.md'), readme);
      return spawnSync(process.execPath, [script, '--no-counts', join(dir, 'README.md')], { encoding: 'utf8' });
    };
    const after = '## Quick Start\n\n```bash\nnpm test\n```\n\n## Guide\n\nText.\n';
    for (const item of ['- <!-- a note\n  more\n', '- <!--\n  a note -->\n', '- <div>\n  more\n', '- <!-- a note\n']) {
      const readme = `# Title\n\n${item}plain\n  <!--\n${after}`;
      const r = run(readme);
      assert.equal(r.status, 1, `${readme}\n${r.stdout}`);
      assert.match(r.stderr, /^README: README has no H2 heading; the first one must be "## Quick Start"\.$/m, readme);
    }
    // A line that goes on with the list item holds the <!-- in the item, so
    // plain, after it, goes on with no paragraph and ends the item, and the
    // ## line below it is the first H2.
    const held = run(`# Title\n\n- <!-- a note\n  more -->\n  <!-- x -->\nplain\n${after}`);
    assert.equal(held.status, 0, held.stderr);
    assert.match(held.stdout, /, Quick Start at line 7, /);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a fenced code block in a list item is a code block to the first-command and benchmark-comment checks', () => {
  const dir = mkdtempSync(join(tmpdir(), 'check-readme-'));
  try {
    const run = (readme) => {
      writeFileSync(join(dir, 'README.md'), readme);
      return spawnSync(process.execPath, [script, '--no-counts', join(dir, 'README.md')], { encoding: 'utf8' });
    };
    // The language is read after the fence, past the list marker before it.
    const shell = run('# Title\n\n## Quick Start\n\n1. ```bash\n   npm test\n   ```\n');
    assert.equal(shell.status, 0, shell.stderr);
    assert.match(shell.stdout, /first command at line 6,/);
    const js = run('# Title\n\n## Quick Start\n\n- ```js\n  x()\n  ```\n\nnpm test\n');
    assert.equal(js.status, 1);
    assert.match(js.stderr, /^README: no shell code block with a command starts before line 30; /m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const r = check('- ```bash\n  opena2a benchmark ./my-agent   # OASB-1 controls at level L2\n  ```\n');
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    /^README: line 12: the comment names level L2, but `opena2a benchmark` with level L1 \(no --level\) checks the OASB-1 controls of level L1; /m,
  );
});

test('a line of ``` or ~~~ 4 or more columns past where the text of the list items that hold it starts opens no fence, so the lines after it are read', () => {
  // markdown-it 14.1.0 and commonmark.js 0.31.2 render each of these with the
  // link: the line goes on with the paragraph above it, with ``` or ~~~ after
  // 4 spaces or a tab, 4 columns past the text of a list item, lazily inside
  // a block quote, and 7 columns in after a paragraph line 3 spaces in; with
  // no paragraph above it, it is indented code, and the link's line after it
  // starts a paragraph; and the ``` after the link opens a fence rather than
  // closing one.
  for (const [body, line] of [
    ['a\n    ```\n    [y](docs/nowhere.md)\n', 13],
    ['a\n    ~~~\n    [y](docs/nowhere.md)\n', 13],
    ['a\n\t```\n\t[y](docs/nowhere.md)\n', 13],
    ['- a\n  b\n      ```\n      [y](docs/nowhere.md)\n', 14],
    ['> a\n    ```\n    [y](docs/nowhere.md)\n', 13],
    ['   a\n       ```\n       [y](docs/nowhere.md)\n', 13],
    ['    ```\n[y](docs/nowhere.md)\n', 12],
    ['a\n    ```\n[y](docs/nowhere.md)\n```\n', 13],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`line ${line}: link target "docs/nowhere\\.md" does not exist`), body);
  }
  // They render none of these with the link: with no paragraph above it, the
  // line is indented code, as is the link's line; 2 columns past the text of
  // a list item, or as far in as the text of an item 4 columns wide, it opens
  // a fence that holds the link; and a ``` at the start of the line after it
  // opens a fence that holds the link.
  for (const body of [
    '\n    ```\n    [y](docs/nowhere.md)\n',
    '- a\n    ```\n    [y](docs/nowhere.md)\n    ```\n',
    '1.  a\n\n    ```\n    [y](docs/nowhere.md)\n',
    'a\n    ```\n```\n[y](docs/nowhere.md)\n',
  ]) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // A heading after such a line is not in a fence, so a link to it resolves.
  const r = check('[s](#setup)\n\na\n    ```\n## Setup\n');
  assert.equal(r.status, 0, r.stderr);
});

test('a line that starts with a run of backticks that a backtick follows on the line opens no fence and closes none', () => {
  // CommonMark allows no backtick in the info string of a backtick fence, and
  // markdown-it 14.1.1 and micromark 4.0.2 render each of these with the
  // link: the line is paragraph text with 3 backticks or 4, 2 spaces in,
  // after a paragraph line and in a list item, and the link on the line
  // after it goes on with its paragraph.
  for (const [body, line] of [
    ['```x`y [x](docs/nowhere.md)\n', 11],
    ['````x`y [x](docs/nowhere.md)\n', 11],
    ['  ```x`y [x](docs/nowhere.md)\n', 11],
    ['a\n```x`y [x](docs/nowhere.md)\n', 12],
    ['- a\n\n  ```x`y [x](docs/nowhere.md)\n', 13],
    ['``` `y`\n[x](docs/nowhere.md)\n', 12],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.deepEqual(r.stderr.trim().split('\n'), [`README: line ${line}: link target "docs/nowhere.md" does not exist.`], body);
  }
  // Inside a block of backticks such a line is code and closes no block, so
  // the link on the line after it is code, the fence after that closes the
  // block rather than opening one, and the link after the block is read.
  for (const [body, line] of [
    ['```\n```x`y\n[x](docs/nowhere.md)\n```\n[y](docs/nowhere.md)\n', 15],
    ['```\nnpm i\n``` `y`\n[x](docs/nowhere.md)\n```\n[y](docs/nowhere.md)\n', 16],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.deepEqual(r.stderr.trim().split('\n'), [`README: line ${line}: link target "docs/nowhere.md" does not exist.`], body);
  }
  // A heading after such a line is not in a fence, so a link to it resolves,
  // and a fence of tildes, whose info string may hold a backtick, opens a
  // block whose opening line holds no link.
  for (const body of ['[s](#setup)\n\n```x`y\n## Setup\n', '~~~ `x` [x](docs/nowhere.md)\nnpm i\n~~~\n']) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
});

test('a definition on its own line inside a list item is checked; one on the list marker\'s line is not', () => {
  const r = check('- item\n\n  [x]: docs/nowhere.md\n');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /line 13: link target "docs\/nowhere\.md" does not exist/);
  assert.equal(check('- [x]: docs/nowhere.md\n').status, 0);
});

test('a link path or anchor with a malformed %-escape is named by its line, with no stack trace', () => {
  const r = check('See [the plan](100%.md) and [setup](docs/guide.md#100%).\n', {
    'docs/how-it-works.md': '# How it works\n\nSee [the plan](100%.md) and [here](#50%off).\n',
  });
  assert.equal(r.status, 1);
  assert.deepEqual(r.stderr.trim().split('\n'), [
    'README: line 11: link target "100%.md" has a malformed %-escape; write a literal % as %25.',
    `README: line 11: anchor "#100%" has a malformed %-escape; a heading's anchor has no %, so drop the % and link a heading in docs/guide.md.`,
    'README: docs/how-it-works.md line 3: link target "100%.md" has a malformed %-escape; write a literal % as %25.',
    `README: docs/how-it-works.md line 3: anchor "#50%off" has a malformed %-escape; a heading's anchor has no %, so drop the % and link a heading in docs/how-it-works.md.`,
  ]);
});

test('an anchor with a malformed %-escape is told the anchor of the heading it names, and that anchor passes', () => {
  const heading = '## 100% coverage\n\n## Café 100%\n\n';
  const r = check(heading + 'See [x](#100%-coverage) and [y](#caf%C3%A9-100%).\n');
  assert.equal(r.status, 1);
  assert.deepEqual(r.stderr.trim().split('\n'), [
    `README: line 15: anchor "#100%-coverage" has a malformed %-escape; a heading's anchor has no %, so write "#100-coverage".`,
    `README: line 15: anchor "#caf%C3%A9-100%" has a malformed %-escape; a heading's anchor has no %, so write "#caf%C3%A9-100".`,
  ]);
  // Writing the % as %25 names no heading, since a heading's anchor has no %.
  const escaped = check(heading + 'See [x](#100%25-coverage).\n');
  assert.equal(escaped.status, 1);
  assert.match(escaped.stderr, /anchor "#100%25-coverage" has no matching heading in README\.md/);
  const advised = check(heading + 'See [x](#100-coverage) and [y](#caf%C3%A9-100).\n');
  assert.equal(advised.status, 0, advised.stderr);
});

test('a link that writes a literal % as %25 resolves', () => {
  const r = check('See [the plan](docs/100%25.md).\n', { 'docs/100%.md': '# Plan\n' });
  assert.equal(r.status, 0, r.stderr);
});

test('an anchor in a link to a directory whose name ends in .md is named by its line, with no stack trace', () => {
  const pages = { 'x.md/README.md': '# X\n\n## Setup\n' };
  const r = check('See [a](x.md#100%) and [b](x.md#setup).\n', pages);
  assert.equal(r.status, 1);
  assert.deepEqual(r.stderr.trim().split('\n'), [
    'README: line 11: link target "x.md#100%" is a directory, so its anchor names no heading; link the page in x.md that holds the heading.',
    'README: line 11: link target "x.md#setup" is a directory, so its anchor names no heading; link the page in x.md that holds the heading.',
  ]);
  const advised = check('See [a](x.md/README.md#setup) and [b](x.md).\n', pages);
  assert.equal(advised.status, 0, advised.stderr);
});

const RECALL_ONLY_FAILURE = /the Scanner Benchmark is offered for comparing products without calling it a recall-only comparison/;

test('a paragraph that offers the Scanner Benchmark for comparing products fails until it says recall-only', () => {
  const offer =
    '> For a detection comparison across products,\n' +
    '> use the [benchmark](#skills-security-benchmark) below.\n\n' +
    '## Skills Security Benchmark\n';
  const r = check(offer);
  assert.equal(r.status, 1);
  assert.match(r.stderr, new RegExp(`line 11: ${RECALL_ONLY_FAILURE.source}`));
  const fixed = check(offer.replace('a detection comparison', 'a recall-only comparison'));
  assert.equal(fixed.status, 0, fixed.stderr);
});

test('each wording of a comparison between products is read', () => {
  for (const offer of [
    'The Scanner Benchmark gives cross-product detection numbers.\n',
    'For an apples-to-apples comparison, use the Skills Security Benchmark.\n',
    'The Scanner Benchmark compares results between scanners.\n',
    '| Comparing results across products | Scanner Benchmark |\n',
    '### Comparing products across scanners with the Scanner Benchmark\n',
  ]) {
    const r = check(offer);
    assert.equal(r.status, 1, `not read: ${offer}`);
    assert.match(r.stderr, RECALL_ONLY_FAILURE);
  }
});

test('the Scanner Benchmark and a product comparison in different blocks pass', () => {
  const r = check(
    'The Scanner Benchmark scores scanners.\n\n' +
      'Compare results across products elsewhere.\n\n' +
      '| Scanner Benchmark | 270 samples |\n' +
      '| Across products | n/a |\n\n' +
      '> The Scanner Benchmark is below.\n>\n> Compare across products with care.\n\n' +
      '```md\nThe Scanner Benchmark compares results across products.\n```\n\n' +
      'Write `Scanner Benchmark across products` in code.\n',
  );
  assert.equal(r.status, 0, r.stderr);
});

test('the recall-only check ends a code span at the next run of as many backticks', () => {
  // A single backtick inside a two-backtick span does not end it, so the
  // text after the span is read and the text inside it is not.
  const after = check('Run ``a ` b``; the Scanner Benchmark compares results across scanners, see `y`.\n');
  assert.equal(after.status, 1, 'the text after ``a ` b`` is not read');
  assert.match(after.stderr, new RegExp(`line 11: ${RECALL_ONLY_FAILURE.source}`));
  const inside = check('Write ``Scanner Benchmark `x` across products`` in code.\n');
  assert.equal(inside.status, 0, inside.stderr);
});

test("this repository's README offers the Scanner Benchmark only as a recall-only comparison", () => {
  const r = spawnSync(process.execPath, [script, '--no-counts', join(repo, 'README.md')], { encoding: 'utf8' });
  assert.doesNotMatch(r.stderr, RECALL_ONLY_FAILURE);
  assert.equal(r.status, 0, r.stderr);
});

test('a dated page the README links fails until it says "as of" its date and links to the README', () => {
  const bare = check(DATED_LINK, datedPage('Every count in this document is measured from `npm test`.\n'));
  assert.equal(bare.status, 1);
  assert.match(bare.stderr, DATED);
  assert.match(
    bare.stderr,
    /it must say "as of 2026-06-03" and link to the README for the current figures; its counts are those of 2026-06-03 and are not compared with the suite\./,
  );

  const noLink = check(DATED_LINK, datedPage('> **As of 2026-06-03.** See the README for current counts.\n'));
  assert.equal(noLink.status, 1);
  assert.match(noLink.stderr, /it must link to the README for the current figures; /);

  const otherDate = check(DATED_LINK, datedPage('> As of 2026-06-05, see the [README](../README.md).\n'));
  assert.equal(otherDate.status, 1);
  assert.match(otherDate.stderr, /it must say "as of 2026-06-03"; /);

  const otherPage = check(DATED_LINK, datedPage('> As of 2026-06-03. See the [guide](guide.md) for current counts.\n'));
  assert.equal(otherPage.status, 1);
  assert.match(otherPage.stderr, /it must link to the README for the current figures; /);

  const belowTheCounts = check(DATED_LINK, {
    'docs/AUDIT-2026-06-03.md':
      '# Audit\n\n## Counts\n\n| npm test total | 245 |\n\nAs of 2026-06-03; see the [README](../README.md).\n',
  });
  assert.equal(belowTheCounts.status, 1);
  assert.match(belowTheCounts.stderr, DATED);
});

test('a dated page is reported once, at the first line that links it', () => {
  const r = check(DATED_LINK + '\n' + DATED_LINK, datedPage('Measured from `npm test`.\n'));
  assert.equal(r.status, 1);
  assert.equal(r.stderr.match(/is a dated page/g).length, 1, r.stderr);
  assert.match(r.stderr, DATED);
});

test('a directory whose name carries a date and ends in .md is not read as a dated page', () => {
  const r = check(DATED_LINK, { 'docs/AUDIT-2026-06-03.md/README.md': '# Audit\n' });
  assert.equal(r.status, 0, r.stderr);
});

test('a dated page that says "as of" its date and links to the README passes, on one line or wrapped', () => {
  const oneLine = check(
    DATED_LINK,
    datedPage('> **As of 2026-06-03.** For current counts see the [README](../README.md#quick-start).\n'),
  );
  assert.equal(oneLine.status, 0, oneLine.stderr);

  const wrapped = check(
    DATED_LINK,
    datedPage('> The counts below are as of\n> 2026-06-03 and are kept as recorded; the\n> [README](../README.md) has the current ones.\n'),
  );
  assert.equal(wrapped.status, 0, wrapped.stderr);
});

test('a dated page the README links with a ?query is read as one, and its link to the README with a ?query counts', () => {
  const bare = check('For the audit, see [the audit](docs/AUDIT-2026-06-03.md?x).\n', datedPage('Measured from `npm test`.\n'));
  assert.equal(bare.status, 1);
  assert.match(bare.stderr, DATED);
  const linked = check(DATED_LINK, datedPage('> As of 2026-06-03, see the [README](../README.md?x).\n'));
  assert.equal(linked.status, 0, linked.stderr);
});

test('a dated page the README links with an href whose value has spaces at its start and its end is read as one, and its link to the README so written counts', () => {
  const bare = check('For the audit, see <a href=" docs/AUDIT-2026-06-03.md ">the audit</a>.\n', datedPage('Measured from `npm test`.\n'));
  assert.equal(bare.status, 1);
  assert.match(bare.stderr, DATED);
  const linked = check(DATED_LINK, datedPage('> As of 2026-06-03, see the <a href=" ../README.md ">README</a>.\n'));
  assert.equal(linked.status, 0, linked.stderr);
});

test('a dated page the README links with a character reference in its target is read as one, and its link to the README so written counts', () => {
  const bare = check('For the audit, see [the audit](docs/AUDIT-2026-06-03&#46;md).\n', datedPage('Measured from `npm test`.\n'));
  assert.equal(bare.status, 1);
  assert.match(bare.stderr, DATED);
  for (const link of ['[README](../README&#46;md)', '<a href="../READM&#x45;.md">README</a>']) {
    const linked = check(DATED_LINK, datedPage(`> As of 2026-06-03, see the ${link}.\n`));
    assert.equal(linked.status, 0, `${link}\n${linked.stderr}`);
  }
});

test('a note inside a code block or inline code does not mark a dated page', () => {
  const r = check(
    DATED_LINK,
    datedPage('```md\n> As of 2026-06-03, see the [README](../README.md).\n```\n\nWrite `as of 2026-06-03` and `[README](../README.md)`.\n'),
  );
  assert.equal(r.status, 1);
  assert.match(r.stderr, /it must say "as of 2026-06-03" and link to the README for the current figures; /);
});

test('a link to the README inside a code span that runs on to the next line does not mark a dated page', () => {
  // markdown-it 14.1.0 renders the span from `[the to README` and no link.
  const r = check(DATED_LINK, datedPage('As of 2026-06-03; see `[the\nREADME` ](../README.md) for the current figures.\n'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, DATED);
  assert.match(r.stderr, /it must link to the README for the current figures; /);
});

test('a note inside a code span that runs on to a later line of its paragraph does not mark a dated page, and one after that span does', () => {
  // The span opens on one line of a paragraph and closes on a later one:
  // with the note on a line of its own or across two lines, in a block
  // quote, and in a list item whose paragraph goes on lazily.
  for (const intro of [
    'a `\nAs of 2026-06-03.\nd`\n\nSee the [README](../README.md) for the current figures.\n',
    'a `As of\n2026-06-03.` d\n\nSee the [README](../README.md) for the current figures.\n',
    '> a `\n> As of 2026-06-03.\n> d`\n\nSee the [README](../README.md) for the current figures.\n',
    '- a `\nAs of 2026-06-03.\nd`\n\nSee the [README](../README.md) for the current figures.\n',
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
  // A blank line ends the paragraph, so the backtick above it opens no
  // span; and the note after a span that closes on its line is read.
  for (const intro of [
    'a `\n\nAs of 2026-06-03; see the [README](../README.md). d`\n',
    'The counts below, from `npm\ntest`, are as of 2026-06-03; see the [README](../README.md).\n',
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test("a dated page's note is read without the code spans of its line as the links are", () => {
  // A backtick after a backslash is text, so the note between two of them
  // is read; a run of two backticks is closed by the next run of two, so
  // the single backtick inside such a span does not close it.
  const escaped = check(DATED_LINK, datedPage('\\`As of 2026-06-03.\\` See the [README](../README.md) for the current figures.\n'));
  assert.equal(escaped.status, 0, escaped.stderr);
  const doubled = check(DATED_LINK, datedPage('`` As of 2026-06-03 ` `` See the [README](../README.md) for the current figures.\n'));
  assert.equal(doubled.status, 1);
  assert.match(doubled.stderr, DATED);
  assert.match(doubled.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./);
});

test("a dated page's link to the README before a fenced code block in a block quote, or after it, is read, and one inside it is not", () => {
  // In the first, the fence ends the paragraph, so the backtick before the
  // link is text; in the second, a fence closes the block before the link.
  for (const intro of [
    '> As of 2026-06-03, see `the [README](../README.md).\n> ```\n> z`\n> ```\n',
    '> As of 2026-06-03.\n> ~~~\n> x\n> ~~~\n> See the [README](../README.md) for the current figures.\n',
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  for (const intro of [
    '> As of 2026-06-03.\n> ~~~\n> See the [README](../README.md) for the current figures.\n> ~~~\n',
    '> As of 2026-06-03.\n> ```\n> See the [README](../README.md) for the current figures.\n',
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must link to the README for the current figures; /, intro);
  }
});

test('a note inside a fenced code block in a block quote does not mark a dated page, and one after the block does', () => {
  // The note sits in the block, in the info string of its opening fence, in
  // a block that the end of the block quote closes or that a shorter fence
  // inside it does not close, in a block in a nested block quote or in a
  // list item of a block quote, or in a block below the link to the README;
  // the link is read in each.
  for (const intro of [
    '> ```\n> As of 2026-06-03.\n> ```\n> See the [README](../README.md) for the current figures.\n',
    '> ~~~text\n> As of 2026-06-03.\n> ~~~\n> See the [README](../README.md) for the current figures.\n',
    '> ```As of 2026-06-03.\n> x\n> ```\n> See the [README](../README.md) for the current figures.\n',
    '> ```\n> As of 2026-06-03.\n\nSee the [README](../README.md) for the current figures.\n',
    '> ````\n> ```\n> As of 2026-06-03.\n> ````\n> See the [README](../README.md) for the current figures.\n',
    '> > ```\n> > As of 2026-06-03.\n> > ```\n> See the [README](../README.md) for the current figures.\n',
    '> - item\n>\n>   ```\n>   As of 2026-06-03.\n>   ```\n>\n> See the [README](../README.md) for the current figures.\n',
    '> See the [README](../README.md) for the current figures.\n>\n> ```\n> As of 2026-06-03.\n> ```\n',
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
  for (const intro of [
    '> ```\n> x\n> ```\n> As of 2026-06-03; see the [README](../README.md).\n',
    '> ```\n> x\n\nAs of 2026-06-03; see the [README](../README.md).\n',
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test("a dated page's note or link to the README inside a fenced code block in a list item is not read, and one after that block is", () => {
  const inside = check(DATED_LINK, datedPage('As of 2026-06-03.\n\n- ```\n  See the [README](../README.md) for the current figures.\n  ```\n'));
  assert.equal(inside.status, 1);
  assert.match(inside.stderr, DATED);
  assert.match(inside.stderr, /it must link to the README for the current figures; /);
  const note = check(DATED_LINK, datedPage('- ```\n  As of 2026-06-03.\n  ```\n\nSee the [README](../README.md) for the current figures.\n'));
  assert.equal(note.status, 1);
  assert.match(note.stderr, DATED);
  assert.match(note.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./);
  for (const intro of [
    'As of 2026-06-03.\n\n- ```\n  x\n  ```\n\nSee the [README](../README.md) for the current figures.\n',
    '- ```\n  x\n  ```\n\nAs of 2026-06-03; see the [README](../README.md).\n',
  ]) {
    const after = check(DATED_LINK, datedPage(intro));
    assert.equal(after.status, 0, `${intro}\n${after.stderr}`);
  }
});

test("a dated page's note and link to the README after a fenced code block in a list item are read with the list items that hold them", () => {
  // The line after the block goes on with the outer list item, and is not
  // read as indented code; `2. ```` cannot interrupt a paragraph, so it and
  // the line after it are paragraph text, not a fenced code block.
  for (const intro of [
    'As of 2026-06-03.\n\n10. - ```bash\n      npm i\n    See the [README](../README.md) for the current figures.\n',
    '10. - ```bash\n      npm i\n    As of 2026-06-03; see the [README](../README.md).\n',
    'As of 2026-06-03.\n\n10. ```bash\n    npm test\n    ```\n    See the [README](../README.md) for the current figures.\n',
    'As of 2026-06-03.\n\n- a\n```\nx\n```\n  b\n2. ```\n   See the [README](../README.md) for the current figures.\n',
    '- a\n```\nx\n```\n  b\n2. ```\n   As of 2026-06-03; see the [README](../README.md).\n',
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test("a dated page's link to the README on the opening or closing line of a fenced code block is not read, and one after the block is", () => {
  // The link sits in the info string of an opening fence that starts its
  // line or follows a list marker, or after the run of a line of ``` that
  // closes no block as CommonMark reads it.
  for (const intro of [
    'As of 2026-06-03.\n\n```text [README](../README.md)\nx\n```\n',
    'As of 2026-06-03.\n\n~~~ See the [README](../README.md) for the current figures.\nx\n~~~\n',
    'As of 2026-06-03.\n\n- ```text [README](../README.md)\n  x\n  ```\n',
    'As of 2026-06-03.\n\n```\nx\n``` See the [README](../README.md) for the current figures.\n',
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must link to the README for the current figures; /, intro);
  }
  const after = check(
    DATED_LINK,
    datedPage('As of 2026-06-03.\n\n```text [README](../README.md)\nx\n```\n\nSee the [README](../README.md) for the current figures.\n'),
  );
  assert.equal(after.status, 0, after.stderr);
});

test("a dated page's link to the README is read from its lines as written, and not from a line of indented code", () => {
  // With the code span or the "> " taken out, as the "as of" note is read,
  // the first two lines would start with 4 spaces or a tab and be read as
  // indented code. A backtick after a backslash is text, so the link
  // between two of them is read, while a code span that two backticks open
  // and close holds a link as text.
  for (const intro of [
    '`npm test`    counts are as of 2026-06-03; see the [README](../README.md).\n',
    '> As of 2026-06-03.\n>\n> \tSee the [README](../README.md) for the current counts.\n',
    'As of 2026-06-03, see the \\`[README](../README.md)\\`.\n',
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  for (const intro of [
    'As of 2026-06-03.\n\n    See the [README](../README.md) for the current counts.\n',
    'As of 2026-06-03, see ``[README](../README.md)``.\n',
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, /it must link to the README for the current figures; /, intro);
  }
});

test('a note inside an indented code block does not mark a dated page, and one that goes on with a paragraph does', () => {
  // The note sits in indented code: 4 columns in after a heading and a
  // blank line, 4 columns past a block quote's "> ", after a tab, and 4
  // columns past where a list item's text starts.
  for (const intro of [
    '    As of 2026-06-03.\n\nSee the [README](../README.md) for the current figures.\n',
    '>     As of 2026-06-03.\n\nSee the [README](../README.md) for the current figures.\n',
    '\tAs of 2026-06-03.\n\nSee the [README](../README.md) for the current figures.\n',
    '- item\n\n      As of 2026-06-03.\n\nSee the [README](../README.md) for the current figures.\n',
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
  // Indented code does not interrupt a paragraph, so this indented line is
  // paragraph text.
  const lazy = check(
    DATED_LINK,
    datedPage('The counts below are kept as recorded,\n    as of 2026-06-03; see the [README](../README.md).\n'),
  );
  assert.equal(lazy.status, 0, lazy.stderr);
});

test('a line of ``` 4 or more columns past where the text of the list items that hold it starts opens no code block to the other checks either', () => {
  // After a paragraph line, such a line and the lines after it go on with
  // the paragraph: no command block starts there, a comment there is not one
  // in a code block, and a dated page's note and link to the README there
  // are read.
  const dir = mkdtempSync(join(tmpdir(), 'check-readme-'));
  try {
    writeFileSync(join(dir, 'README.md'), '# Title\n\n## Quick Start\n\nRun:\n    ```bash\n    npm test\n    ```\n');
    const shell = spawnSync(process.execPath, [script, '--no-counts', join(dir, 'README.md')], { encoding: 'utf8' });
    assert.equal(shell.status, 1);
    assert.match(shell.stderr, /^README: no shell code block with a command starts before line 30; /m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const comment = check('a\n    ```bash\n    opena2a benchmark ./my-agent   # OASB-1 controls at level L2\n');
  assert.equal(comment.status, 0, comment.stderr);
  const dated = check(DATED_LINK, datedPage('a\n    ```\nAs of 2026-06-03; see the [README](../README.md).\n'));
  assert.equal(dated.status, 0, dated.stderr);
});

test('a note on an indented line of an HTML block marks a dated page, and one after the block ends does not', () => {
  // The line after a block tag such as <div> or <details open> goes on with
  // the HTML block that the tag opens, also in a block quote or a list item
  // that holds the block, and the lines after <pre> go on with its block up
  // to </pre>, past a blank line too. Their text is raw HTML, not indented
  // code, and an href on such a line is a link.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<div>\n    As of 2026-06-03.\n</div>\n\n${see}`,
    `<details open>\n    As of 2026-06-03.\n</details>\n\n${see}`,
    `> <div>\n>     As of 2026-06-03.\n> </div>\n\n${see}`,
    `- <div>\n      As of 2026-06-03.\n  </div>\n\n${see}`,
    `<pre>\nx\n\n    As of 2026-06-03.\n</pre>\n\n${see}`,
    '<div>\n    As of 2026-06-03; see the <a href="../README.md">README</a>.\n</div>\n',
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  // A blank line ends a <div> block, and so does a ">" line in the block
  // quote that holds it; a line without the ">" ends that block quote, and
  // so the block. A <pre> block or a comment that ends on its first line is
  // that line alone. The indented line after each is code.
  for (const intro of [
    `<div>\n\n    As of 2026-06-03.\n\n${see}`,
    `> <div>\n>\n>     As of 2026-06-03.\n\n${see}`,
    `> <div>\n    As of 2026-06-03.\n\n${see}`,
    `<pre>x</pre>\n    As of 2026-06-03.\n\n${see}`,
    `<!-- x -->\n    As of 2026-06-03.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
});

test('a fenced code block whose fence starts a later line of a list item ends with the list items that hold it to the other checks too', () => {
  // A line that is not indented for the item is not in the block: it is not
  // a command in a shell block, a comment on it is not one in a code block,
  // and a dated page's note and link to the README on it are read.
  const dir = mkdtempSync(join(tmpdir(), 'check-readme-'));
  try {
    writeFileSync(join(dir, 'README.md'), '# Title\n\n## Quick Start\n\n- Install:\n\n  ```bash\n  # install\nnpm test\n');
    const shell = spawnSync(process.execPath, [script, '--no-counts', join(dir, 'README.md')], { encoding: 'utf8' });
    assert.equal(shell.status, 1);
    assert.match(shell.stderr, /^README: no shell code block with a command starts before line 30; /m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const comment = check('- a\n\n  ```bash\n  x\nopena2a benchmark ./my-agent   # OASB-1 controls at level L2\n');
  assert.equal(comment.status, 0, comment.stderr);
  const dated = check(DATED_LINK, datedPage('- a\n\n  ```\n  x\nAs of 2026-06-03; see the [README](../README.md).\n'));
  assert.equal(dated.status, 0, dated.stderr);
});

test('a line of ``` or ~~~ inside an HTML block opens no code block, so a note after it marks a dated page, and one after the block ends does not', () => {
  // Each line of an HTML block is raw HTML: in a block that a block tag
  // such as <div> opens, or <span> alone on a line (kind 7), up to a blank
  // line, in one that <pre> opens past a blank line up to </pre>, and in a
  // comment up to -->. A line there that starts with 3 or more backticks or
  // tildes, also after the > of a block quote that holds the block or a list
  // marker, opens no fenced code block. A note inside the comment is not
  // shown, so the one in a comment follows its end, on the line that holds
  // it.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    '<div>\n```\n    As of 2026-06-03.\n```\n</div>\n\n' + see,
    '<details open>\n~~~\nAs of 2026-06-03.\n~~~\n</details>\n\n' + see,
    '<span>\n~~~\nAs of 2026-06-03.\n~~~\n</span>\n\n' + see,
    '<pre>\n\n```\nAs of 2026-06-03.\n```\n</pre>\n\n' + see,
    '<!--\n```\n--> As of 2026-06-03.\n\n' + see,
    '> <div>\n> ```\n> As of 2026-06-03.\n> ```\n> </div>\n\n' + see,
    '<div>\n- ```\n  As of 2026-06-03.\n  ```\n</div>\n\n' + see,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  // A blank line ends a <div> block; a line without the ">" of the block
  // quote that holds one ends that block quote, and so the block; and a
  // comment that ends on its first line is that line alone. A fence after
  // each opens a code block, which holds the note.
  for (const intro of [
    '<div>\n\n```\nAs of 2026-06-03.\n```\n\n' + see,
    '> <div>\n```\nAs of 2026-06-03.\n```\n\n' + see,
    '<!-- x -->\n```\nAs of 2026-06-03.\n```\n\n' + see,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
});

test('a list marker on a line of an HTML block opens no list item, so a note indented 4 columns after the blank line that ends the block is code', () => {
  // CommonMark reads each line of a block that <div> opens, up to a blank
  // line, as raw HTML, a list marker too. The line after that blank line,
  // 4 columns past where the text of the block quotes and list items that
  // hold the block starts, is indented code, and the note there does not
  // mark a dated page.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<div>\n- x\n\n    As of 2026-06-03.\n\n${see}`,
    `<div>\n- \`\`\`\n\n    As of 2026-06-03.\n\n${see}`,
    `<div>\n1. x\n\n    As of 2026-06-03.\n\n${see}`,
    `> <div>\n> - x\n>\n>     As of 2026-06-03.\n\n${see}`,
    `- <div>\n  - x\n\n      As of 2026-06-03.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
  // A note indented less is a paragraph, also in the list item that holds
  // the block, and one in a block that <pre> opens is raw HTML up to
  // </pre>, past a blank line: each marks a dated page.
  for (const intro of [
    `<div>\n- x\n\nAs of 2026-06-03.\n\n${see}`,
    `- <div>\n  - x\n\n  As of 2026-06-03.\n\n${see}`,
    `<pre>\n- x\n\n    As of 2026-06-03.\n</pre>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  // Check 4 reads the same lines: an inline link on the indented line is
  // code, and one on a line that is not indented is read.
  const code = check('<div>\n- x\n\n    [y](docs/nowhere.md)\n');
  assert.equal(code.status, 0, code.stderr);
  const text = check('<div>\n- x\n\n[y](docs/nowhere.md)\n');
  assert.equal(text.status, 1);
  assert.match(text.stderr, /^README: line 14: link target "docs\/nowhere\.md" does not exist\.$/m);
});

test('a line of ``` inside an HTML block opens no code block to the other checks either', () => {
  // The Quick Start's command in a <div> block is raw HTML, not a command
  // block; a comment on an `opena2a benchmark` line there is not one in a
  // code block; and an href on a line after such a line is a link.
  const dir = mkdtempSync(join(tmpdir(), 'check-readme-'));
  try {
    writeFileSync(join(dir, 'README.md'), '# Title\n\n## Quick Start\n\n<div>\n```bash\nnpm test\n```\n</div>\n');
    const shell = spawnSync(process.execPath, [script, '--no-counts', join(dir, 'README.md')], { encoding: 'utf8' });
    assert.equal(shell.status, 1);
    assert.match(shell.stderr, /^README: no shell code block with a command starts before line 30; /m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const comment = check('<div>\n```bash\nopena2a benchmark ./my-agent   # OASB-1 controls at level L2\n```\n</div>\n');
  assert.equal(comment.status, 0, comment.stderr);
  const href = check('<div>\n```\n<a href="docs/nowhere.md">x</a>\n```\n</div>\n');
  assert.equal(href.status, 1);
  assert.match(href.stderr, /^README: line 13: link target "docs\/nowhere\.md" does not exist\.$/m);
});

test('a markdown link on a line of an HTML block is text, not a link, and an href there is a link', () => {
  // The text of each line of an HTML block, the line that opens it
  // included, is raw HTML, in which CommonMark reads no inline link,
  // definition or table cell.
  const see = 'See the [README](../README.md) for the current figures.';
  for (const intro of [
    `<div>\nAs of 2026-06-03. ${see}\n</div>\n`,
    `<div>As of 2026-06-03. ${see}</div>\n`,
    `> <div>\n> As of 2026-06-03. ${see}\n> </div>\n`,
    `<div>\nAs of 2026-06-03.\n| ${see} |\n</div>\n`,
    `<div>\nAs of 2026-06-03.\n[readme]: ../README.md\n</div>\n`,
    // Link text that opens on such a line holds no link on a later line.
    `As of 2026-06-03.\n\n<!--\nSee the [README\n-->\n](../README.md) for the current figures.\n`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must link to the README for the current figures; /, intro);
  }
  // An href on such a line is a link, and so is a markdown link on a line
  // after the blank line that ends the block.
  for (const intro of [
    '<div>\nAs of 2026-06-03. See the <a href="../README.md">README</a> for the current figures.\n</div>\n',
    `<div>\nAs of 2026-06-03.\n</div>\n\n${see}\n`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  // Check 4 resolves no markdown link on such a line, and does resolve an
  // href there.
  const text = check('<div>\nSee [the page](nope.md).\n</div>\n');
  assert.equal(text.status, 0, text.stderr);
  const href = check('<div>\nSee <a href="nope.md">the page</a>.\n</div>\n');
  assert.equal(href.status, 1);
  assert.match(href.stderr, /^README: line 12: link target "nope\.md" does not exist\.$/m);
});

test('an href between backticks on a line of an HTML block is a link, as a backtick in raw HTML is text', () => {
  // Check 4 resolves such an href with both backticks on its line, or one
  // of them on an earlier line of the block, on a line that lineStart()
  // reads as text, as indented code or as a table row, and in a block quote
  // that holds the block, also in a block that <span> alone on a line opens
  // (kind 7).
  for (const [body, line] of [
    ['<div>\nSee `<a href="nope.md">the page</a>`.\n</div>\n', 12],
    ['<span>\nSee `<a href="nope.md">the page</a>`.\n</span>\n', 12],
    ['<div>\n    See `<a href="nope.md">the page</a>`.\n</div>\n', 12],
    ['<div>\n| See `<a href="nope.md">the page</a>` |\n| --- |\n</div>\n', 12],
    ['> <div>\n> See `<a href="nope.md">the page</a>`.\n> </div>\n', 12],
    ['<div>\nSee `the\n<a href="nope.md">page</a>`.\n</div>\n', 13],
  ]) {
    const r = check(body);
    assert.equal(r.status, 1, body);
    assert.match(r.stderr, new RegExp(`^README: line ${line}: link target "nope\\.md" does not exist\\.$`, 'm'), body);
  }
  // In a paragraph, also one after the blank line that ends such a block,
  // the backticks make a code span, which holds no link.
  for (const body of ['See `<a href="nope.md">the page</a>`.\n', '<div>\nx\n</div>\n\nSee `<a href="nope.md">the page</a>`.\n']) {
    const r = check(body);
    assert.equal(r.status, 0, `${body}\n${r.stderr}`);
  }
  // The dated-page check, which reads links with the same reader, reads
  // such an href as the page's link to the README.
  const dated = check(DATED_LINK, datedPage('<div>\nAs of 2026-06-03. See the `<a href="../README.md">README</a>` for the current figures.\n</div>\n'));
  assert.equal(dated.status, 0, dated.stderr);
});

test('a note and link on the lines after the line that ends an HTML block are read with the code spans of their paragraph', () => {
  // The lines after the one that ends a comment start a paragraph of their
  // own, each line of which is read with its own code spans. Read with
  // those of another line, the note on a line after the comment is read on
  // the wrong part of it, and a run of backticks there at an index on
  // another line, which does not finish; so the check is run here with a
  // time limit.
  const see = 'See the [README](../README.md) for the current figures.';
  const dated = (intro) => {
    const dir = mkdtempSync(join(tmpdir(), 'check-readme-'));
    try {
      mkdirSync(join(dir, 'docs'));
      writeFileSync(join(dir, 'README.md'), HEAD + DATED_LINK);
      for (const [path, text] of Object.entries(datedPage(intro))) writeFileSync(join(dir, path), text);
      const r = spawnSync(process.execPath, [script, '--no-counts', join(dir, 'README.md')], { encoding: 'utf8', timeout: 30_000 });
      assert.equal(r.signal, null, `${intro}\nthe check did not finish in 30 seconds`);
      return r;
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  for (const intro of [
    `<!--\na comment\n-->\nAs of 2026-06-03. ${see}\n`,
    `<!--\n-->\nAs of 2026-06-03.\n${see}\n`,
    `> <!--\n> a comment\n> -->\n> As of 2026-06-03. ${see}\n`,
    `<script>\nlet a;\n</script>\nAs of 2026-06-03. ${see}\n`,
  ]) {
    const r = dated(intro);
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  // A code span that a line after the comment opens holds the note.
  const span = dated(`<!--\na comment\n-->\nx \`\nAs of 2026-06-03.\n\` y\n\n${see}\n`);
  assert.equal(span.status, 1, span.stderr);
  assert.match(span.stderr, DATED);
  assert.match(span.stderr, /it must say "as of 2026-06-03"; /);
});

test('a note inside an HTML comment, processing instruction, declaration, CDATA section, <script> or <style> does not mark a dated page', () => {
  // No text of these in an HTML block is read as the note, whether one opens
  // the block or sits inside a block that <div> or <details open> opens, and
  // a line break inside one is not a space between the words around it.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<!-- As of 2026-06-03. -->\n\n${see}`,
    `<style>\nAs of 2026-06-03.\n</style>\n\n${see}`,
    `<!--\n    As of 2026-06-03.\n-->\n\n${see}`,
    `<script>\nAs of 2026-06-03.\n</script>\n\n${see}`,
    `<?note As of 2026-06-03. ?>\n\n${see}`,
    `<!NOTE As of 2026-06-03.>\n\n${see}`,
    `<![CDATA[As of 2026-06-03.]]>\n\n${see}`,
    `<!--\nAs of 2026-06-03.\n\n-->\n\n${see}`,
    `> <!--\n> As of 2026-06-03.\n> -->\n\n${see}`,
    `- <!--\n  As of 2026-06-03.\n  -->\n\n${see}`,
    `> <!NOTE\n> As of 2026-06-03.\n> >\n\n${see}`,
    `<div>\n<!-- As of 2026-06-03. -->\n</div>\n\n${see}`,
    `<details open>\n<style>\nAs of 2026-06-03.\n</style>\n</details>\n\n${see}`,
    `<!-- a --> <!-- As of 2026-06-03. -->\n\n${see}`,
    `<div>As of<!--\n-->2026-06-03.</div>\n\n${see}`,
    `<!--\n\`\`\`\nAs of 2026-06-03.\n\`\`\`\n-->\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
  // The text after the end of one of these is shown, on the line that holds
  // the end too, as is the text of a block that <pre> or <textarea> opens.
  for (const intro of [
    `<!-- draft --> As of 2026-06-03.\n\n${see}`,
    `<!--> As of 2026-06-03.\n\n${see}`,
    `<script>x</script> As of 2026-06-03.\n\n${see}`,
    `<!--\nx\n-->\nAs of 2026-06-03.\n\n${see}`,
    `<div>\n<!-- x -->\nAs of 2026-06-03.\n</div>\n\n${see}`,
    `<div>As of <!--\n--> 2026-06-03.</div>\n\n${see}`,
    `<pre>\nAs of 2026-06-03.\n</pre>\n\n${see}`,
    `<textarea>\nAs of 2026-06-03.\n</textarea>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test('the text of a <script> starts after the first > that ends its start tag as a browser reads its attributes, where an = may start a name or sit in an unquoted value', () => {
  // A browser reads the = of <script =">, of <script/="> and after a quoted
  // value, as in <script a="x"=">, as the start of an attribute's name, and
  // the = and the quote of <script a=b="> as part of an unquoted value, so
  // that no quoted value opens there and the first > ends the tag. So does
  // a line break, which ends the tag's name or an unquoted value as a space
  // does.
  // The text after that > is the <script>'s: the note there is hidden where
  // <!-- and <script put the element in the double escaped state, in which
  // </script> does not end it, and shown after the </script> that ends it.
  const see = 'See the [README](../README.md) for the current figures.\n';
  const starts = ['<script =">', '<script/=">', '<script a=b=">', `<script a="x"=">`, '<script\n=">', '<script a=b\n=">'];
  for (const start of starts) {
    const intro = `<div>${start}<!--<script>">x</script>As of 2026-06-03.</div>\n\n${see}`;
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
  }
  for (const start of starts) {
    const intro = `<div>${start}x</script>As of 2026-06-03. "></div>\n\n${see}`;
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  // A > inside a quoted value is part of the value, as before.
  const quoted = check(DATED_LINK, datedPage(`<div><script a="x>">As of 2026-06-03.</script></div>\n\n${see}`));
  assert.equal(quoted.status, 1, quoted.stderr);
  assert.match(quoted.stderr, DATED);
});

test('a note inside a <textarea> marks a dated page, also inside a comment, processing instruction or <style> there, as none of these starts in escapable raw text', () => {
  // The text of a <textarea> runs to </textarea>, and a <!--, <? or <style
  // in it is text: the note is read there, on the line that opens the
  // element and on the later lines of its block, and a line break in it is
  // a space between the words around it.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<textarea>\n<!-- As of 2026-06-03. -->\n</textarea>\n\n${see}`,
    `<textarea><!-- As of 2026-06-03. --></textarea>\n\n${see}`,
    `<div>\n<textarea>\n<!-- As of 2026-06-03. -->\n</textarea>\n</div>\n\n${see}`,
    `<textarea>\n<?note As of 2026-06-03. ?>\n</textarea>\n\n${see}`,
    `<textarea>\n<style>As of 2026-06-03.</style>\n</textarea>\n\n${see}`,
    `> <textarea>\n> <!-- As of 2026-06-03. -->\n> </textarea>\n\n${see}`,
    `- <textarea>\n  <!-- As of 2026-06-03. -->\n  </textarea>\n\n${see}`,
    `<TEXTAREA rows="2">\n<!-- As of\n2026-06-03. -->\n</TEXTAREA>\n\n${see}`,
    `<div>\n<!-- x --> <textarea><!--\nAs of 2026-06-03.\n--></textarea>\n</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  // Outside a <textarea> they still hide the note: after its </textarea>,
  // and where the <textarea> is itself inside a comment or a <script>. A
  // comment inside a <textarea> is text, so it does not join the words on
  // either side of it either.
  for (const intro of [
    `<textarea>As of <!-- x --> 2026-06-03.</textarea>\n\n${see}`,
    `<textarea>x</textarea> <!-- As of 2026-06-03. -->\n\n${see}`,
    `<div>\n<textarea>\n</textarea>\n<!-- As of 2026-06-03. -->\n</div>\n\n${see}`,
    `<div>\n<!-- <textarea> -->\n<!-- As of 2026-06-03. -->\n</div>\n\n${see}`,
    `<div>\n<script>\n<textarea>\n</script>\n<!-- As of 2026-06-03. -->\n</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
});

test('a note in a comment inside a <textarea> in a paragraph, a heading or a table cell marks a dated page, as a browser shows it as the text of the element', () => {
  // <textarea/> is a start tag to a browser, and opens no HTML block, so the
  // line is a paragraph. A comment after the element's end tag, also one
  // with a space before its >, still hides the note.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `Hello <textarea><!-- As of 2026-06-03. --></textarea> world.\n\n${see}`,
    `<textarea/><!-- As of 2026-06-03. --></textarea>\n\n${see}`,
    `Hello <TEXTAREA rows="2"><?note As of 2026-06-03. ?></TEXTAREA> world.\n\n${see}`,
    `> Hello <textarea><!-- As of 2026-06-03. --></textarea> world.\n\n${see}`,
    `### Hello <textarea><!-- As of 2026-06-03. --></textarea> world\n\n${see}`,
    `| a | b |\n| - | - |\n| <textarea><!-- As of 2026-06-03. --></textarea> | x |\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  for (const intro of [
    `Hello <textarea>x</textarea> <!-- As of 2026-06-03. --> world.\n\n${see}`,
    `Hello <textarea>x</textarea > <!-- As of 2026-06-03. --> world.\n\n${see}`,
    `Hello <!-- <textarea> As of 2026-06-03. --> world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
  }
});

test('a </textarea> end tag inside a comment, processing instruction, CDATA section, declaration or attribute value in a paragraph, a heading or a table cell ends the <textarea>, as a browser ends it there', () => {
  // A renderer passes raw HTML on as written, and a browser ends the text of
  // a <textarea> at the first </textarea> in it, so what follows that end
  // tag inside the comment is raw HTML: a second <!-- there starts a comment
  // that hides the note, as on a line of an HTML block, and a <script> or a
  // <!-- that it leaves open hides the rest of the line.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `Hello <textarea><!-- </textarea><!-- As of 2026-06-03. --> --></textarea> world.\n\n${see}`,
    `Hello <textarea><!-- </textarea ><!-- As of 2026-06-03. --> --></textarea> world.\n\n${see}`,
    `<div>\nHello <textarea><!-- </textarea><!-- As of 2026-06-03. --> --></textarea> world.\n</div>\n\n${see}`,
    `> Hello <textarea><!-- </textarea><!-- As of 2026-06-03. --> --></textarea> world.\n\n${see}`,
    `### Hello <textarea><!-- </textarea><!-- As of 2026-06-03. --> --></textarea> world\n\n${see}`,
    `| a | b |\n| - | - |\n| <textarea><!-- </textarea><!-- As of 2026-06-03. --> --></textarea> | x |\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- As of 2026-06-03. --> ?></textarea> world.\n\n${see}`,
    `Hello <textarea><![CDATA[ </textarea><!-- As of 2026-06-03. --> ]]></textarea> world.\n\n${see}`,
    `Hello <textarea><!X </textarea><!-- As of 2026-06-03. --></textarea> world.\n\n${see}`,
    `Hello <textarea><b title="</textarea><!-- As of 2026-06-03. -->"></textarea> world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> --> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?> As of 2026-06-03. world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
  // Text after that end tag inside the comment, and after the comment, is
  // shown, and so is the text of a <textarea> that opens there.
  for (const intro of [
    `Hello <textarea><!-- </textarea> As of 2026-06-03. --> world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><!-- x --> --> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><textarea> --><!-- As of 2026-06-03. --></textarea> world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test('a comment, <script> or <style> that a </textarea> end tag inside a comment, processing instruction or attribute value in a paragraph, a heading or a table cell leaves open hides the text after it, also on the lines below, up to its end inside later raw HTML', () => {
  // A browser reads on in the comment or element past the end of the piece
  // of raw HTML that opens it and past a line break of the paragraph. It
  // ends at the first match of its end in what a renderer writes: raw HTML
  // as written, the > of text and of a code span as &gt;, and an autolink as
  // a link, so a --> in text, in a code span or in an autolink ends nothing,
  // and nor does a tag that runs on to a later line without one. An end tag
  // with an attribute ends the <textarea> here too. What the raw HTML after
  // that end leaves open, such as a comment, hides the text after it again,
  // and a <details> start tag there hides the paragraphs after it.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `Hello <textarea><?x </textarea><!-- ?>\nAs of 2026-06-03. --> world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nAs of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea title="x"><script> -->\nAs of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><style> -->\nAs of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><b title="</textarea><!-- ">\nAs of 2026-06-03. world.\n\n${see}`,
    `> Hello <textarea><?x </textarea><!-- ?>\n> As of 2026-06-03. --> world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\nx\nAs of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\n--> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\n\`-->\` As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\n<http://example.com/--> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx <!-- y --> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx <!-- y\nz --> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\nx <?y --> <!-- z\nw ?> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx <b title="y\nz"> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx <b title="</script><!--\n"> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx </script> <!-- As of 2026-06-03. --> world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx </script><details>\n\nAs of 2026-06-03.\n\n${see}`,
    `Hello <textarea><?x </textarea><!--\nAs of 2026-06-03.\n?>\n\n${see}`,
    `Hello <textarea><![CDATA[ </textarea><!--\nAs of 2026-06-03.\n]]>\n\n${see}`,
    `Hello <textarea><!-- </textarea><b title="x\nAs of 2026-06-03. -->\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
  // A --> or </script> inside a later tag or comment, on the line or on a
  // line below, also in a comment or a tag that runs on to a later line,
  // ends it, and so does </script >, and the text after that end is shown,
  // also in a heading, a table cell or a block quote, where a <br>, also
  // one that runs on to the line below, parts the words on either side of
  // it.
  for (const intro of [
    `Hello <textarea><!-- </textarea><script> -->\nx </script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><style> -->\nx </style> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\nx <!-- y --> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\nx <b title="-->"> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx <!-- </script> --> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> --> x </script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\nx <!-- y\nz --> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx <!-- </script>As of\n2026-06-03. --> world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx <!-- </script>Report<br>As of 2026-06-03. --> world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx <!-- </script>Report<br\nclass="x">As of 2026-06-03. --> world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\nx <b title="-->\n"> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx <b title="</script>As of\n2026-06-03."> world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx </script > As of 2026-06-03. world.\n\n${see}`,
    `### Hello <textarea><!-- </textarea><script> --> x </script> As of 2026-06-03. world\n\n${see}`,
    `| a | b |\n| - | - |\n| <textarea><!-- </textarea><script> --> x </script> As of 2026-06-03. | y |\n\n${see}`,
    `> Hello <textarea><!-- </textarea><script> -->\n> x </script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><!-- x\ny -->\nAs of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><b title="x\n">\nAs of 2026-06-03.\n-->\n\n${see}`,
    `Hello <textarea><!-- </textarea> As of\n2026-06-03. -->\n\n${see}`,
    `Hello <textarea><!-- x\ny --> As of 2026-06-03.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test('a < in the destination or title of a link or in an image, in a paragraph, a heading or a table cell, ends no comment, <script> or <style> that a </textarea> end tag inside raw HTML leaves open, and raw HTML after the link or image ends it', () => {
  // A renderer writes a < in the destination or title of an inline link,
  // or in the description of an image, as text, so a --> or </script>
  // there ends nothing, and a browser keeps hiding the text after it, also
  // where the title runs on to the next line.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `Hello <textarea><?x </textarea><!-- ?>\n[x](https://example.com "<!-- -->") As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\n[x](https://example.com/<!--y-->) As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\n![a <!-- --> b](https://example.com/i.png) As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\n[x](https://example.com "<b title='-->'>") As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\n[x](https://example.com "<!-- y\nz -->") As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\n[x](https://example.com "</script>") As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\n[x](https://example.com '</script>') As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\n[x](https://example.com (</script>)) As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\n[x](https://example.com/a</script>b) As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\n![</script>](https://example.com/i.png) As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\n[x](<https://example.com/a b> "</script>") As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\n[x](https://example.com\n"</script>") As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><style> -->\n[x](https://example.com "</style>") As of 2026-06-03. world.\n\n${see}`,
    `### Hello <textarea><!-- </textarea><script> --> [x](https://example.com "</script>") As of 2026-06-03. world\n\n${see}`,
    `| a | b |\n| - | - |\n| <textarea><!-- </textarea><script> --> [x](https://example.com "</script>") As of 2026-06-03. | y |\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
  }
  // Raw HTML in link text, before a link and after the ) that closes a
  // link or an image, which a renderer passes on as written, ends what is
  // open, also after a link whose title holds a < or runs on to the next
  // line, and the text after the end is shown. So does raw HTML after a ](
  // that no [ opens, and after a ]( that opens no link, as no ) follows the
  // destination or as a <target> destination holds a <.
  for (const intro of [
    `Hello <textarea><?x </textarea><!-- ?>\n[x <!-- --> y](https://example.com) As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx </script> As of 2026-06-03. [world](https://example.com).\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx </script> As of 2026-06-03. ![world](https://example.com/i.png).\n\n${see}`,
    `[x](https://example.com) Hello <textarea><!-- </textarea><script> -->\nx </script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\n[x](https://example.com) </script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\n![x](https://example.com/i.png) </script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\n[x](https://example.com "<b>") </script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\n[x](https://example.com "a\nb") </script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\n[x](https://example.com) [y </script> z](https://example.com) As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\n[x](https://example.com "<!--") <!-- --> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><style> -->\n[x](https://example.com "</style>") </style> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx](https://example.com) </script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\n[x](https://example.com </script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\n[x](<https://example.com/</script>) As of 2026-06-03. world.\n\n${see}`,
    `### Hello <textarea><!-- </textarea><script> --> [x](https://example.com) </script> As of 2026-06-03. world\n\n${see}`,
    `| a | b |\n| - | - |\n| <textarea><!-- </textarea><script> --> [x](https://example.com) </script> As of 2026-06-03. | y |\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test('a < in the description of an image that no destination follows, or in the label of its reference, ends no <script> that a </textarea> end tag inside raw HTML leaves open, as a renderer passes neither on as written where the page defines the reference', () => {
  // A renderer writes the description as text where the page defines the
  // reference, and leaves the label out. The check does not read the
  // page's definitions, so what is open hides the rest of the paragraph
  // from that <, and raw HTML after the image ends what is open.
  const see = 'See the [README](../README.md) for the current figures.\n';
  const open = 'Hello <textarea><!-- </textarea><script> -->';
  for (const intro of [
    `${open}\n![</script>][i] As of 2026-06-03. world.\n\n[i]: https://example.com/i.png\n\n${see}`,
    `${open}\n![x][</script>] As of 2026-06-03. world.\n\n[</script>]: https://example.com/i.png\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
  }
  const r = check(DATED_LINK, datedPage(`${open}\n![x][i] </script> As of 2026-06-03. world.\n\n[i]: https://example.com/i.png\n\n${see}`));
  assert.equal(r.status, 0, r.stderr);
});

test('a <script> that a </textarea> end tag inside raw HTML in a paragraph, a heading or a table cell leaves open ends at a </script> in later raw HTML only where a browser ends it: not after <!-- and then <script in its text with no --> between them', () => {
  // A browser's tokenizer reads <!-- in the text of a <script> element as
  // the start of the script data escaped state, where --> returns it to
  // the script data state and <script before white space, a /, a > or the
  // end of the line puts it in the double escaped state, where </script>
  // returns it to the escaped state and ends no element; in the other two
  // states </script> ends the element. Only raw HTML that a renderer passes
  // on as written holds these for the browser: a <!-- that no --> ends in
  // the paragraph is text. Where the first </script> in a tag or comment
  // that runs on to a later line is not the one that ends the element, the
  // rest of the paragraph is hidden, also where a later </script> there
  // ends it for a browser.
  const see = 'See the [README](../README.md) for the current figures.\n';
  const open = 'Hello <textarea><!-- </textarea><script> -->';
  for (const intro of [
    `${open}\nx <!-- <script></script> --> As of 2026-06-03. world.\n\n${see}`,
    `${open}\nx <b title="<!--<script>"></script> As of 2026-06-03. world.\n\n${see}`,
    `${open}\nx <!-- <SCRIPT/></script> --> As of 2026-06-03. world.\n\n${see}`,
    `${open}\nx <!-- y -->\n<b title="<!--"> <b title="<script>"></script> As of 2026-06-03. world.\n\n${see}`,
    `${open}\nx <b title="<!--<script></script>\n"> As of 2026-06-03. world.\n\n${see}`,
    `${open}\nx <b title="<!--<script></script>-->\n"></script> As of 2026-06-03. world.\n\n${see}`,
    `### ${open} x <!-- <script></script> --> As of 2026-06-03. world\n\n${see}`,
    `| a | b |\n| - | - |\n| <textarea><!-- </textarea><script> --> x <!-- <script></script> --> As of 2026-06-03. | y |\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
  }
  // A --> after the <script, also the > of <!-->, returns the tokenizer to
  // the script data state, where the next </script> ends the element, as
  // it does in the escaped state; a </script> in the double escaped state
  // is read past, to the </script> that ends the element on a later line;
  // and a <!-- before the <script> start tag, such as in an attribute of
  // the </textarea> end tag, or one that no --> ends in the paragraph, is
  // not in the element's text.
  for (const intro of [
    `${open}\nx <!-- <script> --> </script> As of 2026-06-03. world.\n\n${see}`,
    `${open}\nx <!--><script></script> As of 2026-06-03. world.\n\n${see}`,
    `${open}\nx <!-- <script></script> -->\n</script> As of 2026-06-03. world.\n\n${see}`,
    `${open}\nx </script><!--<script>--> As of 2026-06-03. world.\n\n${see}`,
    `${open}\nx <!-- </script><script><!--<script> --> </script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><script><!--<script> -->\nx </script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <textarea><!-- </textarea title="<!--"><script> -->\nx </script> As of 2026-06-03. world.\n\n${see}`,
    `${open}\nx <!--<script>\n</script> As of 2026-06-03. world.\n\n${see}`,
    `${open}\nx <!-- y <b title="<script>"></script> As of 2026-06-03. world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

const NO_NOTE = /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./;

test('a <script> on a line of an HTML block ends at a </script> only where a browser ends it: not after <!-- and then <script in its text with no --> between them', () => {
  // A renderer passes the text of an HTML block on as written, and a
  // browser's tokenizer reads <!-- in the text of a <script> element as the
  // start of the script data escaped state, and <script after it as the
  // start of the double escaped state, where </script> returns it to the
  // escaped state and --> to the script data state; in the other two states
  // </script> ends the element. The state runs on to the later lines of the
  // block, and the element stays open past the end of the block.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<div>\n<script><!-- <script></script> --> As of 2026-06-03. world.\n</div>\n\n${see}`,
    `<div>\n<script><!--\n<script>\n</script>\n</div>\n\nAs of 2026-06-03.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, NO_NOTE, intro);
  }
  for (const intro of [
    `<div>\n<script><!-- <script></script></script> As of 2026-06-03.\n</div>\n\n${see}`,
    `<div>\n<script><!-- <script> --></script> As of 2026-06-03.\n</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test('a comment, <script> or <style> that a paragraph or an HTML block leaves open hides the blocks after it up to its end inside later raw HTML, as a browser keeps it open past the end of the block', () => {
  // A browser reads on in the comment or element over the blank lines,
  // paragraphs, headings, table cells, code blocks and HTML blocks after
  // it, up to the first match of its end in raw HTML, which a renderer
  // passes on as written; it writes the > of a code block as &gt;, so a
  // code block ends nothing, and it writes a < in the destination or title
  // of a link as text, so a </script> there ends nothing either, while one
  // after the link ends the element. An HTML block of kind 1 ends at a
  // </script> or </textarea> that ends no element.
  const see = 'See the [README](../README.md) for the current figures.\n';
  const script = 'Hello <textarea><!-- </textarea><script> -->';
  for (const intro of [
    `${script}\n\nAs of 2026-06-03.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\n\nAs of 2026-06-03.\n\n${see}`,
    `Hello <textarea><!-- </textarea><style> -->\n\nAs of 2026-06-03.\n\n${see}`,
    `${script}\n\n<div>\nx\n</div>\n\nAs of 2026-06-03.\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\n\n    -->\n\nAs of 2026-06-03.\n\n${see}`,
    `${script}\n\n[x](https://example.com "</script>")\n\nAs of 2026-06-03.\n\n${see}`,
    `${script}\n\n| a | b |\n| - | - |\n| x | As of 2026-06-03. |\n\n${see}`,
    `<div>\n<!-- x\n\nAs of 2026-06-03.\n\n${see}`,
    `<script>\n<!-- <script>\n</script>\nAs of 2026-06-03.\n</script>\n\n${see}`,
    `<script>\nx </textarea>\n\nAs of 2026-06-03.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, NO_NOTE, intro);
  }
  for (const intro of [
    `${script}\n\nx </script> As of 2026-06-03.\n\n${see}`,
    `${script}\n\n[x](https://example.com) </script>\n\nAs of 2026-06-03.\n\n${see}`,
    `${script}\n\n<div>\n</script>\n</div>\n\nAs of 2026-06-03.\n\n${see}`,
    `${script}\n\n### x </script> y\n\nAs of 2026-06-03.\n\n${see}`,
    `${script}\n\n| a | b |\n| - | - |\n| </script> | x |\n\nAs of 2026-06-03.\n\n${see}`,
    `<div>\n<!-- x\n\ny <!-- --> As of 2026-06-03.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test('a processing instruction ends at the first > after its <?, as a browser ends what <? opens there, on a line of an HTML block and in a paragraph', () => {
  // A browser reads <? as the start of a bogus comment, which ends at the
  // first >, and shows the text after it, also where CommonMark reads the
  // processing instruction on to a later ?>, on its line or a later one: a
  // renderer passes it on as written, so the rest of it is read as raw
  // HTML, and what that leaves open, such as a comment, hides the text
  // after it.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<div>\n<?x> As of 2026-06-03.\n</div>\n\n${see}`,
    `Hello <textarea><b title="</textarea><?x">\nAs of 2026-06-03. world.\n\n${see}`,
    `<?x\n> As of 2026-06-03.\n?>\n\n${see}`,
    `Hello <?x> As of 2026-06-03. ?>\n\n${see}`,
    `Hello <?x>\nAs of 2026-06-03. ?>\n\n${see}`,
    `Hello <?x\ny > As of 2026-06-03.\nz ?>\n\n${see}`,
    `Hello <?x ><textarea ?> As of 2026-06-03. world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  for (const intro of [`Hello <?x > <!-- ?> As of 2026-06-03. world.\n\n${see}`, `Hello <?note As of 2026-06-03. ?> world.\n\n${see}`]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, NO_NOTE, intro);
  }
});

test('a CDATA section ends at the first > after its <![CDATA[, as a browser ends what <![CDATA[ opens there, on a line of an HTML block and in a paragraph, a heading or a table cell', () => {
  // Outside an <svg> or <math> element, a browser reads <![CDATA[, also
  // <![cdata[, as the start of a bogus comment, which ends at the first >,
  // and shows the text after it, also where CommonMark reads the CDATA
  // section, or the HTML block that it opens, on to a later ]]>, on its
  // line or a later one: a renderer passes it on as written, so the rest of
  // it is read as raw HTML, and what that leaves open, such as a comment or
  // a <script>, hides the text after it.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<div>\n<![CDATA[ x > As of 2026-06-03. ]]>\n</div>\n\n${see}`,
    `<div><![CDATA[ x > As of 2026-06-03. ]]></div>\n\n${see}`,
    `<div>\n<![cdata[ x > As of 2026-06-03. ]]>\n</div>\n\n${see}`,
    `<![CDATA[ x > As of 2026-06-03. ]]>\n\n${see}`,
    `<![CDATA[ x\n> As of 2026-06-03.\n]]>\n\n${see}`,
    `Hello <![CDATA[ x > As of 2026-06-03. ]]> world.\n\n${see}`,
    `### Audit <![CDATA[ x > As of 2026-06-03. ]]>\n\n${see}`,
    `| <![CDATA[ x > As of 2026-06-03. ]]> | x |\n| - | - |\n\n${see}`,
    `Hello <textarea><b title="</textarea><![CDATA[">\nAs of 2026-06-03. world.\n\n${see}`,
    `Hello <![CDATA[ x >\nAs of 2026-06-03. ]]>\n\n${see}`,
    `Hello <![CDATA[ x\ny > As of 2026-06-03.\nz ]]>\n\n${see}`,
    `Hello <![CDATA[ x ><textarea ]]> As of 2026-06-03. world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  for (const intro of [
    `Hello <![CDATA[ x > <!-- ]]> As of 2026-06-03. world.\n\n${see}`,
    `Hello <![CDATA[ x ><script ]]> As of 2026-06-03. world.\n\n${see}`,
    `<div>\n<![CDATA[ x > <!-- ]]> As of 2026-06-03.\n</div>\n\n${see}`,
    `Hello <![CDATA[ note As of 2026-06-03. ]]> world.\n\n${see}`,
    `<div>\n<![CDATA[ note As of 2026-06-03. ]]>\n</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, NO_NOTE, intro);
  }
});

test('a comment ends at --!> as at -->, as a browser ends it, on a line of an HTML block and in a paragraph, but not at a --!> that takes its dashes from its <!--', () => {
  // The -- of a <!-- end the comment only before a >, as in <!-->: <!--!>
  // and <!---!> open a comment that runs on, and <!----!> is one. A --!>
  // does not end the script data escaped state of a <script>, which only
  // --> ends.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<div>\n<!-- y --!> As of 2026-06-03.\n</div>\n\n${see}`,
    `<div>\n<!----!> As of 2026-06-03.\n</div>\n\n${see}`,
    `<div>\n<!-- y\nz --!> As of 2026-06-03.\n</div>\n\n${see}`,
    `Hello <!-- y --!> As of 2026-06-03. -->\n\n${see}`,
    `Hello <!-- y\nz --!> As of 2026-06-03. -->\n\n${see}`,
    `Hello <textarea><?x </textarea><!-- ?>\nx <b title="--!>"> As of 2026-06-03. world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  for (const intro of [
    `<div>\n<!--!> As of 2026-06-03. -->\n</div>\n\n${see}`,
    `<div>\n<!---!> As of 2026-06-03. -->\n</div>\n\n${see}`,
    `Hello <!--!> As of 2026-06-03. -->\n\n${see}`,
    `Hello <textarea><!-- </textarea><script> -->\nx <b title="<!--<script>--!>"></script> As of 2026-06-03. world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, NO_NOTE, intro);
  }
});

test("a <script> or <style> start tag in a paragraph, a heading or a table cell hides the text after it up to its end tag inside later raw HTML, as a browser reads that text as the element's", () => {
  // Also <script/>, a start tag that runs on to a later line, one with an
  // attribute and one after a link, and past the end of the paragraph or
  // cell. A </script> or </style> that a renderer passes on as written ends
  // the element; a tag of another name, such as <scripts>, and an end tag
  // alone open none. A <!-- that no --> follows in its paragraph is text,
  // so it puts the tokenizer in no escaped state.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `Hello <script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <style> As of 2026-06-03. world.\n\n${see}`,
    `Hello <script type="text/plain"> As of 2026-06-03. world.\n\n${see}`,
    `See [x](https://example.com) <script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <script/> As of 2026-06-03. world.\n\n${see}`,
    `Hello <script\ntype="x"> As of 2026-06-03. world.\n\n${see}`,
    `Hello <script title="</script>"> As of 2026-06-03. world.\n\n${see}`,
    `Hello <script>\n\nAs of 2026-06-03.\n\n${see}`,
    `### Hello <script> As of 2026-06-03. world\n\n${see}`,
    `| a | b |\n| - | - |\n| <script> As of 2026-06-03. | x |\n\n${see}`,
    `| a | b |\n| - | - |\n| <script> x | As of 2026-06-03. |\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, NO_NOTE, intro);
  }
  for (const intro of [
    `Hello <script>x</script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <style>p{}</style> As of 2026-06-03. world.\n\n${see}`,
    `Hello <script>\n\nx </script> As of 2026-06-03.\n\n${see}`,
    `Hello <scripts> As of 2026-06-03. world.\n\n${see}`,
    `Hello </script> As of 2026-06-03. world.\n\n${see}`,
    `Hello <script><!-- <script></script> As of 2026-06-03. world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test("the attributes of a <script> start tag are not the element's text, on a line of an HTML block or in raw HTML in a paragraph, so a </script> or <!-- in one ends or escapes nothing", () => {
  // A browser reads the start tag on to its >, also past a line break, and
  // the element's text from there, and <script/> opens the element too.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<div>\n<script title="</script>"> As of 2026-06-03.\n</div>\n\n${see}`,
    `<div>\n<script\ntitle="</script>"> As of 2026-06-03.\n</div>\n\n${see}`,
    `<div>\n<script/> As of 2026-06-03.\n</div>\n\n${see}`,
    `Hello <textarea><!-- </textarea><script title="</script>"> --> As of 2026-06-03. world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, NO_NOTE, intro);
  }
  const open = 'Hello <textarea><!-- </textarea><script> -->';
  for (const intro of [
    `${open}\nx <![CDATA[ </script><script title="<!--"> <script> ]]>\n</script> As of 2026-06-03. world.\n\n${see}`,
    `${open}\nx <b title="</script><script title='<!--'> <script>">\n</script> As of 2026-06-03. world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test('raw HTML after a CDATA section in a paragraph ends what is open, as its ![ opens no image, and so does raw HTML after a <![CDATA[ that no ]]> follows, but for raw HTML in an image that the ![ of that <![CDATA[ opens', () => {
  // The ![ of a <![CDATA[ that a ]]> follows in the paragraph starts no
  // image description. Without that ]]> the < is text, and the ![ opens an
  // image only where a ] closes it and a destination follows, and a
  // renderer writes the description of that image as text.
  const see = 'See the [README](../README.md) for the current figures.\n';
  const open = 'Hello <textarea><!-- </textarea><script> -->';
  for (const intro of [
    `${open}\nx <![CDATA[ y ]]> </script> As of 2026-06-03. world.\n\n${see}`,
    `${open}\nx <![CDATA[ y </script> As of 2026-06-03. world.\n\n${see}`,
    `${open}\nx <![CDATA[ y] z](https://example.com/i.png) </script> As of 2026-06-03. world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  const r = check(DATED_LINK, datedPage(`${open}\nx <![CDATA[ y] </script> z](https://example.com/i.png) As of 2026-06-03. world.\n\n${see}`));
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, DATED);
  assert.match(r.stderr, NO_NOTE);
});

test('a <textarea> or <!-- inside the quoted value of an attribute on a line of an HTML block starts nothing, and a </textarea > end tag ends a <textarea>', () => {
  // A browser reads a < inside an attribute value as part of the value, so
  // a comment after it still hides the note, and a <!-- there hides none.
  // HTML ends a <textarea> at an end tag with white space before its >.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<div title="<textarea>">\n<!-- As of 2026-06-03. -->\n</div>\n\n${see}`,
    `<div><img alt="<textarea>"> <!-- As of 2026-06-03. --></div>\n\n${see}`,
    `<div title='<textarea>'>\n<!-- As of 2026-06-03. -->\n</div>\n\n${see}`,
    `<div\n  title="<textarea>">\n<!-- As of 2026-06-03. -->\n</div>\n\n${see}`,
    `<div title="a\n<textarea>">\n<!-- As of 2026-06-03. -->\n</div>\n\n${see}`,
    `<div>\n<textarea>\nx\n</textarea >\n<!-- As of 2026-06-03. -->\n</div>\n\n${see}`,
    `<div>\n<textarea>x</TEXTAREA\t> <!-- As of 2026-06-03. -->\n</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
  for (const intro of [
    `<div title="<!--">\nAs of 2026-06-03.\n</div>\n\n${see}`,
    `<div title = '<script>'>\nAs of 2026-06-03.\n</div>\n\n${see}`,
    `<div>\n<textarea/><!-- As of 2026-06-03. --></textarea>\n</div>\n\n${see}`,
    `<div>\n<textarea>\n<!-- As of 2026-06-03. </textarea >\n</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test("a dated page's note inside the quoted value of an attribute is not read, on a line of an HTML block or in a paragraph, a heading or a table cell, as a browser shows no part of a tag", () => {
  // A tag's text, with its attributes and their quoted values, also one
  // that runs on to a later line of an HTML block, is left out, and the
  // words on either side of an inline tag, such as <span>, or of a line
  // break inside one, join with no space, as a browser shows them. Inside
  // a <textarea> a tag is text, which a browser shows as written, and the
  // target of an autolink is its text. A </textarea> inside a comment ends
  // the <textarea>, and a quoted value that a tag after it opens in the
  // comment runs on past the comment, so the rest of the line is left out.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<div title="As of 2026-06-03.">x</div>\n\n${see}`,
    `<div title='As of 2026-06-03.'>x</div>\n\n${see}`,
    `<div title="\nAs of 2026-06-03.\n">x</div>\n\n${see}`,
    `<div\n  title="As of 2026-06-03.">x</div>\n\n${see}`,
    `> <div title="As of 2026-06-03.">x</div>\n\n${see}`,
    '<div><a href="../README.md" title="As of 2026-06-03.">README</a></div>\n',
    `<textarea title="As of 2026-06-03.">x</textarea>\n\n${see}`,
    `<div>\n<textarea\n  title="As of 2026-06-03.">x</textarea>\n</div>\n\n${see}`,
    `<textarea>As <b>of</b> 2026-06-03.</textarea>\n\n${see}`,
    `Hello <span title="As of 2026-06-03.">x</span> world.\n\n${see}`,
    `Hello <span title='As of 2026-06-03.'>x</span> world.\n\n${see}`,
    `Hello <img alt="As of 2026-06-03."/> world.\n\n${see}`,
    `> Hello <span title="As of 2026-06-03.">x</span> world.\n\n${see}`,
    `### Hello <span title="As of 2026-06-03.">x</span> world\n\n${see}`,
    `| a | b |\n| - | - |\n| <span title="As of 2026-06-03.">x</span> | x |\n\n${see}`,
    `Hello <textarea title="As of 2026-06-03.">x</textarea> world.\n\n${see}`,
    `Hello <textarea>As <b>of</b> 2026-06-03.</textarea> world.\n\n${see}`,
    `As <https://example.com>of 2026-06-03.\n\n${see}`,
    `Hello <textarea><!-- </textarea><b title="x --> As of 2026-06-03." y> world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
  for (const intro of [
    `<div title="x">As of 2026-06-03.</div>\n\n${see}`,
    `<div title="\nx\n">As of 2026-06-03.</div>\n\n${see}`,
    `<div>As<span class="x"> of 2026-06-03.</span></div>\n\n${see}`,
    `<div>A<span class="x">s of 2026-06-03.</span></div>\n\n${see}`,
    `<div>A<span\n  class="x">s of 2026-06-03.</span></div>\n\n${see}`,
    `<textarea title="x">As of 2026-06-03.</textarea>\n\n${see}`,
    `<textarea\n  title="x">As of 2026-06-03.</textarea>\n\n${see}`,
    `Hello <span title="x">As of 2026-06-03.</span> world.\n\n${see}`,
    `Hello A<span class="x">s of 2026-06-03.</span> world.\n\n${see}`,
    `Hello <textarea title="x">As of 2026-06-03.</textarea> world.\n\n${see}`,
    `Hello <textarea><!-- </textarea><b title="x"> As of 2026-06-03. --> world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test('a <textarea> ends at an end tag with an attribute, on a line of an HTML block or inside raw HTML in a paragraph or a table cell, as a browser ends it, and no part of that tag is read', () => {
  // A browser ends the element at </textarea before white space, a / or a
  // >, so an end tag with an attribute, also one that runs on to a later
  // line of the block, ends it, and no part of that tag is shown. In a
  // paragraph such an end tag ends the element where the renderer passes it
  // on as written, as inside a comment; outside raw HTML it is text, as
  // CommonMark reads no attribute in an end tag, and so is shown as the
  // element's text. </textareax is no end tag.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `${see}\n<textarea></textarea title="As of 2026-06-03.">\n`,
    `<div>\n<textarea>x</textarea title="As of 2026-06-03.">\n</div>\n\n${see}`,
    `<div>\n<textarea>x</textarea\n  title="As of 2026-06-03.">\n</div>\n\n${see}`,
    `<div>\n<textarea>x</textarea/ title="As of 2026-06-03.">\n</div>\n\n${see}`,
    `> <div>\n> <textarea>x</textarea title="As of 2026-06-03.">\n> </div>\n\n${see}`,
    `Hello <textarea><!-- </textarea title="As of 2026-06-03."> --> world.\n\n${see}`,
    `Hello <textarea><!-- </textarea --><!-- As of 2026-06-03. --> world.\n\n${see}`,
    `| a | b |\n| - | - |\n| <textarea><!-- </textarea title="As of 2026-06-03."> --> | x |\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
  for (const intro of [
    `<div>\n<textarea>As of 2026-06-03.</textarea title="x">\n</div>\n\n${see}`,
    `<div>\n<textarea>x</textarea title="x"> As of 2026-06-03.\n</div>\n\n${see}`,
    `<div>\n<textarea>As of 2026-06-03.</textarea >\n</div>\n\n${see}`,
    `${see}\n<textarea>As of 2026-06-03.</textarea title="x">\n`,
    `<textarea></textareax As of 2026-06-03.</textarea>\n\n${see}`,
    `Hello <textarea><!-- </textarea title="x"> As of 2026-06-03. --> world.\n\n${see}`,
    `Hello <textarea>x</textarea title="As of 2026-06-03."> world.\n\n${see}`,
    `Hello <textarea>As of 2026-06-03.</textarea > world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test("a dated page's words on either side of a <br> or of a block's start or end tag are read apart, as a browser shows them on lines or in cells of their own", () => {
  // A <br>, also <br/>, <BR> or </br>, and a start tag or an end tag of an
  // element that a browser shows as a block, a list item, a table, or a
  // caption, row or cell of a table, such as <p>, <div>, <li> or <td>, part
  // the words on either side, on a line of an HTML block, also where the
  // tag runs on to a later line, and in a paragraph, a heading or a table
  // cell, also inside the raw HTML after a </textarea> in a comment. The
  // words on either side of any other tag, such as <span>, <b>, <img> or
  // <wbr>, or <brx>, whose name only starts with br, join.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `Report<br>As of 2026-06-03.\n\n${see}`,
    `Report<br/>As of 2026-06-03.\n\n${see}`,
    `Report<BR>As of 2026-06-03.\n\n${see}`,
    `Report</br>As of 2026-06-03.\n\n${see}`,
    `Report<hr>As of 2026-06-03.\n\n${see}`,
    `> Report<br>As of 2026-06-03.\n\n${see}`,
    `### Audit<br>As of 2026-06-03\n\n${see}`,
    `| Snapshot<br>As of 2026-06-03 | x |\n\n${see}`,
    `| a | b |\n| - | - |\n| Report<br>As of 2026-06-03. | x |\n\n${see}`,
    `Hello <textarea><!-- x</textarea><br>As of 2026-06-03. --> world.\n\n${see}`,
    `<div>Report<br>As of 2026-06-03.</div>\n\n${see}`,
    `<div>Report<br\n  class="x">As of 2026-06-03.</div>\n\n${see}`,
    `<div>Report</div><div>As of 2026-06-03.</div>\n\n${see}`,
    `<p>Report</p><p>As of 2026-06-03.</p>\n\n${see}`,
    `<table><tr><td>Status</td><td>As of 2026-06-03.</td></tr></table>\n\n${see}`,
    `<ul><li>Report</li><li>As of 2026-06-03.</li></ul>\n\n${see}`,
    `<h3>Report</h3><p>As of 2026-06-03.</p>\n\n${see}`,
    `> <div>Report<br>As of 2026-06-03.</div>\n\n${see}`,
    '<p align="center"><b>OASB audit</b><br>As of 2026-06-03, see the <a href="../README.md">README</a> for the current figures.</p>\n',
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  for (const intro of [
    `Report<span>As of 2026-06-03.</span>\n\n${see}`,
    `Report<wbr>As of 2026-06-03.\n\n${see}`,
    `Report<img src="x.png">As of 2026-06-03.\n\n${see}`,
    `Report<brx>As of 2026-06-03.\n\n${see}`,
    `### Audit<b>As of 2026-06-03</b>\n\n${see}`,
    `| a | b |\n| - | - |\n| Report<b>As of 2026-06-03.</b> | x |\n\n${see}`,
    `<div>Report<b>As of 2026-06-03.</b></div>\n\n${see}`,
    `<div>Report<img src="x.png">As of 2026-06-03.</div>\n\n${see}`,
    `<div>Report<br-x>As of 2026-06-03.</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
});

test("a dated page's note inside a tag that runs on to a later line of a paragraph is not read, as CommonMark reads a line break inside a tag", () => {
  // CommonMark reads an open tag or a closing tag on past a line break in a
  // paragraph, also in a block quote or a list item, and a browser shows no
  // part of it: the rest of the line the tag starts on is left out, and the
  // line it ends on is read from after its >. The line break inside it is
  // no space, a tag of a block or a <br> parts the words around it, and the
  // text after a <textarea> start tag is the element's. What the raw HTML
  // after a </textarea> inside a comment leaves open, such as the quoted
  // value of that end tag, hides the rest of the paragraph, and no more. A <
  // that no tag follows on the lines below it is text.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `Hello <span\ntitle="As of 2026-06-03.">x</span> world.\n\n${see}`,
    `Hello <span title="As of\n2026-06-03.">x</span> world.\n\n${see}`,
    `Hello <img\nalt="As of 2026-06-03."> world.\n\n${see}`,
    `Hello <textarea><!-- </textarea title="x -->\nAs of 2026-06-03.\n\n${see}`,
    `Hello <span title="As\nof\n2026-06-03.">x</span> world.\n\n${see}`,
    `> Hello <span\n> title="As of 2026-06-03.">x</span> world.\n\n${see}`,
    `- Hello <span\n  title="As of 2026-06-03.">x</span> world.\n\n${see}`,
    `Hello <textarea><!-- </textarea title="x -->\nAs of\n2026-06-03.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
  for (const intro of [
    `Hello <span\ntitle="x">As of 2026-06-03.</span> world.\n\n${see}`,
    `A<span\nclass="x">s of 2026-06-03.</span>\n\n${see}`,
    `Report<br\n/>As of 2026-06-03.\n\n${see}`,
    `Hello <textarea\nrows="2"><!-- As of 2026-06-03. --></textarea> world.\n\n${see}`,
    `Hello <span\nAs of 2026-06-03.\n\n${see}`,
    `Hello <textarea><!-- </textarea title="x -->\n\nAs of 2026-06-03.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test('a <script> or <style> element ends at an end tag with white space, a / or an attribute before its >, as a browser ends it, and no part of that tag is read', () => {
  // A browser ends the element at </script or </style before white space,
  // a / or a >, as it ends a <textarea>, also where the end tag runs on to
  // a later line of the block, and shows the text after that tag's >, on a
  // line of an HTML block and in the raw HTML after a </textarea> inside a
  // comment in a paragraph. </scriptx> is no end tag, and the attribute of
  // an end tag is not shown.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<div><script>x</script >As of 2026-06-03.</div>\n\n${see}`,
    `<div><style>p{}</style >As of 2026-06-03.</div>\n\n${see}`,
    `<div><SCRIPT>x</SCRIPT\t>As of 2026-06-03.</div>\n\n${see}`,
    `<div><style>p{}</style/>As of 2026-06-03.</div>\n\n${see}`,
    `<div><script>x</script id="y">As of 2026-06-03.</div>\n\n${see}`,
    `<div>\n<script>\nx\n</script\n>As of 2026-06-03.\n</div>\n\n${see}`,
    `> <div><script>x</script >As of 2026-06-03.</div>\n\n${see}`,
    `Hello <textarea><!-- </textarea><script>x</script >As of 2026-06-03. --> world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  for (const intro of [
    `<div><script>x</scriptx>As of 2026-06-03.</script></div>\n\n${see}`,
    `<div><style>p{}</style title="As of 2026-06-03.">x</div>\n\n${see}`,
    `<div><script>x</script\n  title="As of 2026-06-03.">y</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
});

test("a dated page's note inside a <details> without the open attribute, but in its first <summary>, or inside a <dialog> without it, is not read, as a browser hides it until the reader opens the element", () => {
  // A <details> without open shows only its first <summary>, also where it
  // holds a paragraph of the page between blank lines, as a browser reads
  // the HTML of the page as one document, and in a paragraph, a block
  // quote or a table cell; a <dialog> without open shows nothing. The open
  // attribute is read in any case, also after a line break, and not in the
  // value of another attribute. Text before the <summary>, a second
  // <summary> and an open <details> inside a closed one are hidden with
  // the rest. The text after the element's end tag is shown, and a cell of
  // a table row ends a <details> that opens in it.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<details><summary>Report</summary>As of 2026-06-03.</details>\n\n${see}`,
    `<details>\n<summary>Report</summary>\nAs of 2026-06-03.\n</details>\n\n${see}`,
    `<details>\n<summary>Report</summary>\n\nAs of 2026-06-03.\n\n</details>\n\n${see}`,
    `<details>As of 2026-06-03.</details>\n\n${see}`,
    `<details>As of 2026-06-03.<summary>Report</summary></details>\n\n${see}`,
    `<details><summary>Report</summary><summary>As of 2026-06-03.</summary></details>\n\n${see}`,
    `<details title="open"><summary>Report</summary>As of 2026-06-03.</details>\n\n${see}`,
    `<details><summary>Report</summary><details open>As of 2026-06-03.</details></details>\n\n${see}`,
    `Hello <details><summary>Report</summary>As of 2026-06-03.</details> world.\n\n${see}`,
    `> <details><summary>Report</summary>As of 2026-06-03.</details>\n\n${see}`,
    `| a | b |\n| - | - |\n| <details><summary>x</summary>As of 2026-06-03.</details> | y |\n\n${see}`,
    `<dialog>As of 2026-06-03.</dialog>\n\n${see}`,
    `<div>Report<dialog>As of 2026-06-03.</dialog></div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
  for (const intro of [
    `<details open><summary>Report</summary>As of 2026-06-03.</details>\n\n${see}`,
    `<details OPEN=""><summary>Report</summary>As of 2026-06-03.</details>\n\n${see}`,
    `<details\nopen><summary>Report</summary>As of 2026-06-03.</details>\n\n${see}`,
    `<details><summary>As of 2026-06-03.</summary>Report</details>\n\n${see}`,
    `<details><summary>Report</summary>x</details>As of 2026-06-03.\n\n${see}`,
    `<details>\n<summary>Report</summary>\n\nx\n\n</details>\n\nAs of 2026-06-03.\n\n${see}`,
    `| a | b |\n| - | - |\n| <details> | As of 2026-06-03. |\n\n${see}`,
    `<dialog open>As of 2026-06-03.</dialog>\n\n${see}`,
    `<div>A<dialog>x</dialog>s of 2026-06-03.</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test("a dated page's words on either side of a start tag of <dialog> with the open attribute, or of the end tag of such an element, are read apart, as a browser shows the element as a block", () => {
  // Without the open attribute a <dialog> shows nothing, so the words on
  // either side of it join, as do those on either side of a </dialog> that
  // ends no element.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `Report<dialog open>As of 2026-06-03.</dialog>\n\n${see}`,
    `<div>Report<dialog open>As of 2026-06-03.</dialog></div>\n\n${see}`,
    `<div><dialog open>Report</dialog>As of 2026-06-03.</div>\n\n${see}`,
    `<div>Report<DIALOG Open="">As of 2026-06-03.</DIALOG></div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  for (const intro of [
    `<div>Report<dialog>x</dialog>As of 2026-06-03.</div>\n\n${see}`,
    `<div>Report</dialog>As of 2026-06-03.</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
});

test('a declaration that runs on in a nested block quote is not ended by a > marker of the inner quote after more than one space', () => {
  // `>   > ` is two block quote markers, so the second > ends no
  // declaration; after 5 spaces the > is text in the paragraph, and ends it.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `> > Hello <!NOTE x\n>   > As of 2026-06-03. y> world.\n\n${see}`,
    `> > Hello <!NOTE x\n>    > As of 2026-06-03. y> world.\n\n${see}`,
    `> > Hello <!NOTE x\n> > As of 2026-06-03. y> world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
  }
  const r = check(DATED_LINK, datedPage(`> Hello <!NOTE x\n>     > As of 2026-06-03. world.\n\n${see}`));
  assert.equal(r.status, 0, r.stderr);
});

test('a note between backticks on a line of an HTML block marks a dated page, as a backtick in raw HTML is text, and a backtick there keeps no comment from opening', () => {
  // A renderer passes the text of an HTML block on as written, so a
  // backtick there opens no code span, and the note is read on the whole
  // line, as an href there is: between two backticks on its line, also two
  // on two lines of the block, in a block quote, as a run of two, after a
  // backslash, on a line indented 4 columns, in a table row, in a block
  // that <details open> or <pre> opens, in a list item, and after the --> that
  // ends a comment, on its line.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    '<div>\n`As of 2026-06-03.` See the <a href="../README.md">README</a> for the current figures.\n</div>\n',
    `<div>\na \`\nAs of 2026-06-03.\nd\`\n</div>\n\n${see}`,
    `> <div>\n> a \`\n> As of 2026-06-03.\n> d\`\n> </div>\n\n${see}`,
    `<div>\n\`\` As of 2026-06-03 \` \`\`\n</div>\n\n${see}`,
    `<div>\n\\\`As of 2026-06-03.\\\`\n</div>\n\n${see}`,
    `<div>\n    \`As of 2026-06-03.\`\n</div>\n\n${see}`,
    `<div>\n| \`As of 2026-06-03.\` |\n| --- |\n</div>\n\n${see}`,
    `<details open>\n\`As of 2026-06-03.\`\n</details>\n\n${see}`,
    `<pre>\n\n\`As of 2026-06-03.\`\n</pre>\n\n${see}`,
    `- <div>\n  \`As of 2026-06-03.\`\n  </div>\n\n${see}`,
    `<!-- x --> \`As of 2026-06-03.\`\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  // A comment starts at <!-- and ends at --> also between backticks: the
  // note after a <!-- that no --> follows is not read, and the note after
  // the --> that ends a comment is.
  for (const intro of [
    `<div>\n\`<!--\` As of 2026-06-03.\n</div>\n\n${see}`,
    `<div>\nx \` <!--\ny \` As of 2026-06-03.\n</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
  for (const intro of [
    `<div>\n<!-- x \`-->\` As of 2026-06-03.\n</div>\n\n${see}`,
    `<div>\n\`a <!-- \` --> As of 2026-06-03 \`\n</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  // In a paragraph, also one after the blank line that ends such a block,
  // the backticks make a code span, which holds no note.
  for (const intro of [`\`As of 2026-06-03.\` ${see}`, `<div>\nx\n</div>\n\n\`As of 2026-06-03.\` ${see}`]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
});

test("a ## line of an HTML block is not a dated page's first H2, so a note below it marks the page, and one below a ## line after the block does not", () => {
  // CommonMark reads each line of the block as raw HTML: in a block that
  // <div> or <details> opens, or <span> alone on a line (kind 7), up to a
  // blank line, also after a line of ``` there, in one that <pre> opens,
  // past a blank line up to </pre>, and in a comment, up to -->. No heading
  // starts on such a line, so the page's first H2 is the first ## line after
  // the block.
  const page = (block) => ({
    'docs/AUDIT-2026-06-03.md': `# Audit\n\n${block}\nAs of 2026-06-03. See the [README](../README.md).\n\n## Real\n\n| npm test total | 245 |\n`,
  });
  for (const block of [
    '<div>\n## Counts\n</div>\n',
    '<details>\n## Counts\n</details>\n',
    '<span>\n## Counts\n</span>\n',
    '<div>\n```\n## Counts\n</div>\n',
    '<!--\n## Counts\n-->\n',
    '<pre>\n## Counts\n\n## More\n</pre>\n',
  ]) {
    const r = check(DATED_LINK, page(block));
    assert.equal(r.status, 0, `${block}\n${r.stderr}`);
  }
  // A blank line ends a <div> or <span> block, a line without the ">" of the
  // block quote that holds one ends that block quote, and so the block, and a
  // comment that ends on its first line is that line alone: the ## line
  // after each is the page's first H2, and the note below it is not read.
  for (const block of ['<div>\n</div>\n\n## Counts\n', '<span>\n</span>\n\n## Counts\n', '> <div>\n## Counts\n', '<!-- x -->\n## Counts\n']) {
    const r = check(DATED_LINK, page(block));
    assert.equal(r.status, 1, block);
    assert.match(r.stderr, DATED, block);
    assert.match(r.stderr, /it must say "as of 2026-06-03" and link to the README for the current figures; /, block);
  }
});

test('a note inside a comment, processing instruction, declaration or CDATA section in a paragraph, a heading or a table cell does not mark a dated page', () => {
  // None of these shows its text where it sits inline either, also where it
  // runs on to a later line of its paragraph, in a block quote or a list
  // item, and a line break inside one is not a space between the words
  // around it. A > marker of a block quote ends no declaration.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `Hello <!-- As of 2026-06-03. --> world.\n\n${see}`,
    `| <!-- As of 2026-06-03. --> | x |\n| - | - |\n\n${see}`,
    `### Audit <!-- As of 2026-06-03. -->\n\n${see}`,
    `Hello <?note As of 2026-06-03. ?> world.\n\n${see}`,
    `Hello <!NOTE As of 2026-06-03.> world.\n\n${see}`,
    `Hello <![CDATA[As of 2026-06-03.]]> world.\n\n${see}`,
    `Hello <!-- As of\n2026-06-03. --> world.\n\n${see}`,
    `Hello <!--\nAs of 2026-06-03.\n--> world.\n\n${see}`,
    `Hello <?note\nAs of 2026-06-03.\n?> world.\n\n${see}`,
    `> Hello <!-- As of\n> 2026-06-03. --> world.\n\n${see}`,
    `> Hello <!NOTE x\n> As of 2026-06-03.> world.\n\n${see}`,
    `- Hello <!-- As of\n2026-06-03. --> world.\n\n${see}`,
    `As of<!--\n-->2026-06-03.\n\n${see}`,
    `Hello <!-- As of 2026-06-03. \` --> x \`\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, DATED, intro);
    assert.match(r.stderr, /it must say "as of 2026-06-03"; its counts are those of 2026-06-03 and are not compared with the suite\./, intro);
  }
  // The text after the end of one is read, also on the line that holds the
  // end, and a backtick inside one, or inside a tag, opens no code span. A
  // <!-- inside a code span opens no comment, nor does one whose end its
  // paragraph does not hold, and a cell of a table row ends what opens in
  // it, a code span too.
  for (const intro of [
    `Draft <!-- x --> as of 2026-06-03.\n\n${see}`,
    `Draft <!--\nx\n--> as of 2026-06-03.\n\n${see}`,
    `As of <!--\n--> 2026-06-03.\n\n${see}`,
    `Draft <!-- \` --> as of 2026-06-03 \`.\n\n${see}`,
    `Draft <b title="\`">as of 2026-06-03</b> \`.\n\n${see}`,
    `Draft <!--\nx \`-->\` as of 2026-06-03.\n\n${see}`,
    `\`<!--\` As of 2026-06-03. \`-->\`\n\n${see}`,
    `Hello <!-- As of 2026-06-03.\n\n${see}`,
    `Hello <!-- As of 2026-06-03.\n\n--> world.\n\n${see}`,
    `| <!-- x | As of 2026-06-03. --> |\n| - | - |\n\n${see}`,
    `| \`a | As of 2026-06-03. | b\` |\n| - | - | - |\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test('the dated pages this repository\'s README and the pages that took its text link say "as of" their date and link to the README', () => {
  const gaps = readFileSync(join(repo, 'docs', 'known-gaps.md'), 'utf8');
  assert.match(gaps, /\]\(AUDIT-2026-06-03\.md\)/, 'docs/known-gaps.md no longer links the 2026-06-03 audit');
  const r = spawnSync(process.execPath, [script, '--no-counts', join(repo, 'README.md')], { encoding: 'utf8' });
  assert.doesNotMatch(r.stderr, /is a dated page/);
  assert.equal(r.status, 0, r.stderr);
});

test('a dated page linked from a page that took README text is checked, and named by that page', () => {
  const r = check('See [the gaps](docs/known-gaps.md).\n', {
    'docs/known-gaps.md': '# Gaps\n\nThe audit: [audit](AUDIT-2026-06-03.md).\n',
    ...datedPage('The audit of that day.\n'),
  });
  assert.equal(r.status, 1);
  assert.match(
    r.stderr,
    /^README: docs\/known-gaps\.md line 3: "AUDIT-2026-06-03\.md" is a dated page, so above its first H2 it must say "as of 2026-06-03" and link to the README for the current figures; /m,
  );
});

test('a link on a page that took README text resolves from that page', () => {
  const r = check('See [the catalog](docs/test-catalog.md).\n', {
    'docs/test-catalog.md': '# Catalog\n\n[guide](guide.md#setup-steps), [README](../README.md#guide), [missing](nope.md) and [here](#nowhere).\n',
  });
  assert.equal(r.status, 1);
  assert.deepEqual(r.stderr.trim().split('\n'), [
    'README: docs/test-catalog.md line 3: link target "nope.md" does not exist.',
    'README: docs/test-catalog.md line 3: anchor "#nowhere" has no matching heading in docs/test-catalog.md.',
  ]);
});

test('a link on a page a link leads to resolves from that page, as do the links on the pages it leads to', () => {
  const pages = {
    'CONTRIBUTING.md': '# Contributing\n\nRead the [guide](docs/guide.md#setup-steps), the [scenarios](corpus/) and [what is next](docs/next.md).\n',
    'docs/next.md': '# Next\n\n[README](../README.md#guide), [back](../CONTRIBUTING.md), [missing](gone.md) and [here](#nowhere).\n',
  };
  const r = check('See [contributing](CONTRIBUTING.md).\n', pages);
  assert.equal(r.status, 1);
  assert.deepEqual(r.stderr.trim().split('\n'), [
    'README: CONTRIBUTING.md line 3: link target "corpus/" does not exist.',
    'README: docs/next.md line 3: link target "gone.md" does not exist.',
    'README: docs/next.md line 3: anchor "#nowhere" has no matching heading in docs/next.md.',
  ]);
  const fixed = check('See [contributing](CONTRIBUTING.md).\n', {
    'CONTRIBUTING.md': pages['CONTRIBUTING.md'].replace('(corpus/)', '(https://example.com/oasb/tree/main/corpus)'),
    'docs/next.md': '# Next\n\n[README](../README.md#guide), [back](../CONTRIBUTING.md) and [here](#next).\n',
  });
  assert.equal(fixed.status, 0, fixed.stderr);
});

// A test that gives a page mode 000 is skipped where such a page can still be
// read: as root, and on Windows.
const MODE_000 = { skip: (process.platform === 'win32' || process.getuid?.() === 0) && 'a file with mode 000 can still be read here' };

test(
  'a page a link leads to that the check cannot read is named, with no stack trace',
  MODE_000,
  () => {
    const dir = mkdtempSync(join(tmpdir(), 'check-readme-'));
    try {
      writeFileSync(join(dir, 'README.md'), HEAD + 'See [contributing](CONTRIBUTING.md).\n');
      writeFileSync(join(dir, 'CONTRIBUTING.md'), '# Contributing\n');
      chmodSync(join(dir, 'CONTRIBUTING.md'), 0o000);
      const r = spawnSync(process.execPath, [script, '--no-counts', join(dir, 'README.md')], { encoding: 'utf8' });
      assert.equal(r.status, 1);
      assert.equal(r.stderr.trim(), 'README: cannot read CONTRIBUTING.md, a page a link leads to: EACCES: permission denied');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
);

const cannotRead = (path) => `README: cannot read ${path}, a page a link leads to: EACCES: permission denied`;

test('a page an anchored link leads to that the check cannot read is named once, as without the anchor, with no stack trace', MODE_000, () => {
  const contributing = { 'CONTRIBUTING.md': '# Contributing\n' };
  for (const body of [
    'See [contributing](CONTRIBUTING.md#contributing).\n',
    'See [contributing](CONTRIBUTING.md#contributing) and [how to help](CONTRIBUTING.md).\n',
  ]) {
    const r = check(body, contributing, ['CONTRIBUTING.md']);
    assert.equal(r.status, 1, body);
    assert.equal(r.stderr.trim(), cannotRead('CONTRIBUTING.md'), body);
  }

  const fromPage = check(
    'See [contributing](CONTRIBUTING.md).\n',
    { 'CONTRIBUTING.md': '# Contributing\n\nRead [what is next](docs/next.md#next).\n', 'docs/next.md': '# Next\n' },
    ['docs/next.md'],
  );
  assert.equal(fromPage.status, 1);
  assert.equal(fromPage.stderr.trim(), cannotRead('docs/next.md'));

  // The malformed %-escape is reported too; the advice cannot name a heading.
  const malformed = check('See [contributing](CONTRIBUTING.md#100%-done).\n', contributing, ['CONTRIBUTING.md']);
  assert.equal(malformed.status, 1);
  assert.deepEqual(malformed.stderr.trim().split('\n'), [
    cannotRead('CONTRIBUTING.md'),
    'README: line 11: anchor "#100%-done" has a malformed %-escape; a heading\'s anchor has no %, so drop the % and link a heading in CONTRIBUTING.md.',
  ]);
});

test('a dated page the check cannot read is named once, with no stack trace', MODE_000, () => {
  const r = check(DATED_LINK, datedPage('Measured from `npm test`.\n'), ['docs/AUDIT-2026-06-03.md']);
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), cannotRead('docs/AUDIT-2026-06-03.md'));
});

test('a page the MITRE ATLAS Coverage section links to that the check cannot read is named once, with no stack trace', MODE_000, () => {
  const readme = withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001 |', ' Detail: [mapping](docs/atlas.md).');
  const r = checkCounts(readme, SUITE, report(SUITE), withPage('| E2E-003 | Outbound TCP |'), script, ['docs/atlas.md']);
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), cannotRead('docs/atlas.md'));
});

const cannotReadMoved = (path) => `README: cannot read ${path}, a page that took text from the README: EACCES: permission denied`;
const ADAPTERS = { 'docs/adapters.md': '# Adapters\n' };

test('a page that took README text and that the check cannot read is named once, also when the README links it', MODE_000, () => {
  for (const body of [
    'See the adapter guide.\n',
    'See [adapters](docs/adapters.md).\n',
    'See [adapters](docs/adapters.md#adapters).\n',
    'See [adapters](docs/adapters.md#adapters) and [how to write one](docs/adapters.md).\n',
  ]) {
    const r = check(body, ADAPTERS, ['docs/adapters.md']);
    assert.equal(r.status, 1, body);
    assert.equal(r.stderr.trim(), cannotReadMoved('docs/adapters.md'), body);
  }
});

test('a page that took README text and that the check cannot read is named once when another page that took its text, or a page a link leads to, links it', MODE_000, () => {
  const r = check(
    'See [contributing](CONTRIBUTING.md).\n',
    {
      ...ADAPTERS,
      'docs/how-it-works.md': '# How it works\n\nSee [adapters](adapters.md).\n',
      'CONTRIBUTING.md': '# Contributing\n\nRead [adapters](docs/adapters.md#adapters).\n',
    },
    ['docs/adapters.md'],
  );
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), cannotReadMoved('docs/adapters.md'));
});

test('a page that took README text and that the check cannot read is named once when the MITRE ATLAS Coverage section links it', MODE_000, () => {
  const readme = withAtlas('| Exfiltration via Cyber Means | AML.T0025 | AT-NET-001 |', ' Detail: [mapping](docs/mitre-atlas-mapping.md).');
  const sources = { ...SOURCES, 'docs/mitre-atlas-mapping.md': '# Mapping\n' };
  const r = checkCounts(readme, SUITE, report(SUITE), sources, script, ['docs/mitre-atlas-mapping.md']);
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), cannotReadMoved('docs/mitre-atlas-mapping.md'));
});

test('a page that took README text offers the Scanner Benchmark only as a recall-only comparison', () => {
  const page = (text) => check('See [adapters](docs/adapters.md).\n', { 'docs/adapters.md': `# Adapters\n\n${text}\n` });
  const offered = page('The Scanner Benchmark compares results across products.');
  assert.equal(offered.status, 1);
  assert.match(offered.stderr, /^README: docs\/adapters\.md line 3: the Scanner Benchmark is offered for comparing products without calling it a recall-only comparison\./m);
  assert.equal(page('The Scanner Benchmark gives a recall-only comparison across products.').status, 0);
});

test('the counts and the What Gets Tested table on a page that took README text are compared with the suite', () => {
  const at = COUNTED.indexOf('## What Gets Tested');
  const readme = COUNTED.slice(0, at);
  const catalog = COUNTED.slice(at);
  const ok = checkCounts(readme, SUITE, report(SUITE), { ...SOURCES, 'docs/test-catalog.md': catalog });
  assert.equal(ok.status, 0, ok.stderr);
  const bad = checkCounts(readme, SUITE, report(SUITE), {
    ...SOURCES,
    'docs/test-catalog.md': catalog.replace('| Pinned benchmark harness tests | 3 |', '| Pinned benchmark harness tests | 4 |').replace('Of the 10 tests', 'Of the 11 tests'),
  });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /^README: docs\/test-catalog\.md line 13: the "Pinned benchmark harness tests" row says 4; the test report has 3 tests in src\/benchmark\/pinned\.$/m);
  assert.match(bad.stderr, /^README: docs\/test-catalog\.md line 18: the MITRE ATLAS Coverage line says 11; the test report has 10 attack-scenario tests /m);
  const gone = checkCounts(readme, SUITE, report(SUITE), SOURCES);
  assert.equal(gone.status, 1);
  assert.match(gone.stderr, /^README: the "What Gets Tested" table was not found; /m);
  assert.match(gone.stderr, /^README: the MITRE ATLAS Coverage line \(.*\) was not found; /m);
});

test('a ## line of a fenced code block or of an HTML block does not end the What Gets Tested section, and a ## line outside one does', () => {
  // CommonMark reads the ## line as code in a fenced code block, and as raw
  // HTML in a block that <div> opens, or <span> alone on a line (kind 7), up
  // to a blank line, so the table below it is still in the section. The four
  // lines added after the heading move the "Pinned benchmark harness tests"
  // row from line 36 to line 40.
  const below = (block, text) => text.replace('## What Gets Tested\n', `## What Gets Tested\n\n${block}`);
  const wrong = (text) => text.replace('| Pinned benchmark harness tests | 3 |', '| Pinned benchmark harness tests | 4 |');
  const ROW = 'the "Pinned benchmark harness tests" row says 4; the test report has 3 tests in src/benchmark/pinned.';
  for (const block of ['<div>\n## Note\n</div>\n', '<span>\n## Note\n</span>\n', '```bash\n## Note\n```\n']) {
    const ok = checkCounts(below(block, COUNTED));
    assert.equal(ok.status, 0, `${block}\n${ok.stderr}`);
    const bad = checkCounts(wrong(below(block, COUNTED)));
    assert.equal(bad.status, 1, block);
    assert.equal(bad.stderr.trim(), `README: line 40: ${ROW}`, block);
  }
  // The same on a page that took README text, where the README's text from
  // the heading on moved to docs/test-catalog.md.
  const at = COUNTED.indexOf('## What Gets Tested');
  const page = (catalog) => checkCounts(COUNTED.slice(0, at), SUITE, report(SUITE), { ...SOURCES, 'docs/test-catalog.md': catalog });
  for (const block of ['<div>\n## Note\n</div>\n', '<span>\n## Note\n</span>\n']) {
    const catalog = below(block, COUNTED.slice(at));
    const ok = page(catalog);
    assert.equal(ok.status, 0, `${block}\n${ok.stderr}`);
    const bad = page(wrong(catalog));
    assert.equal(bad.status, 1, block);
    assert.equal(bad.stderr.trim(), `README: docs/test-catalog.md line 17: ${ROW}`, block);
  }
  // An H2 ends the section, so the table below it is not read.
  for (const r of [checkCounts(below('## Note\n', COUNTED)), page(below('## Note\n', COUNTED.slice(at)))]) {
    assert.equal(r.status, 1);
    assert.match(r.stderr, /^README: the "What Gets Tested" table was not found; /m);
  }
});

test('a | line of a fenced code block or of an HTML block in the What Gets Tested section is no row of the table', () => {
  // CommonMark reads the | line as code in a fenced code block, as raw HTML
  // in a block that <div> opens, or <span> alone on a line (kind 7), up to a
  // blank line, and in one that <!-- opens, up to the line that holds -->,
  // so the rows of the section are
  // those of the table, with the block above or below it. The four lines
  // added after the heading move the "Pinned benchmark harness tests" row
  // from line 36 to line 40; on a page that took README text, where the
  // README's text from the heading on moved to docs/test-catalog.md, the
  // row is at line 13, and at line 17 with those lines.
  const TOTAL = '| **`npm test` total** | **15** | (14 pass, 1 skipped on every platform) | |\n';
  const above = (block, text) => text.replace('## What Gets Tested\n', `## What Gets Tested\n\n${block}`);
  const below = (block, text) => text.replace(TOTAL, `${TOTAL}\n${block}`);
  const wrong = (text) => text.replace('| Pinned benchmark harness tests | 3 |', '| Pinned benchmark harness tests | 4 |');
  const ROW = 'the "Pinned benchmark harness tests" row says 4; the test report has 3 tests in src/benchmark/pinned.';
  const at = COUNTED.indexOf('## What Gets Tested');
  const page = (catalog) => checkCounts(COUNTED.slice(0, at), SUITE, report(SUITE), { ...SOURCES, 'docs/test-catalog.md': catalog });
  for (const block of [
    '```text\n| Fake row | 99 |\n```\n',
    '~~~\n| Fake row | 99 |\n~~~\n',
    '<div>\n| Fake row | 99 |\n</div>\n',
    '<span>\n| Fake row | 99 |\n</span>\n',
    '<!--\n| Fake row | 99 |\n-->\n',
  ]) {
    for (const [place, line, pageLine] of [[above, 40, 17], [below, 36, 13]]) {
      const ok = checkCounts(place(block, COUNTED));
      assert.equal(ok.status, 0, `${block}\n${ok.stderr}`);
      const bad = checkCounts(wrong(place(block, COUNTED)));
      assert.equal(bad.status, 1, block);
      assert.equal(bad.stderr.trim(), `README: line ${line}: ${ROW}`, block);
      const okPage = page(place(block, COUNTED.slice(at)));
      assert.equal(okPage.status, 0, `${block}\n${okPage.stderr}`);
      const badPage = page(wrong(place(block, COUNTED.slice(at))));
      assert.equal(badPage.status, 1, block);
      assert.equal(badPage.stderr.trim(), `README: docs/test-catalog.md line ${pageLine}: ${ROW}`, block);
    }
  }
});

test('a ## What Gets Tested line of a fenced code block or of an HTML block does not start the What Gets Tested section', () => {
  // CommonMark reads the ## line as code in a fenced code block, as raw HTML
  // in a block that <!-- opens, up to the line that holds -->, and in one
  // that <div> opens, or <span> alone on a line (kind 7), up to a blank
  // line, so the section starts at the heading below the block, and the
  // table checked is the one below that heading. The block and the blank
  // line after it, added before the heading, move the "Pinned benchmark
  // harness tests" row from line 36 to line 44, or 43 with the <div> or
  // <span> block, which holds no blank line; on a page that took README
  // text, where the README's text from the heading on moved to
  // docs/test-catalog.md, from line 13 to line 21, or 20.
  const TABLE = '| Category | Tests | Source | What |\n|---|---|---|---|\n| Fake | 99 | `src/atomic` | x |\n';
  const before = (block, text) => text.replace('## What Gets Tested\n', `${block}\n## What Gets Tested\n`);
  const wrong = (text) => text.replace('| Pinned benchmark harness tests | 3 |', '| Pinned benchmark harness tests | 4 |');
  const ROW = 'the "Pinned benchmark harness tests" row says 4; the test report has 3 tests in src/benchmark/pinned.';
  const at = COUNTED.indexOf('## What Gets Tested');
  const page = (catalog) => checkCounts(COUNTED.slice(0, at), SUITE, report(SUITE), { ...SOURCES, 'docs/test-catalog.md': catalog });
  for (const [block, line, pageLine] of [
    [`<!--\n## What Gets Tested\n\n${TABLE}-->\n`, 44, 21],
    [`<div>\n## What Gets Tested\n${TABLE}</div>\n`, 43, 20],
    [`<span>\n## What Gets Tested\n${TABLE}</span>\n`, 43, 20],
    [`\`\`\`markdown\n## What Gets Tested\n\n${TABLE}\`\`\`\n`, 44, 21],
  ]) {
    const ok = checkCounts(before(block, COUNTED));
    assert.equal(ok.status, 0, `${block}\n${ok.stderr}`);
    const bad = checkCounts(wrong(before(block, COUNTED)));
    assert.equal(bad.status, 1, block);
    assert.equal(bad.stderr.trim(), `README: line ${line}: ${ROW}`, block);
    const okPage = page(before(block, COUNTED.slice(at)));
    assert.equal(okPage.status, 0, `${block}\n${okPage.stderr}`);
    const badPage = page(wrong(before(block, COUNTED.slice(at))));
    assert.equal(badPage.status, 1, block);
    assert.equal(badPage.stderr.trim(), `README: docs/test-catalog.md line ${pageLine}: ${ROW}`, block);
  }
});

// The README a library install holds in node_modules resolves its relative
// links against the files of the package, not the repository. npm pack writes
// the package as npm publish does, and the check runs on the README in it, so
// each link the check reads there, on the README, on the pages that took its
// text and on the pages a link leads to, such as CONTRIBUTING.md, must
// resolve to a file the package holds.
test('each relative link the check reads in the packed package resolves to a file in the package', () => {
  const dir = mkdtempSync(join(tmpdir(), 'check-readme-pack-'));
  try {
    const pack = spawnSync('npm', ['pack', '--json', '--pack-destination', dir], { cwd: repo, encoding: 'utf8' });
    assert.equal(pack.status, 0, `npm pack exited ${pack.status}:\n${pack.stderr}`);
    const tarball = join(dir, JSON.parse(pack.stdout)[0].filename);
    const untar = spawnSync('tar', ['-xzf', tarball, '-C', dir], { encoding: 'utf8' });
    assert.equal(untar.status, 0, `tar exited ${untar.status}:\n${untar.stderr}`);
    assert.match(readFileSync(join(dir, 'package', 'README.md'), 'utf8'), /\]\(CONTRIBUTING\.md\)/, 'the README no longer links CONTRIBUTING.md');
    const r = spawnSync(process.execPath, [script, '--no-counts', join(dir, 'package', 'README.md')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// The tests in scripts/ are not vitest tests, so `npm test` reaches them
// through its pretest script, and the CI job reaches them through `npm test`.
const npmScripts = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8')).scripts;

test('npm run test:scripts runs every test file in scripts/', () => {
  const run = npmScripts['test:scripts'].split(' ');
  const files = readdirSync(join(repo, 'scripts')).filter((name) => name.endsWith('.test.mjs'));
  assert.ok(files.includes('check-readme.test.mjs'), `scripts/ was not read: ${files.join(', ')}`);
  for (const name of files) {
    assert.ok(run.includes(`scripts/${name}`), `npm run test:scripts does not run scripts/${name}`);
  }
});

test('npm test runs the tests in scripts/ before the suite, and the CI job runs npm test', () => {
  assert.equal(
    npmScripts.pretest,
    'npm run test:scripts',
    'npm test does not run the tests in scripts/: its pretest script is not "npm run test:scripts"',
  );
  const ci = readFileSync(join(repo, '.github', 'workflows', 'ci.yml'), 'utf8');
  const steps = ci.split('\n').filter((line) => /^ +run: npm test( |$)/.test(line) && !line.includes('--ignore-scripts'));
  assert.notDeepEqual(steps, [], 'no step of the CI job runs npm test with its pretest script');
});

test('npm run smoke runs the tests in scripts/ through npm run test:scripts, not a list of its own', () => {
  const lines = readFileSync(join(repo, 'scripts', 'release-smoke.sh'), 'utf8').split(/\r?\n/);
  assert.ok(lines.includes('npm run test:scripts'), 'scripts/release-smoke.sh does not run npm run test:scripts');
  const own = lines.filter((line) => /^\s*node --test\b/.test(line));
  assert.deepEqual(own, [], 'scripts/release-smoke.sh names test files itself; npm run test:scripts is the one list');
});

test('docs/testing/release-smoke.md lists every file npm run test:scripts runs', () => {
  const pkg = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8'));
  const files = pkg.scripts['test:scripts'].split(/\s+/).filter((arg) => arg.endsWith('.test.mjs'));
  assert.notDeepEqual(files, [], 'npm run test:scripts names no test file');
  const guide = readFileSync(join(repo, 'docs', 'testing', 'release-smoke.md'), 'utf8');
  const section = /^## The tests in `scripts\/`$([\s\S]*?)(?=^## )/m.exec(guide);
  assert.ok(section, 'docs/testing/release-smoke.md has no "## The tests in `scripts/`" section');
  const unlisted = files.filter((f) => !section[1].includes(`\`${f}\``));
  assert.deepEqual(unlisted, [], 'docs/testing/release-smoke.md does not list these files under "The tests in `scripts/`"');
});

test('a < or a backtick in the destination or title of an inline link, or in an image, opens nothing on a dated page', () => {
  // A renderer writes the destination as an href, the title as a title
  // attribute and the description of an image as alt text, so no <script>
  // element opens there. [x](<script>) links docs/script.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `Hello [x](<script>) As of 2026-06-03. world.\n\n${see}`,
    `Hello [x](https://example.com "<script>") As of 2026-06-03. world.\n\n${see}`,
    `Hello ![<script>](https://example.com/i.png) As of 2026-06-03. world.\n\n${see}`,
    `Hello [x](https://example.com "\`") As of 2026-06-03. \`y\`\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, { ...datedPage(intro), 'docs/script': 'x\n' });
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  const r = check(DATED_LINK, datedPage(`Hello <script> As of 2026-06-03. world.\n\n${see}`));
  assert.equal(r.status, 1);
  assert.match(r.stderr, NO_NOTE);
});

test('in an <svg> or <math> element a CDATA section ends at ]]>, and its text is shown only where a browser shows text there', () => {
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<div>\n<svg><![CDATA[ x > <!-- ]]></svg> As of 2026-06-03.\n</div>\n\n${see}`,
    `Hello <svg><![CDATA[ x > <!-- ]]></svg> As of 2026-06-03. world.\n\n${see}`,
    `<div>\n<svg><text><![CDATA[ x > As of 2026-06-03. ]]></text></svg>\n</div>\n\n${see}`,
    `<div>\n<math><mi><![CDATA[As of 2026-06-03.]]></mi></math>\n</div>\n\n${see}`,
    `<div>\n<svg/><![CDATA[ x > As of 2026-06-03. ]]>\n</div>\n\n${see}`,
    `<div>\n<svg><p><![CDATA[ x > As of 2026-06-03. ]]>\n</div>\n\n${see}`,
    `<div>\n<svg></svg><![CDATA[ x > As of 2026-06-03. ]]>\n</div>\n\n${see}`,
    `Hello <svg> x\n\n<div>\n<![CDATA[ y > As of 2026-06-03. ]]>\n</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
  for (const intro of [
    `<div>\n<svg><![CDATA[ x > As of 2026-06-03. ]]></svg>\n</div>\n\n${see}`,
    `<div>\n<math><![CDATA[ x > As of 2026-06-03. ]]></math>\n</div>\n\n${see}`,
    `<div>\n<svg><g><rect/></g><![CDATA[ x > As of 2026-06-03. ]]></svg>\n</div>\n\n${see}`,
    `Hello <svg><![CDATA[ x > As of 2026-06-03. ]]></svg> world.\n\n${see}`,
    `### Audit <svg><![CDATA[ x > As of 2026-06-03. ]]></svg>\n\n${see}`,
    `| <svg><![CDATA[ x > As of 2026-06-03. ]]></svg> | x |\n| - | - |\n\n${see}`,
    `<div>\n<svg><![CDATA[ x\n</div>\n\nAs of 2026-06-03.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, NO_NOTE, intro);
  }
});

test('a line of 150,000 inline links is read without a RangeError, and a missing target on it is reported', () => {
  const r = check('[x](https://example.com) '.repeat(150000) + '[y](docs/nowhere.md)\n');
  assert.equal(r.status, 1, r.stderr.slice(0, 2000));
  assert.equal(r.stderr.trim(), 'README: line 11: link target "docs/nowhere.md" does not exist.');
});

test('an inline link with a title in "", in \'\' or in (), or a destination or title on the next line, has its target checked', () => {
  for (const line of [
    "[x](docs/nowhere.md 't')",
    '[x](docs/nowhere.md (t))',
    '[x](docs/nowhere.md\n"t")',
    '[x](\ndocs/nowhere.md)',
    '> [x](docs/nowhere.md\n> \'t\')',
    '| [x](docs/nowhere.md \'t\') | y |\n| - | - |',
  ]) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 1, line);
    assert.match(r.stderr, /link target "docs\/nowhere\.md" does not exist\./, line);
  }
  // A title is not read as text, and the line goes on after the ).
  for (const line of ["[x](docs/guide.md '[y](docs/nowhere.md)')", '[x](docs/guide.md\n"`") `[y](docs/nowhere.md)`', '[x](docs/nowhere.md\n\n"t")']) {
    const r = check(`${line}\n`);
    assert.equal(r.status, 0, `${line}\n${r.stderr}`);
  }
  const after = check('[x](docs/guide.md\n"t") [y](docs/nowhere.md)\n');
  assert.equal(after.status, 1);
  assert.match(after.stderr, /^README: line 12: link target "docs\/nowhere\.md" does not exist\./m);
});

test('in an <svg> or <math> element, text is the note only where a browser shows text there, as for the text of a CDATA section', () => {
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<div>\n<svg>As of 2026-06-03.</svg>\n</div>\n\n${see}`,
    `Hello <svg>As of 2026-06-03.</svg> world.\n\n${see}`,
    `### Audit <svg>As of 2026-06-03.</svg>\n\n${see}`,
    `| <svg>As of 2026-06-03.</svg> | x |\n| - | - |\n\n${see}`,
    `Hello <svg>\nAs of 2026-06-03.\n</svg> world.\n\n${see}`,
    `<div>\n<svg><g>As of 2026-06-03.</g></svg>\n</div>\n\n${see}`,
    `<div>\n<svg><tspan>As of 2026-06-03.</tspan></svg>\n</div>\n\n${see}`,
    `<div>\n<math>As of 2026-06-03.</math>\n</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, NO_NOTE, intro);
  }
  for (const intro of [
    `<div>\n<svg><text>As of 2026-06-03.</text></svg>\n</div>\n\n${see}`,
    `<div>\n<svg><text><a><tspan>As of 2026-06-03.</tspan></a></text></svg>\n</div>\n\n${see}`,
    `<div>\n<svg><foreignObject>As of 2026-06-03.</foreignObject></svg>\n</div>\n\n${see}`,
    `<div>\n<math><mi>As of 2026-06-03.</mi></math>\n</div>\n\n${see}`,
    `Hello <svg>x</svg> As of 2026-06-03. world.\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

test('on a dated page the text after a <title> start tag is hidden up to </title>, as a browser hides it, but for a <title> in an <svg> or <math> element', () => {
  // A browser reads the text after an HTML <title> start tag as the
  // element's text and does not show it, as for <style>; in an <svg> or
  // <math> element, outside <desc> and the other integration points, it
  // reads <title> as the start of an SVG or MathML element.
  const see = 'See the [README](../README.md) for the current figures.\n';
  for (const intro of [
    `<div>\n<title> x > As of 2026-06-03.\n</div>\n\n${see}`,
    `Hello <title> As of 2026-06-03. world.\n\n${see}`,
    `### Audit <title> As of 2026-06-03.\n\n${see}`,
    `| <title> As of 2026-06-03. | x |\n| - | - |\n\n${see}`,
    `<div>\n<TITLE/> As of 2026-06-03.\n</div>\n\n${see}`,
    `<div>\n<title>\n</div>\n\nAs of 2026-06-03.\n\n${see}`,
    `<div>\n<svg><desc><title> x > As of 2026-06-03.\n</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 1, intro);
    assert.match(r.stderr, NO_NOTE, intro);
  }
  for (const intro of [
    `<div>\n<title>x</title> As of 2026-06-03.\n</div>\n\n${see}`,
    `Hello <title>x <!-- </title> As of 2026-06-03. --> world.\n\n${see}`,
    `<div>\n<title>\n</div>\n\nx <b title="</title>"> As of 2026-06-03.\n\n${see}`,
    `<div>\n<svg><title>x</title></svg> As of 2026-06-03.\n</div>\n\n${see}`,
    `<div>\n<math><title>x</title></math> As of 2026-06-03.\n</div>\n\n${see}`,
  ]) {
    const r = check(DATED_LINK, datedPage(intro));
    assert.equal(r.status, 0, `${intro}\n${r.stderr}`);
  }
});

for (const name of ['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript', 'plaintext']) {
  test(`a <${name}> start tag inside an image whose definition only one renderer reads starts no element: an href after the image is read`, () => {
    // With a tab after the ]:, markdown-it 14.1.0 reads the definition and
    // commonmark.js 0.31.2 does not, so markdown-it makes the link after the
    // image.
    const r = check(`![x <${name}>][ref] <a href='docs/nowhere.md'>y</a>\n\n[ref]:\tdocs/guide.md\n`);
    assert.equal(r.status, 1, r.stderr);
    assert.match(r.stderr, /^README: line 11: link target "docs\/nowhere\.md" does not exist\.$/m);
  });
}
