'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { DemoNotice, PublicCard } from '@/components/PublicCard';
import { Button, Input } from '@/components/ui';
import { useForgotPassword } from '@/hooks/useAccount';
import { getErrorMessage, isDemo } from '@/lib/axios';

export default function LupaPasswordPage() {
  return isDemo ? <DemoLupaPassword /> : <LupaPasswordForm />;
}

function DemoLupaPassword() {
  return (
    <PublicCard title="Lupa password" description="Atur ulang password akun RT-Billing">
      <DemoNotice />
    </PublicCard>
  );
}

function LupaPasswordForm() {
  const forgot = useForgotPassword();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const submitting = useRef(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current || forgot.isPending) return;
    setError(null);
    submitting.current = true;
    try {
      const result = await forgot.mutateAsync({ email });
      setSent(result.message || 'Cek email Anda untuk membuat password.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      submitting.current = false;
    }
  }

  if (sent) {
    return (
      <PublicCard title="Lupa password" description="Atur ulang password akun RT-Billing">
        <p role="status" className="text-sm text-text-primary mb-4">{sent}</p>
        <Link href="/login/" className="block text-center text-sm text-brand hover:underline">
          Kembali ke halaman masuk
        </Link>
      </PublicCard>
    );
  }

  return (
    <PublicCard title="Lupa password" description="Atur ulang password akun RT-Billing">
      <form onSubmit={onSubmit}>
        <p className="text-sm text-text-secondary mb-4">
          Masukkan email akun RT-Billing Anda. Kami akan mengirim link untuk membuat password baru.
        </p>

        <label htmlFor="email" className="block text-sm font-medium text-text-secondary mb-1">Email</label>
        <Input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mb-4"
          autoComplete="email"
          required
        />

        {error && (
          <p className="text-sm text-red-800 mb-3" role="alert">
            {error}
          </p>
        )}

        <Button type="submit" disabled={forgot.isPending} className="w-full">
          {forgot.isPending ? 'Mengirim…' : 'Kirim link'}
        </Button>
      </form>

      <p className="text-sm text-text-secondary mt-4 text-center">
        <Link href="/login/" className="text-brand hover:underline">Kembali ke halaman masuk</Link>
      </p>
    </PublicCard>
  );
}
