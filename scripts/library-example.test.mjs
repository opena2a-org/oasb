// Tests that the README's "Use as a library" example runs from a fresh
// install of the packed tarball. Run with: npm run test:scripts (node --test).
// Kept outside src/ so the vitest totals the README claims stay a count of
// benchmark tests.
//
// The tests stage the files package.json publishes, build src/ into its
// dist/ with tsc, and pack it with `npm pack`. The tarball is installed once,
// in the set-up step of this file and so before any of its tests starts,
// with `npm install --offline --omit=optional` into a new, empty project with
// an empty npm cache, so no test reaches the registry: the package has no
// dependency but its optional ones. Each test gets a copy of that project,
// as the one install left it. Where the README's install line names
// arp-guard, the test links the arp-guard `npm ci` installed in this
// checkout into the project, in place of the one npm fetches from the
// registry. `npm run smoke` (scripts/check-documented-commands.mjs) runs the
// same example after installing from the registry.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileLibraryExample, librarySection } from './check-documented-commands.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(repo, 'package.json'));
const ts = require('typescript');
const npmCli = process.env.npm_execpath && /npm-cli\.js$/.test(process.env.npm_execpath) ? process.env.npm_execpath : null;
const section = librarySection(readFileSync(join(repo, 'README.md'), 'utf8'));
let base;
// The project the tarball was installed into as `npm install @opena2a/oasb
// --omit=optional` installs it: one install serves every test, each of which
// reads a copy of it.
let installed;

// npm with `args`, in `cwd`, offline and with no configuration from the
// environment of an `npm run` that started this test.
function npm(args, cwd) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^npm_/i.test(k)));
  delete env.OASB_ADAPTER;
  const all = [...args, '--offline', '--cache', join(base, 'npm-cache'), '--no-audit', '--no-fund', '--ignore-scripts'];
  const r = npmCli
    ? spawnSync(process.execPath, [npmCli, ...all], { cwd, env, encoding: 'utf8' })
    : spawnSync('npm', all, { cwd, env, encoding: 'utf8', shell: process.platform === 'win32' });
  assert.equal(r.status, 0, `npm ${args.join(' ')} exited ${r.status}:\n${r.stdout}${r.stderr}${r.error ?? ''}`);
  return r.stdout;
}

before(() => {
  base = mkdtempSync(join(tmpdir(), 'oasb-library-example-'));
  const stage = join(base, 'package');
  const pkg = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8'));
  mkdirSync(stage);
  cpSync(join(repo, 'package.json'), join(stage, 'package.json'));
  for (const entry of pkg.files.filter((f) => !f.startsWith('!') && f !== 'dist')) {
    if (existsSync(join(repo, entry))) cpSync(join(repo, entry), join(stage, entry), { recursive: true });
  }
  const tsc = require.resolve('typescript/bin/tsc');
  const build = spawnSync(process.execPath, [tsc, '-p', join(repo, 'tsconfig.json'), '--outDir', join(stage, 'dist')], {
    encoding: 'utf8',
  });
  assert.equal(build.status, 0, `tsc failed:\n${build.stdout}${build.stderr}`);
  const [packed] = JSON.parse(npm(['pack', '--json', '--pack-destination', base], stage));
  assert.ok(packed.files.some((f) => f.path === 'dist/index.js'), 'the tarball has no dist/index.js');
  assert.ok(packed.files.some((f) => f.path === 'dist/index.d.ts'), 'the tarball has no dist/index.d.ts');
  // The install is made here, once, and by no test: the runner ends this
  // step before it starts a test, whatever number of tests it then runs
  // together. If it fails, every test of the file fails with its error.
  const dir = join(base, 'installed');
  mkdirSync(dir);
  writeFileSync(join(dir, 'package.json'), `${JSON.stringify({ name: 'oasb-installed', version: '0.0.0', private: true }, null, 2)}\n`);
  npm(['install', join(base, packed.filename), '--omit=optional'], dir);
  installed = dir;
});

after(() => rmSync(base, { recursive: true, force: true }));

// A new project that holds what that install left, and each of `links`
// linked from this checkout's node_modules. The README example is written
// into it compiled to example.cjs and as written to example.ts.
function project(name, links = []) {
  const dir = join(base, name);
  cpSync(installed, dir, { recursive: true, verbatimSymlinks: true });
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  writeFileSync(join(dir, 'package.json'), `${JSON.stringify({ ...manifest, name: `oasb-${name}` }, null, 2)}\n`);
  for (const pkg of links) symlinkSync(join(repo, 'node_modules', pkg), join(dir, 'node_modules', pkg), 'dir');
  writeFileSync(join(dir, 'example.cjs'), compileLibraryExample(ts, section.code));
  writeFileSync(join(dir, 'example.ts'), `${section.code}\n`);
  return dir;
}

function runExample(dir) {
  const env = { ...process.env };
  delete env.OASB_ADAPTER;
  return spawnSync(process.execPath, ['example.cjs'], { cwd: dir, env, encoding: 'utf8' });
}

// The packages other than @opena2a/oasb that the README's install lines name.
const named = section.installs.flatMap((args) => args.slice(1).filter((a) => !a.startsWith('-') && a !== '@opena2a/oasb'));

test("the README's install line names arp-guard, which the example's default adapter needs, and no other package", () => {
  assert.deepEqual(named, ['arp-guard']);
  assert.ok(!section.installs.flat().includes('--omit=optional'), 'the install line omits optional dependencies');
});

test('the README library example runs with exit 0 from a fresh install of the packed tarball and the arp-guard it names', () => {
  const dir = project('with-arp-guard', named);
  const r = runExample(dir);
  assert.equal(r.status, 0, `the example exited ${r.status}:\n${r.stderr}${r.stdout}`);
  assert.match(r.stdout, /product: 'arp-guard'/);
  // The recall and the tier its comments give.
  assert.deepEqual(r.stdout.trimEnd().split('\n').slice(-2), ['0.5', 'listed']);
});

test('the README library example type-checks against the declarations in the packed tarball', () => {
  const dir = project('typecheck');
  const tsc = require.resolve('typescript/bin/tsc');
  const compilerOptions = {
    noEmit: true, strict: true, target: 'ES2020', module: 'commonjs', moduleResolution: 'node',
    lib: ['ES2020', 'DOM'], types: [], skipLibCheck: true,
  };
  writeFileSync(join(dir, 'tsconfig.json'), `${JSON.stringify({ compilerOptions, files: ['example.ts'] }, null, 2)}\n`);
  const r = spawnSync(process.execPath, [tsc, '-p', join(dir, 'tsconfig.json')], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 0, `tsc failed on the README example:\n${r.stdout}${r.stderr}`);
});

test('without arp-guard, the README library example fails with the error the README names', () => {
  const dir = project('without-arp-guard');
  const r = runExample(dir);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /needs arp-guard, which is not installed/);
  assert.match(r.stderr, /npm install arp-guard/);
  const readme = readFileSync(join(repo, 'README.md'), 'utf8');
  const prose = readme.slice(readme.indexOf('## Use as a library')).split('```ts')[0];
  assert.match(prose, /`getCapabilityMatrix\(\)` throws an error that names `npm install arp-guard`/);
});
