// #/bulan and #/bulan/<YYYY-MM>: Jejak Baca. Reading days (F27) and the month's books as ribbons (F29).
import { h, mount, icon } from '../dom.js';
import { go, href } from '../router.js';
import * as lib from '../library.js';
import * as covers from '../covers.js';
import { todayLocal, formatRating } from '../logic/rules.js';
import { summary as streakOf, addMonths, isMonth } from '../logic/streak.js';
import { summary as monthOf } from '../logic/monthly.js';
import { ribbonColor } from '../logic/card.js';
import { dateText, monthText, durationText, readingDates, STATUS_NAME } from '../logic/format.js';
import { sessionRow } from './session.js';
import { coverSet, plainColors } from './parts.js';

export function monthView({ month } = {}) {
  const thisMonth = todayLocal().slice(0, 7);
  const shown = isMonth(month) && month <= thisMonth ? month : thisMonth;
  const pictures = coverSet();
  const body = h('div', { class: 'pad stack stack-l' });
  let gone = false;
  let run = 0;
  let chosen = null;

  const turn = (n, name, label) => {
    const target = addMonths(shown, n);
    return h('button', { class: 'icon-btn', type: 'button', 'aria-label': label, disabled: target > thisMonth, onclick: () => go('monthOf', { month: target }, { replace: true }) }, icon(name));
  };

  async function draw() {
    const mine = ++run;
    const today = todayLocal();
    const [sessions, days, readings] = await Promise.all([lib.sessionsBetween(`${shown}-01`, `${shown}-31`), lib.readingDays(), lib.allReadings()]);
    const { weeks, finished, dropped, totals } = monthOf({ month: shown, readings, sessions });
    const inMonth = new Map(weeks.flatMap(w => w.bars).map(b => [b.bookId, b.book]));
    const colors = new Map(await Promise.all([...inMonth.values()].map(async book => {
      const cover = await covers.get(book.id).catch(() => null);
      return [book.id, ribbonColor((cover && await covers.colorOf(cover)) ?? plainColors(book)[0])];
    })));
    if (gone || mine !== run) return;
    pictures.clear();
    const byDay = Map.groupBy(sessions, x => x.session.date);
    if (!byDay.has(chosen)) chosen = [...byDay.keys()].at(-1) ?? null;
    const { current, longest } = streakOf(days, today);

    const cells = new Map();
    const detail = h('section');
    const pick = d => {      // only the marks and the list change, so the covers stay as they are
      chosen = d;
      for (const [day, el] of cells) el.setAttribute('aria-pressed', String(day === d));
      mount(detail, h('h2', null, dateText(d)), h('div', { class: 'rows' }, byDay.get(d).map(x => sessionRow(x.session, { title: x.book.title }))));
    };
    const cell = d => {
      if (!d) return h('span');
      const read = byDay.get(d);
      const dot = h('span', { class: ['dot', read ? 'on' : 'off', d === today && 'now'] }, Number(d.slice(8)));
      if (!read) return h('span', { 'aria-hidden': 'true', style: { display: 'grid', height: '44px', placeItems: 'center' } }, dot);
      const pages = read.reduce((n, x) => n + (x.pages ?? 0), 0);
      const el = h('button', { type: 'button', 'aria-label': [dateText(d), pages && `${pages} halaman`].filter(Boolean).join(', '), onclick: () => pick(d) }, dot);
      cells.set(d, el);
      return el;
    };

    const told = new Set();      // a ribbon over several weeks is read out once
    const ribbon = ({ book, reading, from, to, row, before, after, rating }) => {
      const again = told.has(reading.id);
      told.add(reading.id);
      const score = rating !== null && h('em', null, formatRating(rating));
      const room = to - from + 1 - (before ? 0 : 1) - (score ? 1 : 0);      // columns left for the title
      const label = [book.title, STATUS_NAME[reading.status].toLowerCase(), readingDates(reading), reading.rating && `nilai ${formatRating(reading.rating)}`].filter(Boolean).join(', ');
      return h('a', {
        class: ['rib', before && 'before', after && 'after', from === to && 'one'], href: href('book', { bookId: book.id }), title: book.title,
        ...(again ? { 'aria-hidden': 'true', tabindex: '-1' } : { 'aria-label': label }),
        style: { gridColumn: `${from + 1} / ${to + 2}`, gridRow: String(row + 1), '--k': colors.get(book.id) },
      }, !before && pictures.of(book), room > (before ? 0 : 1) && h('b', null, book.title), score);
    };
    const week = w => h('div', { class: 'wk' }, h('div', { class: 'days' }, w.days.map(cell)), w.bars.length > 0 && h('div', { class: 'ribs' }, w.bars.map(ribbon)));

    const line = ({ reading, book }) => h('a', { class: 'item rated', href: href('book', { bookId: book.id }) }, pictures.of(book),
      h('span', null, h('b', null, book.title), h('span', { class: 'mute' }, readingDates(reading))),
      reading.rating !== null && h('strong', { 'aria-label': `Nilai ${formatRating(reading.rating)}` }, formatRating(reading.rating)));
    const list = (title, items) => items.length > 0 && h('section', null, h('h2', null, title), h('div', null, items.map(line)));

    const facts = [totals.books && `${totals.books} buku selesai`, totals.days && `${totals.days} hari membaca`, totals.pages && `${totals.pages.toLocaleString('id-ID')} halaman`, totals.minutes && durationText(totals.minutes)].filter(Boolean);
    mount(body,
      h('section', { class: 'stack' },
        h('div', { class: 'monthbar' }, turn(-1, 'back', 'Bulan sebelumnya'), h('h2', null, monthText(`${shown}-01`)), turn(1, 'next', 'Bulan berikutnya')),
        h('p', { class: 'mute' }, facts.length ? facts.join(', ') : inMonth.size ? 'Belum ada sesi baca di bulan ini.' : 'Belum ada catatan baca di bulan ini.'),
        h('div', null, h('div', { class: 'days', 'aria-hidden': 'true' }, ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(n => h('span', { class: 'mute' }, n))), weeks.map(week))),
      inMonth.size > 0 && h('a', { class: 'btn btn-wide', href: href('monthCard', { month: shown }) }, 'Buat kartu Story'),
      chosen && detail,
      list('Selesai dibaca', finished),
      list('Berhenti', dropped),
      h('p', null, current ? `Streak sekarang ${current} hari, rekor ${longest} hari.` : longest ? `Streak sedang putus. Rekor ${longest} hari.` : 'Streak dimulai dari sesi baca pertama.'),
      (days.size > 0 || readings.some(x => x.reading.status === 'finished')) && h('a', { class: 'btn btn-line btn-wide', href: href('statsOf', { year: shown.slice(0, 4) }) }, `Lihat statistik ${shown.slice(0, 4)}`));
    if (chosen) pick(chosen);
  }
  const fail = err => { if (!gone) mount(body, h('p', null, err.message)); };
  draw().catch(fail);
  const off = lib.onChange(() => draw().catch(fail));
  return { title: 'Jejak Baca', body, dispose() { gone = true; off(); pictures.dispose(); } };
}
