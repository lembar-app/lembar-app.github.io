Status: SELESAI (dikonfirmasi user 2026-12-23)

# Log Langkah 14 — Statistik dan grafik

## Yang dikerjakan

- Halaman Statistik per tahun dan semua tahun.
- Grafik halaman per hari, minggu, atau bulan di Detail buku.

## Commit

- `ac93895` — statistik dan grafik

## Hasil uji user

User menyatakan sesuai. Rincian per uji tidak dikirim.

## Perubahan keputusan dari desain

- Aturan R8 dipakai juga untuk jumlah halaman di Jejak Baca dan kartu bulan (dokumen 04).
- Yang disimpan di memori adalah daftar sesi, bukan ringkasan per tanggal. Pembukaan pertama pada data uji penuh melewati target 0,5 detik (dokumen 06).
- `stats.calendar` diganti `stats.progressColumns` (dokumen 05).
