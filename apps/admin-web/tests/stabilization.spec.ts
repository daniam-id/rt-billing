import { expect, test, type Page, type Route } from '@playwright/test';

const axePath = require.resolve('axe-core/axe.min.js');
const AXE_RUN = {
  runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
};

const period = '2026-12';
const user = { id: 'synthetic-admin', username: 'bendahara@contoh.id', fullName: 'Synthetic Admin', role: 'admin' };
const households = [
  { id: 'h1', houseNumber: '01', headOfFamily: 'Budi Santoso', phone: '0812-0000-1001', address: 'Gg. Melati 1', status: 'Active', notes: null, createdAt: '2026-06-01T00:00:00Z', updatedAt: '2026-06-01T00:00:00Z' },
  { id: 'h2', houseNumber: '02', headOfFamily: 'Siti Aminah Rahmawati', phone: '0812-0000-1002', address: 'Gg. Melati 2', status: 'Active', notes: null, createdAt: '2026-06-01T00:00:00Z', updatedAt: '2026-06-01T00:00:00Z' },
  { id: 'h3', houseNumber: '03', headOfFamily: 'Dewi Lestari', phone: null, address: null, status: 'Vacant', notes: null, createdAt: '2026-06-01T00:00:00Z', updatedAt: '2026-06-01T00:00:00Z' },
];
const flatType = { id: 'flat', name: 'Keamanan', chargeType: 'Flat', ratePerUnit: '50000', unit: null, isActive: true };
const cleanType = { id: 'clean', name: 'Kebersihan', chargeType: 'Flat', ratePerUnit: '25000', unit: null, isActive: true };
const waterType = { id: 'water', name: 'Air PDAM', chargeType: 'Variable', ratePerUnit: '3500', unit: 'm³', isActive: true };
const billTypes = [flatType, cleanType, waterType];
const byId = Object.fromEntries(households.map((h) => [h.id, h]));
function rec(id: string, household: (typeof households)[number], billType: typeof flatType, overrides: Record<string, unknown> = {}) {
  return {
    id,
    householdId: household.id,
    billTypeId: billType.id,
    periodMonth: period,
    totalAmount: '50000',
    ratePerUnitSnapshot: billType.ratePerUnit,
    initialMeter: null,
    finalMeter: null,
    paymentStat: 'Pending',
    paidAt: null,
    household: { id: household.id, houseNumber: household.houseNumber, headOfFamily: household.headOfFamily, status: household.status },
    billType,
    ...overrides,
  };
}
const records = [
  rec('r1', byId.h1, flatType, { paymentStat: 'Paid', paidAt: '2026-12-05T03:15:00Z' }),
  rec('r2', byId.h1, cleanType, { totalAmount: '25000', paymentStat: 'Paid', paidAt: '2026-12-05T03:15:00Z' }),
  rec('r3', byId.h2, flatType),
  rec('r4', byId.h2, cleanType, { totalAmount: '25000', paymentStat: 'Overdue' }),
];

interface FixtureState {
  calls: string[];
  bodies: { method: string; path: string; body: unknown }[];
}

function recordRequest(state: FixtureState, route: Route) {
  const method = route.request().method();
  const path = new URL(route.request().url()).pathname;
  state.calls.push(`${method} ${path}`);
  if (method === 'POST') state.bodies.push({ method, path, body: route.request().postDataJSON() });
}

async function publicFixture(page: Page): Promise<FixtureState> {
  const state: FixtureState = { calls: [], bodies: [] };
  await page.route('**/api/v1/**', async (route: Route) => {
    const path = new URL(route.request().url()).pathname;
    recordRequest(state, route);
    if (path.endsWith('/auth/registration')) return route.fulfill({ json: { ok: true, data: { open: true } } });
    return route.fulfill({ status: 404, json: { ok: false, error: 'Fixture 404' } });
  });
  return state;
}

async function appFixture(page: Page, state: FixtureState = { calls: [], bodies: [] }): Promise<FixtureState> {
  await page.addInitScript(({ user }) => {
    localStorage.setItem('rt-billing-auth', JSON.stringify({ token: 'synthetic-token', user }));
  }, { user });
  const fulfill = (route: Route, data: unknown) => route.fulfill({ json: { ok: true, data } });
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();
    recordRequest(state, route);
    if (path.endsWith('/auth/registration')) return fulfill(route, { open: true });
    if (path.endsWith('/rt')) return fulfill(route, { id: 'rt-fixture', name: 'RT 05 / RW 02', username: 'bendahara@contoh.id' });
    if (path.endsWith('/dashboard/periods')) return fulfill(route, ['2026-11', period]);
    if (path.endsWith('/dashboard')) return fulfill(route, { period, totalBilled: 4200000, totalCollected: 3100000, totalArrears: 1100000, collectionRate: 0.7381, paidCount: 18, pendingCount: 5, overdueCount: 3, totalCount: 26 });
    if (path.endsWith('/billing/records')) return fulfill(route, records);
    if (path.endsWith('/households')) return fulfill(route, households);
    if (path.endsWith('/bill-types')) return fulfill(route, billTypes);
    if (path.endsWith('/account/email') && method === 'POST') return route.fulfill({ status: 202, json: { ok: true, data: { message: 'Jika email baru dapat digunakan, kami telah mengirim link verifikasi ke email tersebut.' } } });
    return route.fulfill({ status: 404, json: { ok: false, error: 'Fixture 404' } });
  });
  return state;
}

async function axeViolations(page: Page) {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async (runOnly) => {
    const axe = (window as unknown as { axe: { run: (ctx: Document, options: unknown) => Promise<{ violations: { id: string; impact: string | null; nodes: unknown[] }[] }> } }).axe;
    const result = await axe.run(document, runOnly);
    return result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }));
  }, AXE_RUN);
}

async function overflow(page: Page) {
  return page.evaluate(() => {
    const main = document.getElementById('admin-content');
    return {
      doc: document.documentElement.scrollWidth - window.innerWidth,
      main: main ? main.scrollWidth - main.clientWidth : 0,
    };
  });
}

async function checkFits(page: Page, path: string, ready: string) {
  for (const width of [320, 375, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: width <= 390 ? 844 : 900 });
    await page.goto(path);
    await expect(page.locator(ready).first()).toBeVisible();
    await page.waitForTimeout(200);
    const size = await overflow(page);
    expect(size.doc, `${path} document overflow at ${width}px`).toBeLessThanOrEqual(1);
    expect(size.main, `${path} main overflow at ${width}px`).toBeLessThanOrEqual(1);
  }
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: width <= 390 ? 844 : 900 });
    await page.goto(path);
    await expect(page.locator(ready).first()).toBeVisible();
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await page.waitForTimeout(200);
    const size = await overflow(page);
    expect(size.doc, `${path} 200% zoom overflow at ${width}px`).toBeLessThanOrEqual(1);
    expect(size.main, `${path} 200% zoom main overflow at ${width}px`).toBeLessThanOrEqual(1);
  }
}

const PUBLIC_PAGES = [
  { name: 'landing', path: '/', ready: '.rt-preview h1' },
  { name: 'benchmark', path: '/benchmark/', ready: '.rt-preview h1' },
  { name: 'login', path: '/login/', ready: 'h1' },
  { name: 'daftar', path: '/daftar/', ready: 'h1' },
  { name: 'lupa-password', path: '/lupa-password/', ready: 'h1' },
  { name: 'buat-password', path: '/buat-password/', ready: 'h1' },
  { name: '404', path: '/tidak-ada/', ready: 'h1' },
];

const APP_PAGES = [
  { name: 'dashboard', path: '/dashboard/', ready: 'h1' },
  { name: 'households', path: '/households/', ready: 'h1' },
  { name: 'invoices', path: '/invoices/', ready: 'h1' },
  { name: 'ledger', path: '/ledger/', ready: 'h1' },
  { name: 'pengaturan', path: '/pengaturan/', ready: 'h1' },
];

for (const width of [390, 1440]) {
  test(`public pages pass axe WCAG 2.2 AA at ${width}px`, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await publicFixture(page);
    for (const spec of PUBLIC_PAGES) {
      await page.goto(spec.path);
      await expect(page.locator(spec.ready).first()).toBeVisible();
      await page.waitForTimeout(300);
      expect(await axeViolations(page), `${spec.path} at ${width}px`).toEqual([]);
    }
  });

  test(`app pages pass axe WCAG 2.2 AA at ${width}px`, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await appFixture(page);
    for (const spec of APP_PAGES) {
      await page.goto(spec.path);
      await expect(page.locator(spec.ready).first()).toBeVisible();
      await page.waitForTimeout(700);
      expect(await axeViolations(page), `${spec.path} at ${width}px`).toEqual([]);
    }
  });
}

for (const spec of PUBLIC_PAGES) {
  test(`${spec.name} fits every target width and 200% zoom`, async ({ page }) => {
    test.setTimeout(90000);
    await publicFixture(page);
    await checkFits(page, spec.path, spec.ready);
  });
}

for (const spec of APP_PAGES) {
  test(`${spec.name} fits every target width and 200% zoom`, async ({ page }) => {
    test.setTimeout(90000);
    await appFixture(page);
    await checkFits(page, spec.path, spec.ready);
  });
}

test('landing skip link becomes visible on focus and jumps to main content', async ({ page }) => {
  await page.goto('/');
  const skip = page.locator('.rt-preview .lompat');
  await expect(skip).toHaveText('Lompat ke isi');
  await skip.focus();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#isi$/);
  await expect(page.locator('#isi')).toBeFocused();
});

test('admin skip link is the first tab stop and focuses the main content', async ({ page }) => {
  await appFixture(page);
  await page.goto('/dashboard/');
  await expect(page.locator('h1')).toBeVisible();
  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.textContent?.trim());
  expect(focused).toBe('Lewati ke konten');
  await page.keyboard.press('Enter');
  await expect(page.locator('#admin-content')).toBeFocused();
});

test('benchmark page keeps a single smooth-scroll instance', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/benchmark/');
  await expect(page.locator('.rt-preview h1')).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.locator('html')).toHaveClass(/lenis/);
  const debug = await page.evaluate(() => (window as unknown as { __rtbSmoothScroll?: { instances: number; surface: string | null } }).__rtbSmoothScroll ?? null);
  expect(debug?.instances ?? 0).toBe(0);
});

test('auth forms show Indonesian validation before calling the API', async ({ page }) => {
  const state = await publicFixture(page);

  await page.goto('/login/');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page.getByText('Email atau nama pengguna dan password wajib diisi')).toBeVisible();
  await page.getByLabel('Email atau nama pengguna').fill('bendahara');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page.getByText('Email atau nama pengguna dan password wajib diisi')).toBeVisible();

  await page.goto('/daftar/');
  await page.getByLabel('Nama pengurus').fill('Budi Santoso');
  await page.getByLabel('Nama RT').fill('RT 04 RW 09');
  await page.getByLabel('Email').fill('budi@');
  await page.getByRole('button', { name: 'Daftar', exact: true }).click();
  await expect(page.getByText('Format email tidak valid')).toBeVisible();

  await page.goto('/lupa-password/');
  await page.getByRole('button', { name: 'Kirim link', exact: true }).click();
  await expect(page.getByText('Email wajib diisi')).toBeVisible();
  await page.getByLabel('Email').fill('bukan-email');
  await page.getByRole('button', { name: 'Kirim link', exact: true }).click();
  await expect(page.getByText('Format email tidak valid')).toBeVisible();

  expect(state.calls.filter((call) => /auth\/(login|register|forgot-password)/.test(call))).toEqual([]);
});

test('email change form validates before requesting a verification link', async ({ page }) => {
  const state = await appFixture(page);
  await page.goto('/pengaturan/');
  const form = page.getByRole('form', { name: 'Ganti email' });
  await expect(form).toBeVisible();
  await form.getByRole('button', { name: 'Kirim link verifikasi' }).click();
  await expect(form.getByText('Email baru dan password sekarang wajib diisi')).toBeVisible();
  await form.getByLabel('Email baru').fill('baru@');
  await form.getByLabel('Password sekarang').fill('password-benar-123');
  await form.getByRole('button', { name: 'Kirim link verifikasi' }).click();
  await expect(form.getByText('Format email tidak valid')).toBeVisible();
  expect(state.calls.filter((call) => call.includes('/account/email'))).toEqual([]);
});

test('email change form trims the new email before sending', async ({ page }) => {
  const state = await appFixture(page);
  await page.goto('/pengaturan/');
  const form = page.getByRole('form', { name: 'Ganti email' });
  await expect(form).toBeVisible();
  await form.getByLabel('Email baru').fill('  baru@contoh.id  ');
  await form.getByLabel('Password sekarang').fill('password-benar-123');
  await form.getByRole('button', { name: 'Kirim link verifikasi' }).click();
  await expect(form.getByText('Jika email baru dapat digunakan, kami telah mengirim link verifikasi ke email tersebut.')).toBeVisible();
  const sent = state.bodies.find((entry) => entry.path.endsWith('/account/email'));
  expect(sent?.body).toEqual({ newEmail: 'baru@contoh.id', password: 'password-benar-123' });
});

test('public auth forms trim identifiers before sending them to the API', async ({ page }) => {
  const state = await publicFixture(page);

  await page.goto('/daftar/');
  await page.getByLabel('Nama pengurus').fill('Budi Santoso');
  await page.getByLabel('Nama RT').fill('RT 04 RW 09');
  await page.getByLabel('Email').fill('  budi@contoh.id  ');
  await page.getByRole('button', { name: 'Daftar', exact: true }).click();
  await expect.poll(() => (state.bodies.find((entry) => entry.path.endsWith('/auth/register'))?.body as { email?: string } | undefined)?.email).toBe('budi@contoh.id');

  await page.goto('/lupa-password/');
  await page.getByLabel('Email').fill('  budi@contoh.id  ');
  await page.getByRole('button', { name: 'Kirim link', exact: true }).click();
  await expect.poll(() => (state.bodies.find((entry) => entry.path.endsWith('/auth/forgot-password'))?.body as { email?: string } | undefined)?.email).toBe('budi@contoh.id');

  await page.goto('/login/');
  await page.getByLabel('Email atau nama pengguna').fill('  bendahara  ');
  await page.getByLabel('Password', { exact: true }).fill('rahasia-123');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect.poll(() => (state.bodies.find((entry) => entry.path.endsWith('/auth/login'))?.body as { username?: string } | undefined)?.username).toBe('bendahara');
});
