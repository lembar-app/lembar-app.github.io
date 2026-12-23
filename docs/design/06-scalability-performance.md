Status: DISETUJUI user (2026-12-22)

# Langkah 6 — Scalability & performance

## Target

Satu pengguna di HP Android kelas menengah. Data target dari Langkah 2: 1.000 buku, 1.500 putaran, 20.000 sesi, 10.000 kutipan.

| Metrik | Target |
|---|---|
| Buka app sampai Beranda tampil (dari cache) | < 2 detik |
| Simpan sesi | < 100 ms |
| Cari/filter rak | < 100 ms per ketikan |
| Statistik satu tahun, Halaman Bulan | < 500 ms |
| Kartu Story, termasuk Monthly Reads | < 1,5 detik |
| ISBN terbaca setelah kamera siap | < 2 detik |
| Ekspor tanpa foto | < 3 detik |
| Ukuran app awal | < 300 KB |

## Uji beban awal

Skema Langkah 4 diisi data tiruan sebanyak target, lalu diukur di browser laptop (16 inti, 2026-12-22). Kolom terakhir adalah **perkiraan** dengan pengali 4 untuk HP menengah, bukan hasil ukur di HP.

| Operasi | Laptop (median) | Perkiraan HP | Target | |
|---|---|---|---|---|
| Muat semua buku dan putaran saat start | 74 ms | ±300 ms | < 2 detik | Aman |
| Baca tanggal unik untuk streak | 80 ms | ±320 ms | — | Tunda sampai Beranda tampil |
| Simpan sesi dan hitung ulang progres | 1 ms | ±5 ms | < 100 ms | Aman |
| Ambil sesi satu bulan | 3 ms | ±12 ms | < 500 ms | Aman |
| Ambil sesi satu tahun | 29 ms | ±115 ms | < 500 ms | Aman |
| Agregasi **seluruh** 20.000 sesi | 277 ms | **±1,1 detik** | < 500 ms | **Lewat target** |
| Ekspor JSON tanpa foto (12,4 MB) | 654 ms | ±2,6 detik | < 3 detik | Tipis |
| Baca dan parse file backup | 60 ms | ±240 ms | — | Aman |
| Impor seluruh data | 2,8 detik | ±11 detik | — | Butuh indikator proses |

**Kesimpulan:** skema dan index Langkah 4 cukup. Yang perlu penanganan hanya statistik sepanjang masa dan impor.

## Bottleneck dan penanganannya

| # | Bottleneck | Penanganan |
|---|---|---|
| B1 | Statistik sepanjang masa | Bawaan menampilkan **tahun berjalan**. "Sepanjang masa" dihitung sekali saat dibuka, lalu ringkasan per tanggal disimpan di memori dan diperbarui setiap sesi berubah |
| B2 | Start | Beranda digambar dari buku dan putaran dulu; streak menyusul |
| B3 | Impor lama | Layar proses yang tidak bisa ditutup tanpa sengaja; tetap satu transaksi supaya tidak ada impor setengah jadi |
| B4 | Rak dengan ratusan cover | 60 buku per halaman; cover dibaca dari database hanya saat masuk layar, dan alamat gambarnya dilepas saat keluar |
| B5 | Foto cover dari kamera (beberapa MB) | Dikecilkan sebelum disimpan, sisi terpanjang 1.200 piksel |
| B6 | Scan barcode | Video 1280×720; hanya area tengah yang dibaca, 5–10 kali per detik, dan tidak ada pembacaan baru sebelum yang lama selesai |
| B7 | Kartu Monthly Reads dengan banyak cover | Cover dibaca dari database (bukan internet) dan didekode bersamaan. Kartu digambar ulang hanya saat pilihan berubah |
| B8 | Ekspor dengan foto | Foto diubah ke base64 satu per satu, dan file disusun dari potongan supaya memori tidak melonjak |
| B9 | Sumber data lambat | Batas waktu 8 detik, pembatalan pencarian lama, dan hasil pencarian disimpan di memori selama 5 menit |
| B10 | Tampilan timer | Diperbarui sekali per detik, berhenti saat layar tidak terlihat; durasi dihitung ulang dari jam mulai |

## Caching

| Sumber | Strategi |
|---|---|
| File app | Pre-cache per versi, cache-first |
| Pustaka barcode | Tidak ikut unduhan awal; disimpan setelah pertama dipakai |
| Cover | IndexedDB, bukan service worker |
| Cover Google Books, API pencarian | Tidak disimpan |

## Rencana pengukuran di Fase 2

1. Skrip pembuat data tiruan sesuai target, dalam bentuk file backup yang bisa diimpor.
2. Ukur semua metrik di atas dengan CPU diperlambat 4×.
3. Ukur sekali di HP Android user, terutama scan barcode dan kartu Monthly Reads.
4. Hasil dicatat di log langkah terkait. Target yang gagal diperbaiki sebelum rilis.

## Yang sengaja tidak dilakukan

- Virtual scrolling dan Web Worker: belum perlu pada hasil ukur di atas. Bila ekspor di HP melewati 3 detik, Web Worker menjadi pilihan pertama.
- Ringkasan statistik tersimpan di database: menambah data ganda yang harus dijaga, padahal ringkasan di memori sudah cukup.
- CDN tambahan, bundler, atau backend.

## Komponen berbayar

Tidak ada. [Estimasi biaya](pricing-estimate.md) tidak berubah.

## Revisi 2026-12-22: Langkah 10 implementasi

Semua target yang sudah ada fiturnya tercapai pada data target dengan prosesor diperlambat 4 kali, setelah Beranda diperbaiki dari 4,6 menjadi 1,5 detik. Hasil lengkap: [Langkah 10](../implementation/step-10-release.md).

## Revisi 2026-12-23: Langkah 14 implementasi

- B1: yang disimpan di memori adalah daftar sesi yang sudah urut, bukan ringkasan per tanggal. Menghitung ulang ringkasan dari 20.000 sesi hanya 0,2 detik pada prosesor yang diperlambat 4 kali. Yang lama adalah membaca database.
- Pembukaan pertama memakan 1,8–1,9 detik pada data uji penuh, melewati target 0,5 detik. Pembukaan berikutnya 0,3 detik.

Lihat [Langkah 14](../implementation/step-14-statistics.md).
