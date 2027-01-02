'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getErrorMessage, isDemo } from '@/lib/axios';
import { queryClient } from '@/lib/queryClient';
import { useHydratedAuth } from '@/context/useAuthStore';
import { useLogin } from '@/hooks/useLogin';
import { Alert, Button, Input, Spinner } from '@/components/ui';
import { PublicCard } from '@/components/PublicCard';
import { IconSwap } from '@/components/motion/IconSwap';
import { IconEye, IconEyeOff } from '@/components/icons';

export default function LoginPage() {
  const router = useRouter();
  const { ready, token, setSession } = useHydratedAuth();
  const [username, setUsername] = useState(isDemo ? 'admin' : '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const login = useLogin();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ready && token) router.replace('/dashboard');
  }, [ready, token, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError('Email atau nama pengguna dan password wajib diisi');
      return;
    }
    try {
      const result = await login.mutateAsync({ username: username.trim(), password });
      queryClient.clear();
      setSession(result.token, result.user);
      router.replace('/dashboard');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center gap-2 bg-surface text-sm text-text-secondary">
        <Spinner />
        Memuat…
      </main>
    );
  }

  return (
    <PublicCard title="RT-Billing Admin" description="Masuk untuk mengelola iuran warga.">
      <form onSubmit={onSubmit} noValidate>
        <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-text-secondary">
          Email atau nama pengguna
        </label>
        <Input
          id="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="mb-4"
          autoComplete="username"
          required
        />

        <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-text-secondary">
          Password
        </label>
        <div className="relative mb-4">
          <Input
            id="password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="pr-11"
            autoComplete="current-password"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Sembunyikan karakter' : 'Tampilkan karakter'}
            aria-pressed={showPassword}
            className="absolute right-1 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-text-secondary transition-[background-color,color,transform] duration-150 ease-out hover:bg-surface hover:text-text-primary motion-safe:active:scale-[0.98]"
          >
            <IconSwap show={showPassword} on={<IconEyeOff className="h-4 w-4" />} off={<IconEye className="h-4 w-4" />} />
          </button>
        </div>

        {error && (
          <Alert tone="error" inline className="mb-4">
            {error}
          </Alert>
        )}

        <Button type="submit" disabled={login.isPending} className="w-full">
          {login.isPending ? 'Memproses…' : 'Masuk'}
        </Button>

        {isDemo ? (
          <p className="mt-4 text-xs text-text-secondary">
            Mode demo aktif. Masukkan password fiktif untuk masuk. Data ilustrasi disimpan di peramban ini.
          </p>
        ) : (
          <div className="mt-4 flex items-center justify-between text-sm">
            <Link href="/daftar/" className="inline-flex min-h-11 min-w-11 items-center font-medium text-brand transition-colors hover:underline active:text-brand-active">
              Daftar
            </Link>
            <Link href="/lupa-password/" className="inline-flex min-h-11 min-w-11 items-center font-medium text-brand transition-colors hover:underline active:text-brand-active">
              Lupa password
            </Link>
          </div>
        )}
      </form>
    </PublicCard>
  );
}
