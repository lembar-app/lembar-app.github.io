Status: DISETUJUI user (2026-12-22)

# Langkah 7 — Reliability & availability

## Tujuan

Tidak ada target uptime (Langkah 1): app cukup jalan saat dipakai. Yang paling penting adalah data tidak hilang.

| Tujuan | Ukuran |
|---|---|
| **O1. Data tidak hilang** | Kehilangan paling buruk adalah catatan sejak backup terakhir. Pembaruan app dan migrasi tidak pernah menghapus data |
| **O2. Bisa dibuka kapan pun** | Terbuka offline setelah kunjungan pertama |
| **O3. Gangguan luar tidak merusak** | Open Library, Google Books, atau GitHub mati: hanya pencarian, cover baru, dan pembaruan app yang tertunda |
| **O4. Gagal dengan jelas** | Setiap kegagalan menampilkan pesan bahasa Indonesia dan langkah berikutnya |
| **O5. Durasi timer benar** | Durasi tidak bergantung pada layar menyala atau app terbuka |

## Mode kegagalan dan mitigasi

### Data

| # | Kegagalan | Kemungkinan | Mitigasi |
|---|---|---|---|
| K1 | Data situs dihapus, oleh user atau browser. Karena satu alamat dengan Cinescope, menghapus data salah satu app **menghapus keduanya** | Sedang | `navigator.storage.persist()` saat buku pertama disimpan (mengurangi penghapusan otomatis, tidak mencegah penghapusan oleh user); pasang app ke layar utama; pengingat backup; peringatan soal alamat bersama di Pengaturan |
| K2 | User lupa backup | Tinggi | Banner pengingat (lihat di bawah); ekspor dalam satu ketukan |
| K3 | HP hilang atau rusak | Rendah | Hanya terlindungi bila file backup disimpan **di luar HP**; pesan setelah ekspor mengingatkan hal ini |
| K4 | Migrasi skema gagal | Rendah | Satu transaksi yang batal seluruhnya bila gagal. Bila migrasi mengubah data lama, app menawarkan unduh backup **sebelum** migrasi, seperti di Cinescope |
| K5 | Progres tidak cocok dengan sesi | Rendah | Ditulis dalam satu transaksi (Langkah 4). Pengaturan menyediakan "Hitung ulang progres" |
| K6 | Hapus tidak sengaja | Sedang | Urungkan ±5 detik untuk buku, putaran, sesi, kutipan, dan list |
| K7 | Penyimpanan penuh | Rendah | Error `STORAGE_FULL`; isian di layar dipertahankan. Bila hanya cover yang gagal, buku tetap tersimpan |
| K8 | File impor rusak, atau salah pilih "Ganti semua" | Rendah | Pratinjau sebelum menulis; "Gabungkan" sebagai bawaan; "Ganti semua" meminta konfirmasi dan menawarkan ekspor dulu |
| K9 | App terbuka di dua tab | Rendah | Tab lain diberi tahu lewat `BroadcastChannel` dan memuat ulang datanya. Bila skema berubah, tab lama menutup koneksi dan meminta dimuat ulang |
| K10 | Isian hilang karena app tertutup saat menulis | Sedang | Ulasan panjang tersimpan otomatis. Draf ulasan dan kutipan disimpan sementara di `localStorage`, lalu dihapus setelah disimpan |

### Timer

| # | Kegagalan | Mitigasi |
|---|---|---|
| K11 | App ditutup atau HP mati saat timer jalan | Timer aktif ada di database; saat dibuka lagi, durasi dihitung dari jam mulai |
| K12 | Alarm terlambat atau tidak bunyi saat layar terkunci | Wake Lock menjaga layar menyala, dan diminta ulang saat user kembali ke app. Bila tetap terlewat, app menampilkan pukul berapa waktu habis |
| K13 | Timer terlupa berjam-jam | Pemeriksaan di atas 4 jam (R17); durasi bisa dikoreksi |
| K14 | Jam HP berubah saat timer jalan | Durasi negatif atau lebih dari 24 jam dianggap tidak wajar; user diminta mengisi durasi |

### Layanan luar dan perangkat

| # | Kegagalan | Mitigasi |
|---|---|---|
| K15 | Open Library lambat atau mati | Batas 8 detik, lanjut ke Google Books bila ada key, lalu isi manual dengan ISBN sudah terisi |
| K16 | Cover gagal diunduh | Cover pengganti; dicoba lagi saat detail buku dibuka, paling sering sekali per hari |
| K17 | Kamera ditolak atau barcode tidak terbaca | Kolom ketik ISBN selalu tersedia di layar scan |
| K18 | Google Books menolak key atau kuota habis | Pencarian lanjut tanpa Google Books, dengan pesan singkat |
| K19 | Versi app baru bermasalah | Versi baru menunggu user mengetuk "Muat ulang". Perbaikan dirilis sebagai versi baru; database tidak disentuh pembaruan app |
| K20 | Share ke Instagram gagal | Beralih ke unduh PNG |

## Percobaan ulang

| Operasi | Aturan |
|---|---|
| Pencarian buku, gangguan jaringan | Sekali otomatis setelah 1 detik, tetap di dalam batas 8 detik |
| HTTP 429, error lain, atau batas waktu habis | Tidak otomatis; tombol "Coba lagi" |
| Tulis database | Tidak otomatis; error ditampilkan dan isian dipertahankan |

## Backup dan pemulihan

| Aspek | Keputusan |
|---|---|
| Isi | Seluruh data dan foto cover milik user (Langkah 5) |
| Tempat | Di luar browser, disarankan Google Drive. File dibagikan lewat menu share bila didukung, atau diunduh |
| Pengingat | Bila backup terakhir lebih dari **14 hari** dan ada data baru, atau 14 hari setelah buku pertama bila belum pernah backup. Bisa ditunda 3 hari |
| Dicatat sebagai backup | Hanya setelah file dibagikan atau diunduh, bukan saat dibuat |
| Pemulihan | Pengaturan → Impor → pratinjau → Gabungkan atau Ganti semua |
| Backup otomatis ke cloud | Tidak ada; butuh akun atau server |

**Perubahan dari Langkah 1:** N7 menetapkan pengingat 30 hari, mengikuti Cinescope. User menyetujui perubahan menjadi 14 hari karena data Lembar bertambah hampir setiap hari, sehingga 30 hari berarti kehilangan sampai ±25 sesi baca.

**Uji pemulihan (wajib di Fase 2):** ekspor, hapus database, impor, lalu bandingkan. Semua data harus sama, termasuk foto cover, progres, dan streak.

## Pemantauan

Tanpa layanan luar, demi privasi dan biaya:

- **Log error lokal:** 50 error terakhir di Pengaturan dengan tombol Salin. Isinya kode, pesan teknis, waktu, bentuk rute, dan versi app. Tidak memuat judul, ulasan, kutipan, kata pencarian, atau key.
- **Kesehatan:** versi app, jumlah data, pemakaian penyimpanan (angka browser mencakup Cinescope juga), status penyimpanan permanen, dan tanggal backup terakhir.
- **Banner di Beranda:** pengingat backup, penyimpanan di atas 80%, dan versi baru tersedia. Paling banyak satu banner sekaligus, dengan penyimpanan didahulukan.

## Komponen berbayar

Tidak ada. Backup memakai penyimpanan milik user. [Estimasi biaya](pricing-estimate.md) tidak berubah.

## Revisi 2026-12-22: alamat terpisah (disetujui user)

- **K1:** menghapus data situs Cinescope tidak lagi menghapus data Lembar, dan sebaliknya. Menghapus seluruh data browser tetap menghapus keduanya. Peringatan soal alamat bersama di Pengaturan tidak dibuat.
- **Kesehatan:** angka pemakaian penyimpanan hanya mencakup Lembar.

## Revisi 2026-12-22: Langkah 08 implementasi

- Backup langsung disimpan ke folder Download, lalu ada tombol untuk mengirimnya ke Google Drive atau app lain. Urutan ini dipilih karena browser bisa menolak membagikan file `.json`.
- Lembar memakai alamatnya sendiri, `lembar-app.github.io`, sehingga menghapus data situs Lembar tidak menghapus data Cinescope, dan sebaliknya.

Rincian: [Langkah 08](../implementation/step-08-backup-settings.md).

## Revisi 2026-12-22: Langkah 09 implementasi

- Service worker mencocokkan sidik isi setiap file sebelum memasang versi baru. Rilis yang belum tersebar lengkap di server ditolak seluruhnya, dan versi lama tetap berjalan.
- Urutan pemberitahuan di Beranda: penyimpanan hampir penuh, versi baru, lalu pengingat backup.

Rincian: [Langkah 09](../implementation/step-09-offline-install.md).

## Revisi 2026-12-22: focus timer dihapus (diminta user)

Sasaran O5 dan kasus K11–K14 tentang timer tidak berlaku lagi.

Rincian: [Langkah 13](../implementation/step-13-monthly-card.md).
