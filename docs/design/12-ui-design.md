Status: DISETUJUI user (2026-12-22)

# Langkah 12 — UI design: prototipe dan tema

Langkah ini ditambahkan atas permintaan user (2026-12-22) setelah diagram disetujui. Tujuannya menyepakati tampilan sebelum ada kode app, karena mengubah prototipe jauh lebih murah daripada mengubah app yang sudah jadi.

Prototipe interaktif: [Prototipe Lembar](https://claude.ai/artifact/B51c64H5BxQH4xkeniZT5T). Sumbernya `docs/design/prototype/index.html`. Isi prototipe adalah contoh; kamera, hasil pencarian, backup, dan menu bagikan hanya ditirukan.

## 1. Keputusan yang diminta dari user

1. Tema: **Jurnal**, dipilih user pada 2026-12-22.
2. Layar yang terasa kurang pas, kurang lengkap, atau terlalu ramai.
3. Menu bawah: Beranda, Rak, Tambah, Bulan, Kutipan.

## 2. Tanda khas: tepi buku

Progres digambar sebagai tepi buku yang dilihat dari samping, bukan bar progres biasa.

- Tebalnya mengikuti jumlah halaman, sehingga buku tebal memang terlihat tebal.
- Bagian yang sudah dibaca berwarna, dan pita pembatas menunjukkan nomor halaman terakhir.
- Bentuk yang sama dipakai di Beranda, Rak, Detail buku, dan grafik statistik.
- Timer fokus memakai gagasan yang sama: satu lembar terisi untuk setiap menit.

## 3. Tema

**Dipilih: Jurnal**, dengan mode terang dan gelap. Dua tema lain dicatat sebagai opsi yang dipertimbangkan dan sudah dikeluarkan dari prototipe.

| Tema | Karakter | Huruf | Warna utama | Aksen | Hari baca |
|---|---|---|---|---|---|
| Tepi Warna | Lapang, tegas | Familjen Grotesk | Biru langit `#8fd3ee`, tinta `#12263a`, putih | Merah `#d92e23` | Balok, tinggi mengikuti halaman hari itu |
| **Jurnal (dipilih)** | Lembut, akrab; paling dekat dengan contoh Monthly Reads dari user | Grandstander + Nunito | Lila `#e6d5f1`, plum `#3d2a3e` | Mawar `#ad3f5a` | Lingkaran |
| Stempel | Kartu perpustakaan, tenang | Zilla Slab | Hijau `#1e4d3b`, `#dce8da` | Magenta `#b3246b` | Cap tanggal |

Rilis 1.0 memakai tema Jurnal dengan mode terang dan gelap. Pemilih tema tidak ada dalam requirement dan tidak ditambahkan. Font terpilih disimpan di dalam app, tidak dimuat dari Google, supaya app tetap jalan offline dan CSP di dokumen 08 tidak berubah.

## 4. Layar

| Layar | Fungsi utama | Fitur | Rilis |
|---|---|---|---|
| Beranda | Buku yang sedang dibaca, catat sesi, mulai fokus, streak 7 hari | F7–F9, F27 | 1.0 |
| Catat sesi | Isi halaman terakhir; tanggal dan menit boleh dibiarkan | F8, F9 | 1.0 |
| Fokus | Hitung mundur 15/25/45/60 menit atau tanpa batas | F26 | 1.0 |
| Rak | Saring status, cari judul dan penulis | F21 | 1.0 |
| Detail buku | Progres, penilaian, kutipan, riwayat sesi | F7–F9, F14, F15, F17, F25 | 1.0 |
| Tambah buku | Scan, ISBN atau judul, isi manual | F1–F6 | 1.0 |
| Ulasan | Nilai 1,0–10,0, suka, teks, spoiler | F14, F15 | 1.0 |
| Kutipan | Semua kutipan; kartu dari kutipan | F17, F19 | 1.0; kartu 1.1 |
| Bulan | Kalender dengan pita buku | F29 | 1.1; di 1.0 berisi kalender streak |
| Kartu Story ulasan | Sampul, nilai, suka, ulasan, tanggal baca; warna Jurnal atau warna sampul | F19, F20 | 1.1 |
| Kartu Story kutipan | Satu kutipan dengan buku dan halamannya | F19, F20 | 1.1 |
| Kartu Story bulan | Monthly Reads, sampai 4 foto | F20, F30, F31 | 1.1 |
| Statistik | Halaman per bulan, nilai, genre | F23, F28 | 1.2 |
| Pengaturan | Backup, tampilan, key Google Books, nama di kartu | F24 | 1.0 |

Belum digambar: input progres dalam persen (F9), layar List (F22), ulasan panjang (F16), baca ulang (F12), serta form ubah dan hapus (F25). F9 dan F25 masuk 1.0 dan mengikuti pola lembar Catat sesi dan form Tambah buku; sisanya dirancang sebelum rilis masing-masing.

### Kartu Story

- Semua isi kartu berada di luar 250 px atas dan bawah yang tertutup tombol Instagram (N9).
- Kartu ulasan dibuka dari Detail buku setelah buku dinilai atau diulas. Teks dipotong di batas kata pada 240 karakter (Cinescope: 280) supaya judul dua baris tetap muat; ukuran sampul mengecil bila teksnya panjang.
- Ulasan bertanda spoiler tidak tampil di kartu, dan layar menjelaskan alasannya. Sampul dan nilai tetap tampil.
- Kartu bulan sudah pas untuk contoh isi di prototipe. Bulan dengan enam minggu, delapan buku per daftar, dan empat foto sekaligus belum diuji; tata letaknya diuji saat fitur dibuat di 1.1.

## 5. Aturan tampilan

- Satu aksi utama per layar, diletakkan di area yang terjangkau ibu jari.
- Target sentuh minimal 44 px, teks isi 16 px, kontras teks minimal 4,5:1 di semua tema dan mode.
- Judul buku dan sampul paling menonjol; warna aksen hanya untuk progres, hari baca, dan posisi menu.
- Tombol memakai kata kerja yang jelas dan sama sampai pesan hasilnya: "Simpan sesi" lalu "Sesi tersimpan".
- Simpan sesi bisa diurungkan. Layar kosong menjelaskan langkah berikutnya.
- Gerakan hanya pada tepi buku dan lembar bawah, dan mati bila HP disetel mengurangi gerakan.
- Tidak memakai gradasi, emoji sebagai ikon, atau deretan kartu statistik.

## 6. Pemeriksaan prototipe

Di laptop: semua layar pada mode terang dan gelap tidak ada yang melebar keluar layar; alur catat sesi, urungkan, selesai dan beri nilai, scan tiruan, isi manual, kartu ulasan (teks panjang dan spoiler), timer, kutipan, pindah bulan, pencarian, dan keadaan kosong berjalan. Belum dicoba di HP Android user.

## Revisi 2026-12-22: permintaan user setelah Langkah 08

- Menu bawah hanya berisi ikon. Namanya tetap dibacakan oleh pembaca layar.
- Urutan menu menjadi Rak, Beranda, Tambah, Jejak Baca, Kutipan. App tetap terbuka di Beranda.
- Menu dan halaman Bulan berganti nama menjadi **Jejak Baca**, dipilih user. Alamatnya tetap `#/bulan`.
- Lingkaran tombol Tambah diperbesar dari 46 px menjadi 52 px, dan ikon menu lain dari 24 px menjadi 26 px.
- Panah pada dropdown digambar sendiri, 18 px dari tepi kanan.

## Revisi 2026-12-22: focus timer dihapus (diminta user)

Layar Fokus dan tombol "Mulai fokus" dihapus. Tombol **Catat sesi** kini selebar layar di Beranda dan Detail buku.

Rincian: [Langkah 13](../implementation/step-13-monthly-card.md).

## Revisi 2026-12-23: Langkah 14 implementasi

- Tombol **Lihat statistik** ada di bagian bawah Jejak Baca, dan tahunnya mengikuti bulan yang sedang dibuka.
- Grafik batang mendatar memakai pola tepi buku. Grafik tegak di Detail buku memakai warna polos, karena batangnya terlalu sempit untuk pola.

Lihat [Langkah 14](../implementation/step-14-statistics.md).

## Revisi 2026-12-23: Langkah 15 implementasi

Baca ulang (F12) memakai pola yang sudah ada: lembar pilihan untuk **Baca lagi**, baris daftar untuk **Riwayat baca**, dan susunan Detail buku untuk Detail bacaan. Di layar, putaran disebut **bacaan**. Lihat [Langkah 15](../implementation/step-15-reread.md).

## Revisi 2026-12-23: Langkah 16 implementasi

- List dibuka dari tautan **List** di kanan atas Rak, sehingga menu bawah tetap lima ikon.
- Satu tombol garis tiga per baris menggantikan tombol naik, turun, dan hapus milik Cinescope. Menyeretnya mengubah urutan, dan mengetuknya membuka pilihan yang sama dalam bentuk tombol.
- Podium di kartu berupa tumpukan halaman buku, dengan nomor peringkat di pembatas buku.

Lihat [Langkah 16](../implementation/step-16-lists.md).

## Revisi 2026-12-23: Langkah 17 implementasi

- Halaman tulis tidak punya tombol Simpan, karena tulisan tersimpan sendiri. Tombol utamanya **Lihat slide**.
- Ubah urutan dan hapus ada di balik tombol tiga titik di setiap bagian.
- Pratinjau kecil per slide dari Cinescope tidak dibawa. Halaman tulis menampilkan jumlah baris, dan pratinjaunya ada di halaman slide.
- Tepi buku di slide terisi dari slide pertama sampai terakhir.

Lihat [Langkah 17](../implementation/step-17-long-review.md).
