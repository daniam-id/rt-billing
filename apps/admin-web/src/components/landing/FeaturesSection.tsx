'use client';

import Link from 'next/link';
import { CheckItem, SectionHeading } from './shared';
import { IconArrowRight, IconDroplet, IconLock, IconReceipt } from '@/components/icons';

const steps = [
  {
    title: 'Daftarkan RT dan warga',
    body: 'Buat akun pengurus, isi nama RT, lalu tambahkan rumah yang aktif. Setiap RT memiliki data yang terpisah.',
  },
  {
    title: 'Atur tarif iuran',
    body: 'Tetapkan tarif tetap atau tarif per meter, lalu aktifkan jenis iuran yang dipakai warga.',
  },
  {
    title: 'Buat tagihan dan catat pembayaran',
    body: 'Inisialisasi periode, isi meter air, tandai pembayaran, dan pantau rasio koleksi.',
  },
];

export function FeaturesSection() {
  return (
    <>
      <section id="fitur" className="scroll-mt-16 border-b border-border bg-canvas py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <SectionHeading
            title="Semua iuran warga dalam satu alur"
            subtitle="Dari tarif, meter air, sampai pembayaran — semuanya tercatat di satu tempat dan bisa ditelusuri kembali."
          />

          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            <article className="rounded-xl border border-border bg-canvas p-6 sm:p-8 lg:col-span-2">
              <div className="flex gap-4 sm:gap-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-brand-border bg-brand-soft text-brand">
                  <IconDroplet className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-xl font-semibold tracking-tight text-text-primary">Tagihan air per meter</h3>
                  <p className="mt-2 max-w-xl text-pretty text-sm leading-relaxed text-text-secondary">
                    Catat meter awal dan akhir setiap periode. Sistem menghitung selisihnya dikali tarif per meter kubik
                    yang tersimpan untuk tagihan tersebut.
                  </p>
                  <div className="mt-6 grid gap-2 rounded-lg bg-surface p-4 text-sm sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
                    <div>
                      <p className="text-xs text-text-muted">Meter awal</p>
                      <p className="font-mono font-medium text-text-primary">120 m³</p>
                    </div>
                    <span className="hidden text-text-muted sm:block" aria-hidden="true">
                      →
                    </span>
                    <div>
                      <p className="text-xs text-text-muted">Meter akhir</p>
                      <p className="font-mono font-medium text-text-primary">145 m³</p>
                    </div>
                    <span className="hidden text-text-muted sm:block" aria-hidden="true">
                      ×
                    </span>
                    <div>
                      <p className="text-xs text-text-muted">Tarif Rp 3.500,00/m³</p>
                      <p className="font-mono font-semibold text-text-primary">Rp 87.500,00</p>
                    </div>
                  </div>
                  <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
                    <CheckItem>Meter awal dan akhir tersimpan per tagihan</CheckItem>
                    <CheckItem>Tarif per periode terkunci saat tagihan dibuat</CheckItem>
                    <CheckItem>Pratinjau jumlah sebelum disimpan</CheckItem>
                    <CheckItem>Tagihan lunas tidak bisa diubah</CheckItem>
                  </ul>
                </div>
              </div>
            </article>

            <div className="grid gap-4">
              <article className="rounded-xl border border-border bg-canvas p-6">
                <div className="flex gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-success-border bg-success-soft text-success">
                    <IconReceipt className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-semibold tracking-tight text-text-primary">Iuran tetap</h3>
                    <p className="mt-2 text-pretty text-sm leading-relaxed text-text-secondary">
                      Iuran keamanan, kebersihan, atau iuran lain dengan tarif tetap per warga. Aktifkan hanya jenis yang
                      dipakai.
                    </p>
                    <div className="mt-4 rounded-lg bg-surface px-3.5 py-3 text-sm">
                      <p className="font-mono text-text-primary">Rp 50.000,00 + Rp 25.000,00</p>
                      <p className="mt-0.5 text-xs text-text-secondary">= Rp 75.000,00 / warga / bulan</p>
                    </div>
                  </div>
                </div>
              </article>

              <article className="rounded-xl border border-border bg-canvas p-6">
                <div className="flex gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-text-secondary">
                    <IconLock className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-semibold tracking-tight text-text-primary">Buku besar terkunci</h3>
                    <p className="mt-2 text-pretty text-sm leading-relaxed text-text-secondary">
                      Setiap pembayaran tercatat dengan waktu. Periode yang sudah memiliki pembayaran tidak bisa di-reset.
                    </p>
                    <ul className="mt-4 space-y-2">
                      <CheckItem>Riwayat tarif tetap tersimpan</CheckItem>
                      <CheckItem>Reset hanya untuk periode belum dibayar</CheckItem>
                    </ul>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>

      <section id="cara-kerja" className="scroll-mt-16 border-b border-border bg-surface py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <SectionHeading
            title="Tiga langkah untuk tagihan pertama"
            subtitle="Dari pendaftaran sampai laporan pembayaran — semua dalam satu alur."
          />
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {steps.map(({ title, body }, i) => (
              <li key={title}>
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-border bg-brand-soft text-sm font-semibold text-brand">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-base font-semibold text-text-primary">{title}</h3>
                <p className="mt-2 max-w-sm text-pretty text-sm leading-relaxed text-text-secondary">{body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10">
            <Link
              href="/daftar/"
              className="group inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand hover:underline"
            >
              Daftarkan RT Anda
              <IconArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
