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
5. **Pencabutan segera.** Peran yang dicabut berlaku pada permintaan berikutnya, tidak menunggu token habis.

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

## Pertanyaan terbuka

1. Apakah Tutup Buku perlu persetujuan kedua dari Ketua RT? Dokumen ini belum menambahkannya, sesuai keputusan yang disampaikan. Keputusan ini tetap milik pengurus RT.
2. Siapa yang boleh memberi dan mencabut peran? Usulan: hanya Admin.
3. Apakah admin yang juga bendahara boleh membatalkan pembayaran yang ia catat sendiri? Usulan: boleh, dengan alasan wajib dan jejak audit.
