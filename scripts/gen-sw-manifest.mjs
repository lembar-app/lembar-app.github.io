// Writes app/sw-manifest.js: every app file the service worker stores, with a hash of its content.
// Usage: node scripts/gen-sw-manifest.mjs [--check]   (--check only compares, exit 1 when out of date)
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../app/', import.meta.url));
export const MANIFEST = 'sw-manifest.js';
// index.html is stored under "./". The barcode library is stored when it is first used.
const skip = path => ['sw.js', MANIFEST, 'fonts/LICENSE.txt'].includes(path) || path.startsWith('vendor/');
const hash = data => createHash('sha256').update(data).digest('hex').slice(0, 16);

async function paths(dir = '') {
  const found = await Promise.all((await readdir(join(ROOT, dir), { withFileTypes: true })).map(e => (e.isDirectory() ? paths(`${dir}${e.name}/`) : [`${dir}${e.name}`])));
  return found.flat();
}

/** @param {Record<string, string|Buffer>} [replaced] content to use instead of a file's own (the dev server's --as) */
export async function buildManifest(replaced = {}) {
  const files = {};
  for (const path of (await paths()).filter(p => !skip(p)).sort()) files[path === 'index.html' ? './' : path] = hash(replaced[path] ?? await readFile(join(ROOT, path)));
  // The build name changes with any file, sw.js included, so an update is never missed because a version number was forgotten.
  const build = hash(JSON.stringify(files) + await readFile(join(ROOT, 'sw.js'), 'utf8')).slice(0, 12);
  return `// Made by scripts/gen-sw-manifest.mjs. Do not edit.\nself.LEMBAR = ${JSON.stringify({ build, files }, null, 1)};\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const next = await buildManifest();
  const file = join(ROOT, MANIFEST);
  const same = await readFile(file, 'utf8').catch(() => '') === next;
  if (process.argv.includes('--check')) {
    console.log(same ? 'LULUS: daftar file service worker sesuai.' : 'GAGAL: jalankan node scripts/gen-sw-manifest.mjs');
    process.exit(same ? 0 : 1);
  }
  if (!same) await writeFile(file, next);
  console.log(same ? 'Tidak ada perubahan.' : `Ditulis: app/${MANIFEST}`);
}
