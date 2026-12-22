// The book form: #/tambah/manual (new book, from a search result or empty) and #/buku/<id>/ubah.
import { h, mount } from '../dom.js';
import * as lib from '../library.js';
import * as covers from '../covers.js';
import { getDraft, setDraft, keepValues, clearDraft } from '../drafts.js';
import { emptyDraft } from '../logic/sources.js';
import { splitList, numberOrNull } from '../logic/format.js';
import { go, href, leave } from '../router.js';
import { logError } from '../errorlog.js';
import { finder, draftPicture, SOURCE_NAME } from './find.js';
import { picture, field, showErrors, toast } from './parts.js';

const toValues = b => ({ title: b.title, authors: b.authors.join(', '), totalPages: b.totalPages ?? '', isbn13: b.isbn13 ?? '', subtitle: b.subtitle ?? '', publisher: b.publisher ?? '', year: b.year ?? '', genres: b.genres.join(', ') });

/** Fields, picture and hints of one form. `read()` gives what the user typed as book fields. */
function bookFields(values, { hints = [], onInput } = {}) {
  const f = (name, label, attrs, opts) => field(name, label, { value: values[name], oninput: onInput, ...attrs }, opts);
  const genres = f('genres', 'Genre', { maxlength: '400' }, { hint: 'Pisahkan dengan koma.' });
  const genreInput = genres.querySelector('input');
  const addHint = (g, ev) => {
    const now = splitList(genreInput.value);
    if (!now.some(x => x.toLowerCase() === g.toLowerCase())) genreInput.value = [...now, g].join(', ');
    ev.currentTarget.remove();
    onInput?.();
  };
  const more = h('details', { open: Boolean(values.subtitle || values.publisher || values.year || values.genres) }, h('summary', null, 'Data lainnya'), h('div', { class: 'stack' },
    f('subtitle', 'Subjudul', { maxlength: '500' }),
    h('div', { class: 'pair' }, f('publisher', 'Penerbit', { maxlength: '200' }), f('year', 'Tahun terbit', { inputmode: 'numeric', maxlength: '4' })),
    genres, hints.length > 0 && h('div', { class: 'chips' }, hints.map(g => h('button', { type: 'button', class: 'chip', onclick: ev => addHint(g, ev) }, `+ ${g}`)))));
  return {
    parts: [
      f('title', 'Judul', { maxlength: '500', required: true }),
      f('authors', 'Penulis', { maxlength: '600' }, { hint: 'Lebih dari satu? Pisahkan dengan koma.' }),
      h('div', { class: 'pair' }, f('totalPages', 'Jumlah halaman', { inputmode: 'numeric', maxlength: '5' }), f('isbn13', 'ISBN', { inputmode: 'text', maxlength: '30' })),
      more,
    ],
    raw: form => Object.fromEntries(Object.keys(values).map(k => [k, form.elements.namedItem(k).value])),
    read: form => {
      const v = k => form.elements.namedItem(k).value;
      return { title: v('title'), subtitle: v('subtitle'), authors: splitList(v('authors')), publisher: v('publisher'), year: numberOrNull(v('year')), totalPages: numberOrNull(v('totalPages')), isbn13: v('isbn13').trim() || null, genres: splitList(v('genres')) };
    },
  };
}

/** Cover preview with a button to take or choose a photo. */
function photoPicker(book, label) {
  let file = null;
  let url = null;
  const spot = h('div');
  const show = src => mount(spot, picture(book, src));
  const input = h('input', { type: 'file', accept: 'image/*', class: 'visually-hidden', id: 'photo', onchange: () => {
    if (!input.files[0]) return;
    file = input.files[0];
    if (url) URL.revokeObjectURL(url);
    show(url = URL.createObjectURL(file));
  } });
  show();
  return {
    el: h('div', { class: 'photo' }, spot, h('div', null, input, h('label', { class: 'btn btn-line', for: 'photo' }, label))),
    get file() { return file; },
    show: src => { if (!file) show(src); },
    dispose() { if (url) URL.revokeObjectURL(url); },
  };
}

const saveCover = async (bookId, file) => {
  try { file ? await covers.setPhoto(bookId, file) : await covers.fetchFor(bookId); } catch (err) {
    logError(err, { where: 'cover' });
    if (file) toast('Buku tersimpan, tetapi fotonya tidak bisa dibuka');
  }
};

function duplicateNote(general, err) {
  if (err.code !== 'DUPLICATE_ISBN') return;
  general.append(' ', h('a', { href: href('book', { bookId: err.details.bookId }) }, 'Buka bukunya'));
}

export function manualView() {
  if (!getDraft()) setDraft(emptyDraft(), 'manual');
  const { draft, origin, values } = getDraft();
  const ctrl = new AbortController();
  const other = finder();
  let coverUrl = null;
  let picked = draft;        // where cover and source come from; changes when another edition is chosen
  const photo = photoPicker(draft, 'Foto cover');
  const showCover = () => draftPicture(picked, ctrl.signal).then(src => { if (src?.startsWith('blob:')) coverUrl = src; if (src) photo.show(src); });
  showCover();

  const fields = bookFields(values ?? toValues(draft), { hints: draft.genreHints, onInput: () => keepValues(fields.raw(form)) });
  const general = h('p', { class: 'field-msg', role: 'alert' });
  const intro = { found: `Data dari ${SOURCE_NAME[draft.source]}. Ubah bila edisimu berbeda.`, missing: 'Buku ini tidak ada di sumber data. ISBN-nya sudah diisikan.', manual: 'Hanya judul yang wajib diisi.' }[origin];
  const buttons = [
    h('button', { class: 'btn btn-wide', type: 'submit', value: 'reading' }, 'Mulai membaca'),
    h('button', { class: 'btn btn-line btn-wide', type: 'submit', value: 'want' }, 'Simpan ke Ingin dibaca'),
    h('button', { class: 'link', type: 'submit', value: 'finished' }, 'Sudah selesai dibaca'),
  ];

  async function save(ev) {
    ev.preventDefault();
    const status = ev.submitter?.value ?? 'reading';
    general.textContent = '';
    buttons.forEach(b => { b.disabled = true; });
    try {
      const book = { ...fields.read(form), source: picked.source, sourceId: picked.sourceId, coverUrl: picked.coverUrl, language: picked.language };
      const saved = await lib.addBook(book, status === 'finished' ? { status, finishedOn: null } : { status });
      navigator.storage?.persist?.().catch(() => {});      // ask the browser not to clear the data on its own
      clearDraft();
      saveCover(saved.book.id, photo.file);                // in the background; the page shows it when it arrives
      toast('Buku ditambahkan');
      // A finished book still needs its dates, so its form comes next.
      status === 'finished' ? go('editReading', { readingId: saved.current.id }, { replace: true }) : go('book', { bookId: saved.book.id }, { replace: true });
    } catch (err) {
      if (!['VALIDATION_FAILED', 'DUPLICATE_ISBN'].includes(err.code)) logError(err, { where: 'add' });
      showErrors(form, err, general);
      duplicateNote(general, err);
      buttons.forEach(b => { b.disabled = false; });
    }
  }
  const form = h('form', { class: 'stack form', novalidate: true, onsubmit: save }, photo.el, fields.parts, general, buttons);

  // Another edition of the same book often is known: borrow what does not depend on the edition, keep the scanned ISBN.
  const borrow = () => {
    const q = field('other', 'Judul buku', { type: 'text', maxlength: '200', enterkeyhint: 'search' });
    const take = from => {
      const set = (k, v) => { const el = form.elements.namedItem(k); if (v) el.value = v; };
      set('title', from.title); set('authors', from.authors.join(', '));
      if (!form.elements.namedItem('totalPages').value) set('totalPages', from.totalPages);
      picked = { ...from, sourceId: null };
      setDraft({ ...draft, source: from.source, coverUrl: from.coverUrl, sourceId: null }, 'missing');
      keepValues(fields.raw(form));
      other.dispose(); mount(other.el, h('p', null, 'Judul dan penulis terisi. Periksa jumlah halaman dengan bukumu.'));
      showCover();
    };
    return h('details', null, h('summary', null, 'Ambil data dari edisi lain'), h('form', { class: 'stack', onsubmit: ev => { ev.preventDefault(); const t = q.querySelector('input').value.trim(); if (t) other.title(t, take); } }, q, h('button', { class: 'btn btn-line btn-wide', type: 'submit' }, 'Cari judul')), other.el);
  };

  return {
    title: origin === 'found' ? 'Periksa dulu' : 'Isi manual',
    back: true,
    body: h('div', { class: 'pad stack' }, h('p', { class: 'mute' }, intro), origin === 'missing' && borrow(), form),
    dispose() { ctrl.abort(); other.dispose(); photo.dispose(); if (coverUrl) URL.revokeObjectURL(coverUrl); },
  };
}

export function editBookView({ bookId }, { opener } = {}) {
  const body = h('div', { class: 'pad stack' });
  let photo = null;
  let stored = null;
  lib.getBook(bookId).then(({ book, cover }) => {
    photo = photoPicker(book, cover ? 'Ganti cover' : 'Foto cover');
    if (cover) photo.show(stored = URL.createObjectURL(cover.blob));
    const fields = bookFields(toValues(book));
    const general = h('p', { class: 'field-msg', role: 'alert' });
    const button = h('button', { class: 'btn btn-wide', type: 'submit' }, 'Simpan perubahan');
    const form = h('form', { class: 'stack form', novalidate: true, onsubmit: async ev => {
      ev.preventDefault();
      button.disabled = true;
      general.textContent = '';
      try {
        await lib.updateBook(bookId, fields.read(form));
        if (photo.file) await saveCover(bookId, photo.file);
        toast('Perubahan tersimpan');
        leave('book', { bookId }, opener);
      } catch (err) {
        showErrors(form, err, general);
        duplicateNote(general, err);
        button.disabled = false;
      }
    } }, photo.el, fields.parts, general, button);
    mount(body, form);
  }).catch(err => mount(body, h('p', null, err.message), h('a', { class: 'btn', href: href('shelf') }, 'Buka rak')));
  return { title: 'Ubah buku', back: true, body, dispose() { photo?.dispose(); if (stored) URL.revokeObjectURL(stored); } };
}
