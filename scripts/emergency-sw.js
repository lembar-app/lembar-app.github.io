// Emergency service worker (docs/design/10, "Rollback"). Not part of the app.
// When a released sw.js keeps installed apps on a broken version: copy this file over app/sw.js, run npm run gen:sw,
// raise APP_VERSION and release. It takes over at once, removes Lembar's file caches, unregisters itself and reloads
// the open pages from the server. The database is not touched, so no notes are lost.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil((async () => {
  const old = (await caches.keys()).filter(name => name.startsWith('lembar-'));
  for (const name of old) await caches.delete(name);
  await self.clients.claim();
  await self.registration.unregister();
  // The reloaded page registers this file again. By then there is no cache left, so it does not reload a second time.
  if (old.length) for (const page of await self.clients.matchAll({ type: 'window' })) await page.navigate(page.url).catch(() => {});
})()));
