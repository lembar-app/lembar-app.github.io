Status: SELESAI (dikonfirmasi user 2026-12-22)

# Langkah 05 — Catat Sesi, Beranda, dan Streak

## Tujuan

Membaca bisa dicatat setiap hari dalam beberapa detik, dan kemajuannya langsung terlihat.

## Cakupan

1. **Catat sesi** (F8, F9): lembar dari bawah layar dengan posisi terakhir sudah terisi. Halaman diisi dengan tombol, geseran, atau ketikan. Tanggal, menit, dan catatan bisa diubah; satuan bisa halaman atau persen.
2. **Riwayat sesi** di Detail: ketuk satu sesi untuk mengubah atau menghapusnya. Simpan, ubah, dan hapus bisa diurungkan.
3. **Akhir buku:** sesi yang mencapai halaman terakhir menawarkan "Tandai selesai". Tanggal selesainya mengikuti tanggal sesi terakhir.
4. **Beranda:** buku yang terakhir dibaca dengan tepi buku dan pita, streak dan tujuh hari terakhir, lalu buku lain yang sedang dibaca.
5. **Bulan** (F27): kalender hari membaca, total halaman dan waktu, serta sesi per tanggal.

## Aturan yang berlaku

- Streak kemarin tetap dihitung sampai hari ini berakhir (R19).
- Sesi yang dicatat terlambat ikut menyambung streak menurut tanggalnya.
- Sesi pertama pada buku "Ingin dibaca" mengubahnya menjadi "Sedang dibaca". Mengurungkan sesi itu mengembalikan statusnya.

## Batas yang diketahui

Sesi susulan bertanggal lebih lama tidak mengubah titik mulai sesi sesudahnya. Bila rentang keduanya bertumpuk, halaman yang sama terhitung dua kali di total bulan. Titik mulai bisa dibetulkan lewat **Ubah sesi**, bagian **Lainnya**.

## Belum termasuk

- Tombol **Mulai fokus** di Beranda dan Detail: Langkah 06.
- Kartu Monthly Reads dan cover di kalender: versi 1.1.

## Hasil uji di laptop (2026-12-22)

- 44 tes otomatis dan cek keamanan lulus.
- Di Brave dengan profil sementara, semua alur di atas berhasil tanpa error console, termasuk buku tanpa jumlah halaman dan tombol Kembali saat lembar terbuka.
- Tidak ada layar yang melebar pada lebar 320 px dalam mode gelap.

**Belum teruji:** semua alur ini di HP, terutama papan ketik HP saat lembar terbuka, dan pergantian hari saat app tetap terbuka.
