// Mock database backed by localStorage for demo mode.
// Mirrors the real Prisma schema (subset of fields the UI needs).

export interface DemoHousehold {
  id: string;
  houseNumber: string;
  headOfFamily: string;
  phone: string | null;
  address: string | null;
  status: 'Active' | 'Vacant';
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoBillType {
  id: string;
  name: string;
  chargeType: 'Flat' | 'Variable';
  ratePerUnit: number;
  unit: string | null;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DemoRecord {
  id: string;
  householdId: string;
  billTypeId: string;
  periodMonth: string;
  totalAmount: number;
  ratePerUnitSnapshot: number;
  initialMeter: number | null;
  finalMeter: number | null;
  paymentStat: 'Paid' | 'Pending' | 'Overdue';
  paidAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoPaymentEvent {
  id: string;
  billRecordId: string;
  type: 'Paid' | 'Voided';
  amount: number;
  statusBefore: string;
  statusAfter: string;
  paidAt: string | null;
  reason: string | null;
  actorName: string;
  createdAt: string;
  periodMonth: string;
  houseNumber: string;
  headOfFamily: string;
  billTypeName: string;
}

export interface DemoDbShape {
  events?: DemoPaymentEvent[];
  rtName: string;
  households: DemoHousehold[];
  billTypes: DemoBillType[];
  records: DemoRecord[];
}

const KEY = 'rt-billing-demo-db';
const SCHEMA_VERSION = 2;
const DEFAULT_RT_NAME = 'RT Demo';

function rid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

function now(): string {
  return new Date().toISOString();
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

function overdueCutoff(periodMonth: string): number | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(periodMonth);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return Date.UTC(nextYear, nextMonth - 1, 11, 0, 0, 0, 0) - WIB_OFFSET_MS;
}

function effectivePaymentStat(record: DemoRecord, at: Date = new Date()): DemoRecord['paymentStat'] {
  if (record.paymentStat !== 'Pending') return record.paymentStat;
  const cutoff = overdueCutoff(record.periodMonth);
  if (cutoff === null) return record.paymentStat;
  return at.getTime() >= cutoff ? 'Overdue' : 'Pending';
}

function seed(): DemoDbShape {
  const t = now();
  const households: DemoHousehold[] = [
    { id: 'h-1', houseNumber: 'A-01', headOfFamily: 'Warga A-01', phone: '0812-0000-0001', address: 'Jl. Contoh No. 1', status: 'Active', notes: null, createdAt: t, updatedAt: t },
    { id: 'h-2', houseNumber: 'A-02', headOfFamily: 'Warga A-02', phone: '0812-0000-0002', address: 'Jl. Contoh No. 2', status: 'Active', notes: null, createdAt: t, updatedAt: t },
    { id: 'h-3', houseNumber: 'A-03', headOfFamily: 'Warga A-03', phone: '0812-0000-0003', address: 'Jl. Contoh No. 3', status: 'Active', notes: null, createdAt: t, updatedAt: t },
    { id: 'h-4', houseNumber: 'B-01', headOfFamily: 'Warga B-01', phone: '0812-0000-0004', address: 'Jl. Contoh No. 4', status: 'Active', notes: null, createdAt: t, updatedAt: t },
    { id: 'h-5', houseNumber: 'B-02', headOfFamily: 'Warga B-02', phone: '0812-0000-0005', address: 'Jl. Contoh No. 5', status: 'Vacant', notes: 'Sedang renovasi', createdAt: t, updatedAt: t },
  ];

  const billTypes: DemoBillType[] = [
    { id: 'bt-1', name: 'Iuran Keamanan', chargeType: 'Flat', ratePerUnit: 50000, unit: null, description: 'Iuran bulanan satpam dan keamanan lingkungan', isActive: true, createdAt: t, updatedAt: t },
    { id: 'bt-2', name: 'Iuran Kebersihan', chargeType: 'Flat', ratePerUnit: 25000, unit: null, description: 'Iuran bulanan pengangkutan sampah', isActive: true, createdAt: t, updatedAt: t },
    { id: 'bt-3', name: 'PDAM', chargeType: 'Variable', ratePerUnit: 3500, unit: 'm3', description: 'Tagihan air PDAM (variable, per meter kubik)', isActive: true, createdAt: t, updatedAt: t },
  ];

  // 2026-06 starts with 12 records (4 active × 3 types), some paid and some pending.
  // PDAM records start at amount 0; fill them through the meter editor.
  const period = '2026-06';
  const active = households.filter((h) => h.status === 'Active');
  const records: DemoRecord[] = [];
  let idx = 0;
  for (const h of active) {
    for (const bt of billTypes) {
      const isPaid = [0, 2, 5, 8, 10].includes(idx);
      const isMeter = bt.chargeType === 'Variable';
      const initialMeter = isMeter ? 100 + idx * 10 : null;
      const finalMeter = isMeter && isPaid ? initialMeter! + 10 : null;
      records.push({
        id: `r-${idx + 1}`,
        householdId: h.id,
        billTypeId: bt.id,
        periodMonth: period,
        totalAmount: bt.chargeType === 'Flat' ? bt.ratePerUnit : finalMeter !== null ? (finalMeter - initialMeter!) * bt.ratePerUnit : 0,
        ratePerUnitSnapshot: bt.ratePerUnit,
        initialMeter,
        finalMeter,
        paymentStat: isPaid ? 'Paid' : 'Pending',
        paidAt: isPaid ? t : null,
        notes: null,
        createdAt: t,
        updatedAt: t,
      });
      idx++;
    }
  }

  return { rtName: DEFAULT_RT_NAME, households, billTypes, records };
}

export function loadDemoDb(): DemoDbShape {
  if (typeof window === 'undefined') return seed();
  const raw = window.localStorage.getItem(KEY);
  if (!raw) {
    const fresh = seed();
    save(fresh);
    return fresh;
  }
  try {
    const parsed = JSON.parse(raw) as DemoDbShape & { _v?: number };
    if (parsed._v !== SCHEMA_VERSION) {
      const fresh = seed();
      save(fresh);
      return fresh;
    }
    return { ...parsed, rtName: parsed.rtName || DEFAULT_RT_NAME };
  } catch {
    const fresh = seed();
    save(fresh);
    return fresh;
  }
}

function save(db: DemoDbShape): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEY, JSON.stringify({ ...db, _v: SCHEMA_VERSION }));
}

let _db: DemoDbShape | null = null;
function db(): DemoDbShape {
  if (!_db) _db = loadDemoDb();
  return _db;
}

const byHouseNumber = new Intl.Collator('id', { numeric: true, sensitivity: 'base' });

function addEvent(record: DemoRecord, event: Pick<DemoPaymentEvent, 'type' | 'statusBefore' | 'statusAfter' | 'reason'>): void {
  const household = db().households.find((h) => h.id === record.householdId);
  (db().events ??= []).push({
    ...event, billRecordId: record.id, amount: record.totalAmount, paidAt: record.paidAt, periodMonth: record.periodMonth,
    houseNumber: household?.houseNumber ?? '-', headOfFamily: household?.headOfFamily ?? '-',
    billTypeName: db().billTypes.find((type) => type.id === record.billTypeId)?.name ?? '-',
    id: rid(), actorName: 'admin', createdAt: now() });
}

export function previousReading(householdId: string, billTypeId: string, period: string) {
  const previous = db().records
    .filter((r) => r.householdId === householdId && r.billTypeId === billTypeId && r.periodMonth < period)
    .sort((a, b) => b.periodMonth.localeCompare(a.periodMonth))[0];
  return previous ? { periodMonth: previous.periodMonth, initialMeter: previous.initialMeter, finalMeter: previous.finalMeter } : null;
}

function newRecord(householdId: string, period: string, type: { id: string; chargeType: 'Flat' | 'Variable'; rate: number }): DemoRecord {
  const t = now();
  const variable = type.chargeType === 'Variable';
  return {
    id: rid(), householdId, billTypeId: type.id, periodMonth: period, totalAmount: variable ? 0 : type.rate, ratePerUnitSnapshot: type.rate,
    initialMeter: variable ? previousReading(householdId, type.id, period)?.finalMeter ?? null : null, finalMeter: null,
    paymentStat: 'Pending', paidAt: null, notes: null, createdAt: t, updatedAt: t,
  };
}

function commit(): void {
  if (_db) save(_db);
}

export const demoDb = {
  reset(): void {
    _db = seed();
    commit();
  },
  getRtName(): string {
    return db().rtName || DEFAULT_RT_NAME;
  },
  renameRt(name: string): string {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Nama RT wajib diisi');
    if (trimmed.length > 100) throw new Error('Nama RT maksimal 100 karakter');
    if (/[\u0000-\u001f\u007f]/.test(trimmed)) throw new Error('Nama RT tidak boleh berisi karakter kontrol');
    if (/:\/\/|www\./i.test(trimmed)) throw new Error('Nama RT tidak boleh berisi tautan');
    db().rtName = trimmed;
    commit();
    return trimmed;
  },
  listHouseholds(): DemoHousehold[] {
    return [...db().households].sort((a, b) => byHouseNumber.compare(a.houseNumber, b.houseNumber));
  },
  getHousehold(id: string): DemoHousehold | undefined {
    return db().households.find((h) => h.id === id);
  },
  createHousehold(input: Omit<DemoHousehold, 'id' | 'createdAt' | 'updatedAt'>): DemoHousehold {
    const t = now();
    const h: DemoHousehold = { ...input, id: rid(), createdAt: t, updatedAt: t };
    db().households.push(h);
    commit();
    return h;
  },
  updateHousehold(id: string, input: Partial<DemoHousehold>): DemoHousehold | undefined {
    const h = db().households.find((x) => x.id === id);
    if (!h) return undefined;
    Object.assign(h, input, { updatedAt: now() });
    commit();
    return h;
  },
  deleteHousehold(id: string): boolean {
    const before = db().households.length;
    db().households = db().households.filter((x) => x.id !== id);
    const ok = db().households.length < before;
    if (ok) commit();
    return ok;
  },

  listBillTypes(): DemoBillType[] {
    return db().billTypes;
  },
  createBillType(input: { name: string; chargeType: 'Flat' | 'Variable'; ratePerUnit: number; unit?: string | null; isActive?: boolean }): DemoBillType {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (!name) throw new Error('Nama iuran wajib diisi');
    if (name.length > 100) throw new Error('Nama iuran maksimal 100 karakter');
    if (input.chargeType !== 'Flat' && input.chargeType !== 'Variable') throw new Error('Jenis iuran tidak valid');
    if (!Number.isFinite(input.ratePerUnit) || input.ratePerUnit < 0) throw new Error('Tarif tidak valid');
    const unit = typeof input.unit === 'string' ? input.unit.trim() || null : null;
    if (unit && unit.length > 20) throw new Error('Satuan maksimal 20 karakter');
    if (db().billTypes.some((type) => type.name === name)) throw new Error('Nama iuran sudah dipakai.');
    const t = now();
    const type: DemoBillType = {
      id: rid(),
      name,
      chargeType: input.chargeType,
      ratePerUnit: input.ratePerUnit,
      unit,
      description: null,
      isActive: input.isActive ?? true,
      createdAt: t,
      updatedAt: t,
    };
    db().billTypes.push(type);
    commit();
    return type;
  },
  updateBillType(id: string, input: { ratePerUnit: number; isActive: boolean }): DemoBillType {
    const type = db().billTypes.find((item) => item.id === id);
    if (!type) throw new Error('Jenis iuran tidak ditemukan');
    if (!Number.isFinite(input.ratePerUnit) || input.ratePerUnit < 0 || typeof input.isActive !== 'boolean') throw new Error('Tarif atau status aktif tidak valid');
    Object.assign(type, input, { updatedAt: now() });
    commit();
    return type;
  },

  listRecords(period?: string, at: Date = new Date()): DemoRecord[] {
    return db()
      .records.filter((r) => (period ? r.periodMonth === period : true))
            .sort((a, b) => {
        const house = (r: DemoRecord) => db().households.find((h) => h.id === r.householdId)?.houseNumber ?? '';
        return a.periodMonth.localeCompare(b.periodMonth) || byHouseNumber.compare(house(a), house(b));
      })
      .map((r) => ({ ...r, paymentStat: effectivePaymentStat(r, at) }));
  },
  getRecord(id: string): DemoRecord | undefined {
    return db().records.find((r) => r.id === id);
  },
  initializePeriod(period: string): { created: number; period: string } {
    if (db().records.some((r) => r.periodMonth === period)) {
      throw new Error(`Tagihan periode ${period} sudah dibuat`);
    }
    const active = db().households.filter((h) => h.status === 'Active');
    const types = db().billTypes.filter((type) => type.isActive);
    const created = active.flatMap((h) => types.map((type) => newRecord(h.id, period, { id: type.id, chargeType: type.chargeType, rate: type.ratePerUnit })));
    db().records.push(...created);
    commit();
    return { created: created.length, period };
  },
  completePeriod(period: string): { created: number; households: number; period: string } {
    const existing = db().records.filter((r) => r.periodMonth === period);
    if (existing.length === 0) throw new Error(`Tagihan periode ${period} belum dibuat`);
    const types = db().billTypes.flatMap((type) => {
      const sample = existing.find((r) => r.billTypeId === type.id);
      return sample ? [{ id: type.id, chargeType: type.chargeType, rate: sample.ratePerUnitSnapshot }] : [];
    });
    const late = db().households.filter((h) => h.status === 'Active' && !existing.some((r) => r.householdId === h.id));
    const created = late.flatMap((h) => types.map((type) => newRecord(h.id, period, type)));
    db().records.push(...created);
    commit();
    return { created: created.length, households: late.length, period };
  },
  resetPeriod(period: string): { deleted: number; period: string } {
    const paid = db().records.filter((r) => r.periodMonth === period && r.paymentStat === 'Paid');
    if (paid.length > 0) {
      throw new Error(`Periode ${period} tidak dapat diatur ulang karena sudah memiliki ${paid.length} tagihan lunas`);
    }
    if (db().events?.some((e) => e.periodMonth === period)) {
      throw new Error(`Periode ${period} tidak dapat diatur ulang karena memiliki riwayat pembayaran`);
    }
    const before = db().records.length;
    db().records = db().records.filter((r) => r.periodMonth !== period);
    const deleted = before - db().records.length;
    commit();
    return { deleted, period };
  },
  updateMeter(id: string, initial: number, final: number, notes?: string | null, at: Date = new Date()): DemoRecord & { nextPeriodToCheck: string | null } {
    const r = db().records.find((x) => x.id === id);
    if (!r) throw new Error('Tagihan tidak ditemukan');
    if (r.paymentStat === 'Paid') throw new Error('Tagihan yang sudah lunas tidak dapat diubah');
    if (!Number.isInteger(initial) || !Number.isInteger(final) || initial < 0 || final < 0) throw new Error('Angka meter tidak valid');
    if (final < initial) throw new Error('Meter akhir tidak boleh kurang dari meter awal');
    const bt = db().billTypes.find((b) => b.id === r.billTypeId);
    if (!bt) throw new Error('Jenis iuran tidak ditemukan');
    if (bt.chargeType !== 'Variable') throw new Error('Angka meter hanya berlaku untuk iuran per meter, seperti PDAM');
    const delta = final - initial;
    Object.assign(r, {
      initialMeter: initial,
      finalMeter: final,
      totalAmount: r.ratePerUnitSnapshot * delta,
      notes: notes ?? null,
      updatedAt: now(),
    });
    const next = db().records
      .filter((x) => x.householdId === r.householdId && x.billTypeId === r.billTypeId && x.periodMonth > r.periodMonth)
      .sort((x, y) => x.periodMonth.localeCompare(y.periodMonth))[0];
    if (next && next.finalMeter === null && next.paymentStat !== 'Paid') next.initialMeter = final;
    commit();
    const nextPeriodToCheck = next && next.finalMeter !== null && next.initialMeter !== final ? next.periodMonth : null;
    return { ...r, paymentStat: effectivePaymentStat(r, at), nextPeriodToCheck };
  },
  markPaid(id: string): DemoRecord {
    const r = db().records.find((x) => x.id === id);
    if (!r) throw new Error('Tagihan tidak ditemukan');
    if (r.paymentStat === 'Paid') return r;
    const type = db().billTypes.find((item) => item.id === r.billTypeId);
    if (type?.chargeType === 'Variable' && (r.initialMeter === null || r.finalMeter === null || r.finalMeter < r.initialMeter)) throw new Error('Isi dan simpan meter awal dan akhir sebelum menandai lunas');
    const statusBefore = effectivePaymentStat(r, new Date());
    r.paymentStat = 'Paid';
    r.paidAt = now();
    r.updatedAt = now();
    addEvent(r, { type: 'Paid', statusBefore, statusAfter: 'Paid', reason: null });
    commit();
    return r;
  },
  voidPayment(id: string, reason: string, at: Date = new Date()): DemoRecord {
    const r = db().records.find((x) => x.id === id);
    if (!r) throw new Error('Tagihan tidak ditemukan');
    if (r.paymentStat !== 'Paid') throw new Error('Tagihan ini belum lunas, jadi tidak ada pembayaran untuk dibatalkan');
    if (reason.trim().length < 5) throw new Error('Tulis alasan pembatalan, minimal 5 huruf');
    const statusAfter = effectivePaymentStat({ ...r, paymentStat: 'Pending' }, at);
    addEvent(r, { type: 'Voided', statusBefore: 'Paid', statusAfter, reason: reason.trim() });
    Object.assign(r, { paymentStat: 'Pending', paidAt: null, updatedAt: now() });
    commit();
    return { ...r, paymentStat: statusAfter };
  },
  listEvents(period: string): DemoPaymentEvent[] {
    return (db().events ?? []).filter((event) => event.periodMonth === period).reverse();
  },
  listAvailablePeriods(): string[] {
    return Array.from(new Set(db().records.map((r) => r.periodMonth))).sort().reverse();
  },
  computeKpi(period: string, at: Date = new Date()): {
    period: string;
    totalBilled: number;
    totalCollected: number;
    totalArrears: number;
    collectionRate: number;
    paidCount: number;
    pendingCount: number;
    overdueCount: number;
    totalCount: number;
  } {
    const recs = db().records.filter((r) => r.periodMonth === period);
    let totalBilled = 0;
    let totalCollected = 0;
    let paidCount = 0;
    let pendingCount = 0;
    let overdueCount = 0;
    let totalArrears = 0;
    for (const r of recs) {
      totalBilled += r.totalAmount;
      const status = effectivePaymentStat(r, at);
      if (status === 'Paid') {
        totalCollected += r.totalAmount;
        paidCount++;
      }
      if (status === 'Pending') pendingCount++;
      if (status === 'Overdue') { overdueCount++; totalArrears += r.totalAmount; }
    }
    const collectionRate = totalBilled > 0 ? totalCollected / totalBilled : 0;
    return {
      period,
      totalBilled: round2(totalBilled),
      totalCollected: round2(totalCollected),
      totalArrears: round2(totalArrears),
      collectionRate: Math.round(collectionRate * 10000) / 10000,
      paidCount,
      pendingCount,
      overdueCount,
      totalCount: recs.length,
    };
  },
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
