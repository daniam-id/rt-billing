# Desain: pemisahan data per RT dan pendaftaran mandiri

Tanggal: 2026-12-25. Status: menunggu persetujuan pemilik.

## Tujuan dan alasan

RT-Billing dipakai pengurus RT untuk menagih iuran warga. Pemilik mau mempromosikannya di internet. Pengurus RT yang tertarik harus bisa daftar sendiri lalu langsung memakai aplikasi. Sekarang satu instalasi hanya menampung satu RT dan tidak punya halaman daftar.

Ini proyek 1 dari 4:

1. Pemisahan data per RT, pendaftaran, dan lupa password (dokumen ini)
2. Tunggakan yang benar, meter awal otomatis, batal bayar
3. Kuitansi dan rekap
4. Landing page yang jujur, hosting, buka pendaftaran, promosi

## Yang diputuskan pemilik

- Pengguna: pengurus RT, banyak RT dalam satu layanan.
- RT daftar sendiri dan langsung pakai, tanpa menunggu operator.
- Gratis selama masa awal. Semua fitur terbuka, tanpa batas paket.
- Satu database SQLite, data ditandai `rtId` (pendekatan A di bawah).

Keputusan lain di dokumen ini adalah usulan penulis dan bisa dikoreksi.

## Sasaran

- RT tidak bisa membaca, mengubah, menghapus, atau menghitung data RT lain.
- Pengurus RT baru bisa sampai ke tagihan pertama tanpa bantuan operator.
- Pengurus RT yang mendaftar dengan email bisa memulihkan password sendiri.
- Data yang sudah ada tetap utuh dan menjadi milik satu RT.

## Bukan sasaran

- Pembayaran langganan, batas paket, masa aktif
- Lebih dari satu akun per RT, peran ketua/bendahara, undangan
- Panel operator, hapus akun mandiri, ubah nama RT atau email dari aplikasi
- Perbaikan tunggakan, kuitansi, isi landing page (proyek 2 sampai 4)
- PostgreSQL dan deployment produksi
- Menerjemahkan layar admin lama. Halaman baru dan panel baru memakai bahasa Indonesia.

## Kegagalan yang harus dihindari

- Data warga satu RT terlihat oleh RT lain, walau hanya lewat jumlah atau pesan error.
- Pendaftaran terbuka untuk umum sebelum proyek 4 selesai.
- Nilai buku tagihan lama berubah karena migrasi.

## Pendekatan yang dipertimbangkan

| Pendekatan | Kelebihan | Kekurangan |
|---|---|---|
| **A. Satu SQLite, kolom `rtId` (dipilih pemilik)** | Backup, penguncian, dan deployment sekarang tetap dipakai. Paling cepat. | Query yang lupa disaring bisa bocor. Penulisan bergantian, satu instance API. |
| B. Satu file SQLite per RT | Pemisahan paling kuat | Tetap perlu database pusat. Migrasi berjalan di tiap file. |
| C. PostgreSQL dengan row-level security | Database ikut menjaga pemisahan | Migrasi, penguncian, dan backup ditulis ulang. Paling lama. |

## Model data

- Tabel baru `Rt`: `id`, `name`, `whatsapp` (boleh kosong), `createdAt`, `updatedAt`.
- `User`, `Household`, `BillType`, `BillRecord` mendapat `rtId` wajib dengan relasi `Restrict` ke `Rt`.
- Keunikan berubah menjadi `[rtId, houseNumber]` dan `[rtId, name]` untuk jenis iuran.
- `BillRecord` merujuk warga dan jenis iuran lewat pasangan `(id, rtId)`. Database menolak tagihan yang mencampur dua RT.
- `User.username` tetap unik di seluruh sistem. Akun baru menyimpan email huruf kecil di kolom ini. Akun lama tetap login dengan username lama.
- `User.passwordChangedAt` ditambahkan. Akun yang belum membuat password tidak bisa login.
- Tabel baru `PasswordToken`: hash token, `userId`, waktu kedaluwarsa. Satu token aktif per akun.

### Migrasi data lama

- Jika ada data lama, migrasi membuat satu `Rt` bernama "RT Pertama" dan memberikan semua user, warga, jenis iuran, dan tagihan kepadanya.
- Database kosong tidak mendapat `Rt`.
- Belum ada instalasi dengan data warga asli (konfirmasi pemilik, 2026-12-25). Akun lama tanpa email tidak bisa memakai lupa password, dan tidak ada alat khusus untuk itu. Batas ini dicatat di `OPERATIONS.md`.
- Semua nilai lama, termasuk jumlah, status, `paidAt`, dan snapshot tarif, tetap sama persis.
- Versi API lama tidak cocok dengan skema baru. Mundur berarti memulihkan backup sebelum migrasi.

## Pemisahan data di API

- `requireAuth` memverifikasi JWT, lalu mengambil user dan `rtId` dari database pada setiap request. `rtId` tidak pernah diterima dari URL, body, atau query.
- Token yang terbit sebelum `passwordChangedAt` ditolak. Ini mengubah pola JWT yang sepenuhnya stateless, dengan imbalan reset password mematikan sesi lama.
- Setiap fungsi service untuk warga, jenis iuran, tagihan, dan dashboard mewajibkan `rtId` sebagai parameter pertama.
- ID milik RT lain dijawab 404, sama seperti ID yang tidak ada.
- Inisialisasi, reset, KPI, dan daftar periode hanya menghitung RT tersebut. Dua RT bisa membuat periode yang sama.
- Cache data di browser dikosongkan saat login dan logout.

## Pendaftaran dan password

Satu mekanisme link email dipakai untuk membuat password pertama dan mengganti password yang lupa. Email otomatis terbukti milik pendaftar sebelum data warga masuk.

```
/daftar
  Nama pengurus     [____________________]
  Nama RT           [RT 04 RW 09 Sukamaju]
  Email             [____________________]
  Nomor WhatsApp    [____________________]  (opsional)
  Gratis selama masa awal.
  [ Daftar ]
        |
        v
  "Cek email Anda untuk membuat password."
        |
        v
/buat-password#token=...   -> password baru -> /login
```

- `POST /api/v1/auth/register` membuat `Rt`, user, dan tiga jenis iuran awal dalam satu transaksi, lalu mengirim link. Jika email milik akun aktif, tidak ada data yang berubah dan link password dikirim ke pemilik email.
- Jika email terdaftar tetapi password belum pernah dibuat, isian terbaru menggantikan nama pengurus, nama RT, dan WhatsApp, lalu link lama batal. Salah ketik bisa diperbaiki dengan daftar ulang. Email dan halaman buat password menampilkan nama RT supaya pemilik email bisa memeriksanya.
- `POST /api/v1/auth/forgot-password` mengirim link jika email terdaftar.
- `POST /api/v1/auth/set-password` menerima token dan password baru.
- Register dan lupa password selalu memberi jawaban yang sama, sehingga orang luar tidak bisa menebak email terdaftar.
- Link berlaku 24 jam untuk pendaftaran dan 1 jam untuk lupa password. Link hanya bisa dipakai sekali. Link baru membatalkan link lama.
- Password minimal 12 karakter dan maksimal 72 byte, di-hash dengan bcrypt 12 putaran.
- Gagal kirim email tidak menghapus akun. Pengguna meminta link lagi lewat lupa password.
- Login, register, lupa password, dan buat password dibatasi per alamat IP. Alamat di belakang reverse proxy harus terbaca benar.
- Token dan password tidak pernah masuk log.
- `REGISTRATION_OPEN` bernilai `false` secara bawaan. Saat tertutup, API menolak pendaftaran dan halaman menampilkan "Pendaftaran segera dibuka". Lupa password tetap berjalan.

Email dikirim lewat SMTP yang diatur dengan environment variable, jadi penyedianya bisa diganti. Saat development, link ditampilkan di konsol. Di produksi, API menolak menyala jika `REGISTRATION_OPEN=true` tetapi SMTP atau alamat web belum diatur.

## Pengalaman RT baru

- Tiga jenis iuran awal: Iuran Keamanan (tetap), Iuran Kebersihan (tetap), PDAM (per m3). Semuanya bertarif 0 dan nonaktif.
- Halaman Invoices & Rates mendapat form tambah jenis iuran: nama, tetap atau per meter, tarif, satuan. API sekarang hanya bisa mengubah tarif yang sudah ada. Nama dan jenis tidak bisa diubah setelah dibuat.
- Dashboard menampilkan panel langkah awal sampai RT membuat tagihan pertama:

```
Mulai dalam 3 langkah
  1. Isi dan aktifkan tarif iuran     [Buka tarif]
  2. Tambah warga                     [Buka warga]
  3. Buat tagihan bulan ini           (tombol Initialize Period)
```

- Nama RT tampil di sidebar.
- Halaman login mendapat link "Daftar" dan "Lupa password".
- Mode demo tetap berjalan tanpa API. Di mode demo, halaman daftar menjelaskan bahwa akun tidak dibuat dan mengarahkan ke login demo.

## Pembuktian

- Dua RT dengan nomor rumah, nama iuran, dan periode yang sama. Untuk setiap endpoint, RT 1 mencoba membaca, mengubah, dan menghapus data RT 2. Semua gagal dan data RT 2 tidak berubah.
- Database menolak tagihan yang merujuk warga atau jenis iuran RT lain.
- Migrasi dari database lama berisi data: jumlah baris dan semua nilai lama sama.
- Token kedaluwarsa, terpakai, dan tergantikan ditolak. Sesi lama mati setelah ganti password.
- Tes browser: daftar, buat password, isi tarif, tambah warga, buat tagihan pertama.
- Semua tes, typecheck, lint, dan build yang ada tetap lulus. Seed, skrip acceptance, dan dokumen ikut disesuaikan.

## Diserahkan ke pembangun

Nama internal, pustaka SMTP dan pembatas request, angka batas request, susunan komponen, isi teks email, dan urutan pengerjaan.

## Syarat sebelum pendaftaran dibuka (proyek 4)

Pemilik perlu menyiapkan domain, penyedia email, hosting API, dan backup rutin. Layanan akan menyimpan nama, nomor HP, dan alamat warga, jadi kebijakan privasi dan kewajiban hukumnya diputuskan pemilik.
