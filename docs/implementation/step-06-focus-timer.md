Status: SELESAI (dikonfirmasi user 2026-12-22)

# Langkah 06 — Focus Timer

## Tujuan

Waktu membaca terukur sendiri, dan hasilnya langsung menjadi sesi baca.

## Cakupan

1. **Mulai fokus** dari Beranda atau Detail: 15, 25, 45, 60 menit, waktu lain, atau tanpa batas (F26).
2. **Layar Fokus:** satu lembar terisi untuk setiap menit; jeda, lanjut, selesai, dan batal. Menu bawah disembunyikan supaya tidak tersentuh saat membaca.
3. **Selesai** membuka catat sesi dengan menit sudah terisi. Menyimpan sesi dan menghapus timer terjadi dalam satu transaksi (Q11). Sesi dan pembatalan timer bisa diurungkan.
4. **Layar tetap menyala** dan **bunyi serta getar** di akhir waktu, keduanya bisa dimatikan.
5. **Beranda** menampilkan timer yang masih berjalan dan mengantar kembali ke layarnya.

## Aturan yang berlaku

- Waktu dihitung dari jam mulai, jadi tetap benar saat layar mati atau app ditutup.
- Hanya satu timer pada satu waktu (R15).
- Waktu habis: menit yang diusulkan sama dengan target. **Lanjut membaca** membuat timer menghitung maju dengan durasi sebenarnya (R16).
- Tanpa batas lebih dari 4 jam: app meminta menitnya diperiksa (R17). Durasi negatif atau lebih dari 24 jam dikosongkan (K14).
- Lewat tengah malam, sesi dihitung pada tanggal mulai (R21).
- Menekan **Selesai** menjeda timer. Bila form ditutup tanpa menyimpan, timer tetap dijeda sampai **Lanjut** ditekan.

## Batas yang diketahui

- Bila HP dikunci atau app ditutup, bunyi bisa terlambat atau tidak terdengar. Layar menampilkan pukul berapa waktunya habis.
- Setelah halaman dimuat ulang, bunyi baru bisa keluar bila layar pernah diketuk. Itu aturan browser.
- Layar berhenti dijaga menyala setelah waktu habis atau setelah 4 jam, supaya baterai tidak terkuras.

## Hasil uji di laptop (2026-12-22)

- 50 tes otomatis dan cek keamanan lulus.
- Di Brave dengan profil sementara, semua alur di atas berhasil tanpa error console. Waktu dimajukan dengan mengubah jam mulai di database uji.
- Bunyi, getar, dan permintaan layar menyala diperiksa lewat panggilannya ke browser, bukan didengar atau dirasakan.
- Uji Langkah 05 diulang dan lulus.
- Tidak ada layar yang melebar pada lebar 320 px dalam mode gelap.

**Belum teruji:** bunyi, getar, dan layar tetap menyala di HP sungguhan, serta perilaku saat HP dikunci.
