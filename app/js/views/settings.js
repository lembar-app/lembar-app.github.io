// #/pengaturan: backup, theme, Google Books key, storage and error report (F24; docs/design/07 "Pemantauan").
import { h, mount } from '../dom.js';
import * as lib from '../library.js';
import { health } from '../backup.js';
import * as pwa from '../pwa.js';
import { listErrors, errorsAsText, clearErrors } from '../errorlog.js';
import { APP_VERSION } from '../../version.js';
import { googlePanel } from './sources.js';
import { backupPanel, sizeText } from './backup.js';
import { cardName } from '../cards.js';
import { CARD_NAME_MAX } from '../logic/card.js';
import { field, toast } from './parts.js';

const THEMES = { auto: 'Ikuti HP', light: 'Terang', dark: 'Gelap' };

function themePanel() {
  const now = window.lembarTheme.get();
  return h('section', { class: 'stack' }, h('h2', null, 'Tampilan'), h('fieldset', { class: 'choices thirds' }, h('legend', { class: 'visually-hidden' }, 'Tampilan'),
    Object.entries(THEMES).map(([value, name]) => h('label', null, h('input', { type: 'radio', name: 'theme', value, checked: value === now, onchange: () => window.lembarTheme.set(value) }), h('span', null, name)))));
}

function cardPanel() {
  const name = field('cardName', 'Nama di kartu', { type: 'text', maxlength: String(CARD_NAME_MAX), value: cardName.get(), onchange: ev => { cardName.set(ev.target.value.trim()); toast('Nama di kartu tersimpan'); } }, { hint: 'Tampil di kartu Story yang dibagikan. Kosongkan bila tidak perlu.' });
  return h('section', { class: 'stack' }, h('h2', null, 'Kartu Story'), name);
}

function storagePanel() {
  const data = h('dl', { class: 'data' });
  const refresh = s => {
    const rows = {
      Isi: `${s.books} buku, ${s.sessions} sesi, ${s.quotes} kutipan`,
      Terpakai: s.usage === null ? 'Tidak diketahui' : sizeText(s.usage),
      Perlindungan: s.persisted ? 'Browser tidak akan menghapusnya sendiri' : 'Browser bisa menghapusnya bila HP penuh. Backup tetap perlu.',
    };
    mount(data, Object.entries(rows).map(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
  };
  return { el: h('section', { class: 'stack' }, h('h2', null, 'Penyimpanan'), data), refresh };
}

const OFFLINE = { ready: 'Siap. Hanya pencarian buku dan cover baru yang butuh internet.', pending: 'Sedang disiapkan…', off: 'Dimatikan di server lokal.', none: 'Tidak didukung browser ini.' };

function appPanel() {
  const data = h('dl', { class: 'data' });
  const note = h('p', { class: 'field-msg', role: 'status' });
  const update = h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: async () => {
    if (pwa.state().update) { pwa.applyUpdate(); return; }
    update.disabled = true;
    note.textContent = 'Memeriksa…';
    try { note.textContent = await pwa.checkForUpdate() ? 'Versi baru sudah siap.' : 'Ini versi terbaru.'; } catch { note.textContent = 'Versi baru belum bisa diambil. Periksa internet, lalu coba lagi nanti.'; }
    update.disabled = false;
  } });
  const install = h('div', { class: 'stack' });
  const draw = () => {
    const s = pwa.state();
    mount(data, h('dt', null, 'Versi'), h('dd', null, `Lembar ${APP_VERSION}`), h('dt', null, 'Tanpa internet'), h('dd', null, OFFLINE[s.worker]));
    update.hidden = s.worker !== 'ready';
    update.textContent = s.update ? 'Muat ulang ke versi baru' : 'Periksa versi baru';
    mount(install, !s.installed && (s.canInstall
      ? h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => pwa.install() }, 'Pasang di layar utama')
      : h('p', { class: 'mute' }, 'Untuk memasang Lembar di layar utama, buka menu browser lalu pilih Tambahkan ke layar utama atau Instal aplikasi.')));
  };
  draw();
  return { el: h('section', { class: 'stack' }, h('h2', null, 'Aplikasi'), data, update, note, install), dispose: pwa.onChange(draw) };
}

function errorPanel() {
  const el = h('section', { class: 'stack' });
  const draw = () => {
    const list = listErrors();
    mount(el, h('h2', null, 'Laporan error'), !list.length ? h('p', null, 'Tidak ada error tercatat.') : [
      h('p', null, `${list.length} error tercatat di HP ini. Isinya tidak memuat judul, ulasan, atau key.`),
      h('details', null, h('summary', null, 'Lihat laporan'), h('pre', { class: 'report', tabindex: '0' }, errorsAsText(list))),
      h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: async () => {
        try { await navigator.clipboard.writeText(errorsAsText(list)); toast('Laporan disalin'); } catch { el.querySelector('details').open = true; toast('Tidak bisa menyalin. Pilih teksnya sendiri.'); }
      } }, 'Salin laporan'),
      h('button', { class: 'link', type: 'button', onclick: () => { clearErrors(); draw(); } }, 'Hapus laporan'),
    ]);
  };
  draw();
  return el;
}

export function settingsView() {
  const backup = backupPanel();
  const storage = storagePanel();
  const app = appPanel();
  let gone = false;
  const refresh = () => health().then(s => { if (!gone) { backup.refresh(s); storage.refresh(s); } }, err => { if (!gone) toast(err.message); });
  refresh();
  const off = lib.onChange(refresh);
  return {
    title: 'Pengaturan', back: true,
    body: h('div', { class: 'pad stack stack-l' }, backup.el, themePanel(), cardPanel(), googlePanel(), storage.el, app.el, errorPanel()),
    dispose() { gone = true; off(); app.dispose(); },
  };
}
