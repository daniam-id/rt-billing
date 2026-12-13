# RT-Billing

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Pengurus RT, terutama bendahara, yang menyiapkan tagihan bulanan, mencatat meter PDAM dan pembayaran, lalu memeriksa rekap per periode. Demo juga ditujukan untuk orang yang menilai alur admin.

## Product Purpose

Satukan iuran tetap, tagihan air berdasarkan meter, dan catatan pembayaran dalam satu buku tagihan per rumah dan periode (`YYYY-MM`). Pengurus bisa melihat tagihan yang masih menunggu pembayaran dan pembayaran yang sudah dicatat.

## Capabilities and Constraints

- Pengurus mengelola data rumah, menyiapkan tagihan bagi rumah aktif, mengisi meter, dan mencatat pembayaran yang diterima.
- Iuran tetap memakai tarif yang disalin ke catatan tagihan. PDAM dihitung dari selisih bacaan meter awal dan akhir dikalikan tarif yang tersimpan untuk tagihan itu. Reset periode ditolak jika ada pembayaran tercatat.
- MVP adalah dashboard admin. Portal warga, payment gateway, dan otomatisasi WhatsApp di luar cakupan.
- Mode demo web memakai data simulasi di browser. Login simulasi berbeda dari autentikasi API. Aplikasi memakai Prisma dengan SQLite. PostgreSQL dan Coolify masih arah deployment.

## Brand Commitments

Nama produk RT-Billing. Gunakan istilah kerja pengurus seperti iuran, meter, periode, dan rekap. Pertahankan Inter, bidang terang, dan pembatas garis tanpa bayangan atau ungu.

## Evidence on Hand

`src/lib/demoDb.ts` dan `src/lib/demoAdapter.ts` menyediakan fixture sintetis dan alur demo. `../../rt-billing-mvp.md` dan `../../technical_overview.md` mendokumentasikan cakupan dan alur produk. Tidak ada bukti dalam sumber ini untuk klaim uptime, sertifikasi, atau testimoni.

## Accessibility & Inclusion

Pembuka demo harus dapat dibaca dari lebar 320 px, memenuhi kontras WCAG AA, mendukung navigasi keyboard dan zoom, serta menghormati preferensi gerakan pengguna.
