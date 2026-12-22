// Dependency-free static server for local development. Serves app/ on 127.0.0.1 only.
// Usage: node scripts/dev-server.mjs [port] [--as 9.9.9]
// --as serves the same app under another version number, to try the "Versi baru" notice.
// Copied from Cinescope 2.2.1.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildManifest, MANIFEST } from './gen-sw-manifest.mjs';

const ROOT = resolve(fileURLToPath(new URL('../app/', import.meta.url)));
const TESTS = resolve(fileURLToPath(new URL('../tests/browser/', import.meta.url)));
const PORT = Number(process.argv[2] || process.env.PORT || 5174);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const as = process.argv.indexOf('--as');
const VERSION_JS = as > 0 ? (await readFile(join(ROOT, 'version.js'), 'utf8')).replace(/'[\d.]+'/, `'${process.argv[as + 1]}'`) : null;
/** Files made on the spot: the list always fits the files as they are now, without running the generator. */
const made = async path => {
  if (path === `/${MANIFEST}`) return buildManifest(VERSION_JS ? { 'version.js': VERSION_JS } : {});
  return path === '/version.js' ? VERSION_JS : null;
};

createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    // Browser-only checks live outside app/, so they are never released.
    const [root, path] = urlPath.startsWith('/__tests/') ? [TESTS, urlPath.slice(9)] : [ROOT, urlPath];
    let file = normalize(join(root, path));
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, 'index.html');
    const body = await made(urlPath) ?? await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Lembar dev server: http://localhost:${PORT}/  (folder: ${ROOT})`);
});
