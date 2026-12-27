'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { DemoNotice, PublicCard } from '@/components/PublicCard';
import { Alert, Button, Input, Spinner } from '@/components/ui';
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
      <Alert tone="error" inline className="mb-4">
        {message}
      </Alert>
      <Link
        href="/lupa-password/"
        className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-brand bg-brand px-3.5 py-2 text-sm font-medium text-white transition-[background-color,border-color,color,transform] duration-150 ease-out hover:bg-brand-hover active:bg-brand-active motion-safe:active:scale-[0.98]"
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
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search + '#token=' + encodeURIComponent(token)
      );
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
        <p role="status" className="flex items-center gap-2 text-sm text-text-secondary">
          <Spinner />
          Memeriksa link…
        </p>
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
      <p className="mb-3 text-sm text-text-secondary">Buat password untuk akun berikut:</p>
      <dl className="mb-5 space-y-2 rounded-lg border border-border bg-surface px-3.5 py-3 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-text-secondary">Nama RT</dt>
          <dd className="text-right font-medium text-text-primary">{info.rtName}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-text-secondary">Email</dt>
          <dd className="break-all text-right font-medium text-text-primary">{info.email}</dd>
        </div>
      </dl>

      <form onSubmit={onSubmit} noValidate>
        <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-text-secondary">
          Password baru
        </label>
        <Input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-1.5"
          autoComplete="new-password"
          required
        />
        <p className="mb-4 text-xs text-text-secondary">Minimal 12 karakter.</p>

        <label htmlFor="confirm" className="mb-1.5 block text-sm font-medium text-text-secondary">
          Ulangi password
        </label>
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
          <Alert tone="error" inline className="mb-4">
            {error}
          </Alert>
        )}

        <Button type="submit" disabled={savePassword.isPending} className="w-full">
          {savePassword.isPending ? 'Menyimpan…' : 'Simpan password'}
        </Button>
      </form>
    </PublicCard>
  );
}
