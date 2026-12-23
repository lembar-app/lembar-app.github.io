// #/buku/<id>: one book with its current reading. #/putaran/<id>: one reading of a book that was read more than once (F12).
// #/putaran/<id>/ubah: status and dates of one reading.
import { h, mount } from '../dom.js';
import { go, href, leave } from '../router.js';
import * as lib from '../library.js';
import * as covers from '../covers.js';
import * as quotes from '../quotes.js';
import * as longReviews from '../longreviews.js';
import { STATUS_NAME, readingDates, durationText } from '../logic/format.js';
import { currentOf, isActive, progressOf, todayLocal, formatRating } from '../logic/rules.js';
import { SOURCE_NAME } from './find.js';
import { openSession, sessionRow } from './session.js';
import { quoteItem } from './quotes.js';
import { openLists } from './lists.js';
import { progressColumns } from '../logic/stats.js';
import { columns } from './charts.js';
import { coverSet, edge, field, sheet, showErrors, toast } from './parts.js';

const minutes = list => list.reduce((n, s) => n + (s.minutes ?? 0), 0);
const missing = err => h('div', { class: 'pad stack' }, h('p', null, err.message), h('a', { class: 'btn', href: href('shelf') }, 'Buka rak'));

/** Offer another reading of a book that is finished or was given up. */
function offerAgain(book, last) {
  sheet('Baca lagi', close => {
    const begin = async (status, done) => {
      close();
      try {
        const { id } = await lib.startReading(book.id, { status });
        toast(done, async () => { await lib.removeReading(id); });
      } catch (err) { toast(err.message); }
    };
    return h('div', { class: 'stack' },
      h('h2', { tabindex: '-1', autofocus: true }, 'Baca lagi dari awal?'),
      h('p', null, 'Tanggal, sesi, nilai, dan ulasan sebelumnya tetap tersimpan di Riwayat baca.'),
      last.status === 'dropped' && h('p', { class: 'mute' }, 'Kalau hanya ingin melanjutkan, ubah statusnya menjadi Sedang dibaca.'),
      h('button', { class: 'btn btn-wide', type: 'button', onclick: () => begin('reading', 'Selamat membaca lagi') }, 'Mulai hari ini'),
      h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => begin('want', 'Ditandai ingin dibaca') }, 'Ingin dibaca lagi'),
      h('button', { class: 'link', type: 'button', onclick: close }, 'Batal'));
  });
}

export function bookView({ bookId, readingId }) {
  const single = Boolean(readingId);      // the page of one reading: no quotes, no book data
  const set = coverSet();
  const body = h('div');
  let gone = false;
  let deleted = false;
  let all = false;       // whether every session is listed
  let allQuotes = false;

  async function change(readingId, patch, done) {
    try { await lib.updateReading(readingId, patch); toast(done); } catch (err) { toast(Object.values(err.details?.fields ?? {})[0] ?? err.message); }
  }
  async function remove(title) {
    deleted = true;
    try {
      const { undo, counts } = await lib.removeBook(bookId);
      const also = [[counts.sessions, 'sesi'], [counts.quotes, 'kutipan']].filter(([n]) => n).map(([n, what]) => `${n} ${what}`).join(' dan ');
      go('shelf', {}, { replace: true });
      toast(`“${title.length > 40 ? `${title.slice(0, 40)}…` : title}” dihapus${also ? `, bersama ${also}` : ''}`, undo);
    } catch (err) { deleted = false; toast(err.message); }
  }

  async function removeThis() {
    deleted = true;
    try {
      const { undo } = await lib.removeReading(readingId);
      go('book', { bookId }, { replace: true });
      toast('Bacaan dihapus, bersama sesi dan penilaiannya', undo);
    } catch (err) { deleted = false; toast(err.message); }
  }

  async function draw() {
    if (deleted) return;
    if (single) bookId = (await lib.getReading(readingId)).book.id;
    const { book, readings, cover } = await lib.getBook(bookId);
    const r = single ? readings.find(x => x.id === readingId) : currentOf(readings);
    const nth = x => `Bacaan ke-${readings.length - readings.indexOf(x)}`;      // newest first
    const [sessions, saved, long] = await Promise.all([lib.listSessions(r.id), single ? { items: [], total: 0 } : quotes.list({ bookId, limit: Infinity }), longReviews.has(r.id)]);
    const rated = r.rating !== null || r.liked || Boolean(r.review);
    if (gone || deleted) return;
    set.clear();
    const editReading = href('editReading', { readingId: r.id });
    const facts = [['Penerbit', book.publisher], ['Tahun terbit', book.year], ['ISBN', book.isbn13], ['Sumber data', SOURCE_NAME[book.source]]].filter(([, v]) => v);
    const progress = progressOf(r);
    const where = r.status === 'finished' ? null : r.position === 0 ? null : r.unit === 'percent' ? `${r.position}%` : r.totalPages ? `Halaman ${r.position} dari ${r.totalPages}` : `Halaman ${r.position}`;
    mount(body,
      h('div', { class: 'band' }, set.of(book), h('div', { class: 'stack' },
        h('p', null, book.authors.join(', ') || 'Penulis belum diisi'), h('h2', null, book.title), book.subtitle && h('p', null, book.subtitle),
        h('p', null, [book.genres.join(', '), book.totalPages && `${book.totalPages} halaman`].filter(Boolean).join(', ')))),
      edge(progress, { id: r.id, pages: book.totalPages ?? 200, ribbon: r.status !== 'want' && r.status !== 'finished' && r.position > 0 ? (r.unit === 'percent' ? `${r.position}%` : r.position) : null }),
      h('div', { class: 'pad stack stack-l' },
        h('div', { class: 'stack' },
          readings.length > 1 && h('p', null, h('b', null, nth(r)), ` dari ${readings.length}`),
          h('p', { class: 'facts' }, h('span', { class: 'tag' }, STATUS_NAME[r.status]), h('span', { class: 'mute' }, readingDates(r))),
          where && h('p', null, where),
          (r.status === 'want' || r.status === 'reading') && h('button', { class: 'btn btn-wide', type: 'button', onclick: () => openSession(r.id) }, 'Catat sesi'),
          r.status === 'want' && h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => change(r.id, { status: 'reading' }, 'Selamat membaca') }, 'Mulai membaca'),
          r.status === 'reading' && h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => change(r.id, { status: 'finished' }, 'Ditandai selesai') }, 'Tandai selesai'),
          !single && !isActive(r) && h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => offerAgain(book, r) }, 'Baca lagi'),
          h('a', { class: 'link', href: editReading }, 'Ubah status dan tanggal')),
        r.status !== 'want' && h('section', { class: 'stack' },
          h('div', { class: 'head' }, h('h2', null, 'Penilaian'), rated && h('a', { class: 'link', href: href('review', { readingId: r.id }) }, 'Ubah')),
          (r.rating !== null || r.liked || r.spoiler) && h('p', { class: 'facts' }, r.rating !== null && h('span', { class: 'score' }, formatRating(r.rating)), r.liked && h('span', { class: 'tag' }, 'Disukai'), r.spoiler && h('span', { class: 'tag' }, 'Ada spoiler')),
          r.review && h('p', { class: 'prose' }, r.review),
          rated && h('a', { class: 'btn btn-line btn-wide', href: href('readingCard', { readingId: r.id }) }, 'Buat kartu Story'),
          !rated && h('a', { class: ['btn', 'btn-wide', r.status === 'reading' && 'btn-line'], href: href('review', { readingId: r.id }) }, 'Beri nilai dan ulasan'),
          h('a', { class: 'link', href: href('longReview', { readingId: r.id }) }, long ? 'Buka ulasan panjang' : 'Tulis ulasan panjang')),
        !single && readings.length > 1 && h('section', { class: 'stack' }, h('h2', null, 'Riwayat baca'),
          h('div', { class: 'rows' }, readings.map(x => h('a', { href: href('reading', { readingId: x.id }) },
            h('b', null, nth(x)), h('span', { class: 'mute' }, STATUS_NAME[x.status]),
            h('span', null, readingDates(x)), h('span', { class: 'mute' }, x.rating === null ? '' : `Nilai ${formatRating(x.rating)}`))))),
        !single && h('section', { class: 'stack' },
          h('div', { class: 'head' }, h('h2', null, 'Kutipan'), h('a', { class: 'link', href: href('bookQuote', { bookId }) }, 'Tambah')),
          saved.total ? (allQuotes ? saved.items : saved.items.slice(0, 3)).map(({ quote }) => quoteItem(quote)) : h('p', { class: 'mute' }, 'Belum ada kutipan dari buku ini.'),
          !allQuotes && saved.total > 3 && h('button', { class: 'link', type: 'button', onclick: () => { allQuotes = true; draw(); } }, `Lihat semua ${saved.total} kutipan`)),
        r.status !== 'want' && h('section', { class: 'stack' },
          h('div', { class: 'head' }, h('h2', null, 'Sesi baca'), !['want', 'reading'].includes(r.status) && h('button', { class: 'link', type: 'button', onclick: () => openSession(r.id) }, 'Tambah')),
          sessions.length ? h('p', { class: 'mute' }, [`${sessions.length} sesi`, minutes(sessions) && durationText(minutes(sessions))].filter(Boolean).join(', ')) : h('p', { class: 'mute' }, 'Belum ada sesi yang dicatat.'),
          columns(progressColumns(sessions, r.totalPages)),
          h('div', { class: 'rows' }, (all ? sessions : sessions.slice(0, 6)).map(s => sessionRow(s, { totalPages: r.totalPages }))),
          !all && sessions.length > 6 && h('button', { class: 'link', type: 'button', onclick: () => { all = true; draw(); } }, `Lihat semua ${sessions.length} sesi`)),
        !single && facts.length > 0 && h('section', { class: 'stack' }, h('h2', null, 'Data buku'), h('dl', { class: 'data' }, facts.map(([k, v]) => [h('dt', null, k), h('dd', null, v)]))),
        single ? h('div', { class: 'stack' },
          h('a', { class: 'btn btn-line btn-wide', href: href('book', { bookId }) }, 'Buka halaman buku'),
          readings.length > 1 && h('button', { class: 'link', type: 'button', onclick: removeThis }, 'Hapus bacaan ini'))
        : h('div', { class: 'stack' },
          h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => openLists(book) }, 'Masukkan ke list'),
          h('a', { class: 'btn btn-line btn-wide', href: href('editBook', { bookId }) }, 'Ubah data buku'),
          h('button', { class: 'link', type: 'button', onclick: () => remove(book.title) }, 'Hapus buku'))));
    if (!cover) covers.retry(book);
  }

  const fail = err => { if (!gone) mount(body, missing(err)); };
  draw().catch(fail);
  const off = lib.onChange(() => draw().catch(fail));
  return { title: single ? 'Detail bacaan' : 'Detail buku', back: true, body, dispose() { gone = true; off(); set.dispose(); } };
}

export function editReadingView({ readingId }, { opener } = {}) {
  const body = h('div', { class: 'pad stack' });
  lib.getReading(readingId).then(({ reading, book }) => {
    const today = todayLocal();
    const general = h('p', { class: 'field-msg', role: 'alert' });
    const start = field('startedOn', 'Mulai membaca', { type: 'date', max: today, value: reading.startedOn }, { hint: 'Kosongkan bila tidak ingat.' });
    const end = field('finishedOn', 'Selesai', { type: 'date', max: today, value: reading.finishedOn }, { hint: 'Kosongkan bila tidak ingat. Buku tanpa tanggal tidak masuk hitungan per tahun.' });
    const [startInput, endInput] = [start, end].map(f => f.querySelector('input'));
    const status = () => form.elements.namedItem('status').value;
    const adapt = fill => {
      const s = status();
      start.hidden = s === 'want';
      end.hidden = s === 'want' || s === 'reading';
      end.querySelector('label').textContent = s === 'dropped' ? 'Berhenti membaca' : 'Selesai';
      if (!fill) return;      // a newly chosen status gets its usual date, which can still be changed
      if (s === 'reading' && !startInput.value) startInput.value = today;
      if (!end.hidden && !endInput.value) endInput.value = today;
    };
    const button = h('button', { class: 'btn btn-wide', type: 'submit' }, 'Simpan');
    const form = h('form', { class: 'stack form', novalidate: true, onsubmit: async ev => {
      ev.preventDefault();
      button.disabled = true;
      general.textContent = '';
      try {
        await lib.updateReading(readingId, { status: status(), startedOn: startInput.value || null, finishedOn: endInput.value || null });
        toast('Perubahan tersimpan');
        leave('book', { bookId: book.id }, opener);
      } catch (err) { showErrors(form, err, general); button.disabled = false; }
    } },
    h('fieldset', { class: 'choices' }, h('legend', null, 'Status'), Object.entries(STATUS_NAME).map(([value, name]) => h('label', null, h('input', { type: 'radio', name: 'status', value, checked: value === reading.status, onchange: () => adapt(true) }), h('span', null, name)))),
    start, end, general, button);
    mount(body, h('h2', null, book.title), form);
    adapt(false);
  }).catch(err => mount(body, missing(err)));
  return { title: 'Status dan tanggal', back: true, body };
}
