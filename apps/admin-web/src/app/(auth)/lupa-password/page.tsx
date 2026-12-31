'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { DemoNotice, PublicCard } from '@/components/PublicCard';
import { Alert, Button, Input } from '@/components/ui';
import { useForgotPassword } from '@/hooks/useAccount';
import { getErrorMessage, isDemo } from '@/lib/axios';
import { isValidEmail } from '@/lib/validation';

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
    if (!email.trim()) {
      setError('Email wajib diisi');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Format email tidak valid');
      return;
    }
    submitting.current = true;
    try {
      const result = await forgot.mutateAsync({ email: email.trim() });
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
        <Alert tone="success" inline className="mb-4">
          {sent}
        </Alert>
        <Link href="/login/" className="inline-flex min-h-11 w-full items-center justify-center text-sm font-medium text-brand transition-colors hover:underline active:text-brand-active">
          Kembali ke halaman masuk
        </Link>
      </PublicCard>
    );
  }

  return (
    <PublicCard title="Lupa password" description="Atur ulang password akun RT-Billing">
      <form onSubmit={onSubmit} noValidate>
        <p className="mb-4 text-sm text-text-secondary">
          Masukkan email akun RT-Billing Anda. Kami akan mengirim link untuk membuat password baru.
        </p>

        <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-text-secondary">
          Email
        </label>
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
          <Alert tone="error" inline className="mb-4">
            {error}
          </Alert>
        )}

        <Button type="submit" disabled={forgot.isPending} className="w-full">
          {forgot.isPending ? 'Mengirim…' : 'Kirim link'}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-text-secondary">
        <Link href="/login/" className="inline-flex min-h-11 items-center font-medium text-brand transition-colors hover:underline active:text-brand-active">
          Kembali ke halaman masuk
        </Link>
      </p>
    </PublicCard>
  );
}
