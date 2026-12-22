Status: SELESAI (dikonfirmasi user 2026-12-22)

# Langkah 10 — Rilis

## Tujuan

Lembar terbit di `https://lembar-app.github.io/`, diuji di HP pada alamat aslinya, lalu dinyatakan 1.0.

## Cakupan

1. **Pipeline** `.github/workflows/deploy.yml`: tes, cek keamanan, cek daftar file service worker, dan cek kenaikan versi. Satu saja gagal, tidak ada yang terbit. Hanya folder `app/` yang diterbitkan, hanya action resmi GitHub yang dipakai, dan tidak ada secret.
2. **Service worker darurat** `scripts/emergency-sw.js` bila versi yang sudah terbit macet di HP.
3. **Data tiruan** `scripts/gen-test-data.mjs`: 1.000 buku, 20.000 sesi, dan 10.000 kutipan dalam satu file backup.
4. **Pengukuran kecepatan** dan perbaikan yang tidak memenuhi target dokumen 06.

## Urutan rilis

1. Versi **0.9.0** terbit sebagai versi uji.
2. User menguji di HP: pemasangan di layar utama, tanpa internet, timer dengan layar terkunci, serta backup dan pemulihan.
3. Setelah lulus, versi **1.0.0** terbit dan pencatatan sungguhan dimulai.

## Perbaikan kecepatan

Dengan data sebanyak target dan prosesor diperlambat 4 kali, Beranda awalnya butuh 4,6 detik. Penyebabnya pengingat backup membaca semua kutipan setiap kali, dan streak ditunggu sebelum buku ditampilkan. Sekarang kutipan hanya dibaca bila perlu, dan streak menyusul.

| Metrik | Hasil | Target |
|---|---|---|
| Buka app sampai Beranda tampil | 1,5 detik (streak menyusul di 3,0 detik) | < 2 detik |
| Simpan sesi | 32 ms | < 100 ms |
| Cari di rak | 18 ms | < 100 ms |
| Jejak Baca | 90–230 ms | < 500 ms |
| Ekspor tanpa foto | 1,3–2,7 detik | < 3 detik |
| Ukuran app awal, terkompres | 258 KB | < 300 KB |
| Impor seluruh data | 13–15 detik, dengan layar proses | – |
| Cari di 10.000 kutipan | 1,0 detik | – |

Diukur di laptop dengan prosesor diperlambat, bukan di HP.

## Hasil uji di laptop (2026-12-22)

- 75 tes otomatis dan cek keamanan lulus.
- Alur Langkah 04–09 diulang di Brave. Alur 04 sempat gagal sekali pada batas waktu saat dijalankan bersamaan dengan uji lain, lalu lulus dua kali saat dijalankan sendiri.
- Service worker darurat: cache app terhapus, halaman dimuat ulang satu kali, dan buku tetap ada.

## Hasil di alamat asli (2026-12-22)

- Pipeline di GitHub lulus, dan `https://lembar-app.github.io/` menyajikan versi 0.9.0. Folder `docs/` tidak ikut terbit di alamat app.
- Di Brave laptop dengan profil baru: syarat pemasangan terpenuhi, pencarian ISBN ke Open Library berhasil, buku dan sesi tersimpan, dan app terbuka tanpa internet.
- Sebelum dikirim, email penulis di semua commit diganti alamat anonim GitHub atas persetujuan user. Isi kode tidak berubah.

## Uji di HP oleh user

1. Pasang di layar utama, lalu buka dari ikonnya.
2. Scan barcode, simpan buku, dan catat sesi.
3. Tutup app, nyalakan mode pesawat, buka lagi, dan catat satu sesi.
4. Jalankan timer, kunci layar beberapa menit, lalu pastikan waktunya tetap benar.
5. Backup, hapus data situs, lalu pulihkan dari file.

User menyatakan semuanya berhasil pada 2026-12-22, lalu versi 1.0.0 terbit.
