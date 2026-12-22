// #/bulan and #/bulan/<YYYY-MM>: calendar of reading days (F27). Monthly Reads joins it in 1.1.
import { h, mount, icon } from '../dom.js';
import { go } from '../router.js';
import * as lib from '../library.js';
import { todayLocal } from '../logic/rules.js';
import { summary, addMonths, isMonth, monthWeeks } from '../logic/streak.js';
import { dateText, monthText, durationText } from '../logic/format.js';
import { sessionRow } from './session.js';

const sum = (list, f) => list.reduce((n, x) => n + (f(x) ?? 0), 0);

export function monthView({ month } = {}) {
  const thisMonth = todayLocal().slice(0, 7);
  const shown = isMonth(month) && month <= thisMonth ? month : thisMonth;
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
    const [list, days] = await Promise.all([lib.sessionsBetween(`${shown}-01`, `${shown}-31`), lib.readingDays()]);
    if (gone || mine !== run) return;
    const byDay = Map.groupBy(list, x => x.session.date);
    if (!byDay.has(chosen)) chosen = [...byDay.keys()].at(-1) ?? null;
    const { current, longest } = summary(days, today);
    const pages = sum(list, x => x.pages);
    const minutes = sum(list, x => x.session.minutes);

    const cell = d => {
      if (!d) return h('span');
      const read = byDay.get(d);
      const dot = h('span', { class: ['dot', read ? 'on' : 'off', d === today && 'now'] }, Number(d.slice(8)));
      if (!read) return h('span', { 'aria-hidden': 'true', style: { display: 'grid', height: '44px', placeItems: 'center' } }, dot);
      const p = sum(read, x => x.pages);
      return h('button', { type: 'button', 'aria-pressed': String(d === chosen), 'aria-label': `${dateText(d)}, ${p} halaman`, onclick: () => { chosen = d; draw().catch(fail); } }, dot);
    };
    const day = byDay.get(chosen);
    mount(body,
      h('section', { class: 'stack' },
        h('div', { class: 'monthbar' }, turn(-1, 'back', 'Bulan sebelumnya'), h('h2', null, monthText(`${shown}-01`)), turn(1, 'next', 'Bulan berikutnya')),
        h('p', { class: 'mute' }, list.length ? [`${byDay.size} hari membaca`, `${pages} halaman`, minutes && durationText(minutes)].filter(Boolean).join(', ') : 'Belum ada sesi baca di bulan ini.'),
        h('div', { class: 'days' }, ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(n => h('span', { class: 'mute' }, n)), monthWeeks(shown).flat().map(cell))),
      day && h('section', null, h('h2', null, dateText(chosen)), h('div', { class: 'rows' }, day.map(x => sessionRow(x.session, { title: x.book.title })))),
      h('p', null, current ? `Streak sekarang ${current} hari, rekor ${longest} hari.` : longest ? `Streak sedang putus. Rekor ${longest} hari.` : 'Streak dimulai dari sesi baca pertama.'));
  }
  const fail = err => { if (!gone) mount(body, h('p', null, err.message)); };
  draw().catch(fail);
  const off = lib.onChange(() => draw().catch(fail));
  return { title: 'Jejak Baca', body, dispose() { gone = true; off(); } };
}
