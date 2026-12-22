// #/story/putaran/<id> and #/story/kutipan/<id>: preview of a Story card, its colour, share and save (F19, F20).
import { h, mount } from '../dom.js';
import { href } from '../router.js';
import * as lib from '../library.js';
import * as quotes from '../quotes.js';
import * as covers from '../covers.js';
import * as cards from '../cards.js';
import { CARD_COLORS } from '../logic/card.js';
import { canShare, share, save } from '../share.js';
import { logError } from '../errorlog.js';
import { toast } from './parts.js';

/**
 * @param {string} title page title
 * @param {() => Promise<object>} read book and what the card is about; asked again when something changed
 * @param {(data: object) => Promise<{ canvas: HTMLCanvasElement, picture: boolean, cut: boolean }>} draw
 * @param {{ alt: (data: object) => string, suffix?: string, note?: (data: object) => any, refuse?: (data: object) => any }} options
 */
function cardView(title, read, draw, { alt, suffix, note, refuse }) {
  const body = h('div', { class: 'pad stack' });
  const picture = h('img', { class: 'card-img', width: 1080, height: 1920, alt: '' });
  const notes = h('div', { class: 'stack mute' });
  const status = h('p', { class: 'field-msg', role: 'status' });
  const shareBtn = h('button', { class: 'btn btn-wide', type: 'button', disabled: true, onclick: async () => {
    // Nothing may be waited for before share(): Android only opens its menu straight from a tap.
    try { await share(file); } catch (err) { logError(err, { where: 'card' }); save(file); toast('Menu bagikan gagal dibuka. Gambar disimpan ke Download.'); }
  } }, 'Bagikan');
  const saveBtn = h('button', { class: 'btn btn-line btn-wide', type: 'button', disabled: true, onclick: () => { save(file); toast('Gambar disimpan ke Download'); } }, 'Simpan gambar');
  const colors = h('fieldset', { class: 'choices' }, h('legend', { class: 'visually-hidden' }, 'Warna kartu'),
    Object.entries(CARD_COLORS).map(([value, name]) => h('label', null, h('input', { type: 'radio', name: 'cardColor', value, checked: value === cards.cardColor.get(), onchange: () => { cards.cardColor.set(value); show(); } }), h('span', null, name))));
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
    const next = await cards.toFile(made.canvas, data.book.title, suffix);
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
    mount(notes, note?.(data), made.cut && h('p', null, 'Kutipan ini terlalu panjang untuk satu kartu, jadi ujungnya dipotong.'),
      !made.picture && h('p', null, data.book.source === 'googlebooks' && data.book.coverUrl ? 'Sampul dari Google Books tidak bisa dimasukkan ke gambar. ' : 'Buku ini belum punya sampul yang tersimpan. ',
        h('a', { href: href('editBook', { bookId: data.book.id }) }, 'Tambahkan foto sampul')));
    if (!body.contains(picture)) mount(body, picture, colors, notes, status, h('div', { class: 'stack' }, shareBtn, saveBtn));
    if (!made.picture) covers.retry(data.book);      // when it is found, onChange draws the card again
  }
  const show = () => make().catch(err => {
    if (gone) return;
    if (!file) { mount(body, h('p', null, err.message), h('a', { class: 'btn', href: href('shelf') }, 'Buka rak')); return; }
    picture.removeAttribute('aria-busy');
    status.textContent = err.message;
  });
  show();
  const off = lib.onChange(show);
  return { title, back: true, body, dispose() { gone = true; off(); if (url) URL.revokeObjectURL(url); } };
}

export const readingCardView = ({ readingId }) => cardView('Kartu ulasan', () => lib.getReading(readingId), cards.drawReading, {
  alt: ({ book }) => `Kartu Story untuk ${book.title}`,
  note: ({ reading: r }) => r.spoiler && r.review && h('p', null, 'Ulasan ini ditandai mengandung spoiler, jadi teksnya tidak masuk ke kartu.'),
  refuse: ({ book, reading }) => reading.status === 'want' && [h('h2', null, book.title), h('p', null, 'Kartu bisa dibuat setelah buku ini mulai dibaca.'), h('a', { class: 'btn', href: href('book', { bookId: book.id }) }, 'Buka buku')],
});

export const quoteCardView = ({ quoteId }) => cardView('Kartu kutipan', () => quotes.get(quoteId), cards.drawQuote, { alt: ({ book, quote }) => `Kartu Story kutipan dari ${book.title}: ${quote.text}`, suffix: 'kutipan' });
