import Link from 'next/link';

export const metadata = { title: 'Halaman tidak ditemukan' };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-start justify-center px-5">
      <h1 className="text-2xl font-semibold tracking-tight text-text-primary">Halaman tidak ditemukan</h1>
      <p className="mt-2 text-base text-text-secondary">Alamat ini tidak ada atau sudah dipindahkan. Periksa kembali tautannya.</p>
      <Link href="/" prefetch={false} className="mt-6 inline-flex min-h-11 items-center font-medium text-brand hover:underline">
        Kembali ke halaman utama
      </Link>
    </main>
  );
}
