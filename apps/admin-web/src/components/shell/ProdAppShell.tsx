import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import { ProtectedShell } from '@/components/ProtectedShell';

const inter = localFont({
  src: '../../app/inter.woff2',
  weight: '100 900',
  variable: '--font-inter',
  display: 'swap',
});

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className={`contents font-sans ${inter.variable}`}>
      <ProtectedShell>{children}</ProtectedShell>
    </div>
  );
}
