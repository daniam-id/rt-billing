# Rancangan pembayaran kolektif dan nomor kuitansi

Status: **aturan bisnis disetujui pemilik pada 2 Januari 2027 (WIB) melalui D-01; rencana R2–R4, belum diimplementasikan.** Klaim persetujuan 30 Desember 2026 pada versi sebelumnya digantikan oleh persetujuan ini. Dokumen kanonik: `docs/decisions/backend-remediation-final.md` (D-01, D-02, D-03, D-07, D-14, D-15) pada branch `docs/backend-remediation-r0` (draft PR; belum di-merge); jika berbeda, dokumen kanonik yang berlaku. Bergantung pada fondasi `PaymentEvent` dan migrasi (R2) serta persetujuan pemilik (D-04).

## Tujuan

Pengurus menerima uang satu rumah untuk beberapa tagihan, termasuk tunggakan bulan lalu, lalu menulis satu kuitansi bernomor. Sistem mencatat semuanya atau tidak sama sekali.

## API

| Metode | Alamat | Guna |
|---|---|---|
| POST | `/api/v1/receipts` | Catat pembayaran dan terbitkan kuitansi |
| POST | `/api/v1/receipts/:id/void` | Batalkan satu kuitansi utuh, wajib beralasan |
| GET | `/api/v1/receipts?period=` atau `?householdId=` | Daftar kuitansi |
| GET | `/api/v1/receipts/:id` | Satu kuitansi beserta rinciannya |

```http
POST /api/v1/receipts
Idempotency-Key: 5f0c2c1e-8a51-4b7e-9d5e-2f6f4f0f7a11

{
  "items": [
    { "billId": "…", "expectedAmount": "50000" },
    { "billId": "…", "expectedAmount": "31500" }
  ],
  "expectedTotal": "81500"
}
```

| Jawaban | Kapan |
|---|---|
| 201 | Kuitansi baru |
| 200 | Kunci sama dan isi sama: kuitansi yang sudah ada, tanpa mencatat ulang |
| 400 | Kunci kosong, `items` kosong, tagihan berulang, total tidak sama dengan jumlah rincian, atau meter belum lengkap |
| 403 / 404 | Peran tidak berwenang / tagihan bukan milik RT ini |
| 409 | Nominal berubah, ada tagihan yang sudah lunas, tagihan dari rumah berbeda, atau kunci dipakai untuk isi lain |

Penolakan 409 menyebut tagihan mana yang bermasalah, supaya layar bisa memuat ulang bagian itu saja.

## Data

```prisma
model Rt {
  lastReceiptNumber Int @default(0)
}

model Receipt {
  id             String   @id @default(cuid())
  rtId           String
  number         Int
  householdId    String
  total          Decimal
  paidAt         DateTime
  actorId        String
  actorName      String
  houseNumber    String   // salinan saat kuitansi ditulis
  headOfFamily   String
  idempotencyKey String
  requestHash    String
  createdAt      DateTime @default(now())

  @@unique([rtId, number])
  @@unique([rtId, idempotencyKey])
}

model ReceiptVoid {
  id        String   @id @default(cuid())
  receiptId String   @unique // satu kuitansi hanya bisa dibatalkan sekali
  reason    String
  actorId   String
  actorName String
  createdAt DateTime @default(now())
}

model PaymentEvent {
  receiptId String? // kosong untuk pembayaran sebelum kuitansi ada
}
```

**Alokasi nominal.** Rincian kuitansi adalah baris `PaymentEvent` bertipe `Paid` dengan `receiptId` yang sama. Tiap baris menyimpan tagihan, periode, jenis iuran, dan nominalnya, jadi uang pada satu kuitansi bisa ditelusuri sampai ke satu iuran di satu bulan. Jumlah barisnya harus sama dengan `Receipt.total`. Tidak ada tabel rincian kedua, jadi tidak ada dua sumber nominal. `Receipt` dan `ReceiptVoid` mendapat trigger append-only seperti `PaymentEvent`.

## Alur satu transaksi

Semua langkah berjalan di dalam `ledgerTransaction`, yang mengambil kunci tulis SQLite sebelum membaca apa pun.

1. Cari `Idempotency-Key` pada RT ini. Bila ada dan `requestHash` sama, kembalikan kuitansi itu. Bila berbeda, 409.
2. Ambil tagihan dengan `rtId` dari sesi, bukan dari permintaan. Jumlahnya harus sama dengan `items`, dan semuanya milik satu rumah.
3. Untuk tiap tagihan: belum lunas, meter lengkap dan cocok, dan `totalAmount` sama dengan `expectedAmount`. Aturan ini memakai fungsi yang sama dengan pembayaran tunggal.
4. Hitung total dengan `Decimal` dari database. Bandingkan dengan `expectedTotal`.
5. `UPDATE BillRecord … WHERE paymentStat <> 'Paid'`. Jumlah baris berubah harus sama dengan jumlah tagihan.
6. Naikkan `Rt.lastReceiptNumber` dan pakai hasilnya sebagai nomor.
7. Tulis `Receipt`, lalu satu `PaymentEvent` per tagihan.

Kegagalan di langkah mana pun membatalkan semuanya, termasuk kenaikan nomor.

## Jaminan

| Kebutuhan | Cara | Cadangan bila kode keliru |
|---|---|---|
| Atomik | Satu transaksi | Tidak ada tulis di luar transaksi |
| Tidak bayar ganda | Cek status di dalam kunci tulis, lalu UPDATE bersyarat | Jumlah baris berubah harus tepat |
| Idempoten | Kunci dibuat layar saat formulir dibuka, dipakai lagi saat mencoba ulang | `UNIQUE(rtId, idempotencyKey)` |
| Nominal | `expectedAmount` per tagihan dan `expectedTotal` | Total dihitung ulang dari database |
| Otorisasi | Peran sesuai matriks D-03 (Admin/Bendahara untuk pembayaran dan pembatalan) dan `rtId` dari database | Tes isolasi antar-RT |
| Nomor unik, tanpa celah | Penghitung per RT di transaksi yang sama | `UNIQUE(rtId, number)` |
| Jejak audit | Baris baru, bukan perubahan | Trigger append-only |

Permintaan yang gagal tidak menyimpan kunci, jadi boleh diulang. Mengulang kunci milik kuitansi yang sudah dibatalkan mengembalikan kuitansi batal itu, bukan mencatat pembayaran baru.

## Pembatalan

- Yang dibatalkan adalah kuitansi utuh. Kalau hanya satu iuran yang keliru, batalkan lalu tulis kuitansi baru. Ini sama dengan buku kuitansi kertas dan menjaga total selalu cocok dengan yang dipegang warga.
- Nomor batal tidak dipakai ulang.
- Satu transaksi menulis `ReceiptVoid`, satu `PaymentEvent` bertipe `Voided` per tagihan, dan mengembalikan status tagihan.
- `POST /billing/void/:id` menolak tagihan yang punya kuitansi dengan 409 dan mengarahkan ke kuitansinya. Endpoint itu tetap berlaku untuk pembayaran lama tanpa kuitansi.
- `PUT /billing/pay/:id` dialihkan ke layanan yang sama sebagai kuitansi satu tagihan, supaya tidak ada pembayaran baru tanpa nomor.

## Konsistensi laporan

Tiga angka harus selalu sama untuk tiap RT, dan menjadi tes serta skrip pemeriksaan hanya-baca:

1. Jumlah tagihan berstatus lunas yang punya riwayat.
2. Jumlah `PaymentEvent` `Paid` dikurangi `Voided`.
3. Jumlah `Receipt.total` yang tidak dibatalkan, ditambah pembayaran lama tanpa kuitansi.

Satu kuitansi bisa memuat dua periode. Dashboard tetap menghitung per periode tagihan. Laporan kas per tanggal terima memakai `Receipt.paidAt` dan harus diberi label berbeda.

## Migrasi

**SQL migrasi harus ditulis tangan.** Untuk menambah `receiptId`, Prisma menghasilkan `DROP TABLE "PaymentEvent"` lalu membuat ulang tabelnya, sehingga trigger append-only hilang. Percobaan pada skema #23 menunjukkan `ALTER TABLE "PaymentEvent" ADD COLUMN "receiptId" … REFERENCES "Receipt"` mempertahankan ketiga trigger, dan `prisma migrate diff` menyatakan tidak ada perbedaan skema. Tes migrasi wajib memeriksa daftar trigger.

- Seluruh perubahan aditif: satu kolom di `Rt`, satu kolom di `PaymentEvent`, dua tabel baru.
- Pembayaran lama tidak diberi nomor kuitansi buatan.
- Pemulihan: kode #23 dapat berjalan di atas skema baru, dengan dua batas. Pembayarannya tidak bernomor, dan pembatalan tunggal di sana tidak mengenal kuitansi. Karena itu, setelah kuitansi pertama terbit, pemulihan kode perlu disertai jeda pencatatan.
- Migrasi #23 dan migrasi ini dapat dijalankan dalam satu jendela pemeliharaan, tetap sebagai dua berkas.
- Container menjalankan `migrate deploy` saat start. Tidak ada deploy ke produksi tanpa persetujuan migrasi dan hasil audit tarif historis.

## Bukti awal

Prototipe SQLite di luar repo: 600 permintaan dari 12 proses untuk 200 kelompok tagihan, dengan percobaan ulang, pesaing, dan kegagalan setelah nomor diambil.

| Hasil | Jumlah |
|---|---|
| Kuitansi baru | 200, bernomor 1 sampai 200 tanpa celah |
| Dijawab dengan kuitansi yang sudah ada | 125 |
| Ditolak karena tagihan sudah lunas | 267 |
| Gagal setelah nomor diambil, lalu dibatalkan | 8 |
| Tagihan lunas | 600, tepat tiga per kuitansi |

**Ini bukan bukti bahwa backend sudah aman.** Yang diuji adalah pola kunci dan penomoran pada skrip terpisah. Keamanan implementasi baru boleh dinyatakan setelah tes di bawah lulus pada kode API dan migrasi yang sebenarnya, termasuk balapan antarproses.

## Tes yang wajib ada

1. Kegagalan pada tiap langkah tidak meninggalkan status, riwayat, atau nomor.
2. Balapan antarproses: kuitansi yang sama, kuitansi yang tumpang tindih sebagian, bayar lawan simpan meter, dan dua pembatalan.
3. Idempotensi: jawaban hilang, kunci sama isi beda, dan kunci milik kuitansi batal.
4. Nominal: satu rincian basi, total salah, desimal, dan meter belum dibaca.
5. Otorisasi: tanpa token, peran lain, tagihan RT lain, dan campuran dua rumah.
6. Tiga angka konsistensi setelah urutan acak bayar dan batal.
7. Migrasi dari data #23, pemulihan kode, dan trigger yang tetap ada.
8. Seluruh tes P0 dan P1 tetap lulus tanpa dilemahkan.

## Keputusan pemilik (disetujui 2 Januari 2027, D-01)

Persetujuan ini adalah persetujuan baru pada 2 Januari 2027, bukan konfirmasi klaim 30 Desember 2026. Sepuluh aturan berikut berlaku; rincian dan status per keputusan ada di `docs/decisions/backend-remediation-final.md`.

1. Nomor kuitansi berurutan secara berkelanjutan per RT, tanpa reset tahunan.
2. Satu kuitansi dapat mencakup beberapa jenis tagihan dan tunggakan lintas periode.
3. Setiap pembayaran memiliki alokasi yang jelas terhadap masing-masing tagihan.
4. Pembatalan kuitansi bersifat append-only; nomor kuitansi tidak digunakan kembali.
5. Koreksi transaksi pada periode yang telah ditutup dicatat pada periode terbuka tanpa mengubah laporan historis (D-02: koreksi dapat ditelusuri ke transaksi asal; laporan periode tertutup tidak boleh berubah).
6. Tanggal penerimaan pembayaran aktual dipisahkan dari waktu pencatatan sistem.
7. Pembayaran secara cicilan diperbolehkan.
8. Tutup Buku dilakukan secara manual, dengan mekanisme persetujuan sesuai D-03 dan D-14: Admin mengajukan, Ketua RT menyetujui atau menolak melalui akun berbeda, penolakan wajib beralasan; hanya periode yang telah berakhir yang dapat ditutup; penutupan berurutan; periode tertutup tidak dapat dibuka kembali.
9. Tagihan Rp0 tidak menghasilkan pembayaran, kuitansi, nomor kuitansi, atau penerimaan kas. Data belum lengkap = "Belum dihitung"; hasil perhitungan final Rp0 = "Tidak ada tagihan"; Rp0 bukan transaksi Lunas (D-07).
10. Saldo kas dan pengeluaran merupakan pengembangan jangka panjang dan ditunda (D-16). Lihat [visi-saldo-kas.md](visi-saldo-kas.md).

## Perubahan rancangan untuk keputusan 5 sampai 9

Bagian ini mengalahkan bagian di atas bila berbeda.

### Cicilan

```prisma
model BillRecord {
  paidAmount Decimal @default(0) // jumlah pembayaran yang masih berlaku
}
```

- Rincian permintaan menjadi `{ billId, amount, expectedRemaining }`. Syaratnya `0 < amount <= sisa`, dan sisa di database harus sama dengan `expectedRemaining`. Bila tidak, 409 dan tidak ada yang dicatat.
- Sisa selalu dihitung: `totalAmount - paidAmount`. Sisa tidak disimpan.
- `paymentStat` menjadi `Paid` hanya bila `paidAmount = totalAmount`. Tagihan yang baru dibayar sebagian tetap `Pending` atau `Overdue`, dan layar menulis "Dibayar Rp30.000, sisa Rp20.000" dari `paidAmount`.
- `PaymentEvent.amount` berisi uang yang dibayar pada transaksi itu, bukan nilai tagihan.
- Perubahan ditulis dengan syarat `WHERE paidAmount = <yang dibaca>`, di dalam kunci tulis yang sama.
- Pembatalan satu kuitansi mengurangi `paidAmount` sebesar rincian kuitansi itu saja. Cicilan lain tetap berlaku.
- Selama `paidAmount > 0`, meter, nominal tagihan, dan pengaturan ulang periode terkunci. Batalkan kuitansinya dahulu.
- KPI "diterima" menjumlahkan `paidAmount`, dan "belum diterima" menjumlahkan sisa. Menghitung dari status akan menghilangkan uang cicilan.

### Tagihan Rp0

- Data belum lengkap (meter belum diisi): "Belum dihitung".
- Hasil perhitungan final Rp0 (meter lengkap, `totalAmount = 0`): "Tidak ada tagihan". Tidak pernah "Lunas" (D-07).
- Tidak ada pembayaran, `PaymentEvent`, kuitansi, nomor kuitansi, atau penerimaan kas. `amount > 0` diperiksa per rincian.
- Tidak dihitung sebagai tagihan lunas, tagihan terutang, atau penerimaan kas. Rumah yang semua tagihannya Rp0 juga berstatus "Tidak ada tagihan".
- Meter yang belum diisi bukan Rp0. Kode #23 menyimpan `totalAmount = 0` untuk keduanya, jadi pembedanya adalah `finalMeter` yang kosong.
- Kode #23 dapat menandai tagihan Rp0 sebagai `Paid`. Data itu tidak diubah oleh migrasi, dan tampil sebagai "Tidak ada tagihan".

### Tanggal terima

```prisma
model Receipt {
  receivedOn String   // "YYYY-MM-DD" WIB, tanggal uang diterima; menggantikan paidAt
  createdAt  DateTime // waktu pencatatan, diisi server, tidak bisa dipilih
  bookedPeriod String  // bulan pembukuan: bulan receivedOn, atau bulan berjalan bila sudah ditutup
  lateReason String?   // wajib bila bookedPeriod berbeda dari bulan receivedOn
}

model ReceiptDateChange {
  id        String   @id @default(cuid())
  receiptId String
  oldDate   String
  newDate   String
  reason    String
  actorId   String
  actorName String
  createdAt DateTime @default(now())
}
```

- Server menolak tanggal yang tidak sah dan tanggal setelah hari ini menurut WIB. Tanggal di periode yang sudah ditutup ditolak bila `lateReason` kosong.
- Uang yang diterima pada periode tertutup tetapi baru dicatat sekarang tetap memakai tanggal terima yang sebenarnya. `lateReason` wajib diisi, dan kuitansinya dibukukan di bulan berjalan sebagai penerimaan terlambat.
- Perubahan tanggal adalah baris baru yang append-only, wajib beralasan, dan hanya boleh bila tanggal lama maupun baru berada di periode terbuka. Tanggal yang berlaku adalah `newDate` terakhir.
- Kuitansi menampilkan kedua waktu bila berbeda: "Diterima 29 Desember, dicatat 30 Desember oleh Rina Marlina".
- Nomor mengikuti urutan pencatatan. Nomor yang lebih besar bisa bertanggal lebih awal.

### Periode tertutup dan koreksi

```prisma
model CashPeriodClose {
  id        String   @id @default(cuid())
  rtId      String
  period    String   // "YYYY-MM", bulan tanggal terima
  actorId   String
  actorName String
  receiptCount Int      // salinan laporan saat ditutup, untuk memeriksa bahwa angkanya tetap
  cashTotal    Decimal
  createdAt DateTime @default(now())

  @@unique([rtId, period])
}

model ReceiptVoid {
  bookedPeriod String // periode yang menanggung koreksi
}
```

- "Ditutup" merujuk pada bulan uang diterima, bukan bulan tagihan. Tagihan Oktober yang dibayar Desember termasuk kas Desember.
- **Penutupan selalu manual dengan persetujuan dua akun (D-03, D-14, D-21).** Admin mengajukan Tutup Buku setelah melihat ringkasan dan akibatnya; Ketua RT menyetujui atau menolak melalui akun berbeda. Penolakan wajib beralasan. Tidak ada penutupan otomatis tiap tanggal 1. Bendahara tidak dapat mengajukan atau menyetujui.
- Pelaku pengajuan, pelaku persetujuan/penolakan, dan waktunya diisi server. Pemisahan pengaju dan penyetuju berlaku berdasarkan identitas akun, bukan sekadar nama peran.
- Hanya periode yang telah berakhir yang dapat ditutup. Periode ditutup berurutan, append-only, dan tidak dibuka lagi. Bulan berjalan tidak dapat ditutup. Kesalahan pada periode tertutup dikoreksi pada periode terbuka (D-02, D-14).
- Penutupan ditolak selama masih ada permintaan pembayaran yang belum selesai di transaksi lain. Kunci tulis SQLite menjamin urutannya.
- `ReceiptVoid.bookedPeriod` adalah `Receipt.bookedPeriod` bila masih terbuka, atau bulan berjalan bila sudah ditutup. Nilainya ditentukan server di dalam transaksi pembatalan.
- Kas bulan P = kuitansi dengan `bookedPeriod` P, dikurangi pembatalan dengan `bookedPeriod` P. Kuitansi yang dibatalkan setelah penutupan tetap dihitung di bulan asalnya.
- Laporan menampilkan koreksi sebagai baris sendiri dengan nomor kuitansi, bulan asal, dan alasan.
- Menutup, mencatat, membatalkan, dan mengubah tanggal memakai kunci tulis yang sama, supaya tidak ada pembayaran yang masuk ke bulan yang sedang ditutup.
- **Laporan tagihan tetap berubah.** Tagihan yang pembayarannya dibatalkan kembali terutang. Karena itu laporan tagihan harus menulis "keadaan per tanggal …", berbeda dari laporan kas yang tetap.

### Konsistensi

Mengganti daftar tiga angka di atas:

1. Tiap tagihan: `0 <= paidAmount <= totalAmount`, dan `paymentStat = Paid` tepat bila keduanya sama dan ada pembayaran yang berlaku.
2. Tiap tagihan: `paidAmount` sama dengan `PaymentEvent` `Paid` dikurangi `Voided`, untuk tagihan yang punya riwayat.
3. Tiap kuitansi: `total` sama dengan jumlah `PaymentEvent` `Paid` miliknya.
4. Tiap RT: jumlah kas semua bulan sama dengan jumlah kuitansi berlaku, ditambah pembayaran lama tanpa kuitansi.
5. Laporan kas bulan tertutup selalu sama dengan `receiptCount` dan `cashTotal` yang disimpan saat ditutup.

### Migrasi

- `paidAmount` ditambahkan dengan `ALTER TABLE`, lalu diisi `totalAmount` untuk tagihan yang sudah `Paid`. Pengisian ini turunan dari data yang ada dan tidak mengubah tarif atau nominal.
- Tidak ada bulan yang ditutup oleh migrasi. Pembayaran lama dibukukan menurut bulan `paidAt` WIB.

| Keadaan database | Kembali ke kode #23 |
|---|---|
| Migrasi sudah jalan, belum ada kuitansi | Aman |
| Sudah ada kuitansi, belum ada cicilan, belum ada tutup buku | Hanya dengan jeda pencatatan, karena #23 tidak memberi nomor |
| **Cicilan pertama sudah tercatat** | **Dilarang.** #23 tidak mengenal `paidAmount`, menagih nilai penuh, dan bisa menerima uang dua kali |
| Sudah ada periode yang ditutup | Dilarang. #23 bisa mengubah angka bulan yang sudah dilaporkan |

Setelah batas itu, pemulihan harus berupa perbaikan maju, atau pengembalian cadangan disertai rekonsiliasi kuitansi yang terbit sesudah cadangan dibuat. Batas ini perlu dijaga oleh kode: versi baru mencatat penanda di database, dan image lama tidak boleh dijalankan bila penanda itu ada. Karena #23 tidak bisa membaca penanda, pemeriksaannya ada di prosedur deploy, bukan di aplikasi.

### Tes tambahan

1. Cicilan sampai lunas, cicilan melebihi sisa, dan dua cicilan bersamaan pada sisa yang sama.
2. Batalkan cicilan pertama, tengah, dan terakhir. Status dan sisa benar pada tiap langkah.
3. Meter dan pengaturan ulang ditolak saat ada cicilan.
4. Tanggal besok, tanggal di periode tertutup, dan pergantian hari WIB saat server memakai UTC.
5. Balapan antara menutup periode dengan mencatat, membatalkan, dan mengubah tanggal.
6. Pembatalan lintas bulan: laporan bulan tertutup tidak berubah satu rupiah pun.
7. Lima syarat konsistensi setelah urutan acak cicil, batal, ubah tanggal, dan tutup.

## Status keputusan (2 Januari 2027)

Kedua butir yang sebelumnya terbuka telah diputuskan:

1. **Peran Tutup Buku.** D-03 dan D-14: Admin mengajukan; Ketua RT menyetujui atau menolak melalui akun berbeda dengan alasan wajib bila menolak; Bendahara tidak mengajukan atau menyetujui. Pemisahan berdasarkan identitas akun (D-21).
2. **Salah tutup buku.** D-14: periode yang telah ditutup tidak dapat dibuka kembali; kesalahan dikoreksi pada periode terbuka (D-02).

Status implementasi: **rencana (R2–R4), belum diimplementasikan.** Tidak ada migrasi atau perubahan kode pada R0–R1; jangan menganggap fitur kuitansi, cicilan, koreksi, atau Tutup Buku sudah tersedia.
