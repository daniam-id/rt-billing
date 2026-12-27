import type { Metadata } from 'next';
import { HeroSection, SiteHeader } from '@/components/landing/HeroSection';
import { PreviewSection } from '@/components/landing/PreviewSection';
import { DashboardPreviewSection } from '@/components/landing/DashboardPreviewSection';
import { DataRulesSection } from '@/components/landing/DataRulesSection';
import { FaqSection } from '@/components/landing/FaqSection';
import { ClosingSection } from '@/components/landing/ClosingSection';

const title = 'RT-Billing | Buku iuran dan pembayaran warga';
const description = 'Kelola iuran bulanan RT, hitung pemakaian air dari angka meter, dan periksa pembayaran setiap rumah.';
const site = process.env.NEXT_PUBLIC_SITE_URL;
const images = site ? [`${site}/buku-iuran.png`] : [];

export const metadata: Metadata = {
  title: { absolute: title }, description,
  ...(process.env.PUBLIC_INDEX_ENABLED === 'true' && {
    robots: { index: true, follow: true },
    alternates: { canonical: `${site}/` },
  }),
  openGraph: { title, description, images, type: 'website', locale: 'id_ID', siteName: 'RT-Billing' },
  twitter: { card: 'summary_large_image', title, description, images },
};

export default function LandingPage() {
  return (
    <>
      <SiteHeader />
      <main>
        <HeroSection />
        <PreviewSection />
        <DashboardPreviewSection />
        <DataRulesSection />
        <FaqSection />
      </main>
      <ClosingSection />
    </>
  );
}
