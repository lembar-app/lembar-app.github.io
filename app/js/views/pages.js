// Beranda, Bulan, Kutipan and Pengaturan before their own step is built: they say what will be here.
import { h, icon } from '../dom.js';
import { href } from '../router.js';
import { APP_VERSION } from '../../version.js';
import { googlePanel } from './sources.js';
import { edge } from './parts.js';

const page = (title, heading, text, action) => () => ({
  title,
  body: h('div', { class: 'empty' }, edge(0, { tall: true }), h('h2', null, heading), h('p', null, text), action?.()),
});
const addLink = () => h('a', { class: 'btn', href: href('add') }, icon('plus'), 'Tambah buku');

export const homeView = page('Lembar', 'Buku apa yang sedang di tanganmu?', 'Buku yang sedang dibaca dan streak akan tampil di sini mulai Langkah 05. Sekarang buku sudah bisa disimpan di Rak.', addLink);
export const monthView = page('Bulan', 'Belum ada hari baca', 'Kalender streak dibuat di Langkah 05.');
export const quotesView = page('Kutipan', 'Belum ada kutipan', 'Menyimpan kutipan dibuat di Langkah 07.');

export const settingsView = () => ({
  title: 'Pengaturan',
  back: true,
  body: h('div', { class: 'pad stack stack-l' }, googlePanel(), h('p', null, 'Backup dan pengaturan lain dibuat di Langkah 08.'), h('p', { class: 'mute' }, `Lembar ${APP_VERSION}`)),
});
