import type { ReactNode } from 'react';
import { PreviewShell } from '@/components/preview/PreviewShell';

const demo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

export default function PreviewLayout({ children }: { children: ReactNode }) {
  return (
    <PreviewShell>
      {!demo && (
        <>
          <link rel="preload" as="image" href="/preview/dashboard-mobile.webp" media="(max-width: 767px)" fetchPriority="high" />
          <link rel="preload" as="image" href="/preview/dashboard-desktop.webp" media="(min-width: 768px)" fetchPriority="high" />
        </>
      )}
      {children}
    </PreviewShell>
  );
}
