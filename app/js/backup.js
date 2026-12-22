// Backup module: export, import and the reminder (docs/design/05, 07). The only writer of meta.lastBackupAt.
import { tx, req, SCHEMA_VERSION } from './store.js';
import { AppError, ErrorCode } from './errors.js';
import * as lib from './library.js';
import { redraw, forgetTries } from './covers.js';
import { APP_VERSION } from '../version.js';
import { buildBackup, backupFileName, parseBackup, planImport, needsReminder, KINDS, MAX_FILE_BYTES } from './logic/backup.js';

const getMeta = async (s, key) => (await req(s.meta.get(key)))?.value ?? null;
const readKinds = async s => Object.fromEntries(await Promise.all(KINDS.map(async k => [k, await req(s[k].getAll())])));

// ---- Export ----

const toBase64 = blob => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result.slice(r.result.indexOf(',') + 1));
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

/**
 * Build the backup file. Call markBackedUp() once it was really saved or shared.
 * Photos become text one at a time and go into a Blob right away, so they are never all in memory at once (B8).
 * @returns {Promise<File>}
 */
export async function exportAll({ photos = true } = {}) {
  const data = await tx([...KINDS, 'longReviews', 'lists', 'covers', 'meta'], 'readonly', async s => ({
    ...await readKinds(s), longReviews: await req(s.longReviews.getAll()), lists: await req(s.lists.getAll()),
    yearGoals: await getMeta(s, 'yearGoals') ?? {},
    covers: photos ? (await req(s.covers.getAll())).filter(c => c.origin === 'user') : [],      // others can be downloaded again
  }));
  const text = JSON.stringify(buildBackup(data, { schemaVersion: SCHEMA_VERSION, appVersion: APP_VERSION }));
  const end = ']}}';
  if (!text.endsWith(`"covers":[${end}`)) throw new Error('buildBackup: covers must come last');
  const parts = [text.slice(0, -end.length)];
  for (const [i, { bookId, blob, width, height }] of data.covers.entries()) {
    parts.push(new Blob([i ? ',' : '', JSON.stringify({ bookId, type: blob.type, width, height, data: await toBase64(blob) })]));
  }
  return new File([...parts, end], backupFileName(), { type: 'application/json' });
}

export async function markBackedUp(at = Date.now()) {
  await tx(['meta'], 'readwrite', s => req(s.meta.put({ key: 'lastBackupAt', value: at })));
  lib.notify();
}

// ---- Import ----

/**
 * Read a file and tell what each way of importing would do. Nothing is written.
 * @returns {Promise<{ file: object, stored: number, merge: object, replace: object }>} `file` goes to importAll; `stored`: books here now
 */
export async function inspect(source) {
  if (source.size > MAX_FILE_BYTES) throw new AppError(ErrorCode.IMPORT_INVALID_FILE, 'File ini lebih dari 200 MB, jadi bukan backup Lembar.');
  const text = await source.text().catch(() => { throw new AppError(ErrorCode.IMPORT_INVALID_FILE, 'File ini tidak bisa dibuka. Unduh dulu ke HP, lalu pilih lagi.'); });
  const file = parseBackup(text, { schemaVersion: SCHEMA_VERSION });
  const { mine, ...stored } = await tx([...KINDS, 'covers'], 'readonly', async s => ({ ...await readKinds(s), mine: new Set((await req(s.covers.getAll())).filter(c => c.origin === 'user').map(c => c.bookId)) }));
  const summary = (from, kept) => {
    const { added, updated, skipped, bookIdOf } = plan(from, file);
    return { added: { ...added, covers: file.covers.filter(c => !kept.has(bookIdOf.get(c.bookId))).length }, updated, skipped };
  };
  return { file, stored: stored.books.length, merge: summary(stored, mine), replace: summary(NOTHING, new Set()) };
}
const NOTHING = Object.fromEntries(KINDS.map(k => [k, []]));
const plan = (stored, file) => planImport(stored, file, { newId: () => crypto.randomUUID() });

function toBlob({ type, data }) {
  const bytes = atob(data);
  return new Blob([Uint8Array.from(bytes, c => c.charCodeAt(0))], { type });
}

/**
 * Write a file that inspect() has read, in one transaction: all of it or nothing.
 * @param {object} file
 * @param {{ mode: 'merge'|'replace', onProgress?: (text: string) => void }} opts "replace" empties the library first
 * @returns {Promise<{ added: object, updated: object, photos: number, skipped: object[] }>}
 */
export async function importAll(file, { mode, onProgress = () => {} }) {
  const replace = mode === 'replace';
  // Photos are decoded and drawn again before the transaction opens; it could not wait for that (S4).
  const photos = [];
  let badPhotos = 0;
  for (const [i, c] of file.covers.entries()) {
    onProgress(`Menyiapkan foto ${i + 1} dari ${file.covers.length}…`);
    try { photos.push({ from: c.bookId, ...await redraw(toBlob(c)) }); } catch { badPhotos++; }
  }
  onProgress('Menyimpan…');
  const all = [...KINDS, 'covers', 'longReviews', 'lists', 'meta'];
  const done = await tx(all, 'readwrite', async s => {
    const stored = replace ? NOTHING : await readKinds(s);
    const p = plan(stored, file);
    if (replace) for (const k of all) if (k !== 'meta') s[k].clear();
    // A failed request aborts the transaction by itself, so these need not be awaited one by one.
    const old = new Set(stored.books.map(b => b.id));
    for (const b of p.write.books) if (old.has(b.id)) s.books.delete(b.id);      // two books may swap ISBNs
    for (const k of KINDS) for (const x of p.write[k]) s[k].put(x);

    let saved = 0;
    const now = Date.now();
    for (const { from, ...pic } of photos) {
      const bookId = p.bookIdOf.get(from);
      if ((await req(s.covers.get(bookId)))?.origin === 'user') continue;        // the photo taken here stays
      s.covers.put({ bookId, ...pic, origin: 'user', createdAt: now, updatedAt: now });
      saved++;
    }
    const timer = await req(s.meta.get('activeTimer'));
    if (timer && !(await req(s.readings.get(timer.readingId)))) s.meta.delete('activeTimer');
    // What is stored now is what the file holds, so the file counts as its backup.
    const at = Date.parse(file.exportedAt ?? '');
    if (!stored.books.length && at <= now) s.meta.put({ key: 'lastBackupAt', value: at });
    return { added: p.added, updated: p.updated, skipped: p.skipped, photos: saved };
  });
  forgetTries();
  lib.invalidate();
  if (badPhotos) done.skipped.push(...Array(badPhotos).fill({ kind: 'covers', reason: 'gambar tidak bisa dibuka' }));
  return done;
}

// ---- State ----

/** Numbers for Pengaturan. Storage counts everything of this address. */
export async function health() {
  const [counts, est, persisted] = await Promise.all([
    tx([...KINDS, 'covers', 'meta'], 'readonly', async s => {
      const [books, readings, sessions, quotes] = await Promise.all(KINDS.map(k => req(s[k].count())));
      return { books, readings, sessions, quotes, photos: (await req(s.covers.getAll())).filter(c => c.origin === 'user').length, lastBackupAt: await getMeta(s, 'lastBackupAt') };
    }),
    navigator.storage?.estimate?.().catch(() => null), navigator.storage?.persisted?.().catch(() => null),
  ]);
  return { ...counts, usage: est?.usage ?? null, quota: est?.quota ?? null, persisted: persisted ?? null };
}

const SNOOZE = 'lembar.backupSnoozeUntil';
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
export function snooze() { try { localStorage.setItem(SNOOZE, String(Date.now() + SNOOZE_MS)); } catch { /* it simply asks again */ } }
const snoozed = () => { try { return Number(localStorage.getItem(SNOOZE)) > Date.now(); } catch { return false; } };

/** The one alert Beranda should show, if any: storage first (docs/design/07). @returns {Promise<{ kind: 'full' }|{ kind: 'backup', lastBackupAt: number|null }|null>} */
export async function alert() {
  const est = await navigator.storage?.estimate?.().catch(() => null);
  if (est?.quota && est.usage / est.quota > 0.8) return { kind: 'full' };
  if (snoozed()) return null;
  const { firstAt, changedAt } = await lib.changeTimes();
  const lastBackupAt = await tx(['meta'], 'readonly', s => getMeta(s, 'lastBackupAt'));
  const due = at => needsReminder({ lastBackupAt, firstAt, changedAt: at });
  if (!due(Infinity)) return null;      // too early, whatever changed
  // Quotes are read only when nothing else changed: there can be thousands, and Beranda asks this at every redraw.
  const isDue = due(changedAt) || due(await tx(['quotes'], 'readonly', async s => Math.max(0, ...(await req(s.quotes.getAll())).map(q => q.updatedAt))));
  return isDue ? { kind: 'backup', lastBackupAt } : null;
}
