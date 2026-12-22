Status: SELESAI (dikonfirmasi user 2026-12-22)

# Langkah 03 — Sumber data buku

## Tujuan

ISBN atau judul menghasilkan data buku dan cover, dan diketahui seberapa sering sumbernya mengenal buku milik user.

## Cakupan

1. `logic/sources.js`: mengubah jawaban Open Library dan Google Books menjadi data buku. Semua isian diperiksa karena berasal dari luar.
2. `booksource.js`: cari ISBN dan judul, batas 8 detik per sumber, lanjut ke sumber berikutnya bila kosong atau gagal.
3. `covers.js`: unduh cover Open Library, simpan foto user tanpa metadata.
4. Layar Tambah dan Scan menampilkan hasil pencarian. Menyimpannya dikerjakan di Langkah 04.
5. Pengaturan: key Google Books beserta panduannya. Panel ini semula direncanakan di Langkah 08.
6. Panel sementara **Bandingkan sumber**, dihapus di Langkah 04.

## Temuan awal (2026-12-22)

| ISBN | Asal | Open Library | Google Books |
|---|---|---|---|
| 9786231860323 | Buku user | Tidak ada | Tidak ada |
| 9786024413101 | Buku user | Tidak ada | Tidak ada |
| 9786020332956 | Contoh (Bumi) | Tidak ada | Ada |
| 9786024246945 | Contoh (Laut Bercerita) | Ada | Ada |

Kolom Google Books dicek lewat alamat publiknya, bukan lewat API dengan key. Empat ISBN terlalu sedikit untuk menyimpulkan, tetapi cukup untuk memperkirakan bahwa **isi manual akan sering dipakai** untuk terbitan Indonesia. Di Langkah 04, form manual harus cepat, ISBN hasil scan sudah terisi, dan cover bisa difoto sendiri.

## Hasil uji di laptop

- 37 tes otomatis dan cek keamanan lulus.
- Di Brave dengan Open Library sungguhan: cari ISBN, cari judul, dan cover berhasil.
- Google sungguhan menolak key palsu dengan pesan yang benar, dan key itu tidak tersimpan.
- Permintaan ke Google hanya membawa asal situs, bukan alamat halaman.
- Foto uji berisi metadata disimpan tanpa metadatanya dan dikecilkan ke 1.200 piksel. Unduhan tidak menimpa foto user.

**Belum teruji:** Google Books dengan key sungguhan (jawabannya ditiru), pembatasan situs pada key, dan foto dari kamera HP.
