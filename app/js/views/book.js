// #/buku/<id>: one book. #/putaran/<id>/ubah: status and dates of one reading.
import { h, mount } from '../dom.js';
import { go, href, leave } from '../router.js';
import * as lib from '../library.js';
import * as covers from '../covers.js';
import * as quotes from '../quotes.js';
import { STATUS_NAME, readingDates, durationText } from '../logic/format.js';
import { currentOf, progressOf, todayLocal, formatRating } from '../logic/rules.js';
import { logError } from '../errorlog.js';
import { SOURCE_NAME } from './find.js';
import { openSession, sessionRow } from './session.js';
import { quoteItem } from './quotes.js';
import { coverSet, edge, field, showErrors, toast } from './parts.js';

const TRIED = 'lembar.coverTried';
/** Look for a missing cover again, at most once a day per book (docs/design/07, K16). */
function retryCover(book) {
  if (!navigator.onLine) return;
  let tried = {};
  try { tried = JSON.parse(localStorage.getItem(TRIED)) || {}; } catch { /* start over */ }
  const today = todayLocal();
  if (tried[book.id] === today) return;
  // Only today's attempts matter, so older ones are dropped.
  try { localStorage.setItem(TRIED, JSON.stringify({ ...Object.fromEntries(Object.entries(tried).filter(([, d]) => d === today)), [book.id]: today })); } catch { return; }
  covers.fetchFor(book.id).catch(err => logError(err, { where: 'cover' }));
}

const minutes = list => list.reduce((n, s) => n + (s.minutes ?? 0), 0);
const missing = err => h('div', { class: 'pad stack' }, h('p', null, err.message), h('a', { class: 'btn', href: href('shelf') }, 'Buka rak'));

export function bookView({ bookId }) {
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

  async function draw() {
    if (deleted) return;
    const { book, readings, cover } = await lib.getBook(bookId);
    const r = currentOf(readings);
    const [sessions, saved] = await Promise.all([lib.listSessions(r.id), quotes.list({ bookId, limit: Infinity })]);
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
          h('p', { class: 'facts' }, h('span', { class: 'tag' }, STATUS_NAME[r.status]), h('span', { class: 'mute' }, readingDates(r))),
          where && h('p', null, where),
          (r.status === 'want' || r.status === 'reading') && h('div', { class: 'pair' }, h('button', { class: 'btn', type: 'button', onclick: () => openSession(r.id) }, 'Catat sesi'), h('a', { class: 'btn btn-line', href: href('focusSetup', { readingId: r.id }) }, 'Mulai fokus')),
          r.status === 'want' && h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => change(r.id, { status: 'reading' }, 'Selamat membaca') }, 'Mulai membaca'),
          r.status === 'reading' && h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => change(r.id, { status: 'finished' }, 'Ditandai selesai') }, 'Tandai selesai'),
          h('a', { class: 'link', href: editReading }, 'Ubah status dan tanggal')),
        r.status !== 'want' && h('section', { class: 'stack' },
          h('div', { class: 'head' }, h('h2', null, 'Penilaian'), rated && h('a', { class: 'link', href: href('review', { readingId: r.id }) }, 'Ubah')),
          (r.rating !== null || r.liked || r.spoiler) && h('p', { class: 'facts' }, r.rating !== null && h('span', { class: 'score' }, formatRating(r.rating)), r.liked && h('span', { class: 'tag' }, 'Disukai'), r.spoiler && h('span', { class: 'tag' }, 'Ada spoiler')),
          r.review && h('p', { class: 'prose' }, r.review),
          !rated && h('a', { class: ['btn', 'btn-wide', r.status === 'reading' && 'btn-line'], href: href('review', { readingId: r.id }) }, 'Beri nilai dan ulasan')),
        h('section', { class: 'stack' },
          h('div', { class: 'head' }, h('h2', null, 'Kutipan'), h('a', { class: 'link', href: href('bookQuote', { bookId }) }, 'Tambah')),
          saved.total ? (allQuotes ? saved.items : saved.items.slice(0, 3)).map(({ quote }) => quoteItem(quote)) : h('p', { class: 'mute' }, 'Belum ada kutipan dari buku ini.'),
          !allQuotes && saved.total > 3 && h('button', { class: 'link', type: 'button', onclick: () => { allQuotes = true; draw(); } }, `Lihat semua ${saved.total} kutipan`)),
        r.status !== 'want' && h('section', { class: 'stack' },
          h('div', { class: 'head' }, h('h2', null, 'Sesi baca'), !['want', 'reading'].includes(r.status) && h('button', { class: 'link', type: 'button', onclick: () => openSession(r.id) }, 'Tambah')),
          sessions.length ? h('p', { class: 'mute' }, [`${sessions.length} sesi`, minutes(sessions) && durationText(minutes(sessions))].filter(Boolean).join(', ')) : h('p', { class: 'mute' }, 'Belum ada sesi yang dicatat.'),
          h('div', { class: 'rows' }, (all ? sessions : sessions.slice(0, 6)).map(s => sessionRow(s, { totalPages: r.totalPages }))),
          !all && sessions.length > 6 && h('button', { class: 'link', type: 'button', onclick: () => { all = true; draw(); } }, `Lihat semua ${sessions.length} sesi`)),
        facts.length > 0 && h('section', { class: 'stack' }, h('h2', null, 'Data buku'), h('dl', { class: 'data' }, facts.map(([k, v]) => [h('dt', null, k), h('dd', null, v)]))),
        h('div', { class: 'stack' },
          h('a', { class: 'btn btn-line btn-wide', href: href('editBook', { bookId }) }, 'Ubah data buku'),
          h('button', { class: 'link', type: 'button', onclick: () => remove(book.title) }, 'Hapus buku'))));
    if (!cover) retryCover(book);
  }

  const fail = err => { if (!gone) mount(body, missing(err)); };
  draw().catch(fail);
  const off = lib.onChange(() => draw().catch(fail));
  return { title: 'Detail buku', back: true, body, dispose() { gone = true; off(); set.dispose(); } };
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
