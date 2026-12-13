import type { Metadata } from 'next';
import Link from 'next/link';
import { HeroSection } from '@/components/landing/HeroSection';
import { PreviewSection } from '@/components/landing/PreviewSection';
import { FeaturesSection } from '@/components/landing/FeaturesSection';
import { TrustSection } from '@/components/landing/TrustSection';
import { ClosingSection } from '@/components/landing/ClosingSection';
import { MonthlyRegister } from '@/components/landing/MonthlyRegister';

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
    <div lang="id" className="mx-auto max-w-6xl px-4 pb-10 text-[0.875rem] selection:bg-text-primary selection:text-white [container-type:inline-size] sm:px-8 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-4 sm:py-6">
        <span className="text-xl font-bold tracking-tight sm:text-2xl">RT-Billing</span>
        <nav aria-label="Akses admin">
          <Link
            href="/login/"
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-md bg-brand px-4 py-3 text-center font-semibold leading-5 text-white underline-offset-4 hover:bg-brand-hover hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-text-primary active:bg-blue-900 active:underline active:decoration-double motion-safe:transition-colors motion-safe:duration-150 sm:px-6 sm:text-[1rem]"
          >
            Buka demo admin
          </Link>
        </nav>
      </header>

      <main>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 pb-6 pt-8 sm:pb-9 sm:pt-14">
          <h1 className="text-balance text-[clamp(1.875rem,5vw,4.5rem)] font-bold leading-[1.08] tracking-[-0.04em]">
            Rekap iuran RT
          </h1>
          <time dateTime="2026-06" className="text-2xl font-medium tracking-tight text-text-secondary sm:text-4xl lg:text-5xl">
            Juni 2026
          </time>
        </div>
        <MonthlyRegister />
      </main>

      <footer className="grid gap-y-2 pt-6 leading-6 text-text-secondary md:pt-8 lg:text-[1rem] [@container(min-width:43rem)]:grid-cols-[28%_1fr]">
        <p className="font-semibold text-text-primary">Mencoba demo</p>
        <p className="max-w-prose [@container(min-width:43rem)]:ml-7 [@container(min-width:56rem)]:ml-10">
          Isi nama pengguna dan kata sandi dengan data rekaan. Perubahan di demo tetap tersimpan di peramban ini setelah Anda keluar.
        </p>
      </footer>
    </div>
  );
}
