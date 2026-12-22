Status: DISETUJUI user (2026-12-22)

# Penutup Fase 1 — Diagram arsitektur dan skema database

Kedua diagram merangkum keputusan Langkah 3–10 beserta revisinya. Sumber Mermaid (`.mmd`) adalah acuan; `.svg` dan `.png` adalah hasil render.

## 1. Arsitektur sistem

Sumber: [`diagrams/architecture.mmd`](diagrams/architecture.mmd)

![Diagram arsitektur](diagrams/architecture.svg)

| Bentuk atau kelompok | Arti |
|---|---|
| Kotak | Halaman, modul, atau layanan |
| Silinder | Penyimpanan data |
| Jajaran genjang | Masukan dari user: gambar atau file |
| "Perangkat user (tepercaya)" | Semua yang berjalan di HP atau laptop user |
| "Data tidak tepercaya" | Semua yang masuk dari sini divalidasi (Langkah 8) |
| "Jalur rilis" | Cara versi baru sampai ke perangkat |
| Panah dua arah | Permintaan dan balasan, atau baca dan tulis |

Tidak ada komponen berbayar, jadi tidak ada tanda `$`.

Yang tidak digambar supaya tetap terbaca: foto kolase Monthly Reads langsung dari galeri ke `cards` tanpa disimpan; `lists` dan `longReviews` memakai database dengan pola yang sama dengan `quotes`; dan cover Google Books yang hanya tampil saat online.

| Bagian | Dokumen |
|---|---|
| Halaman, modul, alur | [03](03-architecture.md), [05](05-api-design.md) |
| Penyimpanan | [04](04-database-design.md) |
| Service worker, backup, log | [06](06-scalability-performance.md), [07](07-reliability-availability.md) |
| Batas kepercayaan | [08](08-security.md) |
| Jalur rilis | [10](10-deployment-maintenance.md) |

## 2. Skema database

Sumber: [`diagrams/database-schema.mmd`](diagrams/database-schema.mmd). IndexedDB `lembar`, skema versi 1.

![Diagram skema database](diagrams/database-schema.svg)

Semua kolom ditampilkan. IndexedDB tidak punya foreign key; tanda `FK` berarti rujukan yang dijaga modul app.

### Index dan aturan yang tidak tergambar

| Store | Aturan |
|---|---|
| `books` | Index unik `byIsbn`; buku tanpa ISBN tidak masuk index (R12) |
| `readings` | Index `byBook`; maksimal satu putaran `want` atau `reading` per buku (R2) |
| `sessions` | Index `byReading` = `[readingId, date, createdAt]` dan `byDate` = `date` |
| `sessions` | `to` ≥ `from`; boleh sama hanya bila `minutes` terisi (R5); tanggal tidak di masa depan |
| `quotes` | Index `byBook` |
| `readings.position`, `lastSessionOn` | Dihitung ulang dalam transaksi yang sama dengan perubahan sesi (R4) |
| `meta.activeTimer` | Paling banyak satu; berisi `readingId` (R15) |
| Semua | Hapus berantai (R13, R14) dan migrasi berjalan dalam satu transaksi |

Tidak ada trigger; semua aturan dijalankan modul `library` dan `quotes`.

## Revisi 2026-12-22: focus timer dihapus (diminta user)

Kedua diagram diperbarui: timer dan `meta.activeTimer` tidak digambar lagi. Baris `meta.activeTimer` pada daftar di atas tidak berlaku.

Rincian: [Langkah 13](../implementation/step-13-monthly-card.md).
