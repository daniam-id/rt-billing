'use client';

import { PreviewDashboard, PreviewLanding } from '@/lib/preview/PreviewRuntime';

export function PreviewEntry({ view }: { view: 'landing' | 'dashboard' }) {
  return view === 'landing' ? <PreviewLanding /> : <PreviewDashboard />;
}
