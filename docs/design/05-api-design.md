Status: DISETUJUI user (2026-12-22)

# Langkah 5 — API design

Lembar tidak punya server, jadi tidak ada endpoint HTTP milik sendiri. "API" di sini adalah empat kontrak:

| # | Kontrak | Konsumen |
|---|---|---|
| A | Rute halaman (hash URL) | User, bookmark |
| B | Antarmuka modul internal | View UI |
| C | Format file backup | User (arsip, pindah HP) |
| D | Open Library dan Google Books | Modul `booksource` |

## Style guide

| Aturan default | Penerapan |
|---|---|
| Field JSON camelCase | Dipakai di semua objek dan file backup |
| Error `{ error: { code, message, details } }` | Modul melempar `AppError` dengan `code`, `message` (bahasa Indonesia), `details`; bentuk JSON dipakai di log error |
| Versi lewat path `/v1` | **Diganti** `format` + `schemaVersion` di file backup, karena tidak ada path HTTP |
| Pagination `page`/`limit` + total | `Page<T> = { items, page, limit, total, totalPages }` untuk rak, kutipan, dan hasil pencarian |

Fungsi yang mengubah data mengembalikan objek terbaru. Fungsi hapus mengembalikan `{ undo, expiresAt }`.

### Kode error

| `code` | Arti untuk user |
|---|---|
| `VALIDATION_FAILED` | Isian tidak valid; `details.fields` memuat field dan alasannya |
| `BOOK_NOT_FOUND`, `READING_NOT_FOUND`, `SESSION_NOT_FOUND`, `QUOTE_NOT_FOUND`, `LIST_NOT_FOUND` | Data sudah dihapus atau tidak ada |
| `DUPLICATE_ISBN` | ISBN sudah ada; `details.bookId` untuk membuka bukunya (R12) |
| `READING_ACTIVE` | Buku masih punya putaran aktif (R2) |
| `TIMER_ACTIVE` | Timer lain sedang berjalan (R15) |
| `TIMER_NOT_FOUND` | Tidak ada timer yang berjalan |
| `ISBN_NOT_FOUND` | Tidak ditemukan di semua sumber yang dicoba |
| `CAMERA_DENIED`, `CAMERA_UNAVAILABLE` | Izin kamera ditolak; kamera tidak ada atau sedang dipakai |
| `NETWORK_OFFLINE`, `NETWORK_TIMEOUT` | Tidak ada internet; sumber tidak menjawab dalam 8 detik |
| `RATE_LIMITED`, `UPSTREAM_ERROR` | Sumber membatasi permintaan; sumber bermasalah |
| `GOOGLE_KEY_INVALID` | Key Google Books ditolak |
| `STORAGE_FAILED`, `STORAGE_FULL` | Database gagal dibuka atau ditulis; penyimpanan penuh |
| `IMPORT_INVALID_FILE`, `IMPORT_UNSUPPORTED_VERSION` | Bukan backup Lembar atau rusak; dibuat versi app yang lebih baru |
| `SHARE_UNSUPPORTED`, `SHARE_CANCELLED` | Beralih ke unduh; user menutup menu bagikan (tidak ditampilkan sebagai error) |

## A. Rute halaman

| Rute | Halaman |
|---|---|
| `#/beranda` (bawaan) | Sedang dibaca, streak, timer aktif |
| `#/rak` | Rak dan diary, dengan filter |
| `#/tambah` | Pilihan scan, ISBN, judul, manual |
| `#/tambah/scan`, `#/tambah/manual` | Scan barcode; form manual |
| `#/buku/<bookId>`, `#/buku/<bookId>/ubah` | Detail; ubah data buku |
| `#/putaran/<readingId>/ubah` | Status, tanggal, rating, ulasan |
| `#/putaran/<readingId>/ulasan`, `…/ulasan/slide` | Ulasan panjang; slide carousel |
| `#/putaran/<readingId>/sesi/baru`, `#/sesi/<sessionId>/ubah` | Catat sesi; ubah sesi |
| `#/fokus` | Timer aktif; `#/fokus/<readingId>` menyiapkan timer baru |
| `#/kutipan`, `#/kutipan/<quoteId>/ubah`, `#/buku/<bookId>/kutipan/baru` | Semua kutipan; ubah; tambah |
| `#/story/putaran/<readingId>`, `#/story/kutipan/<quoteId>` | Kartu Story |
| `#/list`, `#/list/<listId>`, `#/list/<listId>/story` | List |
| `#/statistik` | Statistik dan kalender streak |
| `#/pengaturan` | Backup, key Google Books, nama di kartu |

Rute tidak dikenal kembali ke Beranda. ID yang tidak ada menampilkan "tidak ditemukan" dengan tautan kembali.

## B. Antarmuka modul internal

Tipe `Book`, `Reading`, `Session`, `Quote` mengikuti [Langkah 4](04-database-design.md).

```ts
type BookDraft = {            // hasil pencarian atau form manual, belum tersimpan
  isbn13: string|null; title: string; subtitle: string|null; authors: string[];
  publisher: string|null; year: number|null; totalPages: number|null;
  genres: string[]; genreHints: string[]; language: string|null;
  source: 'openlibrary'|'googlebooks'|'manual'; sourceId: string|null; coverUrl: string|null;
};
type BookView = { book: Book; current: Reading; readingCount: number; progress: number|null /* 0–1 */ };
type SessionInput = { to: number; from?: number; unit?: 'page'|'percent'; date?: string; minutes?: number|null; note?: string };
type TimerView = { readingId: string; mode: 'countdown'|'stopwatch'; targetMinutes: number|null;
                   running: boolean; elapsedMs: number; endsAt: number|null };
```

### `library`: buku, putaran, sesi

| Fungsi | Hasil | Error khusus |
|---|---|---|
| `addBook(draft, { status = 'want', … })` | `BookView`; buku dan putaran pertama dalam satu transaksi | `DUPLICATE_ISBN` |
| `updateBook(bookId, patch)` | `BookView`. Total halaman baru juga berlaku untuk putaran aktif | `DUPLICATE_ISBN` |
| `removeBook(bookId)` | `{ undo, expiresAt, counts }` (R13) | |
| `getBook(bookId)` | `{ book, readings, cover }` | |
| `findByIsbn(isbn13)` | `Book \| null` | |
| `listBooks({ page, limit, filter, sort })` | `Page<BookView>`; filter `q`, `status`, `ratingMin/Max`, `genre`, `year`, `liked` | |
| `listReading()` | `BookView[]` yang sedang dibaca, sesi terbaru dulu | |
| `startReading(bookId, { status })` | `Reading` baru untuk baca ulang | `READING_ACTIVE` |
| `updateReading(readingId, patch)` | `Reading` (status, tanggal, satuan, rating, ulasan) | |
| `removeReading(readingId)` | `{ undo, expiresAt }` (R14) | |
| `addSession(readingId, input)` | `{ session, reading, reachedEnd }`; `reachedEnd` memicu tawaran "Selesai" (R3) | |
| `updateSession(id, patch)`, `removeSession(id)` | sama; progres dihitung ulang (R4) | |
| `listSessions(readingId)` | `Session[]`, terbaru dulu | |

`from` yang kosong diisi dari posisi terakhir, `date` dari hari ini, `unit` dari putaran. Tanggal tidak boleh di masa depan.

### Modul lain

| Modul | Fungsi utama |
|---|---|
| `isbn` | `normalize(text)` → ISBN-13 atau `null`; `isValid(text)` |
| `booksource` | `lookupIsbn(isbn13, { signal })` → `{ draft, tried }`; `searchTitle(q, { page, signal })` → `Page<BookDraft>`; `testGoogleKey(key)` |
| `scanner` | `start(video, { signal })` → ISBN-13 pertama yang valid; kamera selalu dimatikan saat selesai, gagal, atau dibatalkan |
| `covers` | `fetchFor(bookId)`, `setPhoto(bookId, file)`, `get(bookId)`, `remove(bookId)` |
| `timer` | `start(readingId, { mode, targetMinutes })`, `get()`, `pause()`, `resume()`, `cancel()`, `finish(input)` → sama dengan `addSession`. Error `TIMER_ACTIVE`, `TIMER_NOT_FOUND` |
| `streak` | `summary(dates, today)` → `{ current, longest, readToday }`; fungsi murni |
| `quotes` | `add`, `update`, `remove`, `get`, `list({ page, limit, q, bookId })` |
| `longReviews`, `lists` | Sama dengan Cinescope, dengan `readingId` dan `bookId` |
| `stats` | `summary({ year })` → buku, halaman, menit, halaman per jam, distribusi rating, genre, penulis, per bulan; `calendar({ from, to })` → halaman dan menit per tanggal |
| `cards` | `renderReading`, `renderQuote`, `renderList` dengan `{ theme }` → canvas 1080×1920; `toFile(canvas)` |
| `share` | `shareFile(files)`, `download(file)`; dipanggil langsung dari klik |
| `backup` | `exportAll({ photos = true })`, `markBackedUp()`, `inspect(file)`, `importAll(file, { mode })` |

Ulasan bertanda spoiler tidak ditampilkan di kartu Story. Kutipan tidak punya tanda spoiler, jadi user sendiri yang memilih kutipan yang dibagikan.

## C. Format file backup

Satu file JSON, nama `lembar-YYYY-MM-DD.json`:

```json
{
  "format": "lembar-backup",
  "schemaVersion": 1,
  "appVersion": "1.0.0",
  "exportedAt": "2026-12-22T21:30:00+07:00",
  "data": {
    "books": [], "readings": [], "sessions": [], "quotes": [],
    "longReviews": [], "lists": [],
    "yearGoals": { "2027": 24 },
    "covers": [ { "bookId": "3f2c…", "type": "image/jpeg", "width": 600, "height": 900, "data": "<base64>" } ]
  }
}
```

**Foto cover**

| Opsi | Kelebihan | Kekurangan |
|---|---|---|
| **JSON dengan foto base64 (usulan)** | Satu file, mudah dibaca dan diperiksa | Foto membesar ±33% |
| ZIP berisi JSON dan gambar | Ukuran lebih kecil | Butuh kode atau pustaka ZIP |

- Hanya foto milik user yang ikut. Cover Open Library diunduh ulang saat bukunya tampil setelah impor.
- Ada pilihan "Tanpa foto" untuk file kecil. App memperingatkan bahwa fotonya tidak ikut tersimpan.
- Batas ukuran file impor: 200 MB. Perkiraan target Langkah 2 ±75 MB.
- Key Google Books, preferensi, dan timer aktif **tidak** ikut.

**Aturan impor**

- User melihat pratinjau (jumlah data, yang baru, yang dilewati) sebelum ada yang ditulis. Penulisan dilakukan dalam satu transaksi.
- Data yang tidak valid atau kehilangan induknya dilewati dan dilaporkan, tanpa menggagalkan impor.
- **Ganti semua:** kosongkan database lalu isi dari file.
- **Gabungkan:**
  - ID yang sama: versi dengan `updatedAt` terbaru yang dipakai.
  - ID berbeda tetapi ISBN sama: dianggap buku yang sama; putaran dan kutipannya dipindahkan ke buku yang sudah ada.
  - Bila hasilnya dua putaran aktif pada satu buku (melanggar R2), putaran aktif dari file dilewati dan dilaporkan.
  - Progres setiap putaran dihitung ulang dari sesinya.
  - Data yang sudah dihapus di HP tetapi masih ada di file akan muncul lagi.

Aturan "terbaru menang" berbeda dari Cinescope, yang melewati ID yang sudah ada. Di Lembar, putaran baca terus berubah selama buku dibaca, sehingga versi lama tidak boleh dipertahankan begitu saja.

## D. Sumber data buku

### Open Library

Diuji 2026-12-22, tanpa key.

| Kebutuhan | Permintaan |
|---|---|
| Cari ISBN | `GET https://openlibrary.org/api/books?bibkeys=ISBN:<isbn13>&format=json&jscmd=data` |
| Cari judul | `GET https://openlibrary.org/search.json?q=<teks>&page=<n>&limit=20&fields=key,title,author_name,first_publish_year,number_of_pages_median,cover_i,language,editions,editions.key,editions.title,editions.isbn,editions.publisher,editions.publish_date` |
| Cover | `GET https://covers.openlibrary.org/b/id/<id>-L.jpg` |

| `BookDraft` | Cari ISBN | Cari judul |
|---|---|---|
| `isbn13` | ISBN yang dicari | ISBN-13 pertama yang valid dari edisi, atau hasil konversi ISBN-10 |
| `title`, `subtitle` | `title`, `subtitle` | judul edisi, atau judul karya |
| `authors` | `authors[].name` | `author_name` |
| `publisher` | `publishers[0].name` | `editions.publisher[0]` |
| `year` | empat digit tahun dari `publish_date` ("October 1, 1988" menjadi 1988) | `editions.publish_date`, atau `first_publish_year` |
| `totalPages` | `number_of_pages` | `number_of_pages_median`, ditandai **perkiraan** |
| `genreHints` | maksimal 8 dari `subjects[].name` | kosong |
| `coverUrl` | `cover.large` | dari `cover_i` |

- ISBN tidak ditemukan dijawab HTTP 200 dengan `{}`, bukan 404.
- Memilih hasil pencarian judul memicu pencarian per ISBN bila edisinya punya ISBN, supaya penerbit dan jumlah halaman sesuai edisi.
- Subjek campur bahasa dan sering bukan genre (contoh nyata: "Hunger", "Rats", "Open Library Staff Picks"), jadi hanya ditampilkan sebagai saran.

### Google Books (opsional)

`GET https://www.googleapis.com/books/v1/volumes?q=isbn:<isbn13>&maxResults=5&key=<key>`; untuk judul, `q=<teks>&startIndex=<n>&maxResults=20`.

Pemetaan dari `volumeInfo`: `industryIdentifiers` → `isbn13`, `publishedDate` → `year`, `pageCount` → `totalPages`, `categories` → `genreHints`, `imageLinks.thumbnail` → `coverUrl` (diubah ke `https`). `pageCount` bernilai 0 dianggap tidak diketahui. Untuk pencarian ISBN, hasil hanya diterima bila ISBN-nya sama persis.

**Belum diuji dengan key sungguhan**; skemanya diperiksa dari dokumen API Google. Pengujian dilakukan saat implementasi.

Key harus dikirim di alamat permintaan, jadi app tidak pernah mencatat alamat lengkapnya di log error. Pembatasan key ke alamat app dibahas di Langkah 8.

### Penanganan respons

| Kondisi | Hasil |
|---|---|
| Offline atau `fetch` gagal | `NETWORK_OFFLINE` |
| Lewat 8 detik | `NETWORK_TIMEOUT` |
| HTTP 429 | `RATE_LIMITED` |
| HTTP 400/403 dari Google karena key | `GOOGLE_KEY_INVALID` |
| HTTP lain atau isi tidak terduga | `UPSTREAM_ERROR` |
| Kosong di semua sumber | `ISBN_NOT_FOUND` |

Kegagalan satu sumber tidak menghentikan pencarian ke sumber berikutnya. `tried` mencatat hasil tiap sumber, supaya UI bisa membedakan "buku tidak ada" dari "sumber sedang bermasalah".

## Tinjauan konsistensi

Penamaan field, kode error, pagination, dan bentuk hasil hapus sudah diperiksa di semua kontrak. Penyimpangan dari style guide hanya pada versioning.

## Komponen berbayar

Tidak ada yang baru. Google Books sudah tercatat di [estimasi biaya](pricing-estimate.md).

## Revisi 2026-12-22: Monthly Reads (disetujui user)

| Kontrak | Tambahan |
|---|---|
| Rute | `#/bulan/<YYYY-MM>` (Halaman Bulan), `#/bulan/<YYYY-MM>/story` (kartu) |
| `monthly` | `summary({ year, month })` → `{ weeks, finished, dropped, totals }`. `weeks[].bars[]` berisi `bookId`, kolom awal/akhir, baris, tanda bersambung, dan rating. Penyusunan pita berupa fungsi murni yang bisa dites |
| `cards` | `renderMonth(summary, { theme, photos })` dengan `photos` maksimal 4 file dari galeri |

`totals` berisi jumlah buku selesai, halaman, menit, dan hari membaca, dengan aturan hitung R7 dan R8. Semua data diturunkan dari putaran dan sesi, jadi **skema database tidak berubah**. Foto kolase tidak disimpan dan tidak ikut backup.

## Revisi 2026-12-22: Langkah 01 implementasi

- Rute `#/bulan` ditambahkan. Di 1.0 isinya kalender streak; Monthly Reads menyusul di 1.1.
- Kode error `SCANNER_FAILED`: pembaca barcode cadangan gagal dimuat.

Rincian: [Langkah 01](../implementation/step-01-foundation-scan.md).

## Revisi 2026-12-22: Langkah 03 implementasi

- `BookDraft` mendapat `pagesEstimated`: benar bila jumlah halaman hanya perkiraan dari pencarian judul.
- `ISBN_NOT_FOUND` hanya dilempar bila semua sumber menjawab "tidak ada". Bila ada sumber yang gagal, error sumber itu yang dilempar. Keduanya membawa `details.tried`.
- `lookupIsbn` dan `searchTitle` menerima `sources` untuk memilih sumber.

Rincian: [Langkah 03](../implementation/step-03-book-sources.md).

## Revisi 2026-12-22: Langkah 04 implementasi

- `library` mendapat `shelfFacets()` (jumlah per status, genre, dan tahun untuk saringan Rak), `getReading(readingId)`, dan urutan `finished`.
- `#/tambah/manual` juga dipakai untuk memeriksa hasil pencarian sebelum disimpan (F5).

Rincian: [Langkah 04](../implementation/step-04-add-shelf-detail.md).

## Revisi 2026-12-22: Langkah 05 implementasi

- `library` mendapat `readingDays()` (tanggal yang punya sesi, untuk streak) dan `sessionsBetween(from, to)` (sesi beserta buku dan jumlah halamannya, untuk Bulan).
- Rute `#/bulan/:month` (`YYYY-MM`) ditambahkan.

Rincian: [Langkah 05](../implementation/step-05-sessions-home-streak.md).

## Revisi 2026-12-22: Langkah 06 implementasi

- `timer` mendapat `keepReading()` ("Lanjut membaca" setelah waktu habis), `prepareFinish()` (menjeda timer dan mengusulkan menit serta tanggal), dan `restore()` untuk Urungkan. `cancel()` mengembalikan `{ undo }`.
- `library` mendapat `addTimerSession(input)`: menyimpan sesi dan menghapus timer dalam satu transaksi.
- "Lanjut membaca" mengubah `mode` timer menjadi `stopwatch`, jadi skema `activeTimer` tidak berubah.

Rincian: [Langkah 06](../implementation/step-06-focus-timer.md).

## Revisi 2026-12-22: Langkah 07 implementasi

- Nilai dan ulasan mendapat rute sendiri, `#/putaran/<readingId>/nilai`. `#/putaran/<readingId>/ubah` hanya untuk status dan tanggal.
- `#/kutipan/baru` ditambahkan untuk kutipan yang bukunya dipilih di form.
- `quotes.remove()` mengembalikan `{ undo }`. Error `QUOTE_NOT_FOUND` dipakai untuk kutipan yang sudah dihapus.
- `library` mendapat `allBooks()` untuk modul yang perlu data bukunya.

Rincian: [Langkah 07](../implementation/step-07-review-quotes.md).

## Revisi 2026-12-22: Langkah 08 implementasi

- `backup.inspect(file)` mengembalikan isi file yang sudah diperiksa beserta akibat kedua cara impor. `importAll(isi, { mode, onProgress })` memakai hasil itu, sehingga file tidak dibaca dua kali.
- `backup` mendapat `health()`, `alert()`, dan `snooze()`. Modul `share` berisi `canShare`, `share`, dan `save`.
- `lists`, `longReviews`, dan `yearGoals` ditulis ke file, tetapi belum diimpor. `lists` dan `longReviews` dilaporkan sebagai dilewati. Aturannya dibuat bersama fiturnya.
- Impor memberi kelonggaran satu hari pada pemeriksaan "tidak boleh di masa depan", untuk file dari zona waktu lain.
- Tanggal selesai dan total halaman disesuaikan bila sesi gabungan dari dua perangkat melewatinya.

Rincian: [Langkah 08](../implementation/step-08-backup-settings.md).

## Revisi 2026-12-22: Langkah 12 implementasi

- `monthly.summary({ month, readings, sessions })` menerima datanya langsung supaya tetap fungsi murni. `library.allReadings()` menyediakan semua putaran beserta bukunya.
- `weeks[].bars[]` juga berisi `book` dan `reading`; tanda bersambungnya bernama `before` dan `after`. `weeks[].rows` adalah jumlah baris pita.

Rincian: [Langkah 12](../implementation/step-12-book-ribbons.md).

## Revisi 2026-12-22: Langkah 13 implementasi

- Kartu bulan digambar oleh modul `monthcard` lewat `drawMonth(data, photos)`, terpisah dari `cards`. Warna dibaca dari pilihan yang tersimpan.
- `monthly.cardPlan({ rows, finished, dropped, photos, room })` menghitung ukuran isi kartu; fungsi murni.
- `weeks[].read` berisi tanggal yang punya sesi baca.

Rincian: [Langkah 13](../implementation/step-13-monthly-card.md).

## Revisi 2026-12-22: focus timer dihapus (diminta user)

Rute `#/fokus` dan `#/fokus/<readingId>`, modul `timer`, fungsi `library.addTimerSession`, serta kode error `TIMER_ACTIVE` dan `TIMER_NOT_FOUND` dihapus. Alamat lama membuka Beranda.

Rincian: [Langkah 13](../implementation/step-13-monthly-card.md).

## Revisi 2026-12-23: Langkah 14 implementasi

- `stats.summary({ year, readings, sessions, today })` menerima data yang sudah dibaca, sehingga modulnya tetap berupa fungsi murni. `year: null` berarti semua tahun.
- `stats.calendar` tidak dibuat, karena `monthly.summary` sudah memuat hari baca. Gantinya adalah `stats.progressColumns(sessions, totalPages)` untuk grafik satu buku.
- Rute baru `#/statistik/:year`, dengan tahun atau `semua`.
- `library.allSessions()` mengembalikan semua sesi dan menyimpannya di memori sampai ada sesi yang berubah.

Lihat [Langkah 14](../implementation/step-14-statistics.md).

## Revisi 2026-12-23: Langkah 15 implementasi

- Rute baru `#/putaran/:readingId` untuk melihat satu putaran.
- `BookView` mendapat field `rating`, yaitu nilai terakhir yang pernah diberikan.

Lihat [Langkah 15](../implementation/step-15-reread.md).

## Revisi 2026-12-23: Langkah 16 implementasi

- `lists` punya `create`, `update`, `put` (menambah atau memindahkan), `take`, `remove`, `get`, dan `all`. Setiap perubahan urutan ditulis dalam satu transaksi, tidak dengan mengirim seluruh urutan seperti di Cinescope. Dengan begitu, beberapa pemindahan cepat tidak saling menimpa.
- Backup sekarang ikut memulihkan `lists`. Buku yang tidak ada di file dilewati, tetapi list-nya tetap dipulihkan. Lembar 1.1 yang membaca file ini melaporkan list sebagai dilewati.
- Kode error baru: `LIST_NOT_FOUND`.

Lihat [Langkah 16](../implementation/step-16-lists.md).

## Revisi 2026-12-23: Langkah 17 implementasi

- `longReviews` punya `get`, `has`, dan `save`. Menyimpan ulasan kosong berarti menghapusnya.
- Backup sekarang memulihkan `longReviews`. Lembar 1.1 yang membaca file ini melaporkannya sebagai dilewati. Yang belum diimpor tinggal `yearGoals`, karena fiturnya belum ada.

Lihat [Langkah 17](../implementation/step-17-long-review.md).
