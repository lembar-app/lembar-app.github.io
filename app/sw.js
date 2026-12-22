// Service worker: keeps the app's own files, so Lembar opens without internet (docs/design/03, 06, 07 K19, 08 S15).
// - App files are stored per build and served from there first. A new build waits until the reader taps Muat ulang,
//   so nobody is reloaded in the middle of typing.
// - Every file is compared with its hash in sw-manifest.js. While a release is still spreading over the servers a new
//   list can meet an old file; then the install fails as a whole, the current build stays, and the browser tries again.
// - Requests to other sites are not touched. IndexedDB is never touched, so an update cannot lose data.
// Pattern from Cinescope 2.2.1.
importScripts('./sw-manifest.js');

const { build, files } = self.LEMBAR;
const APP_CACHE = `lembar-app-${build}`;
const VENDOR_CACHE = 'lembar-vendor';      // the barcode library: big, rarely needed, kept after its first use
const SCOPE = new URL('./', self.location).pathname;

async function hashOf(res) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', await res.arrayBuffer()));
  return [...bytes.slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function install() {
  const cache = await caches.open(APP_CACHE);
  try {
    await Promise.all(Object.entries(files).map(async ([path, hash]) => {
      const res = await fetch(new Request(path, { cache: 'reload' }));
      if (!res.ok || await hashOf(res.clone()) !== hash) throw new Error(`${path}: ${res.status}, isi tidak sesuai`);
      await cache.put(path, res);
    }));
  } catch (err) { await caches.delete(APP_CACHE); throw err; }
}

async function activate() {
  for (const name of await caches.keys()) if (name.startsWith('lembar-') && name !== APP_CACHE && name !== VENDOR_CACHE) await caches.delete(name);
  await self.clients.claim();
}

async function answer(request, path) {
  const hit = await (await caches.open(APP_CACHE)).match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true });
  if (hit) return hit;
  if (!path.startsWith('vendor/')) return fetch(request);
  const vendor = await caches.open(VENDOR_CACHE);
  const kept = await vendor.match(request);
  if (kept) return kept;
  const res = await fetch(request);
  if (res.ok) await vendor.put(request, res.clone());
  return res;
}

self.addEventListener('install', event => event.waitUntil(install()));
self.addEventListener('activate', event => event.waitUntil(activate()));
self.addEventListener('message', event => { if (event.data === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE)) return;
  const path = url.pathname.slice(SCOPE.length);
  if (request.mode === 'navigate' && path && path !== 'index.html') return;      // the app has one page; its routes live after the #
  event.respondWith(answer(request, path));
});
