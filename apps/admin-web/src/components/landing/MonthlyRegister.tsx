import { Check, Droplet } from './shared';

// Snapshot of the June 2026 demo fixture for B-01 after saving a final reading of 222.
// Keep the public example independent of the visitor's browser data.
const initialMeter = 210;
const finalMeter = 222;
const usage = finalMeter - initialMeter;
const rate = 3500;
const subdivisions = 5;
const tickCount = usage * subdivisions;
const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

const charges = [
  { name: 'Air PDAM', detail: `${usage} m³ × ${rupiah.format(rate)}`, amount: usage * rate, paid: false },
  { name: 'Keamanan', detail: 'Iuran tetap', amount: 50000, paid: false },
  { name: 'Kebersihan', detail: 'Iuran tetap', amount: 25000, paid: true },
];
const total = charges.reduce((sum, charge) => sum + charge.amount, 0);
const paid = charges.reduce((sum, charge) => sum + (charge.paid ? charge.amount : 0), 0);

function MeterReading() {
  return (
    <figure aria-label="Meter PDAM" className="m-auto w-full max-w-[17rem] [container-type:inline-size] [@container(min-width:43rem)]:max-w-[25rem]">
      <div className="relative flex flex-col items-center justify-end [@container(min-width:14rem)]:aspect-[2/1]">
        <svg aria-hidden="true" viewBox="0 0 360 180" className="absolute inset-0 hidden h-full w-full [@container(min-width:14rem)]:block" fill="none" stroke="currentColor">
          <path d="M9 178a171 171 0 0 1 342 0" strokeWidth="14" className="text-blue-400" />
          {/* Each interval between long ticks represents one cubic metre. */}
          {Array.from({ length: tickCount + 1 }, (_, tick) => {
            const major = tick % subdivisions === 0;
            return (
              <line
                key={tick}
                transform={`rotate(${tick * 180 / tickCount} 180 178)`}
                x1="23" x2={major ? 46 : 32} y1="178" y2="178"
                strokeWidth={major ? 3 : 1.5}
                className={major ? 'text-white' : 'text-blue-200'}
              />
            );
          })}
        </svg>
        <p className="flex items-center justify-center gap-1 text-[clamp(0.875rem,5cqi,1.125rem)] font-medium leading-tight text-blue-200">
          <Droplet className="hidden h-[1.2em] w-[1.2em] [@container(min-width:16rem)]:block" /> Pemakaian
        </p>
        <p className="mt-1 flex items-baseline gap-2 leading-none">
          <strong className="text-[clamp(2rem,23cqi,6rem)] font-semibold tracking-[-0.04em]">{usage}</strong>{' '}
          <span className="text-[max(0.875rem,8cqi)] font-medium">m³</span>
        </p>
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-2 text-border [@container(min-width:18rem)]:mt-4">
        <p>Awal <strong className="block text-lg font-semibold text-white lg:text-2xl">{initialMeter} m³</strong></p>
        <p className="text-right">Akhir <strong className="block text-lg font-semibold text-white lg:text-2xl">{finalMeter} m³</strong></p>
      </div>
    </figure>
  );
}

export function MonthlyRegister() {
  return (
    <section aria-labelledby="house" className="grid border-b-2 border-text-primary tabular-nums [@container(min-width:43rem)]:grid-cols-[40%_1fr]">
      <div className="flex flex-col gap-4 bg-text-primary p-4 text-white selection:bg-white selection:text-text-primary sm:gap-6 sm:p-6 [@container(min-width:56rem)]:p-9">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-text-secondary pb-3 sm:pb-6">
          <h2 id="house" className="text-xl font-semibold tracking-tight [@container(min-width:43rem)]:text-3xl">Rumah <span className="whitespace-nowrap">B-01</span></h2>
          <p className="text-border">Data simulasi</p>
        </div>
        <MeterReading />
      </div>

      <div className="flex flex-col justify-between [@container(min-width:43rem)]:border-t-2 [@container(min-width:43rem)]:border-text-primary [@container(min-width:43rem)]:pl-8 [@container(min-width:56rem)]:pl-12">
        <ul aria-label="Rincian tagihan" className="divide-y divide-border">
          {charges.map(({ name, detail, amount, paid }) => (
            <li key={name} className="grid-cols-[1fr_auto] items-baseline gap-x-2 gap-y-1 py-2.5 sm:py-5 lg:py-6 [@container(min-width:16rem)]:grid [@container(min-width:56rem)]:grid-cols-[1.25fr_1fr_auto] [@container(min-width:56rem)]:items-center">
              <h3 className="text-lg font-semibold leading-6 tracking-tight lg:text-xl">{name}</h3>
              <p className="col-start-1 row-start-2 text-text-secondary lg:text-[1rem]">{detail}</p>
              <p className="col-start-2 row-start-1 text-right text-lg font-semibold tracking-tight lg:text-2xl [@container(min-width:56rem)]:col-start-3 [@container(min-width:56rem)]:row-[1/3]">
                {rupiah.format(amount)}
              </p>
              <p className="col-start-2 row-start-2 justify-self-end text-right text-text-secondary [@container(min-width:56rem)]:row-[1/3] [@container(min-width:56rem)]:justify-self-start">
                {paid ? <strong className="flex items-center justify-end gap-1 font-semibold text-emerald-700"><Check className="h-5 w-5" /> Lunas</strong> : 'Belum dibayar'}
              </p>
            </li>
          ))}
        </ul>

        <dl className="border-t border-text-primary py-4 sm:text-[1rem] lg:py-6 [&_dd]:ml-auto">
          <div className="flex flex-wrap justify-between gap-2">
            <dt>Total tagihan</dt>
            <dd>{rupiah.format(total)}</dd>
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-2 text-text-secondary">
            <dt>Pembayaran tercatat</dt>
            <dd>− {rupiah.format(paid)}</dd>
          </div>
          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-t border-dashed border-text-secondary pt-4 font-semibold tracking-tight sm:mt-6 sm:pt-6">
            <dt className="text-lg sm:text-xl">Sisa tagihan</dt>
            <dd className="text-[clamp(1.5rem,8.5cqi,3.75rem)] font-bold leading-none tracking-[-0.04em] [@container(min-width:43rem)]:text-[clamp(2.25rem,5cqi,3.75rem)]">{rupiah.format(total - paid)}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
