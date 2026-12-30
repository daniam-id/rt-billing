import { expect, test, type Page, type Route } from '@playwright/test';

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
    voidCalls: [] as { id: string; reason: string }[],
    voidError: 0,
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
    if (path.endsWith('/rt')) {
      if (method === 'PUT') {
        const body = route.request().postDataJSON() as { name: string };
        return fulfill(route, { id: 'rt-fixture', name: body.name, username: 'fixture-admin' });
      }
      return fulfill(route, { id: 'rt-fixture', name: 'RT Fixture', username: 'fixture-admin' });
    }
    if (path.endsWith('/dashboard/periods')) return fulfill(route, [period]);
    if (path.endsWith('/billing/events')) return fulfill(route, []);
    if (path.endsWith('/billing/records')) {
      state.recordPeriods.push(url.searchParams.get('period'));
      if (state.recordsError) return fail(route, state.recordsError);
      return fulfill(route, state.records);
    }
    if (path.endsWith('/dashboard')) {
      if (state.kpiError) return fail(route, state.kpiError);
      return fulfill(route, { period: url.searchParams.get('period'), totalBilled: 5151, totalCollected: 3500.25, totalArrears: 400.25, collectionRate: 0.6795, paidCount: 1, pendingCount: 2, overdueCount: 1, totalCount: 4 });
    }
    if (path.includes('/billing/void/')) {
      state.voidCalls.push({ id: path.split('/').pop()!, ...(route.request().postDataJSON() as { reason: string }) });
      if (state.voidError) return fail(route, state.voidError);
      const record = state.records.find((r) => r.id === path.split('/').pop())!;
      Object.assign(record, { paymentStat: 'Pending', paidAt: null });
      return fulfill(route, record);
    }
    if (path.endsWith('/billing/complete')) return fulfill(route, { periodMonth: period, created: 2, households: 1 });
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
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('all');
  await expect(page.getByRole('row').filter({ hasText: 'TEST-01' }).first()).toBeVisible();
}

const flatRow = (page: Page) => page.getByRole('row').filter({ hasText: 'TEST-01' }).filter({ hasText: 'Fixture flat' });
const waterRow = (page: Page) => page.getByRole('row').filter({ hasText: 'TEST-01' }).filter({ hasText: 'Fixture water' });

for (const path of ['/login/', '/dashboard/', '/households/', '/invoices/', '/ledger/', '/pengaturan/']) {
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
  await page.getByPlaceholder('Cari nomor rumah atau nama…').fill('no-synthetic-match');
  await expect(page.getByText('Transaksi tidak ditemukan')).toBeVisible();
  await capture(page, 'transactions-no-match');
  await page.getByRole('button', { name: 'Hapus filter' }).click();
  await expect(flatRow(page)).toBeVisible();
  await expect(page.getByLabel('Periode', { exact: true })).toHaveValue(period);
  expect(state.recordPeriods).not.toContain(null);
});

test('status filter narrows rows to the selected payment status', async ({ page }) => {
  await fixture(page);
  await dashboard(page);
  const status = page.getByRole('combobox', { name: 'Status', exact: true });
  await status.selectOption('Overdue');
  await expect(page.locator('tr[data-row]').filter({ hasText: 'TEST-02' })).toBeVisible();
  await expect(flatRow(page)).toHaveCount(0);
  await status.selectOption('Pending');
  await expect(flatRow(page)).toBeVisible();
  await expect(page.locator('tr[data-row]').filter({ hasText: 'TEST-02' })).toHaveCount(0);
  await status.selectOption('Paid');
  await expect(page.locator('tr[data-row]').filter({ hasText: 'TEST-PAID' })).toBeVisible();
  await expect(flatRow(page)).toHaveCount(0);
});

test('blank meters cannot be saved or paid, zero consumption is payable and uses snapshot', async ({ page }) => {
  const state = await fixture(page);
  await dashboard(page);
  const row = waterRow(page);
  await expect(row.getByRole('button', { name: 'Tandai lunas' })).toBeDisabled();
  const initial = row.getByLabel('Meter awal');
  const final = row.getByLabel('Meter akhir');
  await final.fill('11');
  await row.getByRole('button', { name: 'Simpan meter' }).click();
  await expect(row.getByRole('alert')).toContainText('kedua');
  expect(state.meterWrites).toHaveLength(0);
  await initial.fill('10');
  await expect(row.getByText(/Pratinjau/)).toContainText('3.500,25');
  await final.fill('10');
  await row.getByRole('button', { name: 'Simpan meter' }).click();
  await expect(row.getByRole('button', { name: 'Tandai lunas' })).toBeEnabled();
  await row.getByRole('button', { name: 'Tandai lunas' }).click();
  await page.getByRole('button', { name: 'Ya, tandai lunas' }).click();
  await expect(row.getByText('Lunas', { exact: true })).toBeVisible();
  expect(state.meterWrites).toEqual([{ initialMeter: 10, finalMeter: 10, seen: { initialMeter: null, finalMeter: null } }]);
});

test('paid meters are read-only and fractional amounts and overdue count stay visible', async ({ page }) => {
  await fixture(page);
  await dashboard(page);
  await expect(flatRow(page)).toContainText('1.250,50');
  const paid = page.locator('tr[data-row]').filter({ hasText: 'TEST-PAID' });
  await expect(paid.getByRole('textbox')).toHaveCount(0);
  await expect(page.getByText('1 tertunggak', { exact: false })).toBeVisible();
});

test('fractional snapshot preview does not introduce floating point digits', async ({ page }) => {
  const state = await fixture(page);
  state.records.find((r) => r.id === 'water-1')!.ratePerUnitSnapshot = '0.10';
  await dashboard(page);
  await waterRow(page).getByLabel('Meter awal').fill('0');
  await waterRow(page).getByLabel('Meter akhir').fill('3');
  await expect(waterRow(page).getByText(/Pratinjau/)).toContainText('0,30 · tarif tersimpan');
});

for (const source of ['records', 'kpi'] as const) {
  test(`${source} initial failure is not empty, retry recovers independently`, async ({ page }) => {
    const state = await fixture(page);
    if (source === 'records') state.recordsError = 500;
    else state.kpiError = 500;
    await page.goto('/dashboard/');
    await expect(page.getByRole('button', { name: source === 'records' ? 'Coba lagi untuk transaksi' : 'Coba lagi untuk KPI' })).toBeVisible();
    await expect(page.getByText('Belum ada transaksi pada periode ini')).toHaveCount(0);
    if (source === 'records') {
      await expect(page.getByRole('button', { name: 'Buat tagihan bulan ini' })).toBeDisabled();
      state.recordsError = 0;
    } else state.kpiError = 0;
    await page.getByRole('button', { name: source === 'records' ? 'Coba lagi untuk transaksi' : 'Coba lagi untuk KPI' }).click();
    await expect(page.getByText('Fixture 500')).toHaveCount(0);
    await expect(flatRow(page)).toBeVisible();
  });
}

test('successful payment stays paid when both refreshes fail, stale data is marked', async ({ page }) => {
  const state = await fixture(page);
  await dashboard(page);
  state.recordsError = 500;
  state.kpiError = 500;
  await flatRow(page).getByRole('button', { name: 'Tandai lunas' }).click();
  await page.getByRole('button', { name: 'Ya, tandai lunas' }).click();
  await expect(flatRow(page).getByText('Lunas', { exact: true })).toBeVisible();
  await expect(page.getByText('Menampilkan data terakhir untuk transaksi')).toBeVisible();
  await expect(page.getByText('Menampilkan data terakhir untuk KPI')).toBeVisible();
  await capture(page, 'payment-saved-refresh-failed');
  await expect(flatRow(page).getByRole('button', { name: 'Tandai lunas' })).toHaveCount(0);
  state.recordsError = 0;
  state.kpiError = 0;
  await page.getByRole('button', { name: 'Coba lagi untuk transaksi' }).click();
  await page.getByRole('button', { name: 'Coba lagi untuk KPI' }).click();
  await expect(page.getByText(/Menampilkan data terakhir untuk/)).toHaveCount(0);
  expect(state.payCalls).toEqual(['flat-1']);
});

test('response lost after save requires status confirmation and never sends a second payment', async ({ page }) => {
  const state = await fixture(page);
  await dashboard(page);
  state.payMode = 'lost-saved';
  await flatRow(page).getByRole('button', { name: 'Tandai lunas' }).click();
  await page.getByRole('button', { name: 'Ya, tandai lunas' }).click();
  await expect(flatRow(page).getByRole('alert')).toContainText('belum terkonfirmasi');
  await capture(page, 'payment-unconfirmed');
  state.recordsError = 500;
  await flatRow(page).getByRole('button', { name: 'Periksa status pembayaran' }).click();
  await expect(flatRow(page).getByRole('alert')).toContainText('belum terkonfirmasi');
  await expect(flatRow(page).getByRole('alert')).toContainText('Pemeriksaan gagal');
  await expect(flatRow(page).getByRole('button', { name: 'Tandai lunas' })).toBeDisabled();
  state.recordsError = 0;
  await flatRow(page).getByRole('button', { name: 'Periksa status pembayaran' }).click();
  await expect(flatRow(page).getByText('Lunas', { exact: true })).toBeVisible();
  expect(state.payCalls).toEqual(['flat-1']);
});

test('unconfirmed payment survives filtering its row out and back in', async ({ page }) => {
  const state = await fixture(page);
  await dashboard(page);
  state.payMode = '500';
  await flatRow(page).getByRole('button', { name: 'Tandai lunas' }).click();
  await page.getByRole('button', { name: 'Ya, tandai lunas' }).click();
  await expect(flatRow(page).getByRole('alert')).toContainText('belum terkonfirmasi');
  await page.getByLabel('Cari nomor rumah atau nama').fill('TEST-02');
  await expect(flatRow(page)).toHaveCount(0);
  await page.getByLabel('Cari nomor rumah atau nama').fill('');
  await expect(flatRow(page).getByRole('button', { name: 'Tandai lunas' })).toBeDisabled();
  await flatRow(page).getByRole('button', { name: 'Periksa status pembayaran' }).click();
  await expect(flatRow(page).getByRole('button', { name: 'Tandai lunas' })).toBeEnabled();
  expect(state.payCalls).toEqual(['flat-1']);
});

for (const mode of ['404', '500', 'timeout'] as const) {
  test(`payment ${mode} is row-specific and requires reread before retry`, async ({ page }) => {
    test.setTimeout(45000);
    const state = await fixture(page);
    await dashboard(page);
    state.payMode = mode;
    await flatRow(page).getByRole('button', { name: 'Tandai lunas' }).click();
    await page.getByRole('button', { name: 'Ya, tandai lunas' }).click();
    await expect(flatRow(page).getByRole('button', { name: 'Periksa status pembayaran' })).toBeVisible({ timeout: 20000 });
    await expect(flatRow(page)).toContainText('belum terkonfirmasi');
    await expect(page.locator('tr[data-row]').filter({ hasText: 'TEST-02' }).getByRole('button', { name: 'Tandai lunas' })).toBeEnabled();
    await flatRow(page).getByRole('button', { name: 'Periksa status pembayaran' }).click();
    await expect(flatRow(page).getByRole('button', { name: 'Tandai lunas' })).toBeEnabled();
    expect(state.payCalls).toEqual(['flat-1']);
  });
}

test('payment pending disables only its own row', async ({ page }) => {
  const state = await fixture(page);
  await dashboard(page);
  state.payMode = 'hold';
  await flatRow(page).getByRole('button', { name: 'Tandai lunas' }).click();
  await page.getByRole('button', { name: 'Ya, tandai lunas' }).click();
  await expect(flatRow(page).getByRole('button', { name: 'Menyimpan pembayaran…' })).toBeDisabled();
  await expect(page.locator('tr[data-row]').filter({ hasText: 'TEST-02' }).getByRole('button', { name: 'Tandai lunas' })).toBeEnabled();
});

test('rates validate, save active state and reread without changing historical records', async ({ page }) => {
  const state = await fixture(page);
  await page.goto('/invoices/');
  const form = page.getByRole('form', { name: 'Fixture flat' });
  await expect(form).toBeVisible();
  await form.getByLabel('Tarif per satuan').fill('-1');
  await form.getByRole('button', { name: 'Simpan tarif' }).click();
  await expect(form.getByRole('alert')).toBeVisible();
  expect(state.rateWrites).toHaveLength(0);
  await form.getByLabel('Tarif per satuan').fill('1.500,75');
  await form.getByLabel('Aktif').uncheck();
  await form.getByRole('button', { name: 'Simpan tarif' }).click();
  await expect(form.getByRole('status')).toContainText('Tersimpan');
  await capture(page, 'rates-saved');
  expect(state.rateWrites).toEqual([{ ratePerUnit: 1500.75, isActive: false }]);
  await page.reload();
  await expect(form.getByLabel('Tarif per satuan')).toHaveValue('1.500,75');
  await expect(form.getByLabel('Aktif')).not.toBeChecked();
  await expect(page.getByText(/saat membuat tagihan berikutnya/)).toBeVisible();
  await dashboard(page);
  await expect(flatRow(page)).toContainText('1.250,50');
});

test('rates GET error has recovery and successful save is not undone by failed refresh', async ({ page }) => {
  const state = await fixture(page);
  state.ratesError = 500;
  await page.goto('/invoices/');
  await expect(page.getByRole('button', { name: 'Coba lagi untuk tarif' })).toBeVisible();
  state.ratesError = 0;
  await page.getByRole('button', { name: 'Coba lagi untuk tarif' }).click();
  const form = page.getByRole('form', { name: 'Fixture flat' });
  await form.getByLabel('Tarif per satuan').fill('1500');
  state.ratesError = 500;
  await form.getByRole('button', { name: 'Simpan tarif' }).click();
  await expect(form.getByRole('status')).toContainText('Tersimpan');
  await expect(page.getByText('Menampilkan data terakhir untuk tarif')).toBeVisible();
});

test('ledger distinguishes loading error, source empty and filter empty', async ({ page }) => {
  const state = await fixture(page);
  state.recordsError = 500;
  await page.goto('/ledger/');
  await expect(page.getByRole('button', { name: 'Coba lagi untuk transaksi' })).toBeVisible();
  await capture(page, 'ledger-error');
  await expect(page.getByText('Belum ada transaksi pada periode ini')).toHaveCount(0);
  state.recordsError = 0;
  await page.getByRole('button', { name: 'Coba lagi untuk transaksi' }).click();
  await page.getByLabel('Cari nomor rumah atau nama').fill('none');
  await page.getByRole('button', { name: 'Hapus filter' }).click();
  await expect(flatRow(page)).toBeVisible();
});

test('360px admin controls fit, transactions fit without horizontal scrolling, drawer and dialog support keyboard', async ({ page }) => {
  await fixture(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await dashboard(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const scroller = page.getByRole('region', { name: 'Transaksi', exact: true });
  expect(await scroller.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await scroller.focus();
  await expect(scroller).toBeFocused();
  await page.getByRole('button', { name: 'Buka menu' }).click();
  await expect(page.getByRole('dialog', { name: 'Navigasi' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Buka menu' })).toBeFocused();
  await page.getByRole('button', { name: 'Buka menu' }).click();
  await page.getByRole('link', { name: 'Warga', exact: true }).click();
  await page.getByRole('button', { name: '+ Tambah warga' }).click();
  await expect(page.getByRole('dialog', { name: 'Tambah warga', exact: true })).toBeVisible();
  await page.getByLabel('Nomor rumah').fill('TEST-NEW');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: '+ Tambah warga' })).toBeFocused();
});

test('source empty and loading are distinct, clearing the custom period disables reads', async ({ page }) => {
  const state = await fixture(page);
  state.records = [];
  await page.route('**/api/v1/billing/records?**', async (route) => {
    await new Promise<void>((resolve) => setTimeout(resolve, 1000));
    await route.fallback();
  });
  await page.goto('/dashboard/');
  await expect(page.getByText('Memuat transaksi…')).toBeVisible();
  await expect(page.getByText('Belum ada transaksi pada periode ini')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Buat tagihan bulan ini' })).toBeEnabled();
  await page.getByRole('button', { name: 'Pilih bulan…' }).click();
  await page.getByLabel('Periode', { exact: true }).fill('');
  await expect(page.getByText('Pilih periode untuk memuat transaksi.')).toBeVisible();
  await expect(page.getByText('Pilih periode untuk memuat KPI.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Buat tagihan bulan ini' })).toBeDisabled();
  expect(state.recordPeriods).not.toContain(null);
});

test('rate save failure preserves input and does not claim saved', async ({ page }) => {
  const state = await fixture(page);
  await page.goto('/invoices/');
  const form = page.getByRole('form', { name: 'Fixture flat' });
  await form.getByLabel('Tarif per satuan').fill('2.000,50');
  state.rateSaveError = 500;
  await form.getByRole('button', { name: 'Simpan tarif' }).click();
  await expect(form.getByRole('alert')).toContainText('Fixture 500');
  await expect(form.getByLabel('Tarif per satuan')).toHaveValue('2.000,50');
  await expect(form.getByRole('status')).toHaveCount(0);
});

test('household GET and delete errors are actionable and keep existing data', async ({ page }) => {
  const state = await fixture(page);
  state.householdsError = 500;
  await page.goto('/households/');
  await expect(page.getByRole('button', { name: 'Coba lagi untuk warga' })).toBeVisible();
  await expect(page.getByText('Belum ada warga.', { exact: false })).toHaveCount(0);
  state.householdsError = 0;
  await page.getByRole('button', { name: 'Coba lagi untuk warga' }).click();
  state.householdDeleteError = 400;
  await page.getByRole('button', { name: 'Hapus rumah TEST-01', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Hapus warga TEST-01?' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Hapus warga' }).click();
  await expect(page.locator('main').getByRole('alert')).toContainText('TEST-01');
  await expect(page.locator('main').getByRole('alert')).toContainText('Fixture 400');
  await expect(page.getByRole('row').filter({ hasText: 'TEST-01' })).toBeVisible();
});

test('household form rejects whitespace, creates and edits a synthetic household', async ({ page }) => {
  const state = await fixture(page);
  await page.goto('/households/');
  await page.getByRole('button', { name: '+ Tambah warga' }).click();
  const form = page.getByRole('dialog', { name: 'Tambah warga', exact: true });
  await form.getByLabel('Nomor rumah').fill('   ');
  await form.getByLabel('Kepala keluarga').fill('   ');
  await form.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(form.getByRole('alert')).toBeVisible();
  expect(state.householdWrites).toHaveLength(0);
  await form.getByLabel('Nomor rumah').fill('TEST-NEW');
  await form.getByLabel('Kepala keluarga').fill('Synthetic New Family');
  await form.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(form).not.toBeVisible();
  const row = page.getByRole('row').filter({ hasText: 'TEST-NEW' });
  await row.getByRole('button', { name: 'Ubah rumah TEST-NEW', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Status').selectOption('Vacant');
  await page.getByRole('dialog').getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(row.getByText('Kosong', { exact: true })).toBeVisible();
});

test('resizing an open mobile menu does not leave the desktop inert', async ({ page }) => {
  await fixture(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await dashboard(page);
  await page.getByRole('button', { name: 'Buka menu' }).click();
  await expect(page.getByRole('dialog', { name: 'Navigasi' })).toBeVisible();
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.getByRole('link', { name: 'Jenis iuran dan tarif', exact: true }).click({ timeout: 5000 });
  await expect(page).toHaveURL(/\/invoices/);
});

test('admin routes have no page overflow at 360/768/1440px and readable text contrast', async ({ page }) => {
  await fixture(page);
  for (const path of ['/dashboard/', '/invoices/', '/ledger/', '/households/', '/pengaturan/']) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.getByText(/Memuat (transaksi|tarif|warga)/)).toHaveCount(0);
    for (const width of [360, 768, 1440]) {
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

test('login refresh logout and 401 protect the session; non401 keeps it', async ({ page }) => {
  const state = await fixture(page, false);
  await page.goto('/dashboard/');
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel('Email atau nama pengguna').fill('fixture-admin');
  await page.getByLabel('Password').fill('synthetic-only');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
  state.recordsError = 500;
  await page.reload();
  await expect(page.getByRole('button', { name: 'Coba lagi untuk transaksi' })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard/);
  state.recordsError = 401;
  await page.getByRole('button', { name: 'Coba lagi untuk transaksi' }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(await page.evaluate(() => localStorage.getItem('rt-billing-auth'))).toBeNull();
  state.recordsError = 0;
  await page.getByLabel('Email atau nama pengguna').fill('fixture-admin');
  await page.getByLabel('Password').fill('synthetic-only');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.getByRole('button', { name: 'Keluar' }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(await page.evaluate(() => localStorage.getItem('rt-billing-auth'))).toBeNull();
});

test('390px payment review supports keyboard cancellation and sends only one payment', async ({ page }) => {
  const state = await fixture(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await dashboard(page);
  const row = flatRow(page);
  await row.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const action = row.getByRole('button', { name: 'Tandai lunas' });
  for (const item of [page.getByText('Rumah TEST-01'), row.getByText('Fixture flat'), row.getByText(/1.250,50/), action]) {
    await expect(item).toBeInViewport({ ratio: 1 });
  }
  await action.click();
  const dialog = page.getByRole('dialog', { name: 'Konfirmasi pembayaran' });
  await expect(dialog).toContainText('TEST-01');
  await expect(dialog).toContainText('Fixture flat');
  await expect(dialog).toContainText('1.250,50');
  await expect(dialog.getByRole('button', { name: 'Batal' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(action).toBeFocused();
  expect(state.payCalls).toEqual([]);
  await action.press('Enter');
  await dialog.getByRole('button', { name: 'Ya, tandai lunas' }).evaluate((button) => {
    (button as HTMLButtonElement).click();
    (button as HTMLButtonElement).click();
  });
  const notice = page.locator('[data-notice]').getByRole('status');
  await expect(notice).toContainText('Pembayaran tercatat. Fixture flat · Rumah TEST-01');
  await expect(notice).not.toContainText('flat-1');
  expect(state.payCalls).toEqual(['flat-1']);
});

test('dashboard navigation remains active on the exported trailing slash URL', async ({ page }) => {
  await fixture(page);
  await dashboard(page);
  await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
});

test('phones show one card per house with its bills, meters and payment actions', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await fixture(page);
  await page.goto('/dashboard/');
  await page.getByRole('combobox').first().selectOption(period);

  const card = page.locator('tbody').filter({ hasText: 'TEST-01' });
  await expect(card).toHaveCount(1);
  await expect(card.getByText('Rumah TEST-01')).toBeVisible();
  await expect(card.getByText('Fixture flat')).toBeVisible();
  await expect(card.getByText('Fixture water')).toBeVisible();
  await expect(card.getByRole('button', { name: 'Simpan meter' })).toBeVisible();
  const region = page.getByRole('region', { name: 'Transaksi' });
  expect(await region.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
  for (const pay of await card.getByRole('button', { name: 'Tandai lunas' }).all()) {
    const box = (await pay.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  }

  await card.getByRole('button', { name: 'Tandai lunas' }).and(page.locator(':enabled')).first().click();
  const dialog = page.getByRole('dialog', { name: 'Konfirmasi pembayaran' });
  for (const text of ['Rumah TEST-01', 'Synthetic Family', 'Fixture flat', 'Rp']) await expect(dialog).toContainText(text);
});

test('household actions stay inside a 320px screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await fixture(page);
  await page.goto('/households/');
  const remove = page.getByRole('button', { name: 'Hapus' }).first();
  await expect(remove).toBeVisible();
  const table = page.getByRole('region', { name: 'Daftar warga' }).or(page.locator('[data-lenis-horizontal]')).first();
  expect(await table.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
});

test('desktop keeps a rule between the last bill of one house and the next house', async ({ page }) => {
  await fixture(page);
  await dashboard(page);
  const cell = page.locator('tbody').filter({ hasText: 'TEST-01' }).locator('tr[data-row]').last().locator('td').first();
  expect(await cell.evaluate((e) => getComputedStyle(e).borderBottomWidth)).toBe('1px');
});

test('a rate typed with Indonesian thousands separators is saved at full value', async ({ page }) => {
  const state = await fixture(page);
  await page.goto('/invoices/');
  const form = page.getByRole('form', { name: 'Fixture flat' });
  const rate = form.getByLabel('Tarif per satuan');
  await expect(rate).toHaveValue('1.250,50');
  for (const ambiguous of ['55.00', '55.5', '1250.50', '55,000', '5.50.000', '0.500']) {
    await rate.fill(ambiguous);
    await form.getByRole('button', { name: 'Simpan tarif' }).click();
    await expect(form.getByRole('alert')).toContainText('Titik untuk ribuan');
  }
  expect(state.rateWrites).toEqual([]);
  await rate.fill('55.000');
  await form.getByRole('button', { name: 'Simpan tarif' }).click();
  await expect(form.getByText('Tersimpan')).toBeVisible();
  expect(state.rateWrites).toEqual([{ ratePerUnit: 55000, isActive: true }]);
  await expect(rate).toHaveValue('55.000');
});

test('the default view hides paid bills, and a payment stays visible with a way to reverse it', async ({ page }) => {
  const state = await fixture(page);
  await page.goto('/dashboard/');
  await page.getByLabel('Periode', { exact: true }).selectOption(period);
  await expect(page.getByRole('combobox', { name: 'Status', exact: true })).toHaveValue('unpaid');
  await expect(page.locator('tr[data-row]').filter({ hasText: 'TEST-PAID' })).toHaveCount(0);

  await flatRow(page).getByRole('button', { name: 'Tandai lunas Fixture flat rumah TEST-01' }).click();
  await page.getByRole('button', { name: 'Ya, tandai lunas' }).click();
  const notice = page.locator('[data-notice]');
  await expect(notice.getByRole('status')).toContainText('Pembayaran tercatat. Fixture flat · Rumah TEST-01');
  await expect(notice.getByRole('status')).toBeInViewport();
  await expect(flatRow(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.activeElement?.closest('tbody')?.dataset.house)).toBe('TEST-02');

  await notice.getByRole('button', { name: 'Batalkan pembayaran yang baru dicatat' }).click();
  const dialog = page.getByRole('dialog', { name: 'Batalkan pembayaran' });
  await expect(dialog.getByLabel('Alasan pembatalan')).toBeFocused();
  await dialog.getByRole('button', { name: 'Batalkan pembayaran' }).click();
  await expect(dialog.getByRole('alert')).toContainText('minimal 5 huruf');
  expect(state.voidCalls).toEqual([]);
  state.voidError = 500;
  await dialog.getByLabel('Alasan pembatalan').fill('  Salah pilih rumah ');
  await dialog.getByRole('button', { name: 'Batalkan pembayaran' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Fixture 500');
  await expect(dialog.getByLabel('Alasan pembatalan')).toHaveValue('  Salah pilih rumah ');
  state.voidError = 0;
  await dialog.getByRole('button', { name: 'Batalkan pembayaran' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(notice.getByRole('status')).toContainText('Pembayaran dibatalkan. Fixture flat · Rumah TEST-01');
  await expect(flatRow(page).getByRole('button', { name: /Tandai lunas/ })).toBeEnabled();
  expect(state.voidCalls.at(-1)).toMatchObject({ id: 'flat-1', reason: 'Salah pilih rumah', expectedAmount: '1250.50' });
});

test('unsaved meters survive filtering, closing the house and leaving the page', async ({ page }) => {
  await fixture(page);
  await dashboard(page);
  await waterRow(page).getByLabel('Meter awal').fill('10');
  await waterRow(page).getByLabel('Meter akhir').fill('17');
  await page.getByPlaceholder('Cari nomor rumah atau nama…').fill('TEST-02');
  await expect(waterRow(page)).toHaveCount(0);
  await expect(page.getByText('1 isian meter belum disimpan')).toBeVisible();
  await page.getByPlaceholder('Cari nomor rumah atau nama…').fill('');
  const toggle = page.getByRole('button', { name: /Rumah TEST-01/ });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(waterRow(page).getByLabel('Meter akhir')).toHaveValue('17');
  await page.getByRole('link', { name: 'Warga' }).click();
  await expect(page.getByRole('heading', { name: 'Warga', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await page.getByLabel('Periode', { exact: true }).selectOption(period);
  await expect(waterRow(page).getByLabel('Meter awal')).toHaveValue('10');
  await waterRow(page).getByLabel('Meter akhir').press('Enter');
  await expect(page.getByText('isian meter belum disimpan')).toHaveCount(0);
  await expect(waterRow(page).getByRole('button', { name: /Tandai lunas/ })).toBeFocused();
});

test('meter run records house after house from the keyboard and keeps skipped ones waiting', async ({ page }) => {
  const state = await fixture(page);
  const water = state.records.find((r) => r.id === 'water-1')!;
  state.records.push(...[2, 3].map((n) => ({ ...structuredClone(water), id: `water-${n}`, initialMeter: 40 * n, household: { ...household, houseNumber: `TEST-0${n}` } })) as never[]);
  await dashboard(page);
  await page.getByRole('button', { name: 'Catat meter (3)' }).click();
  const dialog = page.getByRole('dialog', { name: 'Catat meter' });
  await expect(dialog.getByLabel('Meter awal')).toBeFocused();
  await page.keyboard.type('5');
  await page.keyboard.press('Tab');
  await page.keyboard.type('3');
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('alert')).toContainText('tidak boleh kurang dari meter awal');
  await expect(dialog.getByLabel('Meter akhir')).toBeFocused();
  await dialog.getByLabel('Meter akhir').fill('8');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(dialog.getByText('Rumah 2 dari 3 · 1 tersimpan')).toBeVisible();
  await expect(dialog.getByLabel('Meter awal')).toHaveValue('80');
  await expect(dialog.getByLabel('Meter akhir')).toBeFocused();
  await dialog.getByRole('button', { name: 'Lewati' }).click();
  await dialog.getByLabel('Meter akhir').fill('130');
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('status')).toHaveText('2 dari 3 meter tersimpan.');
  await expect(dialog.getByRole('button', { name: 'Selesai' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Catat meter (1)' })).toBeVisible();
  expect(state.meterWrites).toMatchObject([{ initialMeter: 5, finalMeter: 8 }, { initialMeter: 120, finalMeter: 130 }]);
});

test('meter run starts on the closing meter when the opening one is known', async ({ page }) => {
  const state = await fixture(page);
  state.records.find((r) => r.id === 'water-1')!.initialMeter = 115 as never;
  await dashboard(page);
  await page.getByRole('button', { name: 'Catat meter (1)' }).click();
  await expect(page.getByRole('dialog').getByLabel('Meter akhir')).toBeFocused();
  await page.keyboard.type('128');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog').getByRole('status')).toHaveText('1 dari 1 meter tersimpan.');
  expect(state.meterWrites).toEqual([{ initialMeter: 115, finalMeter: 128, seen: { initialMeter: 115, finalMeter: null } }]);
});

test('ninety houses start closed, and search opens the match', async ({ page }) => {
  const state = await fixture(page);
  const flat = state.records[0]!;
  state.records = Array.from({ length: 90 }, (_, n) => ({ ...structuredClone(flat), id: `many-${n}`, household: { ...household, houseNumber: `C-${n + 1}` } })) as never;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard/');
  await page.getByLabel('Periode', { exact: true }).selectOption(period);
  await expect(page.locator('tbody[data-house]')).toHaveCount(90);
  await expect(page.locator('tr[data-row]')).toHaveCount(0);
  await page.getByPlaceholder('Cari nomor rumah atau nama…').fill('C-77');
  await expect(page.getByRole('button', { name: /Tandai lunas .* rumah C-77/ })).toBeVisible();
});

test('households without bills can be added to an existing period', async ({ page }) => {
  const state = await fixture(page);
  state.households.push({ ...state.households[0]!, id: 'late', houseNumber: 'TEST-LATE' });
  await dashboard(page);
  await expect(page.getByText('1 warga aktif belum memiliki tagihan periode ini: TEST-LATE.')).toBeVisible();
  await page.getByRole('button', { name: 'Tambahkan tagihan' }).click();
  await expect(page.getByText('2 tagihan ditambahkan untuk 1 rumah.')).toBeInViewport();
});

test('households can be searched and every action fits at each width', async ({ page }) => {
  const state = await fixture(page);
  state.households = Array.from({ length: 12 }, (_, n) => ({
    ...state.households[0]!, id: `h-${n}`, houseNumber: `Blok C-${n + 1}`, headOfFamily: 'Raden Mas Suryaningrat Kusumawardhana', phone: '081234567890', status: n === 4 ? 'Vacant' : 'Active',
  })) as never;
  await page.goto('/households/');
  for (const width of [320, 390, 768, 1024, 1279, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const region = page.getByRole('region', { name: 'Warga' });
    expect(await region.evaluate((e) => e.scrollWidth - e.clientWidth), `${width}px`).toBe(0);
  }
  await page.getByLabel('Cari rumah, nama, atau telepon').fill('c-12');
  await expect(page.getByRole('status').filter({ hasText: 'Menampilkan 1 dari 12 rumah' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hapus rumah Blok C-12' })).toBeVisible();
  await page.getByLabel('Status hunian').selectOption('Vacant');
  await expect(page.getByText('Warga tidak ditemukan')).toBeVisible();
  await page.getByRole('button', { name: 'Hapus filter' }).click();
  await expect(page.getByText('12 rumah terdaftar')).toBeVisible();
});

test('payment and reversal send exactly what the officer saw, and the notice shows what the server stored', async ({ page }) => {
  await fixture(page);
  const bodies: Record<string, unknown>[] = [];
  await page.route('**/billing/pay/flat-1', async (route) => {
    bodies.push(route.request().postDataJSON());
    if (bodies.length === 1) return route.fulfill({ status: 409, json: { ok: false, error: 'Nominal tagihan sudah berubah' } });
    return route.fulfill({ json: { ok: true, data: { id: 'flat-1', paymentStat: 'Paid', paidAt: '2026-06-09T01:00:00.000Z', totalAmount: '1250.50', initialMeter: null, finalMeter: null, alreadyPaid: true } } });
  });
  await dashboard(page);
  await flatRow(page).getByRole('button', { name: /Tandai lunas/ }).click();
  await page.getByRole('button', { name: 'Ya, tandai lunas' }).click();
  await expect(flatRow(page).getByRole('alert')).toHaveText('Nominal tagihan sudah berubah.');
  await expect(page.locator('[data-notice]')).not.toContainText('Pembayaran tercatat');
  await expect(flatRow(page).getByRole('button', { name: 'Periksa status pembayaran' })).toHaveCount(0);
  await flatRow(page).getByRole('button', { name: /Tandai lunas/ }).click();
  await page.getByRole('button', { name: 'Ya, tandai lunas' }).click();
  await expect(page.locator('[data-notice]')).toContainText('Sudah tercatat lunas sebelumnya. Jangan terima uang dua kali.');
  expect(bodies).toEqual([{ expectedAmount: '1250.50' }, { expectedAmount: '1250.50' }]);
});

test('a lost reversal response is checked before asking the officer to retry', async ({ page }) => {
  const state = await fixture(page);
  await dashboard(page);
  const paid = page.locator('tr[data-row]').filter({ hasText: 'TEST-PAID' });
  await page.route('**/billing/void/**', async (route) => {
    Object.assign(state.records.find((r) => r.id === 'water-paid')!, { paymentStat: 'Pending', paidAt: null });
    await route.abort();
  });
  await paid.getByRole('button', { name: /Batalkan pembayaran/ }).click();
  await page.getByLabel('Alasan pembatalan').fill('Salah pilih rumah');
  await page.getByRole('dialog').getByRole('button', { name: 'Batalkan pembayaran' }).click();
  await expect(page.locator('[data-notice]')).toContainText('Pembayaran dibatalkan.');
});

test('an implausible reading needs a second confirmation and the wheel never changes it', async ({ page }) => {
  const state = await fixture(page);
  Object.assign(state.records.find((r) => r.id === 'water-1')!, { initialMeter: 115, previousReading: { periodMonth: '2026-05', initialMeter: 100, finalMeter: 115 } });
  await dashboard(page);
  await page.getByRole('button', { name: 'Catat meter (1)' }).click();
  const dialog = page.getByRole('dialog');
  const final = dialog.getByLabel('Meter akhir');
  await final.fill('1.250');
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('alert')).toContainText('tanpa titik atau koma');
  await final.fill('1170');
  await final.hover();
  await page.mouse.wheel(0, 300);
  await expect(final).toHaveValue('1170');
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('alert')).toContainText('Pemakaian 1.055, jauh di atas bulan sebelumnya (15).');
  expect(state.meterWrites).toEqual([]);
  await final.fill('1171');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  expect(state.meterWrites).toEqual([]);
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await expect(dialog.getByText('1 dari 1 meter tersimpan.')).toBeVisible();
  expect(state.meterWrites).toMatchObject([{ initialMeter: 115, finalMeter: 1171 }]);
});

test('an opening meter that does not follow the previous month is flagged before payment', async ({ page }) => {
  const state = await fixture(page);
  Object.assign(state.records.find((r) => r.id === 'water-1')!, { initialMeter: 203, finalMeter: 253, totalAmount: '175012.50', previousReading: { periodMonth: '2026-05', initialMeter: 203, finalMeter: 233 } });
  await dashboard(page);
  const warning = 'Meter awal 203 tidak sama dengan meter akhir 2026-05, yaitu 233.';
  await expect(waterRow(page)).toContainText(warning);
  await waterRow(page).getByRole('button', { name: /Tandai lunas/ }).click();
  await expect(page.getByRole('dialog')).toContainText(warning);
});

test('the meter run can jump to any house and bills fit at 1280px with long names', async ({ page }) => {
  const state = await fixture(page);
  const water = state.records.find((r) => r.id === 'water-1')!;
  state.records.push(...Array.from({ length: 40 }, (_, n) => ({ ...structuredClone(water), id: `jump-${n}`, household: { ...household, houseNumber: `C-${n + 1}`, headOfFamily: 'Raden Mas Suryaningrat Kusumawardhana' } })) as never[]);
  await page.setViewportSize({ width: 1280, height: 800 });
  await dashboard(page);
  await page.getByPlaceholder('Cari nomor rumah atau nama…').fill('C-37');
  const region = page.getByRole('region', { name: 'Transaksi' });
  await expect(region.getByRole('button', { name: /Tandai lunas/ })).toBeVisible();
  expect(await region.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
  await page.getByRole('button', { name: 'Catat meter (41)' }).click();
  await page.getByLabel('Pindah ke rumah').focus();
  await page.keyboard.type('C-37');
  await expect(page.getByRole('dialog').getByText('Rumah 38 dari 41')).toBeVisible();
  await expect(page.getByLabel('Pindah ke rumah')).toBeFocused();
  await expect(page.getByRole('dialog').getByLabel('Meter akhir')).toHaveValue('');
});

test('a draft typed before another officer saved is refused, then can be saved knowingly', async ({ page }) => {
  const state = await fixture(page);
  const water = state.records.find((r) => r.id === 'water-1')!;
  const seen: unknown[] = [];
  await page.route('**/billing/meter/water-1', async (route) => {
    const body = route.request().postDataJSON() as { seen: { initialMeter: number | null; finalMeter: number | null } };
    seen.push(body.seen);
    if (body.seen.finalMeter !== water.finalMeter) return route.fulfill({ status: 409, json: { ok: false, error: 'Meter ini sudah berubah menjadi 10 → 40' } });
    return route.fallback();
  });
  await dashboard(page);
  await waterRow(page).getByLabel('Meter awal').fill('10');
  await waterRow(page).getByLabel('Meter akhir').fill('16');
  Object.assign(water, { initialMeter: 10, finalMeter: 40, totalAmount: '105007.50' });
  await flatRow(page).getByRole('button', { name: /Tandai lunas/ }).click();
  await page.getByRole('button', { name: 'Ya, tandai lunas' }).click();
  await expect(waterRow(page)).toContainText('105.007,50');
  await expect(waterRow(page).getByLabel('Meter akhir')).toHaveValue('16');
  await waterRow(page).getByRole('button', { name: 'Simpan meter' }).click();
  await expect(waterRow(page).getByRole('alert')).toContainText('sudah berubah menjadi 10 → 40');
  await waterRow(page).getByRole('button', { name: 'Simpan meter' }).click();
  await expect(waterRow(page).getByRole('alert')).toHaveCount(0);
  expect(seen).toEqual([{ initialMeter: null, finalMeter: null }, { initialMeter: 10, finalMeter: 40 }]);
});

test('an unread previous month is named before saving and before payment', async ({ page }) => {
  const state = await fixture(page);
  Object.assign(state.records.find((r) => r.id === 'water-1')!, { previousReading: { periodMonth: '2026-05', initialMeter: 203, finalMeter: null } });
  await dashboard(page);
  const warning = 'Meter 2026-05 belum diisi. Isi dahulu';
  await expect(waterRow(page)).toContainText(warning);
  await waterRow(page).getByLabel('Meter awal').fill('203');
  await waterRow(page).getByLabel('Meter akhir').fill('220');
  await waterRow(page).getByRole('button', { name: 'Simpan meter' }).click();
  await expect(waterRow(page).getByRole('alert')).toContainText(warning);
  expect(state.meterWrites).toEqual([]);
  await page.waitForTimeout(800);
  await waterRow(page).getByRole('button', { name: 'Ya, simpan' }).click();
  await expect(waterRow(page).getByRole('button', { name: /Tandai lunas/ })).toBeEnabled();
  await waterRow(page).getByRole('button', { name: /Tandai lunas/ }).click();
  await expect(page.getByRole('dialog')).toContainText(warning);
});

test('an untouched opening meter follows the server while the closing draft is kept', async ({ page }) => {
  const state = await fixture(page);
  await dashboard(page);
  await waterRow(page).getByLabel('Meter akhir').fill('190');
  Object.assign(state.records.find((r) => r.id === 'water-1')!, { initialMeter: 175 });
  await flatRow(page).getByRole('button', { name: /Tandai lunas/ }).click();
  await page.getByRole('button', { name: 'Ya, tandai lunas' }).click();
  await expect(waterRow(page).getByLabel('Meter awal')).toHaveValue('175');
  await expect(waterRow(page).getByLabel('Meter akhir')).toHaveValue('190');
  await waterRow(page).getByRole('button', { name: 'Simpan meter' }).click();
  await expect(waterRow(page).getByRole('button', { name: /Tandai lunas/ })).toBeFocused();
  expect(state.meterWrites).toEqual([{ initialMeter: 175, finalMeter: 190, seen: { initialMeter: 175, finalMeter: null } }]);
});
