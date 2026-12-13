---
name: RT-Billing | Pembuka demo
description: Risalah Warga, lembar rekap bulanan satu rumah di rute /.
colors:
  brand: "#2563EB"
  brand-hover: "#1D4ED8"
  brand-active: "#1E3A8A"
  canvas: "#FFFFFF"
  surface: "#F8FAFC"
  border: "#E2E8F0"
  text-primary: "#0F172A"
  text-secondary: "#475569"
typography:
  display:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "clamp(1.875rem, 5vw, 4.5rem)"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.04em"
  period:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 500
    lineHeight: "2rem"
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
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: "1.25rem"
  balance:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: "2rem"
    letterSpacing: "-0.025em"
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
    padding: "0.75rem 1rem"
  button-primary-hover:
    backgroundColor: "{colors.brand-hover}"
  button-primary-active:
    backgroundColor: "{colors.brand-active}"
  register-heading:
    textColor: "{colors.text-primary}"
    typography: "{typography.display}"
  house-index:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-primary}"
    padding: "1.25rem 1rem"
  charge-row:
    padding: "1rem 0"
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
- Garis buku memisahkan baris.
- Nominal sejajar di kanan.
- Satu tombol biru membuka akses admin.

## Colors

**Aturan satu pintu.** Gunakan biru hanya untuk akses admin. Biru menggelap saat penunjuk berada di atas tombol dan saat tombol ditekan.

Kertas putih menampung rincian. Abu-abu muda menandai indeks rumah dan garis pemisah. Tinta gelap menonjolkan angka dan status “Lunas”. Tinta abu-abu menandai periode, keterangan dan “Belum dibayar”.

## Typography

Pertahankan Inter (`--font-inter`) pada semua ukuran. Judul rekap menyesuaikan lebar layar. Pada layar lebar, periode mencapai 48 px, nama iuran 20 px, nominal 24 px dan rincian 16 px. Sisa tagihan membesar dari 24 ke 36 lalu 48 px mengikuti lebar wadah.

**Aturan angka sejajar.** Gunakan angka tabular untuk meter dan rupiah. Ratakan nominal ke kanan dan tampilkan rupiah tanpa desimal sesuai format `id-ID`.

## Layout

Pusatkan halaman (maksimum 72 rem). Ruang tepi naik dari 16 ke 32 lalu 48 px pada lebar layar 640 dan 1024 px. Nama produk dan tombol, serta judul dan bulan, boleh turun baris saat ruang menyempit.

- Mulai lebar wadah 16 rem, letakkan status di bawah nominal. Mulai 35 rem, pindahkan status ke kolom tengah.
- Di bawah 43 rem, letakkan indeks rumah di atas rincian. Mulai 43 rem, indeks menempati 28% di kiri. Jarak ke rincian bertambah dari 28 ke 40 px pada 56 rem.

## Elevation & Depth

Lembar datar tanpa bayangan. Garis gelap 2 px membatasi bagian atas dan bawah. Garis 1 px berwarna muda memisahkan baris, sedangkan garis gelap membuka bagian total.

## Shapes

Sudut lembar dan indeks tetap siku. Hanya tombol akses yang bersudut membulat (6 px).

## Components

- **Buka demo admin** mengarah ke `/login/`. Tinggi minimum 44 px. Gunakan garis bawah saat disorot, garis ganda saat ditekan dan kontur fokus gelap 2 px berjarak 4 px. Aktifkan transisi warna 150 milidetik hanya jika pengguna mengizinkan gerakan.
- **Indeks rumah** memasangkan kode rumah dengan “Data simulasi” serta bacaan awal, akhir dan pemakaian PDAM dalam m³.
- **Rincian** memperlihatkan iuran tetap atau perhitungan air. Kurangi total dengan pembayaran tercatat, lalu cetak sisa lebih besar. Catatan “Mencoba demo” hanya muncul dalam demo.

## Do's and Don'ts

- **Pertahankan** keterbacaan mulai lebar 320 px, kontras WCAG AA dan fokus papan ketik saat tampilan diperbesar.
- **Jangan** gunakan ungu, bayangan atau kartu promosi pada pembuka.
- **Jangan** ganti teks status dengan warna saja.
