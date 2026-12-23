// #/statistik and #/statistik/<YYYY | semua>: totals of one year or of all time (F23, F28).
import { h, mount } from '../dom.js';
import { go, href } from '../router.js';
import * as lib from '../library.js';
import { todayLocal, formatRating } from '../logic/rules.js';
import { summary, yearsOf } from '../logic/stats.js';
import { monthText, durationText, readingDates } from '../logic/format.js';
import { coverSet, edge } from './parts.js';
import { bars } from './charts.js';

const ALL = 'semua';
const GENRES = 8;
const AUTHORS = 5;
const num = n => n.toLocaleString('id-ID');
const METRIC = {
  pages: { name: 'Halaman', text: num },
  books: { name: 'Buku', text: num },
  minutes: { name: 'Waktu', text: n => (n ? `${num(Math.round(n / 6) / 10)} jam` : '0') },
};
let metric = 'pages';      // kept while the app is open

export function statsView({ year } = {}) {
  const pictures = coverSet();
  const body = h('div');
  let gone = false;
  let run = 0;

  async function draw() {
    const mine = ++run;
    const today = todayLocal();
    const [days, readings] = await Promise.all([lib.readingDays(), lib.allReadings()]);
    const years = yearsOf(days, readings);
    const now = today.slice(0, 4);
    // In January the new year is still empty: the last year with reading says more.
    const shown = year === ALL || years.includes(year) || year === now ? year : years.includes(now) ? now : years[0] ?? now;
    const sessions = await (shown === ALL ? lib.allSessions() : lib.sessionsBetween(`${shown}-01-01`, `${shown}-12-31`));
    if (gone || mine !== run) return;
    pictures.clear();
    if (!years.length) {
      mount(body, h('div', { class: 'empty' }, edge(0, { tall: true }), h('h2', null, 'Belum ada yang dihitung'), h('p', null, 'Statistik muncul setelah sesi baca pertama atau buku pertama yang selesai.'),
        h('a', { class: 'btn', href: href('shelf') }, 'Buka rak')));
      return;
    }
    const s = summary({ year: shown === ALL ? null : shown, readings, sessions, today });

    const chip = (value, name) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(value === shown), onclick: () => value !== shown && go('statsOf', { year: value }, { replace: true }) }, name);
    const facts = [`${num(s.books)} buku selesai`, s.pages && `${num(s.pages)} halaman`, s.days && `${num(s.days)} hari membaca`].filter(Boolean).join(', ');

    const chart = h('div');
    const drawChart = () => mount(chart, s[metric] ? bars(s.parts.map(p => ({ name: shown === ALL ? p.key : monthText(`${p.key}-01`).slice(0, 3), value: p[metric], text: METRIC[metric].text(p[metric]) }))) : h('p', { class: 'mute' }, metric === 'minutes' ? 'Belum ada sesi yang menitnya diisi.' : metric === 'books' ? 'Belum ada buku yang selesai.' : 'Belum ada halaman yang tercatat.'));
    drawChart();
    const choose = h('fieldset', { class: 'choices thirds' }, h('legend', { class: 'visually-hidden' }, 'Yang dihitung'), Object.entries(METRIC).map(([value, { name }]) =>
      h('label', null, h('input', { type: 'radio', name: 'metric', value, checked: value === metric, onchange: () => { metric = value; drawChart(); } }), h('span', null, name))));

    const book = ({ reading, book: b }) => h('a', { class: 'item rated', href: href('book', { bookId: b.id }) }, pictures.of(b),
      h('span', null, h('b', null, b.title), h('span', { class: 'mute' }, readingDates(reading))), h('strong', { 'aria-label': `Nilai ${formatRating(reading.rating)}` }, formatRating(reading.rating)));
    const ranking = (title, list, max) => list.length > 0 && h('section', { class: 'stack' }, h('h2', null, title), bars(list.slice(0, max).map(x => ({ name: x.name, value: x.count }))),
      list.length > max && h('p', { class: 'mute' }, `dan ${list.length - max} lainnya`));

    mount(body, h('div', { class: 'pad stack stack-l stats' },
      h('div', { class: 'stack' }, h('div', { class: 'chips', role: 'group', 'aria-label': 'Tahun' }, years.map(y => chip(y, y)), !years.includes(shown) && shown !== ALL && chip(shown, shown), chip(ALL, 'Semua')),
        h('p', { class: 'lead' }, `${facts}.`),
        s.longest > 1 && h('p', null, `Streak terpanjang ${num(s.longest)} hari.`)),
      h('section', { class: 'stack' }, h('h2', null, shown === ALL ? 'Per tahun' : 'Per bulan'), choose, chart),
      s.timed.sessions > 0 && h('section', { class: 'stack' }, h('h2', null, 'Waktu baca'),
        h('p', null, [`${durationText(s.minutes)} tercatat, rata-rata ${durationText(s.timed.perDay)} per hari membaca`, s.speed && `sekitar ${num(s.speed)} halaman per jam`].filter(Boolean).join(', '), '.'),
        s.timed.sessions < s.timed.of && h('p', { class: 'mute' }, `Dihitung dari ${num(s.timed.sessions)} dari ${num(s.timed.of)} sesi, yaitu yang menitnya diisi.`)),
      s.rated > 0 && h('section', { class: 'stack' }, h('h2', null, 'Nilai'), h('p', null, `Rata-rata ${formatRating(s.average)} dari ${num(s.rated)} buku.`),
        bars(s.ratings.map(r => ({ name: r.value === 10 ? '10,0' : `${r.value},0–${r.value},9`, value: r.count })))),
      s.best.length > 0 && h('section', null, h('h2', null, 'Nilai tertinggi'), h('div', null, s.best.map(book))),
      ranking('Genre', s.genres, GENRES),
      ranking('Penulis yang dibaca lebih dari sekali', s.authors, AUTHORS)));
    body.querySelector('.chip[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  const fail = err => { if (!gone) mount(body, h('p', { class: 'pad' }, err.message)); };
  const wait = setTimeout(() => { if (!body.firstChild) mount(body, h('p', { class: 'pad mute', role: 'status' }, 'Menghitung…')); }, 300);
  draw().catch(fail);
  const off = lib.onChange(() => draw().catch(fail));
  return { title: 'Statistik', back: true, body, dispose() { gone = true; clearTimeout(wait); off(); pictures.dispose(); } };
}
