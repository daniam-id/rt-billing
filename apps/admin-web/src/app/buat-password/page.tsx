'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { DemoNotice, PublicCard } from '@/components/PublicCard';
import { Button, Input } from '@/components/ui';
import { useAuthStore } from '@/context/useAuthStore';
import { usePasswordLink, useSetPassword } from '@/hooks/useAccount';
import { getErrorMessage, isDemo } from '@/lib/axios';
import { queryClient } from '@/lib/queryClient';

export default function BuatPasswordPage() {
  return isDemo ? <DemoBuatPassword /> : <BuatPasswordForm />;
}

function DemoBuatPassword() {
  return (
    <PublicCard title="Buat password" description="Atur password akun RT-Billing">
      <DemoNotice />
    </PublicCard>
  );
}

function InvalidLink({ message }: { message: string }) {
  return (
    <PublicCard title="Buat password" description="Atur password akun RT-Billing">
      <p role="alert" className="text-sm text-red-800 mb-4">{message}</p>
      <Link
        href="/lupa-password/"
        className="inline-flex min-h-11 md:min-h-9 w-full items-center justify-center text-sm font-medium px-3 py-1.5 rounded-md border bg-brand hover:bg-brand-hover text-white border-brand transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        Minta link baru
      </Link>
    </PublicCard>
  );
}

function BuatPasswordForm() {
  const router = useRouter();
  const clear = useAuthStore((s) => s.clear);
  const [token, setToken] = useState<string | null>(null);
  const [tokenChecked, setTokenChecked] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const captured = useRef(false);
  const saved = useRef(false);

  useEffect(() => {
    if (captured.current) return;
    captured.current = true;
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const value = params.get('token');
    setToken(value);
    setTokenChecked(true);
    if (value) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  const link = usePasswordLink(token ?? '');

  // Keep the token recoverable on a failed inspection (reload retries the link).
  useEffect(() => {
    if (saved.current) return;
    if (link.isError && token && !window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search + '#token=' + encodeURIComponent(token));
    }
  }, [link.isError, token]);
  const savePassword = useSetPassword();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current || savePassword.isPending) return;
    setError(null);
    if (password.length < 12) {
      setError('Password minimal 12 karakter');
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError('Password maksimal 72 byte');
      return;
    }
    if (password !== confirm) {
      setError('Password dan ulangi password tidak sama');
      return;
    }
    if (!token) return;
    submitting.current = true;
    try {
      await savePassword.mutateAsync({ token, password });
      saved.current = true;
      clear();
      queryClient.clear();
      router.replace('/login');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      submitting.current = false;
    }
  }

  if (!tokenChecked || (token && link.isPending)) {
    return (
      <PublicCard title="Buat password" description="Atur password akun RT-Billing">
        <p role="status" className="text-sm text-text-secondary">Memeriksa link…</p>
      </PublicCard>
    );
  }

  if (!token) {
    return <InvalidLink message="Link tidak berlaku atau sudah dipakai." />;
  }

  if (link.isError) {
    return <InvalidLink message={getErrorMessage(link.error)} />;
  }

  const info = link.data;
  if (!info) {
    return <InvalidLink message="Link tidak berlaku atau sudah dipakai." />;
  }

  return (
    <PublicCard title="Buat password" description="Atur password akun RT-Billing">
      <p className="text-sm text-text-secondary mb-3">Buat password untuk akun berikut:</p>
      <dl className="text-sm mb-4 space-y-1">
        <div className="flex justify-between gap-2">
          <dt className="text-text-secondary">Nama RT</dt>
          <dd className="font-medium text-text-primary text-right">{info.rtName}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-text-secondary">Email</dt>
          <dd className="font-medium text-text-primary text-right break-all">{info.email}</dd>
        </div>
      </dl>

      <form onSubmit={onSubmit} noValidate>
        <label htmlFor="password" className="block text-sm font-medium text-text-secondary mb-1">Password baru</label>
        <Input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-4"
          autoComplete="new-password"
          required
        />

        <label htmlFor="confirm" className="block text-sm font-medium text-text-secondary mb-1">Ulangi password</label>
        <Input
          id="confirm"
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="mb-4"
          autoComplete="new-password"
          required
        />

        {error && (
          <p className="text-sm text-red-800 mb-3" role="alert">
            {error}
          </p>
        )}

        <Button type="submit" disabled={savePassword.isPending} className="w-full">
          {savePassword.isPending ? 'Menyimpan…' : 'Simpan password'}
        </Button>
      </form>
    </PublicCard>
  );
}
