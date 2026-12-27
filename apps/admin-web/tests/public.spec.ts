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

test('landing offers registration only after confirmation and recovers from failure', async ({ page }) => {
  let open: boolean | undefined;
  await page.route('**/auth/registration', route => open === undefined
    ? route.abort() : route.fulfill({ json: { ok: true, data: { open } } }));
  await page.goto('/');
  const register = page.getByRole('link', { name: 'Daftar RT' });
  await expect(page.getByText(/Status pendaftaran belum/).first()).toBeVisible();
  await expect(register).toHaveCount(0);
  open = false;
  await page.getByRole('button', { name: 'Coba lagi' }).first().click();
  await expect(page.getByText(/Pendaftaran RT sedang ditutup/).first()).toBeVisible();
  await expect(register).toHaveCount(0);
  open = true;
  await page.reload();
  await register.first().click();
  await expect(page).toHaveURL(/\/daftar\/$/);
});

for (const javaScriptEnabled of [false, true]) {
  test(`landing content and navigation work with reduced motion and JS=${javaScriptEnabled}`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, javaScriptEnabled, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
    await page.route('**/auth/registration', route => route.fulfill({ json: { ok: true, data: { open: true } } }));
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('25 m³ × Rp3.500 = Rp87.500')).toBeVisible();
    await expect(page.locator('[data-paid]')).toHaveCSS('transform', 'none');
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
});
