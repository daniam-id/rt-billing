import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Providers } from './providers';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { MotionRoot } from '@/components/motion/MotionRoot';
import '@/styles/globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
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
          <MotionRoot />
        </Providers>
      </body>
    </html>
  );
}
