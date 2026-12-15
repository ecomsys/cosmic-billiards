/**
 * Regression: localized copies (/en/, /ru/) must anchor assets at the
 * deployment base exactly once.
 *
 * Deployed bug (2026-12-15): the localized-page generator prepended the
 * Vite base to paths Vite had already prefixed, so /en/ and /ru/ loaded
 * JS/CSS from /cosmic-billiards/cosmic-billiards/assets/... (404) while
 * the root page worked. A local build hides it because the local base is
 * "/", where prepending is a no-op. This test therefore builds a copy of
 * the project with GITHUB_REPOSITORY set (the GitHub Pages base) and
 * checks the emitted HTML of all three pages.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath(new URL('../', import.meta.url));
const BASE = '/cosmic-billiards';

function rootAbsoluteRefs(html) {
  return [...html.matchAll(/(?:href|src)="(\/[^"]*)"/g)]
    .map((m) => m[1])
    .filter((url) => !url.startsWith('//'));
}

test('GitHub Pages build: /, /en/, /ru/ reference assets under the base exactly once', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cosmic-billiards-build-'));
  try {
    for (const file of ['index.html', 'sw.js', 'vite.config.js', 'package.json']) {
      cpSync(join(rootDir, file), join(tmp, file));
    }
    for (const dir of ['src', 'public']) {
      cpSync(join(rootDir, dir), join(tmp, dir), { recursive: true });
    }
    symlinkSync(join(rootDir, 'node_modules'), join(tmp, 'node_modules'), 'dir');

    const env = { ...process.env, GITHUB_REPOSITORY: 'ecomsys/cosmic-billiards' };
    delete env.VITE_BASE;
    delete env.SITE_ORIGIN;
    execFileSync(
      process.execPath,
      [join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'],
      { cwd: tmp, env, encoding: 'utf8', timeout: 120000 },
    );

    const pages = {
      root: readFileSync(join(tmp, 'dist', 'index.html'), 'utf8'),
      en: readFileSync(join(tmp, 'dist', 'en', 'index.html'), 'utf8'),
      ru: readFileSync(join(tmp, 'dist', 'ru', 'index.html'), 'utf8'),
    };
    const refsByPage = Object.fromEntries(
      Object.entries(pages).map(([name, html]) => [name, rootAbsoluteRefs(html)]),
    );

    for (const [name, refs] of Object.entries(refsByPage)) {
      assert.ok(refs.length > 0, `${name}: no root-absolute asset refs found`);
      for (const ref of refs) {
        assert.ok(
          !ref.includes(`${BASE}${BASE}/`),
          `${name}: doubled base in ${ref}`,
        );
        assert.ok(
          ref.startsWith(`${BASE}/`),
          `${name}: ref ${ref} is not anchored at ${BASE}/`,
        );
        assert.ok(
          existsSync(join(tmp, 'dist', ref.slice(BASE.length))),
          `${name}: ${ref} has no file in dist`,
        );
      }
      assert.ok(
        refs.some((r) => /\/assets\/index-[^/]+\.js$/.test(r)),
        `${name}: JS entry missing from refs`,
      );
      assert.ok(
        refs.some((r) => /\/assets\/index-[^/]+\.css$/.test(r)),
        `${name}: CSS entry missing from refs`,
      );
    }

    const sorted = (refs) => [...new Set(refs)].sort().join('\n');
    assert.equal(sorted(refsByPage.en), sorted(refsByPage.root), '/en/ refs differ from /');
    assert.equal(sorted(refsByPage.ru), sorted(refsByPage.root), '/ru/ refs differ from /');

    // The service worker shipped by this build: fresh cache version and a
    // precache with no doubled base and no missing files.
    const sw = readFileSync(join(tmp, 'dist', 'sw.js'), 'utf8');
    const version = sw.match(/const CACHE_VERSION = '([^']+)'/)?.[1];
    assert.ok(version, 'CACHE_VERSION not found in built sw.js');
    assert.notEqual(version, 'v9', 'cache version must move past the broken v9 build');
    const precache = [...sw.matchAll(/"(\/[^"]*)"/g)].map((m) => m[1]);
    assert.ok(precache.length > 0, 'empty precache in built sw.js');
    for (const url of precache) {
      assert.ok(!url.includes(`${BASE}${BASE}/`), `precache doubled base: ${url}`);
      assert.ok(
        existsSync(join(tmp, 'dist', url.slice(BASE.length))),
        `precache entry ${url} has no file in dist`,
      );
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
