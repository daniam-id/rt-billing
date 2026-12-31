import { ProtectedShell } from '@/components/ProtectedShell';
import { DemoRoute } from '@/components/DemoRoute';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') return <DemoRoute>{children}</DemoRoute>;
  return <ProtectedShell>{children}</ProtectedShell>;
}
