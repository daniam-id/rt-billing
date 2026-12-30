import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';

test('production build requires an explicit origin and indexing is opt-in', () => {
  const config = (overrides: Record<string, string>) => execFileSync(process.execPath, ['-e',
    "process.stdout.write(require('./next.config.js')('phase-production-build').env.PUBLIC_INDEX_ENABLED)",
  ], { encoding: 'utf8', env: { ...overrides }, stdio: 'pipe' });
  for (const url of ['', 'invalid', 'http://localhost:3001', 'https://127.0.0.1', 'https://api.example.org/path']) {
    expect(() => config({ NEXT_PUBLIC_API_URL: url })).toThrow(/NEXT_PUBLIC_API_URL/);
  }
  const web = { NEXT_PUBLIC_API_URL: 'https://api.example.org', NEXT_PUBLIC_SITE_URL: 'https://example.org' };
  expect(config(web)).toBe('false');
  expect(config({ NEXT_PUBLIC_DEMO_MODE: 'true', INDEX_PUBLIC_SITE: 'true' })).toBe('false');
  expect(config({ ...web, INDEX_PUBLIC_SITE: 'true', VERCEL_ENV: 'preview' })).toBe('false');
  expect(config({ ...web, INDEX_PUBLIC_SITE: 'true' })).toBe('true');
  expect(() => config({ ...web, INDEX_PUBLIC_SITE: 'true', NEXT_PUBLIC_SITE_URL: '' })).toThrow(/NEXT_PUBLIC_SITE_URL/);
});

test('landing shows a neutral fallback while registration status is pending', async ({ page }) => {
  let release: (() => void) | undefined;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/auth/registration', async route => {
    await held;
    await route.fulfill({ json: { ok: true, data: { open: true } } });
  });
  await page.goto('/');
  const main = page.locator('main');
  await expect(main.getByRole('link', { name: 'Masuk' })).toBeVisible();
  await expect(main.getByRole('link', { name: 'Cara kerja' })).toHaveAttribute('href', '#cara-kerja');
  await expect(main.getByRole('link', { name: 'Daftar RT' })).toHaveCount(0);
  await expect(page.getByText(/Pendaftaran RT sedang ditutup|Status pendaftaran/)).toHaveCount(0);
  release?.();
  await expect(main.getByRole('link', { name: 'Daftar RT' })).toHaveAttribute('href', '/daftar/');
  await expect(main.getByRole('link', { name: 'Cara kerja' })).toHaveCount(0);
});

test('landing hides registration when the API reports it closed', async ({ page }) => {
  await page.route('**/auth/registration', route => route.fulfill({ json: { ok: true, data: { open: false } } }));
  await page.goto('/');
  await expect(page.getByText('Pendaftaran RT sedang ditutup.').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Daftar RT' })).toHaveCount(0);
  await expect(page.locator('main').getByRole('link', { name: 'Masuk' })).toHaveAttribute('href', '/login/');
  await expect(page.locator('main').getByRole('link', { name: 'Cara kerja' })).toHaveAttribute('href', '#cara-kerja');
});

test('landing reports an unavailable status and recovers when the check is retried', async ({ page }) => {
  let open: boolean | undefined;
  await page.route('**/auth/registration', route => open === undefined
    ? route.abort() : route.fulfill({ json: { ok: true, data: { open } } }));
  await page.goto('/');
  const register = page.getByRole('link', { name: 'Daftar RT' });
  await expect(page.getByText(/Status pendaftaran belum bisa diperiksa/).first()).toBeVisible();
  await expect(register).toHaveCount(0);
  open = false;
  await page.getByRole('button', { name: 'Coba lagi' }).first().click();
  await expect(page.getByText('Pendaftaran RT sedang ditutup.').first()).toBeVisible();
  await expect(page.getByText(/Status pendaftaran belum bisa diperiksa/)).toHaveCount(0);
  await expect(register).toHaveCount(0);
  open = true;
  await page.reload();
  await expect(register).toHaveCount(2);
  await register.first().click();
  await expect(page).toHaveURL(/\/daftar\/$/);
});

test('landing without JavaScript offers only the static Masuk and Cara kerja links', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Daftar RT' })).toHaveCount(0);
  await expect(page.getByText(/Pendaftaran RT sedang ditutup|Status pendaftaran/)).toHaveCount(0);
  await expect(page.locator('main').getByRole('link', { name: 'Masuk' })).toHaveAttribute('href', '/login/');
  await expect(page.locator('main').getByRole('link', { name: 'Cara kerja' })).toHaveAttribute('href', '#cara-kerja');
  await expect(page.locator('#layanan').getByRole('link', { name: 'Masuk' })).toHaveAttribute('href', '/login/');
  await expect(page.locator('#layanan').getByRole('link', { name: 'Cara kerja' })).toHaveAttribute('href', '#cara-kerja');
  await page.close();
});

for (const javaScriptEnabled of [false, true]) {
  test(`landing content and navigation work with reduced motion and JS=${javaScriptEnabled}`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, javaScriptEnabled, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
    await page.route('**/auth/registration', route => route.fulfill({ json: { ok: true, data: { open: true } } }));
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('25 m³ × Rp3.500 = Rp87.500')).toBeVisible();
    await expect(page.locator('[data-paid]')).toHaveCSS('transform', 'none');
    await expect(page.locator('[data-collection-bar]')).toHaveCSS('transform', 'none');
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.getByRole('link', { name: 'Masuk' }).first().click();
    await expect(page).toHaveURL(/\/login\/$/);
    await page.close();
  });
}

test('landing reveals stacked steps on scroll and clears motion when preferences change', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route('**/auth/registration', route => route.fulfill({ json: { ok: true, data: { open: true } } }));
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Daftar RT' }).first()).toBeVisible();
  const paid = page.locator('[data-paid]');
  await expect(paid).toHaveCSS('opacity', '0.5');
  await paid.scrollIntoViewIfNeeded();
  await expect(paid).toHaveCSS('opacity', '1');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(paid).toHaveCSS('transform', 'none');
  await expect(page.locator('[data-meter]')).toHaveCSS('transform', 'none');
  await expect(page.locator('[data-collection-bar]')).toHaveCSS('transform', 'none');
});

test('landing adds dashboard preview, data rules, and short FAQ in order', async ({ page }) => {
  await page.route('**/auth/registration', route => route.fulfill({ json: { ok: true, data: { open: true } } }));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Setiap rumah');
  await expect(page.getByText('25 m³ × Rp3.500 = Rp87.500')).toBeVisible();
  await expect(page.locator('#cara-kerja')).toBeVisible();
  await expect(page.locator('#pratinjau')).toBeVisible();
  await expect(page.locator('#aturan')).toBeVisible();
  await expect(page.locator('#faq')).toBeVisible();
  await expect(page.locator('#layanan')).toBeVisible();
  const order = await page.evaluate(() => {
    const ids = ['cara-kerja', 'pratinjau', 'aturan', 'faq', 'layanan'];
    const els = ids.map((id) => document.getElementById(id));
    if (els.some((el) => !el)) return false;
    return els.every((el, i) => i === 0 || (els[i - 1]!.compareDocumentPosition(el!) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
  });
  expect(order).toBe(true);
  await expect(page.locator('#pratinjau').getByRole('heading', { level: 2 })).toHaveText('Ringkasan iuran di satu halaman.');
  await expect(page.locator('#aturan').getByRole('heading', { level: 2 })).toHaveText('Aturan data yang dijaga sistem.');
  await expect(page.locator('#faq').getByRole('heading', { level: 2 })).toHaveText('Pertanyaan singkat');
  await expect(page.locator('#aturan li h3')).toHaveText([
    'Data tiap RT terpisah',
    'Tagihan lunas terkunci',
    'Tarif tersimpan per periode',
  ]);
  await expect(page.locator('#faq details')).toHaveCount(4);
  await expect(page.locator('#faq summary')).toHaveText([
    'Bagaimana tagihan air dihitung?',
    'Bagaimana iuran tetap seperti keamanan dan kebersihan diatur?',
    'Bisakah periode lunas di-reset?',
    'Bagaimana jika lupa password?',
  ]);
});

test('dashboard preview numbers match its illustrated rows', async ({ page }) => {
  await page.route('**/auth/registration', route => route.fulfill({ json: { ok: true, data: { open: true } } }));
  await page.goto('/');
  const preview = page.locator('#pratinjau');
  await expect(preview.getByText('Data ilustrasi', { exact: true })).toBeVisible();
  const rows = preview.locator('tbody tr');
  await expect(rows).toHaveCount(5);
  const parsed = await rows.evaluateAll((trs) => trs.map((tr) => {
    const cells = [...tr.querySelectorAll('td')].map((td) => td.textContent?.trim() ?? '');
    return {
      house: cells[0]?.replace(/^Rumah\s+/, ''),
      resident: cells[1],
      type: cells[2],
      amount: Number(cells[3]?.replace(/\D/g, '')),
      status: cells[4],
    };
  }));
  expect(parsed).toEqual([
    { house: 'A-07', resident: 'Warga A-07', type: 'PDAM', amount: 87500, status: 'Lunas' },
    { house: 'A-01', resident: 'Warga A-01', type: 'Keamanan', amount: 50000, status: 'Lunas' },
    { house: 'A-02', resident: 'Warga A-02', type: 'Kebersihan', amount: 25000, status: 'Tunggakan' },
    { house: 'A-03', resident: 'Warga A-03', type: 'PDAM', amount: 52500, status: 'Tunggakan' },
    { house: 'B-01', resident: 'Warga B-01', type: 'Keamanan', amount: 50000, status: 'Lunas' },
  ]);
  const total = parsed.reduce((sum, row) => sum + row.amount, 0);
  const collected = parsed.filter((row) => row.status === 'Lunas').reduce((sum, row) => sum + row.amount, 0);
  const arrears = parsed.filter((row) => row.status === 'Tunggakan').reduce((sum, row) => sum + row.amount, 0);
  const rate = `${(Math.round((collected / total) * 1000) / 10).toFixed(1).replace('.', ',')}%`;
  expect({ total, collected, arrears, rate }).toEqual({ total: 265000, collected: 187500, arrears: 77500, rate: '70,8%' });
  await expect(preview.locator('[data-kpi="collected"]')).toHaveText('Rp187.500');
  await expect(preview.locator('[data-kpi="total"]')).toHaveText('Rp265.000');
  await expect(preview.locator('[data-kpi="arrears"]')).toHaveText('Rp77.500');
  await expect(preview.locator('[data-kpi="rate"]')).toHaveText('70,8%');
  await expect(preview.getByText('3 lunas dari 5 tagihan')).toBeVisible();
  await expect(preview.getByRole('progressbar', { name: '70,8% nominal terkumpul' })).toHaveAttribute('aria-valuenow', '70.8');
  await expect(preview.locator('[data-collection-bar]')).toHaveAttribute('style', /width:\s*70\.8%/);
});

for (const javaScriptEnabled of [false, true]) {
  test(`FAQ opens with click and keyboard when JS=${javaScriptEnabled}`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, javaScriptEnabled, viewport: { width: 390, height: 844 } });
    await page.route('**/auth/registration', route => route.fulfill({ json: { ok: true, data: { open: true } } }));
    await page.goto('/');
    const faq = page.locator('#faq');
    const items = faq.locator('details');
    await expect(items).toHaveCount(4);
    await expect(faq.locator('a')).toHaveAttribute('href', '/lupa-password/');
    const first = items.nth(0);
    await expect(first).toHaveJSProperty('open', false);
    await first.locator('summary').click();
    await expect(first).toHaveJSProperty('open', true);
    await expect(first.locator('p')).toBeVisible();
    await expect(first.locator('p')).toContainText('meter awal dan akhir');
    await first.locator('summary').click();
    await expect(first).toHaveJSProperty('open', false);
    const second = items.nth(1);
    await second.locator('summary').focus();
    await expect(second.locator('summary')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(second).toHaveJSProperty('open', true);
    await expect(second.locator('p')).toBeVisible();
    await page.keyboard.press('Space');
    await expect(second).toHaveJSProperty('open', false);
    await page.close();
  });
}

for (const width of [1440, 1024, 768, 390, 320]) {
  test(`landing has no horizontal overflow at ${width}px`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, reducedMotion: 'reduce', viewport: { width, height: 900 } });
    await page.route('**/auth/registration', route => route.fulfill({ json: { ok: true, data: { open: true } } }));
    await page.goto('/');
    const metrics = await page.evaluate(() => {
      const measure = (selector: string) => {
        const el = document.querySelector(selector);
        return el ? [el.scrollWidth, el.clientWidth] : null;
      };
      return {
        doc: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
        preview: measure('#pratinjau'),
        table: measure('#pratinjau table'),
        rules: measure('#aturan'),
        faq: measure('#faq'),
      };
    });
    expect(metrics.doc[0]).toBeLessThanOrEqual(metrics.doc[1]);
    for (const key of ['preview', 'table', 'rules', 'faq'] as const) {
      const pair = metrics[key];
      expect(pair, key).not.toBeNull();
      expect(pair![0], key).toBeLessThanOrEqual(pair![1]);
    }
    await page.close();
  });
}

for (const width of [320, 390, 768]) {
  test(`story arrows leave room before the next step title at ${width}px`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, reducedMotion: 'reduce', viewport: { width, height: 900 } });
    await page.route('**/auth/registration', route => route.fulfill({ json: { ok: true, data: { open: false } } }));
    await page.goto('/');
    const gaps = await page.locator('#cara-kerja ol > li').evaluateAll((items) => items.slice(0, 2).map((li, index) => {
      const arrow = li.querySelector('svg')!.getBoundingClientRect();
      const nextTitle = items[index + 1]!.querySelector('h3')!.getBoundingClientRect();
      return Math.round(nextTitle.top - arrow.bottom);
    }));
    expect(gaps).toHaveLength(2);
    for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(16);
    await page.close();
  });
}

test('collection bar fills once when scrolled into view', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route('**/auth/registration', route => route.fulfill({ json: { ok: true, data: { open: true } } }));
  await page.goto('/');
  const bar = page.locator('[data-collection-bar]');
  await expect(bar).toHaveCSS('transform', /matrix/);
  await bar.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await expect(bar).toHaveCSS('transform', 'none');
});

for (const javaScriptEnabled of [false, true]) {
  test(`mobile dashboard keeps totals for all five bills with JS=${javaScriptEnabled}`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, javaScriptEnabled, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
    await page.route('**/auth/registration', route => route.fulfill({ json: { ok: true, data: { open: true } } }));
    await page.goto('/');
    const preview = page.locator('#pratinjau');
    const bills = preview.getByRole('listitem');
    await expect(bills).toHaveCount(3);
    await expect(bills.nth(0)).toContainText('Rumah A-07');
    await expect(bills.nth(0)).toContainText('Lunas');
    await expect(bills.nth(0)).toContainText('Rp87.500');
    await expect(bills.nth(1)).toContainText('Rumah A-02');
    await expect(bills.nth(1)).toContainText('Tunggakan');
    await expect(bills.nth(1)).toContainText('Rp25.000');
    await expect(bills.nth(2)).toContainText('Rumah A-03');
    await expect(bills.nth(2)).toContainText('Tunggakan');
    await expect(bills.nth(2)).toContainText('Rp52.500');
    await expect(preview.getByText(/mencakup kelima tagihan/)).toBeVisible();
    const toggle = preview.locator('summary');
    await expect(toggle).toHaveAccessibleName('Lihat 2 tagihan lainnya');
    await toggle.focus();
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(bills).toHaveCount(5);
    await expect(bills.nth(3)).toContainText('Rumah A-01');
    await expect(bills.nth(3)).toContainText('Rp50.000');
    await expect(bills.last()).toContainText('B-01');
    await expect(preview.locator('[data-kpi="total"]')).toHaveText('Rp265.000');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.keyboard.press('Space');
    await expect(bills).toHaveCount(3);
    await expect(page.locator('#layanan a[href="/login/"]')).toBeVisible();
    if (javaScriptEnabled) {
      for (const scope of ['main', 'footer']) {
        await expect(page.locator(scope).getByRole('link', { name: 'Daftar RT' })).toHaveAttribute('href', '/daftar/');
        await expect(page.locator(scope).getByRole('link', { name: 'Masuk' })).toHaveAttribute('href', '/login/');
      }
    }
    await page.close();
  });
}

test('unknown addresses show an Indonesian page with a way back', async ({ page }) => {
  await page.goto('/alamat-yang-tidak-ada/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Halaman tidak ditemukan');
  await expect(page.getByRole('link', { name: 'Kembali ke halaman utama' })).toHaveAttribute('href', '/');
});
