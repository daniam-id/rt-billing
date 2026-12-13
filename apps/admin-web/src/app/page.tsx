import type { Metadata } from 'next';
import Link from 'next/link';
import { HeroSection } from '@/components/landing/HeroSection';
import { PreviewSection } from '@/components/landing/PreviewSection';
import { FeaturesSection } from '@/components/landing/FeaturesSection';
import { TrustSection } from '@/components/landing/TrustSection';
import { ClosingSection } from '@/components/landing/ClosingSection';
import { MonthlyRegister } from '@/components/landing/MonthlyRegister';
import { ArrowRight } from '@/components/landing/shared';

const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

export const metadata: Metadata = isDemo ? {
  title: 'Rekap iuran dan PDAM | RT-Billing',
  description: 'Contoh rekap bulanan untuk pengurus RT. Lihat iuran tetap, pemakaian air, dan pembayaran per rumah.',
} : {};

export default function LandingPage() {
  if (!isDemo) {
    return (
      <main className="min-h-screen bg-canvas antialiased">
        <HeroSection />
        <PreviewSection />
        <FeaturesSection />
        <TrustSection />
        <ClosingSection />
      </main>
    );
  }

  return (
    <div lang="id" className="mx-auto max-w-7xl px-4 pb-8 text-[0.875rem] selection:bg-text-primary selection:text-white [container-type:inline-size] sm:px-8 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-4 sm:py-5">
        <span className="text-xl font-bold tracking-[-0.04em] sm:text-2xl">RT-Billing</span>
        <nav aria-label="Akses admin">
          <Link
            href="/login/"
            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md bg-brand px-3 py-3 text-center font-semibold leading-5 text-white underline-offset-4 hover:bg-brand-hover hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-text-primary active:bg-blue-900 active:underline active:decoration-double motion-safe:transition-colors motion-safe:duration-150 sm:gap-4 sm:px-5 sm:text-[1rem]"
          >
            Buka demo admin <ArrowRight className="h-5 w-5 shrink-0" />
          </Link>
        </nav>
      </header>

      <main>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-6 sm:pb-8 sm:pt-12">
          <h1 className="text-balance text-[clamp(1.875rem,8.5cqi,4.5rem)] font-bold leading-[1.08] tracking-[-0.04em]">
            Rekap iuran RT
          </h1>
          <time dateTime="2026-06" className="text-lg font-medium tracking-tight text-text-secondary sm:text-3xl lg:text-4xl">
            Juni 2026
          </time>
        </div>
        <MonthlyRegister />
      </main>

      <footer className="grid gap-x-8 gap-y-2 pt-6 leading-6 text-text-secondary md:pt-8 lg:text-[1rem] [@container(min-width:43rem)]:grid-cols-[40%_1fr] [@container(min-width:56rem)]:gap-x-12">
        <p className="font-semibold text-text-primary">Coba hitung tagihan <span className="whitespace-nowrap">B-01</span></p>
        <div className="max-w-prose space-y-1">
          <p>
            Masuk dengan nama pengguna dan kata sandi rekaan. Pilih periode{' '}
            <strong className="whitespace-nowrap font-semibold text-text-primary">2026-06</strong> dan cari{' '}
            <span className="whitespace-nowrap">B-01</span>. Isi meter akhir dengan 222, lalu pilih{' '}
            <strong lang="en" className="whitespace-nowrap font-semibold text-text-primary">Save meters</strong>.
          </p>
          <p>Perubahan tetap tersimpan di peramban ini setelah Anda keluar.</p>
        </div>
      </footer>
    </div>
  );
}
