# Hak akses berbasis peran — matriks final

Status: **keputusan final disetujui pemilik 2 Januari 2027 (WIB); rencana, belum diimplementasikan.** Tidak ada perubahan backend, skema, atau migrasi pada R0–R1. Implementasi matriks penuh direncanakan pada R3.

Dokumen kanonik: `docs/decisions/backend-remediation-final.md` (D-03, D-08, D-12, D-14, D-21) pada branch `docs/backend-remediation-r0` (draft PR; belum di-merge). Jika dokumen ini berbeda dari dokumen kanonik, dokumen kanonik yang berlaku. Revisi ini menggantikan matriks dan pertanyaan terbuka pada versi sebelumnya (PR #25 @ `a55038b`).

## Peran

| Peran | Tugas |
|---|---|
| Admin | Mengelola akun dan peran pengguna lain; warga, tagihan, meter, tarif, pembayaran, pembatalan, laporan, jejak audit; mengajukan Tutup Buku |
| Bendahara | Warga, tagihan, meter, tarif, pembayaran, pembatalan, laporan, jejak audit; tidak mengelola akun/peran dan tidak mengajukan atau menyetujui Tutup Buku |
| Ketua RT | Melihat laporan keuangan dan jejak audit; mengelola peran pengguna lain di RT yang sama; menyetujui atau menolak pengajuan Tutup Buku |

## Matriks izin final (D-03)

| Hak akses | Admin | Bendahara | Ketua RT |
|---|---|---|---|
| Kelola akun | Ya | Tidak | Tidak |
| Kelola peran pengguna lain | Ya | Tidak | Ya |
| Kelola warga dan rumah | Ya | Ya | Tidak |
| Kelola tagihan dan meter | Ya | Ya | Tidak |
| Ubah tarif | Ya | Ya | Tidak |
| Catat pembayaran dan cicilan | Ya | Ya | Tidak |
| Batalkan pembayaran | Ya | Ya | Tidak |
| Lihat laporan keuangan | Ya | Ya | Ya |
| Lihat jejak audit | Ya | Ya | Ya |
| Ajukan Tutup Buku | Ya | Tidak | Tidak |
| Setujui atau tolak Tutup Buku | Tidak | Tidak | Ya |

## Ketentuan tambahan (D-03, D-14, D-21)

- Pengajuan dan persetujuan Tutup Buku wajib dilakukan oleh dua akun berbeda.
- Ketua RT dapat menolak pengajuan Tutup Buku dengan alasan wajib.
- Admin dan Ketua RT dapat memberikan atau mencabut seluruh jenis peran pengguna lain dalam RT yang sama.
- Pengguna dilarang memberikan peran kepada dirinya sendiri.
- Admin terakhir tidak boleh kehilangan akses administratif.
- Petugas dapat membatalkan pembayaran yang dicatatnya sendiri dengan alasan dan jejak audit wajib.
- Ketua RT dapat melihat nama warga, nomor rumah, status tagihan, dan nominal, tetapi tidak nomor telepon.
- Pengguna Admin lama tetap menjadi Admin pada RT asal.
- Perubahan tarif oleh Admin atau Bendahara wajib memiliki riwayat perubahan.
- Rancang perlindungan terhadap eskalasi hak akses langsung maupun tidak langsung. Jangan mengubah kewenangan bisnis yang telah disetujui tanpa persetujuan pemilik.

## Aturan Tutup Buku dua akun (D-03, D-14, D-21)

- Hanya periode yang telah berakhir yang dapat ditutup.
- Penutupan dilakukan secara berurutan.
- Admin mengajukan dan Ketua RT menyetujui atau menolak melalui akun berbeda.
- Pemisahan pengaju dan penyetuju berlaku berdasarkan identitas akun, bukan sekadar nama peran.
- Satu akun hanya terkait dengan satu RT pada MVP; satu akun dapat memiliki beberapa peran dalam RT yang sama.
- Penolakan oleh Ketua RT wajib disertai alasan.
- Periode yang telah ditutup tidak dapat dibuka kembali.
- Kesalahan pada periode tertutup dikoreksi pada periode terbuka tanpa mengubah laporan historis (D-02).

## Aturan keamanan multi-peran (D-03, D-08, D-21)

- Otorisasi ditegakkan di backend secara deny-by-default; data terisolasi antar-RT; pembatasan antarmuka bukan mekanisme keamanan.
- Pengguna tidak dapat memberikan peran kepada dirinya sendiri.
- Admin terakhir tidak boleh kehilangan akses administratif; pemeriksaan dilakukan di dalam transaksi agar dua pencabutan bersamaan tidak lolos.
- Pemisahan pengaju dan penyetuju Tutup Buku berdasarkan identitas akun; pemegang beberapa peran tetap tidak dapat menyetujui pengajuannya sendiri.
- Perubahan peran, pembatalan, Tutup Buku, dan tindakan sensitif lain tercatat dengan pelaku dan waktu di jejak audit.
- Peran yang dicabut berlaku pada permintaan berikutnya; akun nonaktif ditolak di semua endpoint dan sesi dicabut (D-12).
- Rancang perlindungan terhadap eskalasi hak akses langsung maupun tidak langsung; jangan mengubah kewenangan bisnis yang telah disetujui tanpa persetujuan pemilik.

## Keputusan atas delapan pertanyaan sebelumnya (2 Januari 2027)

1. **Apakah Tutup Buku perlu persetujuan kedua dari Ketua RT?** Ya. Admin mengajukan; Ketua RT menyetujui atau menolak melalui akun berbeda; penolakan wajib beralasan (D-03, D-14, D-21). Ketua RT tetap tidak memperoleh hak tulis untuk fungsi lain.
2. **Siapa yang boleh memberi dan mencabut peran?** Admin dan Ketua RT, hanya untuk pengguna lain dalam RT yang sama. Memberi peran kepada diri sendiri dilarang; Admin terakhir tidak boleh kehilangan akses administratif (D-03).
3. **Bolehkah pencatat membatalkan pembayarannya sendiri?** Boleh, dengan alasan wajib dan jejak audit wajib. Riwayat transaksi dipertahankan dan nomor kuitansi tidak digunakan kembali (D-03, D-15).
4. **Bolehkah satu pengguna mengelola lebih dari satu RT?** Tidak pada MVP: satu akun terkait satu RT. Satu akun dapat memiliki beberapa peran dalam RT yang sama (D-21).
5. **Data warga apa yang terlihat oleh Ketua RT?** Nama warga, nomor rumah, status tagihan, dan nominal; tanpa nomor telepon (D-03).
6. **Siapa yang boleh mengubah tarif iuran?** Admin dan Bendahara, dengan riwayat perubahan wajib (D-03, D-13).
7. **Apa yang terjadi bila Admin terakhir mencabut perannya sendiri?** Ditolak oleh backend; Admin terakhir tidak boleh kehilangan akses administratif (D-03).
8. **Pengguna lama dipetakan ke peran apa?** Pengguna Admin lama tetap menjadi Admin pada RT asal (D-03).

## Status implementasi

- **Belum diimplementasikan (rencana R3).** Skema saat ini hanya memiliki satu kolom `role` dan satu `rtId` per pengguna; peran Bendahara dan Ketua RT belum ada. Multi-peran dan matriks penuh memerlukan migrasi dan persetujuan pemilik.
- **R1A (branch lokal `remediasi/r1a` @ `910ac05`, belum di-merge):** seluruh route tulis mewajibkan peran admin sebagai penjaga sementara (deny-by-default) dan tes struktur memastikan route tulis baru tidak lolos tanpa penjaga. Ini belum matriks tiga peran; akun Bendahara dan Ketua RT belum boleh dibuat sebelum matriks ditegakkan di semua endpoint.
- **PR #23 @ `997ca4c` (draft, belum di-merge; D-04: revisi dan pisahkan):** pembayaran dan pembatalan masih menghardcode peran admin-only; perlu diselaraskan dengan matriks D-03 saat revisi.
- Frontend beku `f791fb0`/`8206dcb` tidak diubah. Perubahan kontrak API yang memerlukan modifikasi frontend memerlukan persetujuan terpisah (D-18, D-22).

## Uji yang diperlukan sebelum implementasi dinyatakan aman

- Tiap kombinasi peran dan fungsi di matriks: diizinkan atau ditolak dengan 403.
- Tanpa token: 401 pada semua endpoint finansial.
- Bendahara RT A tidak dapat mengakses data atau Tutup Buku RT B.
- Bendahara tidak dapat mengajukan atau menyetujui Tutup Buku.
- Ketua RT tidak dapat mencatat, membatalkan, atau mengubah warga/tagihan/tarif, termasuk lewat permintaan langsung.
- Ketua RT tidak menerima nomor telepon pada respons data warga.
- Pengguna dengan beberapa peran dapat melakukan fungsi gabungan peran tersebut, tidak lebih; tidak dapat menyetujui pengajuannya sendiri.
- Pemberian peran kepada diri sendiri ditolak; pencabutan Admin terakhir ditolak (termasuk dua pencabutan bersamaan).
- Peran yang dicabut tidak dapat memanggil endpoint setelah permintaan berikutnya.
- Akun yang dinonaktifkan ditolak di semua endpoint dan tidak bisa memulihkan kata sandi.
- Jejak audit mencatat pelaku dan waktu untuk setiap tindakan sensitif.

## Yang sudah ada di kode (per 2 Januari 2027)

- `requireAuth` membaca pengguna, `role`, dan `rtId` dari database pada setiap permintaan. Pencabutan akses karena itu bisa berlaku pada permintaan berikutnya tanpa mekanisme baru.
- `User` hanya punya satu `role` dan satu `rtId`. Beberapa peran per pengguna memerlukan perubahan skema (R3).
- Di branch `remediasi/r1a` @ `910ac05` (belum di-merge): `requireAdmin` pada 10 route tulis dan tes matriks peran dasar (tanpa token 401; non-admin 403; admin 200/201/204).
- Membatasi peran di layar saja bukan pengaman. Tiap endpoint finansial tetap harus memeriksa peran.

## Referensi

- Dokumen kanonik: `docs/decisions/backend-remediation-final.md` (D-03, D-08, D-12, D-14, D-15, D-21, D-22).
- Tracker remediasi: `docs/decisions/backend-remediation-tracker.md`.
- Rancangan kuitansi: [rancangan-kuitansi.md](rancangan-kuitansi.md).
- Visi saldo kas: [visi-saldo-kas.md](visi-saldo-kas.md).
