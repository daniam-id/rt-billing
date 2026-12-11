import { expect, test } from '@playwright/test';
import axios from 'axios';
import { demoAdapter } from '../src/lib/demoAdapter';
import { demoDb } from '../src/lib/demoDb';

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
  expect(() => demoDb.updateMeter(record.id, 10, 12)).toThrow(/Paid/);
  expect(demoDb.computeKpi('2099-01')).toMatchObject({ totalArrears: 0, overdueCount: 0, pendingCount: 11 });
  const { data } = await client.get('/api/v1/bill-types');
  expect(data.data.find((t: { id: string }) => t.id === 'bt-3')).toMatchObject({ ratePerUnit: '9000', isActive: false });
});
