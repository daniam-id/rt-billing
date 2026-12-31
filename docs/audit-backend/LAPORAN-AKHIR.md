# Laporan akhir audit backend RT-Billing

**Rahasia. Jangan unggah ke repo publik, PR, issue, atau layanan luar selama celahnya belum ditutup.**

Tanggal: 2026-12-31. Sasaran: PR #23 (`997ca4c`) dan `origin/main` (`53a5528`). Semua uji berjalan pada salinan dengan SQLite baru. Tidak ada perubahan, merge, migrasi, atau deployment pada aplikasi.

`laporan.md` adalah laporan audit pertama. Berkas ini menggantikannya.

## 1. Gerbang penerimaan

Tiap gerbang berdiri sendiri. Lulus satu gerbang tidak menutupi kegagalan gerbang lain.

| Gerbang | Syarat lulus | Status | Alasan |
|---|---|---|---|
| Keamanan backend | 0 temuan Tinggi atau Sedang terbuka; semua tes keamanan lulus | **GAGAL** | T1, T2, T4 |
| Integritas finansial | Tidak ada jalan mencatat uang tanpa persetujuan atau menagih ganda; aturan uang yang disetujui ditegakkan server | **GAGAL** | T3, T6, N1, N2, N3, F0; kuitansi, cicilan, tanggal terima, dan Tutup Buku belum ada di backend |
| Kualitas fungsional | Tes bawaan lulus dan tahan beban pada konfigurasi rilis | **GAGAL** | 97/97 tes bawaan lulus, tetapi T1 gagal di bawah beban |
| Kualitas UI/UX (prototipe) | Skor ≥9, tidak ada aspek <8,5, diuji pengurus | **GAGAL** | 7,90; belum diuji pengurus |

Tes prototipe (146 sistem, 82 regresi, 15 aturan uang) lulus. Itu hanya membuktikan prototipe, **bukan** backend.

## 2. Bukti

| Uji | Hasil |
|---|---|
| Skrip verifikasi saya, #23 apa adanya (22 tes) | 6 lulus, **16 gagal** |
| Skrip yang sama, `main` (19 berlaku) | 4 lulus, **15 gagal** |
| #23 salinan dengan uji kelayakan T1, T2, T3 | 11 lulus, 11 gagal (sisanya belum ditambal) |
| Tes bawaan API, #23 apa adanya | 97/97 lulus |
| Uji ulang audit pertama | 17 skenario konkurensi: 14 lulus, 3 temuan; 8.128 permintaan |

Tiap tes menyatakan perilaku yang seharusnya, jadi "gagal" berarti cacat terbukti. Nilai aktualnya diperiksa (`hasil-ulang/`).

## 3. Temuan

Tingkat adalah usulan: kemungkinan terjadi × dampak. Keputusan ada pada pemilik.

| ID | Tingkat | #23 | main | Temuan | Bukti | Dampak |
|---|---|---|---|---|---|---|
| F0 | Kritis | sudah ditutup | **ada** | Bayar tidak memeriksa nominal yang dilihat dan tidak menulis riwayat | Petugas melihat Rp5.000, meter diubah, tercatat `200 Paid` | Uang tercatat beda dari yang diterima, tanpa jejak |
| T1 | Tinggi | ada | ada | Tulis bersamaan macet lalu 503 | 16 serentak: 4–5 berhasil. 64 serentak: 3–12. 1 CPU, 2 serentak: 1 gagal. `/health` sampai 55 detik | Layanan berhenti saat ramai. Uang tidak rusak: kejadian = jumlah 200 |
| T2 | Tinggi (laten) | ada | ada, termasuk bayar | 10 endpoint tulis tidak memeriksa peran | `ketua_rt` dan peran asing mendapat 200/201 | Akun non-admin bisa mengubah tarif, warga, menghapus periode. Belum ada API pembuat akun non-admin |
| T3 | Tinggi | ada | tidak berlaku (tanpa batal) | Permintaan bayar lama yang diulang sesudah batal mencatat lunas lagi | `[200, 3 kejadian]`, seharusnya `[409, 2]` | Buku menyatakan uang diterima padahal tidak |
| N3 | Sedang | ada | ada | Bulan susulan membuat pemakaian air ditagih ganda | Meter bergerak 30 m³, ditagih 50 m³ (`main`: 70) | Warga ditagih lebih. #23 memberi peringatan, tidak mencegah |
| N1 | Sedang | ada | ada | `a1`, ` A1`, `A1 ` diterima sebagai rumah baru di samping `A1` | `201, 201, 201` | Satu rumah bisa ditagih berkali-kali |
| N2 | Sedang | ada | ada | Atur ulang menghapus periode yang meternya sudah diisi | 2 tagihan beserta angka hilang | Catatan meter hilang tanpa jejak |
| T6 | Sedang | ada | ada | Tagihan Rp0 bisa dicatat lunas | `200`, satu kejadian bernilai 0 | Melanggar aturan yang sudah disetujui |
| T4 | Sedang | ada | ada | Akun tidak bisa dinonaktifkan | Kata sandi dikosongkan: token lama `200`, tautan pemulihan tetap terkirim | Pengurus yang diberhentikan tetap punya akses sampai 24 jam, dan bisa memulihkan |
| R1 | Rendah | ada | ada | Perintah atur ulang lama yang diulang menghapus periode yang dibuat ulang | terhapus 2 | Tagihan baru hilang |
| R2 | Rendah | ada | ada | Ubah tarif lama yang diulang menimpa tarif baru | tarif kembali ke lama | Tagihan berikutnya salah tarif |
| T5 | Rendah | ada | ada (tanpa `seen`) | Simpan meter tanpa `seen` menimpa | `200` | Web #23 selalu mengirim `seen` |
| N4 | Rendah | ada | ada | Orang tanpa masuk bisa mengganti nama RT dan pengurus pada akun yang belum aktif | nama berubah | Hanya bila pendaftaran dibuka (bawaan tertutup) |
| T7 | Rendah | ada | ada | JSON rusak dan body >1 MB dibalas 500 | `500, 500` | Galat klien tercatat sebagai galat server |

T3 saya naikkan dari Sedang (audit pertama) ke Tinggi karena mencatat uang yang tidak ada.
N1, N2, N3, N4, R1, R2 tidak ditemukan audit pertama.

## 4. Akar masalah

| Akar | Menjelaskan | Uraian |
|---|---|---|
| A. Akses data SQLite tidak dikonfigurasi | T1 | Prisma memakai beberapa koneksi, SQLite hanya satu penulis, dan tiap transaksi mengambil kunci tulis di awal. Satu koneksi menghilangkan gejala (terbukti). Bahwa penunggu kunci memblokir engine masih dugaan |
| B. Otorisasi bersifat pilihan per fungsi | T2 | Tiap service harus ingat memanggil pemeriksaan. Endpoint baru terbuka secara bawaan. Peran berupa teks bebas |
| C. Perintah tidak membawa versi keadaan yang dilihat | T3, T5, R1, R2 | Server tidak bisa membedakan niat baru dari permintaan lama. Batal aman karena memakai `expectedPaidAt`; bayar tidak punya padanannya |
| D. Aturan usaha hidup di prototipe dan dokumen, bukan di server | T6, N1, N2, N3 | Aturan Rp0 sudah disetujui tetapi tidak diterapkan. Aturan hapus periode dan bulan susulan belum diputuskan |
| E. Siklus hidup akun tidak punya status | T4, N4 | `passwordHash` kosong dipakai untuk "belum aktif" sekaligus satu-satunya cara "menonaktifkan" |
| F. Galat pembaca body tidak dipetakan | T7 | |

## 5. Mengapa tes sebelumnya tidak menangkapnya

| Celah | Penyebab |
|---|---|
| T1 | Tes konkurensi (`tests/workers.ts`) memakai 2 **proses** terpisah yang memanggil service langsung. Rilis memakai **satu** proses penerima banyak permintaan HTTP. Topologi itu tidak pernah diuji |
| T2 | Peran asing hanya diuji pada bayar dan batal. Tidak ada matriks seluruh route × peran. Tes isolasi hanya memakai admin |
| T3 | Uji ulang-bayar hanya selagi tagihan masih lunas. Pembatalan datang belakangan dan tes lama tidak diperbarui |
| T6 | `tests/ledger.test.ts` **mewajibkan** tagihan pemakaian nol bisa dibayar. Tesnya menjaga perilaku yang bertentangan dengan aturan |
| N1, N2, N3, R1, R2 | Tes ditulis per fitur dan per galat yang sudah terpikir, bukan dari invarian ("satu rumah satu kali", "air ditagih sekali") |
| T4 | Fitur nonaktif tidak ada, jadi tidak ada tesnya |
| Laporan saya sebelumnya | Ratusan tes yang saya laporkan hanya menguji prototipe. Soal peran hanya saya baca dari kode |

## 6. Audit per endpoint

Peran: hanya `markPaid` dan `voidPayment` yang memeriksa. Isolasi RT: `rtId` diambil dari database dan dipakai di query; diuji lintas RT dengan 0 kebocoran. "tes" = dieksekusi; "kode" = dibaca.

| Endpoint | Peran | Diulang | Serentak / transaksi |
|---|---|---|---|
| GET households, households/:id | tidak | baca | — |
| POST households | **tidak** | 409 bila persis sama; varian lolos (N1) | unik di database, 1 yang menang (tes) |
| PUT households/:id | **tidak** | menimpa (kode) | satu perintah |
| DELETE households/:id | **tidak** | 404 (kode) | ditahan bila ada tagihan (tes bawaan) |
| POST billing/initialize | **tidak** | 409 (tes) | transaksi berkunci (tes) |
| POST billing/complete | **tidak** | 0 baru (kode) | transaksi berkunci (tes) |
| DELETE billing/reset/:period | **tidak** | **menghapus lagi (R1, tes)** | transaksi berkunci; menolak bila ada riwayat bayar (tes) |
| PUT billing/meter/:id | **tidak** | 409 dengan `seen`; menimpa tanpa (tes) | transaksi berkunci (tes) |
| PUT billing/pay/:id | ya | aman selagi lunas; **mencatat lagi sesudah batal (T3, tes)** | transaksi berkunci; 1 kejadian (tes) |
| POST billing/void/:id | ya | 409 (tes) | transaksi berkunci; 1 kejadian (tes) |
| GET billing/events, records | tidak | baca | records membaca dua query tanpa transaksi (kode) |
| GET dashboard, dashboard/periods | tidak | baca | — |
| GET bill-types, rt | tidak | baca | — |
| POST bill-types | **tidak** | 409 nama sama (kode) | unik di database (kode) |
| PUT bill-types/:id | **tidak** | **menimpa (R2, tes)** | satu perintah |
| PUT rt | **tidak** | menimpa (kode) | transaksi |
| POST account/email | akun sendiri | tautan lama diganti (kode) | **tidak diuji** |
| GET health, auth/registration | publik | baca | — |
| POST auth/login | publik | tanpa perubahan data | — |
| POST auth/register | publik | **menimpa akun belum aktif (N4, tes)** | 1 RT untuk email sama (tes) |
| POST auth/forgot-password | publik | tautan lama diganti (kode) | transaksi berkunci (kode) |
| POST auth/password-link | publik | baca (kode) | **tidak diuji** |
| POST auth/set-password | publik | sekali pakai (tes) | 8 serentak, 1 berhasil (tes) |

## 7. Rencana perbaikan

Belum dikerjakan. Tiap tahap satu cabang kecil, di atas #23, dengan persetujuan terpisah.

### Tahap 0: pengaman sekarang, tanpa kode
- Jangan membuat akun non-admin.
- Biarkan `REGISTRATION_OPEN=false`.
- Jangan memakai `main` maupun #23 untuk uang RT sungguhan.

### Tahap 1: penghalang rilis, tanpa migrasi
| Perbaikan | Isi | Tes penerimaan |
|---|---|---|
| T1 | Satu koneksi SQLite, dipasang di `lib/prisma.ts` supaya ikut teruji | T1 16 dan 64; uji beban 1 dan 2 CPU; ukur di server sasaran |
| T3 | Bayar wajib membawa `expectedEvents`; `records` mengirim `paymentEventCount`; web dan adaptor demo ikut; 6 tes bawaan diperbarui | T3, KONS, IDEM batal |
| T2 | Tolak secara bawaan: selain baca dan akun sendiri, hanya `admin` | T2 dua peran; route baru tanpa probe membuat tes gagal |
| T6 | Tolak bayar Rp0; ubah tes bawaan yang mewajibkannya | T6 |
| T7 | Petakan 400 dan 413 | T7 |

Uji kelayakan T1, T2, T3 ada di `uji-kelayakan-T1-T2-T3.patch`. Hasil pada salinan: tes terkait lulus; tes bawaan 91/97, dan 97/97 bila field dibuat opsional, jadi 6 kegagalan hanya karena kontrak baru. **Belum** mencakup web, demo, atau pembaruan tes. Bukan patch siap pakai.

### Tahap 2: integritas, butuh keputusan pemilik
| Keputusan | Rekomendasi |
|---|---|
| Bolehkah periode yang meternya sudah diisi dihapus? | Tidak; hanya bulan terbaru yang belum disentuh |
| Bolehkah membuat bulan susulan? | Tolak bila bulan sesudahnya sudah punya meter |
| Bagaimana menyamakan nomor rumah? | Rapikan spasi dan huruf; periksa dulu duplikat di data nyata (hanya baca) |

Sesudah diputuskan: aturan di server, `seen` wajib, versi untuk tarif dan atur ulang (akar C). Tes: N1, N2, N3, R1, R2, T5.

### Tahap 3: peran dan akun, butuh 8 keputusan dan migrasi
Bendahara dan Ketua RT, data per peran (tanpa telepon untuk Ketua RT), status aktif akun, cabut sesi, N4. Tes: T2 bendahara, T4, N4, matriks peran penuh. Migrasi hanya setelah disetujui.

### Tahap 4: aturan uang yang belum ada
Kuitansi, cicilan, tanggal terima, koreksi lintas bulan, Tutup Buku. Tiap fitur masuk bersama tes invarian, konkurensi, dan ulang-permintaan.

### Agar tidak terulang
1. Suite ini masuk CI dan wajib lulus.
2. Satu tes mendaftar semua route; route tanpa probe peran gagal.
3. Tiap perintah yang mengubah data diuji: diulang, diulang sesudah keadaan berubah, dan serentak.
4. Uji beban pada satu proses dengan konfigurasi rilis.
5. Tes yang bertentangan dengan aturan yang disetujui diubah saat aturannya disetujui.

## 8. Menjalankan ulang

```bash
cd /home/dnm/programme/rt-billing-design/audit-backend/verifikasi
export TMPDIR=$PWD/../kerja/tmp; mkdir -p $TMPDIR
WORK=$PWD/../kerja bash jalankan.sh 23     # atau: main
BAWAAN=1 WORK=$PWD/../kerja bash jalankan.sh 23
```

## 9. Batas bukti

- Lulus berarti cacat tidak muncul pada urutan yang terjadi, bukan mustahil terjadi.
- Satu mesin, 12 CPU, database kecil, tanpa proxy, Docker, atau jaringan. "1 CPU" memakai `taskset`.
- Belum diuji: `account/email`, `password-link`, batas laju, pengiriman email, web di browser, image Docker, disk penuh, backup dan pemulihan, migrasi data lama.
- Audit tarif data produksi belum dijalankan.
