Status: DISETUJUI user (2026-12-22)

# Langkah 9 — Trade-off analysis

Dokumen ini menguji ulang keputusan besar dengan mencari alasan terkuat untuk **tidak** memilihnya. Keputusan kecil sudah dibahas di dokumen masing-masing.

## Ringkasan

| # | Keputusan | Pilihan | Status |
|---|---|---|---|
| T1 | Bentuk app | PWA, bukan app Android native | Disetujui (Langkah 1), diuji ulang karena timer |
| T2 | Hubungan dengan Cinescope | App terpisah, modul disalin | Disetujui (Langkah 1, 3) |
| T3 | Penyimpanan | Lokal + backup manual | Disetujui (Langkah 1, 7) |
| T4 | Hosting | GitHub Pages di organisasi terpisah | Diubah 2026-12-22, disetujui |
| T5 | Sumber data buku | Open Library dulu, Google Books opsional | Disetujui (Langkah 1, 3) |
| T6 | Pembaca barcode | Bawaan browser + `@zxing/library` | Disetujui (Langkah 3), dibuktikan di HP |
| T7 | Framework | Tanpa framework dan build step | Disetujui (Langkah 3) |
| T8 | Backup | JSON tanpa enkripsi, "terbaru menang" | Disetujui (Langkah 5, 8) |
| **T9** | **Urutan rilis** | **Inti dulu, fitur berbagi menyusul** | Disetujui 2026-12-22 |

## T1. PWA atau app Android native

Keputusan ini dibuat sebelum focus timer ditambahkan, dan timer adalah titik lemah PWA.

| | PWA (dipilih) | Android native |
|---|---|---|
| Alarm timer saat layar terkunci | Tidak terjamin | Andal |
| Pengingat streak | Tidak andal | Bisa |
| Scan barcode | Cukup, perlu diuji | Paling andal |
| Pakai ulang kode Cinescope | Ya | Hampir tidak ada |
| Jalan di laptop | Ya | Tidak |
| Pemasangan dan pembaruan | Buka alamat, otomatis | Pasang APK manual atau lewat Play Store |

**Alasan bertahan:** durasi tetap tercatat benar walau alarm terlewat, dan seluruh fitur lain cocok untuk PWA.

**Pemicu tinjau ulang:** bila alarm saat layar terkunci ternyata wajib bagi user. Jalan tengahnya adalah membungkus app yang sama dengan lapisan Android tipis (mis. Capacitor), sehingga kode tidak perlu ditulis ulang. Data dipindahkan lewat ekspor-impor.

## T2. App terpisah atau digabung ke Cinescope

- **Keberatan terkuat:** kartu, List, backup, dan ulasan panjang akan ada dua salinan. Bug yang sama harus diperbaiki dua kali.
- **Alasan bertahan:** inti Lembar (putaran, sesi, timer, streak, scan) tidak ada padanannya di Cinescope. Digabung, model datanya menjadi rumit untuk kedua sisi.
- **Mitigasi:** modul yang disalin mencantumkan asal dan versinya, sehingga perbaikan mudah dicocokkan.

## T3. Penyimpanan lokal atau sinkronisasi

- **Keberatan terkuat:** kehilangan data bergantung pada disiplin user melakukan backup, dan HP serta laptop tidak berbagi data.
- **Alasan bertahan:** tidak ada server, akun, atau biaya, dan data tetap pribadi. Aturan "terbaru menang" membuat pindah data antar perangkat lewat file masih masuk akal.
- **Pemicu tinjau ulang:** bila Lembar rutin dipakai di lebih dari satu perangkat.

## T4. Alamat bersama Cinescope

- **Keberatan terkuat:** menghapus data situs menghapus kedua app sekaligus, dan pemindahan alamat di kemudian hari berarti ekspor-impor manual.
- **Alasan bertahan:** alur rilis sudah terbukti dan tidak ada akun tambahan.
- **Catatan:** ini keputusan yang paling mahal diubah setelah app dipakai. Bila ragu, sekarang waktu yang paling murah untuk berpindah.

## T5. Open Library dulu atau Google Books dulu

- **Keberatan terkuat:** untuk buku terbitan Indonesia, Open Library sering kosong. User bisa sering menunggu ±2 detik hanya untuk "tidak ditemukan".
- **Alasan bertahan:** jalan tanpa key, dan cover-nya bisa dipakai di kartu serta offline.
- **Mitigasi:** saat implementasi, kedua sumber diuji dengan minimal 20 ISBN dari rak user. Bila Google Books jauh lebih lengkap, kedua sumber dipanggil **bersamaan** untuk user yang mengisi key.

## T6. Pembaca barcode

- **Keberatan terkuat:** belum ada bukti di HP user. Pembacaan bisa lambat di cahaya redup atau pada barcode kecil.
- **Mitigasi:** scan dibuktikan di HP lewat percobaan kecil **di awal** implementasi, bukan di akhir. Pengganti sudah disiapkan (`zxing-wasm`), dan ketik ISBN selalu tersedia.

## T7. Tanpa framework

- **Keberatan terkuat:** Lembar punya lebih banyak form dan layar yang saling terkait daripada Cinescope, sehingga pembaruan tampilan manual lebih rawan salah.
- **Alasan bertahan:** pola yang sama sudah terbukti di Cinescope sampai versi 2.2, tanpa dependensi yang harus dirawat.
- **Mitigasi:** logika dipisah sebagai fungsi murni yang dites; tampilan digambar ulang per bagian setelah data berubah.

## T8. Backup tanpa enkripsi, "terbaru menang"

- **Keberatan terkuat:** file bocor bisa dibaca siapa pun, dan data yang sudah dihapus bisa muncul lagi setelah digabungkan.
- **Alasan bertahan:** kehilangan data lebih merugikan daripada dua hal itu. Data yang muncul lagi bisa dihapus ulang, sedangkan data yang hilang tidak bisa dikembalikan.

## T9. Urutan rilis (opsi A disetujui)

Cakupan sudah tumbuh menjadi 31 kebutuhan sejak Langkah 1. Bila semuanya dikerjakan sebelum rilis, app baru bisa dipakai di akhir, dan kesalahan desain baru ketahuan setelah semua selesai.

| | A. Inti dulu (usulan) | B. Semua sekaligus |
|---|---|---|
| Mulai mencatat bacaan | Setelah versi pertama | Setelah semua selesai |
| Umpan balik dari pemakaian nyata | Awal | Akhir |
| Risiko mengubah struktur data | Ada, tetapi migrasi sudah dirancang | Lebih kecil |
| Fitur berbagi | Menunggu versi berikutnya | Tersedia sejak awal |

**Pembagian untuk opsi A:**

| Versi | Isi | Kebutuhan |
|---|---|---|
| **1.0 Mencatat** | Tambah buku (scan, ISBN, judul, manual), sesi dan progres, focus timer, streak, rating dan ulasan, kutipan, rak, backup, offline | F1–F9, F14, F15, F17, F21, F24–F27 |
| **1.1 Berbagi** | Kartu Story catatan dan kutipan, Halaman Bulan, kartu Monthly Reads | F19, F20, F29–F31 |
| **1.2 Mendalami** | Statistik, riwayat dan grafik, baca ulang, List, ulasan panjang | F10, F12, F16, F22, F23, F28 |
| **Nanti** | Perkiraan selesai, target tahunan, OCR kutipan | F11, F13, F18 |

Backup masuk versi 1.0 karena data nyata tidak boleh disimpan tanpa cara menyelamatkannya. Monthly Reads bisa langsung terisi dari catatan versi 1.0, jadi menundanya tidak menghilangkan data.

## Komponen berbayar

Tidak ada. [Estimasi biaya](pricing-estimate.md) tidak berubah.

## Keputusan user (2026-12-22)

1. **T1:** tetap PWA. Lapisan Android dipertimbangkan lagi bila alarm yang terlewat ternyata mengganggu.
2. **T4:** berubah menjadi **alamat terpisah** lewat organisasi GitHub gratis. Ini menghilangkan keberatan utama (menghapus data satu app menghapus keduanya) tanpa akun atau alur rilis tambahan. Pembahasan T4 di atas menggambarkan pilihan lama.
3. **T9:** opsi A, rilis bertahap 1.0, 1.1, dan 1.2.

## Revisi 2026-12-22: focus timer dihapus (diminta user)

Kelemahan PWA pada alarm saat layar terkunci tidak lagi relevan, jadi alasan untuk membuat lapisan Android (T1) berkurang.

Rincian: [Langkah 13](../implementation/step-13-monthly-card.md).
