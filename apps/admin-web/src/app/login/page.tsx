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
    <main className="min-h-screen flex items-center justify-center bg-surface p-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm bg-canvas border border-border rounded-md p-6"
      >
        <h1 className="text-lg font-semibold mb-1 text-text-primary">RT-Billing Admin</h1>
        <p className="text-sm text-text-secondary mb-6">Sign in to manage neighborhood billing</p>

        <label htmlFor="username" className="block text-sm font-medium text-text-secondary mb-1">Username</label>
        <Input id="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="mb-4"
          autoComplete="username"
          required
        />

        <label htmlFor="password" className="block text-sm font-medium text-text-secondary mb-1">Password</label>
        <Input id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-4"
          autoComplete="current-password"
          required
        />

        {error && (
          <p className="text-sm text-red-800 mb-3" role="alert">
            {error}
          </p>
        )}

        <Button
          type="submit"
          disabled={login.isPending}
          className="w-full"
        >
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </main>
  );
}
