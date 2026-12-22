Status: SELESAI (dikonfirmasi user 2026-12-22)

# Langkah 04 — Tambah, Rak, dan Detail

## Tujuan

Buku sungguhan bisa dimasukkan, dilihat, diubah, dan dihapus dari HP.

## Cakupan

1. **Tambah:** satu kolom untuk ISBN atau judul. ISBN yang ditemukan membuka form berisi datanya; yang tidak ditemukan membuka form kosong dengan ISBN terisi. ISBN yang sudah ada di rak membuka bukunya (F1–F6).
2. **Form buku:** judul wajib, sisanya opsional; cover bisa difoto. Isian disimpan sementara, karena membuka kamera bisa membuat Android menutup browser.
3. **Rak:** status dengan jumlahnya, pencarian, urutan, tahun selesai, dan genre. Buku selesai dikelompokkan per bulan (F21).
4. **Detail:** cover, tepi buku, status, data buku, ubah, dan hapus dengan tombol Urungkan (F7, F25).
5. Panel uji dari Langkah 01–03 dihapus. Pemeriksaan penyimpanan dipindah ke `tests/browser/` dan tidak ikut dirilis.

## Tambahan karena temuan Langkah 03

Buku terbitan Indonesia sering tidak ada di sumber data. Form untuk ISBN yang tidak ditemukan karena itu punya **Ambil data dari edisi lain**: cari judulnya, pilih, lalu judul, penulis, dan cover terisi. ISBN hasil scan tidak berubah. Penerbit dan tahun tidak ikut diambil karena berbeda per edisi.

## Belum termasuk

- Catat sesi, pilihan persen, dan Beranda: Langkah 05.
- Nilai, ulasan, dan kutipan di Detail, serta saringan nilai di Rak: Langkah 07.

## Hasil uji di laptop (2026-12-22)

- 40 tes otomatis dan cek keamanan lulus.
- Di Brave dengan profil sementara, semua alur di atas berhasil tanpa error console, termasuk Open Library sungguhan, scan dari kamera tiruan, foto cover, dan hapus lalu urungkan (sesi ikut kembali).
- Rak dengan 150 buku: 60 buku per tampilan, dan posisi gulir kembali setelah membuka satu buku.
- Tidak ada layar yang melebar pada lebar 320 px dalam mode gelap.
- Kode HTML di judul tampil sebagai teks biasa.

**Belum teruji:** semua alur ini di HP, terutama foto cover langsung dari kamera.
