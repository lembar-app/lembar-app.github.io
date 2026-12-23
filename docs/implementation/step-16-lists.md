Status: SELESAI (dikonfirmasi user 2026-12-23)

# Langkah 16 — List

Langkah ketiga untuk versi 1.2 (F22).

## Cakupan

1. **Halaman List** (`#/list`), dibuka dari tautan **List** di kanan atas Rak.
2. **Membuat list** dengan nama (maksimal 60 karakter) dan jenis: **Berperingkat** atau **Tanpa peringkat**. Keduanya bisa diubah nanti.
3. **Isi list** (`#/list/<id>`): menambah banyak buku sekaligus, mengubah urutan, mengeluarkan buku, dan menghapus list. Mengeluarkan dan menghapus bisa diurungkan.
4. **Masukkan ke list** dari Detail buku.
5. **Kartu Story list** (`#/list/<id>/story`).
6. List ikut di backup, pemulihan, dan pengingat backup.

## Mengubah urutan

- Seret tombol garis tiga dengan jari atau mouse. Layar ikut bergulir di dekat tepi atas dan bawah.
- Ketuk tombol yang sama untuk memilih Naikkan, Turunkan, Ke paling atas, Ke paling bawah, atau Keluarkan dari list.
- Dengan papan ketik, tekan panah atas atau bawah pada tombol itu.

## Kartu

- **Berperingkat:** tiga buku teratas di podium, sisanya sebagai baris bernomor. Yang tidak muat ditulis "+N lainnya".
- **Tanpa peringkat:** sampul berjajar, makin banyak buku makin kecil. Paling banyak enam kolom, sisanya ditulis "+N".
- "Warna sampul" memakai warna buku pertama.
- Nilai yang tampil adalah nilai terakhir yang pernah diberikan untuk buku itu.

## Hasil uji di laptop (2026-12-23)

- 96 tes otomatis dan cek keamanan lulus.
- Diperiksa di Brave: membuat, mengubah, menghapus, dan mengurungkan; menambah dari list dan dari Detail buku; seret dengan sentuhan dan mouse; pilihan urutan; papan ketik; hapus buku yang ada di list; backup lalu ganti semua.
- Kartu dilihat untuk 1, 2, 3, 10, dan 40 buku berperingkat, serta 1, 4, 5, 12, dan 60 buku tanpa peringkat. Kartu terberat jadi dalam 1,1 detik di laptop.
- Lebar 320 dan 360 px tidak melebar, tema gelap terbaca, dan target sentuh minimal 44 px.
- Ditemukan dan diperbaiki: pemindahan cepat berturut-turut sempat menampilkan urutan lama sesaat.
- Uji alur Langkah 02, 04, 07, 08, 11, 13, dan 15 diulang dan lulus. Tiga di antaranya sempat gagal: cek penyimpanan belum mengenal list di hasil pemulihan (sudah diperbarui dan sekarang ikut memulihkan sebuah list), sedangkan uji Langkah 04 dan 13 kehabisan waktu tunggu saat laptop sibuk, lalu lulus saat diulang.

**Belum teruji:** seret dengan jari, menu bagikan, dan hasil kartu di HP.
