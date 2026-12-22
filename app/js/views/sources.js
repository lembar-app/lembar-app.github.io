// Pengaturan → Google Books key.
import { h, mount } from '../dom.js';
import { googleKey, setGoogleKey, testGoogleKey } from '../booksource.js';

const link = (url, label) => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, label);

export function googlePanel() {
  const el = h('section', { class: 'stack' });
  function draw(note = '') {
    const status = h('p', { class: 'field-msg', role: 'status' }, note);
    if (googleKey()) {
      mount(el, h('h2', null, 'Google Books'), h('p', null, 'Key tersimpan di perangkat ini. Google Books dicari bila Open Library tidak punya bukunya.'), status,
        h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => { setGoogleKey(null); draw('Key dihapus dari perangkat ini.'); } }, 'Hapus key'));
      return;
    }
    const input = h('input', { id: 'gkey', type: 'password', autocomplete: 'off', spellcheck: 'false', maxlength: '100' });
    const button = h('button', { class: 'btn btn-line btn-wide', type: 'submit' }, 'Uji dan simpan key');
    mount(el, h('h2', null, 'Google Books'),
      h('p', null, 'Opsional. Dengan key milikmu, buku yang tidak ada di Open Library dicari juga di Google Books. ISBN dan kata pencarian lalu ikut terkirim ke Google.'),
      h('details', null, h('summary', null, 'Cara membuat key'), h('ol', null,
        h('li', null, 'Buka ', link('https://console.cloud.google.com/projectcreate', 'Google Cloud Console'), ' dan buat proyek baru. Penagihan tidak perlu diaktifkan.'),
        h('li', null, 'Aktifkan ', link('https://console.cloud.google.com/apis/library/books.googleapis.com', 'Books API'), '.'),
        h('li', null, 'Di ', link('https://console.cloud.google.com/apis/credentials', 'Credentials'), ', pilih Create credentials, lalu API key.'),
        h('li', null, 'Pada API restrictions, pilih Books API saja.'),
        h('li', null, 'Pada Application restrictions, pilih Websites, lalu tambahkan ', h('b', null, `${location.origin}/*`), location.hostname === 'localhost' ? [' dan ', h('b', null, 'https://lembar-app.github.io/*')] : null, '.'))),
      h('form', { class: 'stack', onsubmit: async ev => {
        ev.preventDefault();
        const key = input.value.trim();
        if (!key) { input.focus(); return; }
        button.disabled = true;
        status.textContent = 'Menguji key…';
        try { await testGoogleKey(key); setGoogleKey(key); draw('Key diterima Google dan disimpan.'); } catch (err) { status.textContent = err.message; button.disabled = false; }
      } }, h('label', { for: 'gkey' }, 'Key Google Books'), input, status, button));
  }
  draw();
  return el;
}
