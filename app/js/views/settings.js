// #/pengaturan: backup, theme, Google Books key, storage and error report (F24; docs/design/07 "Pemantauan").
import { h, mount } from '../dom.js';
import * as lib from '../library.js';
import { health } from '../backup.js';
import { listErrors, errorsAsText, clearErrors } from '../errorlog.js';
import { APP_VERSION } from '../../version.js';
import { googlePanel } from './sources.js';
import { backupPanel, sizeText } from './backup.js';
import { toast } from './parts.js';

const THEMES = { auto: 'Ikuti HP', light: 'Terang', dark: 'Gelap' };

function themePanel() {
  const now = window.lembarTheme.get();
  return h('section', { class: 'stack' }, h('h2', null, 'Tampilan'), h('fieldset', { class: 'choices thirds' }, h('legend', { class: 'visually-hidden' }, 'Tampilan'),
    Object.entries(THEMES).map(([value, name]) => h('label', null, h('input', { type: 'radio', name: 'theme', value, checked: value === now, onchange: () => window.lembarTheme.set(value) }), h('span', null, name)))));
}

function storagePanel() {
  const data = h('dl', { class: 'data' });
  const refresh = s => {
    const rows = {
      Isi: `${s.books} buku, ${s.sessions} sesi, ${s.quotes} kutipan`,
      Terpakai: s.usage === null ? 'Tidak diketahui' : sizeText(s.usage),
      Perlindungan: s.persisted ? 'Browser tidak akan menghapusnya sendiri' : 'Browser bisa menghapusnya bila HP penuh. Backup tetap perlu.',
      Versi: `Lembar ${APP_VERSION}`,
    };
    mount(data, Object.entries(rows).map(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
  };
  return { el: h('section', { class: 'stack' }, h('h2', null, 'Penyimpanan'), data), refresh };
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
  let gone = false;
  const refresh = () => health().then(s => { if (!gone) { backup.refresh(s); storage.refresh(s); } }, err => { if (!gone) toast(err.message); });
  refresh();
  const off = lib.onChange(refresh);
  return {
    title: 'Pengaturan', back: true,
    body: h('div', { class: 'pad stack stack-l' }, backup.el, themePanel(), googlePanel(), storage.el, errorPanel()),
    dispose() { gone = true; off(); },
  };
}
