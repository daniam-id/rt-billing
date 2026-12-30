import { expect, test } from '@playwright/test';
import axios from 'axios';
import { demoAdapter } from '../src/lib/demoAdapter';
import { demoDb, loadDemoDb } from '../src/lib/demoDb';

test.beforeEach(() => demoDb.reset());

test('demo honors period query params and rejects error envelopes', async () => {
  const client = axios.create({ adapter: demoAdapter });
  const response = await client.get('/api/v1/billing/records', { params: { period: '2099-01' } });
  expect(response.data.data).toEqual([]);
  await expect(client.put('/api/v1/billing/pay/missing')).rejects.toMatchObject({ response: { status: 404 } });
});

test('demo rates keep historical meter snapshots and payment timestamps', async () => {
  const client = axios.create({ adapter: demoAdapter });
  await client.post('/api/v1/billing/initialize', { period: '2099-01' });
  const record = demoDb.listRecords('2099-01').find((r) => r.billTypeId === 'bt-3')!;
  await client.put('/api/v1/bill-types/bt-3', { ratePerUnit: 9000, isActive: false });
  const metered = demoDb.updateMeter(record.id, 10, 11);
  expect(metered.totalAmount).toBe(3500);
  expect(metered).toMatchObject({ ratePerUnitSnapshot: 3500 });
  const paidAt = demoDb.markPaid(record.id).paidAt;
  expect(demoDb.markPaid(record.id).paidAt).toBe(paidAt);
  expect(() => demoDb.updateMeter(record.id, 10, 12)).toThrow(/sudah lunas/);
  expect(demoDb.computeKpi('2099-01')).toMatchObject({ totalArrears: 0, overdueCount: 0, pendingCount: 11 });
  const { data } = await client.get('/api/v1/bill-types');
  expect(data.data.find((t: { id: string }) => t.id === 'bt-3')).toMatchObject({ ratePerUnit: '9000', isActive: false });
});

test('demo RT name renames locally and persists to localStorage', async () => {
  const client = axios.create({ adapter: demoAdapter });
  const before = await client.get('/api/v1/rt');
  expect(before.data.data).toMatchObject({ name: 'RT Demo', username: 'admin' });
  const renamed = await client.put('/api/v1/rt', { name: 'RT 05 RW 10 Sukamaju' });
  expect(renamed.data.data.name).toBe('RT 05 RW 10 Sukamaju');
  expect(demoDb.getRtName()).toBe('RT 05 RW 10 Sukamaju');
  const after = await client.get('/api/v1/rt');
  expect(after.data.data.name).toBe('RT 05 RW 10 Sukamaju');
  await expect(client.put('/api/v1/rt', { name: '   ' })).rejects.toMatchObject({ response: { status: 400 } });

  const store = new Map<string, string>();
  const previous = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) },
  };
  try {
    demoDb.reset();
    demoDb.renameRt('RT 06 RW 11 Sukamaju');
    const saved = JSON.parse(store.get('rt-billing-demo-db')!);
    expect(saved._v).toBe(2);
    expect(saved.rtName).toBe('RT 06 RW 11 Sukamaju');
  } finally {
    (globalThis as { window?: unknown }).window = previous;
  }
});

test('demo old data without an RT name reads as RT Demo', () => {
  const store = new Map<string, string>();
  store.set('rt-billing-demo-db', JSON.stringify({ _v: 2, households: [], billTypes: [], records: [] }));
  const previous = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) },
  };
  try {
    const loaded = loadDemoDb();
    expect(loaded.rtName).toBe('RT Demo');
    expect(loaded.households).toEqual([]);
  } finally {
    (globalThis as { window?: unknown }).window = previous;
  }
});

test('demo bill type creation lists the new type and rejects duplicates', async () => {
  const client = axios.create({ adapter: demoAdapter });
  const created = await client.post('/api/v1/bill-types', { name: 'Iuran Parkir', chargeType: 'Flat', ratePerUnit: 15000, unit: null, isActive: true });
  expect(created.data.data).toMatchObject({ name: 'Iuran Parkir', chargeType: 'Flat', ratePerUnit: '15000', unit: null, isActive: true });
  const list = await client.get('/api/v1/bill-types');
  expect(list.data.data.find((type: { name: string }) => type.name === 'Iuran Parkir')).toBeTruthy();
  await expect(client.post('/api/v1/bill-types', { name: 'Iuran Parkir', chargeType: 'Flat', ratePerUnit: 1000 })).rejects.toMatchObject({ response: { status: 409 } });
  await expect(client.post('/api/v1/account/email', { newEmail: 'baru@contoh.id', password: 'password-benar-123' })).rejects.toMatchObject({ response: { status: 400, data: { error: 'Ganti email tidak tersedia di mode demo.' } } });
});

test('demo derives overdue status at the WIB boundary and keeps Paid paid', async () => {
  const client = axios.create({ adapter: demoAdapter });
  await client.post('/api/v1/billing/initialize', { period: '2099-01' });
  const before = new Date('2099-02-10T16:59:59.999Z');
  const exact = new Date('2099-02-10T17:00:00.000Z');
  expect(demoDb.listRecords('2099-01', before).every((r) => r.paymentStat === 'Pending')).toBe(true);
  expect(demoDb.computeKpi('2099-01', before)).toMatchObject({ overdueCount: 0, pendingCount: 12, totalArrears: 0 });
  const overdue = demoDb.listRecords('2099-01', exact);
  expect(overdue.every((r) => r.paymentStat === 'Overdue')).toBe(true);
  const kpi = demoDb.computeKpi('2099-01', exact);
  expect(kpi).toMatchObject({ overdueCount: 12, pendingCount: 0, paidCount: 0 });
  expect(kpi.totalArrears).toBe(kpi.totalBilled);
  const flat = overdue.find((r) => r.billTypeId === 'bt-1')!;
  expect(demoDb.getRecord(flat.id)?.paymentStat).toBe('Pending');
  const paid = demoDb.markPaid(flat.id);
  expect(paid.paymentStat).toBe('Paid');
  const after = demoDb.computeKpi('2099-01', exact);
  expect(after).toMatchObject({ paidCount: 1, overdueCount: 11, pendingCount: 0 });
  expect(after.totalCollected).toBe(50000);
  expect(after.totalArrears).toBe(250000);
});

test('demo reverses a payment with history, carries meters over and bills late households', () => {
  demoDb.initializePeriod('2099-01');
  const water = demoDb.listRecords('2099-01').find((r) => r.billTypeId === 'bt-3')!;
  demoDb.updateMeter(water.id, 10, 13);
  const { paidAt } = demoDb.markPaid(water.id);
  expect(() => demoDb.voidPayment(water.id, ' ')).toThrow(/alasan/);
  expect(demoDb.voidPayment(water.id, 'Salah pilih rumah')).toMatchObject({ paymentStat: 'Pending', paidAt: null, totalAmount: 10500 });
  expect(() => demoDb.voidPayment(water.id, 'Salah pilih rumah')).toThrow(/belum lunas/);
  expect(() => demoDb.resetPeriod('2099-01')).toThrow(/riwayat pembayaran/);
  expect(demoDb.listEvents('2099-01')).toMatchObject([{ type: 'Voided', paidAt, reason: 'Salah pilih rumah', amount: 10500 }, { type: 'Paid', paidAt }]);
  expect(demoDb.computeKpi('2099-01')).toMatchObject({ paidCount: 0, totalCollected: 0 });

  demoDb.initializePeriod('2099-02');
  expect(demoDb.listRecords('2099-02').find((r) => r.billTypeId === 'bt-3' && r.householdId === water.householdId)).toMatchObject({ initialMeter: 13, finalMeter: null });
  demoDb.initializePeriod('2099-03');
  const at = (period: string) => demoDb.listRecords(period).find((r) => r.billTypeId === 'bt-3' && r.householdId === water.householdId)!;
  expect(at('2099-03').initialMeter).toBeNull();
  expect(demoDb.updateMeter(at('2099-02').id, 13, 20).nextPeriodToCheck).toBeNull();
  expect(at('2099-03').initialMeter).toBe(20);
  demoDb.updateMeter(at('2099-03').id, 20, 25);
  expect(demoDb.updateMeter(at('2099-02').id, 13, 21).nextPeriodToCheck).toBe('2099-03');
  demoDb.updateBillType('bt-1', { ratePerUnit: 90000, isActive: true });
  const late = demoDb.createHousehold({ houseNumber: 'A-10', headOfFamily: 'Warga baru', status: 'Active' } as never);
  expect(demoDb.completePeriod('2099-02')).toMatchObject({ created: 3, households: 1 });
  expect(demoDb.listRecords('2099-02').find((r) => r.householdId === late.id && r.billTypeId === 'bt-1')).toMatchObject({ totalAmount: 50000 });
  expect(demoDb.completePeriod('2099-02').created).toBe(0);
  expect(demoDb.listHouseholds().map((h) => h.houseNumber)).toEqual(['A-01', 'A-02', 'A-03', 'A-10', 'B-01', 'B-02']);
});
