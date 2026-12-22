// #/putaran/<id>/nilai: rating, liked, review and spoiler mark of one reading (F14, F15).
import { h, mount } from '../dom.js';
import { leave, href } from '../router.js';
import * as lib from '../library.js';
import { formDraft } from '../drafts.js';
import { formatRating, parseRating, RATING_MIN, RATING_MAX, REVIEW_MAX } from '../logic/rules.js';
import { field, showErrors, toast, restored } from './parts.js';

const START = 75;      // where the slider rests while there is no rating yet

function ratingField(value, changed) {
  const text = h('input', { name: 'rating', id: 'f-rating', type: 'text', inputmode: 'decimal', maxlength: '4', autocomplete: 'off', placeholder: '–', 'aria-label': 'Nilai, 1,0 sampai 10,0', 'aria-describedby': 'm-rating' });
  const slide = h('input', { type: 'range', min: RATING_MIN, max: RATING_MAX, 'aria-label': 'Geser nilai' });
  const clear = h('button', { class: 'link', type: 'button', onclick: () => set(null) }, 'Kosongkan nilai');
  const now = () => parseRating(text.value);
  const follow = () => {
    const v = now();
    slide.value = v >= RATING_MIN && v <= RATING_MAX ? v : START;
    slide.setAttribute('aria-valuetext', v === null ? 'belum dinilai' : text.value);
    clear.hidden = v === null;
  };
  function set(v, quiet) { text.value = v === null ? '' : formatRating(v); follow(); if (!quiet) changed(); }
  const step = n => { const v = now(); set(v === null || Number.isNaN(v) ? START : Math.min(RATING_MAX, Math.max(RATING_MIN, v + n))); };
  text.addEventListener('input', follow);
  text.addEventListener('focus', () => text.select());
  text.addEventListener('blur', () => { const v = now(); if (v >= RATING_MIN && v <= RATING_MAX) set(v); });
  slide.addEventListener('input', () => set(Number(slide.value)));
  // A tap where the handle already rests moves nothing, but it does mean "this value".
  slide.addEventListener('click', () => { if (now() === null) set(Number(slide.value)); });
  set(value, true);
  const el = h('div', { class: 'field' },
    h('div', { class: 'count' }, h('button', { type: 'button', 'aria-label': 'Kurangi 0,1', onclick: () => step(-1) }, '−'), text, h('button', { type: 'button', 'aria-label': 'Tambah 0,1', onclick: () => step(1) }, '+')),
    slide, h('p', { class: 'field-msg', id: 'm-rating', role: 'alert' }), clear);
  return { el, now };
}

const check = (name, label, checked, onchange) => h('label', { class: 'check' }, h('input', { type: 'checkbox', name, checked, onchange }), h('span', null, label));

export function reviewView({ readingId }, { opener } = {}) {
  const body = h('div', { class: 'pad stack' });
  const draft = formDraft(`review.${readingId}`);

  async function draw() {
    const { reading, book } = await lib.getReading(readingId);
    if (reading.status === 'want') {
      mount(body, h('h2', null, book.title), h('p', null, 'Buku ini belum mulai dibaca. Nilai dan ulasan bisa diisi setelah membacanya.'), h('a', { class: 'btn', href: href('book', { bookId: book.id }) }, 'Buka buku'));
      return;
    }
    const saved = draft.read();
    const start = saved ?? { rating: reading.rating, liked: reading.liked, review: reading.review, spoiler: reading.spoiler };
    const keep = () => draft.write(values());
    const rating = ratingField(start.rating, keep);
    const liked = check('liked', 'Suka buku ini', start.liked);
    const review = field('review', 'Ulasan', { class: 'long', maxlength: String(REVIEW_MAX), placeholder: 'Apa yang tertinggal setelah buku ini ditutup?' }, { tag: 'textarea' });
    const text = review.querySelector('textarea');
    text.value = start.review;
    const spoiler = check('spoiler', 'Mengandung spoiler', start.spoiler);
    const adapt = () => { spoiler.hidden = !text.value.trim(); };
    const on = label => label.querySelector('input').checked;
    // Text that is not a number stays NaN, which JSON would turn into "no rating"; the draft then simply has none.
    const values = () => ({ rating: rating.now(), liked: on(liked), review: text.value, spoiler: on(spoiler) });
    const general = h('p', { class: 'field-msg', role: 'alert' });
    const button = h('button', { class: 'btn btn-wide', type: 'submit' }, 'Simpan');
    const form = h('form', { class: 'stack form', novalidate: true, oninput: () => { adapt(); keep(); }, onsubmit: async ev => {
      ev.preventDefault();
      button.disabled = true;
      general.textContent = '';
      try {
        await lib.updateReading(readingId, values());
        draft.clear();
        toast('Penilaian tersimpan');
        leave('book', { bookId: book.id }, opener);
      } catch (err) { showErrors(form, err, general); button.disabled = false; }
    } }, rating.el, liked, review, spoiler, general, button);
    adapt();
    mount(body, h('h2', null, book.title), saved && restored(() => { draft.clear(); draw(); }), form);
  }
  draw().catch(err => mount(body, h('p', null, err.message), h('a', { class: 'btn', href: href('shelf') }, 'Buka rak')));
  return { title: 'Nilai dan ulasan', back: true, body };
}
