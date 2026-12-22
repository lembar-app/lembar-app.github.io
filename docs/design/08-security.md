Status: DISETUJUI user (2026-12-22)

# Langkah 8 — Security

> Dokumen ini disusun dengan bantuan AI, yang bisa melewatkan konteks proyek. Bagian bertanda **[review manual]** perlu dicek user.

## Threat model (disetujui user)

### Aset

| Aset | Sensitivitas | Alasan |
|---|---|---|
| Rating, status, tanggal, sesi baca | Rendah–sedang | Memperlihatkan kebiasaan dan jam membaca |
| Ulasan, kutipan, catatan pribadi | Sedang | Bisa memuat hal personal |
| Foto cover dan foto kolase | Sedang | Bisa memuat orang, ruangan, atau lokasi di metadata |
| File backup | Sama dengan seluruh isinya | Tidak dienkripsi |
| Key Google Books | Sedang | Bisa dipakai orang lain untuk menghabiskan kuota |
| Akun GitHub | **Tinggi** | Penguasanya bisa mengganti kode app yang berjalan di HP user |

### Siapa yang boleh mengakses

| Pihak | Akses |
|---|---|
| Pemilik | Penuh, tanpa login |
| Orang yang memegang HP tidak terkunci | Penuh. **Risiko diterima**; perlindungannya adalah kunci layar HP |
| Pengunjung lain alamat app | Hanya kode app dan database mereka sendiri yang kosong |
| Open Library / archive.org | ISBN, kata pencarian, cover yang diminta, dan alamat IP |
| Google | Sama, hanya bila key diisi |
| App lain di `postfoxes.github.io` | **Secara teknis penuh**, termasuk key dan izin kamera. Saat ini hanya Cinescope (dicek 2026-12-22) |

### Yang dipertimbangkan

1. Data berbahaya dari sumber buku, barcode, atau file impor.
2. Pustaka pihak ketiga (pembaca barcode) yang bermasalah.
3. Akun GitHub diambil alih.
4. Kebocoran tidak sengaja: backup masuk repo publik, key masuk log, lokasi di metadata foto.

Di luar cakupan: malware di HP dan akses fisik ke HP yang tidak terkunci.

## Ancaman dan mitigasi

| # | Ancaman | Mitigasi |
|---|---|---|
| S1 | **XSS** dari data buku, ulasan, atau impor | Semua data ditampilkan sebagai teks (`textContent`), tidak pernah `innerHTML`. Diperiksa otomatis sebelum setiap rilis |
| S2 | Lapisan kedua bila S1 bocor | Content Security Policy (di bawah), tanpa skrip atau gaya inline |
| S3 | **File impor jahat** | Batas 200 MB; hanya field yang dikenal yang disalin ke objek baru; tipe, panjang, ID, dan jumlah data dibatasi; pratinjau sebelum menulis |
| S4 | **Gambar jahat** di file impor atau unduhan | Hanya JPEG, PNG, dan WebP. Gambar didekode lalu disimpan ulang lewat canvas; SVG ditolak |
| S5 | **URL jahat** di data buku | URL cover hanya diterima dari `covers.openlibrary.org` dan `books.google.com`, wajib `https`. Tautan luar disusun dari ID, bukan dari URL di data |
| S6 | **Isi barcode sembarangan** | Hanya EAN-13 berawalan 978/979 dengan checksum benar yang diterima. Isinya tidak pernah dibuka sebagai tautan |
| S7 | **Rantai pasok** | Satu pustaka saja, `@zxing/library`. Versi dikunci, disimpan di repo, hash-nya diperiksa otomatis, dan tidak dimuat dari CDN |
| S8 | **Kamera** | Diminta hanya saat user mengetuk "Scan"; tanpa audio; gambar tidak disimpan atau dikirim; kamera mati saat ISBN terbaca, halaman ditinggalkan, atau app ke latar belakang |
| S9 | **Lokasi di metadata foto** | Foto cover dan kolase selalu digambar ulang lewat canvas, sehingga metadata (termasuk GPS) hilang |
| S10 | **Key Google Books bocor** | Lihat bagian di bawah |
| S11 | **Backup terunggah ke repo publik** | `.gitignore` memuat `lembar-*.json` dan `local-data/`; data uji selalu tiruan; diff diperiksa sebelum commit |
| S12 | **Isi pribadi masuk log** | Log hanya memuat kode, pesan teknis, bentuk rute, dan versi. URL permintaan tidak pernah dicatat |
| S13 | **Spoiler di kartu** | Ulasan bertanda spoiler tidak ditampilkan; pratinjau penuh sebelum dibagikan |
| S14 | **Alamat halaman terkirim ke pihak luar** | `referrer: no-referrer` untuk semua permintaan, kecuali ke Google Books API (S10) |
| S15 | **Service worker menyajikan isi yang salah** | Hanya menangani file app sendiri; permintaan ke luar tidak disentuh |
| S16 | **Akun GitHub diambil alih** | **[review manual]** 2FA aktif, token akses seperlunya, dan branch `main` dilindungi |
| S17 | **App lain di alamat yang sama** | **[review manual]** Jangan menerbitkan kode yang tidak dipercaya ke GitHub Pages akun ini, karena kode itu bisa membaca data Lembar dan Cinescope |

## Content Security Policy

Dipasang lewat `<meta>`, karena GitHub Pages tidak menyediakan pengaturan header:

```
default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self';
img-src 'self' blob: data: https://books.google.com;
connect-src 'self' https://openlibrary.org https://covers.openlibrary.org
            https://archive.org https://*.us.archive.org https://www.googleapis.com;
media-src 'self' blob:; manifest-src 'self'; worker-src 'self';
base-uri 'none'; form-action 'none'; object-src 'none'
```

- Cover Open Library diambil dengan `fetch` lalu ditampilkan dari Blob, jadi alamatnya cukup ada di `connect-src`.
- `*.us.archive.org` dibutuhkan karena cover dialihkan ke server yang berubah-ubah.
- WebAssembly tidak diizinkan. Bila pembaca barcode diganti ke `zxing-wasm`, aturan ini harus ditinjau ulang.
- `frame-ancestors` tidak bisa dipasang lewat `<meta>`. Risikonya rendah karena aksi yang merusak meminta konfirmasi atau bisa diurungkan.

## Key Google Books

Google mewajibkan key di alamat permintaan, jadi key tidak bisa disembunyikan seperti token TMDB di Cinescope. Perlindungannya:

| Lapisan | Cara |
|---|---|
| Penyimpanan | `localStorage`, kolom bertipe password, tidak ikut backup, bisa dihapus |
| Log | Alamat permintaan tidak dicatat; pola key disamarkan |
| Pembatasan API | **[review manual]** Di Google Cloud, key hanya boleh memakai Books API |
| Pembatasan situs | **[review manual]** Key hanya boleh dipakai dari `https://postfoxes.github.io/*` |

Supaya pembatasan situs berfungsi, permintaan ke Google mengirim asal situs (`referrerPolicy: 'origin'`), tanpa alamat halaman. Pembatasan ini **belum diuji** dan akan dicek saat implementasi. Panduan langkahnya akan ada di Pengaturan.

Tanpa penagihan aktif di proyek Google-nya, dampak terburuk key yang bocor adalah kuota habis.

## Backup

File backup **tidak dienkripsi**. Siapa pun yang memperoleh filenya bisa membaca ulasan, kutipan, dan catatan pribadi.

| Opsi | Kelebihan | Kekurangan |
|---|---|---|
| **Tanpa enkripsi (usulan)** | Selalu bisa dipulihkan dan dibaca | Bergantung pada keamanan tempat penyimpanan, mis. akun Google |
| Dengan kata sandi | Aman walau file bocor | Lupa kata sandi berarti data hilang selamanya |

Untuk data dengan sensitivitas rendah sampai sedang, risiko kehilangan lebih besar daripada risiko bocor.

## Autentikasi

Tidak ada, sesuai Langkah 1. Bila nanti ada akun atau sinkronisasi, bagian ini wajib dirancang ulang.

## Pemeriksaan di Fase 2

- Tes otomatis untuk impor: `__proto__`, tipe salah, teks sangat panjang, `<script>` di judul, URL cover asing, gambar SVG.
- Tes foto ber-GPS: hasil simpanan dan kartu tidak memuat metadata lokasi.
- Pemeriksaan pola terlarang dan hash pustaka berjalan sebelum setiap rilis.
- Pencarian key di log dan file backup harus kosong.
- Tidak ada pelanggaran CSP di console pada semua halaman.
- **[review manual]** User membaca S1–S17 dan mencocokkannya dengan app sebelum dipakai rutin.

## Komponen berbayar

Tidak ada. [Estimasi biaya](pricing-estimate.md) tidak berubah.

## Revisi 2026-12-22: alamat terpisah (disetujui user)

- **Akses app lain dan S17:** Cinescope tidak bisa membaca data Lembar. Peringatan yang tersisa: jangan menerbitkan app lain di organisasi yang sama.
- **Key Google Books:** pembatasan situs memakai `https://<organisasi>.github.io/*`, bukan `https://postfoxes.github.io/*`.

## Revisi 2026-12-22: Langkah 10 implementasi

- Pembatasan situs untuk key Google Books memakai `https://lembar-app.github.io/*`, sesuai alamat final.
- Commit memakai alamat email anonim GitHub, karena riwayat repo bisa dibaca siapa pun.

Rincian: [log Langkah 10](../implementation/logs/step-10-release-log.md).
