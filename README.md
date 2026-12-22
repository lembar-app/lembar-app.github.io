# Lembar

Aplikasi pribadi untuk melacak buku yang dibaca: sesi baca, streak, nilai, ulasan, dan kutipan. PWA tanpa server dan tanpa akun; semua catatan hanya tersimpan di perangkat pembacanya.

**App:** https://lembar-app.github.io/ (diterbitkan dari `app/` oleh `.github/workflows/deploy.yml` setiap push ke `main`)

## Menjalankan di laptop

Butuh Node.js 22 atau lebih baru, hanya untuk tes dan server lokal. App-nya sendiri tidak perlu di-build.

```powershell
npm test
npm run dev
```

Buka http://localhost:5174/. Service worker mati di server lokal; tambahkan `?sw=1` untuk menguji tanpa internet, dan `?sw=0` untuk mematikannya lagi.

## Merilis

1. Naikkan `APP_VERSION` di `app/version.js` dan `version` di `package.json`, lalu jalankan `npm run gen:sw`.
2. Perbarui `CHANGELOG.md`.
3. `npm test` dan `npm run check:security`, lalu push ke `main`.

Bila service worker yang sudah dirilis macet, lihat `scripts/emergency-sw.js`.

## Isi repo

- `app/` — app yang diterbitkan, hanya file statis
- `tests/` — tes otomatis dan pemeriksaan penyimpanan di browser
- `scripts/` — server lokal, pemeriksaan rilis, data tiruan, dan uji manual
- `docs/` — desain dan catatan implementasi, mulai dari [docs/README.md](docs/README.md)
- `tools/docs-viewer/` — pembuat halaman pembaca dokumen
