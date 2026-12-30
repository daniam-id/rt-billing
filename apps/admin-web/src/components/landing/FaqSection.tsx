import Link from 'next/link';
import type { ReactNode } from 'react';
import { IconPlus } from '@/components/icons';

const faqs: { question: string; answer: ReactNode }[] = [
  {
    question: 'Bagaimana tagihan air dihitung?',
    answer: 'Isi meter awal dan akhir. Selisihnya dikali tarif per m³ yang tersimpan pada tagihan, dan nominalnya muncul sebelum disimpan.',
  },
  {
    question: 'Bagaimana iuran tetap seperti keamanan dan kebersihan diatur?',
    answer: 'Setiap jenis iuran punya tarif dan status aktif. Iuran aktif ditagihkan ke semua rumah berstatus Aktif saat periode dibuat.',
  },
  {
    question: 'Bisakah periode lunas di-reset?',
    answer: 'Tidak. Reset hanya berlaku untuk periode yang belum pernah memiliki pembayaran. Pembayaran yang salah dicatat dapat dibatalkan satu per satu dengan alasan.',
  },
  {
    question: 'Bagaimana jika lupa password?',
    answer: (
      <>
        <span className="block">Jika email terdaftar, kami mengirim link untuk membuat password baru.</span>
        <Link href="/lupa-password/" className="mt-1 inline-flex min-h-11 items-center font-medium text-brand transition-colors hover:underline active:text-brand-active">
          Buka halaman lupa password
        </Link>
      </>
    ),
  },
];

export function FaqSection() {
  return (
    <section id="faq" className="border-b border-border bg-canvas">
      <div className="mx-auto max-w-3xl px-5 py-12 sm:px-10 lg:py-16">
        <div className="text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Pertanyaan singkat</h2>
          <p className="mt-3 text-base leading-relaxed text-text-secondary">Empat pertanyaan seputar iuran dan akun.</p>
        </div>
        <div className="mt-8 divide-y divide-border border-y border-border">
          {faqs.map((item) => (
            <details key={item.question} className="group">
              <summary className="group/summary flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-4 text-left text-base font-medium text-text-primary transition-colors hover:text-brand active:text-brand-active [&::-webkit-details-marker]:hidden">
                <span>{item.question}</span>
                <span
                  aria-hidden="true"
                  className="shrink-0 text-text-muted transition-[transform,color] duration-200 ease-out group-open:rotate-45 group-hover/summary:text-brand motion-reduce:transition-none"
                >
                  <IconPlus className="h-4 w-4" />
                </span>
              </summary>
              <p className="disclosure-body pb-4 text-base leading-relaxed text-text-secondary">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
