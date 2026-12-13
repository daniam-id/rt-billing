// Snapshot of the June 2026 demo fixture for B-01 after saving a final reading of 222.
// Keep the public example independent of the visitor's browser data.
const initialMeter = 210;
const finalMeter = 222;
const usage = finalMeter - initialMeter;
const rate = 3500;
const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

const charges = [
  { name: 'Keamanan', detail: 'Iuran tetap', amount: 50000, paid: false },
  { name: 'Kebersihan', detail: 'Iuran tetap', amount: 25000, paid: true },
  { name: 'Air PDAM', detail: `${usage} m³ × ${rupiah.format(rate)}`, amount: usage * rate, paid: false },
];
const total = charges.reduce((sum, charge) => sum + charge.amount, 0);
const paid = charges.reduce((sum, charge) => sum + (charge.paid ? charge.amount : 0), 0);

export function MonthlyRegister() {
  return (
    <section aria-labelledby="house" className="grid border-y-2 border-text-primary tabular-nums [@container(min-width:43rem)]:grid-cols-[28%_1fr]">
      <div className="flex flex-col justify-between gap-5 border-b border-border bg-surface px-4 py-5 sm:p-6 [@container(min-width:43rem)]:border-b-0 [@container(min-width:43rem)]:border-r [@container(min-width:56rem)]:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 [@container(min-width:43rem)]:block">
          <h2 id="house" className="text-xl font-semibold tracking-tight">
            Rumah <span className="[@container(min-width:43rem)]:block [@container(min-width:43rem)]:text-5xl [@container(min-width:43rem)]:tracking-[-0.04em] [@container(min-width:56rem)]:text-7xl">B-01</span>
          </h2>
          <p className="text-text-secondary [@container(min-width:43rem)]:mt-3">Data simulasi</p>
        </div>
        <div>
          <h3 className="border-b border-slate-300 pb-2 font-semibold lg:text-[1rem]">Meter PDAM</h3>
          <dl className="mt-2 flex flex-wrap justify-between gap-2 lg:text-[1rem] [@container(min-width:43rem)]:flex-col [@container(min-width:43rem)]:gap-3 [@container(min-width:43rem)]:pt-2">
            {[
              ['Awal', initialMeter], ['Akhir', finalMeter], ['Pemakaian', usage],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col flex-wrap justify-between gap-1 [@container(min-width:43rem)]:flex-row">
                <dt className="text-text-secondary">{label}</dt>
                <dd className="font-semibold">{value} m³</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="[@container(min-width:43rem)]:pl-7 [@container(min-width:56rem)]:pl-10">
        <ul aria-label="Rincian tagihan" className="divide-y divide-border">
          {charges.map(({ name, detail, amount, paid }) => (
            <li key={name} className="grid-cols-[1fr_auto] items-baseline gap-x-2 gap-y-1 py-4 sm:py-5 lg:py-6 [@container(min-width:16rem)]:grid [@container(min-width:35rem)]:grid-cols-[1fr_1fr_auto] [@container(min-width:35rem)]:items-center">
              <h3 className="text-lg font-semibold leading-6 tracking-tight lg:text-xl">{name}</h3>
              <p className="col-start-1 row-start-2 text-text-secondary lg:text-[1rem]">{detail}</p>
              <p className="col-start-2 row-start-1 text-right text-lg font-semibold tracking-tight lg:text-2xl [@container(min-width:35rem)]:col-start-3 [@container(min-width:35rem)]:row-[1/3]">
                {rupiah.format(amount)}
              </p>
              <p className="col-start-2 row-start-2 text-right text-text-secondary lg:text-[1rem] [@container(min-width:35rem)]:row-[1/3] [@container(min-width:35rem)]:text-left">
                {paid ? <strong className="font-semibold text-text-primary">Lunas</strong> : 'Belum dibayar'}
              </p>
            </li>
          ))}
        </ul>

        <dl className="border-t border-text-primary py-5 sm:text-[1rem] lg:py-6">
          <div className="flex flex-wrap justify-between gap-2">
            <dt>Total tagihan</dt>
            <dd>{rupiah.format(total)}</dd>
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-2 text-text-secondary">
            <dt>Pembayaran tercatat</dt>
            <dd>− {rupiah.format(paid)}</dd>
          </div>
          <div className="mt-5 flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-4 font-semibold tracking-tight">
            <dt className="text-lg sm:text-xl">Sisa tagihan</dt>
            <dd className="text-2xl [@container(min-width:35rem)]:text-4xl [@container(min-width:56rem)]:text-5xl">{rupiah.format(total - paid)}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
