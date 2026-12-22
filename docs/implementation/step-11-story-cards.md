Status: SELESAI (dikonfirmasi user 2026-12-22)

# Langkah 11 — Kartu Story ulasan dan kutipan

Langkah pertama untuk versi 1.1 (F19, F20).

## Cakupan

1. **Kartu ulasan** dari Detail buku setelah buku dinilai atau diulas: sampul, nilai, suka, judul, penulis, ulasan (paling banyak 240 karakter), tepi buku, halaman, dan tanggal baca.
2. **Kartu kutipan** dari tautan **Kartu** di setiap kutipan. Ukuran huruf mengikuti panjang kutipan.
3. **Warna Jurnal atau warna sampul.** Warna sampul digelapkan sampai teks putih mudah dibaca. Pilihan terakhir diingat.
4. **Bagikan** lewat menu share HP, atau **Simpan gambar** ke Download.
5. **Nama di kartu** di Pengaturan, opsional.

## Aturan

- Isi kartu berada di luar 250 px atas dan bawah yang tertutup tombol Instagram (N9).
- Ulasan bertanda spoiler tidak masuk ke kartu, dan layar menjelaskannya (S13).
- Kutipan yang tidak muat dipotong, dan layar memberi tahu.
- Sampul Google Books tidak bisa digambar ke kartu karena tidak mengizinkannya. Kartu memakai sampul pengganti dan menawarkan foto sendiri.
- Sampul beresolusi rendah ditampilkan lebih kecil supaya tidak buram.
- Kartu dibuat di perangkat dan tidak dikirim ke mana pun sebelum user membagikannya. Nama dan warna kartu tidak ikut file backup.

## Hasil uji di laptop (2026-12-22)

- 81 tes otomatis dan cek keamanan lulus.
- Dua belas kartu diperiksa di Brave: ulasan panjang, judul sangat panjang, tanpa sampul, tanpa penulis, sampul 128 px, spoiler, buku yang dihentikan, serta kutipan pendek, panjang, dan 1.800 karakter.
- Satu kartu dibuat dalam 0,3–0,5 detik dengan prosesor diperlambat 4 kali (target 1,5 detik).
- Tidak ada layar yang melebar pada lebar 320 px dalam mode gelap. Uji Langkah 04–09 diulang.

**Belum teruji:** membuka menu bagikan dan hasilnya di Instagram, karena hanya bisa di HP.
