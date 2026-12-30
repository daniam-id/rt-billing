# Rencana peningkatan kualitas RT-Billing

Status: menunggu persetujuan. P1, P2, dan P3 belum dikerjakan.
Dasar: tinjauan independen 30 Desember 2026 terhadap branch `feat/p0-ui-indonesia`, skor rata-rata 6,4/10.

## Target

- Rata-rata minimal 9/10 dan tidak ada aspek di bawah 8,5.
- Tidak ada P0 atau P1 terbuka.
- Skor diberikan peninjau yang tidak ikut mengerjakan, dari aplikasi yang berjalan dengan API asli.

| Aspek | Skor awal | Pengungkit utama |
|---|---|---|
| Identitas visual dan kesan premium | 6,5 | P3.1 |
| Hierarki visual dan tipografi | 6,5 | P2.4, P3.1, P3.3 |
| Tata letak, kepadatan, konsistensi | 6 | P1.1, P3.3 |
| Navigasi dan alur | 5 | P1.1 sampai P1.6 |
| Animasi dan interaksi mikro | 7 | P1.3, P3.4 |
| Responsivitas | 6,5 | P1.6, P2.3, P3.5 |
| Kematangan sistem desain | 7 | P2.4, P3.2 |
| Detail dan penyempurnaan | 6 | P2 |
| Bebas pola AI | 7 | P3.1, P3.6 |

## P1: alur kerja pengurus

| No. | Masalah | Perbaikan | Selesai jika |
|---|---|---|---|
| P1.1 | 267 tagihan menjadi halaman setinggi sekitar 57.800 px di ponsel | Daftar rumah ringkas dengan total dan status; tagihan dibuka per rumah. Filter awal "Belum lunas" | 90 rumah dapat dicari dan dibayar tanpa gulir panjang |
| P1.2 | Meter diketik ulang tiap bulan, dan isian hilang saat memfilter | Meter awal terisi dari meter akhir bulan sebelumnya. Mode "Catat meter" per rumah dengan Enter untuk simpan dan lanjut. Isian belum tersimpan dipertahankan | Meter 90 rumah dicatat berurutan tanpa menyalin angka lama |
| P1.3 | Setelah bayar, baris hilang tanpa tanda, dan fokus kembali ke awal halaman | Notifikasi tetap di layar yang menyebut rumah dan nominal; fokus pindah ke tagihan berikutnya | Hasil bayar terlihat pada semua filter dan terbaca pembaca layar |
| P1.4 | Warga baru tidak dapat ditagih pada periode yang sudah dibuat | Aksi "Tambahkan warga yang belum ditagih" untuk periode berjalan | Tagihan lama dan lunas tidak berubah |
| P1.5 | Salah menandai lunas tidak dapat dikoreksi | "Batalkan pembayaran" dengan alasan, disertai catatan siapa dan kapan | Riwayat koreksi tersimpan di API |
| P1.6 | Daftar Warga tanpa pencarian; Ubah dan Hapus keluar layar di 1024 px | Pencarian, filter status, dan kolom yang menyesuaikan lebar | Semua aksi terlihat di 320 sampai 1440 px |
| P1.7 | Rumah terurut A-12, A-27, A-3 | Urutan alami: A-3, A-12, A-27 | Berlaku di semua daftar |
| P1.8 | Tombol "Ubah", "Hapus", "Tandai lunas" tidak menyebut rumah bagi pembaca layar | Nama aksesibel memuat nomor rumah dan jenis iuran | Setiap tombol bernama unik |

P1.2, P1.4, P1.5, dan P1.7 mengubah backend. P1.5 memerlukan migrasi database.

## P2: ketelitian

1. **Status meter.** Tagihan air tanpa meter tampil "Meter belum diisi", bukan Rp 0.
2. **Pesan kesalahan.** Sebutkan sebab dan langkah yang benar untuk hapus warga, nomor rumah ganda, dan meter. Hapus error begitu nilainya benar.
3. **Tata letak.** Rapikan label meter di desktop, kontrol dashboard di 768 px, batas antarkartu rumah, dan nomor telepon di ponsel.
4. **Format dan font.** Satu format rupiah tanpa `,00` bila bulat, periode "Desember 2026", dan font angka yang dibundel.
5. **Formulir warga.** Fokus pindah ke kolom pertama yang salah.
6. **Navigasi.** Periode dan filter tersimpan di URL.
7. **Tes.** Stabilkan dua tes smooth scroll landing yang sudah gagal di `main`.

## P3: karakter dan kematangan

### P3.1 Arah desain
Usulan: **buku kas RT**. Bahan visualnya berasal dari benda yang dikenal pengurus: buku iuran, kartu warga, plat nomor rumah, dan angka meter air.

- Plat nomor rumah menjadi tanda pengenal di daftar, dialog, kuitansi, dan landing.
- Warna merek yang lebih khas daripada biru bawaan Tailwind, diuji kontrasnya.
- Angka menjadi elemen visual utama, dengan font angka yang dipilih khusus.
- Tiga arah dibuat sebagai mockup layar asli. Anda memilih satu sebelum kode diubah.

### P3.2 Sistem desain
- Token berdasarkan peran untuk teks, jarak, radius, dan gerak; tanpa nilai lepas di komponen.
- Satu komponen untuk plat rumah, nominal, status, notifikasi, dan baris tagihan.
- Halaman galeri komponen dengan semua state, dibandingkan otomatis lewat screenshot.

### P3.3 Hierarki dan kepadatan
- Dashboard menjawab tiga hal: berapa terkumpul, siapa belum bayar, dan apa langkah berikutnya.
- Satu aksi utama per layar. "Tandai lunas" pada baris menjadi tombol sekunder.
- Desktop padat untuk rekap; ponsel ringkas untuk keliling dari rumah ke rumah.

### P3.4 Interaksi
- Perubahan status, total, dan daftar bergerak sebagai satu kejadian saat pembayaran tercatat.
- Durasi dan easing seragam dari token, dapat dibatalkan, dan mengikuti reduced motion.

### P3.5 Desktop dan ponsel
- Uji di perangkat Android dan iPhone nyata, zoom 200%, dan pembaca layar.
- State kosong, memuat, gagal, dan sesi berakhir dirancang untuk setiap halaman.

### P3.6 Pembersihan pola generik
- Ganti nomor hias 01/02/03, kartu seragam, dan ilustrasi umum dengan isi produk yang nyata.
- Landing memakai tangkapan layar aplikasi asli.
- Lengkapi identitas pengelola, kontak bantuan, dan kebijakan privasi. Isinya harus dari Anda.

### P3.7 Kebutuhan pengurus
Ide yang perlu divalidasi dengan 3 sampai 5 pengurus sebelum dibangun: kuitansi yang dapat dibagikan ke WhatsApp, rekap bulanan siap cetak, dan daftar penunggak untuk rapat warga.

## Urutan dan gerbang

1. **P1**, lalu tinjauan independen. Lanjut hanya jika tidak ada P0 atau P1 terbuka.
2. **P3.1**, mockup tiga arah, lalu pilihan Anda. Dikerjakan sebelum P2 supaya detail visual tidak dikerjakan dua kali.
3. **P2 dan P3.2 sampai P3.6** memakai arah terpilih.
4. **Tinjauan akhir** oleh peninjau baru. Jika ada aspek di bawah 8,5, temuannya dikerjakan dan ditinjau ulang.

Setiap tahap memakai branch sendiri, tes regresi, dan verifikasi transaksi pada API asli.

## Skill per tahap

Semua sudah dipastikan terpasang, kecuali `viewport-audit` yang dibaca dari `~/.capy`.

| Tahap | Skill |
|---|---|
| P1 | `better-interface`, `better-accessibility`, `better-writing`, `better-layout` |
| P2 | `better-ui`, `better-typography`, `better-layout`, `better-writing` |
| P3 | `better-colors`, `better-typography`, `better-motion`, `better-ui`, `component-canvas` |
| Tinjauan | `better-interface`, `viewport-audit` |

## Risiko

- Skor 9 berarti layak bersanding dengan Linear, Vercel, atau Stripe. Rencana ini menargetkannya, tetapi tidak dapat menjaminnya sebelum ditinjau.
- P1.5 mengubah aturan "tagihan lunas terkunci" yang tertulis di landing dan API. Teksnya harus ikut berubah.
- Perbaikan viewport yang belum di-commit di folder utama dibuat dari kode lama, jadi perlu dibandingkan satu per satu, bukan digabung langsung.
