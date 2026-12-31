# Rancangan hak akses berbasis peran

Status: **rancangan, belum diimplementasikan.** Tidak ada perubahan backend, skema, atau migrasi. Implementasi menunggu persetujuan terpisah.

## Peran

| Peran | Tugas |
|---|---|
| Admin | Pengelolaan aplikasi dan seluruh fungsi operasional, termasuk akun dan peran pengguna |
| Bendahara | Warga, tagihan, pembayaran, pembatalan, laporan, dan Tutup Buku |
| Ketua RT | Akses baca terhadap laporan keuangan dan jejak audit |

- Satu pengguna dapat memiliki beberapa peran.
- Peran diberikan per RT. Pengguna yang mengelola dua RT memiliki peran terpisah di tiap RT.

## Matriks izin

| Fungsi | Admin | Bendahara | Ketua RT |
|---|---|---|---|
| Kelola akun dan peran pengguna | ✓ | – | – |
| Kelola warga dan rumah | ✓ | ✓ | – |
| Buat dan ubah tagihan, meter | ✓ | ✓ | – |
| Catat pembayaran dan cicilan | ✓ | ✓ | – |
| Batalkan pembayaran lewat koreksi | ✓ | ✓ | – |
| Lihat laporan keuangan | ✓ | ✓ | ✓ |
| Tutup Buku | ✓ sesuai RT | ✓ sesuai RT | – |
| Lihat jejak audit | ✓ | ✓ | ✓ |

"Sesuai RT" berarti peran tersebut dimiliki pada RT yang sedang dikelola. Peran di RT lain tidak berlaku.

## Prinsip

1. **Hak minimum.** Pengguna hanya mendapat peran yang dibutuhkan. Ketua RT hanya membaca.
2. **Otorisasi di backend.** Setiap endpoint memeriksa peran dan `rtId` dari database, bukan dari klien. Antarmuka hanya menyembunyikan tombol.
3. **Isolasi antar-RT.** Data RT lain tidak dapat dibaca atau diubah, termasuk lewat ID yang ditebak. Balasan untuk ID RT lain sama dengan ID yang tidak ada: 404.
4. **Pencatatan tindakan sensitif.** Pelaku, waktu, tindakan, dan alasan dicatat untuk: Tutup Buku, pembatalan, koreksi tanggal terima, pencatatan pembayaran, dan perubahan peran. Catatan tidak dapat diubah atau dihapus.
5. **Pencabutan segera.** Peran yang dicabut berlaku pada permintaan berikutnya, tidak menunggu token habis. Akun harus bisa dinonaktifkan; sesudahnya sesi lama dan pemulihan kata sandi tidak berlaku.

## Kondisi awal yang berbeda

Saat ini aplikasi hanya memiliki peran `admin` dan `rtId` di database. Bendahara dan Ketua RT belum ada. Menambah peran memerlukan perubahan skema dan migrasi. Migrasi itu dilakukan hanya setelah disetujui, dan tidak dijalankan pada produksi tanpa persetujuan.

Usulan bentuk data, belum final:
- tabel `RtMembership(userId, rtId, role)`, satu baris per peran per RT;
- `role` ditulis sebagai string union, sesuai konvensi proyek;
- peran `admin` lama dipetakan ke `admin` di setiap RT tempat pengguna terdaftar. Pemetaan ini perlu diuji pada salinan data produksi.

## Uji yang diperlukan sebelum implementasi dinyatakan aman

- Tiap kombinasi peran dan fungsi di matriks: diizinkan atau ditolak dengan 403.
- Tanpa token: 401 pada semua endpoint finansial.
- Bendahara RT A tidak dapat Tutup Buku RT B.
- Ketua RT tidak dapat mencatat, membatalkan, atau menutup buku, termasuk lewat permintaan langsung.
- Pengguna dengan dua peran dapat melakukan fungsi kedua peran, tidak lebih.
- Jejak audit mencatat pelaku dan waktu untuk setiap tindakan sensitif.
- Peran yang dicabut tidak dapat memanggil endpoint setelah permintaan berikutnya.
- Akun yang dinonaktifkan ditolak di semua endpoint dan tidak bisa memulihkan kata sandi.

## Pertanyaan terbuka

Prinsip tiga peran sudah disetujui. Delapan hal berikut belum. Rekomendasi adalah usulan perancang; keputusan tetap pada pemilik dan pengurus RT. Tiap butir diputuskan sendiri-sendiri.

### 1. Apakah Tutup Buku perlu persetujuan kedua dari Ketua RT?

| Pilihan | Konsekuensi |
|---|---|
| **Tidak (rekomendasi)** | Satu orang bisa menutup buku. Kesalahan tidak bisa dibuka lagi, hanya dikoreksi di bulan berjalan. Pengaman: ringkasan sebelum menutup, pelaku dan waktu tercatat, Ketua RT bisa membaca hasilnya. |
| Ya | Ada pemeriksa kedua. Buku tertahan bila Ketua RT tidak aktif, dan Ketua RT menjadi punya hak tulis, bertentangan dengan peran baca saja. Perlu status "menunggu persetujuan". |

Alasan: peran Ketua RT yang disetujui adalah baca saja.

**Keputusan pemilik:** belum.

### 2. Siapa yang boleh memberi dan mencabut peran?

| Pilihan | Konsekuensi |
|---|---|
| **Hanya Admin (rekomendasi)** | Satu pintu, mudah diaudit. Bila satu-satunya Admin pergi, perlu pemulihan oleh pengelola aplikasi. |
| Admin dan Ketua RT | Tidak bergantung pada satu orang. Ketua RT bisa memberi dirinya hak tulis, jadi batas baca saja tidak berarti. |

**Keputusan pemilik:** belum.

### 3. Bolehkah pencatat membatalkan pembayarannya sendiri?

| Pilihan | Konsekuensi |
|---|---|
| **Boleh, dengan alasan wajib (rekomendasi)** | Salah catat cepat dibetulkan. Risiko: uang diterima lalu dibatalkan diam-diam. Pengaman: pembatalan tidak menghapus riwayat, nomor tidak dipakai ulang, dan Ketua RT melihatnya di jejak audit. |
| Harus orang lain | Pemisahan tugas lebih kuat. RT dengan satu bendahara tidak bisa membetulkan apa pun tanpa Admin. |

**Keputusan pemilik:** belum.

### 4. Bolehkah satu pengguna mengelola lebih dari satu RT?

| Pilihan | Konsekuensi |
|---|---|
| **Belum, satu pengguna satu RT (rekomendasi untuk tahap pertama)** | Sesuai skema sekarang: `User.rtId` tunggal. Risiko salah RT paling kecil. Pengurus dua RT memakai dua akun. |
| Ya | Perlu pemilih RT di setiap layar, tabel keanggotaan, dan uji isolasi untuk tiap endpoint. Risiko mencatat uang di RT yang salah. |

Tabel `RtMembership` yang diusulkan bisa menampung keduanya, jadi pilihan pertama tidak menutup jalan ke yang kedua.

**Keputusan pemilik:** belum.

### 5. Data warga apa yang terlihat oleh Ketua RT?

| Pilihan | Konsekuensi |
|---|---|
| **Nama, nomor rumah, status, dan nominal; tanpa telepon (rekomendasi)** | Cukup untuk membaca laporan dan tunggakan. Balasan API harus dibedakan per peran, bukan hanya disembunyikan di layar. |
| Hanya angka ringkasan | Paling terlindung. Ketua RT tidak bisa menindaklanjuti tunggakan. |
| Semua data | Paling sederhana dibuat. Data pribadi terbuka melebihi kebutuhan peran. |

**Keputusan pemilik:** belum.

### 6. Siapa yang boleh mengubah tarif iuran?

| Pilihan | Konsekuensi |
|---|---|
| **Admin dan Bendahara, dengan tarif lama dan baru tercatat (rekomendasi)** | Sesuai matriks "tagihan". Tarif baru hanya berlaku untuk tagihan yang dibuat sesudahnya. |
| Hanya Admin | Risiko salah tarif lebih kecil. Bendahara tertahan saat tarif disepakati di rapat. |

**Keputusan pemilik:** belum.

### 7. Apa yang terjadi bila Admin terakhir mencabut perannya sendiri?

| Pilihan | Konsekuensi |
|---|---|
| **Ditolak oleh backend (rekomendasi)** | Setiap RT selalu punya minimal satu Admin. Perlu pemeriksaan di dalam transaksi supaya dua pencabutan bersamaan tidak lolos. |
| Diizinkan | RT bisa terkunci dari pengelolaan akun dan perlu perbaikan langsung di database. |

**Keputusan pemilik:** belum.

### 8. Pengguna lama dipetakan ke peran apa?

| Pilihan | Konsekuensi |
|---|---|
| **Semua `admin` lama tetap Admin (rekomendasi)** | Tidak ada yang kehilangan akses saat migrasi. Hak sebagian pengguna lebih besar dari kebutuhan sampai Admin menyesuaikannya. |
| Dipetakan satu per satu sebelum migrasi | Hak minimum sejak hari pertama. Perlu daftar pengguna dan peran dari tiap RT lebih dahulu. |

**Keputusan pemilik:** belum.

## Yang sudah ada di kode

- `requireAuth` membaca pengguna, `role`, dan `rtId` dari database pada setiap permintaan. Pencabutan akses karena itu bisa berlaku pada permintaan berikutnya tanpa mekanisme baru.
- `User` hanya punya satu `role` dan satu `rtId`. Beberapa peran per pengguna memerlukan perubahan skema.
- Di #23, peran baru diperiksa pada pembayaran dan pembatalan (`billing.service.ts`). Endpoint warga, tarif, meter, dan pembuatan tagihan hanya memeriksa login dan RT. **Akibatnya, akun Ketua RT tidak boleh dibuat sebelum semua endpoint memeriksa peran**, karena akun itu akan bisa mengubah data.
- Membatasi peran di layar saja bukan pengaman. Tiap endpoint finansial tetap harus memeriksa peran.
