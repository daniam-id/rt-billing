import { Actions, BrandMark } from './shared';

export function ClosingSection() {
  return (
    <footer id="layanan">
      <div className="bg-brand-active text-white">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-7 px-5 py-12 sm:px-10 lg:py-16">
          <div className="max-w-lg">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Kelola iuran RT Anda</h2>
            <p className="mt-3 max-w-md leading-relaxed text-brand-soft">Atur tarif, tambahkan warga, lalu buat tagihan bulan ini.</p>
          </div>
          <Actions inverse />
        </div>
      </div>
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-start justify-between gap-5 px-5 py-8 sm:px-10">
        <BrandMark />
        <details className="w-full max-w-xl leading-relaxed text-text-secondary">
          <summary className="cursor-pointer py-3 font-medium text-text-primary transition-colors hover:text-brand active:text-brand-active">Pengelola, bantuan, privasi, dan ketentuan</summary>
          <p className="disclosure-body mt-3">Identitas pengelola dan kontak bantuan belum diumumkan. Kebijakan privasi, ketentuan layanan, dan syarat masa gratis belum diterbitkan.</p>
        </details>
      </div>
    </footer>
  );
}
