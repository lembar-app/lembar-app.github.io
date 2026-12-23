// Backup in Pengaturan, the import sheet, and the alert on Beranda (F24, N7).
import { h, mount } from '../dom.js';
import { href, go } from '../router.js';
import { logError } from '../errorlog.js';
import * as backup from '../backup.js';
import { canShare, share, save } from '../share.js';
import { applyUpdate } from '../pwa.js';
import { todayLocal } from '../logic/rules.js';
import { dateText, timeText } from '../logic/format.js';
import { sheet, toast } from './parts.js';

const NAMES = { books: 'buku', readings: 'bacaan', sessions: 'sesi baca', quotes: 'kutipan', covers: 'foto cover', longReviews: 'ulasan panjang', lists: 'list', isbn: 'ISBN' };
const num = n => n.toLocaleString('id-ID');
export const sizeText = b => (b < 1e6 ? `${num(Math.max(1, Math.round(b / 1000)))} KB` : `${num(Math.round(b / 1e5) / 10)} MB`);
const whenText = ms => `${dateText(todayLocal(new Date(ms)))} pukul ${timeText(ms)}`;
const agoText = ms => { const n = Math.floor((Date.now() - ms) / 864e5); return n < 1 ? '' : ` (${n} hari lalu)`; };
/** Let the page draw a message before work that blocks it. */
const drawn = () => new Promise(r => requestAnimationFrame(() => setTimeout(r)));
const known = (err, where) => { if (!/^(IMPORT_|STORAGE_FULL)/.test(err.code ?? '')) logError(err, { where }); return err.code ? err.message : 'Gagal. Coba lagi, dan salin laporan error di bawah bila terulang.'; };

/** Chrome refuses to share .json, so the shared copy may be named .txt. Restoring accepts both. */
function shareable(file) {
  if (canShare(file)) return file;
  const asText = new File([file], file.name.replace(/json$/, 'txt'), { type: 'text/plain' });
  return canShare(asText) ? asText : null;
}

export function backupPanel() {
  const state = h('p', { role: 'status' });
  const photos = h('input', { type: 'checkbox', checked: true });
  const photoRow = h('label', { class: 'check', hidden: true }, photos, h('span', null));
  const result = h('div', { class: 'stack', role: 'status', hidden: true });
  const make = h('button', { class: 'btn btn-wide', type: 'button', onclick: run }, 'Backup sekarang');
  const input = h('input', { class: 'visually-hidden', id: 'restore', type: 'file', accept: '.json,.txt,application/json,text/plain', tabindex: '-1', 'aria-hidden': 'true', onchange: async () => { const [f] = input.files; input.value = ''; if (f) openImport(f); } });
  const restore = h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => input.click() }, 'Pulihkan dari file');

  async function refresh(s) {
    state.textContent = s.lastBackupAt ? `Backup terakhir ${whenText(s.lastBackupAt)}${agoText(s.lastBackupAt)}.` : s.books ? 'Belum pernah dibackup.' : 'Belum ada buku untuk dibackup.';
    make.disabled = !s.books;
    photoRow.hidden = !s.photos;
    photoRow.lastChild.textContent = `Sertakan ${num(s.photos)} foto cover`;
  }

  async function run() {
    make.disabled = true;
    make.textContent = 'Menyiapkan backup…';
    result.hidden = true;
    try {
      await drawn();
      const file = await backup.exportAll({ photos: photos.checked });
      save(file);
      const copy = shareable(file);
      const send = copy && h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: async () => {
        try { if (await share(copy)) toast('Backup dibagikan'); } catch (err) { logError(err, { where: 'share' }); toast('Menu bagikan tidak bisa dibuka. Unggah filenya dari folder Download.'); }
      } }, 'Kirim ke Drive atau app lain');
      mount(result, h('p', null, h('b', null, file.name), ` (${sizeText(file.size)}) disimpan ke folder Download.`),
        !photoRow.hidden && !photos.checked && h('p', null, 'Foto cover tidak ikut di file ini.'),
        h('p', null, 'Simpan juga di luar HP ini, misalnya di Google Drive. File tidak dikunci: siapa pun yang membukanya bisa membaca ulasan dan kutipanmu.'), send);
      result.hidden = false;
      await backup.markBackedUp();
    } catch (err) { mount(result, h('p', { class: 'field-msg' }, known(err, 'export'))); result.hidden = false; }
    make.disabled = false;
    make.textContent = 'Backup sekarang';
  }

  const el = h('section', { class: 'stack' }, h('h2', null, 'Backup'), state,
    h('p', null, 'Semua catatan hanya ada di browser ini. Menghapus data situs di browser ikut menghapusnya.'), photoRow, make, result, input, restore);
  return { el, refresh };
}

// ---- Import ----

const countsText = counts => Object.entries(counts).filter(([, n]) => n).map(([k, n]) => `${num(n)} ${NAMES[k]}`).join(', ');

function skippedPart(skipped) {
  if (!skipped.length) return null;
  const groups = new Map();
  for (const { kind, reason } of skipped) { const key = `${NAMES[kind]}: ${reason}`; groups.set(key, (groups.get(key) ?? 0) + 1); }
  return h('details', null, h('summary', null, `${num(skipped.length)} data dilewati`), h('ul', null, [...groups].slice(0, 20).map(([why, n]) => h('li', null, `${num(n)} ${why}`))));
}

/** Read the file, show what it holds, and import only after a clear choice (K8). */
function openImport(source) {
  let busy = false;
  const box = h('div', { class: 'stack form' });
  const el = sheet('Pulihkan dari file', () => box);
  // While writing, a stray tap or Back must not hide what is going on (B3).
  el.addEventListener('cancel', ev => { if (busy) ev.preventDefault(); });
  el.addEventListener('click', ev => { if (busy && ev.target === el) ev.stopImmediatePropagation(); }, true);
  const close = (label = 'Batal') => h('button', { class: 'link', type: 'button', onclick: () => el.close() }, label);
  const heading = text => h('h2', { tabindex: '-1' }, text);
  const show = (...parts) => { mount(box, ...parts); box.querySelector('h2').focus(); };
  const fail = err => show(heading('Tidak bisa dipulihkan'), h('p', null, known(err, 'import')), h('p', null, 'Data di HP ini tidak berubah.'), close('Tutup'));

  function preview({ file, stored, ...plans }) {
    if (!file.books.length) { show(heading('Tidak ada buku di file ini'), skippedPart(file.skipped), close('Tutup')); return; }
    let mode = stored ? 'merge' : 'replace';
    const counts = Object.fromEntries(['books', 'readings', 'sessions', 'quotes', 'lists', 'longReviews', 'covers'].map(k => [k, file[k].length]));
    const about = h('div', { class: 'stack', role: 'status' });
    const button = h('button', { class: 'btn btn-wide', type: 'button', onclick: () => (mode === 'replace' && stored ? confirm() : write()) });
    const draw = () => {
      const p = plans[mode];
      const nothing = !countsText(p.added) && !countsText(p.updated);
      mount(about, stored > 0 && (mode === 'replace' ? h('p', { class: 'field-msg' }, `${num(stored)} buku di HP ini dan semua catatannya dihapus dulu.`)
        : [h('p', null, nothing ? 'Semua isi file ini sudah ada di HP.' : [countsText(p.added) && `Ditambahkan: ${countsText(p.added)}. `, countsText(p.updated) && `Diperbarui: ${countsText(p.updated)}. `, 'Bila data yang sama berbeda isinya, yang terbaru dipakai.']),
          h('p', { class: 'mute' }, 'Catatan yang sudah kamu hapus di HP tetapi masih ada di file akan muncul lagi.')]), skippedPart(p.skipped));
      button.textContent = !stored ? 'Pulihkan' : mode === 'merge' ? 'Gabungkan' : 'Ganti semua';
    };
    const option = (value, label) => h('label', null, h('input', { type: 'radio', name: 'mode', value, checked: value === mode, onchange: () => { mode = value; draw(); } }), h('span', null, label));
    const when = file.exportedAt && Date.parse(file.exportedAt);
    const confirm = () => show(heading(`Hapus ${num(stored)} buku di HP ini?`), h('p', null, 'Semua buku, sesi, ulasan, kutipan, dan foto di HP ini dihapus, lalu diganti isi file. Ini tidak bisa diurungkan.'),
      h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: async ev => {
        ev.target.disabled = true;
        try { const f = await backup.exportAll(); save(f); await backup.markBackedUp(); ev.target.textContent = 'Backup disimpan ke folder Download'; } catch (err) { ev.target.disabled = false; toast(known(err, 'export')); }
      } }, 'Backup data HP ini dulu'),
      h('button', { class: 'btn btn-wide', type: 'button', onclick: write }, 'Hapus dan ganti'), close());

    async function write() {
      busy = true;
      const line = h('p', { role: 'status' }, 'Menyimpan…');
      show(heading('Memulihkan…'), line, h('p', { class: 'mute' }, 'Jangan tutup Lembar.'));
      try {
        await drawn();
        const done = await backup.importAll(file, { mode, onProgress: t => { line.textContent = t; } });
        busy = false;
        const total = [countsText(done.added) && `Ditambahkan: ${countsText({ ...done.added, covers: done.photos })}.`, countsText(done.updated) && `Diperbarui: ${countsText(done.updated)}.`].filter(Boolean).join(' ');
        show(heading('Selesai dipulihkan'), h('p', null, total || (done.photos ? `Ditambahkan: ${num(done.photos)} foto cover.` : 'Tidak ada yang berubah.')), skippedPart(done.skipped),
          h('button', { class: 'btn btn-wide', type: 'button', onclick: () => go('shelf') }, 'Buka rak'), close('Tutup'));
      } catch (err) { busy = false; fail(err); }
    }

    show(heading('Isi file backup'), h('p', null, when ? `Dibuat ${whenText(when)}. ` : '', `Berisi ${countsText(counts)}.`),
      stored > 0 && h('fieldset', { class: 'choices' }, h('legend', null, 'Cara memulihkan'), option('merge', 'Gabungkan'), option('replace', 'Ganti semua')), about, button, close());
    draw();
  }

  show(heading('Membaca file…'));
  drawn().then(() => backup.inspect(source)).then(r => { if (el.isConnected) preview(r); }, fail);
}

// ---- Beranda ----

/** @param {Awaited<ReturnType<typeof backup.alert>>|{ kind: 'update' }} alert */
export function alertPart(alert) {
  if (!alert) return null;
  if (alert.kind === 'update') return h('div', { class: 'notice' }, h('p', null, 'Versi baru Lembar sudah siap. Catatanmu tidak berubah.'), h('button', { class: 'link', type: 'button', onclick: applyUpdate }, 'Muat ulang'));
  const text = alert.kind === 'full' ? 'Penyimpanan browser hampir penuh. Buat backup, lalu kosongkan ruang di HP.'
    : alert.lastBackupAt ? 'Backup terakhir sudah lebih dari 14 hari lalu, dan catatanmu sudah bertambah.' : 'Catatanmu belum pernah dibackup. Bila data browser terhapus, semuanya hilang.';
  const el = h('div', { class: 'notice' }, h('p', null, text), h('a', { class: 'link', href: href('settings') }, 'Buka backup'),
    alert.kind === 'backup' && h('button', { class: 'link', type: 'button', onclick: () => { backup.snooze(); el.remove(); } }, 'Nanti'));
  return el;
}
