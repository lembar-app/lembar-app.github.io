Status: SELESAI (dikonfirmasi user 2026-12-22)

# Langkah 09 — Offline dan Pemasangan

## Tujuan

Lembar terbuka tanpa internet, bisa dipasang di layar utama, dan pembaruan tidak pernah mengganggu atau menghapus catatan.

## Cakupan

1. **Tanpa internet** (N2): semua file app disimpan di HP setelah kunjungan pertama. Yang tetap butuh internet hanya pencarian buku dan cover baru.
2. **Versi baru** (K19): Beranda dan Pengaturan memberi tahu bila versi baru siap. Versi lama tetap dipakai sampai user mengetuk **Muat ulang**.
3. **Pemasangan** (N3): Pengaturan menampilkan tombol **Pasang di layar utama** bila browser menawarkannya, atau petunjuk lewat menu browser. Penyimpanan permanen diminta saat app terpasang.
4. **Pengaturan → Aplikasi:** versi, kesiapan tanpa internet, dan pemeriksaan versi baru.

## Cara kerjanya

- `app/sw-manifest.js` memuat daftar file app beserta sidik isinya, dibuat oleh `npm run gen:sw`. Tes gagal bila daftar itu tidak cocok dengan isi `app/`.
- Setiap file dicocokkan dengan sidiknya saat dipasang. Bila rilis baru belum tersebar lengkap di server, pemasangannya dibatalkan seluruhnya dan versi lama tetap dipakai.
- Nama cache mengikuti isi file, bukan nomor versi, sehingga perubahan tidak terlewat walau nomor versi lupa dinaikkan.
- Pustaka barcode cadangan (362 KB) disimpan setelah pertama kali dipakai, dan tidak ikut terhapus saat app diperbarui.
- Service worker tidak menyentuh permintaan ke situs lain maupun database.

## Di server lokal

Service worker mati secara bawaan di `localhost`, supaya perubahan kode langsung terlihat. `?sw=1` di alamat menyalakannya, dan `?sw=0` mematikannya lagi beserta cache-nya.

`node scripts/dev-server.mjs 5174 --as 9.9.9` menyajikan app yang sama dengan nomor versi lain, untuk menguji pemberitahuan versi baru.

## Permintaan user yang ikut masuk

Menu dan halaman Bulan berganti nama menjadi **Jejak Baca**.

## Belum termasuk

- Penerbitan ke `lembar-app.github.io`, cek nomor versi otomatis, dan `sw.js` darurat: Langkah 10.

## Hasil uji di laptop (2026-12-22)

- 71 tes otomatis dan cek keamanan lulus.
- Di Brave dengan **server dimatikan sungguhan**: app terbuka dari awal, juga di tab baru. Tambah buku manual, sesi, kutipan, Jejak Baca, dan Pengaturan berfungsi.
- Versi baru terdeteksi, menunggu ketukan, dan catatan tetap utuh sesudahnya. Cache lama terhapus.
- Rilis yang filenya tercampur ditolak dan versi lama tetap berjalan. Setelah lengkap, pembaruan berhasil.
- Uji Langkah 04–08 diulang dan lulus.
- Tidak ada layar yang melebar pada lebar 320 px dalam mode gelap.

**Belum teruji:** pemasangan di layar utama. Pemeriksaan syarat pemasangan di Brave hanya mengeluhkan mode penyamaran yang dipakai saat pengujian. Pemasangan yang sebenarnya diuji di alamat HTTPS pada Langkah 10.
