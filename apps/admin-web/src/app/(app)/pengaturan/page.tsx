'use client';

import { useState } from 'react';
import { Alert, Button, Input, PageHeader, Spinner } from '@/components/ui';
import { useRenameRt, useRequestEmailChange, useRt } from '@/hooks/useRt';
import { getErrorMessage, isDemo } from '@/lib/axios';
import { isValidEmail } from '@/lib/validation';

export default function PengaturanPage() {
  const rt = useRt();
  return (
    <div className="space-y-6">
      <PageHeader title="Pengaturan RT" description="Ubah nama RT dan email pengurus." />
      {rt.isPending && (
        <p role="status" className="flex items-center gap-2 text-sm text-text-secondary">
          <Spinner />
          Memuat…
        </p>
      )}
      {rt.isError && rt.data === undefined && (
        <Alert tone="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="break-words">{getErrorMessage(rt.error)}</p>
            <Button variant="secondary" onClick={() => rt.refetch()} disabled={rt.isFetching} className="px-3 py-1.5 text-xs">
              Coba lagi
            </Button>
          </div>
        </Alert>
      )}
      {rt.data !== undefined && (
        <div className="max-w-2xl space-y-4">
          <RenameRtForm currentName={rt.data.name} />
          {isDemo ? (
            <section aria-label="Ganti email" className="space-y-2 rounded-xl border border-border bg-canvas p-5">
              <h2 className="text-base font-semibold text-text-primary">Ganti email</h2>
              <p className="text-sm text-text-secondary">Ganti email tidak tersedia di mode demo.</p>
            </section>
          ) : (
            <EmailChangeForm currentEmail={rt.data.username} />
          )}
        </div>
      )}
    </div>
  );
}

function RenameRtForm({ currentName }: { currentName: string }) {
  const [name, setName] = useState(currentName);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const rename = useRenameRt();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Nama RT wajib diisi');
      return;
    }
    if (trimmed.length > 100) {
      setError('Nama RT maksimal 100 karakter');
      return;
    }
    rename.mutate(trimmed, {
      onSuccess: (result) => {
        setName(result.name);
        setSaved(true);
      },
      onError: (err) => setError(getErrorMessage(err)),
    });
  }

  return (
    <form
      aria-label="Ubah nama RT"
      onSubmit={submit}
      noValidate
      className="space-y-4 rounded-xl border border-border bg-canvas p-5"
    >
      <div>
        <h2 className="text-base font-semibold text-text-primary">Identitas RT</h2>
        <p className="mt-0.5 text-sm text-text-secondary">Nama ini tampil di sidebar dan email.</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="w-full text-xs font-medium text-text-secondary sm:w-80">
          Nama RT
          <Input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
            }}
            disabled={rename.isPending}
            autoComplete="organization"
            className="mt-1"
          />
        </label>
        <Button type="submit" disabled={rename.isPending}>
          {rename.isPending ? 'Menyimpan…' : 'Simpan'}
        </Button>
      </div>
      {error && <Alert tone="error" inline>{error}</Alert>}
      {saved && <Alert tone="success" inline>Nama RT tersimpan.</Alert>}
    </form>
  );
}

function EmailChangeForm({ currentEmail }: { currentEmail: string }) {
  const [newEmail, setNewEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const requestChange = useRequestEmailChange();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    if (!newEmail.trim() || !password) {
      setError('Email baru dan password sekarang wajib diisi');
      return;
    }
    if (!isValidEmail(newEmail)) {
      setError('Format email tidak valid');
      return;
    }
    requestChange.mutate(
      { newEmail: newEmail.trim(), password },
      {
        onSuccess: (result) => {
          setMessage(result.message || 'Jika email baru dapat digunakan, kami telah mengirim link verifikasi ke email tersebut.');
          setNewEmail('');
          setPassword('');
        },
        onError: (err) => setError(getErrorMessage(err)),
      }
    );
  }

  return (
    <form
      aria-label="Ganti email"
      onSubmit={submit}
      noValidate
      className="space-y-4 rounded-xl border border-border bg-canvas p-5"
    >
      <div>
        <h2 className="text-base font-semibold text-text-primary">Ganti email</h2>
        <p className="mt-0.5 text-sm text-text-secondary">
          Email sekarang: <span className="font-medium text-text-primary">{currentEmail}</span>
        </p>
      </div>
      <p className="text-sm text-text-secondary">Kami akan mengirim link verifikasi ke email baru.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium text-text-secondary">
          Email baru
          <Input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            disabled={requestChange.isPending}
            autoComplete="email"
            required
            className="mt-1"
          />
        </label>
        <label className="text-xs font-medium text-text-secondary">
          Password sekarang
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={requestChange.isPending}
            autoComplete="current-password"
            required
            className="mt-1"
          />
        </label>
      </div>
      <Button type="submit" disabled={requestChange.isPending}>
        {requestChange.isPending ? 'Mengirim…' : 'Kirim link verifikasi'}
      </Button>
      {error && <Alert tone="error" inline>{error}</Alert>}
      {message && <Alert tone="success" inline>{message}</Alert>}
    </form>
  );
}
