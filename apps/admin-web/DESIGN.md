---
name: RT-Billing | Pembuka demo
description: Risalah Warga, lembar rekap bulanan satu rumah di rute /.
colors:
  brand: "#2563EB"
  brand-hover: "#1D4ED8"
  brand-active: "#1E3A8A"
  canvas: "#FFFFFF"
  meter: "#60A5FA"
  meter-label: "#BFDBFE"
  paid: "#047857"
  border: "#E2E8F0"
  text-primary: "#0F172A"
  text-secondary: "#475569"
typography:
  display:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "clamp(1.875rem, 8.5cqi, 4.5rem)"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.04em"
  period:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 500
    lineHeight: "1.75rem"
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: "1.5rem"
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  body-wide:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: "1.25rem"
  balance:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "clamp(1.5rem, 8.5cqi, 3.75rem)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.04em"
rounded:
  md: "0.375rem"
spacing:
  sm: "0.5rem"
  md: "1rem"
  lg: "1.5rem"
  xl: "2rem"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.canvas}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0.75rem"
  button-primary-hover:
    backgroundColor: "{colors.brand-hover}"
  button-primary-active:
    backgroundColor: "{colors.brand-active}"
  register-heading:
    textColor: "{colors.text-primary}"
    typography: "{typography.display}"
  house-index:
    backgroundColor: "{colors.text-primary}"
    textColor: "{colors.canvas}"
    padding: "1rem"
  charge-row:
    padding: "0.625rem 0"
    textColor: "{colors.text-primary}"
  balance-amount:
    textColor: "{colors.text-primary}"
    typography: "{typography.balance}"
---

# RT-Billing | Pembuka demo

## Overview

**Creative North Star: "Risalah Warga"**

Panduan ini hanya berlaku untuk pembuka demo (`/`, `NEXT_PUBLIC_DEMO_MODE=true`). Halaman ini mempertahankan identitas visual dasbor RT-Billing.

Dalam satu lembar terang, bendahara dapat mencocokkan meter, iuran dan pembayaran satu rumah hingga menemukan sisa tagihan.

**Ciri utama**
- Skala meter menghubungkan dua bacaan air dengan baris PDAM pertama.
- Nominal sejajar di kanan.
- Satu tombol biru membuka akses admin.

## Colors

**Aturan satu pintu.** Hanya akses admin memakai bidang biru penuh. Biru menggelap saat penunjuk berada di atas tombol dan saat tombol ditekan.

Kertas putih menampung rincian. Tinta gelap membingkai skala biru muda agar angka putih terbaca. Tanda centang hijau mendampingi teks “Lunas” sesuai makna warna pembayaran pada dasbor. Abu-abu menandai periode, keterangan dan “Belum dibayar”.

## Typography

Inter (`--font-inter`) menyambungkan identitas pembuka dengan dasbor. Judul mencapai 72 px, periode 36 px, nama iuran 20 px dan nominal 24 px. Pada layar lebar, tombol, keterangan, subtotal dan petunjuk memakai 16 px supaya tetap terbaca di samping angka besar. Pemakaian mencapai 96 px dan sisa tagihan 60 px.

**Aturan angka sejajar.** Gunakan angka tabular untuk meter dan rupiah. Ratakan nominal ke kanan dan tampilkan rupiah tanpa desimal sesuai format `id-ID`.

## Layout

Pusatkan halaman (maksimum 80 rem). Ruang tepi naik dari 16 ke 32 lalu 48 px pada lebar layar 640 dan 1024 px. Nama produk dan tombol, serta judul dan bulan, boleh turun baris saat ruang menyempit.

- Mulai lebar wadah 16 rem, letakkan status di bawah nominal. Mulai 56 rem, pindahkan status ke kolom tengah.
- Di bawah 43 rem, letakkan indeks rumah di atas rincian. Mulai 43 rem, indeks menempati 40% di kiri. Jarak ke rincian bertambah dari 32 ke 48 px pada 56 rem.

## Elevation & Depth

Lembar datar tanpa bayangan. Garis gelap 2 px menutup rekap. Garis tipis memisahkan baris, sedangkan garis putus-putus membedakan sisa dari subtotal.

## Shapes

Sudut lembar dan indeks tetap siku. Hanya tombol akses yang bersudut membulat (6 px).

## Components

- **Buka demo admin** mengarah ke `/login/`. Tinggi minimum 44 px. Gunakan garis bawah saat disorot, garis ganda saat ditekan dan kontur fokus gelap 2 px berjarak 4 px. Aktifkan transisi warna 150 milidetik hanya jika pengguna mengizinkan gerakan.
- **Indeks rumah** memasangkan kode rumah dengan “Data simulasi”. Dua ujung skala menunjukkan bacaan awal dan akhir. Setiap selang garis panjang menunjukkan satu m³ pemakaian. Di bawah 14 rem ruang meter, sembunyikan busur dan pertahankan ketiga angka dalam teks.
- **Rincian** menempatkan perhitungan air sebelum kedua iuran tetap supaya pengunjung dapat langsung mencocokkan meter dan tagihan. Kurangi total dengan pembayaran tercatat, lalu cetak sisa lebih besar. Petunjuk di bawahnya menjelaskan cara mengulang contoh B-01.

## Do's and Don'ts

- **Pertahankan** keterbacaan mulai lebar 320 px, kontras WCAG AA dan fokus papan ketik saat tampilan diperbesar.
- **Jangan** gunakan ungu, bayangan atau kartu promosi pada pembuka.
- **Jangan** ganti teks status dengan warna saja.
