'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getErrorMessage } from '@/lib/axios';
import { useHydratedAuth } from '@/context/useAuthStore';
import { useLogin } from '@/hooks/useLogin';
import { Button, Input } from '@/components/ui';

export default function LoginPage() {
  const router = useRouter();
  const { ready, token, setSession } = useHydratedAuth();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const login = useLogin();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ready && token) router.replace('/dashboard');
  }, [ready, token, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const result = await login.mutateAsync({ username, password });
      setSession(result.token, result.user);
      router.replace('/dashboard');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  if (!ready) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-surface text-sm text-text-muted">
        Loading…
      </main>
    );
  }

  return (
    <main className="min-h-dvh flex items-center justify-center bg-surface px-4 py-10 selection:bg-blue-100 selection:text-blue-900">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md bg-canvas border border-border rounded-md px-6 py-8 sm:p-10"
      >
        <svg className="h-9 w-9 mb-6 text-brand" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m4 14 12-9 12 9M7 12v15h18V12M13 27v-9h6v9" /></svg>
        <h1 className="text-2xl font-semibold tracking-tight text-text-primary">RT-Billing Admin</h1>
        <p className="text-sm text-text-secondary mt-2 mb-8">Sign in to manage neighborhood billing</p>

        <label htmlFor="username" className="block text-sm font-medium text-text-secondary mb-1">Username</label>
        <Input id="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="mb-5"
          autoComplete="username"
          required
        />

        <label htmlFor="password" className="block text-sm font-medium text-text-secondary mb-1">Password</label>
        <Input id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-6"
          autoComplete="current-password"
          required
        />

        {error && (
          <p className="text-sm text-red-800 border border-red-200 rounded-md bg-red-50 px-3 py-3 mb-5" role="alert">
            {error}
          </p>
        )}

        <Button
          type="submit"
          disabled={login.isPending}
          className="w-full min-h-11"
        >
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </main>
  );
}
