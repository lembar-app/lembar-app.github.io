Status: SELESAI (dikonfirmasi user 2026-12-22)

# Log Langkah 01 — Fondasi dan scan barcode

## Yang dikerjakan

- Repositori git (`main`), `.gitignore`, tes, cek keamanan, server lokal di port 5174.
- Kerangka PWA: CSP ketat, router, navigasi bawah, tema Jurnal terang dan gelap, font dan ikon di dalam app.
- Validasi ISBN-10/13 dan pembaca barcode: `BarcodeDetector` bila ada, `@zxing/library` 0.23.0 sebagai cadangan.
- `phone-usb.ps1` untuk menyambungkan HP lewat `adb reverse`.

## Commit

- `ec7c216` — fondasi app dan scan barcode ISBN
- `a7fc3a2` — skrip sambungan HP lewat USB

## Perubahan keputusan dari desain

- Rute `#/bulan` dan kode error `SCANNER_FAILED` ditambahkan (dicatat di dokumen 05).
- **Browser uji adalah Brave**, di laptop dan di HP, bukan Chrome seperti yang diasumsikan rencana. Disampaikan user saat konfirmasi.

## Hasil di HP

User menyatakan berhasil di POCO M4 Pro (Android 11). Catatan uji scan tidak dikirim, sehingga belum diketahui: jumlah buku yang terbaca, lamanya, pembaca yang dipakai, dan apakah scan dilakukan di Brave (skrip awal membuka Chrome).

ISBN dari catatan itu masih dibutuhkan untuk Langkah 03.
