// Pengaturan → Google Books key, and the temporary source comparison of Langkah 03.
import { h, mount } from '../dom.js';
import { googleKey, setGoogleKey, testGoogleKey, lookupIsbn, available } from '../booksource.js';
import { normalize } from '../logic/isbn.js';
import { SOURCE_NAME, outcome } from './find.js';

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

/** Temporary (Langkah 03): which source knows the user's own books. Removed in Langkah 04. */
export function comparePanel() {
  const scanned = () => { try { return JSON.parse(localStorage.getItem('lembar.scanTest') || '[]').map(i => i.isbn); } catch { return []; } };
  const input = h('textarea', { id: 'isbns', rows: '6', spellcheck: 'false' }, [...new Set(scanned())].join('\n'));
  const status = h('p', { class: 'mute', role: 'status' });
  const list = h('ul', { class: 'log' });
  const button = h('button', { class: 'btn btn-wide', type: 'button', onclick: run }, 'Bandingkan sumber');
  const copy = h('button', { class: 'btn btn-line btn-wide', type: 'button', hidden: true }, 'Salin hasil');

  async function check(isbn, source) {
    try {
      const { draft: d } = await lookupIsbn(isbn, { sources: [source] });
      return { ok: true, title: d.title, text: [d.authors.length && 'penulis', d.totalPages && 'halaman', d.coverUrl && 'cover'].filter(Boolean).join(', ') || 'judul saja' };
    } catch (err) { return { ok: false, text: outcome(err.code === 'ISBN_NOT_FOUND' ? 'empty' : err.code) }; }
  }
  async function run() {
    const isbns = [...new Set(input.value.split(/[\n,;\t]+/).map(normalize).filter(Boolean))].slice(0, 100);
    if (!isbns.length) { status.textContent = 'Belum ada ISBN yang valid.'; return; }
    button.disabled = copy.hidden = true;
    mount(list);
    const sources = available();
    const hits = Object.fromEntries(sources.map(s => [s, 0]));
    let any = 0;
    const lines = [];
    for (const [i, isbn] of isbns.entries()) {
      status.textContent = `Memeriksa ${i + 1} dari ${isbns.length}…`;
      const got = await Promise.all(sources.map(s => check(isbn, s)));
      got.forEach((g, k) => { if (g.ok) hits[sources[k]]++; });
      if (got.some(g => g.ok)) any++;
      const parts = got.map((g, k) => `${SOURCE_NAME[sources[k]]}: ${g.text}`);
      const title = got.find(g => g.ok)?.title ?? '';
      lines.push([isbn, title, ...parts].join('\t'));
      list.append(h('li', null, h('b', null, isbn, title && ` ${title}`), h('span', { class: 'mute' }, parts.join('; '))));
    }
    const sum = `${sources.map(s => `${SOURCE_NAME[s]} ${hits[s]}`).join(', ')}, salah satunya ${any}, dari ${isbns.length} buku.`;
    status.textContent = sum;
    copy.textContent = 'Salin hasil';
    copy.onclick = () => navigator.clipboard.writeText([sum, ...lines].join('\n')).then(() => { copy.textContent = 'Tersalin'; }, () => { copy.textContent = 'Gagal menyalin'; });
    button.disabled = copy.hidden = false;
  }
  return h('section', { class: 'stack' }, h('h2', null, 'Bandingkan sumber'), h('label', { for: 'isbns' }, 'ISBN, satu per baris'), input, button, status, list, copy);
}
