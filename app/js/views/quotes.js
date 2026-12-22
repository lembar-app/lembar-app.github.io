// #/kutipan: every quote. #/kutipan/baru, #/buku/<id>/kutipan/baru and #/kutipan/<id>/ubah: the form (F17).
import { h, mount, icon } from '../dom.js';
import { href, leave } from '../router.js';
import * as lib from '../library.js';
import * as quotes from '../quotes.js';
import { formDraft } from '../drafts.js';
import { numberOrNull } from '../logic/format.js';
import { locationText, QUOTE_MAX, QUOTE_NOTE_MAX } from '../logic/quotes.js';
import { coverSet, edge, field, showErrors, toast, restored } from './parts.js';

const PAGE = 50;
let state = { q: '', pages: 1, scroll: 0 };

/** One quote; `source` adds the book it comes from. */
export function quoteItem(quote, source) {
  const where = locationText(quote.location);
  return h('article', { class: 'quote' }, h('blockquote', null, quote.text), quote.note && h('p', { class: 'note' }, quote.note),
    h('div', { class: 'from' }, source?.cover, h('span', { class: 'mute' }, [source?.title, where].filter(Boolean).join(', ')),
      h('a', { class: 'link', href: href('quoteCard', { quoteId: quote.id }), 'aria-label': `Kartu Story dari kutipan: ${quote.text.slice(0, 60)}` }, 'Kartu'),
      h('a', { class: 'link', href: href('editQuote', { quoteId: quote.id }), 'aria-label': `Ubah kutipan: ${quote.text.slice(0, 60)}` }, 'Ubah')));
}

export function quotesView(_, { from } = {}) {
  if (!['editQuote', 'newQuote', 'quoteCard'].includes(from)) state = { ...state, pages: 1, scroll: 0 };
  const covers = coverSet();
  const body = h('div');
  const list = h('div', { class: 'stack stack-l' });
  let gone = false;
  let run = 0;
  const search = h('input', { type: 'search', placeholder: 'Cari kutipan, judul, atau penulis', 'aria-label': 'Cari kutipan, judul, atau penulis', value: state.q, autocomplete: 'off', oninput: () => { state = { q: search.value, pages: 1, scroll: 0 }; draw().catch(fail); } });
  const page = h('div', { class: 'pad stack stack-l' }, h('div', { class: 'stack' }, h('a', { class: 'btn btn-wide', href: href('newQuote') }, icon('plus'), 'Tambah kutipan'), search), list);

  async function draw() {
    const mine = ++run;
    const [found, { counts }] = await Promise.all([quotes.list({ q: state.q, limit: PAGE * state.pages }), lib.shelfFacets()]);
    if (gone || mine !== run) return;
    covers.clear();
    if (!found.total && !state.q) {
      mount(body, h('div', { class: 'empty' }, edge(0, { tall: true }), h('h2', null, 'Belum ada kutipan'), h('p', null, 'Simpan kalimat yang ingin dibaca lagi, lengkap dengan halamannya.'),
        counts.all ? h('a', { class: 'btn', href: href('newQuote') }, icon('plus'), 'Tambah kutipan') : h('a', { class: 'btn', href: href('add') }, icon('plus'), 'Tambah buku dulu')));
      return;
    }
    if (!page.isConnected) mount(body, page);
    mount(list, found.items.map(({ quote, book }) => quoteItem(quote, { title: book.title, cover: covers.of(book) })),
      !found.total && h('p', null, 'Tidak ada kutipan yang cocok.'),
      found.total > found.items.length && h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => { state.pages++; draw().catch(fail); } }, `Tampilkan lagi (${found.total - found.items.length})`));
  }
  const fail = err => { if (!gone) mount(body, h('p', { class: 'pad' }, err.message)); };
  const first = draw().catch(fail);
  const off = lib.onChange(() => draw().catch(fail));
  return {
    title: 'Kutipan', body,
    shown: () => { const y = state.scroll; first.then(() => { if (!gone && y) scrollTo(0, y); }); },
    dispose() { gone = true; state.scroll = scrollY; off(); covers.dispose(); },
  };
}

/** Add to one book, add to a chosen book, or change: which one follows from the address. */
export function quoteFormView({ bookId, quoteId }, { opener } = {}) {
  const body = h('div', { class: 'pad stack' });
  const draft = formDraft(`quote.${quoteId ?? bookId ?? 'new'}`);

  async function draw() {
    const current = quoteId ? await quotes.get(quoteId) : null;
    const fixed = current?.book ?? (bookId ? (await lib.getBook(bookId)).book : null);
    const views = (await lib.listBooks({ limit: Infinity, sort: 'title' })).items;
    if (!views.length) { mount(body, h('p', null, 'Belum ada buku di rakmu.'), h('a', { class: 'btn', href: href('add') }, 'Tambah buku')); return; }
    const viewOf = id => views.find(v => v.book.id === id);
    const usual = fixed?.id ?? (await lib.listReading())[0]?.book.id ?? views[0].book.id;
    const saved = draft.read();
    const q = current?.quote;
    const start = { bookId: usual, text: q?.text ?? '', value: q?.location?.value ?? '', unit: q?.location?.unit ?? viewOf(usual).current.unit, note: q?.note ?? '', ...saved };
    if (fixed || !viewOf(start.bookId)) start.bookId = usual;

    const select = h('select', { name: 'bookId', id: 'f-bookId', onchange: () => { if (!value.value) unit.value = viewOf(select.value).current.unit; } }, views.map(v => h('option', { value: v.book.id, selected: v.book.id === start.bookId }, v.book.title)));
    const text = field('text', 'Kutipan', { class: 'long', maxlength: String(QUOTE_MAX), placeholder: 'Ketik persis seperti di buku' }, { tag: 'textarea' });
    const location = field('location', 'Letak', { type: 'text', inputmode: 'numeric', maxlength: '5', placeholder: 'opsional', value: start.value });
    const unit = h('select', { name: 'unit', 'aria-label': 'Satuan letak' }, [['page', 'Halaman'], ['percent', 'Persen']].map(([v, name]) => h('option', { value: v, selected: v === start.unit }, name)));
    const note = field('note', 'Catatan pribadi', { maxlength: String(QUOTE_NOTE_MAX), placeholder: 'opsional' }, { tag: 'textarea' });
    const value = location.querySelector('input');
    const [textArea, noteArea] = [text, note].map(f => f.querySelector('textarea'));
    textArea.value = start.text;
    noteArea.value = start.note;

    const general = h('p', { class: 'field-msg', role: 'alert' });
    const button = h('button', { class: 'btn btn-wide', type: 'submit' }, quoteId ? 'Simpan perubahan' : 'Simpan kutipan');
    const done = () => { draft.clear(); opener === 'quotes' || !fixed ? leave('quotes', {}, opener) : leave('book', { bookId: fixed.id }, opener); };
    const form = h('form', { class: 'stack form', novalidate: true, oninput: () => draft.write({ bookId: select.value, text: textArea.value, value: value.value, unit: unit.value, note: noteArea.value }), onsubmit: async ev => {
      ev.preventDefault();
      button.disabled = true;
      general.textContent = '';
      const n = numberOrNull(value.value);
      const input = { text: textArea.value, note: noteArea.value, location: n === null ? null : { unit: unit.value, value: n } };
      try {
        quoteId ? await quotes.update(quoteId, input) : await quotes.add({ bookId: fixed?.id ?? select.value, ...input });
        toast(quoteId ? 'Perubahan tersimpan' : 'Kutipan tersimpan');
        done();
      } catch (err) { showErrors(form, err, general); button.disabled = false; }
    } },
    fixed ? h('h2', null, fixed.title) : h('div', { class: 'pick' }, h('label', { for: 'f-bookId' }, 'Dari buku'), select),
    text, h('div', { class: 'place' }, location, unit), note, general, button,
    quoteId && h('button', { class: 'link', type: 'button', onclick: async () => {
      try { const { undo } = await quotes.remove(quoteId); toast('Kutipan dihapus', undo); done(); } catch (err) { general.textContent = err.message; }
    } }, 'Hapus kutipan'));
    mount(body, saved && restored(() => { draft.clear(); draw(); }), form);
  }
  draw().catch(err => mount(body, h('p', null, err.message), h('a', { class: 'btn', href: href('quotes') }, 'Buka kutipan')));
  return { title: quoteId ? 'Ubah kutipan' : 'Kutipan baru', back: true, body };
}
