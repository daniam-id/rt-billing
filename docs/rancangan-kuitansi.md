# Rancangan pembayaran kolektif dan nomor kuitansi

Status: prinsip disetujui pemilik pada 30 Desember 2026, belum diimplementasikan. Bergantung pada PR #23 (`PaymentEvent`, pembatalan beralasan).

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
| Otorisasi | Peran `admin` dan `rtId` dari database | Tes isolasi antar-RT |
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

## Keputusan pemilik

1. Nomor kuitansi berurutan terus per RT, tanpa mulai lagi tiap tahun.
2. Satu kuitansi boleh memuat beberapa jenis iuran dan tunggakan lintas periode.
3. Setiap pembayaran punya rincian alokasi nominal per tagihan.
4. Pembatalan tidak menghapus riwayat, dan nomor batal tidak dipakai ulang.

## Yang masih terbuka

Rancangan ini mengartikan "bayar sebagian" sebagai melunasi beberapa tagihan dari satu rumah. Tiap tagihan tetap dibayar penuh. Mencicil satu tagihan, misalnya Rp30.000 dari Rp50.000, memerlukan status dan sisa per tagihan, serta mengubah KPI, pembatalan, dan pengaturan ulang periode. Itu perlu keputusan terpisah sebelum implementasi.
