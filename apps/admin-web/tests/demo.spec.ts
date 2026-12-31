import { expect, test } from '@playwright/test';
import axios from 'axios';
import { demoAdapter } from '../src/lib/demoAdapter';
import { getPreviewLedger, resetPreviewLedger } from '../src/lib/preview/ledger';

test.beforeEach(() => resetPreviewLedger('normal'));

test('demo adapter isolates periods and returns API-shaped errors', async () => {
  const client = axios.create({ adapter: demoAdapter });
  const response = await client.get('/api/v1/billing/records', { params: { period: '2099-01' } });
  expect(response.data.data).toEqual([]);
  await expect(client.put('/api/v1/billing/pay/missing')).rejects.toMatchObject({ response: { status: 404 } });
});

test('demo adapter shares the preview ledger and preserves bill-rate snapshots', async () => {
  const client = axios.create({ adapter: demoAdapter });
  await client.post('/api/v1/billing/initialize', { period: '2027-01' });
  const current = getPreviewLedger();
  const item = current.bills.find((entry) => entry.p === '2027-01' && entry.d === 'air')!;
  const originalRate = item.rate;

  await client.put('/api/v1/bill-types/air', { ratePerUnit: 9000, isActive: false });
  const initialMeter = item.open ?? 10;
  const measured = await client.put(`/api/v1/billing/meter/${item.id}`, { initialMeter, finalMeter: initialMeter + 1 });
  expect(measured.data.data).toMatchObject({ totalAmount: String(originalRate), ratePerUnitSnapshot: String(originalRate) });

  const paid = await client.put(`/api/v1/billing/pay/${item.id}`);
  const repeated = await client.put(`/api/v1/billing/pay/${item.id}`);
  expect(paid.data.data.paymentStat).toBe('Paid');
  expect(repeated.data.data.paidAt).toBe(paid.data.data.paidAt);
  await expect(client.put(`/api/v1/billing/meter/${item.id}`, { initialMeter, finalMeter: initialMeter + 2 }))
    .rejects.toMatchObject({ response: { status: 400 } });
});

test('demo RT settings stay in local storage and are shared with the preview', async () => {
  const store = new Map<string, string>();
  const globals = globalThis as { window?: unknown };
  const previous = globals.window;
  globals.window = {
    location: { search: '' },
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    },
  };
  try {
    resetPreviewLedger('normal');
    const client = axios.create({ adapter: demoAdapter });
    const renamed = await client.put('/api/v1/rt', { name: 'RT 06 RW 11 Sukamaju' });
    expect(renamed.data.data.name).toBe('RT 06 RW 11 Sukamaju');
    expect(JSON.parse(store.get('rtb1:normal')!).rt.name).toBe('RT 06 RW 11 Sukamaju');

    resetPreviewLedger('besar');
    const loaded = await client.get('/api/v1/rt');
    expect(loaded.data.data.name).toBe('RT 06 RW 11 Sukamaju');
    await expect(client.put('/api/v1/rt', { name: '   ' })).rejects.toMatchObject({ response: { status: 400 } });
  } finally {
    globals.window = previous;
  }
});

test('demo bill type creation rejects duplicate names and blocks unsupported email changes', async () => {
  const client = axios.create({ adapter: demoAdapter });
  const created = await client.post('/api/v1/bill-types', { name: 'Iuran Parkir', chargeType: 'Flat', ratePerUnit: 15000, unit: null, isActive: true });
  expect(created.data.data).toMatchObject({ name: 'Iuran Parkir', chargeType: 'Flat', ratePerUnit: '15000', unit: null, isActive: true });
  await expect(client.post('/api/v1/bill-types', { name: 'Iuran Parkir', chargeType: 'Flat', ratePerUnit: 1000 }))
    .rejects.toMatchObject({ response: { status: 409 } });
  await expect(client.post('/api/v1/account/email', { newEmail: 'baru@contoh.id', password: 'password-benar-123' }))
    .rejects.toMatchObject({ response: { status: 400, data: { error: 'Ganti email tidak tersedia di mode demo.' } } });
});

test('demo API status uses the same ledger rules as the preview', async () => {
  const client = axios.create({ adapter: demoAdapter });
  const { data } = await client.get('/api/v1/billing/records', { params: { period: '2026-11' } });
  expect(data.data.some((record: { paymentStat: string }) => record.paymentStat === 'Overdue')).toBe(true);
  expect(data.data.some((record: { paymentStat: string }) => record.paymentStat === 'Paid')).toBe(true);
  const kpi = await client.get('/api/v1/dashboard', { params: { period: '2026-11' } });
  expect(kpi.data.data.totalCount).toBe(data.data.length);
});
