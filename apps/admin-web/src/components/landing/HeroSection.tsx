import { Actions, BrandMark } from './shared';

function House() {
  return (
    <svg viewBox="0 0 240 124" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" className="w-[56%] text-brand">
      <path d="M2 118h236M17 118v-13m-7-4q0-30 7-38 7 8 7 38a7 7 0 0 1-14 0ZM215 118v-11m-9-8q0-29 9-48 9 19 9 48a9 9 0 0 1-18 0Z"/>
      <path fill="#dbeafe" d="M45 118V57l40-42h79l35 42v61Z"/>
      <path fill="white" d="M41 118V61l45-46 44 46v57Z"/>
      <path fill="#2563eb" d="M30 65 85 7h80l44 58h-83L85 21 44 65Z"/>
      <path stroke="#93c5fd" d="m103 14 38 44m-23-44 38 44m-23-44 38 44m-23-44 38 44"/>
      <path fill="#bfdbfe" d="M70 118V73h30v45M144 80h37v21h-37ZM162 80v21M78 46h14v12H78Z"/>
      <path d="M93 94h3m-66 24q-5-16 10-12 8-18 18 1 12-2 8 11m105 0q-3-10 9-11 7-20 15-4 13-6 14 15"/>
    </svg>
  );
}

export function SiteHeader() {
  return (
    <header className="mx-auto max-w-[1240px] px-5 sm:px-10">
      <div className="flex items-center justify-between border-b py-5">
        <BrandMark />
        <nav aria-label="Navigasi utama" className="flex items-center gap-4 text-sm font-medium text-text-secondary sm:gap-6">
          <a className="inline-flex min-h-11 items-center px-1 transition-colors hover:text-brand active:text-brand-active" href="#cara-kerja">Cara kerja</a>
          <a className="hidden min-h-11 items-center px-1 transition-colors hover:text-brand active:text-brand-active sm:inline-flex" href="#layanan">Info</a>
          <a className="inline-flex min-h-11 min-w-11 items-center justify-center px-1 text-brand transition-colors hover:underline active:text-brand-active" href="/login/">Masuk</a>
        </nav>
      </div>
    </header>
  );
}

export function HeroSection() {
  return (
    <section className="mx-auto max-w-[1240px] px-5 sm:px-10">
      <div className="grid items-center gap-8 py-12 md:py-20 lg:grid-cols-2 lg:gap-16 lg:py-28">
        <div>
          <h1 className="text-[clamp(2.55rem,5.2vw,3.75rem)] font-semibold leading-[1.06] tracking-[-0.055em]">
            Setiap rumah,<br /><span className="text-brand">jelas iurannya.</span>
          </h1>
          <p className="mb-7 mt-6 max-w-md text-base leading-relaxed text-text-secondary md:text-lg">
            Buat tagihan bulanan, hitung pemakaian air, dan lihat siapa yang sudah membayar dalam satu buku pembayaran.
          </p>
          <Actions />
        </div>
        <figure className="overflow-hidden rounded-xl border border-brand-border bg-brand-soft tabular-nums">
          <figcaption className="flex items-center justify-between bg-brand px-5 py-4 text-sm font-medium text-white sm:px-8">
            Buku pembayaran <span className="text-xs">Data ilustrasi</span>
          </figcaption>
          <div className="flex items-center justify-between gap-2 px-5 pt-7 sm:px-8">
            <div>
              <p className="text-sm text-text-secondary">Rumah</p>
              <p className="text-4xl font-semibold tracking-tighter text-text-primary sm:text-6xl">A-07</p>
            </div>
            <House />
          </div>
          <div className="border-t border-brand-border bg-canvas px-5 py-3 text-sm sm:px-8">
            <div className="flex justify-between border-b py-4 font-semibold"><span>Air PDAM</span><span>Juni 2026</span></div>
            <div className="flex justify-between border-b py-4 text-text-secondary"><span>Meter awal → akhir</span><span>120 → 145 m³</span></div>
            <div className="flex justify-between border-b py-4 text-text-secondary"><span>Pemakaian</span><span>25 m³ × Rp3.500</span></div>
            <div className="flex items-center justify-between py-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-soft px-3 py-1 text-sm font-medium text-success">
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                Lunas
              </span>
              <strong className="text-2xl tracking-tight">Rp87.500</strong>
            </div>
          </div>
        </figure>
      </div>
    </section>
  );
}
