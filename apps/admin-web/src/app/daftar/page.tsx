'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { DemoNotice, PublicCard } from '@/components/PublicCard';
import { Button, Input } from '@/components/ui';
import { useRegister, useRegistration } from '@/hooks/useAccount';
import { getErrorMessage, isDemo } from '@/lib/axios';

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
    submitting.current = true;
    try {
      const result = await register.mutateAsync({
        name,
        rtName,
        email,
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
        <p role="status" className="text-sm text-text-secondary">Memuat…</p>
      </PublicCard>
    );
  }

  if (registration.isError) {
    return (
      <PublicCard title="Daftar" description="Pendaftaran RT baru">
        <p role="alert" className="text-sm text-red-800 mb-3">{getErrorMessage(registration.error)}</p>
        <Button
          variant="secondary"
          onClick={() => registration.refetch()}
          disabled={registration.isFetching}
          className="w-full mb-3"
        >
          Coba lagi
        </Button>
        <Link href="/login/" className="block text-center text-sm text-brand hover:underline">
          Kembali ke halaman masuk
        </Link>
      </PublicCard>
    );
  }

  if (!registration.data.open) {
    return (
      <PublicCard title="Daftar" description="Pendaftaran RT baru">
        <p className="text-sm text-text-primary mb-4">Pendaftaran segera dibuka.</p>
        <Link href="/login/" className="block text-center text-sm text-brand hover:underline">
          Kembali ke halaman masuk
        </Link>
      </PublicCard>
    );
  }

  if (sent) {
    return (
      <PublicCard title="Daftar" description="Pendaftaran RT baru">
        <p role="status" className="text-sm text-text-primary mb-4">{sent}</p>
        <Link href="/login/" className="block text-center text-sm text-brand hover:underline">
          Kembali ke halaman masuk
        </Link>
      </PublicCard>
    );
  }

  return (
    <PublicCard title="Daftar" description="Pendaftaran RT baru">
      <form onSubmit={onSubmit} noValidate>
        <label htmlFor="name" className="block text-sm font-medium text-text-secondary mb-1">Nama pengurus</label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mb-4"
          autoComplete="name"
          required
        />

        <label htmlFor="rtName" className="block text-sm font-medium text-text-secondary mb-1">Nama RT</label>
        <Input
          id="rtName"
          value={rtName}
          onChange={(e) => setRtName(e.target.value)}
          placeholder="RT 04 RW 09 Sukamaju"
          className="mb-4"
          autoComplete="organization"
          required
        />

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

        <label htmlFor="whatsapp" className="block text-sm font-medium text-text-secondary mb-1">Nomor WhatsApp</label>
        <Input
          id="whatsapp"
          type="tel"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          className="mb-4"
          autoComplete="tel"
        />

        <p className="text-sm text-text-secondary mb-4">Gratis selama masa awal.</p>

        {error && (
          <p className="text-sm text-red-800 mb-3" role="alert">
            {error}
          </p>
        )}

        <Button type="submit" disabled={register.isPending} className="w-full">
          {register.isPending ? 'Mendaftar…' : 'Daftar'}
        </Button>
      </form>

      <p className="text-sm text-text-secondary mt-4 text-center">
        Sudah punya akun?{' '}
        <Link href="/login/" className="text-brand hover:underline">Masuk</Link>
      </p>
    </PublicCard>
  );
}
