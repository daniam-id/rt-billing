# Register Keputusan Final Remediasi Backend RT-Billing

- **Tanggal persetujuan:** 2 Januari 2027 (WIB)
- **Pemberi persetujuan:** adam dani (daniam-id) — pemilik proyek
- **Sumber:** pesan pemilik proyek 2 Januari 2027, "RT Billing — Backend Remediation R0–R1"
- **Sifat dokumen:** dokumen kanonik keputusan bisnis dan teknis. Jika dokumentasi lama bertentangan, keputusan ini yang berlaku.
- **Basis audit:** `origin/main` = `53a5528559581a106a021286959d3bcec46d6e6c`; laporan audit privat 1 Januari 2027; register 62 temuan (P0 1, P1 9, P2 22, P3 30); verifikasi 109 catatan (34 PASS, 73 FAIL, 1 BLOCKED, 1 NOT TESTED); status produksi NO-GO.
- **Baseline historis:** frontend beku `f791fb0` (branch `feat/frontend-redesign` head `8206dcb`, PR #26 draft); PR #23 `997ca4c` (draft); PR #25 `a55038b` (direvisi 2 Januari 2027); PR #27 `f7823f6` (dikoreksi 2 Januari 2027).
- **Status implementasi:** R0 selesai (gate R0 PASS, RTBI-57/RTBI-58); R1 selesai dan terverifikasi independen pada `remediasi/r1` @ `1468caed` (draft PR #29; CI `verify` lulus; laporan privat); R2–R5 direncanakan dan **belum diimplementasikan**; produksi tetap NO-GO. Tidak ada keputusan di dokumen ini yang boleh disebut fitur yang sudah tersedia sebelum diimplementasikan dan diverifikasi.
- **Tracker 62 temuan:** [backend-remediation-tracker.md](backend-remediation-tracker.md).

## Arti status implementasi

| Status | Arti |
|---|---|
| **Disetujui (keputusan)** | Keputusan sudah disetujui pemilik dan tercatat; implementasi belum selesai atau belum diverifikasi (dapat belum dimulai atau sedang berjalan di branch remediasi). |
| **Direncanakan (belum diimplementasikan)** | Keputusan sudah disetujui dan ditempatkan pada fase roadmap; implementasi belum dimulai. |
| **Selesai (implementasi, menunggu verifikasi)** | Implementasi lengkap untuk cakupan yang disetujui ada di branch (remediasi/docs), belum di-merge, dan belum diverifikasi pada sesi R0–R1 ini. |
| **Terverifikasi** | Implementasi sudah diverifikasi independen pada sesi R0–R1 ini (bukti: commit + tes + laporan verifikasi privat). Status ini tidak dipakai untuk R2–R5 yang belum diimplementasikan. |

## Ringkasan status per keputusan

| ID | Keputusan (ringkas) | Fase | Status | Catatan |
|---|---|---|---|---|
| D-01 | Sepuluh aturan bisnis PR #25 (kuitansi, alokasi, pembatalan, koreksi lintas periode, tanggal terima, cicilan, Tutup Buku manual, Rp0, saldo kas ditunda) | R2–R4 | Direncanakan (belum diimplementasikan) | Disetujui 2 Januari 2027; menggantikan klaim 30 Desember 2026. Aturan 9 (Rp0) mengikuti D-07 (R2; status final R4); aturan 10 ditunda jangka panjang (D-16). |
| D-02 | Koreksi lintas periode dicatat pada periode terbuka; laporan periode tertutup tidak berubah; koreksi dapat ditelusuri ke transaksi asal | R2/R4 | Direncanakan (belum diimplementasikan) | Belum ada implementasi. |
| D-03 | Matriks akses tiga peran dan ketentuan tambahan (Tutup Buku dua akun, pemberi peran, larangan self-grant, pengaman Admin terakhir, void sendiri, data Ketua RT, Admin lama, riwayat tarif) | R3 (penjaga sementara R1.3) | Direncanakan (belum diimplementasikan) | R1A + R1.3 @ `remediasi/r1` 1468caed: penjaga admin/otorisasi deny-by-default + isolasi tenant terverifikasi (R1 PASS); matriks peran penuh butuh migrasi R3. |
| D-04 | PR #23 direvisi dan dipisah menjadi backend/fondasi data, integrasi API nonvisual, dan fitur visual baru yang memerlukan persetujuan terpisah; jangan merge PR #23 dalam bentuk saat ini | R2 | Disetujui (keputusan) | PR #23 @ 997ca4c tetap draft; belum ada pemisahan. |
| D-05 | Benchmark `connection_limit=1` dan alternatif SQLite yang relevan; konfigurasi final berdasarkan bukti; tanpa migrasi ke database lain | R1 (R1.2) | Terverifikasi | `connection_limit=1` + `PRAGMA journal_mode=WAL` diimplementasikan dan terverifikasi (R1.2; `remediasi/r1` @ 1468caed: e0ce1510, e40990cd, 6b4f4135; tes sqlite-wal/concurrency; backup WAL via `scripts/sqlite-backup.py`). Benchmark RTBI-56 (laporan privat): baseline `53a5528` gagal (P1008/5xx/timeout); C4/C8 memenuhi SLO 40/40 operasional + 5/5 stress dengan latensi median lebih rendah. Re-run benchmark di hardware target pada R5. PR #29 draft; verifikasi independen R1 PASS. |
| D-06 | Perlindungan transaksi pembayaran: validasi nominal, validasi versi transaksi, idempotensi, perlindungan replay, pencegahan pembayaran ganda; implementasi finansial lengkap di R2 | R2 | Direncanakan (belum diimplementasikan) | F0, T3, T5, R1, R2, NEW-13, NEW-31, NEW-45 dipindahkan ke R2 (kontrak pembayaran/PaymentEvent + port hook frontend beku b1); belum diimplementasikan. |
| D-07 | Tagihan Rp0: data belum lengkap "Belum dihitung"; hasil final Rp0 "Tidak ada tagihan"; bukan Lunas; tanpa kuitansi atau penerimaan kas | R2 (status final R4) | Direncanakan (belum diimplementasikan) | T6 OPEN, fase R2 (status final R4); status "Tidak ada tagihan" membutuhkan port frontend. |
| D-08 | Keamanan API deny-by-default, validasi autentikasi dan otorisasi di backend, isolasi data antar-RT, tanpa mengandalkan pembatasan antarmuka | R1 (R1.3/R1.4) / R3 | Terverifikasi | Cakupan R1.3/R1.4 terverifikasi (`remediasi/r1` @ 1468caed: `requireAdmin` 10 route tulis, inventaris route/matriks kebijakan, isolasi tenant/cross-RT 404 parity, pemetaan galat standar; R1A + R1; tes authz/isolation/error-mapping). Matriks peran penuh D-03 R3 direncanakan. PR #29 draft; verifikasi independen R1 PASS. |
| D-09 | Normalisasi nomor rumah dan nama jenis tagihan (kapitalisasi/spasi); identifikasi duplikasi historis; tanpa penggabungan otomatis; rekonsiliasi eksplisit | R2 | Direncanakan (belum diimplementasikan) | N1, NEW-46; menunggu audit data (D-24). |
| D-10 | Reset hanya jika belum ada pencatatan meter atau riwayat pembayaran (termasuk pembayaran batal); tagihan tetap rumah/jenis baru mulai periode berikutnya; penagihan periode berjalan eksplisit tanpa duplikasi | R2/R4 | Direncanakan (belum diimplementasikan) | N2, NEW-05, R1. |
| D-11 | Tunggakan tetap tercatat pada periode asal; jangan dipindahkan menjadi tagihan baru yang menduplikasi kewajiban | R2/R4 | Direncanakan (belum diimplementasikan) | N3. |
| D-12 | Nonaktifkan akun tanpa menghapus riwayat; cabut seluruh sesi aktif; pertahankan identitas pelaku dalam jejak audit | R3 | Direncanakan (belum diimplementasikan) | T4 butuh migrasi; prosedur manual sementara di `OPERATIONS.md`. |
| D-13 | Tarif baru berlaku untuk tagihan berikutnya; tanpa hitung ulang historis diam-diam; koreksi historis wajib jejak audit | R2 | Direncanakan (belum diimplementasikan) | R2, NEW-14, NEW-15. |
| D-14 | Tutup Buku: hanya periode berakhir; berurutan; Admin mengajukan dan Ketua RT menyetujui via akun berbeda; periode tertutup tidak dibuka; koreksi di periode terbuka | R4 (model data R2) | Direncanakan (belum diimplementasikan) | NEW-04; butuh D-03/D-21. |
| D-15 | Pembatalan transaksi: alasan wajib; identitas petugas wajib; riwayat permanen; nomor kuitansi tidak digunakan kembali | R2 (fondasi) / R4 | Direncanakan (belum diimplementasikan) | NEW-02, T3. |
| D-16 | Prioritaskan pembayaran, kuitansi, cicilan, tagihan, laporan; tunda saldo kas dan pengeluaran | Jangka panjang (ditunda) | Disetujui (keputusan) | Tidak ada implementasi saldo kas/pengeluaran di R0–R5; visi disimpan di PR #25. |
| D-17 | Revisi PR #25 berdasarkan keputusan final; perbarui atau ganti PR #27; pertahankan riwayat dokumentasi dan perubahan | R0 | Terverifikasi | Dokumen kanonik dan tracker di branch `docs/backend-remediation-r0`; PR #25 direvisi (`6853b0f`); PR #27 dikoreksi (`248c700`); PR #28; gate R0 PASS (RTBI-57/RTBI-58) + delta review PASS. PR masih draft, belum di-merge. |
| D-18 | Integrasi API nonvisual terbatas pada fase relevan; perubahan visual memerlukan persetujuan terpisah; pertahankan baseline frontend final | R1/R2 | Disetujui (keputusan) | R1: diff frontend 0 byte; e2e onboarding 2/2 pada CI PR #29; probe kontrak 28/28 identik; port hook b1 R2, butuh persetujuan pemilik. |
| D-19 | Prioritaskan perbaikan kerentanan keamanan; pembaruan terisolasi; uji regresi; audit dependensi berkala | R1 (R1.9) / R5 | Terverifikasi | Cakupan R1.9 terverifikasi (`remediasi/r1` @ 1468caed: express 4.22.3, semver 7.8.6, nodemailer 11.4.1, tooling ESLint; audit 26→17 total / 11→7 prod; advisori terdokumentasi di `docs/remediation/dependency-audit.md`). Kadensi audit otomatis R5; refresh dependensi frontend beku menunggu persetujuan pemilik (D-18). PR #29 draft; verifikasi independen R1 PASS. |
| D-20 | Seluruh quality gate yang relevan wajib lulus sebelum deployment produksi | R5 | Disetujui (keputusan) | Produksi tetap NO-GO (F0 P0 terbuka untuk R2; R2–R5 belum diimplementasikan; Podman acceptance BLOCKED; SMTP nyata/WebKit/data produksi NOT TESTED); belum ada deployment. |
| D-21 | Satu akun satu RT pada MVP; satu akun dapat memiliki beberapa peran dalam RT yang sama; pemisahan pengaju/penyetuju Tutup Buku berdasarkan identitas akun | R3 | Direncanakan (belum diimplementasikan) | Butuh skema/migrasi; skema saat ini `User.role` tunggal. |
| D-22 | Frontend dan backend wajib kompatibel sebelum rilis; pengujian kontrak API sebagai release gate; jangan rilis perubahan kontrak yang merusak frontend aktif | R1/R5 | Direncanakan (belum diimplementasikan) | R1A + R1: probe kontrak 28/28 identik, e2e onboarding 2/2 (PR #29); tes kontrak repo belum ada (NEW-24/NEW-38, R5). |
| D-23 | Perubahan nama/konfigurasi jenis tagihan berlaku ke depan; arsipkan yang tidak digunakan; jangan hapus riwayat tagihan | R2 | Direncanakan (belum diimplementasikan) | NEW-22. |
| D-24 | Audit data sebelum koreksi; koreksi eksplisit dan dapat diaudit; jangan membuat riwayat pembayaran fiktif; jangan ubah nominal historis diam-diam | R0/R2 | Direncanakan (belum diimplementasikan) | Audit data historis BLOCKED tanpa salinan produksi berizin; prosedur baca-saja di `OPERATIONS.md`. |
| D-25 | Tahun periode 2000–2100; validasi di backend; simpan nominal tarif Flat saat tagihan diterbitkan; pembayaran memakai nominal tersimpan | R1 (R1.8 batas tahun; snapshot Flat sudah ada) / R2 (NEW-32) | Terverifikasi | Cakupan R1.8 terverifikasi (`remediasi/r1` @ 1468caed: `periodSchema` 2000–2100 bersama, `overdueCutoff` tahun <100; tes period-bounds). Snapshot tarif Flat sudah ada di skema; verifikasi `totalAmount` Flat terhadap snapshot saat `markPaid` (NEW-32) direncanakan R2. PR #29 draft; verifikasi independen R1 PASS. |
| D-26 | Validasi HTTPS, SMTP, CORS, reverse proxy, dan konfigurasi terkait; jika SMTP tidak tersedia, nonaktifkan fitur terkait secara eksplisit; prosedur pemulihan akun aman; jangan klaim email terkirim bila tidak | R1 (R1.5) / R5 | Terverifikasi | Cakupan R1.5 terverifikasi (`remediasi/r1` @ 1468caed: rahasia ≥32 karakter, `WEB_URL` https non-loopback, `CORS_ORIGIN` eksplisit tanpa wildcard, `TRUST_PROXY` 0..10, mode tanpa-email eksplisit dengan 503 sebelum token/mutasi, pemulihan via SMTP atau PasswordToken operator; tes config-hardening/mail-mode). R5 production readiness (acceptance/load/backup/audit) tetap direncanakan. PR #29 draft; verifikasi independen R1 PASS. |

Catatan status: dari 26 keputusan, 4 berstatus **Disetujui (keputusan)** (D-04, D-16, D-18, D-20), 16 **Direncanakan (belum diimplementasikan)** (D-01, D-02, D-03, D-06, D-07, D-09, D-10, D-11, D-12, D-13, D-14, D-15, D-21, D-22, D-23, D-24), 0 **Selesai (implementasi, menunggu verifikasi)**, dan 6 **Terverifikasi** (D-05, D-08, D-17, D-19, D-25, D-26). Tidak ada keputusan yang boleh dipresentasikan sebagai fitur yang sudah tersedia; R1 sudah diverifikasi independen pada `remediasi/r1` @ `1468caed` (draft PR #29), belum di-merge/di-deploy; R2–R5 belum diimplementasikan.

---

## D-01 — Aturan bisnis PR #25

Seluruh sepuluh aturan berikut disetujui:

1. Nomor kuitansi berurutan secara berkelanjutan per RT, tanpa reset tahunan.
2. Satu kuitansi dapat mencakup beberapa jenis tagihan dan tunggakan lintas periode.
3. Setiap pembayaran memiliki alokasi yang jelas terhadap masing-masing tagihan.
4. Pembatalan kuitansi bersifat append-only; nomor kuitansi tidak digunakan kembali.
5. Koreksi transaksi pada periode yang telah ditutup dicatat pada periode terbuka tanpa mengubah laporan historis.
6. Tanggal penerimaan pembayaran aktual dipisahkan dari waktu pencatatan sistem.
7. Pembayaran secara cicilan diperbolehkan.
8. Tutup Buku dilakukan secara manual, dengan mekanisme persetujuan sesuai D-03 dan D-14.
9. Tagihan Rp0 tidak menghasilkan pembayaran, kuitansi, nomor kuitansi, atau penerimaan kas.
10. Saldo kas dan pengeluaran merupakan pengembangan jangka panjang dan ditunda.

Persetujuan ini adalah persetujuan baru pada 2 Januari 2027, bukan konfirmasi klaim 30 Desember 2026.

## D-02 — Koreksi lintas periode

- Koreksi pembayaran dari periode yang telah ditutup dicatat pada periode terbuka.
- Laporan periode yang telah ditutup tidak boleh berubah.
- Koreksi harus dapat ditelusuri ke transaksi asal.

## D-03 — Hak akses pengguna

Tiga peran: Admin, Bendahara, Ketua RT.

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

Ketentuan tambahan:

- Pengajuan dan persetujuan Tutup Buku wajib dilakukan oleh dua akun berbeda.
- Ketua RT dapat menolak pengajuan dengan alasan wajib.
- Admin dan Ketua RT dapat memberikan atau mencabut seluruh jenis peran pengguna lain dalam RT yang sama.
- Pengguna dilarang memberikan peran kepada dirinya sendiri.
- Admin terakhir tidak boleh kehilangan akses administratif.
- Petugas dapat membatalkan pembayaran yang dicatatnya sendiri dengan alasan dan jejak audit wajib.
- Ketua RT dapat melihat nama warga, nomor rumah, status tagihan, dan nominal, tetapi tidak nomor telepon.
- Pengguna Admin lama tetap menjadi Admin pada RT asal.
- Perubahan tarif oleh Admin atau Bendahara wajib memiliki riwayat perubahan.
- Rancang perlindungan terhadap eskalasi hak akses langsung maupun tidak langsung. Jangan mengubah kewenangan bisnis yang telah disetujui tanpa persetujuan pemilik.

### Aturan Tutup Buku dua akun (D-03, D-14, D-21)

- Hanya periode yang telah berakhir yang dapat ditutup.
- Penutupan dilakukan secara berurutan.
- Admin mengajukan dan Ketua RT menyetujui melalui akun berbeda.
- Ketua RT dapat menolak pengajuan dengan alasan wajib.
- Pemisahan pengaju dan penyetuju berlaku berdasarkan identitas akun, bukan sekadar nama peran.
- Satu akun hanya terkait dengan satu RT pada MVP; satu akun dapat memiliki beberapa peran dalam RT yang sama.
- Periode yang telah ditutup tidak dapat dibuka kembali.
- Kesalahan dikoreksi pada periode terbuka (D-02).

### Aturan keamanan multi-peran (D-03, D-08, D-21)

- Otorisasi ditegakkan di backend secara deny-by-default; data terisolasi antar-RT; pembatasan antarmuka bukan mekanisme keamanan.
- Pengguna tidak dapat memberikan peran kepada dirinya sendiri.
- Admin terakhir tidak boleh kehilangan akses administratif; pemeriksaan dilakukan di dalam transaksi agar dua pencabutan bersamaan tidak lolos.
- Pemisahan pengaju dan penyetuju Tutup Buku berdasarkan identitas akun; pemegang beberapa peran tetap tidak dapat menyetujui pengajuannya sendiri.
- Perubahan peran, pembatalan, Tutup Buku, dan tindakan sensitif lain tercatat dengan pelaku dan waktu di jejak audit.
- Peran yang dicabut berlaku pada permintaan berikutnya; akun nonaktif ditolak di semua endpoint dan seluruh sesi dicabut (D-12).
- Rancang perlindungan terhadap eskalasi hak akses langsung maupun tidak langsung; jangan mengubah kewenangan bisnis yang telah disetujui tanpa persetujuan pemilik.

## D-04 — Penanganan PR #23

Revisi dan pisahkan PR #23 menjadi:

1. backend dan fondasi data;
2. integrasi API nonvisual;
3. fitur visual baru yang memerlukan persetujuan terpisah.

Jangan merge PR #23 dalam bentuk saat ini.

## D-05 — Konkurensi SQLite

- Benchmark `connection_limit=1` dan alternatif konfigurasi SQLite yang relevan.
- Tentukan konfigurasi final berdasarkan bukti.
- Jangan langsung melakukan migrasi ke database lain.

## D-06 — Perlindungan transaksi pembayaran

Backend wajib menyediakan: validasi nominal; validasi versi transaksi; idempotensi; perlindungan terhadap replay; pencegahan pembayaran ganda. Implementasi finansial lengkap ditempatkan pada R2.

## D-07 — Tagihan Rp0

- Data belum lengkap: "Belum dihitung".
- Hasil perhitungan final Rp0: "Tidak ada tagihan".
- Jangan menganggap Rp0 sebagai transaksi Lunas.
- Jangan membuat kuitansi atau penerimaan kas untuk Rp0.

## D-08 — Keamanan API

- Terapkan deny-by-default.
- Validasi autentikasi dan otorisasi di backend.
- Terapkan isolasi data antar-RT.
- Jangan mengandalkan pembatasan antarmuka sebagai mekanisme keamanan.

## D-09 — Normalisasi data

- Nomor rumah dan nama jenis tagihan tidak membedakan kapitalisasi dan spasi yang tidak bermakna.
- Identifikasi duplikasi historis.
- Jangan menggabungkan data historis secara otomatis.
- Rekonsiliasi data lama harus dilakukan secara eksplisit.

## D-10 — Reset dan penagihan tengah periode

- Reset hanya diperbolehkan jika belum terdapat pencatatan meter atau riwayat pembayaran.
- Pembayaran yang telah dibatalkan tetap dianggap sebagai riwayat pembayaran.
- Tagihan tetap untuk rumah atau jenis iuran baru dimulai pada periode berikutnya.
- Penagihan pada periode berjalan diperbolehkan secara eksplisit tanpa duplikasi.

## D-11 — Tunggakan

- Tunggakan tetap tercatat pada periode asal.
- Jangan memindahkan tunggakan menjadi tagihan baru yang menduplikasi kewajiban.

## D-12 — Penonaktifan akun

- Nonaktifkan akun tanpa menghapus riwayat.
- Cabut seluruh sesi aktif.
- Pertahankan identitas pelaku dalam jejak audit.

## D-13 — Tarif historis

- Tarif baru berlaku untuk tagihan berikutnya.
- Jangan menghitung ulang tagihan historis secara diam-diam.
- Koreksi historis harus memiliki jejak audit.

## D-14 — Tutup Buku

- Hanya periode yang telah berakhir yang dapat ditutup.
- Penutupan dilakukan secara berurutan.
- Admin mengajukan dan Ketua RT menyetujui melalui akun berbeda.
- Periode yang telah ditutup tidak dapat dibuka kembali.
- Kesalahan dikoreksi pada periode terbuka.

## D-15 — Pembatalan transaksi

- Alasan pembatalan wajib.
- Identitas petugas wajib tercatat.
- Riwayat transaksi dipertahankan secara permanen.
- Nomor kuitansi tidak digunakan kembali.

## D-16 — Prioritas fitur

Prioritaskan pembayaran, kuitansi, cicilan, tagihan, dan laporan. Tunda saldo kas dan pengeluaran.

## D-17 — Dokumentasi dan PR

- Revisi PR #25 berdasarkan keputusan final.
- Perbarui atau gantikan PR #27 yang sudah tidak relevan.
- Pertahankan riwayat dokumentasi dan perubahan.

## D-18 — Perlindungan frontend

- Integrasi API nonvisual diperbolehkan secara terbatas pada fase yang relevan.
- Perubahan visual memerlukan persetujuan terpisah.
- Pertahankan baseline frontend final.

## D-19 — Dependensi

- Prioritaskan perbaikan kerentanan keamanan.
- Lakukan pembaruan secara terisolasi.
- Jalankan pengujian regresi.
- Lakukan audit dependensi berkala.

## D-20 — Kesiapan produksi

Seluruh quality gate yang relevan wajib lulus sebelum deployment produksi.

## D-21 — Multi-peran

- Satu akun hanya terkait dengan satu RT pada MVP.
- Satu akun dapat memiliki beberapa peran dalam RT yang sama.
- Pemisahan pengaju dan penyetuju Tutup Buku berlaku berdasarkan identitas akun, bukan sekadar nama peran.

## D-22 — Kontrak API

- Frontend dan backend wajib kompatibel sebelum rilis.
- Pengujian kontrak API merupakan release gate.
- Jangan merilis perubahan kontrak yang merusak frontend aktif.

## D-23 — Jenis tagihan

- Perubahan nama dan konfigurasi berlaku ke depan.
- Arsipkan jenis tagihan yang tidak digunakan.
- Jangan menghapus riwayat tagihan secara permanen.

## D-24 — Rekonsiliasi historis

- Audit data sebelum melakukan koreksi.
- Koreksi harus eksplisit dan dapat diaudit.
- Jangan membuat riwayat pembayaran fiktif.
- Jangan mengubah nominal historis secara diam-diam.

## D-25 — Periode dan tarif Flat

- Tahun periode tagihan dibatasi 2000–2100.
- Validasi dilakukan di backend.
- Simpan nominal tarif Flat saat tagihan diterbitkan.
- Pembayaran menggunakan nominal yang telah disimpan, bukan tarif terbaru.

## D-26 — Konfigurasi produksi

- Validasi HTTPS, SMTP, CORS, reverse proxy, dan konfigurasi terkait.
- Jika SMTP tidak tersedia, nonaktifkan fitur yang bergantung pada SMTP secara eksplisit.
- Sediakan prosedur pemulihan akun yang aman.
- Jangan mengklaim pengiriman email berhasil apabila email tidak dikirim.

---

## Sepuluh aturan bisnis PR #25 (disetujui 2 Januari 2027)

1. Nomor kuitansi berurutan secara berkelanjutan per RT, tanpa reset tahunan.
2. Satu kuitansi dapat mencakup beberapa jenis tagihan dan tunggakan lintas periode.
3. Setiap pembayaran memiliki alokasi yang jelas terhadap masing-masing tagihan.
4. Pembatalan kuitansi bersifat append-only; nomor kuitansi tidak digunakan kembali.
5. Koreksi transaksi pada periode yang telah ditutup dicatat pada periode terbuka tanpa mengubah laporan historis.
6. Tanggal penerimaan pembayaran aktual dipisahkan dari waktu pencatatan sistem.
7. Pembayaran secara cicilan diperbolehkan.
8. Tutup Buku dilakukan secara manual, dengan mekanisme persetujuan sesuai D-03 dan D-14.
9. Tagihan Rp0 tidak menghasilkan pembayaran, kuitansi, nomor kuitansi, atau penerimaan kas.
10. Saldo kas dan pengeluaran merupakan pengembangan jangka panjang dan ditunda.

## Matriks akses final (D-03)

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

## Dokumen yang digantikan atau bertentangan

| Dokumen | Klaim/isi lama | Status | Rujukan |
|---|---|---|---|
| `docs/hak-akses.md` (PR #25 @ `a55038b`) | Matriks lama (Tutup Buku oleh Admin/Bendahara; Ketua RT hanya baca), delapan pertanyaan terbuka, "satu pengguna dapat mengelola dua RT" | **Digantikan** oleh matriks D-03 dan jawaban 2 Januari 2027; direvisi pada PR #25 commit `6853b0f` | D-03, D-14, D-21 |
| `docs/rancangan-kuitansi.md` (PR #25) | Klaim "aturan bisnis disetujui pemilik pada 30 Desember 2026"; dua butir masih terbuka (peran Tutup Buku, salah tutup buku); Rp0 belum memuat "Belum dihitung" | **Digantikan** oleh persetujuan baru 2 Januari 2027 (D-01); keputusan 1–10 dan butir terbuka diselaraskan; status rencana R2–R4 | D-01, D-02, D-03, D-07, D-14, D-15 |
| `docs/visi-saldo-kas.md` (PR #25) | "Disetujui sebagai visi jangka panjang pada 30 Desember 2026" | **Digantikan** oleh D-01.10/D-16: ditunda jangka panjang, tanpa implementasi | D-01, D-16 |
| PR #27 `docs/backend-handoff` @ `f7823f6` (bagian handover di `PROGRESS.md`) | Freeze `cb9f8c6`; "dua pertanyaan PR #25 masih terbuka"; path lokal pengembang | **Dikoreksi** 2 Januari 2027 (commit `248c700`): freeze `f791fb0`/`8206dcb`, status PR #25 diperbarui, path lokal dihapus, merujuk dokumen kanonik dan tracker | D-17 |
| PR #25 `PROGRESS.md` baris 30–31 Desember 2026 | "Approved payment rules" dan pertanyaan terbuka | **Ditandai superseded** oleh entri 2 Januari 2027 | D-01, D-17 |
| PR #23 `feat/p1-officer-workflow` @ `997ca4c` | Perbaikan F0 dengan `expectedAmount`; peran pembayaran admin-only; edit frontend pra-redesign | **Tidak di-merge apa adanya**; direvisi dan dipisah sesuai D-04; dokumen PR #25 direvisi agar tidak bertentangan | D-03, D-04, D-18, D-22 |

Laporan audit privat dan register 62 temuan tetap menjadi basis historis; status per temuan ada di [backend-remediation-tracker.md](backend-remediation-tracker.md).

## Roadmap R0–R5

| Fase | Fokus |
|---|---|
| R0 | Pengaman sekarang tanpa kode: dokumentasi keputusan final, tracker 62 temuan, sinkronisasi PR #25/#27, integritas repositori, perlindungan data, baseline tes, dan input benchmark. |
| R1 | Blocker rilis tanpa migrasi (R1.1–R1.9; selesai dan terverifikasi pada `remediasi/r1` @ `1468caed`, draft PR #29): perbaikan crash API/body-parser; konkurensi SQLite + benchmark/SLO dan konfigurasi final; otorisasi deny-by-default + isolasi tenant + inventaris endpoint; pemetaan galat standar; validasi konfigurasi produksi; perlindungan penyalahgunaan registrasi/akun + email; audit & redaksi log; validasi input termasuk batas tahun periode 2000–2100; pemeliharaan dependensi. |
| R2 | Financial & Data Foundation: F0, PaymentEvent, idempotensi, migrasi, rekonsiliasi, kontrak API. |
| R3 | Identity & Access Management: multi-peran, lifecycle akun, pencabutan sesi, otorisasi penuh. |
| R4 | Financial Workflows: kuitansi, cicilan, koreksi, penagihan, laporan, Tutup Buku. |
| R5 | Production Readiness: acceptance test, backup/restore, load test, security re-audit, simulasi deployment. |

### Rincian R1 (R1.1–R1.9) — sesuai brief pemilik 2 Januari 2027

| Item | Fokus | Temuan audit terkait |
|---|---|---|
| R1.1 | Perbaikan crash API / body-parser | NEW-01 |
| R1.2 | Konkurensi SQLite + benchmark/SLO, konfigurasi final (D-05: `connection_limit=1` + WAL; bukti RTBI-56) | T1 |
| R1.3 | Otorisasi deny-by-default + isolasi tenant, inventaris endpoint/matriks (matriks peran penuh D-03 tetap R3) | T2 |
| R1.4 | Pemetaan galat standar (termasuk konflik 409, DB lock/contention 503, DB unavailable 503) | T7, NEW-36 |
| R1.5 | Validasi konfigurasi produksi (D-26) | NEW-16, NEW-49, NEW-20 |
| R1.6 | Perlindungan penyalahgunaan registrasi/akun + email (N4 + throttle per penerima, validasi token sebelum hash di set-password, throttle login per akun; NEW-48 sebagian) | N4, NEW-48 (sebagian) |
| R1.7 | Audit & redaksi log | NEW-17 |
| R1.8 | Validasi input termasuk batas tahun periode 2000–2100 (D-25) | NEW-18, NEW-33 |
| R1.9 | Pemeliharaan dependensi (D-19) | NEW-19, NEW-25 |

Catatan: R1 selesai dan terverifikasi independen pada `remediasi/r1` @ `1468caed` (47 commit di atas `53a5528`; draft PR #29; CI `verify` lulus: API 154/154 + e2e onboarding 2/2; typecheck/lint/build/Python 4/4; Reviewer RTBI-60 dan Verifier RTBI-61 PASS; laporan privat). R2–R5 belum diimplementasikan; produksi tetap NO-GO. Status per temuan ada di [backend-remediation-tracker.md](backend-remediation-tracker.md).

## Status otorisasi dan batas implementasi R0–R1

Otorisasi pemilik atas prompt R0–R1 (2 Januari 2027) mencakup:

**Diizinkan:**
- membaca repo dan laporan audit;
- menyiapkan worktree/branch remediasi terisolasi;
- memperbarui dokumentasi keputusan;
- implementasi remediasi R1 tanpa migrasi schema;
- menambah/memperbaiki tes;
- benchmark pada DB sintetis;
- commit terisolasi;
- push branch dokumentasi dan branch remediasi sesi ini;
- membuat draft PR.

**Dilarang:**
- merge PR (termasuk PR #23 dan PR #25);
- deployment produksi;
- migrasi DB produksi;
- perubahan konfigurasi produksi langsung;
- uang/transaksi nyata;
- perubahan schema DB pada R0–R1;
- redesign frontend;
- perubahan kontrak API yang memerlukan modifikasi frontend;
- implementasi fitur bisnis R2–R5;
- force-push;
- menghapus branch lama;
- menghapus/menimpa perubahan pengguna;
- menonaktifkan pengujian;
- mengubah keputusan bisnis;
- merge PR #23 langsung.

Batas tambahan: frontend beku pada `f791fb0`/`8206dcb`; tidak ada perubahan visual tanpa persetujuan terpisah; semua pengujian dan benchmark memakai SQLite sementara; tidak ada data produksi yang disalin atau ditampilkan; rincian eksploitasi/PoC tidak dimasukkan ke dokumen repo.

## Referensi

- Tracker 62 temuan: [backend-remediation-tracker.md](backend-remediation-tracker.md)
- Dokumen PR #25 (direvisi 2 Januari 2027): `docs/hak-akses.md`, `docs/rancangan-kuitansi.md`, `docs/visi-saldo-kas.md` pada branch `docs/payment-rules` @ `6853b0f` (draft PR #25).
- Dokumen PR #27 (dikoreksi 2 Januari 2027): `PROGRESS.md` bagian handover pada branch `docs/backend-handoff` @ `248c700` (draft PR #27).
- Baseline audit: `origin/main` `53a5528559581a106a021286959d3bcec46d6e6c`; laporan audit privat 1 Januari 2027; register 62 temuan.
- Prosedur operasional dan pemulihan: [OPERATIONS.md](../../OPERATIONS.md).
