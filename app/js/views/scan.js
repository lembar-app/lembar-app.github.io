// #/tambah/scan: live camera until an ISBN is read.
// The test log at the bottom is temporary (Langkah 01): it goes when saving a book exists (Langkah 04).
import { h, mount } from '../dom.js';
import { start, hasNative } from '../scanner.js';
import { logError } from '../errorlog.js';
import { APP_VERSION } from '../../version.js';
import { isbnForm } from './add.js';
import { finder } from './find.js';

const LOG_KEY = 'lembar.scanTest';
const ENGINE = { native: 'bawaan browser', zxing: 'cadangan' };
const readLog = () => { try { const v = JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const writeLog = v => { try { localStorage.setItem(LOG_KEY, JSON.stringify(v.slice(-100))); } catch { /* private mode */ } };
const seconds = ms => `${(ms / 1000).toFixed(1).replace('.', ',')} detik`;

export function scanView() {
  let ctrl = null;
  let engine = 'auto';
  const found = finder();
  let shown = '';            // what the last run used, for the log
  const video = h('video', { playsinline: true, muted: true, 'aria-label': 'Gambar dari kamera' });
  video.muted = true;        // the attribute alone does not mute a video made by script
  const frame = h('div', { class: 'cam' }, video, h('div', { class: 'aim', 'aria-hidden': 'true' }));
  const status = h('p', { class: 'scan-status', role: 'status' });
  const actions = h('div', { class: 'stack' });
  const log = h('div', { class: 'stack' });
  const again = label => h('button', { class: 'btn btn-wide', type: 'button', onclick: run }, label);

  function drawLog() {
    const items = readLog();
    mount(log,
      h('h2', null, 'Catatan uji'),
      items.length ? h('ol', { class: 'log' }, items.map(i => h('li', null, h('b', null, i.isbn), h('span', { class: 'mute' }, i.ms == null ? 'diketik' : `${seconds(i.ms)}, ${ENGINE[i.engine]}`)))) : h('p', { class: 'mute' }, 'Setiap ISBN yang terbaca tercatat di sini, supaya hasilnya bisa disalin dan dikirim.'),
      items.length ? h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: copy }, 'Salin catatan uji') : null,
      items.length ? h('button', { class: 'link', type: 'button', onclick: () => { writeLog([]); drawLog(); } }, 'Kosongkan catatan') : null);
  }

  async function copy(ev) {
    const btn = ev.currentTarget;
    const text = [`Lembar ${APP_VERSION}, ${navigator.userAgent}`, `Kamera: ${shown || '-'}; pembaca bawaan: ${await hasNative() ? 'ada' : 'tidak ada'}`,
      ...readLog().map(i => `${i.isbn}\t${i.ms == null ? 'diketik' : `${i.ms} ms`}\t${i.engine || ''}`)].join('\n');
    try { await navigator.clipboard.writeText(text); btn.textContent = 'Tersalin'; }
    catch { btn.replaceWith(h('textarea', { readonly: true, rows: '6', 'aria-label': 'Catatan uji' }, text)); }
  }

  function save(item) { writeLog([...readLog(), item]); drawLog(); }

  async function run() {
    ctrl?.abort();
    const mine = ctrl = new AbortController();
    frame.hidden = false;
    frame.classList.remove('is-live');
    found.dispose();
    mount(found.el);
    status.textContent = 'Membuka kamera…';
    mount(actions);
    try {
      const got = await start(video, {
        signal: mine.signal, engine,
        onReady: i => {
          frame.classList.add('is-live');
          shown = `${i.width}×${i.height}`;
          status.textContent = 'Arahkan ke barcode di sampul belakang.';
          mount(actions, h('p', { class: 'mute' }, `Pembaca: ${ENGINE[i.engine]}, kamera ${shown}`));
        },
        onOther: () => { status.textContent = 'Barcode ini bukan ISBN. Cari yang diawali 978 atau 979.'; },
      });
      frame.hidden = true;
      navigator.vibrate?.(60);
      status.textContent = `ISBN ${got.isbn13} terbaca dalam ${seconds(got.ms)}.`;
      mount(actions, again('Scan buku berikutnya'));
      save({ isbn: got.isbn13, ms: got.ms, engine: got.engine });
      found.isbn(got.isbn13);
    } catch (err) {
      if (mine !== ctrl || err?.name === 'AbortError') return;    // left the page, hidden, or restarted
      frame.hidden = true;
      logError(err, { where: 'scan' });
      status.textContent = err.message;
      mount(actions, again('Coba lagi'));
    }
  }

  // S8: the camera goes off when the app is not on screen.
  const onHide = () => {
    if (document.visibilityState !== 'hidden' || !ctrl || frame.hidden) return;
    ctrl.abort();
    frame.hidden = true;
    status.textContent = 'Kamera dimatikan karena app ditinggalkan.';
    mount(actions, again('Lanjutkan scan'));
  };
  document.addEventListener('visibilitychange', onHide);

  const other = h('label', { class: 'check' },
    h('input', { type: 'checkbox', id: 'engine', onchange: ev => { engine = ev.target.checked ? 'zxing' : 'auto'; run(); } }),
    'Uji pembaca cadangan');
  hasNative().then(yes => { other.hidden = !yes; });

  drawLog();
  run();
  return {
    title: 'Scan ISBN',
    back: true,
    body: h('div', null, frame, h('div', { class: 'pad stack stack-l' },
      h('div', { class: 'stack' }, status, found.el, actions),
      isbnForm(isbn => { save({ isbn, ms: null }); found.isbn(isbn); }),
      log, other)),
    dispose() { ctrl?.abort(); found.dispose(); document.removeEventListener('visibilitychange', onHide); },
  };
}
