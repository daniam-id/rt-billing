import { expect, test } from '@playwright/test';
import axios from 'axios';
import { demoAdapter } from '../src/lib/demoAdapter';
import { demoDb } from '../src/lib/demoDb';

test.beforeEach(() => demoDb.reset());

test('non-demo entry keeps the original login path without sample bills', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Data simulasi')).toHaveCount(0);
  await page.getByRole('link', { name: 'Masuk', exact: true }).first().click();
  await expect(page).toHaveURL(/\/login\/$/);
});

// The regular Playwright server runs in API mode. Point these checks at a local demo export.
const demoUrl = process.env.RT_BILLING_DEMO_URL;

test('landing keeps the register and admin entry in view with enlarged text', async ({ page }) => {
  test.skip(!demoUrl, 'Requires a served static demo export');
  await page.goto(demoUrl!);
  await expect(page.getByText('Data simulasi')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const size of ['100%', '200%']) {
      await page.evaluate((value) => { document.documentElement.style.fontSize = value; }, size);
      await expect(page.getByRole('link', { name: 'Buka demo admin' })).toBeInViewport();
      const overflow = await page.locator('body, header, main, main *, footer').evaluateAll((elements) =>
        elements.filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1).map((el) => el.tagName));
      expect.soft(overflow, `${width}px at ${size}`).toEqual([]);
    }
  }
});

test('landing matches the demo household after saving the example meter reading', async ({ page }) => {
  test.skip(!demoUrl, 'Requires a served static demo export');
  await page.goto(demoUrl!);
  const period = await page.locator('time').getAttribute('datetime');
  const home = demoDb.listHouseholds().find((item) => item.houseNumber === 'B-01')!;
  const bills = demoDb.listRecords(period!).filter((item) => item.householdId === home.id);
  const water = bills.find((item) => item.initialMeter !== null)!;
  const saved = demoDb.updateMeter(water.id, water.initialMeter!, 222);
  const meter = page.getByRole('figure', { name: 'Meter PDAM' });
  await expect(meter).toContainText(`Awal ${saved.initialMeter} m³`);
  await expect(meter).toContainText(`Akhir ${saved.finalMeter} m³`);
  await expect(meter).toContainText(`${saved.finalMeter! - saved.initialMeter!} m³`);
  const rows = page.getByRole('listitem');
  await expect(rows).toHaveCount(3);
  const currency = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
  for (const bill of bills) {
    const row = rows.filter({ hasText: currency.format(bill.totalAmount) });
    await expect(row).toContainText(bill.paymentStat === 'Paid' ? 'Lunas' : 'Belum dibayar');
  }
  await expect(page.getByRole('main')).toContainText('Rp 92.000');
});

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
