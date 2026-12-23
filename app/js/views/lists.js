// #/list: every list. #/list/<id>: one list, its order, and what can be done with it (F22).
import { h, mount, icon } from '../dom.js';
import { go, href } from '../router.js';
import * as lib from '../library.js';
import * as lists from '../lists.js';
import { formatRating } from '../logic/rules.js';
import { LIST_KINDS, LIST_TITLE_MAX } from '../logic/list.js';
import { logError } from '../errorlog.js';
import { coverSet, edge, field, sheet, showErrors, toast } from './parts.js';

const about = ({ kind }, n) => `${LIST_KINDS[kind]}, ${n ? `${n.toLocaleString('id-ID')} buku` : 'belum ada buku'}`;
const failed = err => { logError(err, { where: 'lists' }); toast(err.message); };

/** Name and kind. Without `list` a new one is made, which may start with a book. */
function openForm(list = null, bookId = null) {
  sheet(list ? 'Ubah list' : 'Buat list', close => {
    const title = field('title', 'Nama list', { maxlength: String(LIST_TITLE_MAX), value: list?.title, placeholder: 'Misalnya: Favorit 2026' });
    const general = h('p', { class: 'field-msg', role: 'alert' });
    const save = h('button', { class: 'btn btn-wide', type: 'submit' }, list ? 'Simpan' : 'Buat list');
    const form = h('form', { class: 'stack form', novalidate: true, onsubmit: async ev => {
      ev.preventDefault();
      save.disabled = true;
      const input = { title: form.elements.title.value, kind: form.elements.kind.value };
      try {
        const made = list ? await lists.update(list.id, input) : await lists.create(input, bookId);
        close();
        if (!list) go('list', { listId: made.id });
        toast(list ? 'List diperbarui' : 'List dibuat');
      } catch (err) { showErrors(form, err, general); save.disabled = false; }
    } },
    h('h2', { tabindex: '-1', autofocus: true }, list ? 'Ubah list' : 'List baru'), title,
    h('fieldset', { class: 'choices' }, h('legend', null, 'Jenis'), Object.entries(LIST_KINDS).map(([value, name]) => h('label', null, h('input', { type: 'radio', name: 'kind', value, checked: value === (list?.kind ?? 'ranked') }), h('span', null, name)))),
    general, save, h('div', null, h('button', { class: 'link', type: 'button', onclick: close }, 'Batal')));
    return form;
  });
}

/** One tick box per row; it saves at once and goes back when that fails. */
function pickRow(checked, change, ...content) {
  const box = h('input', { type: 'checkbox', checked, onchange: async () => {
    box.disabled = true;
    try { await change(box.checked); } catch (err) { box.checked = !box.checked; failed(err); }
    box.disabled = false;
    box.focus();
  } });
  return h('label', null, box, content);
}

/** From Detail buku: which lists hold this book. */
export async function openLists(book) {
  let found;
  try { found = await lists.all(); } catch (err) { failed(err); return; }
  if (!found.length) { openForm(null, book.id); return; }
  sheet('Masukkan ke list', close => h('div', { class: 'stack' },
    h('h2', { tabindex: '-1', autofocus: true }, 'Masukkan ke list'), h('p', { class: 'mute' }, book.title),
    h('div', { class: 'picks' }, found.map(({ list, entries }) => pickRow(list.items.includes(book.id), on => (on ? lists.put(list.id, book.id) : lists.take(list.id, book.id)),
      h('span', null, h('b', null, list.title), h('span', { class: 'mute' }, about(list, entries.length)))))),
    h('button', { class: 'btn btn-wide', type: 'button', onclick: close }, 'Selesai'),
    h('button', { class: 'link', type: 'button', onclick: () => { close(); openForm(null, book.id); } }, 'Buat list baru')));
}

const PICKS = 60;
/** Choose books for a list, the best rated first. */
async function openPicker(list) {
  let views;
  try { views = (await lib.listBooks({ limit: Infinity, sort: 'rating' })).items; } catch (err) { failed(err); return; }
  const inside = new Set(list.items);
  sheet('Tambah buku', close => {
    const rows = h('div', { class: 'picks' });
    const search = h('input', { type: 'search', placeholder: 'Cari judul atau penulis', 'aria-label': 'Cari judul atau penulis', autocomplete: 'off', oninput: () => draw() });
    async function draw() {
      const q = search.value;
      const found = q.trim() ? (await lib.listBooks({ limit: Infinity, sort: 'rating', filter: { q } })).items : views;
      if (q !== search.value) return;
      mount(rows, found.slice(0, PICKS).map(({ book, rating }) => pickRow(inside.has(book.id), async on => {
        await (on ? lists.put(list.id, book.id) : lists.take(list.id, book.id));
        on ? inside.add(book.id) : inside.delete(book.id);
      }, h('span', null, h('b', null, book.title), h('span', { class: 'mute' }, book.authors.join(', '))), rating !== null && h('b', null, formatRating(rating)))),
      !found.length && h('p', { class: 'mute' }, 'Tidak ada buku yang cocok.'),
      found.length > PICKS && h('p', { class: 'mute' }, `${found.length - PICKS} buku lain tidak ditampilkan. Cari judulnya.`));
    }
    draw();
    return h('div', { class: 'stack' }, h('h2', { tabindex: '-1', autofocus: true }, 'Tambah buku'), search, rows, h('button', { class: 'btn btn-wide', type: 'button', onclick: close }, 'Selesai'));
  });
}

export function listsView() {
  const covers = coverSet();
  const body = h('div');
  let gone = false;
  let run = 0;
  async function draw() {
    const mine = ++run;
    const [found, { counts }] = await Promise.all([lists.all(), lib.shelfFacets()]);
    if (gone || mine !== run) return;
    covers.clear();
    const make = h('button', { class: 'btn btn-wide', type: 'button', onclick: () => openForm() }, icon('plus'), 'Buat list');
    if (!found.length) {
      mount(body, h('div', { class: 'empty' }, edge(0, { tall: true }), h('h2', null, 'Belum ada list'), h('p', null, 'Kumpulkan buku dari rakmu, dengan atau tanpa peringkat, lalu bagikan sebagai kartu Story.'),
        counts.all ? make : h('a', { class: 'btn', href: href('add') }, icon('plus'), 'Tambah buku dulu')));
      return;
    }
    mount(body, h('div', { class: 'pad stack' }, make, h('div', null, found.map(({ list, entries }) => h('a', { class: 'list-card', href: href('list', { listId: list.id }) },
      entries.length > 0 && h('span', { class: 'strip' }, entries.slice(0, 5).map(({ book }) => covers.of(book))),
      h('span', null, h('b', null, list.title)), h('span', { class: 'mute' }, about(list, entries.length)))))));
  }
  const fail = err => { if (!gone) mount(body, h('p', { class: 'pad' }, err.message)); };
  draw().catch(fail);
  const off = lib.onChange(() => draw().catch(fail));
  return { title: 'List', back: true, body, dispose() { gone = true; off(); covers.dispose(); } };
}

export function listView({ listId }) {
  const covers = coverSet();
  const body = h('div');
  const places = h('ol', { class: 'places' });
  const live = h('p', { class: 'visually-hidden', role: 'status' });
  const top = h('div', { class: 'stack' });
  const bottom = h('div', { class: 'stack' });
  const rows = new Map();      // book id → { key, li }: kept between draws, so that covers do not flicker
  let shown = null;
  let gone = false;
  let deleted = false;
  let drag = null;
  let storing = 0;      // moves on their way to the database; until they are in, the page is ahead of it
  let run = 0;

  const order = () => [...places.children].map(li => li.dataset.id);
  const titleOf = id => rows.get(id).title;

  /** The page already shows the new order; this stores it. */
  async function store(bookId) {
    const to = order().indexOf(bookId);
    live.textContent = `${titleOf(bookId)} sekarang di urutan ${to + 1}.`;
    storing++;
    try { await lists.put(listId, bookId, to); } catch (err) { failed(err); }
    if (!--storing) again();
  }
  function move(li, to) {
    const others = [...places.children].filter(x => x !== li);
    const at = Math.max(0, Math.min(others.length, to));
    if (places.children[at] === li) return;
    places.insertBefore(li, others[at] ?? null);
    li.querySelector('button').focus();
    li.scrollIntoView({ block: 'nearest' });
    store(li.dataset.id);
  }

  function openActions(li) {
    const id = li.dataset.id;
    const at = order().indexOf(id);
    const last = places.children.length - 1;
    sheet('Atur buku', close => {
      const act = (text, on, how, main = false) => on && h('button', { class: ['btn', 'btn-wide', !main && 'btn-line'], type: 'button', onclick: () => { close(); how(); } }, text);
      return h('div', { class: 'stack' }, h('h2', { tabindex: '-1', autofocus: true }, titleOf(id)), h('p', { class: 'mute' }, `Urutan ${at + 1} dari ${last + 1}`),
        act('Naikkan', at > 0, () => move(li, at - 1)), act('Turunkan', at < last, () => move(li, at + 1)),
        act('Ke paling atas', at > 1, () => move(li, 0)), act('Ke paling bawah', at < last - 1, () => move(li, last)),
        act('Keluarkan dari list', true, async () => { try { const { undo } = await lists.take(listId, id); toast('Dikeluarkan dari list', undo); } catch (err) { failed(err); } }),
        h('button', { class: 'link', type: 'button', onclick: close }, 'Batal'));
    });
  }

  /** Dragging by the handle. The row follows the finger and changes place when it passes the middle of its neighbour. */
  function startDrag(ev, li, grip) {
    if (ev.button !== 0 || drag) return;
    const d = drag = { y: ev.clientY, from: ev.clientY, grab: ev.clientY - li.getBoundingClientRect().top, before: order().join(), moved: false, frame: 0 };
    grip.setPointerCapture(ev.pointerId);
    const follow = () => {
      li.style.transform = '';
      const h2 = li.offsetHeight / 2;
      for (;;) {
        const middle = d.y - d.grab + h2;
        const [prev, next] = [li.previousElementSibling, li.nextElementSibling];
        const mid = el => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
        if (prev && middle < mid(prev)) places.insertBefore(li, prev);
        else if (next && middle > mid(next)) places.insertBefore(next, li);
        else break;
      }
      li.style.transform = `translateY(${d.y - d.grab - li.getBoundingClientRect().top}px)`;
    };
    const tick = () => {      // near the top or bottom of the screen the page scrolls along
      const by = d.y < 110 ? -10 : d.y > innerHeight - 130 ? 10 : 0;
      if (by) { scrollBy(0, by); follow(); }
      d.frame = requestAnimationFrame(tick);
    };
    const onMove = e => {
      d.y = e.clientY;
      if (!d.moved && Math.abs(d.y - d.from) > 6) { d.moved = true; li.classList.add('moving'); d.frame = requestAnimationFrame(tick); }
      if (d.moved) follow();
    };
    const end = () => {
      for (const t of ['pointermove', 'pointerup', 'pointercancel']) grip.removeEventListener(t, t === 'pointermove' ? onMove : end);
      cancelAnimationFrame(d.frame);
      li.classList.remove('moving');
      li.style.transform = '';
      drag = null;
      if (!d.moved) return;
      grip.addEventListener('click', stop, { capture: true, once: true });      // a drag is not a tap
      setTimeout(() => grip.removeEventListener('click', stop, { capture: true }));
      if (order().join() !== d.before) store(li.dataset.id); else again();
    };
    const stop = e => { e.preventDefault(); e.stopImmediatePropagation(); };
    grip.addEventListener('pointermove', onMove);
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
  }

  function rowOf({ book, rating }) {
    const key = JSON.stringify([book.title, book.authors, rating]);
    const old = rows.get(book.id);
    if (old?.key === key) return old.li;
    const li = h('li', { dataset: { id: book.id } }, h('a', { href: href('book', { bookId: book.id }) }, covers.of(book),
      h('span', null, h('b', null, book.title), h('span', { class: 'mute' }, book.authors.join(', '))), rating !== null && h('strong', { 'aria-label': `Nilai ${formatRating(rating)}` }, formatRating(rating))));
    const grip = h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Pindahkan atau keluarkan ${book.title}`, onclick: () => openActions(li),
      onpointerdown: ev => startDrag(ev, li, grip),
      onkeydown: ev => {
        const by = { ArrowUp: -1, ArrowDown: 1 }[ev.key];
        if (by) { ev.preventDefault(); move(li, order().indexOf(book.id) + by); }
      } }, icon('grip'));
    li.append(grip);
    rows.set(book.id, { key, li, title: book.title });
    return li;
  }

  async function remove() {
    deleted = true;
    try {
      const { undo } = await lists.remove(listId);
      go('lists', {}, { replace: true });
      toast(`List “${shown.title}” dihapus`, undo);
    } catch (err) { deleted = false; failed(err); }
  }

  async function draw() {
    const mine = ++run;
    if (deleted) return;
    const { list, entries } = await lists.get(listId);
    if (gone || deleted || drag || storing || mine !== run) return;
    shown = list;
    places.className = list.kind === 'ranked' ? 'places ranked' : 'places';
    const next = entries.map(rowOf);
    if (next.length !== places.children.length || next.some((li, i) => places.children[i] !== li)) mount(places, next);
    const add = h('button', { class: ['btn', 'btn-wide', entries.length > 0 && 'btn-line'], type: 'button', onclick: () => openPicker(shown) }, icon('plus'), 'Tambah buku');
    mount(top, h('h2', null, list.title), h('p', { class: 'mute' }, about(list, entries.length)),
      entries.length > 0 && h('a', { class: 'btn btn-wide', href: href('listCard', { listId }) }, 'Buat kartu Story'), add,
      entries.length > 1 && h('p', { class: 'mute' }, 'Seret garis tiga untuk mengubah urutan, atau ketuk untuk pilihan lain.'));
    mount(bottom, h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => openForm(shown) }, 'Ubah nama dan jenis'), h('button', { class: 'link', type: 'button', onclick: remove }, 'Hapus list'));
    if (!places.isConnected) mount(body, h('div', { class: 'pad stack stack-l' }, top, places, live, bottom));
  }
  const fail = err => { if (!gone) mount(body, h('div', { class: 'pad stack' }, h('p', null, err.message), h('a', { class: 'btn', href: href('lists') }, 'Buka semua list'))); };
  const again = () => draw().catch(fail);
  again();
  const off = lib.onChange(again);
  return { title: 'Isi list', back: true, body, dispose() { gone = true; off(); covers.dispose(); } };
}
