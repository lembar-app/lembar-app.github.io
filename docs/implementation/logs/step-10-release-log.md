Status: SELESAI (dikonfirmasi user 2026-12-22)

# Log Langkah 10 — Rilis 1.0

## Yang dikerjakan

- Pipeline GitHub Pages, cek kenaikan versi, service worker darurat, dan pembuat data tiruan.
- Beranda dipercepat dari 4,6 menjadi 1,5 detik pada data target dengan prosesor diperlambat.
- Versi 0.9.0 terbit untuk diuji di HP, lalu 1.0.0.

## Commit

- `c425867` — persiapan rilis 0.9.0
- `88ca870` — rilis 1.0.0

## Hasil

- User menyatakan semua uji di HP berhasil, setelah menerima panduan uji dan panduan membuat key Google Books. Rincian per uji tidak dikirim.
- Pembaruan sungguhan dari 0.9.0 ke 1.0.0 di alamat asli diuji di Brave laptop: pemberitahuan muncul, versi berganti, dan catatan utuh.

## Perubahan keputusan dari desain

- Email penulis di riwayat commit diganti alamat anonim GitHub sebelum repo dikirim. Dicatat di dokumen 08.
- Tag git tidak dibuat; nomor versi tercatat di `CHANGELOG.md`.

## Belum dikerjakan

- Kecepatan di HP dengan data sebanyak target belum diukur. Angka yang ada berasal dari laptop dengan prosesor diperlambat.
