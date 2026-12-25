'use client';

import { useState } from 'react';
import { Button, Input } from '@/components/ui';
import { useRenameRt, useRequestEmailChange, useRt } from '@/hooks/useRt';
import { getErrorMessage, isDemo } from '@/lib/axios';

export default function PengaturanPage() {
  const rt = useRt();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-text-primary">Pengaturan RT</h1>
        <p className="text-sm text-text-secondary">Ubah nama RT dan email pengurus.</p>
      </div>
      {rt.isPending && <p role="status" className="text-sm text-text-secondary">Memuat…</p>}
      {rt.isError && rt.data === undefined && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <p>{getErrorMessage(rt.error)}</p>
          <Button variant="secondary" onClick={() => rt.refetch()} disabled={rt.isFetching}>Coba lagi</Button>
        </div>
      )}
      {rt.data !== undefined && (
        <>
          <RenameRtForm currentName={rt.data.name} />
          {isDemo ? (
            <section aria-label="Ganti email" className="bg-canvas border border-border rounded-md p-4 space-y-2">
              <h2 className="text-sm font-semibold text-text-primary">Ganti email</h2>
              <p className="text-sm text-text-secondary">Ganti email tidak tersedia di mode demo.</p>
            </section>
          ) : (
            <EmailChangeForm currentEmail={rt.data.username} />
          )}
        </>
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
    if (!trimmed) { setError('Nama RT wajib diisi'); return; }
    if (trimmed.length > 100) { setError('Nama RT maksimal 100 karakter'); return; }
    rename.mutate(trimmed, {
      onSuccess: (result) => { setName(result.name); setSaved(true); },
      onError: (err) => setError(getErrorMessage(err)),
    });
  }

  return (
    <form aria-label="Ubah nama RT" onSubmit={submit} noValidate className="bg-canvas border border-border rounded-md p-4 space-y-3">
      <h2 className="text-sm font-semibold text-text-primary">Nama RT</h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="w-full sm:w-80 text-sm text-text-secondary">Nama RT
          <Input value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} disabled={rename.isPending} autoComplete="organization" />
        </label>
        <Button type="submit" disabled={rename.isPending}>{rename.isPending ? 'Menyimpan…' : 'Simpan'}</Button>
      </div>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {saved && <p role="status" className="text-sm text-emerald-700">Nama RT tersimpan.</p>}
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
    requestChange.mutate({ newEmail, password }, {
      onSuccess: (result) => {
        setMessage(result.message || 'Jika email baru dapat digunakan, kami telah mengirim link verifikasi ke email tersebut.');
        setNewEmail('');
        setPassword('');
      },
      onError: (err) => setError(getErrorMessage(err)),
    });
  }

  return (
    <form aria-label="Ganti email" onSubmit={submit} noValidate className="bg-canvas border border-border rounded-md p-4 space-y-3">
      <h2 className="text-sm font-semibold text-text-primary">Ganti email</h2>
      <p className="text-sm text-text-secondary">Email sekarang: <span className="text-text-primary">{currentEmail}</span></p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-text-secondary">Email baru
          <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} disabled={requestChange.isPending} autoComplete="email" required />
        </label>
        <label className="text-sm text-text-secondary">Password sekarang
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={requestChange.isPending} autoComplete="current-password" required />
        </label>
      </div>
      <Button type="submit" disabled={requestChange.isPending}>{requestChange.isPending ? 'Mengirim…' : 'Kirim link verifikasi'}</Button>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
    </form>
  );
}
