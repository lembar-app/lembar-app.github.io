// Charts in the look of the book edge (docs/design/12). One series each, so one colour and no legend.
import { h } from '../dom.js';
import { dateText } from '../logic/format.js';

const num = n => n.toLocaleString('id-ID');

/**
 * One row per item: name, bar, value. The numbers are written out, so the bars add nothing for a screen reader.
 * @param {{ name: string, value: number, text?: string }[]} items
 */
export function bars(items) {
  const most = Math.max(1, ...items.map(x => x.value));
  return h('ul', { class: 'bars' }, items.map(x => h('li', null, h('span', null, x.name), h('i', { style: { '--p': `${x.value / most * 100}%` }, 'aria-hidden': 'true' }), h('b', null, x.text ?? num(x.value)))));
}

const STEP = { day: 'hari', week: 'minggu', month: 'bulan' };
const when = ({ from, to }) => {
  if (from === to) return dateText(from);
  const [d, m, y] = dateText(from).split(' ');
  const [, m2, y2] = dateText(to).split(' ');
  return `${[d, (m !== m2 || y !== y2) && m, y !== y2 && y].filter(Boolean).join(' ')} – ${dateText(to)}`;
};

/** Upright bars over time. Touching or pointing at one tells its date and value. @param data what logic/stats.js `progressColumns` returns */
export function columns(data) {
  if (!data) return null;
  const { step, unit, columns: list } = data;
  const value = x => (unit === 'percent' ? `${num(x.value)}%` : `${num(x.value)} halaman`);
  const most = Math.max(...list.map(x => x.value));
  if (!most) return null;
  const top = list.findIndex(x => x.value === most);
  const says = i => `${when(list[i])}: ${value(list[i])}`;
  const line = h('p', { class: 'mute' });
  const marks = list.map(x => h('i', { class: x.value === 0 && 'none', style: { '--p': `${x.value / most * 100}%` } }));
  const show = i => { marks.forEach((m, k) => m.classList.toggle('on', k === i)); line.textContent = i === null ? `Terbanyak ${says(top)}` : says(i); };
  const at = ev => { const box = plot.getBoundingClientRect(); show(Math.max(0, Math.min(list.length - 1, Math.floor((ev.clientX - box.left) / box.width * list.length)))); };
  const title = `${unit === 'percent' ? 'Persen' : 'Halaman'} per ${STEP[step]}`;
  const plot = h('div', { class: 'columns', role: 'img', 'aria-label': `${title}, ${when({ from: list[0].from, to: list.at(-1).to })}. Terbanyak ${says(top)}`, style: { '--n': String(list.length) },
    onpointerdown: at, onpointermove: at, onpointerleave: ev => { if (ev.pointerType === 'mouse') show(null); } }, marks);
  show(null);
  return h('div', { class: 'chart' }, h('h3', null, title), line, plot, h('div', { class: 'ends mute', 'aria-hidden': 'true' }, h('span', null, dateText(list[0].from)), h('span', null, dateText(list.at(-1).to))));
}
