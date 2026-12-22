Status: DISETUJUI user (2026-12-22)

# Langkah 2 — Estimasi beban

Tujuan: menentukan batas teknis yang benar-benar perlu dikejar, supaya arsitektur tidak overkill. Semua beban terjadi **di perangkat user** (tidak ada server aplikasi). Yang dihitung: ukuran data lokal, kuota penyimpanan browser, permintaan ke sumber data buku, dan kerja CPU/kamera di HP.

Angka kebiasaan baca di bawah adalah asumsi yang disetujui user.

## Ringkasan

| Besaran | Perkiraan realistis (10 tahun) | Target desain |
|---|---|---|
| Pengguna | 1 | 1 |
| Buku di koleksi | ±300 | **1.000** |
| Putaran baca (termasuk baca ulang) | ±330 | 1.500 |
| Sesi baca | ±3.000 | **20.000** |
| Kutipan | ±1.500 | 10.000 |
| Ulasan panjang | ±50 | 300 |
| Data teks | ±2,4 MB | **±15 MB** |
| Cover dan foto cover | ±15 MB | ±90 MB |
| Permintaan ke sumber data buku | 1–5 per tambah buku | jauh di bawah 1 per detik |
| Ukuran app awal (tanpa pembaca barcode dan OCR) | — | < 300 KB |

## Asumsi dasar

- 20–40 buku per tahun, termasuk yang masuk "Ingin dibaca".
- Sekitar 300 sesi per tahun (hampir setiap hari satu sesi). Target 20.000 memberi ruang untuk beberapa sesi per hari selama bertahun-tahun.
- Rata-rata 5 kutipan per buku, ±300 karakter per kutipan.

## Rincian ukuran data (target desain)

| Data | Isi | Ukuran satuan | Jumlah | Total |
|---|---|---|---|---|
| Buku | judul, penulis, penerbit, tahun, ISBN, halaman, genre, sumber, URL cover | 1,5 KB | 1.000 | 1,5 MB |
| Putaran baca | status, tanggal, satuan progres, rating, suka, ulasan | 2 KB | 1.500 | 3 MB |
| Sesi baca | tanggal, posisi dari–sampai, durasi, catatan | 200 B | 20.000 | 4 MB |
| Kutipan | teks, posisi, catatan pribadi | 500 B | 10.000 | 5 MB |
| Ulasan panjang | bagian, rating aspek, slide | 6 KB | 300 | 1,8 MB |
| **Total** | | | | **±15 MB** |

Ini melewati batas `localStorage` (±5 MB), jadi data disimpan di **IndexedDB**, sama dengan Cinescope. `localStorage` hanya untuk preferensi kecil.

## Cover

Ukuran diukur langsung dari Open Library (2026-12-22, dua edisi *Laskar Pelangi*):

| Varian | Ukuran | Waktu unduh | Dipakai untuk |
|---|---|---|---|
| `M` | 11–17 KB | 1,3–4,2 detik | Thumbnail di rak |
| `L` | 11–30 KB | 2,3–3,6 detik | Detail dan kartu Story |

- Dengan ±15 KB (`M`) dan ±30 KB (`L`), 1.000 buku butuh ±45 MB. Jauh lebih kecil dari cover anime, sehingga kedua ukuran bisa disimpan untuk seluruh koleksi.
- Unduhannya lambat, jadi cover perlu **disimpan sejak buku ditambahkan**, bukan diunduh ulang saat rak dibuka.
- Foto cover dari user dikecilkan sebelum disimpan, maksimal ±150 KB. Bila 300 buku memakai foto: ±45 MB.
- Total ±105 MB bersama data teks masih wajar untuk kuota browser modern. App tetap menampilkan pemakaian dan menangani kegagalan karena penyimpanan penuh.

**Dampak ke backup:** foto cover milik user tidak bisa diunduh ulang, jadi harus ikut di backup. Sebagai base64 di JSON, 45 MB foto menjadi ±60 MB. Format backup diputuskan di Langkah 5; cover dari Open Library cukup disimpan URL-nya.

## Permintaan ke sumber data buku

Diukur 2026-12-22, masing-masing satu kali:

| Permintaan | Ukuran | Waktu |
|---|---|---|
| Open Library, cari per ISBN | 0,9 KB | 1,8 detik |
| Open Library, cari per judul | 1,7 KB | 1,8 detik |

- Respons Open Library ±2 detik. UI wajib menampilkan status memuat, dan user bisa langsung beralih ke isi manual tanpa menunggu.
- Batas waktu per sumber: 8 detik, lalu lanjut ke sumber berikutnya atau isi manual.
- Pencarian judul memakai jeda ketik 500 ms dan minimal 3 huruf. Pencarian ISBN hanya berjalan setelah checksum valid.
- Google Books (dengan key user) hanya dipanggil bila Open Library tidak menemukan buku atau user memintanya. Kuota harian key dicek saat implementasi; pemakaian di sini hanya beberapa permintaan per buku.
- HTTP 429: tampilkan pesan, tanpa retry otomatis beruntun.

## Beban CPU dan kamera

| Pekerjaan | Ukuran kerja | Target |
|---|---|---|
| Membuka app dan layar utama | buku yang sedang dibaca dan putaran aktif, bukan seluruh sesi | < 2 detik |
| Menyimpan sesi baca | satu sesi + progres putaran | < 100 ms |
| Cari/filter rak | ≤ 1.000 buku di memori | < 100 ms per ketikan |
| Statistik | agregasi ≤ 20.000 sesi | < 500 ms |
| Scan barcode | ±5–10 frame per detik, area tengah gambar | ISBN terbaca < 2 detik |
| Kartu Story | canvas 1080×1920 | < 1,5 detik |
| Ekspor JSON tanpa foto | ±15 MB | < 3 detik |

- Kamera dimatikan begitu ISBN terbaca atau layar ditinggalkan, demi baterai dan privasi.
- Pustaka barcode cadangan (untuk browser tanpa `BarcodeDetector`) dimuat **hanya saat scan dibuka**. Ukurannya diukur saat pustaka dipilih di Langkah 3.
- OCR kutipan (F18, Could) butuh model bahasa berukuran beberapa MB, jadi juga dimuat hanya saat dipakai.

## Hosting statis

App kecil dan dikunjungi satu orang: pemakaian bandwidth jauh di bawah batas gratis GitHub Pages.

## Batas yang sengaja tidak dikejar

- Banyak pengguna, sinkronisasi, atau server.
- Virtual scrolling, Web Worker untuk statistik, atau kompresi data: baru dipertimbangkan bila target di atas terlampaui atau pengukuran di HP menunjukkan masalah.

## Dampak ke langkah berikutnya

1. Penyimpanan utama IndexedDB, termasuk foto cover sebagai Blob.
2. Sesi baca disimpan terpisah dari buku dan diindeks per putaran serta per tanggal.
3. Progres terakhir disimpan juga di putaran baca, supaya layar utama tidak menghitung ulang semua sesi.
4. Cover diunduh dan disimpan saat buku ditambahkan.
5. Sumber data berurutan dengan batas waktu: Open Library, Google Books (opsional), isi manual.
6. Pembaca barcode cadangan dan OCR dimuat sesuai kebutuhan.
7. Format backup harus menampung foto cover.

## Keputusan user (2026-12-22)

Asumsi 20–40 buku dan ±300 sesi per tahun disetujui tanpa koreksi.
