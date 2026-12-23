Status: SELESAI (dikonfirmasi user 2026-12-23)

# Langkah 17 — Ulasan panjang dan rilis 1.2

Langkah terakhir untuk versi 1.2 (F16).

## Cakupan

1. **Halaman tulis** (`#/putaran/<id>/ulasan`), dibuka dari **Tulis ulasan panjang** di bagian Penilaian pada Detail buku. Setiap bacaan punya paling banyak satu ulasan panjang.
2. **Dua cara menulis:**
   - **Per bagian:** paling banyak 8 bagian. Lembar membaginya menjadi slide. Judul awalnya Alur, Karakter, Gaya bahasa, dan Kesimpulan. Setiap bagian boleh punya nilai sendiri.
   - **Per slide:** satu kotak menjadi satu slide, paling banyak 16, dengan jumlah baris yang terpakai.
3. **Kalimat pembuka** dan **kutipan**. Kutipan bisa diketik atau dipilih dari kutipan yang tersimpan untuk buku itu.
4. **Halaman slide** (`#/putaran/<id>/ulasan/slide`): pratinjau, warna Jurnal atau warna sampul, **Bagikan**, dan **Simpan semua gambar**.
5. Ulasan panjang ikut di backup, pemulihan, dan pengingat backup.
6. **Versi 1.2.0** berisi Langkah 14 sampai 17.

## Aturan

- Tulisan tersimpan sendiri 0,8 detik setelah berhenti mengetik, saat halaman ditinggalkan, dan saat browser disembunyikan. Ulasan yang dikosongkan ikut terhapus.
- Urutan slide: pembuka, isi, penutup. Kutipan muncul setelah isi pertama, dan satu peringatan muncul sebelum spoiler pertama.
- Pada Per bagian, bagian spoiler ditaruh di akhir. Pada Per slide, urutannya tidak diubah.
- Pindah ke Per slide pertama kali menyalin tulisan yang sudah ada. Kedua versi disimpan terpisah.
- Paling banyak 20 slide. Bila lebih, atau ada slide yang tidak muat, tombol bagikan dan simpan dimatikan dengan penjelasan. Teks tidak pernah dipotong diam-diam.
- Teks dijauhkan dari 220 px atas, 500 px bawah, dan 160 px kanan yang tertutup tombol TikTok. Tepi buku di bawah teks terisi mengikuti urutan slide.
- Lebih dari 10 slide hanya bisa disimpan, tidak dibagikan langsung. Batas 10 file ada di kode Chromium versi desktop; di Android belum dipastikan. Bila menu bagikan menolak, gambarnya disimpan ke Download.

## Hasil uji di laptop (2026-12-23)

- 102 tes otomatis dan cek keamanan lulus.
- Diperiksa di Brave: menulis, simpan sendiri, nilai yang salah, hapus dan urungkan, ubah urutan, kedua cara menulis, slide yang tidak muat, lebih dari 20 slide, simpan semua, backup lalu ganti semua, serta hapus buku lalu urungkan.
- Slide dilihat untuk ulasan pendek, 9 slide, dan 20 slide dengan isian sepanjang mungkin, dalam dua warna. Dua puluh slide jadi dalam sekitar 1,3 detik di laptop.
- Lebar 320 dan 360 px tidak melebar, tema gelap terbaca, dan target sentuh minimal 44 px.
- Uji alur Langkah 02, 04, 05, 07, 08, 09, 11, 12, 13, 14, 15, dan 16 diulang dan lulus.

Membagikan beberapa gambar ke TikTok dan menyimpan banyak file diuji user di HP setelah versi ini terbit.

## Rilis

User menyetujui penerbitan pada 2026-12-23. Versi 1.2.0 (`b37541f`) lulus pipeline GitHub dan terbit di `https://lembar-app.github.io/`.

Diperiksa di alamat asli dengan Brave laptop:

- Pembaruan sungguhan dari 1.1.0 ke 1.2.0 berjalan, dan buku serta sesinya tetap ada.
- Tanpa internet, Statistik terbuka, dan kartu list serta slide ulasan bisa dibuat.
- Backup berisi list dan ulasan panjang terbaca kembali tanpa data yang dilewati.
- Folder `docs/` dan `tests/` tidak ikut terbit.

User menyatakan semuanya berhasil pada 2026-12-23.
