Status: DISETUJUI user (2026-12-22)

# Langkah 10 — Deployment & maintenance

## Keputusan

| Topik | Keputusan | Status |
|---|---|---|
| Hosting | GitHub Pages, repo publik, di **organisasi GitHub terpisah** | Disetujui (Langkah 9) |
| Nama | Organisasi `lembar-app`, repo `lembar-app.github.io`, alamat `https://lembar-app.github.io/` | Disetujui dan sudah dibuat |
| Rilis | Bertahap: 1.0, 1.1, 1.2 | Disetujui (Langkah 9) |
| Frekuensi | Kapan saja satu perbaikan atau fitur selesai | Disetujui, sama dengan Cinescope |

Organisasi dan repo sudah dibuat user dan dicek 2026-12-22: repo publik dan masih kosong, Pages memakai GitHub Actions, HTTPS wajib. Repo dengan nama `<organisasi>.github.io` membuat alamatnya pendek, tanpa nama folder. Bila nama lain dipakai, hanya alamat dan pembatasan key yang berubah, karena semua tautan di app bersifat relatif.

## Yang perlu dilakukan user (selesai 2026-12-22)

Menurut user semua langkah sudah dilakukan. Status 2FA tidak bisa dicek dari luar.

1. Pastikan 2FA aktif di akun GitHub.
2. Buat organisasi gratis di GitHub.
3. Buat repo publik `lembar-app.github.io` di organisasi itu.
4. Di repo: Settings → Pages → Source: **GitHub Actions**.

AI menyiapkan sisanya. Push ke GitHub tetap hanya dilakukan atas permintaan user.

## Struktur repo

```
book-track-rate/
├── app/                 # satu-satunya folder yang dipublikasikan
│   ├── index.html  manifest.webmanifest  sw.js  sw-manifest.js  version.js
│   ├── css/  fonts/  icons/
│   ├── js/              # modul app; js/logic/ berisi fungsi murni
│   └── vendor/          # @zxing/library, versi terkunci, beserta lisensinya
├── tests/               # node --test
├── scripts/             # server lokal, cek keamanan, cek versi, data tiruan, uji manual
├── docs/  tools/
├── .github/workflows/deploy.yml
├── CHANGELOG.md
└── .gitignore           # lembar-*.json, local-data/, .env
```

Repo ini publik, jadi `docs/` juga bisa dibaca siapa pun. Isinya tidak memuat data baca atau key.

## Pipeline

Dipicu push ke `main`. Kegagalan di tahap mana pun membatalkan rilis:

1. Tes otomatis.
2. Cek pola terlarang (S1) dan hash pustaka di `vendor/` (S7).
3. Cek `APP_VERSION` naik bila isi `app/` berubah, dan daftar file service worker sesuai.
4. Publikasikan `app/`.

Tidak ada secret yang disimpan. Hanya action resmi GitHub (`actions/*`) yang dipakai.

## Menguji di HP sebelum rilis

Kamera hanya berfungsi di HTTPS atau `localhost`, sehingga membuka alamat IP laptop dari HP **tidak bisa** dipakai untuk menguji scan.

| Cara | Kapan |
|---|---|
| **Kabel USB + penerusan port Chrome** (`chrome://inspect`): HP membuka `localhost` yang diteruskan ke laptop | Uji scan di awal, sebelum ada yang dipublikasikan |
| **Versi 0.x di GitHub Pages** | Uji pemasangan, offline, dan timer dengan layar terkunci |

Versi 0.x boleh diisi data percobaan. Pencatatan sungguhan sebaiknya menunggu 1.0, setelah uji backup dan pemulihan lulus.

## Versi dan rilis

- `MAJOR.MINOR.PATCH`: fitur menaikkan MINOR, perbaikan menaikkan PATCH. Versi skema database dan backup dihitung terpisah.
- Checklist rilis:
  1. Tes dan cek keamanan lulus di laptop.
  2. Versi, daftar file service worker, dan `CHANGELOG.md` diperbarui.
  3. Uji di HP: tambah buku, catat sesi, timer, ekspor.
  4. Bila skema berubah: uji migrasi dengan backup versi lama.
  5. Push, tunggu pipeline hijau, pastikan "Versi baru tersedia" muncul di HP.

## Rollback

1. Batalkan perubahan dengan `git revert`, naikkan PATCH, lalu push.
2. HP menerima perbaikan lewat pemberitahuan versi baru.
3. Bila service worker macet, rilis `sw.js` darurat yang menghapus cache app dan melepas dirinya. Data di IndexedDB tidak tersentuh.

Bila versi bermasalah sudah menaikkan skema database, app lama tidak bisa membukanya. Perbaikannya selalu berupa **versi baru yang maju**, bukan kembali ke versi lama.

## Pemantauan

Tanpa analitik. Status rilis ada di tab Actions GitHub, dan kesehatan app serta log error ada di Pengaturan (Langkah 7).

## Pemeliharaan

| Kapan | Tugas |
|---|---|
| Setiap 14 hari | Backup, diingatkan app |
| Setiap 3 bulan | Cek pencarian Open Library, cover, dan scan masih jalan |
| Setiap 6 bulan | Cek pembaruan `@zxing/library` dan action GitHub |
| Setahun sekali | Uji pulihkan backup di browser lain |

Bila Open Library atau Google Books mengubah layanannya, cukup modul sumber terkait yang diperbaiki.

## Arah ke depan

1. **Lapisan Android** bila alarm timer yang terlewat ternyata mengganggu (T1). Data dipindahkan lewat ekspor-impor.
2. **Sinkronisasi** bila Lembar rutin dipakai di beberapa perangkat (T3). Langkah 3, 7, dan 8 harus dirancang ulang.
3. **Domain sendiri.** Pindah alamat berarti ekspor-impor data, jadi sebaiknya diputuskan sebelum 1.0.

## Komponen berbayar

Tidak ada. Total ditutup di [estimasi biaya](pricing-estimate.md).
