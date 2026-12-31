import { expect, test } from '@playwright/test';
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

test('production landing keeps the preview sections and sends its main CTA to login', async ({ page }) => {
  await page.goto('/');
  const preview = page.locator('.rt-preview');
  await expect(preview.getByRole('heading', { level: 1 })).toHaveText(/Satu petak,\s*satu rumah\./);
  await expect(preview.getByRole('navigation', { name: 'Utama' })).toBeVisible();
  await expect(preview.locator('#manfaat')).toBeVisible();
  await expect(preview.locator('#fitur')).toBeVisible();
  await expect(preview.locator('#cara')).toBeVisible();
  await expect(preview.locator('#tanya details')).toHaveCount(6);
  await expect(preview.locator('.product-image img')).toHaveAttribute('src', '/preview/dashboard-desktop.webp');
  await expect(preview.locator('.hero-actions').getByRole('link', { name: /Coba demo/ })).toHaveAttribute('href', '/login/');
  await expect(preview.locator('.bilah').getByRole('link', { name: 'Coba demo' })).toHaveAttribute('href', '/login/');
});

test('landing sample payment stays in the browser and the actual dashboard stays protected', async ({ page }) => {
  let apiRequests = 0;
  page.on('request', (request) => { if (/\/api\/v1\//.test(request.url())) apiRequests += 1; });
  await page.goto('/');
  await page.locator('.rt-preview').waitFor();
  const storageLength = await page.evaluate(() => localStorage.length);
  await page.locator('#coba input#uang').fill('90.000');
  await page.locator('#coba').getByRole('button', { name: 'Periksa kuitansi' }).click();
  await expect(page.locator('#coba')).toContainText('DRAF');
  await expect(page.locator('#coba')).toContainText('Di halaman ini tidak ada yang dicatat.');
  expect(await page.evaluate(() => localStorage.length)).toBe(storageLength);
  expect(apiRequests).toBe(0);

  await page.goto('/dashboard/');
  await expect(page).toHaveURL(/\/login\/$/);
  await expect(page.locator('.rt-preview')).toHaveCount(0);
});

test('landing FAQ, landmarks, and controls remain keyboard accessible', async ({ page }) => {
  await page.goto('/');
  const preview = page.locator('.rt-preview');
  await expect(preview.getByRole('main')).toBeVisible();
  const faq = preview.locator('#tanya details');
  await expect(faq).toHaveCount(6);
  await expect(preview.locator('#tanya details[open]')).toHaveCount(1);
  await faq.nth(1).locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(faq.nth(1)).toHaveJSProperty('open', true);
  await expect(preview.locator('#tanya details[open]')).toHaveCount(1);
  const unnamed = await preview.locator('button, a').evaluateAll((nodes) => nodes.filter((node) => {
    const element = node as HTMLElement;
    return !element.getAttribute('aria-label') && !element.innerText.trim() && !element.getAttribute('title');
  }).length);
  expect(unnamed).toBe(0);
});

for (const width of [1440, 1024, 768, 390, 320]) {
  test(`production landing fits the viewport at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.locator('.rt-preview h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });
}

test('unknown addresses show an Indonesian page with a way back', async ({ page }) => {
  await page.goto('/alamat-yang-tidak-ada/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Halaman tidak ditemukan');
  await expect(page.getByRole('link', { name: 'Kembali ke halaman utama' })).toHaveAttribute('href', '/');
});
