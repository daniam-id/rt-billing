import { type Page, type Route } from '@playwright/test';
import { expect, serveStaticExport, test } from './browser';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const period = '2026-06';
const user = { id: 'synthetic-admin', username: 'fixture-admin', fullName: 'Synthetic Admin', role: 'admin' };
const flatType = { id: 'flat', name: 'Fixture flat', chargeType: 'Flat', ratePerUnit: '1250.50', unit: null, isActive: true };
const waterType = { id: 'water', name: 'Fixture water', chargeType: 'Variable', ratePerUnit: '9000', unit: 'm3', isActive: true };
const household = { id: 'synthetic-house', houseNumber: 'TEST-01', headOfFamily: 'Synthetic Family', status: 'Active' };
const initialRecords = [
  { id: 'flat-1', householdId: household.id, billTypeId: 'flat', periodMonth: period, totalAmount: '1250.50', ratePerUnitSnapshot: '1250.50', initialMeter: null, finalMeter: null, paymentStat: 'Pending', paidAt: null, household, billType: flatType },
  { id: 'water-1', householdId: household.id, billTypeId: 'water', periodMonth: period, totalAmount: '0', ratePerUnitSnapshot: '3500.25', initialMeter: null, finalMeter: null, paymentStat: 'Pending', paidAt: null, household, billType: waterType },
  { id: 'flat-2', householdId: household.id, billTypeId: 'flat', periodMonth: period, totalAmount: '400.25', ratePerUnitSnapshot: '400.25', initialMeter: null, finalMeter: null, paymentStat: 'Overdue', paidAt: null, household: { ...household, houseNumber: 'TEST-02' }, billType: flatType },
  { id: 'water-paid', householdId: household.id, billTypeId: 'water', periodMonth: period, totalAmount: '3500.25', ratePerUnitSnapshot: '3500.25', initialMeter: 1, finalMeter: 2, paymentStat: 'Paid', paidAt: '2026-06-15T10:00:00Z', household: { ...household, houseNumber: 'TEST-PAID' }, billType: waterType },
];

async function fixture(page: Page, authenticated = true) {
  const state = {
    records: structuredClone(initialRecords),
    types: structuredClone([flatType, waterType]),
    recordsError: 0,
    kpiError: 0,
    ratesError: 0,
    rateSaveError: 0,
    householdsError: 0,
    householdDeleteError: 0,
    households: [{ ...household, phone: null as string | null, address: null as string | null, notes: null as string | null, createdAt: '2026-06-01T00:00:00Z', updatedAt: '2026-06-01T00:00:00Z' }],
    householdWrites: [] as unknown[],
    payMode: 'success' as 'success' | 'lost-saved' | 'timeout' | '404' | '500' | 'hold',
    payCalls: [] as string[],
    recordPeriods: [] as (string | null)[],
    rateWrites: [] as unknown[],
    meterWrites: [] as unknown[],
  };
  if (authenticated) {
    await page.addInitScript(({ user }) => {
      localStorage.setItem('rt-billing-auth', JSON.stringify({ token: 'synthetic-token', user }));
    }, { user });
  }
  const fulfill = (route: Route, data: unknown) => route.fulfill({ json: { ok: true, data } });
  const fail = (route: Route, status: number) => route.fulfill({ status, json: { ok: false, error: `Fixture ${status}` } });
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();
    if (path.endsWith('/auth/login')) return fulfill(route, { token: 'synthetic-token', user });
    if (path.endsWith('/dashboard/periods')) return fulfill(route, [period]);
    if (path.endsWith('/billing/records')) {
      state.recordPeriods.push(url.searchParams.get('period'));
      if (state.recordsError) return fail(route, state.recordsError);
      return fulfill(route, state.records);
    }
    if (path.endsWith('/dashboard')) {
      if (state.kpiError) return fail(route, state.kpiError);
      return fulfill(route, { period: url.searchParams.get('period'), totalBilled: 5151, totalCollected: 3500.25, totalArrears: 400.25, collectionRate: 0.6795, paidCount: 1, pendingCount: 2, overdueCount: 1, totalCount: 4 });
    }
    if (path.includes('/billing/pay/')) {
      const id = path.split('/').pop()!;
      state.payCalls.push(id);
      if (state.payMode === '404' || state.payMode === '500') return fail(route, Number(state.payMode));
      if (state.payMode === 'timeout') return;
      if (state.payMode === 'hold') {
        await new Promise<void>((resolve) => setTimeout(resolve, 1200));
      }
      const record = state.records.find((r) => r.id === id)!;
      record.paymentStat = 'Paid';
      record.paidAt = '2026-06-16T10:00:00Z';
      if (state.payMode === 'lost-saved') return route.abort('connectionreset');
      return fulfill(route, record);
    }
    if (path.includes('/billing/meter/')) {
      const body = route.request().postDataJSON() as { initialMeter: number; finalMeter: number };
      state.meterWrites.push(body);
      const record = state.records.find((r) => r.id === path.split('/').pop())!;
      Object.assign(record, body, { totalAmount: ((body.finalMeter - body.initialMeter) * 3500.25).toString() });
      return fulfill(route, record);
    }
    if (path.endsWith('/bill-types')) {
      if (state.ratesError) return fail(route, state.ratesError);
      return fulfill(route, state.types);
    }
    if (path.includes('/bill-types/') && method === 'PUT') {
      if (state.rateSaveError) return fail(route, state.rateSaveError);
      const body = route.request().postDataJSON() as { ratePerUnit: number; isActive: boolean };
      state.rateWrites.push(body);
      const type = state.types.find((t) => t.id === path.split('/').pop())!;
      Object.assign(type, body, { ratePerUnit: String(body.ratePerUnit) });
      return fulfill(route, type);
    }
    if (path.endsWith('/households')) {
      if (state.householdsError) return fail(route, state.householdsError);
      if (method === 'POST') {
        const body = route.request().postDataJSON() as { houseNumber: string; headOfFamily: string; status: string };
        state.householdWrites.push(body);
        const created = { ...state.households[0]!, ...body, id: 'synthetic-new' };
        state.households.push(created);
        return fulfill(route, created);
      }
      return fulfill(route, state.households);
    }
    if (path.includes('/households/') && method === 'PUT') {
      const body = route.request().postDataJSON() as { houseNumber: string; headOfFamily: string; status: string };
      state.householdWrites.push(body);
      const item = state.households.find((h) => h.id === path.split('/').pop())!;
      Object.assign(item, body);
      return fulfill(route, item);
    }
    if (path.includes('/households/') && method === 'DELETE') return fail(route, state.householdDeleteError || 400);
    return fail(route, 404);
  });
  return state;
}

async function dashboard(page: Page) {
  await page.goto('/dashboard/');
  // Select the same historical period at every wall-clock date.
  await page.getByRole('combobox').first().selectOption(period);
  await expect(page.getByRole('row').filter({ hasText: 'TEST-01' }).first()).toBeVisible();
}

const flatRow = (page: Page) => page.getByRole('row').filter({ hasText: 'TEST-01' }).filter({ hasText: 'Fixture flat' });
const waterRow = (page: Page) => page.getByRole('row').filter({ hasText: 'TEST-01' }).filter({ hasText: 'Fixture water' });

for (const path of ['/login/', '/dashboard/', '/households/', '/invoices/', '/ledger/']) {
  test(`bundled Inter renders heading glyphs at mobile and desktop sizes on ${path}`, async ({ page }, testInfo) => {
    await fixture(page, path !== '/login/');
    for (const width of [360, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('DOM.enable');
      await cdp.send('CSS.enable');
      const { root } = await cdp.send('DOM.getDocument');
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'h1' });
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
      await cdp.detach();
      await testInfo.attach(`rendered-fonts-${width}`, { body: JSON.stringify(fonts), contentType: 'application/json' });
      expect(fonts.some((font) => font.isCustomFont && font.familyName === 'Inter' && font.glyphCount > 0)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await capture(page, `inter-${path.split('/')[1]}-${width}`);
    }
  });
}

async function capture(page: Page, name: string) {
  if (process.env.RT_BILLING_EVIDENCE_DIR) await page.screenshot({ path: `${process.env.RT_BILLING_EVIDENCE_DIR}/${name}.png`, fullPage: true });
}

async function visualGeometry(page: Page) {
  return page.evaluate(() => {
    const rect = (element: Element | null) => element ? element.getBoundingClientRect().toJSON() : null;
    const main = document.querySelector('#admin-content');
    const fields = Array.from(document.querySelectorAll<HTMLInputElement>('input[aria-invalid="true"]')).map((input) => {
      const error = document.getElementById(input.getAttribute('aria-describedby') ?? '');
      return { name: input.name, describedBy: input.getAttribute('aria-describedby'), invalid: input.getAttribute('aria-invalid'), errorId: error?.id, errorRole: error?.getAttribute('role'), text: error?.textContent, gap: error ? error.getBoundingClientRect().top - input.getBoundingClientRect().bottom : null };
    });
    const drawer = document.querySelector('dialog[open]');
    const panel = drawer?.querySelector('aside') ?? null;
    const footer = panel?.lastElementChild ?? null;
    const matrix = Array.from(document.querySelectorAll('h2')).find((element) => element.textContent === 'Transaction Matrix');
    const hints = Array.from(document.querySelectorAll('p')).filter((element) => element.textContent?.includes('Scroll horizontally to see all columns'));
    const overdue = Array.from(document.querySelectorAll('tr')).find((row) => row.textContent?.includes('Overdue'));
    const markPaid = overdue?.querySelector<HTMLButtonElement>('button') ?? null;
    return {
      viewport: { width: innerWidth, height: innerHeight }, fields,
      drawer: rect(drawer), panel: rect(panel), footer: rect(footer),
      matrix: rect(matrix ?? null), scrollHintCount: hints.length,
      scrollHintQuery: document.querySelector('#admin-content p.border-t') ? 'element' : null,
      kpis: Array.from(document.querySelectorAll('dl > div')).map((card) => ({ text: card.textContent, rect: rect(card), overflow: Array.from(card.querySelectorAll('dt, dd')).some((element) => element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight) })),
      overduePayment: markPaid ? { disabled: markPaid.disabled, disabledAttribute: markPaid.getAttribute('disabled'), text: markPaid.textContent } : null,
      scroll: { documentX: scrollX, documentY: scrollY, mainTop: main?.scrollTop ?? 0, mainLeft: main?.scrollLeft ?? 0, tables: Array.from(document.querySelectorAll('[role="region"]')).map((element) => ({ name: element.getAttribute('aria-label'), top: element.scrollTop, left: element.scrollLeft })) },
      mainMaxScroll: main ? main.scrollHeight - main.clientHeight : 0,
    };
  });
}

test('matched polish gallery captures', async ({ browser }) => {
  const directory = process.env.RT_BILLING_EVIDENCE_DIR;
  test.skip(!directory, 'Only run when explicitly capturing an evidence gallery');
  const entries: object[] = [];
  await mkdir(directory!, { recursive: true });
  for (const width of [1440, 360]) {
    for (const route of ['login', 'dashboard', 'households', 'invoices', 'ledger']) {
      const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width, height: 900 }, locale: 'en-US', timezoneId: 'Asia/Jakarta', reducedMotion: 'reduce' });
      const page = await context.newPage();
      await serveStaticExport(context);
      const state = await fixture(page, route !== 'login');
      await page.goto(`/${route}/`);
      await expect(page.locator('h1')).toBeVisible();
      if (route === 'dashboard' || route === 'ledger') await page.getByLabel('Period', { exact: true }).selectOption(period);
      await expect(page.getByText(/Loading (transactions|rates|households|KPI)/)).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);
      const name = `${route}-${width}.png`;
      await page.screenshot({ path: join(directory!, name) });
      const main = page.locator('#admin-content');
      const scroller = await main.count() ? await main.evaluate((element) => ({ clientHeight: element.clientHeight, scrollHeight: element.scrollHeight })) : null;
      entries.push({ file: name, route: `/${route}/`, viewport: { width, height: 900 }, period: route === 'dashboard' || route === 'ledger' ? period : null, state: 'default', source: process.env.RT_BILLING_SOURCE_VERSION, reconstruction: process.env.RT_BILLING_RECONSTRUCTION === 'true', capturedAtWIB: new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }) + '+07:00', data: 'synthetic fixture in admin.spec.ts; four bill records, one household, two bill types; no real API', fixtureSha256: createHash('sha256').update(JSON.stringify({ records: state.records, types: state.types, households: state.households })).digest('hex'), anchor: 'Page origin; document and main scrollTop=0, table scrollLeft=0', geometry: await visualGeometry(page), scroller, sha256: createHash('sha256').update(await readFile(join(directory!, name))).digest('hex') });
      await context.close();
    }
  }
  await writeFile(join(directory!, 'manifest.json'), JSON.stringify(entries, null, 2));
});

test('matched critical polish captures', async ({ browser }) => {
  const directory = process.env.RT_BILLING_EVIDENCE_DIR;
  test.skip(!directory, 'Only run when explicitly capturing an evidence gallery');
  const entries: object[] = [];
  await mkdir(directory!, { recursive: true });
  for (const width of [1440, 360]) {
    for (const scenario of ['navigation', 'household-form', 'household-validation', 'rates-invalid', 'no-results', 'unconfirmed', 'stale', 'table-right']) {
      const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width, height: 900 }, locale: 'en-US', timezoneId: 'Asia/Jakarta', reducedMotion: 'reduce' });
      await serveStaticExport(context);
      const page = await context.newPage();
      const state = await fixture(page);
      if (scenario.startsWith('household')) {
        await page.goto('/households/');
        await page.getByRole('button', { name: '+ Add Household' }).click();
        if (scenario === 'household-validation') {
          await page.getByLabel('House Number').fill('   ');
          await page.getByLabel('Head of Family').fill('   ');
          await page.getByRole('button', { name: 'Save', exact: true }).click();
          await expect(page.getByRole('dialog', { name: 'Add Household', exact: true }).getByRole('alert')).toBeVisible();
        }
      } else if (scenario === 'rates-invalid') {
        await page.goto('/invoices/');
        const form = page.getByRole('form', { name: 'Fixture flat' });
        await form.getByLabel('Rate per unit').fill('-1');
        await form.getByRole('button', { name: 'Save rate' }).click();
        await expect(form.getByRole('alert')).toBeVisible();
      } else {
        await dashboard(page);
        if (scenario === 'navigation' && width === 360) await page.getByRole('button', { name: 'Open menu' }).click();
        if (scenario === 'no-results') {
          await page.getByLabel('Search house or family').fill('no-synthetic-match');
          await expect(page.getByText('No matching transactions')).toBeVisible();
        }
        if (scenario === 'unconfirmed') {
          state.payMode = 'lost-saved';
          await flatRow(page).getByRole('button', { name: 'Mark Paid' }).click();
          await expect(flatRow(page).getByRole('alert')).toBeVisible();
        }
        if (scenario === 'stale') {
          state.recordsError = 500;
          state.kpiError = 500;
          await flatRow(page).getByRole('button', { name: 'Mark Paid' }).click();
          await expect(page.getByText('Showing last loaded transactions')).toBeVisible();
          await expect(page.getByText('Showing last loaded KPI')).toBeVisible();
        }
        if (scenario === 'table-right' || scenario === 'unconfirmed') {
          const region = page.getByRole('region', { name: 'Transactions', exact: true });
          await flatRow(page).scrollIntoViewIfNeeded();
          await region.evaluate((element) => { element.scrollLeft = element.scrollWidth; });
        }
        if (scenario === 'no-results') await page.getByText('No matching transactions').scrollIntoViewIfNeeded();
      }
      await page.evaluate(() => document.fonts.ready);
      // Fixed offsets avoid scrollIntoView choosing a different crop after a layout change.
      await page.evaluate((right) => {
        window.scrollTo(0, 0);
        document.querySelector('#admin-content')?.scrollTo(0, 0);
        document.querySelectorAll('[role="region"]').forEach((element) => element.scrollTo(right ? 800 : 0, 0));
      }, scenario === 'table-right' || scenario === 'unconfirmed' || scenario === 'stale');
      const file = `critical-${scenario}-${width}.png`;
      await page.screenshot({ path: join(directory!, file) });
      entries.push({ file, route: new URL(page.url()).pathname, viewport: { width, height: 900 }, period: scenario.startsWith('household') || scenario === 'rates-invalid' ? null : period, state: scenario, source: process.env.RT_BILLING_SOURCE_VERSION, reconstruction: process.env.RT_BILLING_RECONSTRUCTION === 'true', capturedAtWIB: new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }) + '+07:00', data: 'synthetic fixture in admin.spec.ts; four bill records, one household, two bill types; no real API', fixtureSha256: createHash('sha256').update(JSON.stringify({ records: state.records, types: state.types, households: state.households, recordsError: state.recordsError, kpiError: state.kpiError, payMode: state.payMode })).digest('hex'), anchor: `Page origin; document/main scrollTop=0; table scrollLeft=${['table-right', 'unconfirmed', 'stale'].includes(scenario) ? 'min(800, maximum)' : '0'}`, geometry: await visualGeometry(page), sha256: createHash('sha256').update(await readFile(join(directory!, file))).digest('hex') });
      if (['no-results', 'unconfirmed', 'stale', 'table-right'].includes(scenario) && width === 360) {
        const target = scenario === 'no-results' ? page.getByText('No matching transactions') : flatRow(page);
        await target.scrollIntoViewIfNeeded();
        await page.screenshot({ path: join(directory!, `detail-${scenario}-${width}.png`) });
        await writeFile(join(directory!, `detail-${scenario}-${width}.json`), JSON.stringify({ anchor: 'Supplementary detail; scroll chosen to expose state, not a matched comparison', geometry: await visualGeometry(page) }, null, 2));
      }
      await context.close();
    }
  }
  await writeFile(join(directory!, 'critical-manifest.json'), JSON.stringify(entries, null, 2));
});

test('capture representative dashboard', async ({ page }) => {
  await fixture(page);
  await dashboard(page);
  if (process.env.RT_BILLING_EVIDENCE_DIR) {
    await page.screenshot({ path: `${process.env.RT_BILLING_EVIDENCE_DIR}/dashboard-desktop.png`, fullPage: true });
    await page.setViewportSize({ width: 360, height: 800 });
    await page.screenshot({ path: `${process.env.RT_BILLING_EVIDENCE_DIR}/dashboard-mobile.png`, fullPage: true });
  }
});

test('no filter matches has a reset that preserves the selected period', async ({ page }) => {
  const state = await fixture(page);
  await dashboard(page);
  await page.getByPlaceholder('Search house or family…').fill('no-synthetic-match');
  await expect(page.getByText('No matching transactions')).toBeVisible();
  await capture(page, 'transactions-no-match');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(flatRow(page)).toBeVisible();
  await expect(page.getByLabel('Period', { exact: true })).toHaveValue(period);
  expect(state.recordPeriods).not.toContain(null);
});

test('blank meters cannot be saved or paid, zero consumption is payable and uses snapshot', async ({ page }) => {
  const state = await fixture(page);
  await dashboard(page);
  const row = waterRow(page);
  await expect(row.getByRole('button', { name: 'Mark Paid' })).toBeDisabled();
  const initial = row.getByLabel('Initial meter');
  const final = row.getByLabel('Final meter');
  await final.fill('11');
  await row.getByRole('button', { name: 'Save meters' }).click();
  await expect(row.getByRole('alert')).toContainText('both');
  expect(state.meterWrites).toHaveLength(0);
  await initial.fill('10');
  await expect(row.getByText(/Preview/)).toContainText('3.500,25');
  await final.fill('10');
  await row.getByRole('button', { name: 'Save meters' }).click();
  await expect(row.getByRole('button', { name: 'Mark Paid' })).toBeEnabled();
  await row.getByRole('button', { name: 'Mark Paid' }).click();
  await expect(row.getByText('Paid', { exact: true })).toBeVisible();
  expect(state.meterWrites).toEqual([{ initialMeter: 10, finalMeter: 10 }]);
});

test('paid meters are read-only and fractional amounts and overdue count stay visible', async ({ page }) => {
  await fixture(page);
  await dashboard(page);
  await expect(flatRow(page)).toContainText('1.250,50');
  const paid = page.getByRole('row').filter({ hasText: 'TEST-PAID' });
  await expect(paid.getByRole('spinbutton')).toHaveCount(0);
  await expect(page.getByText('1 overdue', { exact: false })).toBeVisible();
});

test('fractional snapshot preview does not introduce floating point digits', async ({ page }) => {
  const state = await fixture(page);
  state.records.find((r) => r.id === 'water-1')!.ratePerUnitSnapshot = '0.10';
  await dashboard(page);
  await waterRow(page).getByLabel('Initial meter').fill('0');
  await waterRow(page).getByLabel('Final meter').fill('3');
  await expect(waterRow(page).getByText(/Preview/)).toContainText('0,30 · saved rate');
});

for (const source of ['records', 'kpi'] as const) {
  test(`${source} initial failure is not empty, retry recovers independently`, async ({ page }) => {
    const state = await fixture(page);
    if (source === 'records') state.recordsError = 500;
    else state.kpiError = 500;
    await page.goto('/dashboard/');
    await expect(page.getByRole('button', { name: source === 'records' ? 'Retry transactions' : 'Retry KPI' })).toBeVisible();
    await expect(page.getByText('No transactions for this period')).toHaveCount(0);
    if (source === 'records') {
      await expect(page.getByRole('button', { name: 'Initialize Period' })).toBeDisabled();
      state.recordsError = 0;
    } else state.kpiError = 0;
    await page.getByRole('button', { name: source === 'records' ? 'Retry transactions' : 'Retry KPI' }).click();
    await expect(page.getByText('Fixture 500')).toHaveCount(0);
    await expect(flatRow(page)).toBeVisible();
  });
}

test('successful payment stays paid when both refreshes fail, stale data is marked', async ({ page }) => {
  const state = await fixture(page);
  await dashboard(page);
  state.recordsError = 500;
  state.kpiError = 500;
  await flatRow(page).getByRole('button', { name: 'Mark Paid' }).click();
  await expect(flatRow(page).getByText('Paid', { exact: true })).toBeVisible();
  await expect(page.getByText('Showing last loaded transactions')).toBeVisible();
  await expect(page.getByText('Showing last loaded KPI')).toBeVisible();
  await capture(page, 'payment-saved-refresh-failed');
  await expect(flatRow(page).getByRole('button', { name: 'Mark Paid' })).toHaveCount(0);
  state.recordsError = 0;
  state.kpiError = 0;
  await page.getByRole('button', { name: 'Retry transactions' }).click();
  await page.getByRole('button', { name: 'Retry KPI' }).click();
  await expect(page.getByText(/Showing last loaded/)).toHaveCount(0);
  expect(state.payCalls).toEqual(['flat-1']);
});

test('response lost after save requires status confirmation and never sends a second payment', async ({ page }) => {
  const state = await fixture(page);
  await dashboard(page);
  state.payMode = 'lost-saved';
  await flatRow(page).getByRole('button', { name: 'Mark Paid' }).click();
  await expect(flatRow(page).getByRole('alert')).toContainText('not confirmed');
  await capture(page, 'payment-unconfirmed');
  state.recordsError = 500;
  await flatRow(page).getByRole('button', { name: 'Check payment status' }).click();
  await expect(flatRow(page).getByRole('alert')).toContainText('not confirmed');
  await expect(flatRow(page).getByRole('button', { name: 'Mark Paid' })).toBeDisabled();
  state.recordsError = 0;
  await flatRow(page).getByRole('button', { name: 'Check payment status' }).click();
  await expect(flatRow(page).getByText('Paid', { exact: true })).toBeVisible();
  expect(state.payCalls).toEqual(['flat-1']);
});

test('unconfirmed payment survives filtering its row out and back in', async ({ page }) => {
  const state = await fixture(page);
  await dashboard(page);
  state.payMode = '500';
  await flatRow(page).getByRole('button', { name: 'Mark Paid' }).click();
  await expect(flatRow(page).getByRole('alert')).toContainText('not confirmed');
  await page.getByLabel('Search house or family').fill('TEST-02');
  await expect(flatRow(page)).toHaveCount(0);
  await page.getByLabel('Search house or family').fill('');
  await expect(flatRow(page).getByRole('button', { name: 'Mark Paid' })).toBeDisabled();
  await flatRow(page).getByRole('button', { name: 'Check payment status' }).click();
  await expect(flatRow(page).getByRole('button', { name: 'Mark Paid' })).toBeEnabled();
  expect(state.payCalls).toEqual(['flat-1']);
});

for (const mode of ['404', '500', 'timeout'] as const) {
  test(`payment ${mode} is row-specific and requires reread before retry`, async ({ page }) => {
    test.setTimeout(45000);
    const state = await fixture(page);
    await dashboard(page);
    state.payMode = mode;
    await flatRow(page).getByRole('button', { name: 'Mark Paid' }).click();
    await expect(flatRow(page).getByRole('button', { name: 'Check payment status' })).toBeVisible({ timeout: 20000 });
    await expect(flatRow(page)).toContainText('flat-1');
    await expect(page.getByRole('row').filter({ hasText: 'TEST-02' }).getByRole('button', { name: 'Mark Paid' })).toBeEnabled();
    await flatRow(page).getByRole('button', { name: 'Check payment status' }).click();
    await expect(flatRow(page).getByRole('button', { name: 'Mark Paid' })).toBeEnabled();
    expect(state.payCalls).toEqual(['flat-1']);
  });
}

test('payment pending disables only its own row', async ({ page }) => {
  const state = await fixture(page);
  await dashboard(page);
  state.payMode = 'hold';
  await flatRow(page).getByRole('button', { name: 'Mark Paid' }).click();
  await expect(flatRow(page).getByRole('button', { name: 'Saving payment…' })).toBeDisabled();
  await expect(page.getByRole('row').filter({ hasText: 'TEST-02' }).getByRole('button', { name: 'Mark Paid' })).toBeEnabled();
});

test('rates validate, save active state and reread without changing historical records', async ({ page }) => {
  const state = await fixture(page);
  await page.goto('/invoices/');
  const form = page.getByRole('form', { name: 'Fixture flat' });
  await expect(form).toBeVisible();
  await form.getByLabel('Rate per unit').fill('-1');
  await form.getByRole('button', { name: 'Save rate' }).click();
  await expect(form.getByRole('alert')).toBeVisible();
  expect(state.rateWrites).toHaveLength(0);
  await form.getByLabel('Rate per unit').fill('1500.75');
  await form.getByLabel('Active').uncheck();
  await form.getByRole('button', { name: 'Save rate' }).click();
  await expect(form.getByRole('status')).toContainText('Saved');
  await capture(page, 'rates-saved');
  expect(state.rateWrites).toEqual([{ ratePerUnit: 1500.75, isActive: false }]);
  await page.reload();
  await expect(form.getByLabel('Rate per unit')).toHaveValue('1500.75');
  await expect(form.getByLabel('Active')).not.toBeChecked();
  await expect(page.getByText(/next period initialization/)).toBeVisible();
  await dashboard(page);
  await expect(flatRow(page)).toContainText('1.250,50');
});

test('rates GET error has recovery and successful save is not undone by failed refresh', async ({ page }) => {
  const state = await fixture(page);
  state.ratesError = 500;
  await page.goto('/invoices/');
  await expect(page.getByRole('button', { name: 'Retry rates' })).toBeVisible();
  state.ratesError = 0;
  await page.getByRole('button', { name: 'Retry rates' }).click();
  const form = page.getByRole('form', { name: 'Fixture flat' });
  await form.getByLabel('Rate per unit').fill('1500');
  state.ratesError = 500;
  await form.getByRole('button', { name: 'Save rate' }).click();
  await expect(form.getByRole('status')).toContainText('Saved');
  await expect(page.getByText('Showing last loaded rates')).toBeVisible();
});

test('ledger distinguishes loading error, source empty and filter empty', async ({ page }) => {
  const state = await fixture(page);
  state.recordsError = 500;
  await page.goto('/ledger/');
  await expect(page.getByRole('button', { name: 'Retry transactions' })).toBeVisible();
  await capture(page, 'ledger-error');
  await expect(page.getByText('No transactions for this period')).toHaveCount(0);
  state.recordsError = 0;
  await page.getByRole('button', { name: 'Retry transactions' }).click();
  await page.getByLabel('Search house or family').fill('none');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(flatRow(page)).toBeVisible();
});

test('360px admin controls fit, table scrolls locally, drawer and dialog support keyboard', async ({ page }) => {
  await fixture(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await dashboard(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const scroller = page.getByRole('region', { name: 'Transactions', exact: true });
  expect(await scroller.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  await scroller.focus();
  await expect(scroller).toBeFocused();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('link', { name: 'Households', exact: true }).click();
  await page.getByRole('button', { name: '+ Add Household' }).click();
  await expect(page.getByRole('dialog', { name: 'Add Household', exact: true })).toBeVisible();
  await page.getByLabel('House Number').fill('TEST-NEW');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: '+ Add Household' })).toBeFocused();
});

test('source empty and loading are distinct, clearing the custom period disables reads', async ({ page }) => {
  const state = await fixture(page);
  state.records = [];
  await page.route('**/api/v1/billing/records?**', async (route) => {
    await new Promise<void>((resolve) => setTimeout(resolve, 1000));
    await route.fallback();
  });
  await page.goto('/dashboard/');
  await expect(page.getByText('Loading transactions…')).toBeVisible();
  await expect(page.getByText('No transactions for this period')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Initialize Period' })).toBeEnabled();
  await page.getByRole('button', { name: 'Custom…' }).click();
  await page.getByLabel('Period', { exact: true }).fill('');
  await expect(page.getByText('Select a period to load transactions.')).toBeVisible();
  await expect(page.getByText('Select a period to load KPI.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Initialize Period' })).toBeDisabled();
  expect(state.recordPeriods).not.toContain(null);
});

test('rate save failure preserves input and does not claim saved', async ({ page }) => {
  const state = await fixture(page);
  await page.goto('/invoices/');
  const form = page.getByRole('form', { name: 'Fixture flat' });
  await form.getByLabel('Rate per unit').fill('2000.50');
  state.rateSaveError = 500;
  await form.getByRole('button', { name: 'Save rate' }).click();
  await expect(form.getByRole('alert')).toContainText('Fixture 500');
  await expect(form.getByLabel('Rate per unit')).toHaveValue('2000.50');
  await expect(form.getByRole('status')).toHaveCount(0);
});

test('household GET and delete errors are actionable and keep existing data', async ({ page }) => {
  const state = await fixture(page);
  state.householdsError = 500;
  await page.goto('/households/');
  await expect(page.getByRole('button', { name: 'Retry households' })).toBeVisible();
  await expect(page.getByText('No households yet.', { exact: false })).toHaveCount(0);
  state.householdsError = 0;
  await page.getByRole('button', { name: 'Retry households' }).click();
  state.householdDeleteError = 400;
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.locator('main').getByRole('alert')).toContainText('TEST-01');
  await expect(page.locator('main').getByRole('alert')).toContainText('Fixture 400');
  await expect(page.getByRole('row').filter({ hasText: 'TEST-01' })).toBeVisible();
});

test('household form rejects whitespace, creates and edits a synthetic household', async ({ page }) => {
  const state = await fixture(page);
  await page.goto('/households/');
  await page.getByRole('button', { name: '+ Add Household' }).click();
  const form = page.getByRole('dialog', { name: 'Add Household', exact: true });
  await form.getByLabel('House Number').fill('   ');
  await form.getByLabel('Head of Family').fill('   ');
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(form.getByRole('alert')).toBeVisible();
  await expect(form.getByLabel('House Number')).toHaveAttribute('aria-invalid', 'true');
  await expect(form.getByLabel('House Number')).toBeFocused();
  expect(state.householdWrites).toHaveLength(0);
  await form.getByLabel('House Number').fill('TEST-NEW');
  await form.getByLabel('Head of Family').fill('Synthetic New Family');
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(form).not.toBeVisible();
  const row = page.getByRole('row').filter({ hasText: 'TEST-NEW' });
  await row.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Status').selectOption('Vacant');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(row.getByText('Vacant', { exact: true })).toBeVisible();
});

for (const width of [360, 1440]) {
  test(`household validation stays directly below its field at ${width}px`, async ({ page }) => {
    await fixture(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/households/');
    await page.getByRole('button', { name: '+ Add Household' }).click();
    const form = page.getByRole('dialog', { name: 'Add Household', exact: true });
    await form.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(form.getByRole('alert')).toHaveText('Enter a house number.');
    let metrics = await visualGeometry(page);
    expect(metrics.fields[0]).toMatchObject({ name: 'houseNumber', invalid: 'true', errorRole: 'alert' });
    expect(metrics.fields[0]!.errorId).toBe(metrics.fields[0]!.describedBy);
    expect(metrics.fields[0]!.gap).toBeGreaterThanOrEqual(0);
    expect(metrics.fields[0]!.gap).toBeLessThanOrEqual(8);
    await form.getByLabel('House Number').fill('TEST-NEW');
    await form.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(form.getByRole('alert')).toHaveText('Enter the head of family.');
    metrics = await visualGeometry(page);
    expect(metrics.fields[0]!.name).toBe('headOfFamily');
    expect(metrics.fields[0]!.errorId).toBe(metrics.fields[0]!.describedBy);
    expect(metrics.fields[0]!.gap).toBeGreaterThanOrEqual(0);
    expect(metrics.fields[0]!.gap).toBeLessThanOrEqual(8);
  });

  test(`scroll hints describe data rows only, including read-only at ${width}px`, async ({ page }) => {
    const state = await fixture(page);
    await page.setViewportSize({ width, height: 900 });
    const hint = page.getByText(/Scroll horizontally to see all columns/);
    for (const route of ['/dashboard/', '/ledger/']) {
      await page.goto(route);
      await page.getByLabel('Period', { exact: true }).selectOption(period);
      await expect(hint).toHaveCount(1);
      await page.getByLabel('Search house or family').fill('no-synthetic-match');
      await expect(page.getByText('No matching transactions')).toBeVisible();
      expect.soft(await page.evaluate(() => document.querySelector('#admin-content p.border-t'))).toBeNull();
      await page.getByRole('button', { name: 'Clear filters' }).click();
      await expect(hint).toHaveCount(1);
    }
    state.households = [];
    await page.goto('/households/');
    await expect(page.getByText('No households yet.', { exact: false })).toBeVisible();
    await expect(hint).toHaveCount(0);
  });
}

test('mobile navigation fills its drawer and pins the footer to the viewport', async ({ page }) => {
  await fixture(page);
  await page.setViewportSize({ width: 360, height: 900 });
  await dashboard(page);
  await page.getByRole('button', { name: 'Open menu' }).click();
  const metrics = await visualGeometry(page);
  expect.soft(Math.abs(metrics.drawer!.width - metrics.panel!.width)).toBeLessThanOrEqual(2);
  expect(Math.abs(metrics.viewport.height - metrics.footer!.bottom)).toBeLessThanOrEqual(2);
});

test('mobile dashboard exposes the matrix and all four readable KPIs without scrolling', async ({ page }) => {
  await fixture(page);
  await page.setViewportSize({ width: 360, height: 900 });
  await dashboard(page);
  await page.locator('#admin-content').evaluate((main) => { main.scrollTop = 0; });
  const metrics = await visualGeometry(page);
  expect(metrics.kpis).toHaveLength(4);
  expect(metrics.kpis.every((card) => !card.overflow)).toBe(true);
  expect(metrics.matrix!.top).toBeGreaterThan(0);
  expect(metrics.matrix!.top).toBeLessThan(900);
});

test('visual defect DOM measurements', async ({ page }) => {
  const directory = process.env.RT_BILLING_EVIDENCE_DIR;
  test.skip(!directory, 'Explicit before/after DOM evidence only');
  const state = await fixture(page);
  const measurements: object[] = [];
  for (const width of [360, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/households/');
    await page.getByRole('button', { name: '+ Add Household' }).click();
    const form = page.getByRole('dialog', { name: 'Add Household', exact: true });
    await form.getByRole('button', { name: 'Save', exact: true }).click();
    measurements.push({ state: 'empty-submit', width, geometry: await visualGeometry(page) });
    await form.getByLabel('House Number').fill('   ');
    await form.getByLabel('Head of Family').fill('   ');
    await form.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(form.getByRole('alert')).toBeVisible();
    measurements.push({ state: 'house-number-validation', width, geometry: await visualGeometry(page) });
    await form.getByLabel('House Number').fill('TEST-NEW');
    await form.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(form.getByRole('alert')).toHaveText('Enter the head of family.');
    measurements.push({ state: 'family-validation', width, geometry: await visualGeometry(page) });
    await form.getByRole('button', { name: 'Cancel', exact: true }).click();
    for (const route of ['/dashboard/', '/ledger/']) {
      await page.goto(route);
      await page.getByLabel('Period', { exact: true }).selectOption(period);
      await expect(flatRow(page)).toBeVisible();
      measurements.push({ state: 'normal', route, width, geometry: await visualGeometry(page) });
      await page.getByLabel('Search house or family').fill('no-synthetic-match');
      await expect(page.getByText('No matching transactions')).toBeVisible();
      measurements.push({ state: 'no-results', route, width, geometry: await visualGeometry(page) });
    }
    const households = state.households;
    state.households = [];
    await page.goto('/households/');
    await expect(page.getByText('No households yet.', { exact: false })).toBeVisible();
    measurements.push({ state: 'empty-households', width, geometry: await visualGeometry(page) });
    state.households = households;
  }
  await writeFile(join(directory!, 'dom-measurements.json'), JSON.stringify(measurements, null, 2));
});

test('resizing an open mobile menu does not leave the desktop inert', async ({ page }) => {
  await fixture(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await dashboard(page);
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeVisible();
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.getByRole('link', { name: 'Invoices & Rates', exact: true }).click({ timeout: 5000 });
  await expect(page).toHaveURL(/\/invoices/);
});

test('admin routes have no page overflow at 360/768/1440px and readable text contrast', async ({ page }) => {
  await fixture(page);
  for (const path of ['/dashboard/', '/invoices/', '/ledger/', '/households/']) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.getByText(/Loading (transactions|rates|households)/)).toHaveCount(0);
    for (const width of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} at ${width}px`).toBeLessThanOrEqual(width);
    }
    const failures = await page.locator('main').evaluate((main) => {
      const rgb = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);
      const luminance = (color: number[]) => color.slice(0, 3).map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
      const failures: string[] = [];
      for (const el of Array.from(main.querySelectorAll<HTMLElement>('*'))) {
        if (!Array.from(el.childNodes).some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())) continue;
        if (!el.getClientRects().length || el.closest('[disabled]') || el.closest('.sr-only')) continue;
        const style = getComputedStyle(el);
        if (style.visibility === 'hidden') continue;
        let parent: HTMLElement | null = el;
        let background = [255, 255, 255];
        while (parent) {
          const color = rgb(getComputedStyle(parent).backgroundColor);
          if (color.length === 3 || color[3] === 1) { background = color; break; }
          parent = parent.parentElement;
        }
        const fg = luminance(rgb(style.color));
        const bg = luminance(background);
        const contrast = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
        const large = parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.66 && Number(style.fontWeight) >= 700);
        if (contrast < (large ? 3 : 4.5)) failures.push(`${el.textContent?.trim().slice(0, 60)}: ${contrast.toFixed(2)}`);
      }
      return failures;
    });

    expect(failures, path).toEqual([]);
    await capture(page, `${path.split('/')[1]}-desktop`);
    await page.setViewportSize({ width: 360, height: 800 });
    await capture(page, `${path.split('/')[1]}-mobile`);
  }
});

test('sidebar marks trailing-slash direct loads and client navigation in desktop and mobile menus', async ({ page }) => {
  await fixture(page);
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await dashboard(page);
    if (width === 360) await page.getByRole('button', { name: 'Open menu' }).click();
    const dashboardLink = page.getByRole('link', { name: 'Dashboard', exact: true });
    await expect(dashboardLink).toHaveAttribute('aria-current', 'page');
    await expect(dashboardLink).toHaveClass(/bg-blue-50/);
    await expect(dashboardLink).toHaveCSS('background-color', 'rgb(239, 246, 255)');
    for (const [name, route] of [['Households', 'households'], ['Invoices & Rates', 'invoices'], ['Transaction Ledger', 'ledger'], ['Dashboard', 'dashboard']]) {
      await page.getByRole('link', { name, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/${route}/?$`));
      if (width === 360) {
        await expect(page.getByRole('dialog', { name: 'Navigation' })).not.toBeVisible();
        await page.getByRole('button', { name: 'Open menu' }).click();
      }
      const current = page.getByRole('navigation', { name: 'Primary' }).locator('[aria-current="page"]');
      await expect(current).toHaveText(name);
      await expect(current).toHaveClass(/bg-blue-50/);
      await expect(current).toHaveCSS('background-color', 'rgb(239, 246, 255)');
    }
    if (width === 360) await page.keyboard.press('Escape');
  }
});

test('sidebar excludes similarly prefixed paths and accepts nested segments', async ({ page }) => {
  await fixture(page);
  await dashboard(page);
  for (const [path, active] of [['/households-other/', false], ['/households/example/', true], ['/dashboard-other/', false]] as const) {
    // Exercise a pathname update while retaining the rendered shell on a static export.
    await page.evaluate((next) => window.history.pushState(null, '', next), path);
    const current = page.getByRole('navigation', { name: 'Primary' }).locator('[aria-current="page"]');
    if (active) await expect(current).toHaveText('Households');
    else await expect(current).toHaveCount(0);
  }
});

test('200 percent zoom equivalent reflows controls and keyboard focus remains visible', async ({ page }) => {
  await fixture(page);
  await page.setViewportSize({ width: 720, height: 450 });
  await page.goto('/dashboard/');
  await expect(page.locator('h1')).toBeVisible();
  // A 1440x900 window at browser 200% zoom exposes a 720x450 CSS viewport.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(720);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#admin-content')).toBeFocused();
  await page.getByLabel('Period', { exact: true }).selectOption(period);
  await expect(flatRow(page)).toBeVisible();
  const region = page.getByRole('region', { name: 'Transactions', exact: true });
  await region.focus();
  const before = await region.evaluate((element) => element.scrollLeft);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => region.evaluate((element) => element.scrollLeft)).toBeGreaterThan(before);
  expect(await region.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe('solid');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused();
});

test('clean admin routes have no browser console errors with reduced motion', async ({ browser }) => {
  for (const route of ['login', 'dashboard', 'households', 'invoices', 'ledger']) {
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 360, height: 900 }, reducedMotion: 'reduce' });
    await serveStaticExport(context);
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await fixture(page, route !== 'login');
    await page.goto(`/${route}/`);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toBeVisible();
    expect(errors, route).toEqual([]);
    const transitions = await page.locator('button').evaluateAll((buttons) => buttons.map((button) => {
      const style = getComputedStyle(button);
      return style.transitionProperty === 'none' || style.transitionDuration.split(',').every((duration) => parseFloat(duration) === 0);
    }));
    expect(transitions.every(Boolean), route).toBe(true);
    await context.close();
  }
});

test('actual Chrome 200 percent zoom preserves all admin routes', async ({ playwright }, testInfo) => {
  test.skip(!process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH, 'Requires a locally installed Chrome with its settings UI');
  const profile = await mkdtemp(join(tmpdir(), 'rt-billing-zoom-'));
  const context = await playwright.chromium.launchPersistentContext(profile, {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    headless: true, viewport: null, baseURL: test.info().project.use.baseURL,
    args: ['--window-size=1440,900'],
  });
  try {
    const settings = context.pages()[0]!;
    await settings.goto('chrome://settings/appearance');
    await settings.locator('#zoomLevel').selectOption({ label: '200%' });
    await serveStaticExport(context);
    for (const route of ['dashboard', 'households', 'invoices', 'ledger', 'login']) {
      const page = await context.newPage();
      await fixture(page, route !== 'login');
      if (route === 'login') await page.addInitScript(() => localStorage.removeItem('rt-billing-auth'));
      await page.goto(`/${route}/`);
      await expect(page.locator('h1')).toBeVisible();
      const metrics = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, devicePixelRatio, scrollWidth: document.documentElement.scrollWidth }));
      expect(metrics.devicePixelRatio).toBe(2);
      expect(metrics.width).toBe(720);
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.width);
      await testInfo.attach(`actual-zoom-${route}`, { body: JSON.stringify(metrics), contentType: 'application/json' });
      await capture(page, `zoom-200-${route}`);
      await page.close();
    }
  } finally {
    await context.close();
    await rm(profile, { recursive: true });
  }
});

test('login refresh logout and 401 protect the session; non401 keeps it', async ({ page }) => {
  const state = await fixture(page, false);
  await page.goto('/dashboard/');
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel('Username').fill('fixture-admin');
  await page.getByLabel('Password').fill('synthetic-only');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
  state.recordsError = 500;
  await page.reload();
  await expect(page.getByRole('button', { name: 'Retry transactions' })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard/);
  state.recordsError = 401;
  await page.getByRole('button', { name: 'Retry transactions' }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(await page.evaluate(() => localStorage.getItem('rt-billing-auth'))).toBeNull();
  state.recordsError = 0;
  await page.getByLabel('Password').fill('synthetic-only');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(await page.evaluate(() => localStorage.getItem('rt-billing-auth'))).toBeNull();
});
