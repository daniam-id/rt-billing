'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { DemoNotice, PublicCard } from '@/components/PublicCard';
import { Alert, Button, Input, Spinner } from '@/components/ui';
import { useRegister, useRegistration } from '@/hooks/useAccount';
import { getErrorMessage, isDemo } from '@/lib/axios';
import { isValidEmail } from '@/lib/validation';

export default function DaftarPage() {
  return isDemo ? <DemoDaftar /> : <DaftarForm />;
}

function DemoDaftar() {
  return (
    <PublicCard title="Daftar" description="Pendaftaran RT baru">
      <DemoNotice />
    </PublicCard>
  );
}

function DaftarForm() {
  const registration = useRegistration();
  const register = useRegister();
  const [name, setName] = useState('');
  const [rtName, setRtName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const submitting = useRef(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current || register.isPending) return;
    setError(null);
    if (!name.trim() || !rtName.trim() || !email.trim()) {
      setError('Nama pengurus, nama RT, dan email wajib diisi');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Format email tidak valid');
      return;
    }
    submitting.current = true;
    try {
      const result = await register.mutateAsync({
        name,
        rtName,
        email: email.trim(),
        whatsapp: whatsapp.trim() || undefined,
      });
      setSent(result.message || 'Cek email Anda untuk membuat password.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      submitting.current = false;
    }
  }

  if (registration.isPending) {
    return (
      <PublicCard title="Daftar" description="Pendaftaran RT baru">
        <p role="status" className="flex items-center gap-2 text-sm text-text-secondary">
          <Spinner />
          Memuat…
        </p>
      </PublicCard>
    );
  }

  if (registration.isError) {
    return (
      <PublicCard title="Daftar" description="Pendaftaran RT baru">
        <Alert tone="error" inline className="mb-4">
          {getErrorMessage(registration.error)}
        </Alert>
        <Button
          variant="secondary"
          onClick={() => registration.refetch()}
          disabled={registration.isFetching}
          className="mb-3 w-full"
        >
          Coba lagi
        </Button>
        <Link href="/login/" className="inline-flex min-h-11 w-full items-center justify-center text-sm font-medium text-brand transition-colors hover:underline active:text-brand-active">
          Kembali ke halaman masuk
        </Link>
      </PublicCard>
    );
  }

  if (!registration.data.open) {
    return (
      <PublicCard title="Daftar" description="Pendaftaran RT baru">
        <Alert tone="info" inline className="mb-4">
          Pendaftaran RT sedang ditutup.
        </Alert>
        <Link href="/login/" className="inline-flex min-h-11 w-full items-center justify-center text-sm font-medium text-brand transition-colors hover:underline active:text-brand-active">
          Kembali ke halaman masuk
        </Link>
      </PublicCard>
    );
  }

  if (sent) {
    return (
      <PublicCard title="Daftar" description="Pendaftaran RT baru">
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
    <PublicCard title="Daftar" description="Pendaftaran RT baru">
      <form onSubmit={onSubmit} noValidate>
        <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-text-secondary">
          Nama pengurus
        </label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mb-4"
          autoComplete="name"
          required
        />

        <label htmlFor="rtName" className="mb-1.5 block text-sm font-medium text-text-secondary">
          Nama RT
        </label>
        <Input
          id="rtName"
          value={rtName}
          onChange={(e) => setRtName(e.target.value)}
          placeholder="mis. RT 04 RW 09"
          className="mb-4"
          autoComplete="organization"
          required
        />

        <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-text-secondary">
          Email
        </label>
        <Input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mb-1.5"
          autoComplete="email"
          required
        />
        <p className="mb-4 text-xs text-text-secondary">Kami mengirim link untuk membuat password ke email ini.</p>

        <label htmlFor="whatsapp" className="mb-1.5 block text-sm font-medium text-text-secondary">
          Nomor WhatsApp
        </label>
        <Input
          id="whatsapp"
          type="tel"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          className="mb-4"
          autoComplete="tel"
        />

        <p className="mb-4 text-sm text-text-secondary">Gratis selama masa awal.</p>

        {error && (
          <Alert tone="error" inline className="mb-4">
            {error}
          </Alert>
        )}

        <Button type="submit" disabled={register.isPending} className="w-full">
          {register.isPending ? 'Mendaftar…' : 'Daftar'}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-text-secondary">
        Sudah punya akun?{' '}
        <Link href="/login/" className="inline-flex min-h-11 min-w-11 items-center justify-center font-medium text-brand transition-colors hover:underline active:text-brand-active">
          Masuk
        </Link>
      </p>
    </PublicCard>
  );
}
