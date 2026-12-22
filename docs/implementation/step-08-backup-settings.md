Status: SELESAI (dikonfirmasi user 2026-12-22)

# Langkah 08 — Backup dan Pengaturan

## Tujuan

Catatan bisa diselamatkan dan dipulihkan, sebelum Lembar dipakai untuk data sungguhan.

## Cakupan

1. **Backup** (F24): satu ketukan menyimpan `lembar-<tanggal>.json` ke folder Download. Setelah itu file bisa dikirim ke Google Drive atau app lain. Foto cover milik user ikut, dan bisa ditinggalkan.
2. **Pulihkan dari file:** pratinjau isi dan akibatnya, lalu **Gabungkan** atau **Ganti semua**. "Ganti semua" meminta konfirmasi kedua dan menawarkan backup data yang ada.
3. **Pengingat di Beranda** (N7): 14 hari setelah backup terakhir bila ada catatan baru, atau 14 hari setelah buku pertama. Bisa ditunda 3 hari. Peringatan penyimpanan di atas 80% didahulukan.
4. **Pengaturan:** tampilan (ikuti HP, terang, gelap), key Google Books, keadaan penyimpanan, versi, dan laporan error dengan tombol salin.
5. **Cover Open Library** tidak ikut di file. Cover diunduh ulang saat bukunya tampil, dua sekaligus, dan paling banyak sekali sehari per buku.

## Aturan yang berlaku

- Impor ditulis dalam satu transaksi: masuk semua atau tidak sama sekali.
- Data yang rusak dilewati dan dihitung di layar, tanpa menggagalkan sisanya.
- Data yang sama tetapi berbeda isinya: versi terbaru yang dipakai. Sesi dari kedua sisi digabung, dan progres dihitung ulang.
- ISBN yang sama dianggap buku yang sama.
- Buku yang sudah punya putaran baca yang belum selesai tidak menerima putaran aktif kedua dari file. Putaran itu dilewati bersama sesinya, dan dilaporkan.
- Data yang sudah dihapus di HP tetapi masih ada di file muncul lagi saat digabungkan.
- Key Google Books, tampilan, dan timer yang berjalan tidak ikut di file.
- Setelah memulihkan ke app yang kosong atau dengan "Ganti semua", tanggal file dipakai sebagai tanggal backup terakhir.

## Batasan

- **File tidak dikunci.** Siapa pun yang memilikinya bisa membaca isinya. Ini keputusan di dokumen 08, dan layar backup menyebutkannya.
- Tanggal backup dicatat saat file diserahkan ke browser. Lembar tidak bisa memeriksa apakah file itu benar-benar tersimpan.
- Bila browser menolak membagikan `.json`, salinan yang dibagikan bernama `.txt`. Isinya sama, dan bisa dipulihkan.
- Foto digambar ulang saat dipulihkan demi keamanan, sehingga kualitasnya sedikit turun setiap kali.

## Belum termasuk

- Nama di kartu Story: bersama kartunya, versi 1.1.
- Isi list dan ulasan panjang di file: dilewati dan dilaporkan, sampai fiturnya dibuat.
- Pemberitahuan versi baru: Langkah 09.

## Hasil uji di laptop (2026-12-22)

- 68 tes otomatis dan cek keamanan lulus, termasuk file jahat (`__proto__`, tipe salah, teks terlalu panjang, alamat cover asing, gambar SVG).
- **Uji pemulihan** lulus: ekspor, kosongkan database, impor. Buku, putaran, sesi, kutipan, progres, dan streak sama persis; foto kembali dengan ukuran yang sama.
- Impor yang sengaja digagalkan di tengah tidak mengubah data.
- Di Brave dengan profil sementara: file dari satu browser dipulihkan di browser lain, empat jenis file salah ditolak dengan pesan yang sesuai, dan pengingat muncul serta hilang pada waktunya.
- 1.000 buku dan 20.000 sesi (4,8 MB tanpa foto): ekspor ±1 detik, pratinjau ±1 detik, ganti semua ±0,9 detik.
- Uji Langkah 04–07 diulang dan lulus.

**Belum teruji:** semua alur ini di HP, terutama menu bagikan Android, serta backup dengan ratusan foto.
