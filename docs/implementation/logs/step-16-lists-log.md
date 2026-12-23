Status: SELESAI (dikonfirmasi user 2026-12-23)

# Log Langkah 16 — List

## Yang dikerjakan

- Halaman List dan isi list, **Masukkan ke list** di Detail buku, serta kartu Story list.
- List ikut di backup, pemulihan, dan pengingat backup.

## Commit

- `6c2b9ca` — list buku dan kartu Story-nya

## Hasil uji user

User menyatakan sesuai. Rincian per uji tidak dikirim.

## Perubahan keputusan dari desain

- Modul `lists` menulis setiap pemindahan dalam satu transaksi, dan backup sekarang memulihkan list (dokumen 05).
- Record list mendapat `id`, `createdAt`, dan `updatedAt`, dengan batas 1.000 buku per list (dokumen 04).
- List dibuka dari tautan di kanan atas Rak, dan satu tombol garis tiga menggantikan tombol naik, turun, dan hapus (dokumen 12).
