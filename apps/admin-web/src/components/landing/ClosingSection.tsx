import { Actions, BrandMark } from './shared';

export function ClosingSection() {
  return (
    <footer id="layanan" className="mx-auto max-w-[1240px] px-5 py-14 sm:px-10">
      <div className="flex flex-wrap justify-between gap-6 border-b pb-8">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Kelola iuran RT Anda</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-text-secondary">Mulai dengan mengatur tarif, menambah warga, lalu membuat tagihan bulan ini.</p>
        </div>
        <Actions />
      </div>
      <div className="mt-8 flex flex-wrap items-start justify-between gap-5">
        <BrandMark />
        <details className="w-full max-w-xl text-sm leading-6 text-text-secondary">
          <summary className="cursor-pointer py-3 font-medium text-text-primary transition-colors hover:text-brand active:text-brand-active">Pengelola, bantuan, privasi, dan ketentuan</summary>
          <p className="disclosure-body mt-3">Identitas pengelola dan kontak bantuan belum diumumkan. Kebijakan privasi, ketentuan layanan, dan syarat masa gratis belum diterbitkan.</p>
        </details>
      </div>
    </footer>
  );
}
