import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { Providers } from './providers';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { MotionRoot } from '@/components/motion/MotionRoot';
import { SmoothScroll } from '@/components/motion/SmoothScroll';
import 'lenis/dist/lenis.css';
import '@/styles/globals.css';

const inter = localFont({
  src: './inter.woff2',
  weight: '100 900',
  variable: '--font-inter',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: {
    default: 'RT-Billing: Administrasi Iuran RT',
    template: '%s | RT-Billing',
  },
  description: 'Kelola iuran tetap, tagihan air per meter, dan pembayaran warga RT/RW dari satu dashboard.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="bg-canvas font-sans text-text-primary antialiased">
        <Providers>
          <ErrorBoundary>{children}</ErrorBoundary>
          <SmoothScroll />
          <MotionRoot />
        </Providers>
      </body>
    </html>
  );
}
