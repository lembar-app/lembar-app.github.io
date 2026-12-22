// #/beranda: the book in hand, the streak and the last seven days (F7–F9, F27).
import { h, mount, icon } from '../dom.js';
import { href } from '../router.js';
import * as lib from '../library.js';
import * as timer from '../timer.js';
import { todayLocal } from '../logic/rules.js';
import { summary, addDays } from '../logic/streak.js';
import { dateText, timeText } from '../logic/format.js';
import { openSession } from './session.js';
import { coverSet, edge } from './parts.js';
import { alert } from '../backup.js';
import * as pwa from '../pwa.js';
import { alertPart } from './backup.js';

const DAY = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/** Where the reader is, in words. */
export function whereText({ current: r }) {
  if (r.unit === 'percent') return `${r.position}%`;
  return r.totalPages ? `Halaman ${r.position} dari ${r.totalPages}` : `Halaman ${r.position}`;
}
const leftText = ({ current: r, progress }) => (progress >= 1 ? 'Sudah di akhir buku' : r.unit === 'percent' ? `${100 - r.position}% lagi` : r.totalPages ? `${r.totalPages - r.position} halaman lagi` : whereText({ current: r }));

/** The way back to a running timer. */
async function timerPart() {
  const v = await timer.get();
  if (!v) return null;
  const { book } = await lib.getReading(v.readingId);
  const state = v.over ? `Waktu habis pukul ${timeText(v.endsAt)}` : v.running ? `Fokus sejak ${timeText(v.startedAt)}` : 'Fokus dijeda';
  return h('a', { class: 'live', href: href('focus') }, h('span', null, h('b', null, state), h('span', null, book.title)), icon('next'));
}

function streakPart(days, today) {
  const { current, longest, readToday } = summary(days, today);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return [
    h('div', { class: 'head' }, h('h2', null, current ? `${current} hari berturut-turut` : 'Belum ada streak'), longest > 0 && h('span', { class: 'mute' }, `rekor ${longest}`)),
    h('div', { class: 'week' }, week.map(d => {
      const on = days.has(d);
      return h('div', { role: 'img', 'aria-label': `${dateText(d)}, ${on ? 'membaca' : 'tidak membaca'}` }, h('span', { class: ['dot', on && 'on', d === today && 'now'] }, Number(d.slice(8))), h('span', null, DAY[new Date(`${d}T00:00`).getDay()]));
    })),
    h('p', { class: 'mute' }, readToday ? 'Hari ini sudah membaca.' : 'Belum membaca hari ini. Satu sesi sudah cukup.')];
}

export function homeView() {
  const covers = coverSet();
  const body = h('div');
  // Filled after the rest: with years of sessions it takes longer than the book in hand (docs/design/06, B2).
  const streak = h('section', { class: 'pad stack streak' });
  let gone = false;
  let run = 0;

  async function draw() {
    const mine = ++run;
    const [reading, { counts }, running, warning] = await Promise.all([lib.listReading(), lib.shelfFacets(), timerPart(), alert().catch(() => null)]);
    if (gone || mine !== run) return;
    covers.clear();
    if (!counts.all) {
      mount(body, h('div', { class: 'empty' }, edge(0, { tall: true }), h('h2', null, 'Buku apa yang sedang di tanganmu?'),
        h('p', null, 'Scan barcode di sampul belakang, atau ketik judulnya. Sesi baca pertama memulai streak.'), h('a', { class: 'btn', href: href('add') }, icon('plus'), 'Tambah buku'),
        h('p', null, 'Punya file backup? ', h('a', { href: href('settings') }, 'Pulihkan di Pengaturan'), '.')));
      return;
    }
    const [first, ...rest] = reading;
    mount(body,
      running, alertPart(warning?.kind !== 'full' && pwa.state().update ? { kind: 'update' } : warning),
      first ? [
        h('a', { class: 'band hero', href: href('book', { bookId: first.book.id }) }, covers.of(first.book), h('div', { class: 'stack' },
          h('p', null, first.book.authors.join(', ')), h('h2', null, first.book.title), h('p', null, leftText(first)))),
        edge(first.progress, { id: first.current.id, pages: first.current.totalPages ?? 200, ribbon: first.current.unit === 'percent' ? `${first.current.position}%` : first.current.position }),
        h('div', { class: ['pad', !running && 'pair'] }, h('button', { class: ['btn', running && 'btn-wide'], type: 'button', onclick: () => openSession(first.current.id) }, 'Catat sesi'),
          !running && h('a', { class: 'btn btn-line', href: href('focusSetup', { readingId: first.current.id }) }, 'Mulai fokus')),
      ] : h('div', { class: 'pad stack' }, h('h2', null, 'Tidak ada buku yang sedang dibaca'), h('a', { class: 'btn', href: href('shelf') }, 'Pilih dari rak')),
      streak,
      rest.length > 0 && h('section', { class: 'pad' }, h('h2', null, 'Juga dibaca'), rest.map(v => h('a', { class: 'also', href: href('book', { bookId: v.book.id }) }, covers.of(v.book),
        h('span', null, h('b', null, v.book.title), edge(v.progress, { id: v.current.id }), h('span', { class: 'mute' }, whereText(v)))))));
    const days = await lib.readingDays();
    if (!gone && mine === run) mount(streak, streakPart(days, todayLocal()));
  }

  const fail = err => { if (!gone) mount(body, h('p', { class: 'pad' }, err.message)); };
  const again = () => draw().catch(fail);
  // The app can stay open past midnight: "today" is worked out again when it comes back on screen.
  const onShow = () => { if (document.visibilityState === 'visible') again(); };
  again();
  const offs = [lib.onChange(again), pwa.onChange(again)];
  document.addEventListener('visibilitychange', onShow);
  return { title: 'Lembar', body, dispose() { gone = true; offs.forEach(off => off()); document.removeEventListener('visibilitychange', onShow); covers.dispose(); } };
}
