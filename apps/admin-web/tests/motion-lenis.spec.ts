import { expect, test, type Browser, type Page, type Route } from '@playwright/test';

const period = '2026-06';
const user = { id: 'synthetic-admin', username: 'fixture-admin', fullName: 'Synthetic Admin', role: 'admin' };
const flatType = { id: 'flat', name: 'Fixture flat', chargeType: 'Flat', ratePerUnit: '1250.50', unit: null, isActive: true };
const baseHousehold = {
  id: 'synthetic-house',
  houseNumber: 'TEST-01',
  headOfFamily: 'Synthetic Family',
  status: 'Active',
  phone: null,
  address: null,
  notes: null,
  createdAt: '2026-06-01T00:00:00Z',
  updatedAt: '2026-06-01T00:00:00Z',
};

function record(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    householdId: baseHousehold.id,
    billTypeId: flatType.id,
    periodMonth: period,
    totalAmount: '1250.50',
    ratePerUnitSnapshot: '1250.50',
    initialMeter: null,
    finalMeter: null,
    paymentStat: 'Pending',
    paidAt: null,
    household: baseHousehold,
    billType: flatType,
    ...overrides,
  };
}

interface FixtureOptions {
  records?: ReturnType<typeof record>[];
  households?: (typeof baseHousehold)[];
  dashboard?: (period: string) => unknown;
  onPay?: (id: string) => void;
}

async function adminFixture(page: Page, options: FixtureOptions = {}) {
  const state = {
    records: options.records ?? [record('r-1')],
    households: options.households ?? [baseHousehold],
  };
  await page.addInitScript(({ user }) => {
    localStorage.setItem('rt-billing-auth', JSON.stringify({ token: 'synthetic-token', user }));
  }, { user });
  const fulfill = (route: Route, data: unknown) => route.fulfill({ json: { ok: true, data } });
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();
    if (path.endsWith('/rt')) return fulfill(route, { id: 'rt-fixture', name: 'RT Fixture', username: 'fixture-admin' });
    if (path.endsWith('/dashboard/periods')) return fulfill(route, [period]);
    if (path.endsWith('/dashboard')) {
      const data = options.dashboard
        ? options.dashboard(url.searchParams.get('period') ?? '')
        : {
            period,
            totalBilled: 1000000,
            totalCollected: 800000,
            totalArrears: 0,
            collectionRate: 0.8,
            paidCount: 8,
            pendingCount: 2,
            overdueCount: 0,
            totalCount: 10,
          };
      return fulfill(route, data);
    }
    if (path.endsWith('/billing/events')) return fulfill(route, []);
    if (path.endsWith('/billing/records')) return fulfill(route, state.records);
    if (path.endsWith('/households')) {
      if (method === 'GET') return fulfill(route, state.households);
      return fulfill(route, state.households[0]);
    }
    if (path.includes('/households/')) {
      if (method === 'DELETE') {
        const id = path.split('/').pop()!;
        state.households = state.households.filter((h) => h.id !== id);
        return fulfill(route, { id });
      }
      return fulfill(route, state.households[0]);
    }
    if (path.endsWith('/bill-types')) return fulfill(route, [flatType]);
    if (path.includes('/billing/pay/')) {
      const id = path.split('/').pop()!;
      options.onPay?.(id);
      const found = state.records.find((r) => r.id === id);
      if (found) {
        found.paymentStat = 'Paid';
        found.paidAt = '2026-06-16T10:00:00Z';
      }
      return fulfill(route, found ?? record(id));
    }
    return route.fulfill({ status: 404, json: { ok: false, error: 'Fixture 404' } });
  });
}

async function registration(page: Page) {
  await page.route('**/auth/registration', (route) => route.fulfill({ json: { ok: true, data: { open: true } } }));
}

type Debug = { surface: string | null; active: boolean; instances: number; created: number; destroyed: number };

async function scrollState(page: Page) {
  return page.evaluate(() => {
    const debug = (window as unknown as { __rtbSmoothScroll?: Debug }).__rtbSmoothScroll;
    return {
      htmlLenis: document.documentElement.classList.contains('lenis'),
      mainLenis: document.getElementById('admin-content')?.classList.contains('lenis') ?? false,
      debug,
    };
  });
}

async function openLanding(browser: Browser, contextOptions: Parameters<Browser['newContext']>[0] = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...contextOptions });
  const page = await context.newPage();
  await registration(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // The heading is static HTML. Wait for hydration, or input lands before smooth scrolling has started.
  await page.waitForFunction(() => {
    const heading = document.querySelector('h1')!;
    const hydrated = Object.keys(heading).some((key) => key.startsWith('__react'));
    const smooth = matchMedia('(min-width: 1024px) and (pointer: fine) and (hover: hover) and (prefers-reduced-motion: no-preference)').matches;
    return hydrated && (!smooth || '__rtbSmoothScroll' in window);
  });
  return { context, page };
}

async function openAdmin(browser: Browser, path: string, options: FixtureOptions & { viewport?: { width: number; height: number } } = {}) {
  const context = await browser.newContext({ viewport: options.viewport ?? { width: 1440, height: 700 } });
  const page = await context.newPage();
  await adminFixture(page, options);
  await page.goto(path);
  await expect(page.locator('#admin-content')).toBeVisible();
  return { context, page };
}

type MotionSample = { minOpacity: number; sawTransform: boolean };
type ModalProbe = { sawMidExit: boolean; openAtMidExit: boolean; opacityAtMidExit: number; reopened: boolean };

async function watchMotion(page: Page, selector: string) {
  await page.evaluate((selector) => {
    const el = document.querySelector(selector);
    if (!el) throw new Error(`No element matches ${selector}`);
    const sample: MotionSample = { minOpacity: 1, sawTransform: false };
    (window as unknown as { __rtbMotion?: MotionSample }).__rtbMotion = sample;
    new MutationObserver(() => {
      if (!el.isConnected) return;
      const style = getComputedStyle(el);
      sample.minOpacity = Math.min(sample.minOpacity, Number(style.opacity));
      if (style.transform !== 'none') sample.sawTransform = true;
    }).observe(el, { attributes: true, attributeFilter: ['style'] });
  }, selector);
}

async function motionSample(page: Page): Promise<MotionSample> {
  return page.evaluate(() => (window as unknown as { __rtbMotion: MotionSample }).__rtbMotion);
}

const manyRecords = (count: number) => Array.from({ length: count }, (_, i) => record(`r-${i}`));

test('Lenis activates only on desktop fine-pointer hover devices', async ({ browser }) => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1024, height: 768 }]) {
    const { context, page } = await openLanding(browser, { viewport });
    await expect(page.locator('html')).toHaveClass(/lenis/);
    expect(await scrollState(page)).toMatchObject({ htmlLenis: true, debug: { surface: 'window', active: true, instances: 1 } });
    await page.mouse.move(viewport.width / 2, viewport.height / 2);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(100);
    const mid = await page.evaluate(() => window.scrollY);
    expect(mid).toBeGreaterThan(20);
    expect(mid).toBeLessThan(290);
    await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - 300)).toBeLessThanOrEqual(2);
    await context.close();
  }

  const inactive = [
    { viewport: { width: 390, height: 844 } },
    { viewport: { width: 768, height: 1024 } },
    { viewport: { width: 1180, height: 820 }, hasTouch: true },
    { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' as const },
  ];
  for (const options of inactive) {
    const { context, page } = await openLanding(browser, options);
    await expect(page.locator('html')).not.toHaveClass(/lenis/);
    expect((await scrollState(page)).debug?.instances ?? 0).toBe(0);
    await page.mouse.move(options.viewport.width / 2, options.viewport.height / 2);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(80);
    expect(Math.round(await page.evaluate(() => window.scrollY))).toBe(300);
    await context.close();
  }
});

test('Lenis attaches to the admin main scroller on desktop only', async ({ browser }) => {
  const { context, page } = await openAdmin(browser, '/dashboard/', { records: manyRecords(30), viewport: { width: 1440, height: 600 } });
  await expect(page.locator('#admin-content')).toHaveClass(/lenis/);
  await expect(page.locator('html')).not.toHaveClass(/lenis/);
  expect(await scrollState(page)).toMatchObject({ mainLenis: true, htmlLenis: false, debug: { surface: 'admin', active: true, instances: 1 } });
  await expect(page.getByRole('region', { name: 'Transaksi' })).toBeVisible();
  await page.waitForTimeout(400);
  await page.mouse.move(900, 400);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(100);
  const mid = await page.evaluate(() => document.getElementById('admin-content')!.scrollTop);
  expect(mid).toBeGreaterThan(20);
  expect(mid).toBeLessThan(290);
  await expect
    .poll(async () => Math.abs((await page.evaluate(() => document.getElementById('admin-content')!.scrollTop)) - 300))
    .toBeLessThanOrEqual(2);
  await context.close();

  const mobile = await openAdmin(browser, '/dashboard/', { records: manyRecords(12), viewport: { width: 390, height: 844 } });
  await expect(mobile.page.locator('#admin-content')).not.toHaveClass(/lenis/);
  expect((await scrollState(mobile.page)).debug?.instances ?? 0).toBe(0);
  await mobile.context.close();
});

test('resizing across the breakpoint keeps a single Lenis instance', async ({ browser }) => {
  const { context, page } = await openLanding(browser);
  const initial = await scrollState(page);
  expect(initial.debug?.instances).toBe(1);
  expect(initial.debug!.created - initial.debug!.destroyed).toBe(1);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await scrollState(page)).debug?.instances).toBe(0);
  await expect(page.locator('html')).not.toHaveClass(/lenis/);
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(100);
  expect((await scrollState(page)).debug?.instances).toBe(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(async () => (await scrollState(page)).debug?.instances).toBe(1);
  const restored = await scrollState(page);
  expect(restored.debug!.created - restored.debug!.destroyed).toBe(1);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.waitForTimeout(100);
  const narrow = await scrollState(page);
  expect(narrow.debug?.instances).toBe(1);
  expect(narrow.debug!.created - narrow.debug!.destroyed).toBe(1);
  await context.close();

  const admin = await openAdmin(browser, '/dashboard/', { records: manyRecords(12) });
  await expect(admin.page.locator('#admin-content')).toHaveClass(/lenis/);
  await admin.page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await scrollState(admin.page)).debug?.instances).toBe(0);
  await expect(admin.page.locator('#admin-content')).not.toHaveClass(/lenis/);
  await admin.page.setViewportSize({ width: 1440, height: 700 });
  await expect.poll(async () => (await scrollState(admin.page)).debug?.instances).toBe(1);
  await expect(admin.page.locator('#admin-content')).toHaveClass(/lenis/);
  const adminState = await scrollState(admin.page);
  expect(adminState.debug!.created - adminState.debug!.destroyed).toBe(1);
  await admin.context.close();
});

test('anchor links smooth-scroll with hash and history', async ({ browser }) => {
  const { context, page } = await openLanding(browser);
  await expect(page.locator('html')).toHaveClass(/lenis/);
  const targetTop = (id: string) =>
    page.evaluate((id) => Math.round(document.getElementById(id)!.getBoundingClientRect().top + window.scrollY), id);
  const cara = await targetTop('cara-kerja');
  await page.getByLabel('Navigasi utama').getByRole('link', { name: 'Cara kerja' }).click();
  await expect(page).toHaveURL(/#cara-kerja$/);
  await page.waitForFunction(() => window.scrollY > 0);
  const early = await page.evaluate(() => window.scrollY);
  expect(early).toBeLessThan(cara - 30);
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - cara)).toBeLessThanOrEqual(2);

  await page.goBack();
  await expect(page).not.toHaveURL(/#cara-kerja$/);
  await expect.poll(async () => Math.round(await page.evaluate(() => window.scrollY))).toBe(0);
  await page.goForward();
  await expect(page).toHaveURL(/#cara-kerja$/);
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - cara)).toBeLessThanOrEqual(2);

  const layanan = await targetTop('layanan');
  const maxScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  const layananExpected = Math.min(layanan, maxScroll);
  await page.getByRole('link', { name: 'Info' }).click();
  await expect(page).toHaveURL(/#layanan$/);
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - layananExpected)).toBeLessThanOrEqual(2);

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(async () => Math.round(await page.evaluate(() => window.scrollY))).toBe(0);
  await page.mouse.move(720, 450);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(80);
  await page.evaluate(() => (document.querySelector('a[href="#cara-kerja"]') as HTMLAnchorElement).click());
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - cara)).toBeLessThanOrEqual(2);
  await context.close();
});

test('skip link focuses main and resets admin scroll', async ({ browser }) => {
  for (const viewport of [{ width: 1440, height: 600 }, { width: 390, height: 600 }]) {
    const { context, page } = await openAdmin(browser, '/dashboard/', { records: manyRecords(12), viewport });
    await page.evaluate(() => {
      document.getElementById('admin-content')!.scrollTop = 300;
    });
    await page.waitForTimeout(100);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Lewati ke konten' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#admin-content')).toBeFocused();
    await expect.poll(async () => await page.evaluate(() => document.getElementById('admin-content')!.scrollTop)).toBe(0);
    await expect(page).toHaveURL(/#admin-content$/);
    await context.close();
  }
});

test('keyboard scrolling works on window and admin main and interrupts smooth scroll', async ({ browser }) => {
  const { context, page } = await openLanding(browser);
  await page.locator('h1').click();
  await page.keyboard.press('PageDown');
  await expect.poll(async () => await page.evaluate(() => window.scrollY)).toBeGreaterThan(400);
  await page.keyboard.press('Home');
  await expect.poll(async () => Math.round(await page.evaluate(() => window.scrollY))).toBe(0);
  await page.keyboard.press('End');
  await expect
    .poll(async () => await page.evaluate(() => Math.abs(window.scrollY - (document.documentElement.scrollHeight - innerHeight))))
    .toBeLessThanOrEqual(2);
  await page.keyboard.press('Home');
  await expect.poll(async () => Math.round(await page.evaluate(() => window.scrollY))).toBe(0);
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => await page.evaluate(() => window.scrollY)).toBeGreaterThan(20);
  await page.keyboard.press('Space');
  await expect.poll(async () => await page.evaluate(() => window.scrollY)).toBeGreaterThan(300);

  await page.keyboard.press('Home');
  await expect.poll(async () => Math.round(await page.evaluate(() => window.scrollY))).toBe(0);
  await page.mouse.move(720, 450);
  await page.mouse.wheel(0, 800);
  await page.waitForTimeout(80);
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(820);
  await context.close();

  const admin = await openAdmin(browser, '/dashboard/', { records: manyRecords(12), viewport: { width: 1440, height: 600 } });
  await admin.page.locator('#admin-content').focus();
  await admin.page.keyboard.press('PageDown');
  await expect
    .poll(async () => await admin.page.evaluate(() => document.getElementById('admin-content')!.scrollTop))
    .toBeGreaterThan(300);
  await admin.page.keyboard.press('Home');
  await expect.poll(async () => Math.round(await admin.page.evaluate(() => document.getElementById('admin-content')!.scrollTop))).toBe(0);
  await admin.page.keyboard.press('End');
  await expect
    .poll(async () =>
      admin.page.evaluate(() => {
        const main = document.getElementById('admin-content')!;
        return Math.abs(main.scrollTop - (main.scrollHeight - main.clientHeight));
      })
    )
    .toBeLessThanOrEqual(2);
  await admin.context.close();
});

test('nested scrollers stay native while the admin main scroller stays put', async ({ browser }) => {
  const dialog = await openAdmin(browser, '/households/', { viewport: { width: 1440, height: 420 } });
  await dialog.page.getByRole('button', { name: '+ Tambah warga' }).click();
  const panel = dialog.page.getByRole('dialog', { name: 'Tambah warga' });
  await expect(panel).toBeVisible();
  await dialog.page.waitForTimeout(400);
  const scrollable = await panel.evaluate((el) => el.scrollHeight > el.clientHeight);
  expect(scrollable).toBe(true);
  const box = (await panel.boundingBox())!;
  await dialog.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await dialog.page.mouse.wheel(0, 200);
  await dialog.page.waitForTimeout(200);
  expect(await panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect(await dialog.page.evaluate(() => document.getElementById('admin-content')!.scrollTop)).toBe(0);
  await dialog.page.mouse.move(20, 20);
  await dialog.page.mouse.wheel(0, 200);
  await dialog.page.waitForTimeout(200);
  expect(await dialog.page.evaluate(() => document.getElementById('admin-content')!.scrollTop)).toBe(0);
  await dialog.context.close();

  const sidebar = await openAdmin(browser, '/dashboard/', { records: manyRecords(12), viewport: { width: 1440, height: 320 } });
  const nav = sidebar.page.getByRole('navigation', { name: 'Utama' });
  expect(await nav.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  const navBox = (await nav.boundingBox())!;
  await sidebar.page.mouse.move(navBox.x + navBox.width / 2, navBox.y + navBox.height / 2);
  await sidebar.page.mouse.wheel(0, 200);
  await sidebar.page.waitForTimeout(200);
  expect(await nav.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect(await sidebar.page.evaluate(() => document.getElementById('admin-content')!.scrollTop)).toBe(0);
  await sidebar.context.close();

  const longHousehold = { ...baseHousehold, id: 'synthetic-house-long', houseNumber: `B-02-${'X'.repeat(200)}` };
  const table = await openAdmin(browser, '/households/', {
    households: [baseHousehold, longHousehold, ...Array.from({ length: 10 }, (_, i) => ({ ...baseHousehold, id: `h-${i}`, houseNumber: `C-${i}` }))],
    viewport: { width: 1440, height: 700 },
  });
  const region = table.page.getByRole('region', { name: 'Warga' });
  await expect(region).toBeVisible();
  expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  const regionBox = (await region.boundingBox())!;
  await table.page.mouse.move(regionBox.x + regionBox.width / 2, regionBox.y + 80);
  await table.page.mouse.wheel(120, 0);
  await table.page.waitForTimeout(100);
  const afterHorizontal = await region.evaluate((el) => el.scrollLeft);
  expect(afterHorizontal).toBeGreaterThan(60);
  await table.page.keyboard.down('Shift');
  await table.page.mouse.wheel(0, 120);
  await table.page.keyboard.up('Shift');
  await table.page.waitForTimeout(100);
  const afterShift = await region.evaluate((el) => el.scrollLeft);
  expect(afterShift).toBeGreaterThan(afterHorizontal + 60);
  await table.page.mouse.wheel(80, 80);
  await table.page.waitForTimeout(500);
  expect(await region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(afterShift + 40);
  expect(await table.page.evaluate(() => document.getElementById('admin-content')!.scrollTop)).toBeGreaterThan(20);
  await table.context.close();
});

test('reduced motion uses native scrolling and dynamic preference toggles Lenis', async ({ browser }) => {
  const reduced = await openLanding(browser, { reducedMotion: 'reduce' });
  await expect(reduced.page.locator('html')).not.toHaveClass(/lenis/);
  await reduced.page.mouse.move(720, 450);
  await reduced.page.mouse.wheel(0, 300);
  await reduced.page.waitForTimeout(60);
  expect(Math.round(await reduced.page.evaluate(() => window.scrollY))).toBe(300);
  await reduced.context.close();

  const { context, page } = await openLanding(browser);
  await expect(page.locator('html')).toHaveClass(/lenis/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => (await scrollState(page)).debug?.instances).toBe(0);
  await expect(page.locator('html')).not.toHaveClass(/lenis/);
  await page.mouse.move(720, 450);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(60);
  expect(Math.round(await page.evaluate(() => window.scrollY))).toBe(300);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(async () => (await scrollState(page)).debug?.instances).toBe(1);
  await expect(page.locator('html')).toHaveClass(/lenis/);
  const state = await scrollState(page);
  expect(state.debug!.created - state.debug!.destroyed).toBe(1);
  await context.close();

  const admin = await openAdmin(browser, '/dashboard/', { records: manyRecords(12), viewport: { width: 1440, height: 600 } });
  await expect(admin.page.locator('#admin-content')).toHaveClass(/lenis/);
  await admin.page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => (await scrollState(admin.page)).debug?.instances).toBe(0);
  await expect(admin.page.locator('#admin-content')).not.toHaveClass(/lenis/);
  await admin.page.mouse.move(900, 400);
  await admin.page.mouse.wheel(0, 300);
  await admin.page.waitForTimeout(60);
  expect(Math.round(await admin.page.evaluate(() => document.getElementById('admin-content')!.scrollTop))).toBe(300);
  await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(async () => (await scrollState(admin.page)).debug?.instances).toBe(1);
  await expect(admin.page.locator('#admin-content')).toHaveClass(/lenis/);
  const adminState = await scrollState(admin.page);
  expect(adminState.debug!.created - adminState.debug!.destroyed).toBe(1);
  await admin.context.close();
});

test('ScrollTrigger reveals still fire with Lenis active', async ({ browser }) => {
  const { context, page } = await openLanding(browser, { viewport: { width: 1440, height: 700 } });
  const paid = page.locator('[data-paid]');
  await expect(paid).toHaveCSS('opacity', '0.5');
  await page.mouse.move(720, 350);
  await page.mouse.wheel(0, 1200);
  await expect(paid).toHaveCSS('opacity', '1');
  await expect(page.locator('[data-collection-bar]')).toHaveCSS('transform', 'none');
  await expect(page.locator('[data-meter]')).toHaveCSS('transform', 'none');
  await context.close();
});

test('reload restores scroll, hash loads land, overscroll clamps, and native scroll takes over', async ({ browser }) => {
  const { context, page } = await openLanding(browser);
  await page.mouse.move(720, 450);
  await page.mouse.wheel(0, 1200);
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - 1200)).toBeLessThanOrEqual(2);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/lenis/);
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - 1200)).toBeLessThanOrEqual(5);

  await page.goto('/#cara-kerja');
  await expect(page.locator('html')).toHaveClass(/lenis/);
  const cara = await page.evaluate(() => Math.round(document.getElementById('cara-kerja')!.getBoundingClientRect().top + window.scrollY));
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - cara)).toBeLessThanOrEqual(2);

  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/lenis/);
  await page.mouse.move(720, 450);
  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(0);
  await page.evaluate(() => window.scrollTo(0, 99999));
  await page.waitForTimeout(200);
  const max = await page.evaluate(() => Math.round(document.documentElement.scrollHeight - innerHeight));
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(max);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.mouse.wheel(0, 800);
  await page.waitForTimeout(60);
  await page.evaluate(() => {
    document.documentElement.scrollTop = 100;
  });
  await page.waitForTimeout(500);
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - 100)).toBeLessThanOrEqual(5);
  await context.close();
});

test('Lenis limit updates after admin content grows', async ({ browser }) => {
  const { context, page } = await openAdmin(browser, '/dashboard/', { records: manyRecords(30), viewport: { width: 1440, height: 600 } });
  await expect(page.getByRole('region', { name: 'Transaksi' })).toBeVisible();
  await page.waitForTimeout(800);
  await page.mouse.move(900, 400);
  await page.mouse.wheel(0, 5000);
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const main = document.getElementById('admin-content')!;
          return Math.abs(main.scrollTop - (main.scrollHeight - main.clientHeight));
        }),
      { timeout: 4000 }
    )
    .toBeLessThanOrEqual(2);
  await context.close();
});

test('KPI bar shrinks and AnimatedNumber continues from the previous value', async ({ page }) => {
  let pays = 0;
  const records = [
    record('p-1', { totalAmount: '100000', ratePerUnitSnapshot: '100000' }),
    record('p-2', { totalAmount: '100000', ratePerUnitSnapshot: '100000' }),
  ];
  const dashboards = [
    { period, totalBilled: 1000000, totalCollected: 800000, totalArrears: 0, collectionRate: 0.8, paidCount: 8, pendingCount: 2, overdueCount: 0, totalCount: 10 },
    { period, totalBilled: 1000000, totalCollected: 500000, totalArrears: 0, collectionRate: 0.5, paidCount: 5, pendingCount: 2, overdueCount: 0, totalCount: 10 },
    { period, totalBilled: 1000000, totalCollected: 300000, totalArrears: 0, collectionRate: 0.3, paidCount: 3, pendingCount: 2, overdueCount: 0, totalCount: 10 },
  ];
  await adminFixture(page, { records, dashboard: () => dashboards[Math.min(pays, 2)]!, onPay: () => { pays++; } });
  await page.goto('/dashboard/');
  const bar = page.locator('[role="progressbar"] > div').first();
  const kpi = page.locator('section[aria-label="Ringkasan pembayaran"] p.tabular-nums').first();
  const amount = async () => Number((await kpi.innerText()).replace(/[^\d]/g, '')) / 100;
  await expect.poll(amount, { timeout: 3000 }).toBe(800000);
  await page.waitForTimeout(300);

  const payFirst = async () => {
    await page.getByRole('button', { name: 'Tandai lunas' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Konfirmasi pembayaran' });
    await expect(dialog).toBeVisible();
    const refreshed = page.waitForResponse((r) => r.url().includes('/api/v1/dashboard') && r.request().method() === 'GET');
    await dialog.getByRole('button', { name: 'Ya, tandai lunas' }).click();
    await refreshed;
  };

  await payFirst();
  await page.waitForFunction(() => {
    const el = document.querySelector('[role="progressbar"] > div');
    return el ? getComputedStyle(el).transform !== 'none' : false;
  });
  const midBar = await bar.evaluate((el) => getComputedStyle(el).transform);
  const midAmount = await amount();
  const midScale = midBar.startsWith('matrix') ? Number(midBar.slice(7).split(',')[0]) : null;
  expect(midScale).not.toBeNull();
  expect(midScale!).toBeGreaterThan(1);
  expect(midAmount).toBeGreaterThan(500000);
  expect(midAmount).toBeLessThan(800000);

  await payFirst();
  await page.waitForTimeout(80);
  expect(await amount()).toBeGreaterThan(320000);
  await expect.poll(amount, { timeout: 3000 }).toBe(300000);
  await expect
    .poll(async () => bar.evaluate((el) => getComputedStyle(el).transform), { timeout: 3000 })
    .toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
});

test('hero entrance, nav underline, and FAQ disclosure respect motion preferences', async ({ browser }) => {
  const { context, page } = await openLanding(browser);
  await page.waitForTimeout(900);
  const hero = await page.evaluate(() =>
    [...document.querySelectorAll('[data-hero-item]')].map((el) => ({ opacity: getComputedStyle(el).opacity, transform: getComputedStyle(el).transform }))
  );
  expect(hero.length).toBe(4);
  expect(hero.every((item) => item.opacity === '1' && item.transform === 'none')).toBe(true);
  const link = page.getByLabel('Navigasi utama').getByRole('link', { name: 'Cara kerja' });
  await link.hover();
  await page.waitForTimeout(300);
  expect(await link.evaluate((el) => getComputedStyle(el, '::after').transform)).toContain('matrix(1');
  await page.locator('#faq summary').first().click();
  await expect(page.locator('#faq details').first().locator('.disclosure-body')).toHaveCSS('animation-name', 'disclosure-reveal');
  await context.close();

  const reduced = await openLanding(browser, { reducedMotion: 'reduce' });
  const reducedHero = await reduced.page.evaluate(() =>
    [...document.querySelectorAll('[data-hero-item]')].map((el) => ({ opacity: getComputedStyle(el).opacity, transform: getComputedStyle(el).transform, style: el.getAttribute('style') }))
  );
  expect(reducedHero.every((item) => item.opacity === '1' && item.transform === 'none' && item.style === null)).toBe(true);
  await reduced.context.close();
});

test('modal reverses smoothly when reopened mid-exit and is instant with reduced motion', async ({ browser }) => {
  const { context, page } = await openAdmin(browser, '/households/');
  await page.getByRole('button', { name: '+ Tambah warga' }).click();
  const dialog = page.getByRole('dialog', { name: 'Tambah warga' });
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(400);
  await expect(dialog).toHaveCSS('opacity', '1');
  await page.evaluate(() => {
    const el = document.querySelector('dialog[open]') as HTMLDialogElement;
    const trigger = [...document.querySelectorAll('button')].find((button) => button.textContent?.includes('Tambah warga')) as HTMLButtonElement;
    const probe: ModalProbe = { sawMidExit: false, openAtMidExit: false, opacityAtMidExit: 1, reopened: false };
    (window as unknown as { __rtbModalProbe?: ModalProbe }).__rtbModalProbe = probe;
    new MutationObserver(() => {
      if (probe.reopened) return;
      const opacity = Number(getComputedStyle(el).opacity);
      if (el.open && opacity < 1) {
        probe.sawMidExit = true;
        probe.openAtMidExit = el.open;
        probe.opacityAtMidExit = opacity;
        probe.reopened = true;
        trigger.click();
      }
    }).observe(el, { attributes: true, attributeFilter: ['style'] });
  });
  await page.getByRole('button', { name: 'Tutup dialog' }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __rtbModalProbe: ModalProbe }).__rtbModalProbe.reopened))
    .toBe(true);
  const probe = await page.evaluate(() => (window as unknown as { __rtbModalProbe: ModalProbe }).__rtbModalProbe);
  expect(probe.sawMidExit).toBe(true);
  expect(probe.openAtMidExit).toBe(true);
  expect(probe.opacityAtMidExit).toBeLessThan(1);
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('opacity', '1');
  await expect(dialog).toHaveCSS('transform', 'none');
  await context.close();

  const reducedCtx = await browser.newContext({ viewport: { width: 1440, height: 700 }, reducedMotion: 'reduce' });
  const reducedPage = await reducedCtx.newPage();
  await adminFixture(reducedPage);
  await reducedPage.goto('/households/');
  await reducedPage.getByRole('button', { name: '+ Tambah warga' }).click();
  const reducedDialog = reducedPage.getByRole('dialog', { name: 'Tambah warga' });
  await expect(reducedDialog).toBeVisible();
  await expect(reducedDialog).toHaveCSS('opacity', '1');
  await expect(reducedDialog).toHaveCSS('transform', 'none');
  await reducedPage.keyboard.press('Escape');
  await expect(reducedDialog).toHaveCount(0);
  await reducedCtx.close();
});

test('household delete fades the row before removing it', async ({ browser }) => {
  const second = { ...baseHousehold, id: 'synthetic-house-2', houseNumber: 'TEST-02' };
  const { context, page } = await openAdmin(browser, '/households/', { households: [baseHousehold, second] });
  const row = page.getByRole('row').filter({ hasText: 'TEST-02' });
  await row.getByRole('button', { name: 'Hapus rumah TEST-02', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Hapus warga TEST-02?' });
  await expect(dialog).toBeVisible();
  await watchMotion(page, 'tr[data-household-id="synthetic-house-2"]');
  await dialog.getByRole('button', { name: 'Hapus warga' }).click();
  await expect(row).toHaveCount(0);
  const fading = await motionSample(page);
  expect(fading.minOpacity).toBeLessThan(1);
  expect(fading.sawTransform).toBe(true);
  await context.close();
});

test('page transition and sidebar indicator animate on admin route change', async ({ browser }) => {
  const { context, page } = await openAdmin(browser, '/dashboard/', { records: manyRecords(4) });
  await page.waitForTimeout(700);
  const indicator = page.locator('nav[aria-label="Utama"] span[aria-hidden="true"]').first();
  const before = await indicator.evaluate((el) => getComputedStyle(el).transform);
  await watchMotion(page, 'main#admin-content > div > div');
  await page.getByRole('link', { name: 'Warga', exact: true }).click();
  await expect(page).toHaveURL(/\/households\/?$/);
  await expect.poll(async () => (await motionSample(page)).minOpacity).toBeLessThan(1);
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const el = document.querySelector('main#admin-content > div > div');
        if (!el) return null;
        const style = getComputedStyle(el);
        return { opacity: style.opacity, transform: style.transform };
      })
    )
    .toEqual({ opacity: '1', transform: 'none' });
  const sampled = await motionSample(page);
  expect(sampled.minOpacity).toBeLessThan(1);
  expect(sampled.sawTransform).toBe(true);
  await page.waitForTimeout(500);
  const after = await indicator.evaluate((el) => getComputedStyle(el).transform);
  expect(after).not.toBe(before);
  await context.close();
});
