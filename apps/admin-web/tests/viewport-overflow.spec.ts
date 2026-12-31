import { expect, test, type Page } from '@playwright/test';

const at = new Date().toISOString();
const household = { id: 'h-1', houseNumber: 'A-01', headOfFamily: 'Budi Santoso', phone: '081234567001', address: null, status: 'Active', notes: null, createdAt: at, updatedAt: at };
const record = {
  id: 'r-1', householdId: 'h-1', billTypeId: 'bt-1', periodMonth: '2026-06', totalAmount: '0', ratePerUnitSnapshot: '3500', initialMeter: 10, finalMeter: null,
  paymentStat: 'Pending', paidAt: null, notes: null, createdAt: at, updatedAt: at, household,
  billType: { id: 'bt-1', name: 'PDAM', chargeType: 'Variable', ratePerUnit: '3500', unit: 'm3', isActive: true },
};
const responses: Record<string, unknown> = {
  '/api/v1/households': [household],
  '/api/v1/billing/periods': ['2026-06'],
  '/api/v1/billing/records': [record],
  '/api/v1/dashboard': { period: '2026-06', totalBilled: 300000, totalCollected: 75000, totalArrears: 0, collectionRate: 0.25, paidCount: 5, pendingCount: 7, overdueCount: 0, totalCount: 12 },
};

async function open(page: Page, route: string, width: number) {
  await page.addInitScript(() => localStorage.setItem('rt-billing-auth', JSON.stringify({ token: 't', user: { id: 'u-1', username: 'admin', fullName: 'Admin', role: 'admin' } })));
  await page.route('**/api/v1/**', (r) => r.fulfill({ json: { ok: true, data: responses[new URL(r.request().url()).pathname] ?? [] } }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width, height: 900 });
  await page.goto(route);
  await page.evaluate(() => document.fonts.ready);
}

for (const width of [320, 390, 639, 640]) {
  test(`landing mockups keep content inside their cards at ${width}px`, async ({ page }) => {
    await open(page, '/', width);
    const cards = page.locator('#preview .grid > div, section .grid-cols-3 > div');
    await expect(cards.first()).toBeAttached();
    expect(await cards.evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).length)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}

for (const width of [320, 390, 768, 1023, 1024, 1279, 1280]) {
  test(`dashboard controls and amounts stay on one line at ${width}px`, async ({ page }) => {
    await open(page, '/dashboard/', width);
    const period = await page.getByLabel('Period', { exact: true }).boundingBox();
    const custom = await page.getByRole('button', { name: 'Custom…' }).boundingBox();
    expect(custom!.y).toBeLessThan(period!.y + period!.height);
    const amount = page.getByText(/^Rp\s300\.000,00$/);
    await expect(amount).toBeVisible();
    expect((await amount.boundingBox())!.height).toBeLessThan(40);
    expect((await page.getByRole('button', { name: 'Save meters' }).boundingBox())!.height).toBeLessThan(46);
  });
}

for (const width of [320, 390, 639]) {
  test(`phone filters, ledger period and add button fit at ${width}px`, async ({ page }) => {
    await open(page, '/ledger/', width);
    expect((await page.getByLabel('Bill type').boundingBox())!.width).toBeGreaterThan(140);
    const cell = page.getByRole('cell', { name: '2026-06' });
    expect((await cell.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getClientRects().length; }))).toBe(1);
    await page.goto('/households/');
    expect((await page.getByRole('button', { name: '+ Add Household' }).boundingBox())!.height).toBeLessThan(46);
  });
}
