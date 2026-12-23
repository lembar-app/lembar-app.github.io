Status: SELESAI (dikonfirmasi user 2026-12-23)

# Langkah 13 — Kartu Monthly Reads dan rilis 1.1

Langkah terakhir untuk versi 1.1 (F30, F31).

## Cakupan

1. **Kartu Story bulan** dari tombol **Buat kartu Story** di Jejak Baca: nama bulan, ringkasan, kalender dengan pita buku, serta daftar Selesai dan Berhenti.
2. **Sampai 4 foto** dari galeri sebagai deretan di bawah kartu. Foto bisa diganti atau dihapus.
3. **Warna Jurnal atau warna sampul.** Warna sampul diambil dari buku selesai dengan nilai tertinggi di bulan itu.
4. **Focus timer dihapus** atas permintaan user setelah mencoba versi 1.0.
5. **Versi 1.1.0** berisi Langkah 11, 12, dan 13.

## Aturan

- Paling banyak tiga pita bertumpuk per minggu; sisanya ditulis "+N" di ujung baris tanggal.
- Tiap daftar memuat paling banyak delapan buku, lalu "+N lainnya". Bila tidak ada buku yang berhenti, daftar Selesai yang panjang dibagi dua kolom.
- Bila isinya padat, ukuran pita dan foto dikecilkan dulu, baru daftar dipendekkan sampai paling sedikit dua buku. Pada bulan yang sangat padat, jumlah pita per minggu turun menjadi dua.
- Tanggal berwarna mawar adalah hari dengan sesi baca.
- Foto hanya ada di memori selama layar kartu terbuka. Foto tidak disimpan dan tidak ikut backup.

## Penghapusan focus timer

- Layar Fokus, tombol "Mulai fokus", pengingat di Beranda, bunyi, getar, dan penjaga layar tetap menyala dihapus. **Catat sesi** kini selebar layar.
- Sesi dan menit yang sudah tercatat tetap ada. Menit bisa diketik saat mencatat sesi.
- Timer yang masih berjalan saat memperbarui dari 1.0 ikut terhapus dan tidak menjadi sesi.
- Alamat lama `#/fokus` membuka Beranda. Skrip uji Langkah 06 ikut dihapus.
- Kode lama tetap ada di riwayat git bila suatu saat diperlukan.

## Hasil uji di laptop (2026-12-22)

- 85 tes otomatis dan cek keamanan lulus; enam tes timer dihapus bersama fiturnya. Satu tes memeriksa bahwa semua gabungan 4–6 minggu, 0–7 pita, 0–30 buku, dan 0–4 foto muat di kartu.
- Kartu diperiksa di Brave: bulan biasa, satu buku, enam minggu dengan delapan buku dan empat foto sekaligus, serta 24 buku dalam sebulan.
- Lima foto sekaligus, file rusak, dan hapus foto berjalan dengan pesan yang sesuai.
- Bulan berisi 24 buku digambar dalam 0,8–1,0 detik dengan prosesor diperlambat 4 kali (target 1,5 detik), tanpa foto.
- Data versi 1.0 dengan timer yang masih berjalan dibuka di versi baru: buku, sesi, dan menitnya utuh.
- Uji Langkah 04, 05, dan 07–12 diulang setelah timer dihapus dan lulus. Batas waktu di uji 04 sempat terlewati tipis (1.519 dari 1.500 ms) saat berjalan bersamaan dengan uji lain, lalu lulus saat dijalankan sendiri.

Menu bagikan, foto dari galeri HP, dan hasilnya di Instagram diuji user setelah versi ini terbit.

## Rilis

User menyetujui penerbitan pada 2026-12-22. Versi 1.1.0 (`ee07341`) lulus pipeline GitHub dan terbit di `https://lembar-app.github.io/`.

Diperiksa di alamat asli dengan Brave laptop:

- Pembaruan sungguhan dari 1.0.0 ke 1.1.0 berjalan, dan buku serta sesinya tetap ada.
- App terbuka tanpa internet, dan kartu bulan bisa dibuat dalam keadaan itu.
- Timer tidak ada lagi, dan folder `docs/` tidak ikut terbit.

User menyatakan semuanya berhasil pada 2026-12-23.
