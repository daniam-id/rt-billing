import type { Metadata } from 'next';
import { PreviewEntry } from '@/components/preview/PreviewEntry';

const title = 'RT Billing: iuran warga, jelas sampai ke tiap rumah';
const description = 'RT Billing membantu bendahara RT menghitung tagihan, mencatat cicilan, dan menerbitkan kuitansi bernomor. Coba demonya dengan data rekaan.';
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
  return <PreviewEntry view="landing" />;
}
