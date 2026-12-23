Status: SELESAI (dikonfirmasi user 2026-12-23)

# Langkah 15 — Baca ulang

Langkah kedua untuk versi 1.2 (F12).

## Cakupan

1. Tombol **Baca lagi** di Detail buku, untuk buku yang Selesai atau Berhenti. Pilihannya **Mulai hari ini** atau **Ingin dibaca lagi**, dan bisa diurungkan.
2. **Riwayat baca** di Detail buku, muncul bila buku dibaca lebih dari sekali. Tiap barisnya memuat status, tanggal, dan nilai.
3. **Detail bacaan** (`#/putaran/<id>`): tanggal, nilai, ulasan, kartu Story, grafik, dan sesi dari satu bacaan. Bacaan bisa diubah atau dihapus dari sini, dan penghapusan bisa diurungkan.

Di layar, satu putaran baca disebut **bacaan**. Pesan error dan ringkasan backup ikut memakai kata itu.

## Aturan

- Bacaan baru dimulai dari halaman 0, tanpa nilai dan ulasan. Satuannya (halaman atau persen) mengikuti bacaan sebelumnya.
- Satu buku hanya boleh punya satu bacaan yang belum selesai (R2).
- Nomor bacaan mengikuti urutan pembuatannya di app, bukan tanggal bacanya.
- Kutipan tetap melekat pada buku.
- Selama dibaca ulang, buku tampil di Rak sebagai Sedang dibaca. Saringan dan urutan nilai memakai nilai terakhir yang pernah diberikan, sehingga bukunya tidak hilang dari sana.
- Jejak Baca, kartu bulan, dan Statistik menghitung setiap bacaan sendiri-sendiri.

## Mencatat baca ulang yang sudah lewat

Tekan **Baca lagi**, lalu **Mulai hari ini**. Setelah itu buka **Ubah status dan tanggal**, pilih Selesai, dan isi tanggalnya.

## Hasil uji di laptop (2026-12-23)

- 92 tes otomatis dan cek keamanan lulus.
- Diperiksa di Brave: mulai, urungkan, ingin dibaca lagi, sesi pertama, saringan nilai di Rak, membuka dan mengubah bacaan lama, menolak dua bacaan yang belum selesai, serta hapus dan urungkan.
- Data satu tes lama untuk saringan nilai diperbaiki, karena bacaan yang tampil tidak ada di daftar bacaannya. Syarat ujinya tidak berubah.
- Uji alur Langkah 02, 04, 05, 07, 08, dan 12 diulang dan lulus. Uji Langkah 08 sempat kehabisan waktu saat beberapa uji berjalan bersamaan, lalu lulus saat dijalankan sendiri.

**Belum teruji:** di HP.
