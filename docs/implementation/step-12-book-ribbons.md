Status: SELESAI (dikonfirmasi user 2026-12-22)

# Langkah 12 — Pita buku di Jejak Baca

Langkah kedua untuk versi 1.1 (F29).

## Cakupan

1. **Pita buku di kalender** Jejak Baca, dari tanggal mulai sampai selesai. Sampul ada di tanggal mulai, nilai di ujung pita, dan judul ditulis di pita bila ruangnya cukup.
2. **Daftar "Selesai dibaca" dan "Berhenti"** di bawah kalender, urut tanggal selesai.
3. **Ringkasan bulan**: buku selesai, hari membaca, halaman, dan waktu baca.
4. Pita dan baris daftar membuka Detail buku. Lingkaran hari baca dan daftar sesi per tanggal tetap ada.

## Aturan

- Pita yang melewati batas minggu atau bulan bersambung: ujungnya rata, bukan bulat.
- Buku yang masih dibaca berjalan sampai sesi terakhir, tanpa nilai.
- Buku tanpa tanggal mulai hanya tampil di tanggal selesai. Buku yang tanggal selesainya tidak diingat berjalan sampai sesi terakhir, tanpa nilai dan tidak masuk daftar.
- Halaman ini menampilkan semua pita. Batas tiga pita per minggu hanya berlaku di kartu (Langkah 13).
- Warna pita adalah warna sampul, digelapkan bila perlu sampai kontras teks putih 4,5:1.

## Perbaikan yang ikut dikerjakan

Warna sampul sebelumnya diambil dari bagian tengah gambar, sehingga sampul biru dengan lingkaran krem menghasilkan pita cokelat. Sekarang warnanya dihitung dari seluruh gambar, dan warna yang hidup lebih diutamakan daripada putih atau abu-abu. Sampul yang sudah tersimpan dihitung ulang sekali saat ditampilkan. **Warna sampul** di kartu Story ikut berubah.

## Hasil uji di laptop (2026-12-22)

- 88 tes otomatis dan cek keamanan lulus.
- Diperiksa di Brave: pita lintas minggu dan bulan, bulan enam minggu, tiga pita bertumpuk, buku sehari, tanpa tanggal mulai, tanpa sampul, sampul putih dan hitam, serta judul sangat panjang.
- Lebar 320, 360, dan 1.200 px tidak melebar; semua target sentuh minimal 44 px.
- Dengan 1.000 buku dan prosesor diperlambat 4 kali, halaman terbuka dalam 0,23 detik.
- Uji Langkah 04–09 dan kartu Langkah 11 diulang dan lulus.

**Belum teruji:** tampilan di HP.
