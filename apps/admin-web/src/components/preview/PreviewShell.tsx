import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import '@/styles/preview.css';

const geist = localFont({
  src: '../../app/preview-fonts/geist.woff2',
  weight: '100 900',
  variable: '--font-geist',
  display: 'swap',
});
const geistMono = localFont({
  src: '../../app/preview-fonts/geist-mono.woff2',
  weight: '100 900',
  variable: '--font-geist-mono',
  display: 'swap',
});

export function PreviewShell({ children }: { children: ReactNode }) {
  return <div className={`contents ${geist.variable} ${geistMono.variable}`}>{children}</div>;
}
