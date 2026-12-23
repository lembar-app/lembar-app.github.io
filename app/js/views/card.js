// #/story/putaran/<id>, #/story/kutipan/<id> and #/bulan/<YYYY-MM>/story: preview of a Story card, its colour, share and save (F19, F20, F30, F31).
import { h, mount } from '../dom.js';
import { href } from '../router.js';
import * as lib from '../library.js';
import * as quotes from '../quotes.js';
import * as covers from '../covers.js';
import * as cards from '../cards.js';
import * as lists from '../lists.js';
import { drawMonth } from '../monthcard.js';
import { drawList } from '../listcard.js';
import { CARD_COLORS } from '../logic/card.js';
import { summary, PHOTOS_MAX } from '../logic/monthly.js';
import { isMonth } from '../logic/streak.js';
import { todayLocal } from '../logic/rules.js';
import { monthText } from '../logic/format.js';
import { canShare, share, save } from '../share.js';
import { logError } from '../errorlog.js';
import { toast } from './parts.js';

/** The choice of colour under every card. */
export const colorChoice = changed => h('fieldset', { class: 'choices' }, h('legend', { class: 'visually-hidden' }, 'Warna kartu'),
  Object.entries(CARD_COLORS).map(([value, name]) => h('label', null, h('input', { type: 'radio', name: 'cardColor', value, checked: value === cards.cardColor.get(), onchange: () => { cards.cardColor.set(value); changed(); } }), h('span', null, name))));
/** Why a card has no picture of the cover, and what to do about it. */
export const coverNote = book => h('p', null, book.source === 'googlebooks' && book.coverUrl ? 'Sampul dari Google Books tidak bisa dimasukkan ke gambar. ' : 'Buku ini belum punya sampul yang tersimpan. ',
  h('a', { href: href('editBook', { bookId: book.id }) }, 'Tambahkan foto sampul'));

/**
 * @param {string} title page title
 * @param {() => Promise<object>} read book and what the card is about; asked again when something changed
 * @param {(data: object) => Promise<{ canvas: HTMLCanvasElement, picture: boolean, cut: boolean }>} draw
 * @param {{ alt: (data: object) => string, name?: (data: object) => string, suffix?: string, note?: (data: object, made: object) => any,
 *   refuse?: (data: object) => any, tools?: any, onClose?: () => void }} options `tools`: more controls under the colours
 */
function cardView(title, read, draw, { alt, name = data => data.book.title, suffix, note, refuse, tools, onClose }) {
  const body = h('div', { class: 'pad stack' });
  const picture = h('img', { class: 'card-img', width: 1080, height: 1920, alt: '' });
  const notes = h('div', { class: 'stack mute' });
  const status = h('p', { class: 'field-msg', role: 'status' });
  const shareBtn = h('button', { class: 'btn btn-wide', type: 'button', disabled: true, onclick: async () => {
    // Nothing may be waited for before share(): Android only opens its menu straight from a tap.
    try { await share(file); } catch (err) { logError(err, { where: 'card' }); save(file); toast('Menu bagikan gagal dibuka. Gambar disimpan ke Download.'); }
  } }, 'Bagikan');
  const saveBtn = h('button', { class: 'btn btn-line btn-wide', type: 'button', disabled: true, onclick: () => { save(file); toast('Gambar disimpan ke Download'); } }, 'Simpan gambar');
  const colors = colorChoice(() => show());
  let file = null;
  let url = null;
  let run = 0;
  let gone = false;

  async function make() {
    const mine = ++run;
    const old = () => gone || mine !== run;
    const data = await read();
    if (old()) return;
    const no = refuse?.(data);
    if (no) { mount(body, no); return; }
    picture.setAttribute('aria-busy', 'true');
    const made = await draw(data);
    const next = await cards.toFile(made.canvas, name(data), suffix);
    if (old()) return;
    if (url) URL.revokeObjectURL(url);
    file = next;
    url = URL.createObjectURL(file);
    picture.src = url;
    picture.alt = alt(data);
    picture.removeAttribute('aria-busy');
    const sharing = canShare(file);
    shareBtn.hidden = !sharing;
    saveBtn.classList.toggle('btn-line', sharing);
    shareBtn.disabled = saveBtn.disabled = false;
    status.textContent = '';
    mount(notes, note?.(data, made), made.cut && h('p', null, 'Kutipan ini terlalu panjang untuk satu kartu, jadi ujungnya dipotong.'),
      !made.picture && coverNote(data.book));
    if (!body.contains(picture)) mount(body, picture, colors, tools, notes, status, h('div', { class: 'stack' }, shareBtn, saveBtn));
    if (!made.picture) covers.retry(data.book);      // when it is found, onChange draws the card again
  }
  const show = () => { const made = make(); const mine = run; return made.catch(err => failed(err, mine)); };
  function failed(err, mine) {
    if (gone || mine !== run) return;
    if (!file) { mount(body, h('p', null, err.message), h('a', { class: 'btn', href: href('shelf') }, 'Buka rak')); return; }
    picture.removeAttribute('aria-busy');
    status.textContent = err.message;
  }
  show();
  const off = lib.onChange(show);
  return { title, back: true, body, show, dispose() { gone = true; off(); if (url) URL.revokeObjectURL(url); onClose?.(); } };
}

export const readingCardView = ({ readingId }) => cardView('Kartu ulasan', () => lib.getReading(readingId), cards.drawReading, {
  alt: ({ book }) => `Kartu Story untuk ${book.title}`,
  note: ({ reading: r }) => r.spoiler && r.review && h('p', null, 'Ulasan ini ditandai mengandung spoiler, jadi teksnya tidak masuk ke kartu.'),
  refuse: ({ book, reading }) => reading.status === 'want' && [h('h2', null, book.title), h('p', null, 'Kartu bisa dibuat setelah buku ini mulai dibaca.'), h('a', { class: 'btn', href: href('book', { bookId: book.id }) }, 'Buka buku')],
});

export const quoteCardView = ({ quoteId }) => cardView('Kartu kutipan', () => quotes.get(quoteId), cards.drawQuote, { alt: ({ book, quote }) => `Kartu Story kutipan dari ${book.title}: ${quote.text}`, suffix: 'kutipan' });

const withoutCover = n => n > 0 && h('p', null, `${n} buku tampil tanpa sampul karena gambarnya tidak tersimpan. Foto sampul bisa ditambahkan di Detail buku.`);

export const listCardView = ({ listId }) => cardView('Kartu list', () => lists.get(listId), drawList, {
  alt: ({ list, entries }) => `Kartu Story list ${list.title}, ${entries.length} buku`,
  name: ({ list }) => list.title,
  suffix: 'list',
  note: (_, made) => withoutCover(made.missing),
  refuse: ({ list, entries }) => !entries.length && [h('h2', null, list.title), h('p', null, 'Kartu bisa dibuat setelah list ini berisi buku.'), h('a', { class: 'btn', href: href('list', { listId: list.id }) }, 'Buka list')],
});

/** One month of reading, with up to four photos. The photos live only as long as this page (F31). */
export function monthCardView({ month }) {
  const thisMonth = todayLocal().slice(0, 7);
  const shown = isMonth(month) && month <= thisMonth ? month : thisMonth;
  const name = monthText(`${shown}-01`);
  let photos = [];
  let gone = false;
  const drop = list => list.forEach(p => p.close());
  const message = h('p', { class: 'field-msg', role: 'status' });
  const words = h('label', { class: 'btn btn-line btn-wide', for: 'month-photos' });
  const input = h('input', { type: 'file', id: 'month-photos', class: 'visually-hidden', accept: 'image/*', multiple: true, onchange: () => choose([...input.files]) });
  const clear = h('button', { class: 'link', type: 'button', onclick: () => use([], '') }, 'Hapus foto');
  const label = () => { words.textContent = photos.length ? 'Ganti foto' : `Tambah foto (maks. ${PHOTOS_MAX})`; clear.hidden = !photos.length; };

  function use(next, text) {
    const old = photos;
    photos = next;
    message.textContent = text;
    label();
    view.show().finally(() => drop(old));      // the card may still be drawing the old ones
  }
  async function choose(files) {
    input.value = '';      // the same photo can be picked again
    if (!files.length) return;
    message.textContent = 'Membuka foto…';
    const next = [];
    for (const f of files.slice(0, PHOTOS_MAX)) {      // one by one: a phone photo takes much memory while it opens
      const p = f.type !== 'image/svg+xml' && await createImageBitmap(f, { imageOrientation: 'from-image', resizeWidth: 1000, resizeQuality: 'high' }).catch(() => null);
      if (p) next.push(p);
    }
    if (gone) { drop(next); return; }
    const bad = Math.min(files.length, PHOTOS_MAX) - next.length;
    const text = [files.length > PHOTOS_MAX && `Hanya ${PHOTOS_MAX} foto pertama yang dipakai.`, bad > 0 && `${bad} foto tidak bisa dibuka.`].filter(Boolean).join(' ');
    if (next.length) use(next, text); else message.textContent = text;
  }
  label();
  const read = async () => {
    const [sessions, readings] = await Promise.all([lib.sessionsBetween(`${shown}-01`, `${shown}-31`), lib.allReadings()]);
    return { name, ...summary({ month: shown, readings, sessions }) };
  };
  const view = cardView('Kartu bulan', read, data => drawMonth(data, photos), {
    alt: d => `Kartu Story ${name}: ${d.totals.books} buku selesai, ${d.totals.days} hari membaca`,
    name: () => name,
    tools: h('div', { class: 'photos' }, input, words, clear, message, h('p', { class: 'mute' }, 'Foto hanya dipakai untuk gambar ini dan tidak disimpan di Lembar.')),
    note: (d, made) => withoutCover(made.missing),
    refuse: d => !d.weeks.some(w => w.bars.length) && [h('h2', null, name), h('p', null, 'Kartu bisa dibuat setelah ada buku yang dibaca di bulan ini.'), h('a', { class: 'btn', href: href('monthOf', { month: shown }) }, 'Buka Jejak Baca')],
    onClose: () => { gone = true; drop(photos); },
  });
  return view;
}
