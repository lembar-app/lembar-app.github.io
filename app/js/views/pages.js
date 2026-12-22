// Beranda, Rak, Bulan, Kutipan and Pengaturan before their own step is built: they say what will be here.
import { h, mount, icon } from '../dom.js';
import { href } from '../router.js';
import { APP_VERSION } from '../../version.js';
import { googlePanel, comparePanel } from './sources.js';

/** Book edge (the app's signature, docs/design/12): pages read are coloured, `value` is 0–1. */
export function edge(value, { tall = false } = {}) {
  return h('div', { class: ['edge', tall && 'edge-tall'], style: { '--p': `${value * 100}%` }, 'aria-hidden': 'true' }, h('i'));
}

const page = (title, heading, text, action) => () => ({
  title,
  body: h('div', { class: 'empty' }, edge(0, { tall: true }), h('h2', null, heading), h('p', null, text), action?.()),
});
const addLink = () => h('a', { class: 'btn', href: href('add') }, icon('plus'), 'Tambah buku');

export const homeView = page('Lembar', 'Buku apa yang sedang di tanganmu?', 'Buku yang sedang dibaca, streak, dan timer fokus akan tampil di sini. Untuk sekarang, coba dulu cari bukumu.', addLink);
export const shelfView = page('Rak', 'Rak masih kosong', 'Menyimpan buku dibuat di Langkah 04.', addLink);
export const monthView = page('Bulan', 'Belum ada hari baca', 'Kalender streak dibuat di Langkah 05.');
export const quotesView = page('Kutipan', 'Belum ada kutipan', 'Menyimpan kutipan dibuat di Langkah 07.');

/** Temporary panel for Langkah 02; it goes away with storage-check.js in Langkah 04. */
function storagePanel() {
  const status = h('p', { class: 'mute', role: 'status' }, 'Memeriksa sisa uji sebelumnya…');
  const list = h('ul', { class: 'log' });
  const button = h('button', { class: 'btn', type: 'button', disabled: true, onclick: start }, 'Uji penyimpanan');
  const module = import('../storage-check.js');
  const when = at => new Date(at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
  const fail = e => { status.textContent = `GAGAL: ${e.message}`; };

  module.then(m => m.lastRun()).then(at => {
    status.textContent = at ? `Uji pada ${when(at)} masih tersimpan.` : 'Belum pernah diuji di browser ini.';
  }, fail).finally(() => { button.disabled = false; });

  async function start() {
    button.disabled = true;
    mount(list);
    status.textContent = 'Menguji…';
    try {
      const failed = await (await module).run(r => list.append(h('li', null, h('span', null, r.name, r.detail && h('small', { class: 'mute' }, ` ${r.detail}`)), h('b', null, r.ok ? 'LULUS' : 'GAGAL'))));
      status.textContent = failed ? `${failed} pemeriksaan GAGAL.` : 'Semua LULUS. Tutup browser, buka lagi halaman ini, dan waktu uji ini harus masih tercatat.';
    } catch (e) { fail(e); }
    button.disabled = false;
  }
  return h('section', { class: 'stack' }, h('h2', null, 'Uji penyimpanan'), h('p', null, 'Memakai database terpisah. Data bukumu tidak disentuh.'), button, status, list);
}

export const settingsView = () => ({
  title: 'Pengaturan',
  back: true,
  body: h('div', { class: 'pad stack stack-l' }, googlePanel(), comparePanel(), storagePanel(), h('p', null, 'Backup dan pengaturan lain dibuat di Langkah 08.'), h('p', { class: 'mute' }, `Lembar ${APP_VERSION}`)),
});
