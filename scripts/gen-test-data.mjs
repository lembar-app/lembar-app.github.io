// Writes a backup file with made-up books at the size the design aims for (docs/design/06): 1,000 books, 1,500 readings,
// 20,000 sessions and 10,000 quotes over about ten years. local-data/ is never committed.
// Usage: node scripts/gen-test-data.mjs [file]
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBackup } from '../app/js/logic/backup.js';
import { addDays } from '../app/js/logic/streak.js';
import { applySessions, newReading, todayLocal } from '../app/js/logic/rules.js';

const FIRST = ['Laut', 'Hujan', 'Rumah', 'Jalan', 'Malam', 'Kota', 'Surat', 'Pulau', 'Musim', 'Cerita'];
const SECOND = ['Pertama', 'yang Sunyi', 'di Utara', 'Kecil', 'tanpa Nama', 'Terakhir', 'Biru', 'dan Bulan', 'Lama', 'Seberang'];
const LINE = 'Kalimat tiruan untuk menguji kecepatan app dengan isi yang panjangnya wajar. ';

export function makeData({ books: B = 1000, readings: R = 1500, sessions: S = 20_000, quotes: Q = 10_000, today = todayLocal() } = {}) {
  const data = { books: [], readings: [], sessions: [], quotes: [] };
  const ms = date => new Date(`${date}T20:00`).getTime();
  for (let i = 0; i < B; i++) {
    const at = ms(addDays(today, -3650 + i));
    data.books.push({ id: `uji-b${i}`, isbn13: null, title: `${FIRST[i % 10]} ${SECOND[Math.floor(i / 10) % 10]} ${i + 1}`, subtitle: null, authors: [`Penulis Tiruan ${i % 150 + 1}`], publisher: null, year: 2000 + i % 26, language: null,
      genres: [['Fiksi', 'Sejarah', 'Sains', 'Puisi'][i % 4]], totalPages: 200 + i % 300, source: 'manual', sourceId: null, coverUrl: null, createdAt: at, updatedAt: at });
  }
  for (let i = 0; i < R; i++) {
    const book = data.books[i % B];
    const start = addDays(today, -Math.round((R - i) * 2.4) - 14);
    const count = Math.floor(S * (i + 1) / R) - Math.floor(S * i / R);
    const reading = { ...newReading({ id: `uji-r${i}`, bookId: book.id, totalPages: book.totalPages, now: ms(start) }), status: 'reading', startedOn: start };
    const open = i >= R - 5;      // the last few are still being read
    const goal = open ? Math.floor(book.totalPages * 0.6) : book.totalPages;
    const sessions = Array.from({ length: count }, (_, k) => {
      const at = ms(addDays(start, k)) + i;
      return { id: `uji-s${i}-${k}`, readingId: reading.id, date: addDays(start, k), unit: 'page', from: Math.floor(goal * k / count), to: Math.floor(goal * (k + 1) / count), minutes: 15 + (i + k) % 50, note: '', createdAt: at, updatedAt: at };
    });
    data.sessions.push(...sessions);
    const next = applySessions(reading, sessions);
    data.readings.push({ ...next, ...(!open && { status: 'finished', finishedOn: next.lastSessionOn, rating: 50 + i % 51, liked: i % 7 === 0, review: LINE.repeat(1 + i % 20).trim() }), updatedAt: ms(next.lastSessionOn) });
  }
  for (let i = 0; i < Q; i++) {
    const at = data.books[i % B].createdAt + i * 60_000;
    data.quotes.push({ id: `uji-q${i}`, bookId: data.books[i % B].id, text: `${LINE.repeat(1 + i % 4)}Nomor ${i + 1}.`, location: { unit: 'page', value: 1 + i % 200 }, note: '', createdAt: at, updatedAt: at });
  }
  return data;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const file = process.argv[2] ?? fileURLToPath(new URL('../local-data/lembar-tiruan.json', import.meta.url));
  await mkdir(dirname(file), { recursive: true });
  const text = JSON.stringify(buildBackup(makeData(), { schemaVersion: 1, appVersion: '0.0.0' }));
  await writeFile(file, text);
  console.log(`Ditulis: ${file} (${(text.length / 1e6).toFixed(1)} MB, semua data tiruan)`);
}
