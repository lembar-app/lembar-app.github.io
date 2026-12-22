Status: SELESAI (dikonfirmasi user 2026-12-22)

# Langkah 02 — Lapisan data

## Tujuan

Buku, putaran baca, dan sesi tersimpan dengan aman di HP sebelum layar yang memakainya dibangun.

## Cakupan

1. `store.js`: IndexedDB `lembar` skema v1 dengan semua store dan index di dokumen 04.
2. `logic/rules.js`: aturan buku, putaran, sesi, progres, pencarian rak (fungsi murni).
3. `library.js`: satu-satunya penulis buku, putaran, dan sesi, sesuai kontrak dokumen 05.
4. Panel sementara **Uji penyimpanan** di Pengaturan. Panel ini memakai database terpisah `lembar-uji`, dan dihapus di Langkah 04.

Aturan timer dan streak (R15–R21) dikerjakan bersama layarnya di Langkah 05 dan 06. Yang sudah ada: menghapus buku atau putaran ikut menghapus timernya.

## Aturan yang diperjelas

Dokumen 04 belum menyebut keadaan berikut:

| Keadaan | Perilaku |
|---|---|
| Sesi lebih lama dari tanggal mulai | Tanggal mulai ikut mundur |
| Sesi sesudah tanggal selesai, atau tanggal selesai sebelum sesi terakhir | Ditolak dengan alasan |
| Kembali ke "Ingin dibaca" padahal sudah ada sesi, nilai, suka, atau ulasan | Ditolak, supaya data tidak hilang diam-diam |
| Total halaman lebih kecil dari halaman yang sudah dicapai | Ditolak |
| Halaman dikonversi ke persen | 100% hanya bila benar-benar di halaman terakhir |
| Sesi dicatat belakangan | Posisi awalnya mengikuti sesi sebelum tanggal itu |

## Hasil uji di laptop (2026-12-22)

- 26 tes otomatis dan cek keamanan lulus.
- Delapan pemeriksaan penyimpanan lulus di Brave 159 dengan profil sementara, dan data tetap ada setelah browser ditutup dan dibuka lagi.
- Dengan 1.000 buku dan 20.000 sesi: buka 71 ms, cari 3 ms, simpan sesi 98 ms.
- Uji kamera tiruan diulang di Brave dengan hasil yang sama seperti di Edge: 3 dari 4 barcode ISBN terbaca.

**Belum teruji:** penyimpanan dan kecepatan di Brave HP.
