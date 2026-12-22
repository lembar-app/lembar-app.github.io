// Installing, updating and offline readiness (N2, N3; docs/design/07 K19). The worker itself is sw.js.
// Pattern from Cinescope 2.2.1.
const listeners = new Set();
let reg = null;
let prompt = null;          // the browser's install question, kept until the reader asks for it
let asked = false;          // reload only for an update the reader asked for

export const isInstalled = () => matchMedia('(display-mode: standalone)').matches;
/** @returns {{ worker: 'none'|'off'|'pending'|'ready', update: boolean, canInstall: boolean, installed: boolean }} */
export const state = () => ({
  worker: !('serviceWorker' in navigator) ? 'none' : !wanted() ? 'off' : reg?.active ? 'ready' : 'pending',
  update: Boolean(reg?.waiting && reg.active), canInstall: Boolean(prompt), installed: isInstalled(),
});
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const emit = () => { for (const fn of listeners) { try { fn(); } catch { /* a view's error must not stop an update */ } } };

/** Off on the local server, where it would hide edits. ?sw=1 turns it on there, ?sw=0 turns it off again. */
function wanted() {
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) return true;
  try {
    const q = new URLSearchParams(location.search).get('sw');
    if (q === '1') localStorage.setItem('lembar.sw', '1');
    if (q === '0') localStorage.removeItem('lembar.sw');
    return localStorage.getItem('lembar.sw') === '1';
  } catch { return false; }
}

/** Resolves once a worker that is being installed is done, whichever way it ends. */
const settled = worker => new Promise(done => {
  const check = () => { if (worker.state !== 'installing') done(); };
  worker.addEventListener('statechange', check);
  check();
});
const watch = worker => worker?.addEventListener('statechange', emit);

export async function start() {
  addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); prompt = ev; emit(); });
  addEventListener('appinstalled', () => { prompt = null; navigator.storage?.persist?.().catch(() => {}); emit(); });
  if (!('serviceWorker' in navigator)) return;
  if (!wanted()) {
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    for (const name of await caches.keys()) if (name.startsWith('lembar-')) await caches.delete(name);
    return;
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked) { asked = false; location.reload(); } });
  // Without updateViaCache the file list could come from the browser's cache and hide a release.
  reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
  reg.addEventListener('updatefound', () => watch(reg.installing));
  [reg.installing, reg.waiting].forEach(watch);
  emit();
  let last = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - last > 3_600_000) { last = Date.now(); reg.update().catch(() => {}); }
  });
}

/** Look for a new version now. True when one is ready. Throws without internet, or when its files are not all there yet. */
export async function checkForUpdate() {
  await reg.update();
  const worker = reg.installing;
  if (worker) await settled(worker);
  if (worker?.state === 'redundant') throw new Error('versi baru belum lengkap di server');
  emit();
  return state().update;
}

/** The reader tapped Muat ulang: the waiting version takes over and the page reloads. */
export function applyUpdate() {
  asked = true;
  reg?.waiting ? reg.waiting.postMessage('SKIP_WAITING') : location.reload();
}

/** Show the browser's install question. True when accepted. */
export async function install() {
  const ev = prompt;
  if (!ev) return false;
  prompt = null;
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  emit();
  return outcome === 'accepted';
}
