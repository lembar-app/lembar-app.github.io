// Beranda, Rak, Bulan, Kutipan and Pengaturan before their own step is built: they say what will be here.
import { h, icon } from '../dom.js';
import { href } from '../router.js';
import { APP_VERSION } from '../../version.js';

/** Book edge (the app's signature, docs/design/12): pages read are coloured, `value` is 0–1. */
export function edge(value, { tall = false } = {}) {
  return h('div', { class: ['edge', tall && 'edge-tall'], style: { '--p': `${value * 100}%` }, 'aria-hidden': 'true' }, h('i'));
}

const page = (title, heading, text, action) => () => ({
  title,
  body: h('div', { class: 'empty' }, edge(0, { tall: true }), h('h2', null, heading), h('p', null, text), action?.()),
});
const addLink = () => h('a', { class: 'btn', href: href('add') }, icon('plus'), 'Tambah buku');

export const homeView = page('Lembar', 'Buku apa yang sedang di tanganmu?', 'Buku yang sedang dibaca, streak, dan timer fokus akan tampil di sini. Untuk sekarang, coba dulu scan barcodenya.', addLink);
export const shelfView = page('Rak', 'Rak masih kosong', 'Menyimpan buku dibuat di Langkah 02 sampai 04.', addLink);
export const monthView = page('Bulan', 'Belum ada hari baca', 'Kalender streak dibuat di Langkah 05.');
export const quotesView = page('Kutipan', 'Belum ada kutipan', 'Menyimpan kutipan dibuat di Langkah 07.');
export const settingsView = () => ({
  title: 'Pengaturan',
  back: true,
  body: h('div', { class: 'pad stack' }, h('p', null, 'Backup dan pengaturan lain dibuat di Langkah 08.'), h('p', { class: 'mute' }, `Lembar ${APP_VERSION}`)),
});
