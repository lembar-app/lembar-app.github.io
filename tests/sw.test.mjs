import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildManifest } from '../scripts/gen-sw-manifest.mjs';

const app = f => new URL(`../app/${f}`, import.meta.url);

test('sw-manifest.js fits the app files (run: npm run gen:sw)', async () => {
  assert.equal(await readFile(app('sw-manifest.js'), 'utf8'), await buildManifest());
});

test('the list holds what the app needs to open offline, and nothing about itself', async () => {
  const self = {};
  new Function('self', await buildManifest())(self);
  const { build, files } = self.LEMBAR;
  assert.match(build, /^[0-9a-f]{12}$/);
  for (const f of ['./', 'manifest.webmanifest', 'version.js', 'css/app.css', 'js/main.js', 'js/theme.js', 'js/views/home.js', 'fonts/nunito-latin.woff2', 'icons/icon-192.png']) assert.ok(files[f], f);
  for (const f of ['sw.js', 'sw-manifest.js', 'index.html']) assert.ok(!(f in files), f);
  assert.ok(!Object.keys(files).some(f => f.startsWith('vendor/')));
});

test('another version number makes another build', async () => {
  assert.notEqual(await buildManifest({ 'version.js': 'x' }), await buildManifest());
});
