'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui';
import { SectionHeading } from './shared';
import { IconDashboard, IconHouseholds, IconLedger, IconReceipt } from '@/components/icons';

type TabId = 'dashboard' | 'warga' | 'tagihan' | 'buku-besar';

const TABS: { id: TabId; label: string; Icon: typeof IconDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', Icon: IconDashboard },
  { id: 'warga', label: 'Warga', Icon: IconHouseholds },
  { id: 'tagihan', label: 'Tagihan', Icon: IconReceipt },
  { id: 'buku-besar', label: 'Buku Besar', Icon: IconLedger },
];

const kpis = [
  { label: 'Total ditagih', value: 'Rp 4.250.000,00', sub: '17 warga · Juni 2026' },
  { label: 'Terkumpul', value: 'Rp 3.800.000,00', sub: '89,4% rasio koleksi' },
  { label: 'Tertunggak', value: 'Rp 450.000,00', sub: '2 warga terlambat' },
  { label: 'Rasio koleksi', value: '89,4%', sub: 'Naik 3,2% dari Mei' },
];

const transactions = [
  ['A-01', 'Budi Santoso', 'PDAM', 'Rp 87.500,00', 'Lunas'],
  ['A-01', 'Budi Santoso', 'Keamanan', 'Rp 50.000,00', 'Lunas'],
  ['A-02', 'Siti Aminah', 'Kebersihan', 'Rp 25.000,00', 'Menunggu'],
  ['A-03', 'Joko Widodo', 'PDAM', 'Rp 52.500,00', 'Terlambat'],
  ['B-01', 'Dewi Lestari', 'Keamanan', 'Rp 50.000,00', 'Lunas'],
];

const households = [
  ['A-01', 'Budi Santoso', '0812-3456-7001', 'Active'],
  ['A-02', 'Siti Aminah', '0812-3456-7002', 'Active'],
  ['A-03', 'Joko Widodo', '0812-3456-7003', 'Active'],
  ['B-01', 'Dewi Lestari', '0812-3456-7004', 'Active'],
  ['B-02', 'Ahmad Fauzi', '0812-3456-7005', 'Vacant'],
];

const billTypes = [
  { name: 'Iuran Keamanan', type: 'Flat', rate: 'Rp 50.000,00', unit: 'per warga / bulan' },
  { name: 'Iuran Kebersihan', type: 'Flat', rate: 'Rp 25.000,00', unit: 'per warga / bulan' },
  { name: 'PDAM', type: 'Variable', rate: 'Rp 3.500,00', unit: 'per m³' },
];

const ledger = [
  ['A-01', 'PDAM', 'Rp 87.500,00', 'Lunas', '15 Jun 2026, 10.00'],
  ['A-01', 'Keamanan', 'Rp 50.000,00', 'Lunas', '15 Jun 2026, 10.00'],
  ['A-02', 'Kebersihan', 'Rp 25.000,00', 'Menunggu', '—'],
  ['A-03', 'PDAM', 'Rp 52.500,00', 'Terlambat', '—'],
  ['B-01', 'Keamanan', 'Rp 50.000,00', 'Lunas', '16 Jun 2026, 09.15'],
];

function statusVariant(status: string): 'paid' | 'pending' | 'overdue' | 'active' | 'vacant' {
  if (status === 'Lunas') return 'paid';
  if (status === 'Menunggu') return 'pending';
  if (status === 'Terlambat') return 'overdue';
  if (status === 'Active') return 'active';
  return 'vacant';
}

function PanelHeader({ title, meta }: { title: string; meta: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
      <span className="rounded-md border border-border bg-surface px-2 py-1 text-[11px] font-medium text-text-secondary">
        {meta}
      </span>
    </div>
  );
}

function DashboardPanel() {
  return (
    <>
      <PanelHeader title="Dashboard" meta="Juni 2026" />
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {kpis.map(({ label, value, sub }) => (
          <div key={label} className="rounded-md bg-surface p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-text-muted">{label}</p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-text-primary">{value}</p>
            <p className="mt-0.5 text-[11px] text-text-muted">{sub}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 overflow-hidden border-t border-border">
        <div className="flex items-center justify-between border-b border-border bg-surface px-3 py-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">Matriks transaksi</span>
          <span className="text-[11px] text-text-muted">5 dari 17</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-surface">
                <th className="px-3 py-2 text-left font-medium text-text-muted">Rumah</th>
                <th className="px-3 py-2 text-left font-medium text-text-muted">Warga</th>
                <th className="px-3 py-2 text-left font-medium text-text-muted">Layanan</th>
                <th className="px-3 py-2 text-right font-medium text-text-muted">Jumlah</th>
                <th className="px-3 py-2 text-left font-medium text-text-muted">Status</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map(([house, name, service, amount, status]) => (
                <tr key={`${house}-${service}`} className="border-b border-border last:border-0">
                  <td className="whitespace-nowrap px-3 py-2 font-mono font-medium text-text-primary">{house}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-text-secondary">{name}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-text-secondary">{service}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right font-mono text-text-primary">{amount}</td>
                  <td className="px-3 py-2">
                    <Badge variant={statusVariant(status)}>{status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function WargaPanel() {
  return (
    <>
      <PanelHeader title="Warga" meta="5 rumah terdaftar" />
      <div className="overflow-hidden border-t border-border">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-surface">
                <th className="px-3 py-2 text-left font-medium text-text-muted">No. rumah</th>
                <th className="px-3 py-2 text-left font-medium text-text-muted">Kepala keluarga</th>
                <th className="px-3 py-2 text-left font-medium text-text-muted">Telepon</th>
                <th className="px-3 py-2 text-left font-medium text-text-muted">Status</th>
              </tr>
            </thead>
            <tbody>
              {households.map(([house, name, phone, status]) => (
                <tr key={house} className="border-b border-border last:border-0">
                  <td className="whitespace-nowrap px-3 py-2 font-mono font-medium text-text-primary">{house}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-text-secondary">{name}</td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-text-secondary">{phone}</td>
                  <td className="px-3 py-2">
                    <Badge variant={statusVariant(status)}>{status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function TagihanPanel() {
  return (
    <>
      <PanelHeader title="Jenis iuran" meta="3 jenis aktif" />
      <div className="grid gap-3 sm:grid-cols-3">
        {billTypes.map(({ name, type, rate, unit }) => (
          <div key={name} className="rounded-md bg-surface p-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-sm font-semibold text-text-primary">{name}</p>
              <Badge>{type}</Badge>
            </div>
            <p className="mt-2 text-base font-semibold tabular-nums text-text-primary">{rate}</p>
            <p className="text-[11px] text-text-muted">{unit}</p>
            <div className="mt-3 flex items-center gap-2">
              <Badge variant="active">Active</Badge>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 rounded-lg bg-surface px-3.5 py-3 text-xs leading-relaxed text-text-secondary">
        Perubahan tarif berlaku untuk periode berikutnya. Tagihan yang sudah dibuat tetap memakai tarif saat periode
        tersebut diinisialisasi.
      </p>
    </>
  );
}

function BukuBesarPanel() {
  return (
    <>
      <PanelHeader title="Buku besar" meta="Juni 2026" />
      <div className="overflow-hidden border-t border-border">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-surface">
                <th className="px-3 py-2 text-left font-medium text-text-muted">Rumah</th>
                <th className="px-3 py-2 text-left font-medium text-text-muted">Layanan</th>
                <th className="px-3 py-2 text-right font-medium text-text-muted">Jumlah</th>
                <th className="px-3 py-2 text-left font-medium text-text-muted">Status</th>
                <th className="px-3 py-2 text-right font-medium text-text-muted">Dibayar</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map(([house, service, amount, status, paidAt]) => (
                <tr key={`${house}-${service}`} className="border-b border-border last:border-0">
                  <td className="whitespace-nowrap px-3 py-2 font-mono font-medium text-text-primary">{house}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-text-secondary">{service}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right font-mono text-text-primary">{amount}</td>
                  <td className="px-3 py-2">
                    <Badge variant={statusVariant(status)}>{status}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right text-text-secondary">{paidAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export function PreviewSection() {
  const [active, setActive] = useState<TabId>('dashboard');

  function onTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (e.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    else return;
    e.preventDefault();
    const tab = TABS[next]!;
    setActive(tab.id);
    document.getElementById(`preview-tab-${tab.id}`)?.focus();
  }

  return (
    <section id="dashboard" className="scroll-mt-16 border-b border-border bg-surface py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <SectionHeading
          title="Antarmuka admin yang benar-benar dipakai"
          subtitle="Pilih menu untuk melihat tampilan Dashboard, Warga, Tagihan, dan Buku Besar. Semua data di bawah adalah ilustrasi."
        />

        <div className="mt-10 overflow-hidden rounded-xl border border-border bg-canvas">
          <div className="flex items-center gap-2 border-b border-border bg-surface px-4 py-2.5">
            <span className="h-3 w-3 rounded-full bg-danger/40" />
            <span className="h-3 w-3 rounded-full bg-warning/40" />
            <span className="h-3 w-3 rounded-full bg-success/40" />
            <span className="ml-3 truncate font-mono text-xs text-text-muted">app.rt-billing.id/dashboard</span>
          </div>

          <div className="flex flex-col md:flex-row">
            <div
              role="tablist"
              aria-label="Pratinjau halaman"
              className="flex gap-1 overflow-x-auto border-b border-border bg-surface p-2 md:w-48 md:shrink-0 md:flex-col md:border-b-0 md:border-r md:p-3"
            >
              {TABS.map(({ id, label, Icon }, index) => {
                const selected = active === id;
                return (
                  <button
                    key={id}
                    id={`preview-tab-${id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls="preview-panel"
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActive(id)}
                    onKeyDown={(e) => onTabKeyDown(e, index)}
                    className={`flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                      selected
                        ? 'bg-brand-soft font-semibold text-brand'
                        : 'text-text-secondary hover:bg-canvas hover:text-text-primary'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {label}
                  </button>
                );
              })}
            </div>

            <div
              id="preview-panel"
              role="tabpanel"
              aria-labelledby={`preview-tab-${active}`}
              className="min-h-[420px] min-w-0 flex-1 overflow-x-auto p-4 md:p-6"
            >
              <div key={active} className="motion-safe:animate-fade-in">
                {active === 'dashboard' && <DashboardPanel />}
                {active === 'warga' && <WargaPanel />}
                {active === 'tagihan' && <TagihanPanel />}
                {active === 'buku-besar' && <BukuBesarPanel />}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
