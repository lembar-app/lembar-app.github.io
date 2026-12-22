// #/tambah/scan: live camera until an ISBN is read, then the book is looked up.
import { h, mount } from '../dom.js';
import { start } from '../scanner.js';
import { logError } from '../errorlog.js';
import { searchForm } from './add.js';
import { finder } from './find.js';

export function scanView() {
  let ctrl = null;
  const found = finder({ replace: true });      // Back from the form must not switch the camera on again
  const video = h('video', { playsinline: true, muted: true, 'aria-label': 'Gambar dari kamera' });
  video.muted = true;        // the attribute alone does not mute a video made by script
  const frame = h('div', { class: 'cam' }, video, h('div', { class: 'aim', 'aria-hidden': 'true' }));
  const status = h('p', { class: 'scan-status', role: 'status' });
  const actions = h('div', { class: 'stack' });
  const again = label => h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: run }, label);
  const off = () => { ctrl?.abort(); frame.hidden = true; };

  async function run() {
    ctrl?.abort();
    const mine = ctrl = new AbortController();
    found.dispose();
    mount(found.el);
    mount(actions);
    frame.hidden = false;
    frame.classList.remove('is-live');
    status.textContent = 'Membuka kamera…';
    try {
      const got = await start(video, {
        signal: mine.signal,
        onReady: () => { frame.classList.add('is-live'); status.textContent = 'Arahkan ke barcode di sampul belakang.'; },
        onOther: () => { status.textContent = 'Barcode ini bukan ISBN. Cari yang diawali 978 atau 979.'; },
      });
      frame.hidden = true;
      navigator.vibrate?.(60);
      status.textContent = `ISBN ${got.isbn13}`;
      mount(actions, again('Scan buku lain'));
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
    off();
    status.textContent = 'Kamera dimatikan karena app ditinggalkan.';
    mount(actions, again('Lanjutkan scan'));
  };
  document.addEventListener('visibilitychange', onHide);

  run();
  return {
    title: 'Scan ISBN',
    back: true,
    body: h('div', null, frame, h('div', { class: 'pad stack stack-l' },
      h('div', { class: 'stack' }, status, found.el, actions),
      searchForm({ label: 'Ketik ISBN', button: 'Cari ISBN', onIsbn: isbn => { off(); status.textContent = `ISBN ${isbn}`; mount(actions, again('Scan buku lain')); found.isbn(isbn); } }))),
    dispose() { ctrl?.abort(); found.dispose(); document.removeEventListener('visibilitychange', onHide); },
  };
}
