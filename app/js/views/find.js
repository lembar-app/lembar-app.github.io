// Looking a book up. An ISBN leads to the form (filled in or empty); a title gives a list to choose from.
import { h, mount } from '../dom.js';
import { lookupIsbn, searchTitle } from '../booksource.js';
import { emptyDraft } from '../logic/sources.js';
import { findByIsbn } from '../library.js';
import { download } from '../covers.js';
import { setDraft } from '../drafts.js';
import { go, href } from '../router.js';
import { logError } from '../errorlog.js';
import { picture } from './parts.js';

export const SOURCE_NAME = { openlibrary: 'Open Library', googlebooks: 'Google Books', manual: 'diisi sendiri' };
const OUTCOME = { empty: 'tidak ada', GOOGLE_KEY_INVALID: 'menolak key', NETWORK_OFFLINE: 'tidak terhubung', NETWORK_TIMEOUT: 'terlalu lama menjawab', RATE_LIMITED: 'membatasi permintaan' };
const outcome = result => OUTCOME[result] || 'sedang bermasalah';

/** Address to show for a draft's cover: Google's own, or a downloaded Open Library picture (freed by the caller). */
export async function draftPicture(draft, signal) {
  if (!draft.coverUrl) return null;
  if (draft.source === 'googlebooks') return draft.coverUrl;
  const c = await download(draft.coverUrl, { signal }).catch(() => null);      // the book matters, not its picture
  return c && !signal.aborted ? URL.createObjectURL(c.blob) : null;
}

/** A result area that replaces what it shows; `dispose()` cancels and frees pictures. */
export function finder({ replace = false } = {}) {
  const el = h('div', { class: 'stack', role: 'status' });
  let ctrl = null;
  const urls = [];
  const stop = () => { ctrl?.abort(); urls.splice(0).forEach(u => URL.revokeObjectURL(u)); };
  const toForm = (draft, origin) => { setDraft(draft, origin); go('manual', {}, { replace }); };

  async function ask(work, retry, isbn13 = null) {
    stop();
    const { signal } = ctrl = new AbortController();
    mount(el, h('p', { class: 'mute' }, 'Mencari…'));
    try { await work(signal); } catch (err) {
      if (signal.aborted) return;
      logError(err, { where: 'find' });
      const tried = err.details?.tried ?? [];
      mount(el, h('p', { class: 'scan-status' }, err.message),
        tried.length ? h('p', { class: 'mute' }, `Dicari di: ${tried.map(t => `${SOURCE_NAME[t.source]} (${outcome(t.result)})`).join(', ')}.`) : null,
        h('button', { class: 'btn btn-wide', type: 'button', onclick: () => toForm(emptyDraft(isbn13), 'manual') }, 'Isi sendiri'),
        h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: retry }, 'Coba lagi'));
    }
  }

  function isbn(isbn13) {
    return ask(async signal => {
      const twin = await findByIsbn(isbn13);
      if (signal.aborted) return;
      if (twin) {
        mount(el, h('p', { class: 'scan-status' }, 'Buku ini sudah ada di rakmu.'), h('p', null, twin.title), h('a', { class: 'btn btn-wide', href: href('book', { bookId: twin.id }) }, 'Buka buku'));
        return;
      }
      try {
        const { draft } = await lookupIsbn(isbn13, { signal });
        if (!signal.aborted) toForm(draft, 'found');
      } catch (err) {
        if (err.code !== 'ISBN_NOT_FOUND') throw err;
        if (!signal.aborted) toForm(emptyDraft(isbn13), 'missing');
      }
    }, () => isbn(isbn13), isbn13);
  }

  /** @param {(draft: object, signal: AbortSignal) => any} onPick called with the chosen result */
  function title(q, onPick) {
    return ask(async signal => {
      const page = await searchTitle(q, { signal });
      if (signal.aborted) return;
      if (!page.items.length) { mount(el, h('p', { class: 'scan-status' }, 'Tidak ada judul yang cocok.')); return; }
      mount(el, h('p', { class: 'mute' }, `${page.total} hasil dari ${SOURCE_NAME[page.source]}`), h('div', { class: 'list' }, page.items.slice(0, 10).map(draft => {
        const box = picture(draft);
        draftPicture(draft, signal).then(src => { if (!src) return; if (src.startsWith('blob:')) urls.push(src); box.replaceWith(picture(draft, src)); });
        const facts = [draft.publisher, draft.year, draft.totalPages && `${draft.pagesEstimated ? '±' : ''}${draft.totalPages} halaman`].filter(Boolean).join(', ');
        return h('button', { class: 'item', type: 'button', onclick: () => onPick(draft, signal) }, box, h('span', null, h('b', null, draft.title), h('span', null, draft.authors.join(', ') || 'Penulis tidak tercantum'), facts && h('span', { class: 'mute' }, facts)));
      })));
    }, () => title(q, onPick));
  }

  /** Choose a title result: when its edition has an ISBN, that edition's own data is better than the search summary. */
  async function pick(draft) {
    stop();
    const { signal } = ctrl = new AbortController();
    mount(el, h('p', { class: 'mute' }, 'Mengambil data buku…'));
    const twin = draft.isbn13 && await findByIsbn(draft.isbn13);
    if (twin) { isbn(draft.isbn13); return; }
    const exact = draft.isbn13 ? await lookupIsbn(draft.isbn13, { signal, sources: [draft.source] }).then(r => r.draft, () => null) : null;
    if (signal.aborted) return;
    toForm(exact ? { ...exact, coverUrl: exact.coverUrl ?? draft.coverUrl, totalPages: exact.totalPages ?? draft.totalPages, pagesEstimated: !exact.totalPages && draft.pagesEstimated } : draft, 'found');
  }
  return { el, isbn, title, pick, dispose: stop };
}
