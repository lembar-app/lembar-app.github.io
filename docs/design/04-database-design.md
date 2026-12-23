Status: DISETUJUI user (2026-12-22)

# Langkah 4 — Database design

Database: **IndexedDB**, nama `lembar`, versi skema awal **1**. IndexedDB tidak punya JOIN atau foreign key; relasi dan aturan dijaga oleh modul `library` dan `quotes` sebagai satu-satunya penulis.

## Entitas inti

| Entitas | Store | Arti | Target jumlah |
|---|---|---|---|
| **Buku** | `books` | Data satu buku/edisi di koleksi | 1.000 |
| **Putaran baca** | `readings` | Satu kali membaca satu buku: status, tanggal, progres, rating, ulasan | 1.500 |
| **Sesi baca** | `sessions` | Satu kali duduk membaca dalam satu putaran | 20.000 |
| **Kutipan** | `quotes` | Kutipan dari satu buku | 10.000 |
| **Ulasan panjang** | `longReviews` | Bahan carousel, maksimal satu per putaran | 300 |
| **List** | `lists` | Daftar buku berperingkat atau tanpa peringkat | puluhan |
| **Cover** | `covers` | Gambar cover, maksimal satu per buku | 1.000 |
| **Meta** | `meta` | Kunci-nilai milik app | < 10 |

```
books 1 ──── 1..N readings 1 ──── 0..N sessions
  │                  └──────────── 0..1 longReviews
  ├──── 0..N quotes
  ├──── 0..1 covers
  └──── N..N lists (lewat daftar bookId berurutan)
```

**Putaran baca** adalah inti model ini. Status, rating, dan ulasan melekat pada putaran, bukan pada buku, sehingga baca ulang (F12) tidak menimpa penilaian lama. Setiap buku selalu punya minimal satu putaran, termasuk yang masih "Ingin dibaca".

## Object store

Semua `id` berupa UUID (`crypto.randomUUID()`). Tanggal kalender disimpan sebagai string lokal `YYYY-MM-DD`; `createdAt` dan `updatedAt` berupa epoch ms dan ada di setiap store kecuali `meta`.

### `books` — keyPath `id`

| Field | Tipe | Keterangan |
|---|---|---|
| `isbn13` | string \| null | 13 digit tanpa tanda hubung; ISBN-10 dikonversi |
| `title`, `subtitle` | string, string \| null | Judul wajib |
| `authors` | string[] | Boleh kosong |
| `publisher`, `year` | string \| null, number \| null | |
| `totalPages` | number \| null | Bawaan untuk putaran baru |
| `genres` | string[] | Dipilih atau ditulis user; subjek dari sumber hanya menjadi saran karena sering tidak rapi |
| `language` | string \| null | |
| `source` | string | `openlibrary` \| `googlebooks` \| `manual` |
| `sourceId` | string \| null | Mis. `OL24577931M` |
| `coverUrl` | string \| null | Untuk mengunduh ulang cover |

### `readings` — keyPath `id`

| Field | Tipe | Keterangan |
|---|---|---|
| `bookId` | string | |
| `status` | string | `want` \| `reading` \| `finished` \| `dropped` |
| `startedOn`, `finishedOn` | string \| null | `finishedOn` juga dipakai sebagai tanggal berhenti untuk `dropped` |
| `totalPages` | number \| null | Disalin dari buku saat putaran dibuat; edisi baca ulang bisa berbeda |
| `unit` | string | `page` \| `percent`; satuan untuk sesi berikutnya |
| `position` | number | Posisi terakhir dalam `unit`, mulai dari 0. Turunan dari sesi terakhir |
| `lastSessionOn` | string \| null | Turunan, untuk urutan Beranda |
| `rating` | number \| null | **Bilangan bulat 10–100** = 1,0–10,0 |
| `liked` | boolean | |
| `review`, `spoiler` | string, boolean | Ulasan maks. 10.000 karakter |

### `sessions` — keyPath `id`

| Field | Tipe | Keterangan |
|---|---|---|
| `readingId` | string | |
| `date` | string | Bawaan hari ini; dari timer: tanggal mulai |
| `unit` | string | `page` \| `percent`, melekat pada sesi |
| `from`, `to` | number | Posisi sebelum dan sesudah sesi. Bilangan bulat; persen 0–100. Boleh sama bila `minutes` terisi |
| `minutes` | number \| null | Diisi otomatis oleh focus timer atau diketik |
| `note` | string | Maks. 500 karakter |

`from` berarti "sudah selesai sampai sini". Sesi dari 120 ke 150 berarti **30 halaman**, ditampilkan sebagai "hlm. 121–150".

### `quotes` — keyPath `id`

| Field | Tipe | Keterangan |
|---|---|---|
| `bookId` | string | Melekat pada buku, bukan putaran |
| `text` | string | Wajib, maks. 2.000 karakter |
| `location` | object `{unit, value}` \| null | Halaman atau persen |
| `note` | string | Catatan pribadi, maks. 1.000 karakter |

### `longReviews` — keyPath `readingId`

Bentuknya sama dengan Cinescope: `mode`, `hook`, `sections[]` (dengan rating aspek), `slides[]`, `pullQuote`, `theme`. Judul bagian bawaan disesuaikan: Alur, Karakter, Gaya bahasa, Kesimpulan. Disimpan terpisah supaya teks panjang tidak ikut dimuat bersama rak.

### `lists` — keyPath `id`

`title` (maks. 60 karakter), `kind` (`ranked` \| `plain`), `items` (daftar `bookId` berurutan, tanpa duplikat).

### `covers` — keyPath `bookId`

| Field | Tipe | Keterangan |
|---|---|---|
| `blob` | Blob | Satu ukuran saja: varian `L` Open Library atau foto yang sudah dikecilkan |
| `origin` | string | `openlibrary` \| `user`; menentukan apakah gambar wajib ikut backup |
| `width`, `height` | number | Untuk menentukan ukuran di kartu Story |
| `color` | string \| null | Warna dominan untuk tema kartu |

Langkah 2 menghitung ukuran `M` dan `L`. Di sini cukup `L`, karena selisihnya kecil dan satu file lebih sederhana.

### `meta` — keyPath `key`

| key | Isi |
|---|---|
| `lastBackupAt`, `persistRequested` | Status backup dan penyimpanan |
| `yearGoals` | Untuk F13, mis. `{ "2027": 24 }` |
| `activeTimer` | Timer yang sedang berjalan: `readingId`, `mode` (`countdown` \| `stopwatch`), `targetMinutes`, `startedAt`, `pausedAt`, `pausedMs`. Paling banyak satu; tidak ikut backup |

`activeTimer` disimpan di database, bukan di memori, supaya timer selamat saat app ditutup dan bisa dihapus dalam transaksi yang sama dengan penyimpanan sesi. Streak **tidak disimpan**; nilainya selalu dihitung dari tanggal sesi.

Preferensi kecil dan key Google Books ada di `localStorage` dan tidak ikut backup.

## Index

| Store | Nama | keyPath | Unik | Untuk |
|---|---|---|---|---|
| `books` | `byIsbn` | `isbn13` | **ya** | Cek duplikat (F6); buku tanpa ISBN (`null`) otomatis tidak masuk index |
| `readings` | `byBook` | `bookId` | tidak | Semua putaran satu buku, hapus berantai |
| `sessions` | `byReading` | `[readingId, date, createdAt]` | tidak | Riwayat berurutan, mencari sesi terakhir |
| `sessions` | `byDate` | `date` | tidak | Statistik per rentang tanggal, streak |
| `quotes` | `byBook` | `bookId` | tidak | Kutipan per buku |

Status, rating, genre, dan judul tidak diberi index: penyaringannya dilakukan di memori atas ≤ 1.000 buku.

## Aturan bisnis (R1–R21 disetujui user)

| # | Aturan | Usulan |
|---|---|---|
| R1 | Status buku | Mengikuti putaran terbaru |
| R2 | Putaran aktif | Maksimal satu putaran `want` atau `reading` per buku. Baca ulang baru bisa dibuat setelah putaran sebelumnya Selesai atau Berhenti |
| R3 | Status otomatis | Sesi pertama mengubah "Ingin dibaca" menjadi "Sedang dibaca" dan mengisi tanggal mulai. Mencapai akhir buku **menawarkan** Selesai, tidak mengubahnya diam-diam |
| R4 | Progres | Mengikuti sesi dengan tanggal terbaru, dan dihitung ulang setiap sesi ditambah, diubah, atau dihapus |
| R5 | Posisi sesi | `to` harus lebih besar dari `from`, atau sama bila durasi terisi (mis. membaca ulang bagian yang sama), dan tidak melewati total halaman. Celah antar sesi boleh (halaman dilompati) |
| R6 | Ganti satuan di tengah jalan | Boleh bila total halaman diketahui. Sesi lama tetap dengan satuannya; posisi terakhir dikonversi |
| R7 | Statistik halaman | Sesi halaman: `to − from`. Sesi persen: perkiraan dari total halaman, atau tidak dihitung bila totalnya tidak diketahui |
| R8 | Buku selesai **tanpa sesi** (mis. riwayat lama) | Total halamannya dihitung pada tanggal selesai untuk statistik bulan dan tahun, tetapi tidak untuk grafik harian dan streak |
| R9 | Tanggal selesai tidak diingat | Boleh kosong. Buku masuk kelompok "Tanpa tanggal" dan tidak dihitung di statistik per tahun |
| R10 | Rating dan ulasan | Opsional, boleh diisi untuk status apa pun kecuali "Ingin dibaca" |
| R11 | Buku disukai | Bila minimal satu putarannya disukai |
| R12 | ISBN ganda | Ditolak; app membuka buku yang sudah ada. Edisi dengan ISBN berbeda boleh menjadi buku terpisah |
| R13 | Hapus buku | Ikut menghapus putaran, sesi, kutipan, ulasan panjang, cover, dan posisinya di List. App menampilkan jumlah yang terhapus dan tombol **Urungkan** ±5 detik |
| R14 | Hapus putaran | Ikut menghapus sesi dan ulasan panjangnya. Putaran satu-satunya tidak bisa dihapus sendiri; user ditawari menghapus bukunya |

### Focus timer dan streak

| # | Aturan | Usulan |
|---|---|---|
| R15 | Timer aktif | Hanya satu pada satu waktu. Memulai timer pada buku "Ingin dibaca" belum mengubah status; status berubah saat sesinya disimpan (R3) |
| R16 | Waktu habis | Durasi usulan sama dengan target. User bisa memilih "Lanjut membaca", dan durasi selalu bisa dikoreksi sebelum disimpan |
| R17 | Timer terlupa | Stopwatch yang berjalan lebih dari 4 jam: app meminta user memeriksa durasinya sebelum menyimpan |
| R18 | Hari yang dihitung streak | Hari dengan minimal **satu sesi**, dengan atau tanpa timer. Tidak ada batas minimal menit atau halaman |
| R19 | Kapan streak putus | Setelah satu hari penuh tanpa sesi. Selama hari ini belum berakhir, streak kemarin masih tampil dengan tanda "belum membaca hari ini" |
| R20 | Sesi yang dicatat belakangan | Tetap dihitung pada tanggal bacanya, jadi lupa mencatat tidak memutus streak |
| R21 | Lewat tengah malam | Sesi timer dihitung pada tanggal mulai |

## Skenario query

| # | Kebutuhan | Cara |
|---|---|---|
| Q1 | Beranda: sedang dibaca | Saring `readings` di memori, urut `lastSessionOn`; progres dari `position`, tanpa membaca sesi |
| Q2 | Rak, cari, filter | `books` dan `readings` dimuat ke memori saat start (±4,5 MB pada target) |
| Q3 | Detail buku | `readings.byBook`, `sessions.byReading`, `quotes.byBook` |
| Q4 | Catat sesi | Satu transaksi: tambah `sessions`, hitung ulang dan simpan `readings` |
| Q5 | Tambah buku | Satu transaksi: `books` + `readings`. Cover menyusul dalam transaksi terpisah |
| Q6 | Statistik tahun X | `sessions.byDate` dengan rentang tanggal, digabung dengan `readings` di memori |
| Q7 | Semua kutipan | `quotes.getAll()` saat halaman dibuka, urut dan cari di memori |
| Q8 | Gambar di rak | `covers.get(bookId)` saat gambar masuk layar |
| Q9 | Hapus buku | Satu transaksi atas semua store terkait, termasuk `activeTimer` bila milik buku itu |
| Q10 | Streak dan kalender | Tanggal unik dari `sessions.byDate` dibaca sekali saat start, lalu diperbarui di memori setiap sesi berubah |
| Q11 | Selesaikan timer | Satu transaksi: Q4 + hapus `activeTimer` |

## Trade-off yang diambil

| Keputusan | Alternatif | Alasan |
|---|---|---|
| Buku dan putaran baca **dipisah** | Status dan rating langsung di buku | Alternatifnya satu store lebih sedikit, tetapi baca ulang akan menimpa rating dan tanggal lama |
| `position` **disimpan ganda** di putaran | Dihitung dari sesi setiap kali | Beranda tidak perlu membaca sesi. Harganya: setiap perubahan sesi wajib menghitung ulang dalam transaksi yang sama. Karena berupa turunan, nilainya bisa dibangun ulang bila salah |
| Sesi di **store sendiri** | Array di dalam putaran | Putaran tetap kecil saat dimuat ke memori, dan statistik bisa memakai index tanggal |
| Satuan melekat pada **tiap sesi** | Satuan tunggal per putaran | Pindah dari buku cetak ke e-book tidak merusak riwayat. Harganya: statistik harus menangani dua satuan |
| Cover di **store sendiri** | Blob di dalam `books` | Memuat semua buku tidak ikut memuat puluhan MB gambar |
| Kutipan melekat pada **buku** | Pada putaran | Kutipan tetap berguna lintas baca ulang. Akibatnya tidak tercatat di putaran mana kutipan ditemukan |

## Konsistensi

Konsistensi kuat dibutuhkan pada tiga tempat, semuanya dijamin transaksi IndexedDB: buku dengan putaran pertamanya, sesi dengan progres putaran, dan penghapusan berantai. Cover sengaja di luar transaksi karena boleh gagal.

## Migrasi

- Migrasi berurutan `v0→v1→…` di dalam transaksi `versionchange`; satu kegagalan membatalkan semuanya. Pola ini sama dengan Cinescope.
- v1 membuat semua store di atas, termasuk yang fiturnya dikerjakan belakangan.
- File backup mencantumkan `schemaVersion`. Versi lama dikonversi, versi yang lebih baru ditolak dengan pesan jelas.

## Komponen berbayar

Tidak ada. [Estimasi biaya](pricing-estimate.md) tidak berubah.

## Revisi 2026-12-22: Langkah 02 implementasi

Skema tidak berubah. Beberapa keadaan yang belum disebut R1–R14 diperjelas: tanggal mulai mengikuti sesi tertua, tanggal selesai tidak boleh sebelum sesi terakhir, dan buku yang sudah punya sesi, nilai, suka, atau ulasan tidak bisa kembali ke "Ingin dibaca".

Rincian: [log Langkah 02](../implementation/logs/step-02-data-layer-log.md).

## Revisi 2026-12-22: Langkah 12 implementasi

`covers` mendapat field `colorRule`, penanda cara `color` dihitung. Sampul tanpa penanda terbaru dihitung ulang sekali saat warnanya dipakai. Skema tetap v1, karena field ini tidak memakai index dan boleh kosong.

Rincian: [Langkah 12](../implementation/step-12-book-ribbons.md).

## Revisi 2026-12-22: focus timer dihapus (diminta user)

Record `meta.activeTimer`, aturan R15–R17 dan R21, serta query Q11 tidak berlaku lagi. Record yang tersisa dari versi 1.0 dihapus saat app dibuka. Field `sessions.minutes` tetap ada dan diisi dengan diketik. Skema tetap v1.

Rincian: [Langkah 13](../implementation/step-13-monthly-card.md).

## Revisi 2026-12-23: Langkah 14 implementasi

Aturan R8 sekarang juga dipakai untuk jumlah halaman di Jejak Baca dan kartu bulan. Skema database tidak berubah. Lihat [Langkah 14](../implementation/step-14-statistics.md).

## Revisi 2026-12-23: Langkah 15 implementasi

Skema tidak berubah. Dua keadaan diperjelas: putaran baru memakai satuan putaran sebelumnya, dan saringan nilai di Rak memakai nilai terakhir bila putaran terbaru belum dinilai. Lihat [Langkah 15](../implementation/step-15-reread.md).

## Revisi 2026-12-23: Langkah 16 implementasi

Store `lists` dipakai sesuai rancangan, ditambah `id`, `createdAt`, dan `updatedAt` seperti record lain. Satu list memuat paling banyak 1.000 buku. Skema tetap v1. Lihat [Langkah 16](../implementation/step-16-lists.md).

## Revisi 2026-12-23: Langkah 17 implementasi

Record `longReviews` berisi `readingId`, `mode`, `hook`, `sections[]`, `slides[]`, `pullQuote`, `createdAt`, dan `updatedAt`. Dua hal berbeda dari Cinescope:

- `theme` tidak disimpan. Slide memakai pilihan warna yang sama dengan kartu Story lain.
- Kutipan boleh sampai 300 karakter (di Cinescope 160), supaya kutipan tersimpan bisa dipakai.

Skema tetap v1. Lihat [Langkah 17](../implementation/step-17-long-review.md).
