# Visi: saldo kas dan pengeluaran

Status: disetujui sebagai visi jangka panjang pada 30 Desember 2026. **Tidak dikerjakan dalam P2 atau P3.**

## Kebutuhan

Rapat warga menanyakan berapa uang yang dipegang RT, bukan hanya berapa iuran yang masuk. Pengurus perlu menunjukkan:

- Saldo awal, uang masuk, pengeluaran, koreksi, dan saldo akhir per bulan.
- Tiap pengeluaran dengan tanggal, keperluan, nominal, pencatat, dan bukti.
- Pembatalan pengeluaran dengan alasan, tanpa menghapus catatannya.

## Implikasi arsitektur

| Bagian | Implikasi |
|---|---|
| Data | `CashAccount` (tunai, rekening bank), `CashExpense`, `CashExpenseVoid`, dan `OpeningBalance` per RT. Semua catatan uang append-only seperti `PaymentEvent`. |
| Uang masuk | Tetap berasal dari `Receipt`. Tidak ada salinan kedua. |
| Penutupan | Memakai `CashPeriodClose` yang sama dengan [rancangan kuitansi](rancangan-kuitansi.md). Tabel itu perlu ada lebih dahulu. |
| Saldo | Dihitung dari catatan, bukan disimpan. Bila kelak disimpan, harus ada pemeriksaan rekonsiliasi. |
| Otorisasi | Perlu keputusan apakah pencatat boleh menyetujui pengeluarannya sendiri. |
| Bukti | Foto nota berisi data pribadi. Perlu tempat simpan, batas ukuran, hak akses, dan masa simpan. |
| Data lama | Uang masuk sebelum fitur ada tidak lengkap. Saldo awal harus dimasukkan pengurus dengan tanggal mulai, bukan dihitung mundur. |

## Yang dijaga oleh P2 dan P3

- Laporan uang masuk diberi nama "Uang masuk", bukan "Saldo".
- Tidak ada layar, tabel, atau API pengeluaran.
- Bulan kas ditentukan oleh tanggal terima, sehingga pengeluaran kelak bisa memakai aturan yang sama.

## Keputusan sebelum dikerjakan

1. Satu kas atau beberapa, misalnya tunai dan bank.
2. Apakah dana tertentu, misalnya dana sosial, dipisahkan saldonya.
3. Siapa yang boleh mencatat, menyetujui, dan membatalkan pengeluaran.
4. Apakah bukti foto wajib.
