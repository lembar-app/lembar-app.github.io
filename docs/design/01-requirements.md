Status: DISETUJUI user (2026-12-22)

# Langkah 1 — Brainstorm: Requirements

Aplikasi pribadi untuk melacak proses membaca buku (sesi baca, halaman, progres), memberi rating dan menulis ulasan, serta menyimpan kutipan favorit. Buku dimasukkan lewat ISBN (scan barcode atau ketik) atau diisi manual. Aplikasi ini adik dari **Cinescope** (`D:\media-notelist`): app terpisah dengan stack dan pola yang sama, supaya kode dan desain yang sudah terbukti bisa dipakai ulang.

Nama app: **Lembar**.

## Konteks & keputusan awal dari user

| Topik | Keputusan | Dampak |
|---|---|---|
| Bentuk app | App terpisah dari Cinescope, stack sama | Repo baru di `D:\book-track-rate`; modul Cinescope (store IndexedDB, kartu Story, ulasan panjang, List, Statistik, backup, PWA) disalin dan disesuaikan |
| Platform | Web app / PWA, mobile-first | Satu kode untuk HP & laptop, bisa di-install ke home screen |
| Penyimpanan | Lokal di perangkat (IndexedDB) | Tanpa server/akun; ekspor/impor backup JSON |
| Deploy | Hosting statis gratis (GitHub Pages) | HTTPS gratis, syarat kamera dan Web Share API |
| Skala & SLA | 1 pengguna, tanpa target uptime | Tidak perlu backend, cache server, atau monitoring |
| Tracking baca | Sesi baca + halaman | Status, posisi saat ini (halaman atau persen), log sesi (tanggal, posisi dari–sampai, durasi opsional), progres % |
| Input ISBN | Scan barcode kamera + ketik ISBN/judul, atau isi manual | Butuh pembaca barcode di browser (lihat risiko) |
| Fitur dibawa dari Cinescope | Rating 1,0–10,0 + ulasan; kartu Story + ulasan panjang; List + Statistik | Perilaku dan tampilan mengikuti Cinescope |
| Fitur baru khas buku | Kutipan/highlight dengan nomor halaman | Entitas baru di database |

## Sumber data buku

Sudah dicek langsung (2026-12-21):

- **Open Library** (`openlibrary.org`): gratis, tanpa API key, mengirim header CORS. Dipakai untuk:
  - cari per ISBN: `/api/books?bibkeys=ISBN:<isbn>&format=json&jscmd=data` (judul, penulis, penerbit, jumlah halaman, subjek, cover);
  - cari per judul/penulis: `/search.json?q=...`;
  - cover `covers.openlibrary.org` (redirect ke archive.org) mengirim CORS, jadi bisa digambar ke `<canvas>` untuk kartu Story.
  - Kelemahan: cakupan buku terbitan Indonesia bolong-bolong. Contoh: *Negeri 5 Menara* (9789792248616) ada, ISBN 9786020332956 tidak ada.
- **Google Books API** (`googleapis.com/books/v1`): cakupan buku Indonesia lebih baik. Tanpa key memakai kuota bersama yang sering habis (saat dicek: `429 Quota exceeded`), jadi dipakai sebagai cadangan **dengan API key gratis milik user** (disimpan hanya di perangkat, pola sama dengan token TMDB di Cinescope). Gambar cover Google Books **tidak** mengirim CORS, sehingga tidak bisa langsung digambar ke kartu Story (lihat risiko).
- **Isi manual**: selalu tersedia bila ISBN tidak ditemukan atau buku tanpa ISBN; cover bisa dari foto/galeri.
- Data buku disalin (snapshot) ke catatan lokal supaya tetap tampil saat offline.

## Functional requirements

Prioritas memakai MoSCoW: **M** = Must, **S** = Should, **C** = Could.

### Input buku

| ID | Kebutuhan | Prioritas |
|---|---|---|
| F1 | Scan barcode ISBN (EAN-13, awalan 978/979) dengan kamera HP, lalu cari datanya | M |
| F2 | Ketik ISBN-10 atau ISBN-13 (validasi checksum, ISBN-10 dikonversi ke 13) lalu cari datanya | M |
| F3 | Cari berdasarkan judul/penulis (Open Library; Google Books bila key diisi) | S |
| F4 | Isi buku manual: judul, penulis, penerbit, tahun, jumlah halaman, ISBN (opsional), genre/tag, cover dari foto | M |
| F5 | Hasil pencarian bisa disunting sebelum disimpan (mis. jumlah halaman edisi yang berbeda) | M |
| F6 | Cegah duplikat: ISBN yang sudah ada di koleksi membuka buku yang sudah ada | S |

### Tracking membaca

| ID | Kebutuhan | Prioritas |
|---|---|---|
| F7 | Status per buku: Ingin dibaca, Sedang dibaca, Selesai, Berhenti (DNF), dengan tanggal mulai & selesai | M |
| F8 | Catat sesi baca: cukup isi "sampai halaman X" atau "sampai X%"; posisi awal terisi dari sesi terakhir dan tanggal terisi hari ini (keduanya bisa diubah); durasi dan catatan singkat opsional | M |
| F9 | Progres dalam **halaman** atau **persen** (dipilih per putaran baca), bar progres di daftar "Sedang dibaca" | M |
| F10 | Riwayat sesi per buku: daftar dan grafik halaman per hari | S |
| F11 | Perkiraan selesai berdasarkan kecepatan baca rata-rata (halaman/hari) | C |
| F12 | Baca ulang = putaran baca baru (riwayat sesi, tanggal, dan rating terpisah per putaran, seperti tonton ulang di Cinescope) | S |
| F13 | Target baca tahunan (mis. 24 buku/tahun) dengan progres | C |

### Rating, ulasan, kutipan

| ID | Kebutuhan | Prioritas |
|---|---|---|
| F14 | Rating 1,0–10,0 satu desimal (boleh kosong), tandai "suka" | M |
| F15 | Ulasan teks bebas dengan penanda "mengandung spoiler" | M |
| F16 | Ulasan panjang: bagian, rating aspek opsional (mis. alur, karakter, gaya bahasa), slide kutipan, jadi carousel 1080×1920 untuk TikTok (maks 20 slide) | S |
| F17 | Kutipan/highlight: teks, nomor halaman, catatan pribadi opsional; daftar kutipan per buku dan semua kutipan | M |
| F18 | Kutipan bisa diambil dari foto halaman lewat OCR | C |
| F19 | Kartu Instagram Story 1080×1920 dari catatan (cover, judul, penulis, rating, kutipan ulasan) dan dari satu kutipan | M |
| F20 | Bagikan kartu lewat menu share HP (Web Share API); fallback unduh PNG | M |

### Koleksi, List, Statistik, Backup

| ID | Kebutuhan | Prioritas |
|---|---|---|
| F21 | Rak/diary: daftar per status, urut tanggal selesai terbaru dikelompokkan per bulan; filter & cari (judul, penulis, rating, status, genre, tahun) | M |
| F22 | List ala Podiums: kumpulan buku berperingkat atau tanpa peringkat, jumlah bebas, atur urutan, bisa dibagikan sebagai kartu Story | S |
| F23 | Statistik: buku dan halaman per tahun/bulan, distribusi rating, genre dan penulis terbanyak, hari baca beruntun (streak) | S |
| F24 | Ekspor seluruh data ke JSON dan impor kembali (gabung/ganti) | M |
| F25 | Lihat detail, ubah, dan hapus buku, sesi, kutipan, catatan | M |

## Non-functional requirements

| ID | Kebutuhan | Ukuran keberhasilan |
|---|---|---|
| N1 | Mobile-first & responsif | Nyaman dari layar 360 px sampai desktop |
| N2 | Offline | Semua fitur kecuali pencarian online dan cover baru tetap jalan tanpa internet; sesi baca bisa dicatat offline |
| N3 | Installable (PWA) | Manifest + service worker; "Add to Home Screen" |
| N4 | Performa | Buka app < 2 detik di HP menengah; scan barcode menemukan ISBN < 2 detik dalam cahaya normal; 1.000 buku dan 20.000 sesi tetap lancar |
| N5 | Privasi | Data baca, ulasan, dan kutipan tidak pernah dikirim ke server; yang keluar hanya ISBN/kata kunci ke Open Library/Google Books dan unduh cover. Video kamera diproses di perangkat |
| N6 | Biaya | Rp0: tanpa backend, tanpa layanan berbayar |
| N7 | Ketahanan data | Ekspor JSON kapan saja; pengingat bila belum backup > 30 hari; minta `navigator.storage.persist()` |
| N8 | Bahasa UI | Bahasa Indonesia |
| N9 | Kualitas kartu | PNG 1080×1920, teks terbaca, aman dari area UI Instagram (±250 px atas & bawah) |
| N10 | Kemudahan rawat | Tanpa build step berat, pola kode sama dengan Cinescope |
| N11 | Cepat mencatat sesi | Dari layar utama ke sesi tersimpan ≤ 3 ketukan (tombol "Catat sesi" di kartu buku yang sedang dibaca) |

## Di luar cakupan (tahap ini)

- Akun, login, sinkronisasi antar perangkat.
- Fitur sosial (follow, feed, ulasan orang lain).
- Membaca e-book di dalam app, atau impor otomatis dari Kindle/Goodreads (impor CSV Goodreads bisa jadi kandidat Could nanti).
- Timer baca yang berjalan di latar belakang saat app ditutup.
- Integrasi dengan Cinescope (dua app berdiri sendiri; tidak berbagi data).

## Batasan & risiko yang sudah diketahui

- **Scan barcode di browser**: `BarcodeDetector` bawaan hanya ada di Chrome/Edge Android dan sebagian desktop; Safari iOS dan Firefox belum. Mitigasi: pakai `BarcodeDetector` bila ada, kalau tidak pakai pustaka pembaca barcode yang dibundel lokal (mis. ZXing versi JS); keputusan pustaka di Langkah 3/9. Kamera butuh HTTPS dan izin user.
- **Cakupan data buku Indonesia**: Open Library sering tidak punya. Mitigasi: Google Books dengan key milik user sebagai cadangan, lalu isi manual dengan data hasil scan (ISBN sudah terisi).
- **Cover tanpa CORS** (Google Books): tidak bisa langsung digambar ke kartu Story. Mitigasi yang akan dibahas di Langkah 3: utamakan cover Open Library untuk ISBN yang sama, atau simpan cover sebagai file lokal (foto user) di IndexedDB.
- **Jumlah halaman beda per edisi**: progres memakai total halaman yang tersimpan di buku, yang bisa diubah user.
- **Data lokal bisa hilang** (bersih cache, kebijakan 7 hari Safari untuk situs yang tidak di-install). Mitigasi sama dengan Cinescope: install PWA, `storage.persist()`, backup JSON.

## Keputusan atas pertanyaan terbuka (2026-12-22)

1. **Nama app**: **Lembar**.
2. **Satuan progres**: halaman dan persen. Dipilih per putaran baca, bawaan halaman; persen cocok untuk e-book atau buku tanpa jumlah halaman. Bila total halaman diketahui, persen dikonversi ke perkiraan halaman untuk statistik; bila tidak, sesi itu tidak dihitung dalam statistik halaman. Menit audiobook tidak didukung.
3. **Cara mencatat sesi** (diserahkan user ke AI): cara utama adalah "sampai halaman X" atau "sampai X%". Posisi awal diisi dari sesi terakhir dan tanggal diisi hari ini, keduanya bisa diubah. Durasi dan catatan opsional. Alasannya: pencatatan harus cepat (N11), tetapi halaman yang dilompati atau sesi yang terlupa tetap bisa dikoreksi.
4. **Rating untuk buku berstatus Berhenti (DNF)**: boleh, opsional.
5. **Fitur Could** (F11, F13, F18): tetap Could, dikerjakan setelah semua Must selesai.
6. **Google Books**: pengaturan opsional dengan API key milik user; tanpa key, app memakai Open Library dan isi manual.

## Revisi 2026-12-22: focus timer dan streak (disetujui user)

Atas permintaan user, dua fitur ditambahkan. Streak sebelumnya hanya bagian kecil dari F23.

| ID | Kebutuhan | Prioritas |
|---|---|---|
| F26 | **Focus timer**: mulai dari buku yang sedang dibaca; mode **hitung mundur** (15/25/45/60 menit atau bebas) dan **stopwatch**; jeda, lanjut, selesai, batal. Setelah selesai, durasi terisi otomatis dan user tinggal mengisi "sampai halaman X" | M |
| F27 | **Streak harian**: jumlah hari berturut-turut membaca, rekor terpanjang, tanda "sudah/belum membaca hari ini" di Beranda, dan kalender hari baca | M |
| F28 | Statistik waktu: menit baca per hari dan kecepatan (halaman per jam), dari sesi yang punya durasi | S |

**Perilaku timer**
- Waktu dihitung dari jam mulai, bukan dari detak di layar. Durasi tetap benar walau layar mati, app ditutup, atau HP dimulai ulang.
- Layar timer menjaga HP tetap menyala (bisa dimatikan) supaya bunyi atau getar akhir waktu berjalan.
- **Keterbatasan:** bila layar terkunci atau app ditutup, alarm tepat waktu **tidak bisa dijamin**, karena app web tanpa server tidak punya alarm terjadwal yang andal. Saat dibuka lagi, app memberi tahu bahwa waktu sudah habis dan pukul berapa.

**Di luar cakupan:** siklus istirahat otomatis (Pomodoro), pemblokiran app lain, dan notifikasi pengingat streak. Untuk pengingat harian, alarm HP lebih andal.

Poin "timer baca yang berjalan di latar belakang" pada daftar di luar cakupan di atas digantikan oleh perilaku ini.

## Revisi 2026-12-22: Monthly Reads (disetujui user)

Rangkuman baca per bulan yang bisa dibagikan sebagai kartu Story, terinspirasi halaman "Monthly Reading overview" dari jurnal baca digital yang dikirim user. Yang diambil adalah idenya; tata letak, warna, dan gambar dibuat sendiri mengikuti gaya Lembar.

| ID | Kebutuhan | Prioritas |
|---|---|---|
| F29 | **Halaman Bulan**: kalender satu bulan (Senin–Minggu) dengan cover di tanggal mulai, pita warna dari tanggal mulai sampai selesai, dan rating di pita; di bawahnya daftar "Selesai dibaca" dan "Berhenti (DNF)"; bisa pindah bulan | M |
| F30 | **Kartu Story Monthly Reads** 1080×1920: nama bulan, kalender, kedua daftar, dan ringkasan (jumlah buku, halaman, hari membaca, waktu baca) | M |
| F31 | Tambahkan sampai 4 foto dari galeri sebagai kolase di kartu; foto hanya dipakai saat membuat kartu dan tidak disimpan | S |

**Aturan tampilan**
- Pita memakai warna dominan cover. Buku yang melewati batas minggu atau bulan digambar bersambung.
- Buku yang masih dibaca: pita berjalan sampai sesi terakhir, tanpa rating.
- Buku tanpa tanggal mulai: hanya cover di tanggal selesai.
- Paling banyak 3 pita bertumpuk per minggu di kartu; sisanya ditulis "+N". Halaman Bulan di app menampilkan semuanya.
- Daftar di kartu memuat paling banyak 8 buku, lalu "+N lainnya".
- Rating tampil sebagai angka 1,0–10,0, sama dengan bagian lain Lembar.

**Di luar cakupan:** stiker dan hiasan yang ditempel bebas, serta kalender untuk merencanakan konten.

## Revisi 2026-12-22: pengingat backup (disetujui user)

N7 berubah dari 30 hari menjadi **14 hari**, karena data Lembar bertambah hampir setiap hari. Rincian: [Langkah 7](07-reliability-availability.md).

## Revisi 2026-12-22: focus timer dihapus (diminta user)

Setelah memakai versi 1.0, user meminta fitur **F26 (focus timer)** dihapus mulai versi 1.1. Streak (F27) tetap ada. Menit membaca tetap bisa diketik di lembar Catat sesi, dan menit yang sudah tercatat tidak berubah.

Rincian: [Langkah 13](../implementation/step-13-monthly-card.md).
