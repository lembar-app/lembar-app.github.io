Status: SELESAI (dikonfirmasi user 2026-12-23)

# Rencana implementasi (Fase 2)

Desain acuan: `docs/design/01`–`12` (semua disetujui 2026-12-22). Setiap langkah bisa diuji sendiri, diawali bagian yang paling belum terbukti: scan barcode di HP.

Lingkungan uji user: **Windows, PowerShell**, dan **HP Android**. Browser di keduanya adalah **Brave**. Node.js hanya dipakai untuk tes dan server lokal.

## Tabel tracking

| Langkah | Judul | Cakupan | Status | Dikonfirmasi user | Log |
|---|---|---|---|---|---|
| 01 | [Fondasi dan scan barcode](step-01-foundation-scan.md) | Git, kerangka app, tema Jurnal, navigasi, validasi ISBN, kamera dan pembaca barcode (F1 sebagian) | Selesai | 2026-12-22 | [Log](logs/step-01-foundation-scan-log.md) |
| 02 | [Lapisan data](step-02-data-layer.md) | IndexedDB skema v1, modul `library`, aturan R1–R14, progres, urungkan hapus | Selesai | 2026-12-22 | [Log](logs/step-02-data-layer-log.md) |
| 03 | [Sumber buku](step-03-book-sources.md) | Open Library, Google Books opsional, cover; perbandingan dengan ≥20 ISBN milik user (F2, F3) | Selesai | 2026-12-22 | [Log](logs/step-03-book-sources-log.md) |
| 04 | [Tambah, Rak, dan Detail](step-04-add-shelf-detail.md) | Alur scan sampai simpan, isi manual, saring dan cari, ubah dan hapus (F1–F7, F21, F25) | Selesai | 2026-12-22 | [Log](logs/step-04-add-shelf-detail-log.md) |
| 05 | [Sesi baca, Beranda, dan streak](step-05-sessions-home-streak.md) | Catat sesi halaman/persen, tepi buku, streak, kalender hari baca (F8, F9, F27) | Selesai | 2026-12-22 | [Log](logs/step-05-sessions-home-streak-log.md) |
| 06 | [Focus timer](step-06-focus-timer.md) | Hitung mundur dan stopwatch, Wake Lock, lanjut setelah app tertutup (F26). Dihapus di 1.1 atas permintaan user | Selesai | 2026-12-22 | [Log](logs/step-06-focus-timer-log.md) |
| 07 | [Ulasan dan kutipan](step-07-review-quotes.md) | Nilai, suka, ulasan, spoiler, kutipan (F14, F15, F17) | Selesai | 2026-12-22 | [Log](logs/step-07-review-quotes-log.md) |
| 08 | [Backup dan pengaturan](step-08-backup-settings.md) | Ekspor/impor, pengingat 14 hari, key Google Books, log error (F24) | Selesai | 2026-12-22 | [Log](logs/step-08-backup-settings-log.md) |
| 09 | [Offline dan pemasangan](step-09-offline-install.md) | Service worker, pasang di HP, pemberitahuan versi baru | Selesai | 2026-12-22 | [Log](logs/step-09-offline-install-log.md) |
| 10 | [Rilis 1.0](step-10-release.md) | GitHub Actions, uji performa dan pemulihan di HP, rilis | Selesai | 2026-12-22 | [Log](logs/step-10-release-log.md) |
| 11 | [Kartu Story ulasan dan kutipan](step-11-story-cards.md) | Kartu 1080×1920, warna, bagikan, nama di kartu (F19, F20) | Selesai | 2026-12-22 | [Log](logs/step-11-story-cards-log.md) |
| 12 | [Pita buku di Jejak Baca](step-12-book-ribbons.md) | Pita dari tanggal mulai sampai selesai, daftar selesai dan berhenti (F29) | Selesai | 2026-12-22 | [Log](logs/step-12-book-ribbons-log.md) |
| 13 | [Kartu Monthly Reads dan rilis 1.1](step-13-monthly-card.md) | Kartu bulan, sampai 4 foto, hapus focus timer, rilis (F30, F31) | Selesai | 2026-12-23 | [Log](logs/step-13-monthly-card-log.md) |
| 14 | [Statistik dan grafik](step-14-statistics.md) | Halaman Statistik per tahun dan semua, grafik halaman per buku (F10, F23, F28) | Selesai | 2026-12-23 | [Log](logs/step-14-statistics-log.md) |
| 15 | [Baca ulang](step-15-reread.md) | Putaran baca baru dengan sesi, tanggal, dan nilai terpisah (F12) | Selesai | 2026-12-23 | [Log](logs/step-15-reread-log.md) |
| 16 | [List](step-16-lists.md) | Kumpulan buku dengan atau tanpa peringkat, dibagikan sebagai kartu Story (F22) | Selesai | 2026-12-23 | [Log](logs/step-16-lists-log.md) |
| 17 | [Ulasan panjang dan rilis 1.2](step-17-long-review.md) | Ulasan per bagian menjadi beberapa slide, lalu rilis (F16) | Selesai | 2026-12-23 | [Log](logs/step-17-long-review-log.md) |

Status: Belum → Sedang dikerjakan → Menunggu konfirmasi → Selesai.

Versi 1.1 selesai pada Langkah 13. Versi 1.2 dikerjakan pada Langkah 14–17 dan terbit pada Langkah 17. Semua langkah yang direncanakan sudah selesai.
