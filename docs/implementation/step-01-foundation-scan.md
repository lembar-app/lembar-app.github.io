Status: SELESAI (dikonfirmasi user 2026-12-22)

# Langkah 01 — Fondasi dan scan barcode

## Tujuan

Kerangka app berjalan dengan tema Jurnal, dan scan ISBN terbukti (atau terbukti tidak cukup baik) di HP Android user sebelum fitur lain dibangun di atasnya.

## Cakupan

1. Repositori git, `.gitignore`, tes, cek keamanan, server lokal di port 5174.
2. Kerangka app: CSP, router, navigasi bawah, tema Jurnal terang dan gelap mengikuti HP, font di dalam app, ikon, manifest.
3. `logic/isbn.js`: ISBN-10 dan ISBN-13, checksum, konversi.
4. `scanner.js`: kamera belakang, `BarcodeDetector` bila ada, `@zxing/library` 0.23.0 sebagai cadangan yang dimuat hanya saat scan.
5. Layar Tambah dan Scan. Layar lain berisi keterangan sampai langkahnya dikerjakan.

## Catatan uji sementara

Layar Scan mencatat ISBN yang terbaca, pembaca yang dipakai, dan lama membacanya, supaya hasil di HP bisa disalin dan dikirim. Daftar ISBN yang sama dipakai untuk membandingkan sumber buku di Langkah 03. Bagian ini dihapus di Langkah 04.

## Dianggap berhasil bila

- Sedikitnya 8 dari 10 buku terbaca, umumnya dalam 5 detik.
- Kamera mati saat ISBN terbaca, layar ditinggalkan, atau app pindah ke latar belakang.
- Izin kamera ditolak tidak membuat buntu: ISBN tetap bisa diketik.

Bila kedua pembaca kurang baik, `zxing-wasm` diuji sebagai pengganti (dokumen 03) dengan meninjau ulang CSP.

## Hasil uji di laptop (2026-12-22)

- 13 tes otomatis dan cek keamanan lulus.
- Diuji di Edge dengan video kamera tiruan. Laptop ini tidak punya pembaca bawaan, jadi yang teruji adalah **pembaca cadangan**: 3 dari 4 barcode ISBN terbaca (tegak 0,1 detik; miring 22° 0,4 detik; diputar 90° 1,7 detik). Yang gagal adalah barcode buram yang juga miring 9°.
- `@zxing/library` dipanggil dengan beberapa ukuran dan sudut bergantian, karena panggilan biasa gagal pada barcode miring.
- Dari 257 pembacaan ISBN acak dengan gambar buram, 23 salah baca, semuanya menjadi angka yang bukan ISBN sehingga ditolak. Tidak ada yang menjadi ISBN lain.
- Kamera mati setelah ISBN terbaca, saat layar ditinggalkan, dan saat app ke latar belakang. Izin ditolak menampilkan pesan dan kolom ketik ISBN.

**Belum teruji:** kamera sungguhan, pembaca bawaan Chrome, dan fokus kamera di HP Android.

## Penyesuaian dari desain

- Rute `#/bulan` ditambahkan untuk tab Bulan (dokumen 12). Di 1.0 isinya kalender streak, yang di dokumen 05 semula berada di `#/statistik`.
- Kode error baru `SCANNER_FAILED` bila pustaka pembaca cadangan gagal dimuat.

## Menyambungkan HP

Penerusan port `chrome://inspect` hanya hidup selama Chrome laptop terbuka, sehingga situs tidak terjangkau saat Chrome tertutup. Penggantinya `scripts/manual-test/phone-usb.ps1`, yang memakai `adb reverse` dari Android SDK di laptop.
