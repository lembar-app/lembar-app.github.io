Status: SELESAI (dikonfirmasi user 2026-12-23)

# Langkah 14 — Statistik dan grafik

Langkah pertama untuk versi 1.2 (F10, F23, F28).

## Cakupan

1. **Halaman Statistik** (`#/statistik`), dibuka dari tombol di bawah Jejak Baca. Pilihannya per tahun atau **Semua**.
2. **Ringkasan**: buku selesai, halaman, hari membaca, dan streak terpanjang dalam rentang itu.
3. **Grafik per bulan**, atau per tahun untuk Semua, dengan pilihan Halaman, Buku, dan Waktu.
4. **Waktu baca**: jumlah, rata-rata per hari membaca, dan halaman per jam. Bagian ini hanya muncul bila ada sesi yang menitnya diisi.
5. **Nilai**: rata-rata, sebaran, dan tiga buku dengan nilai tertinggi.
6. **Genre** (paling banyak 8) dan **penulis yang dibaca lebih dari sekali** (paling banyak 5).
7. **Grafik halaman di Detail buku**, di atas daftar sesi. Sentuh batangnya untuk melihat tanggal dan jumlahnya.

## Aturan hitung

- Buku dihitung pada tanggal selesainya. Buku tanpa tanggal selesai tidak dihitung.
- Buku selesai yang tidak punya sesi menyumbang jumlah halamannya pada tanggal selesai (R8). Aturan ini sekarang juga dipakai untuk jumlah halaman di Jejak Baca dan kartu bulan, yang sebelumnya melewatkannya.
- Halaman per jam dihitung hanya dari sesi yang punya halaman dan menit.
- Grafik buku memakai hari. Bila rentangnya lebih dari 35 hari dipakai minggu, lalu bulan, supaya batangnya tetap bisa disentuh.
- Grafik buku tidak muncul bila semua sesi terjadi pada satu hari.
- Buku tanpa jumlah halaman yang dicatat dengan persen memakai grafik persen.

## Hasil uji di laptop (2026-12-23)

- 91 tes otomatis dan cek keamanan lulus.
- Uji alur Langkah 05, 07, 12, dan 13 diulang dan lulus. Uji kartu bulan sempat gagal saat empat uji berjalan bersamaan karena jeda tetap di skrip uji, lalu lulus saat dijalankan sendiri.
- Diperiksa di Brave: tanpa data, satu tahun, semua tahun, tahun yang hanya berisi buku lama, alamat dengan tahun yang salah, grafik per hari, minggu, bulan, dan persen, serta nama yang sangat panjang.
- Lebar 320 dan 360 px tidak melebar, tema gelap terbaca, dan target sentuh minimal 44 px.
- Kecepatan dengan 1.000 buku, 20.000 sesi, dan prosesor diperlambat 4 kali (target 0,5 detik):

| Keadaan | Satu tahun | Semua |
|---|---|---|
| Sesudah data sesi pernah dibaca | 0,3 detik | 0,3 detik |
| Pertama kali sejak app dibuka | 1,9 detik | 1,8 detik |

Angka pertama kali melewati target. Penyebabnya adalah membaca 20.000 sesi dari database, dan itu hanya terjadi sekali. Beranda dan Jejak Baca sudah membaca hari baca lebih dulu, sehingga tampilan satu tahun biasanya langsung cepat. Bila lebih dari 0,3 detik, layar menampilkan "Menghitung…".

**Belum teruji:** tampilan dan sentuhan grafik di HP.
