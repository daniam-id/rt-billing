import { ProtectedShell } from '@/components/ProtectedShell';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') return children;
  return <ProtectedShell>{children}</ProtectedShell>;
}
