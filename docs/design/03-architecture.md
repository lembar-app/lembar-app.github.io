Status: DISETUJUI user (2026-12-22)

# Langkah 3 — Arsitektur umum (High Level Design)

## Ringkasan keputusan

Lembar adalah **PWA statis tanpa backend**, sama dengan Cinescope: semua logika berjalan di browser, data disimpan di IndexedDB perangkat, data buku diambil langsung dari Open Library (dan Google Books bila user mengisi key), barcode dibaca di perangkat, dan kartu Story dibuat di `<canvas>`.

Tiga hal yang berbeda dari Cinescope:

1. **Kamera dan pembaca barcode** untuk ISBN.
2. **Cover disimpan sebagai data app** (Blob di IndexedDB), bukan cache service worker, karena unduhannya lambat dan sebagian berupa foto milik user.
3. **Dua sumber data berurutan** dengan isi manual sebagai jalan terakhir yang selalu tersedia.

## Gambaran komponen

```
┌───────────────────────────── Perangkat user (browser / PWA) ─────────────────────────────┐
│  UI (views)                Layanan (modul JS)                       Penyimpanan           │
│  ──────────                ──────────────────                       ───────────           │
│  Beranda (sedang dibaca)   library    (buku, putaran, sesi) ──────► IndexedDB "lembar"    │
│  Rak / Diary               quotes     (kutipan)                     buku, putaran, sesi,  │
│  Tambah buku / Scan ─────► booksource (pencarian berurutan)         kutipan, ulasan,      │
│  Detail buku                 ├─ openlibrary                         list, cover (Blob)    │
│  Editor / Ulasan panjang     └─ googlebooks (opsional)                                    │
│  Kutipan                   scanner    (kamera + barcode)            localStorage          │
│  List, Statistik           covers     (unduh, kecilkan, simpan)     "lembar.*" preferensi │
│  Kartu Story / slide       cards      (render canvas)                                     │
│  Pengaturan / Backup       share, backup                                                  │
│                                                                                           │
│  Service worker: cache file app saja ("lembar-<versi>")                                   │
└────────┬───────────────────┬──────────────────────┬─────────────────────┬────────────────┘
         │ file app          │ ISBN / kata kunci    │ cover               │ share sheet OS
         ▼                   ▼                      ▼                     ▼
   GitHub Pages     Open Library API,        covers.openlibrary.org   Instagram, TikTok
                    Google Books API         (redirect ke archive.org)
```

## Komponen dan tanggung jawab

| Komponen | Tanggung jawab | Asal |
|---|---|---|
| **UI shell & router** | Satu `index.html`, pindah view lewat hash (`#/beranda`, `#/rak`, `#/tambah`, `#/buku/<id>`, …) | Cinescope, disesuaikan |
| **View Beranda** | Buku yang sedang dibaca dengan bar progres dan tombol "Catat sesi" (N11) | Baru |
| **View Tambah buku** | Scan, ketik ISBN, cari judul, isi manual; pratinjau yang bisa disunting (F1–F6) | Baru |
| **`library`** | Aturan bisnis buku, putaran baca, dan sesi: validasi, hitung progres, status, duplikat ISBN. Satu-satunya penulis data tersebut | Pola `entries` Cinescope |
| **`quotes`** | Kutipan per buku dan daftar semua kutipan (F17) | Baru |
| **`isbn`** | Validasi checksum, konversi ISBN-10 ke 13; fungsi murni | Baru |
| **`booksource`** | Memanggil sumber berurutan dengan batas waktu 8 detik, memetakan hasil ke satu format | Pola `sources` Cinescope |
| **`scanner`** | Buka kamera belakang, baca EAN-13 berawalan 978/979, matikan kamera | Baru |
| **`covers`** | Unduh cover, kecilkan foto user, simpan Blob; membuat cover pengganti bila tidak ada gambar | Baru |
| **`cards`** | Kartu Story catatan, kutipan, dan List; slide ulasan panjang | Cinescope, disesuaikan |
| **`stats`** | Agregasi buku, halaman, rating, genre, streak | Cinescope, diperluas |
| **`store`** | Pembungkus IndexedDB, migrasi versi, transaksi | Cinescope |
| **`backup`, `share`** | Ekspor/impor berversi; Web Share dengan cadangan unduh PNG | Cinescope, disesuaikan |
| **Service worker** | Pre-cache file app; pustaka barcode ikut di-cache setelah pertama dipakai | Cinescope, disederhanakan |

Modul Cinescope **disalin**, bukan dibagi sebagai pustaka bersama. Dua app bisa berubah sendiri-sendiri tanpa saling merusak; akibatnya, perbaikan bug di satu app harus disalin manual bila relevan.

## Pencarian buku

1. ISBN divalidasi. Bila sudah ada di koleksi, buka buku tersebut.
2. Cari di **Open Library**.
3. Bila tidak ditemukan, gagal, atau lewat 8 detik, dan key tersedia: cari di **Google Books**.
4. Bila tetap tidak ada: buka **isi manual** dengan ISBN sudah terisi.

Tombol "Isi manual" tampil sejak awal, jadi user tidak harus menunggu.

## Scan barcode

| Opsi | Ukuran unduhan (gzip) | Lisensi | Catatan |
|---|---|---|---|
| `BarcodeDetector` bawaan | 0 | — | Tidak tersedia di semua browser |
| **`@zxing/library`** (JS) | ±108 KB | Apache-2.0 | JavaScript murni, tidak perlu melonggarkan CSP |
| `html5-qrcode` | ±108 KB | Apache-2.0 | Membawa UI sendiri yang tidak dibutuhkan |
| `@undecaf/zbar-wasm` | ±177 KB (wasm saja) | LGPL-2.1+ | WebAssembly, CSP perlu dilonggarkan |
| `zxing-wasm` | ±414 KB (wasm saja) | MIT | WebAssembly, paling besar |

**Usulan:** pakai `BarcodeDetector` bila browser mendukung EAN-13; bila tidak, muat `@zxing/library` dari file app sendiri (bukan CDN), hanya saat layar scan dibuka. Ukuran di atas diukur 2026-12-22. Kecepatan dan akurasinya **belum diuji** di HP; itu menjadi bagian langkah implementasi scan. Bila hasilnya kurang baik, `zxing-wasm` menjadi pengganti.

Bila kamera ditolak atau tidak ada, layar scan menampilkan kolom ketik ISBN.

## Cover

Diuji di browser (2026-12-22): cover Open Library bisa diambil dengan `fetch`, digambar ke canvas, dan diekspor ke PNG, meski melewati dua kali redirect ke `archive.org`. Cover Google Books gagal diambil karena tidak mengirim CORS.

| Sumber cover | Disimpan sebagai | Offline | Bisa di kartu Story |
|---|---|---|---|
| Open Library | Blob di IndexedDB | Ya | Ya |
| Foto/galeri user | Blob, dikecilkan sampai ±150 KB | Ya | Ya |
| Google Books | URL saja | Tidak | Tidak |
| Cover pengganti (judul + penulis di atas warna) | Dibuat saat tampil | Ya | Ya |

- Untuk buku dari Google Books, app mencoba cover Open Library dengan ISBN yang sama lebih dulu. Bila tidak ada, cover Google hanya tampil saat online, dan app menawarkan "Foto cover sendiri".
- **Keterbatasan:** dua cover `L` yang diuji hanya selebar 300 dan 128 piksel. Di kartu Story 1080 piksel, cover kecil akan terlihat buram. Kartu menampilkan cover lebih kecil bila resolusinya rendah, dan foto user menjadi cara mendapatkan hasil tajam.
- Kegagalan mengunduh cover tidak menggagalkan penyimpanan buku.
- CSP harus mengizinkan `covers.openlibrary.org`, `archive.org`, dan `*.us.archive.org`.

## Berbagi alamat dengan Cinescope

> **Digantikan 2026-12-22:** Lembar memakai alamat terpisah. Lihat revisi di akhir dokumen.

Bila keduanya di GitHub Pages akun yang sama (`postfoxes.github.io/media-notelist/` dan `postfoxes.github.io/lembar/`), browser menganggapnya **satu situs**: IndexedDB, localStorage, cache, dan kuota berada di ruang yang sama.

- Semua nama memakai awalan sendiri: database `lembar`, preferensi `lembar.*`, cache `lembar-*`. Sudah dicek: Cinescope memakai database `cinescope` dan preferensi `cs.*`, dan service worker-nya hanya menghapus cache berawalan `cinescope-`, jadi tidak bentrok.
- Menghapus "data situs" di browser akan menghapus **data kedua app sekaligus**. Backup tetap wajib untuk masing-masing.
- Kode di satu app secara teknis bisa membaca data app lain. Ini diterima karena keduanya milik user.

Alternatifnya, Lembar ditaruh di hosting statis gratis lain sehingga alamat dan datanya terpisah, dengan tambahan satu akun dan alur rilis yang berbeda.

## Alur utama

**A. Tambah lewat scan:** Tambah → Scan → ISBN terbaca, kamera mati → pencarian → pratinjau disunting → simpan buku dan putaran baca → cover diunduh di belakang layar.

**B. Catat sesi:** Beranda → "Catat sesi" → isi "sampai halaman X" → simpan. Sesi dan progres putaran ditulis dalam satu transaksi. Bila mencapai akhir buku, app menawarkan status Selesai, rating, dan ulasan.

**C. Bagikan:** Detail atau Kutipan → pilih tema → canvas → share sheet; di desktop PNG diunduh.

**D. Offline:** semua layar, sesi, ulasan, dan kutipan tetap jalan. Pencarian menampilkan pesan offline dan menawarkan isi manual. Scan tetap bisa membaca ISBN bila pembaca barcode sudah tersedia.

## Kebutuhan lain

- Vanilla JavaScript (ES modules), tanpa framework dan tanpa build step, sama dengan Cinescope.
- Kamera butuh HTTPS atau `localhost`. Untuk uji di HP sebelum rilis, app perlu diakses lewat HTTPS; caranya ditentukan di Langkah 10.
- Repo GitHub publik hanya berisi kode. Data baca dan key Google Books tetap di perangkat.
- Semua komponen gratis; lihat [estimasi biaya](pricing-estimate.md).

## Keputusan user (2026-12-22)

1. **Hosting:** GitHub Pages. Awalnya di akun yang sama dengan Cinescope, lalu diubah menjadi organisasi terpisah (lihat revisi di bawah).
2. **HP untuk uji scan:** Android. Chrome Android menjadi target uji utama; pembaca barcode cadangan tetap disediakan untuk browser lain.

## Revisi 2026-12-22: focus timer dan streak (disetujui user)

| Komponen baru | Tanggung jawab |
|---|---|
| **View Timer** | Layar fokus: buku, waktu, jeda/selesai/batal, lalu form sesi dengan durasi terisi |
| **`timer`** | Hitung durasi dari jam mulai dan total jeda (fungsi murni), simpan timer aktif, minta Screen Wake Lock, bunyi/getar di akhir |
| **`streak`** | Hitung streak berjalan dan terpanjang dari daftar tanggal sesi (fungsi murni) |

**Alur:** Beranda → "Mulai fokus" → timer aktif disimpan ke database → selesai → "sampai halaman X" → sesi disimpan dan timer aktif dihapus dalam satu transaksi.

Bila Wake Lock tidak tersedia atau ditolak (mis. mode hemat baterai), timer tetap menghitung dengan benar; hanya alarmnya yang mungkin terlambat. Tidak ada komponen luar atau biaya baru.

## Revisi 2026-12-22: alamat terpisah dari Cinescope (disetujui user)

Lembar diterbitkan dari **organisasi GitHub gratis** milik user, dengan alamat `https://<organisasi>.github.io/`. Browser memperlakukan setiap nama di bawah `github.io` sebagai situs berbeda (`github.io` tercantum di Public Suffix List, dicek 2026-12-22), sehingga data, kuota, dan izin kamera terpisah penuh dari Cinescope.

Dokumen ini semula menyebut pemisahan butuh akun hosting baru dan alur rilis berbeda. Itu keliru: organisasi memakai akun dan alur rilis yang sama. Awalan `lembar` pada nama database, preferensi, dan cache tetap dipakai.

## Revisi 2026-12-22: browser user adalah Brave

User memakai Brave di laptop dan HP, bukan Chrome. Arsitekturnya tetap, karena Brave memakai mesin yang sama. Yang perlu diuji di Brave secara khusus adalah fitur yang disentuh perlindungan privasinya: pembacaan canvas (pembaca barcode cadangan, kartu Story), ketahanan data, dan pemasangan app.

Rincian: [log Langkah 01](../implementation/logs/step-01-foundation-scan-log.md).

## Revisi 2026-12-22: focus timer dihapus (diminta user)

View Timer dan modul `timer` tidak ada lagi, begitu juga pemakaian Screen Wake Lock, bunyi, dan getar.

Rincian: [Langkah 13](../implementation/step-13-monthly-card.md).
