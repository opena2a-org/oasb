#!/usr/bin/env node
// Fetches the pinned scanner release into the repository's cache folder.
//
// scripts/check-vendor.mjs and scripts/control-drift.mjs read the tarball of
// the hackmyagent release VENDOR.json pins, and so do the tests of both.
// Without a copy they pack it from the npm registry each time, which a host
// with no network cannot do. This script leaves one copy where
// pinnedTarball() of scripts/check-vendor.mjs looks for it:
// node_modules/.cache/oasb-vendor/hackmyagent-<version>.tgz. It:
//   1. reads the version and the sha512 integrity VENDOR.json pins;
//   2. exits 0 and changes nothing when the copy is there with that
//      integrity;
//   3. otherwise packs the release with `npm pack hackmyagent@<version>`
//      into a temporary directory, and writes its bytes to the cache folder
//      only when their sha512 is the pinned integrity. A tarball of another
//      integrity is not written: the script says so on one line, exits 1 and
//      leaves no file of its own in the cache folder.
//
// The copy is trusted by no reader: pinnedTarball() checks its integrity
// each time it is read, and packs from the registry when it differs.
//
// Usage: node scripts/fetch-vendor.mjs [path/to/repo]
// Exit code 0 when the cache holds the pinned tarball (and for --help); 1
// otherwise. A person or a setup step runs it, as `npm run vendor:fetch`,
// while the registry can be reached. No test runs it on the repository.
// The file exports nothing: it is started, not imported.

import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CACHE, VENDOR, pack, readVendor, verifyIntegrity } from './check-vendor.mjs';

const USAGE = 'usage: node scripts/fetch-vendor.mjs [path/to/repo]';

/** Whether the file at `path` can be read and has the sha512 integrity `integrity`. */
function verified(path, integrity) {
  try {
    verifyIntegrity(readFileSync(path), integrity);
    return true;
  } catch {
    return false;
  }
}

/**
 * Leaves the tarball of the release VENDOR.json of the repository at `root`
 * pins in the repository's cache folder. Returns the release, the path of
 * the copy, relative to `root`, and whether it was already there. Throws
 * when the release cannot be packed or the tarball packed has another
 * integrity; no file is then written.
 */
function fetchVendor(root) {
  const pin = readVendor(readFileSync(join(root, VENDOR), 'utf8'));
  const release = `hackmyagent ${pin.version}`;
  const file = `${CACHE}/hackmyagent-${pin.version}.tgz`;
  const cached = join(root, file);
  if (verified(cached, pin.integrity)) return { release, file, fetched: false };
  const dir = mkdtempSync(join(tmpdir(), 'oasb-vendor-fetch-'));
  // The bytes are written beside the copy and renamed over it, so a reader
  // never finds a part of the tarball under the name it reads.
  const part = `${cached}.${process.pid}.part`;
  try {
    const bytes = readFileSync(pack(pin.version, dir));
    verifyIntegrity(bytes, pin.integrity);
    mkdirSync(dirname(cached), { recursive: true });
    writeFileSync(part, bytes);
    renameSync(part, cached);
    return { release, file, fetched: true };
  } finally {
    rmSync(part, { force: true });
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Runs the script with the command-line arguments `args`, and returns its exit code. */
function main(args) {
  if (args.includes('--help') || args.includes('-h')) {
    console.log(USAGE);
    return 0;
  }
  if (args.length > 1 || args.some((arg) => arg.startsWith('-'))) {
    console.error(USAGE);
    return 1;
  }
  const root = resolve(args[0] ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
  try {
    const { release, file, fetched } = fetchVendor(root);
    console.log(
      fetched
        ? `Wrote ${file}: the tarball of ${release}, with the integrity ${VENDOR} pins`
        : `${file} already holds the tarball of ${release}, with the integrity ${VENDOR} pins: nothing changed`,
    );
    return 0;
  } catch (err) {
    console.error(`FAIL ${err.message}`);
    return 1;
  }
}

process.exitCode = main(process.argv.slice(2));
