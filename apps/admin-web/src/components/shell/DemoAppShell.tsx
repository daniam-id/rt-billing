import type { ReactNode } from 'react';
import { PreviewShell } from '@/components/preview/PreviewShell';
import { DemoRoute } from '@/components/DemoRoute';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <PreviewShell>
      <DemoRoute>{children}</DemoRoute>
    </PreviewShell>
  );
}
