# Audit backend RT-Billing: konkurensi dan otorisasi

Tanggal 2026-12-31. Sumber: `rt-billing-p1` @ `997ca4c` (PR #23), diuji pada salinan dengan SQLite baru. Worktree asli tidak berubah. Tidak ada perbaikan yang diterapkan.

## Ringkasan

- Buku besar konsisten di semua uji pada kode apa adanya: tidak ada pembayaran ganda, nominal tidak pernah berbeda dari yang dikonfirmasi, tidak ada data tersimpan dari balasan 503.
- Masalah terberat adalah ketersediaan: pembayaran bersamaan macet dan gagal 503.
- Isolasi antar-RT tidak tembus. Pemeriksaan peran hanya ada di bayar dan batal.

| # | Tingkat | Temuan |
|---|---|---|
| T1 | Tinggi | Permintaan tulis bersamaan dalam satu proses macet, lalu 503 |
| T2 | Tinggi (laten) | 10 endpoint pengubah data RT tidak memeriksa peran |
| T3 | Sedang | Permintaan bayar lama yang terulang sesudah pembatalan mencatat lunas lagi |
| T4 | Sedang | Akun tidak bisa dinonaktifkan dengan aman |
| T5 | Rendah | Simpan meter tanpa `seen` menimpa diam-diam |
| T6 | Rendah | Tagihan Rp0 bisa dicatat lunas |
| T7 | Rendah | JSON rusak dan body >1 MB dibalas 500 |

Pemilik keputusan rilis tetap manusia. Tingkat di atas adalah usulan.

## Menjalankan ulang

```bash
cd /home/dnm/programme/rt-billing-design/audit-backend
bash run.sh                # begin, concurrency, authz, load; sekitar 12 menit
bash run.sh mutant         # kontrol: transaksi dibuang, uji harus gagal
DB_SUFFIX='?connection_limit=1' bash run.sh   # calon perbaikan T1
```

Butuh Node 24, Linux (`taskset`), dan `node_modules` terpasang di `SRC` (bawaan: `rt-billing-p1`). Skrip mencetak `OUT`; semua log ada di sana. Log dari audit ini disalin ke `hasil/`. Batas laju dilonggarkan di `server.mjs`.

## Temuan

Path kode relatif ke `apps/api-server/src/`.

### T1. Tinggi: macet dan 503 saat permintaan tulis bersamaan

Reproduksi: `bash run.sh; cat $OUT/load.log`. Satu proses server, N pembayaran serentak untuk tagihan berbeda:

| Konfigurasi | Hasil |
|---|---|
| Semua 12 CPU, N ≤ 12 | semua 200, di bawah 0,4 detik |
| Semua 12 CPU, N = 16 / 32 / 64 | 200 hanya 5 / 8 / 4, sisanya 503, 5 sampai 25 detik |
| 1 CPU, N = 2 | 1 sukses, 1 gagal (5 detik). Diulang 10 pasang: **9 pasang gagal** |
| 1 CPU, N = 16 | 0 sukses, 16 gagal, 75 detik |
| 2 CPU, N = 4 / 16 | 200 hanya 2 / 1 |
| `connection_limit=1`, 1 atau 12 CPU, N sampai 64 | semua 200, paling lama 1,3 detik |

Saat macet, `GET /health` baru terjawab setelah sekitar 5 detik. Uang aman: jumlah kejadian bayar selalu sama dengan jumlah balasan 200.

- Lokasi: `lib/ledger-transaction.ts:5-10`, `lib/prisma.ts:3`, `docker-compose.yml:11`.
- Terbukti: Prisma memegang kunci tulis sejak `BEGIN` (`begin.log`). `connection_limit=1` menghilangkan gejala.
- Dugaan penyebab (belum dibuktikan di dalam engine): transaksi yang menunggu kunci SQLite memblokir thread engine, sehingga pemegang kunci tidak bisa melanjutkan.
- Catatan: komentar di `ledger-transaction.ts:6-7` menyebut transaksi *deferred*. Itu tidak cocok dengan hasil `begin.log`; `UPDATE ... WHERE 0` tampak tidak diperlukan.
- Saran: tambahkan `?connection_limit=1` pada `DATABASE_URL` (compose, `.env.example`, dokumen operasi), atau set di `lib/prisma.ts`. Tambahkan uji regresi dari `load.mjs`. Di bawah parameter itu, uji konkurensi dan authz memberi hasil yang sama (`concurrency-limit1.log`).
- Batas bukti: "1/2 CPU" memakai `taskset`, bukan kuota CPU kontainer. Ukur di VPS atau kontainer sasaran.

### T2. Tinggi (laten): peran hanya diperiksa pada bayar dan batal

Reproduksi: `bash run.sh; cat $OUT/tabel-authz.md`. Token `ketua_rt`, `bendahara`, dan `warga` mendapat 2xx pada 19 dari 21 route: 10 mengubah data RT, 1 membuat token ganti email akun sendiri (wajar).

Rangkaian nyata dengan token `ketua_rt`: ubah tarif menjadi 1, reset periode, buat ulang. Hasil `200,200,201`; semua iuran tetap periode itu menjadi Rp1 (`authz.log`).

- Lokasi: pemeriksaan hanya di `services/billing.service.ts:38-42`. Tanpa pemeriksaan: `routes/households.ts:45,58,72`, `routes/bill-types.ts:17,26`, `routes/rt.ts:16`, `routes/billing.ts:17,30,43,56`.
- Sekarang belum bisa dieksploitasi lewat API: tidak ada endpoint yang membuat pengguna non-admin (dibaca dari kode). Akun uji dibuat langsung di database.
- Terhadap rancangan `hak-akses.md`: Bendahara ditolak 403 saat bayar dan batal (seharusnya boleh). Ketua RT dapat menulis (seharusnya hanya baca) dan menerima nomor telepon warga. Rancangan sudah mencatat bahwa peran baru belum diimplementasikan.
- Saran: middleware peran dengan daftar izin per route, bawaan menolak. Jangan membuat akun non-admin sebelum itu ada.

### T3. Sedang: bayar ulang sesudah pembatalan mencatat lunas lagi

Reproduksi: `grep C08 $OUT/concurrency.log`.

```
{"bayar":200,"ulang":[200,true],"batal":200,"ulangSesudahBatal":[200,false],"statusAkhir":"Paid","riwayat":["Paid","Voided","Paid"]}
```

Permintaan ketiga sama persis dengan yang pertama. Akibatnya buku mencatat uang diterima padahal tidak ada penerimaan baru. C04 (bayar berpacu dengan batal) menunjukkan hal yang sama: sebagian berakhir `Paid`, tergantung urutan proses.

- Lokasi: `services/billing.service.ts:252-261`. Pembatalan punya `expectedPaidAt`; bayar tidak punya penanda serupa.
- Pemicu nyata terbatas: klien web tidak mengulang mutasi otomatis (`lib/queryClient.ts`, `retry: 0`). Pemicunya ulang manual, layar lama, atau proxy.
- Aman: pengulangan tanpa pembatalan di antaranya tetap satu kejadian (C01: 1000 permintaan, 25 tagihan; C09: 100 tagihan, permintaan diputus lalu diulang).
- Saran: klien mengirim jumlah kejadian pembayaran tagihan yang dilihatnya (atau kunci idempotensi); server menolak 409 bila berbeda.

### T4. Sedang: akun tidak bisa dinonaktifkan dengan aman

Reproduksi: `grep -E 'passwordHash|lupa|logout|umur' $OUT/authz.log`.

```
token lama, passwordHash=null => 200
lupa password oleh akun yang dikosongkan => 202, token dibuat=1
POST /auth/logout (tidak ada) => 404
umur token (jam) => 24
```

- Lokasi: `middleware/auth.ts:55-59` (hanya cek `sessionVersion`), `services/account.service.ts:259-276`.
- Skema tidak punya status aktif. Menaikkan `sessionVersion` mencabut token (terbukti 401 di semua route), tetapi tidak ada endpoint untuk itu.
- Admin yang diturunkan perannya langsung ditolak di bayar dan batal, tetapi masih bisa mengubah data lain (T2).
- Saran: kolom `isActive`, diperiksa di `requireAuth` dan di alur lupa password; naikkan `sessionVersion` saat menonaktifkan atau mengubah peran.

### T5. Rendah: meter tanpa `seen` menimpa diam-diam

Reproduksi: `grep C10 $OUT/concurrency.log`. Dengan `seen`: 1 sukses, 29 ditolak 409. Tanpa `seen`: 30 sukses, yang terakhir menang. Ubah meter juga tidak meninggalkan riwayat (dibaca dari skema).

- Lokasi: `services/billing.service.ts:16,209`.
- Klien web selalu mengirim `seen` (dibaca dari kode).
- Saran: jadikan `seen` wajib.

### T6. Rendah: tagihan Rp0 bisa dicatat lunas

Reproduksi: `grep C11 $OUT/concurrency.log`. Meter `[5,5]` menghasilkan Rp0 dan bayar `"0"` dibalas 200; tercipta kejadian bayar bernilai 0.

- Lokasi: `services/billing.service.ts:262`, `lib/money.ts:11`.
- Saran: putuskan aturannya dengan pengurus. Bila tidak boleh, tolak `totalAmount` 0 di `markPaid`.

### T7. Rendah: kesalahan klien dibalas 500

Reproduksi: `grep -E 'JSON rusak|1,1 MB' $OUT/concurrency.log`. Keduanya `=> 500`.

- Lokasi: `middleware/errorHandler.ts:47-48`; galat `express.json` (`app.ts:31`) tidak dipetakan.
- Saran: teruskan `err.status` 400 atau 413.

## Konkurensi: yang bertahan

Skenario konkurensi dijalankan pada 4 proses server, satu file SQLite, dengan paralelisme dibatasi agar T1 tidak menutupi hasil. Invarian dicek langsung di SQL: status cocok dengan kejadian terakhir, urutan bayar/batal berselang, nominal dan waktu sama. 14 lulus, 3 temuan (C08, C10b, C11).

| Kasus | Hasil |
|---|---|
| 40 bayar serentak satu tagihan, 25 kali | satu kejadian per tagihan |
| Bayar vs meter, 200 tagihan | selalu tepat satu pihak menang, pihak lain 409 |
| Bayar vs ubah tarif; buat periode vs ubah tarif | nominal tetap snapshot; tidak ada tarif campur |
| 40 batal serentak, 20 kali | satu sukses; batal dengan `paidAt` lama 409 |
| Reset periode vs bayar, 60 periode | tidak pernah keduanya sukses |
| 12 initialize + 12 complete serentak | tidak ada tagihan ganda |
| 600 fuzz desimal (yang di bawah batas dibayar) | nominal dikonfirmasi = tersimpan |
| Kunci dipegang proses lain 25 detik | 503, tidak ada tulisan |
| `kill -9` di tengah bayar, 5 putaran | semua balasan 200 tersimpan; `integrity_check` ok |
| UPDATE/DELETE/REPLACE riwayat lewat SQL | ditolak trigger |
| Nominal negatif, raksasa, tipe salah, `1e3`, 3 desimal | 400 atau 409; `"00050000.00"` diterima sebagai 50000 (nilainya sama) |

Kontrol: dengan transaksi dibuang (`run.sh mutant`), 17 dari 17 skenario gagal; C01 menunjukkan pembayaran ganda pada 25/25 tagihan. Jadi uji ini mampu menangkap balapan. Pelanggaran pada mutan bersifat kumulatif, sehingga skenario sesudahnya ikut ditandai.

**Nomor kuitansi:** fiturnya belum ada di kode ini (tidak ada kolom maupun endpoint). Keunikan dan kesinambungan per RT tidak bisa diuji. Uji saat fitur dibuat, termasuk setelah mengatasi T1.

## Otorisasi

28 route diambil dari router Express yang berjalan: 21 terlindungi, 7 publik. 12 probe per route terlindungi (252 permintaan), data dibandingkan sebelum dan sesudah. Tabel lengkap: `hasil/tabel-authz.md`.

- Autentikasi: semua route terlindungi memakai `requireAuth` (`app.ts`, `app.use('/api/v1', requireAuth)`). Tanpa token, tanda tangan palsu, `alg:none`, dan kedaluwarsa: 401 pada 21/21, data tetap.
- Peran: hanya di lapisan service, hanya `markPaid` dan `voidPayment`.
- Isolasi RT: `rtId` diambil dari database di `requireAuth`, lalu masuk ke filter query (`where: { id, rtId }` atau `where: { rtId }`) di service. Skema menambah FK gabungan `(id, rtId)`. Route dan klien tidak menentukan `rtId`.
- Admin RT lain: ID korban dibalas 404 (atau 409 untuk `complete`), sama dengan ID yang tidak ada; `rtId` di query atau body diabaikan; tidak ada kebocoran atau perubahan data korban. Balasan 2xx lain hanya menyentuh RT si penyerang.
- Publik: `/health`, `auth/registration`, `login`, `register` (403 saat ditutup), `forgot-password`, `password-link`, `set-password`.

## Status bukti

**Terbukti lewat eksekusi:** semua angka di atas, lewat HTTP dan SQLite nyata.

**Hanya dibaca dari kode:**
- Tidak ada API pembuat pengguna non-admin.
- Dialog konfirmasi web ditutup bila nominal atau meter berubah (`apps/admin-web/src/components/TransactionTable.tsx`, `key` pada `PaymentControl`).
- Hapus rumah dan reset periode tidak meninggalkan jejak audit.
- Web tidak mengulang mutasi otomatis.

**Tidak diuji:**
- Nomor kuitansi (belum ada).
- Batas laju (dilonggarkan di server uji).
- `password-link`, `set-password`, ganti email sampai selesai, balapan token sekali pakai, pendaftaran terbuka, pengiriman email.
- Antarmuka web di browser.
- Image Docker, kuota CPU kontainer, disk penuh, backup/restore, migrasi data lama.
- T1 pada endpoint selain bayar (diperkirakan sama karena memakai transaksi yang sama).

## Yang tidak dibuktikan simulasi ini

- Performa produksi. Satu mesin lokal, database kecil, tanpa jaringan, proxy, atau volume Docker. Ambang T1 akan berbeda di perangkat keras lain.
- Ketahanan terhadap mati listrik. `kill -9` hanya mematikan proses; OS tetap menulis ke disk.
- Ketiadaan balapan. Hasil lulus berarti tidak muncul pada interleaving yang terjadi, bukan mustahil.
- Lebih dari satu host atau filesystem jaringan. SQLite tidak diuji di sana.
- Keamanan menyeluruh: TLS, CORS, header, dependensi, rahasia `JWT_SECRET`, dan penyalahgunaan alur email tidak diaudit.
