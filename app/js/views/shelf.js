// #/rak: every book, by status, with search and more filters (F21).
import { h, mount, icon } from '../dom.js';
import { href } from '../router.js';
import * as lib from '../library.js';
import { STATUS_NAME, monthText } from '../logic/format.js';
import { formatRating } from '../logic/rules.js';
import { coverSet, edge } from './parts.js';

const PAGE = 60;      // B4
const SORT_NAME = { recent: 'Terakhir diubah', finished: 'Tanggal selesai', title: 'Judul', author: 'Penulis', rating: 'Nilai tertinggi' };
const RATED = { 90: '9,0 ke atas', 80: '8,0 ke atas', 70: '7,0 ke atas', 60: '6,0 ke atas', low: 'Di bawah 6,0', liked: 'Disukai' };
const ratedFilter = k => (k === 'low' ? { ratingMax: 59 } : k === 'liked' ? { liked: true } : k ? { ratingMin: Number(k) } : {});
// What the shelf shows, kept while the app is open so that Back returns to the same place.
let state = { q: '', status: '', genre: '', year: '', rated: '', sort: '', pages: 1, scroll: 0 };

const caption = ({ current, progress, rating }, byRating) => (byRating && rating ? formatRating(rating) : current.rating ? formatRating(current.rating)
  : current.status === 'reading' ? (progress === null ? `Halaman ${current.position}` : `${Math.floor(progress * 100)}%`) : STATUS_NAME[current.status]);

export function shelfView(_, { from } = {}) {
  if (!['book', 'reading', 'editBook', 'editReading'].includes(from)) state = { ...state, pages: 1, scroll: 0 };
  const covers = coverSet();
  const body = h('div');
  const grid = h('div', { class: 'stack' });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Status' });
  const more = h('div', { class: 'pair' });
  const moreName = h('summary');
  let gone = false;
  let run = 0;

  const set = change => { state = { ...state, pages: 1, ...change }; draw(); };
  const search = h('input', { type: 'search', placeholder: 'Cari judul atau penulis', 'aria-label': 'Cari judul atau penulis', value: state.q, autocomplete: 'off', oninput: () => set({ q: search.value }) });
  const page = h('div', { class: 'pad stack' }, search, chips, h('details', { open: Boolean(state.genre || state.year || state.rated || state.sort) }, moreName, more), grid);
  const select = (name, label, options) => h('label', null, label, h('select', { onchange: ev => set({ [name]: ev.target.value }) }, options.map(([v, text]) => h('option', { value: v, selected: v === state[name] }, text))));

  const tile = v => h('a', { href: href('book', { bookId: v.book.id }) }, covers.of(v.book),
    v.current.status === 'reading' && edge(v.progress), h('b', null, v.book.title), h('span', { class: 'mute' }, caption(v, state.rated || state.sort === 'rating')));

  async function draw() {
    const mine = ++run;
    const { counts, genres, years } = await lib.shelfFacets();
    if (gone || mine !== run) return;
    if (!counts.all) {
      mount(body, h('div', { class: 'empty' }, edge(0, { tall: true }), h('h2', null, 'Rak masih kosong'), h('p', null, 'Buku yang ditambahkan akan berjajar di sini.'), h('a', { class: 'btn', href: href('add') }, icon('plus'), 'Tambah buku')));
      return;
    }
    // Choices can disappear when a book is deleted or changed.
    if (state.genre && !genres.includes(state.genre)) state.genre = '';
    if (state.year && !years.includes(state.year)) state.year = '';
    const sort = state.sort || (state.status === 'finished' ? 'finished' : 'recent');
    const list = await lib.listBooks({ limit: PAGE * state.pages, sort, filter: { q: state.q, status: state.status, genre: state.genre, year: state.year, ...ratedFilter(state.rated) } });
    if (gone || mine !== run) return;

    if (!page.isConnected) mount(body, page);
    mount(chips, [['', `Semua ${counts.all}`], ...Object.entries(STATUS_NAME).map(([k, name]) => [k, `${name} ${counts[k]}`])]
      .map(([k, text]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(state.status === k), onclick: () => set({ status: k }) }, text)));
    const active = [state.genre, state.year, RATED[state.rated], state.sort && SORT_NAME[state.sort]].filter(Boolean);
    mount(moreName, active.length ? `Saring dan urutkan: ${active.join(', ')}` : 'Saring dan urutkan');
    if (!more.contains(document.activeElement)) {
      mount(more, select('sort', 'Urutan', [['', 'Otomatis'], ...Object.entries(SORT_NAME)]),
        select('year', 'Tahun selesai', [['', 'Semua'], ...years.map(y => [y, y])]),
        select('rated', 'Penilaian', [['', 'Semua'], ...['90', '80', '70', '60', 'low', 'liked'].map(k => [k, RATED[k]])]),
        select('genre', 'Genre', [['', 'Semua'], ...genres.map(g => [g, g])]));
    }

    covers.clear();
    const groups = [];      // finished books by month, everything else as one group
    for (const v of list.items) {
      const name = sort !== 'finished' ? '' : v.current.status === 'finished' && v.current.finishedOn ? monthText(v.current.finishedOn) : 'Tanpa tanggal';
      if (groups.at(-1)?.name !== name) groups.push({ name, items: [] });
      groups.at(-1).items.push(v);
    }
    mount(grid, list.total ? null : h('p', null, 'Tidak ada buku yang cocok.'),
      groups.map(g => h('section', { class: 'stack' }, g.name && h('h2', null, g.name), h('div', { class: 'shelf' }, g.items.map(tile)))),
      list.total > list.items.length && h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => { state.pages++; draw(); } }, `Tampilkan lagi (${list.total - list.items.length})`));
  }

  const fail = err => { if (!gone) mount(body, h('p', { class: 'pad' }, err.message)); };
  const first = draw().catch(fail);
  const off = lib.onChange(() => draw().catch(fail));
  return {
    title: 'Rak',
    action: { text: 'List', href: href('lists') },
    body,
    shown: () => { const y = state.scroll; first.then(() => { if (!gone && y) scrollTo(0, y); }); },
    dispose() { gone = true; state.scroll = scrollY; off(); covers.dispose(); },
  };
}
