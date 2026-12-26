'use client';

import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui';
import { SectionHeading } from './shared';
import { FadeIn } from '@/components/motion/FadeIn';
import { useReveal } from '@/components/motion/useReveal';
import { gsap } from '@/lib/gsap';
import { MOTION, prefersReducedMotion } from '@/lib/motion';
import { IconDashboard, IconHouseholds, IconLedger, IconReceipt } from '@/components/icons';

type TabId = 'dashboard' | 'warga' | 'tagihan' | 'buku-besar';

const TABS: { id: TabId; label: string; Icon: typeof IconDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', Icon: IconDashboard },
  { id: 'warga', label: 'Warga', Icon: IconHouseholds },
  { id: 'tagihan', label: 'Tagihan', Icon: IconReceipt },
  { id: 'buku-besar', label: 'Buku besar', Icon: IconLedger },
];

const transactions = [
  ['A-01', 'Warga A-01', 'PDAM', 'Rp 87.500,00', 'Lunas'],
  ['A-01', 'Warga A-01', 'Keamanan', 'Rp 50.000,00', 'Lunas'],
  ['A-02', 'Warga A-02', 'Kebersihan', 'Rp 25.000,00', 'Menunggu'],
  ['A-03', 'Warga A-03', 'PDAM', 'Rp 52.500,00', 'Terlambat'],
  ['B-01', 'Warga B-01', 'Keamanan', 'Rp 50.000,00', 'Lunas'],
];

const households = [
  ['A-01', 'Warga A-01', '0812-0000-0001', 'Active'],
  ['A-02', 'Warga A-02', '0812-0000-0002', 'Active'],
  ['A-03', 'Warga A-03', '0812-0000-0003', 'Active'],
  ['B-01', 'Warga B-01', '0812-0000-0004', 'Active'],
  ['B-02', 'Warga B-02', '0812-0000-0005', 'Vacant'],
];

const billTypes = [
  { name: 'Iuran Keamanan', type: 'Flat', rate: 'Rp 50.000,00', unit: 'per warga / bulan' },
  { name: 'Iuran Kebersihan', type: 'Flat', rate: 'Rp 25.000,00', unit: 'per warga / bulan' },
  { name: 'PDAM', type: 'Variable', rate: 'Rp 3.500,00', unit: 'per m³' },
];

const ledger = [
  ['A-01', 'PDAM', 'Rp 87.500,00', 'Lunas', '15 Jun 2026, 10.00'],
  ['A-01', 'Keamanan', 'Rp 50.000,00', 'Lunas', '15 Jun 2026, 10.00'],
  ['A-02', 'Kebersihan', 'Rp 25.000,00', 'Menunggu', 'Belum dibayar'],
  ['A-03', 'PDAM', 'Rp 52.500,00', 'Terlambat', 'Belum dibayar'],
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
      <div className="overflow-hidden rounded-lg border border-border">
        <div className="grid sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="p-4">
            <p className="text-[11px] font-medium text-text-muted">Terkumpul</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-success">Rp 3.800.000,00</p>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="h-full w-[89%] rounded-full bg-brand" />
            </div>
            <p className="mt-1.5 text-[11px] text-text-muted">12 dari 17 tagihan lunas</p>
          </div>
          <div className="grid border-t border-border sm:border-l sm:border-t-0">
            <div className="flex items-baseline justify-between gap-2 border-b border-border px-4 py-2.5">
              <div>
                <p className="text-[11px] text-text-muted">Total ditagih</p>
                <p className="text-xs font-semibold tabular-nums text-text-primary">Rp 4.250.000,00</p>
              </div>
              <p className="text-[10px] text-text-muted">Juni 2026</p>
            </div>
            <div className="flex items-baseline justify-between gap-2 border-b border-border px-4 py-2.5">
              <div>
                <p className="text-[11px] text-text-muted">Tertunggak</p>
                <p className="text-xs font-semibold tabular-nums text-danger">Rp 450.000,00</p>
              </div>
              <p className="text-[10px] text-text-muted">2 warga terlambat</p>
            </div>
            <div className="flex items-baseline justify-between gap-2 px-4 py-2.5">
              <div>
                <p className="text-[11px] text-text-muted">Rasio koleksi</p>
                <p className="text-xs font-semibold tabular-nums text-text-primary">89,4%</p>
              </div>
              <p className="text-[10px] text-text-muted">Bagian dari total</p>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-4 overflow-hidden border-t border-border">
        <div className="flex items-center justify-between border-b border-border bg-surface px-3 py-2">
          <span className="text-[11px] font-semibold text-text-secondary">Transaksi</span>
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
  const introRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const tablistRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const firstRun = useRef(true);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  useReveal(introRef);
  useReveal(panelRef);

  function placeIndicator(animate: boolean) {
    const list = tablistRef.current;
    const indicator = indicatorRef.current;
    if (!list || !indicator) return;
    const button = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (!button || !button.offsetWidth) {
      gsap.set(indicator, { autoAlpha: 0 });
      return;
    }
    const next = {
      x: button.offsetLeft,
      y: button.offsetTop,
      width: button.offsetWidth,
      height: button.offsetHeight,
    };
    gsap.set(indicator, { autoAlpha: 1 });
    if (!animate || prefersReducedMotion()) {
      tweenRef.current?.kill();
      gsap.set(indicator, next);
      return;
    }
    tweenRef.current?.kill();
    tweenRef.current = gsap.to(indicator, {
      ...next,
      duration: 0.28,
      ease: MOTION.ease.outStrong,
      overwrite: 'auto',
    });
  }

  useEffect(() => {
    placeIndicator(!firstRun.current);
    firstRun.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  useEffect(() => {
    const list = tablistRef.current;
    if (!list) return;
    const observer = new ResizeObserver(() => placeIndicator(false));
    observer.observe(list);
    return () => {
      observer.disconnect();
      tweenRef.current?.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:gap-12 lg:px-8">
        <div ref={introRef} className="min-w-0">
          <SectionHeading
            size="md"
            title="Dashboard, warga, tagihan, dan buku besar"
            subtitle="Pilih halaman untuk melihat tampilannya. Semua angka dan nama di bawah adalah data ilustrasi."
          />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-text-secondary">
            Halaman ini tidak memuat data warga nyata. Setelah mendaftar, dashboard Anda hanya menampilkan data RT
            sendiri.
          </p>
        </div>

        <div ref={panelRef} className="min-w-0 overflow-hidden rounded-xl border border-border bg-canvas">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2.5">
            <p className="text-xs font-medium text-text-secondary">Pratinjau antarmuka</p>
            <span className="rounded-md border border-border bg-canvas px-2 py-0.5 text-[11px] text-text-muted">
              Data ilustrasi
            </span>
          </div>

          <div className="flex flex-col md:flex-row">
            <div
              ref={tablistRef}
              role="tablist"
              aria-label="Pratinjau halaman"
              className="relative flex gap-1 overflow-x-auto border-b border-border bg-surface p-2 md:w-48 md:shrink-0 md:flex-col md:border-b-0 md:border-r md:p-3"
            >
              <span
                ref={indicatorRef}
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 rounded-lg bg-brand-soft opacity-0"
              />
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
                    className={`relative z-10 flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors duration-150 ${
                      selected
                        ? 'font-semibold text-brand'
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
              className="min-h-[360px] min-w-0 flex-1 overflow-x-auto p-4 md:min-h-[440px] md:p-6"
            >
              <FadeIn key={active} y={6} duration={0.22}>
                {active === 'dashboard' && <DashboardPanel />}
                {active === 'warga' && <WargaPanel />}
                {active === 'tagihan' && <TagihanPanel />}
                {active === 'buku-besar' && <BukuBesarPanel />}
              </FadeIn>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
