import type { ReactNode } from 'react';
import localFont from 'next/font/local';

const inter = localFont({
  src: '../inter.woff2',
  weight: '100 900',
  variable: '--font-inter',
  display: 'swap',
});

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <div className={`contents font-sans ${inter.variable}`}>{children}</div>;
}
