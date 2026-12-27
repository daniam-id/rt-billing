const rules = [
  {
    title: 'Data tiap RT terpisah',
    body: 'Warga, tarif, dan tagihan disimpan per RT. Akun hanya membaca RT-nya sendiri, dan nomor milik RT lain dijawab tidak ditemukan.',
  },
  {
    title: 'Tagihan lunas terkunci',
    body: 'Setelah ditandai lunas, meter dan nominal tagihan tidak bisa diubah. Periode yang sudah punya tagihan lunas tidak bisa di-reset.',
  },
  {
    title: 'Tarif tersimpan per periode',
    body: 'Saat tagihan dibuat, tarif dan jenis iuran disalin ke setiap tagihan. Perubahan tarif hanya berlaku untuk periode berikutnya.',
  },
];

export function DataRulesSection() {
  return (
    <section id="aturan" className="border-b border-border bg-surface">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-16 sm:px-10 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:gap-14 lg:py-24">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Aturan data yang dijaga sistem.</h2>
          <p className="mt-4 max-w-sm text-base leading-relaxed text-text-secondary">
            Tiga hal yang berlaku di setiap RT dan setiap periode.
          </p>
        </div>
        <ol className="divide-y divide-border border-y border-border">
          {rules.map((rule, index) => (
            <li key={rule.title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 py-5 sm:grid-cols-[3rem_minmax(0,1fr)] sm:gap-4">
              <span aria-hidden="true" className="font-mono text-xs font-medium text-text-muted">{String(index + 1).padStart(2, '0')}</span>
              <div>
                <h3 className="text-base font-semibold text-text-primary">{rule.title}</h3>
                <p className="mt-1.5 max-w-xl text-sm leading-6 text-text-secondary">{rule.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
