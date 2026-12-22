// Looking a book up and showing what was found. Used by Tambah and Scan; saving arrives in Langkah 04.
import { h, mount } from '../dom.js';
import { lookupIsbn, searchTitle } from '../booksource.js';
import { download } from '../covers.js';
import { logError } from '../errorlog.js';

export const SOURCE_NAME = { openlibrary: 'Open Library', googlebooks: 'Google Books', manual: 'diisi sendiri' };
const OUTCOME = { empty: 'tidak ada', GOOGLE_KEY_INVALID: 'menolak key', NETWORK_OFFLINE: 'tidak terhubung', NETWORK_TIMEOUT: 'terlalu lama menjawab', RATE_LIMITED: 'membatasi permintaan' };
export const outcome = result => OUTCOME[result] || 'sedang bermasalah';

/** Cover of a draft that is not saved yet. A box in the theme's colour stays when there is no picture. */
function draftCover(draft, signal, urls) {
  const box = h('div', { class: 'cover' });
  const put = src => { const img = h('img', { src, alt: '', referrerpolicy: 'no-referrer' }); img.addEventListener('error', () => img.remove()); box.append(img); };
  if (draft.coverUrl && draft.source === 'googlebooks') put(draft.coverUrl);      // display only: Google does not allow downloading
  else if (draft.coverUrl) download(draft.coverUrl, { signal }).then(c => { if (c && !signal.aborted) { urls.push(URL.createObjectURL(c.blob)); put(urls.at(-1)); } }, () => { /* the book matters, not its picture */ });
  return box;
}

function bookCard(draft, signal, urls) {
  const facts = [draft.publisher, draft.year, draft.totalPages && `${draft.pagesEstimated ? '±' : ''}${draft.totalPages} halaman`].filter(Boolean).join(', ');
  return h('article', { class: 'found' }, draftCover(draft, signal, urls), h('div', null,
    h('h3', null, draft.title),
    draft.subtitle && h('p', null, draft.subtitle),
    h('p', null, draft.authors.join(', ') || 'Penulis tidak tercantum'),
    facts && h('p', { class: 'mute' }, facts),
    !draft.totalPages && h('p', { class: 'mute' }, 'Jumlah halaman tidak tercantum'),
    h('p', { class: 'mute' }, `Dari ${SOURCE_NAME[draft.source]}`)));
}

/** A result area. `isbn()` and `title()` replace whatever it shows; `dispose()` cancels and frees pictures. */
export function finder() {
  const el = h('div', { class: 'stack', role: 'status' });
  let ctrl = null;
  const urls = [];
  const stop = () => { ctrl?.abort(); urls.splice(0).forEach(u => URL.revokeObjectURL(u)); };

  async function ask(work, show) {
    stop();
    const { signal } = ctrl = new AbortController();
    mount(el, h('p', { class: 'mute' }, 'Mencari…'));
    try {
      const got = await work(signal);
      if (!signal.aborted) mount(el, show(got, signal));
    } catch (err) {
      if (signal.aborted) return;
      if (err.code !== 'ISBN_NOT_FOUND') logError(err, { where: 'find' });
      const tried = err.details?.tried ?? [];
      mount(el, h('p', { class: 'scan-status' }, err.message), tried.length ? h('p', { class: 'mute' }, `Dicari di: ${tried.map(t => `${SOURCE_NAME[t.source]} (${outcome(t.result)})`).join(', ')}.`) : null);
    }
  }
  return {
    el,
    isbn: isbn13 => ask(signal => lookupIsbn(isbn13, { signal }), ({ draft }, signal) => bookCard(draft, signal, urls)),
    title: q => ask(signal => searchTitle(q, { signal }), (page, signal) => (page.items.length
      ? [h('p', { class: 'mute' }, `${page.total} hasil dari ${SOURCE_NAME[page.source]}`), page.items.slice(0, 8).map(d => bookCard(d, signal, urls))]
      : h('p', { class: 'scan-status' }, 'Tidak ada judul yang cocok.'))),
    dispose: stop,
  };
}
