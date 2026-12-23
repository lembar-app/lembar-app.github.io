// Exercises the storage layer in a real browser, in a separate
// database, because Node has no IndexedDB. Real data in "lembar" is never opened here.
import { useDatabase, tx, req, closeDB, STORES } from '/js/store.js';
import * as lib from '/js/library.js';
import { todayLocal } from '/js/logic/rules.js';
import * as backup from '/js/backup.js';
import * as covers from '/js/covers.js';
import * as quotes from '/js/quotes.js';
import * as lists from '/js/lists.js';
import * as longReviews from '/js/longreviews.js';
import { summary } from '/js/logic/streak.js';

export const CHECK_DB = 'lembar-uji';
const BOOKS = 1000;
const SESSIONS = 20_000;

const same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: ${JSON.stringify(got)}, seharusnya ${JSON.stringify(want)}`); };
async function code(promise, want) {
  const got = await promise.then(() => 'tidak ada error', e => e.code || String(e));
  same(got, want, 'kode error');
}
const count = store => tx([store], 'readonly', s => req(s[store].count()));
const put = (store, value) => tx([store], 'readwrite', s => req(s[store].put(value)));
const clear = () => tx(STORES, 'readwrite', s => Promise.all(STORES.map(n => req(s[n].clear()))));
const day = back => { const d = new Date(); d.setDate(d.getDate() - back); return todayLocal(d); };
/** Everything the reader would miss, in one comparable text. */
async function dump() {
  const data = await tx(['books', 'readings', 'sessions', 'quotes'], 'readonly', async s => Promise.all(['books', 'readings', 'sessions', 'quotes'].map(k => req(s[k].getAll()))));
  const sorted = v => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v);
  return JSON.stringify(sorted(data));
}
const picture = (w, h, color) => new Promise(done => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, w, h); c.toBlob(done, 'image/png'); });
const BOOK = { title: 'Buku uji', isbn13: '9780140328721', totalPages: 300 };

const CHECKS = [
  ['Buku dan putaran pertama tersimpan bersama', async () => {
    const v = await lib.addBook(BOOK);
    same([v.current.status, v.progress, await count('books'), await count('readings')], ['want', 0, 1, 1], 'hasil');
  }],
  ['ISBN ganda ditolak, tanpa ISBN boleh banyak', async () => {
    await lib.addBook(BOOK);
    await code(lib.addBook({ ...BOOK, title: 'Lain' }), 'DUPLICATE_ISBN');
    await lib.addBook({ title: 'A' }); await lib.addBook({ title: 'B' });
    same([await count('books'), await count('readings')], [3, 3], 'jumlah');
  }],
  ['Sesi mengubah status dan progres', async () => {
    const { current: r } = await lib.addBook(BOOK);
    await lib.addSession(r.id, { to: 50, date: day(3) });
    const two = await lib.addSession(r.id, { to: 120, date: day(1), minutes: 40 });
    await lib.addSession(r.id, { to: 80, date: day(2) });      // logged late
    const [now] = await lib.listReading();
    same([two.session.from, now.current.position, now.current.startedOn, now.progress], [50, 120, day(3), 0.4], 'progres');
    const del = await lib.removeSession(two.session.id);
    same(del.reading.position, 80, 'setelah hapus');
    await del.undo();
    same((await lib.listReading())[0].current.position, 120, 'setelah urungkan');
    const end = await lib.addSession(r.id, { to: 300 });
    same([end.reachedEnd, end.reading.status], [true, 'reading'], 'akhir buku');
  }],
  ['Isian salah tidak menyimpan apa pun', async () => {
    const { current: r } = await lib.addBook(BOOK);
    await code(lib.addSession(r.id, { to: 301 }), 'VALIDATION_FAILED');
    await code(lib.updateReading(r.id, { rating: 80 }), 'VALIDATION_FAILED');
    await code(lib.addSession('tidak-ada', { to: 3 }), 'READING_NOT_FOUND');
    same([await count('sessions'), (await lib.listBooks()).items[0].current.status], [0, 'want'], 'isi');
  }],
  ['Baca ulang hanya setelah selesai', async () => {
    const { book, current } = await lib.addBook(BOOK, { status: 'reading' });
    await code(lib.startReading(book.id), 'READING_ACTIVE');
    await lib.updateReading(current.id, { status: 'finished', rating: 91 });
    const again = await lib.startReading(book.id);
    await code(lib.updateReading(current.id, { status: 'reading' }), 'READING_ACTIVE');
    same((await lib.getBook(book.id)).readings.map(x => x.id), [again.id, current.id], 'urutan');
    const del = await lib.removeReading(again.id);
    await code(lib.removeReading(current.id), 'VALIDATION_FAILED');
    await del.undo();
    same(await count('readings'), 2, 'putaran');
  }],
  ['Total halaman baru ikut ke putaran aktif', async () => {
    const { book, current } = await lib.addBook(BOOK);
    await lib.addSession(current.id, { to: 100 });
    same((await lib.updateBook(book.id, { totalPages: 200 })).progress, 0.5, 'progres');
    await code(lib.updateBook(book.id, { totalPages: 90, title: 'Batal' }), 'VALIDATION_FAILED');
    same((await lib.getBook(book.id)).book.title, 'Buku uji', 'judul');
  }],
  ['Hapus buku ikut menghapus isinya, lalu bisa diurungkan', async () => {
    const { book, current } = await lib.addBook(BOOK);
    await lib.addBook({ title: 'Tetangga' });
    await lib.addSession(current.id, { to: 10 });
    await put('quotes', { id: 'q', bookId: book.id, text: 'x' });
    await put('covers', { bookId: book.id, blob: new Blob(['gambar']), origin: 'user' });
    await put('longReviews', { readingId: current.id });
    await put('lists', { id: 'l', items: ['a', book.id, 'z'] });
    const tally = async () => { const n = []; for (const s of STORES) n.push(await count(s)); return n; };
    const before = await tally();
    const del = await lib.removeBook(book.id);
    same(await tally(), [1, 1, 0, 0, 0, 1, 0, 0], 'setelah hapus');
    same(del.counts, { readings: 1, sessions: 1, quotes: 1, lists: 1 }, 'jumlah terhapus');
    await del.undo();
    same(await tally(), before, 'setelah urungkan');
    same((await tx(['lists'], 'readonly', s => req(s.lists.get('l')))).items, ['a', book.id, 'z'], 'posisi di list');
    same(await (await lib.getBook(book.id)).cover.blob.text(), 'gambar', 'cover');
  }],
  ['Pemulihan: ekspor, kosongkan, impor, hasilnya sama', async () => {
    const a = await lib.addBook({ ...BOOK, authors: ['Penulis'], genres: ['Fiksi'] });
    for (const back of [2, 1, 0]) await lib.addSession(a.current.id, { to: 100 - back * 10, date: day(back), minutes: 15, note: 'catatan "kutip"\nbaris' });
    const b = await lib.addBook({ title: '<b>Judul</b> 😀', totalPages: 200 }, { status: 'finished', finishedOn: null });
    await lib.updateReading(b.current.id, { rating: 85, liked: true, review: 'Ulasan\npanjang', spoiler: true });
    await quotes.add({ bookId: b.book.id, text: 'Kutipan', location: { unit: 'percent', value: 40 }, note: 'n' });
    await covers.setPhoto(b.book.id, await picture(300, 450, '#a02040'));
    const list = await lists.create({ title: 'Favorit', kind: 'ranked' }, a.book.id);
    await lists.put(list.id, b.book.id, 0);
    await longReviews.save(b.current.id, { hook: 'Pembuka', sections: [{ title: 'Alur', body: 'Isi', rating: 90 }] });
    const before = await dump();
    const streak = JSON.stringify(summary(await lib.readingDays(), day(0)));
    const file = await backup.exportAll();
    if (/googleKey/.test(await file.text())) throw new Error('key ikut di file');
    await clear(); lib.invalidate();
    const seen = await backup.inspect(file);
    same([seen.stored, seen.file.skipped.length, seen.replace.added], [0, 0, { books: 2, readings: 2, sessions: 3, quotes: 1, lists: 1, longReviews: 1, covers: 1 }], 'pratinjau');
    await backup.importAll(seen.file, { mode: 'replace' });
    if (await dump() !== before) throw new Error('data berbeda setelah dipulihkan');
    same(JSON.stringify(summary(await lib.readingDays(), day(0))), streak, 'streak');
    const photo = await covers.get(b.book.id);
    same([photo.origin, photo.width, photo.height, photo.color.slice(0, 2), photo.blob.type], ['user', 300, 450, '#a', 'image/jpeg'], 'foto');
    same((await backup.health()).lastBackupAt > 0, true, 'tanggal backup');
    // Once more over the same data, both ways.
    for (const mode of ['merge', 'replace']) { await backup.importAll(seen.file, { mode }); if (await dump() !== before) throw new Error(`berubah setelah ${mode} kedua`); }
    await code(backup.inspect(new File(['bukan'], 'x.json')), 'IMPORT_INVALID_FILE');
    if (await dump() !== before) throw new Error('file rusak mengubah data');
  }],
  ['Impor yang gagal di tengah tidak mengubah apa pun', async () => {
    await lib.addBook(BOOK);
    const { file } = await backup.inspect(await backup.exportAll());
    const before = await dump();
    file.quotes.push({ id: 'q', bookId: file.books[0].id, text: () => 1, location: null, note: '', createdAt: 1, updatedAt: 1 });      // cannot be stored
    await code(backup.importAll(file, { mode: 'replace' }), 'STORAGE_FAILED');
    same(await dump(), before, 'data');
  }],
  [`Cepat dengan ${BOOKS} buku dan ${SESSIONS} sesi`, async () => {
    const now = Date.now();
    await tx(['books', 'readings', 'sessions'], 'readwrite', s => {
      for (let i = 0; i < BOOKS; i++) {
        s.books.put({ id: `b${i}`, isbn13: null, title: `Judul nomor ${i}`, subtitle: null, authors: [`Penulis ${i % 200}`], genres: [], totalPages: 400, createdAt: now });
        s.readings.put({ id: `r${i}`, bookId: `b${i}`, status: 'reading', startedOn: day(60), finishedOn: null, totalPages: 400, unit: 'page', position: 200, lastSessionOn: day(0), rating: null, liked: false, review: 'x'.repeat(1500), spoiler: false, createdAt: now, updatedAt: now });
      }
      for (let i = 0; i < SESSIONS; i++) s.sessions.put({ id: `s${i}`, readingId: `r${i % BOOKS}`, date: day(20 - Math.floor(i / BOOKS)), unit: 'page', from: 0, to: 10 * (1 + Math.floor(i / BOOKS)), minutes: 20, note: '', createdAt: i, updatedAt: i });
    });
    await closeDB(); lib.invalidate();
    const time = async fn => { const t = performance.now(); await fn(); return Math.round(performance.now() - t); };
    const open = await time(() => lib.listReading());
    const search = await time(async () => same((await lib.listBooks({ filter: { q: 'nomor 777' } })).total, 1, 'cari'));
    const save = await time(() => lib.addSession('r5', { to: 250 }));
    await lib.readingDays();
    const days = await time(async () => {
      const { session } = await lib.addSession('r5', { to: 251, date: '2001-01-05', from: 1 });
      if (!(await lib.readingDays()).has('2001-01-05')) throw new Error('hari baru tidak tercatat');
      await lib.updateSession(session.id, { date: '2001-01-06' });
      await (await lib.removeSession(session.id)).undo();
      const kept = [...await lib.readingDays()].sort();
      lib.invalidate();
      same(kept, [...await lib.readingDays()].sort(), 'hari membaca');
      same([kept.includes('2001-01-05'), kept.includes('2001-01-06')], [false, true], 'hari pindah');
    });
    if (days > 1500) throw new Error(`hari membaca terlalu lambat: ${days} ms`);
    if (open > 1500 || search > 200 || save > 300) throw new Error(`terlalu lambat: buka ${open} ms, cari ${search} ms, simpan ${save} ms`);
    let file; let seen;
    const out = await time(async () => { file = await backup.exportAll(); });
    const look = await time(async () => { seen = await backup.inspect(file); });
    const write = await time(() => backup.importAll(seen.file, { mode: 'replace' }));
    same([seen.file.skipped.length, await count('books'), await count('readings'), await count('sessions')], [0, BOOKS, BOOKS, SESSIONS + 2], 'jumlah setelah dipulihkan');
    return `buka ${open} ms, cari ${search} ms, simpan ${save} ms; ekspor ${out} ms (${Math.round(file.size / 1e5) / 10} MB), pratinjau ${look} ms, ganti semua ${write} ms`;
  }],
];

async function inCheckDb(fn) {
  await useDatabase(CHECK_DB); lib.invalidate();
  try { return await fn(); } finally { await useDatabase(); lib.invalidate(); }
}

/** When the check last finished, read back from disk. Null when it never did or the data was lost. */
export const lastRun = () => inCheckDb(async () => (await tx(['meta'], 'readonly', s => req(s.meta.get('ranAt'))))?.at ?? null);

/** Run every check; `onResult({ name, ok, detail })` is called after each one. */
export const run = onResult => inCheckDb(async () => {
  let failed = 0;
  for (const [name, fn] of CHECKS) {
    try { await clear(); lib.invalidate(); onResult({ name, ok: true, detail: await fn() }); } catch (e) { failed++; onResult({ name, ok: false, detail: e.message }); }
  }
  await clear();
  await put('meta', { key: 'ranAt', at: Date.now() });
  return failed;
});
