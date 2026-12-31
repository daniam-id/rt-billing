import { expect, test } from '@playwright/test';

async function ready(page: import('@playwright/test').Page, path = '/') {
  await page.goto(path);
  await page.locator('.rt-preview').waitFor();
  await expect(page.locator('h1').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
}

test('landing keeps its sections and the embedded payment stays a local demo', async ({ page }) => {
  await ready(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Iuran satu RT,\s*jelas per rumah\./);
  await expect(page.locator('#coba input#uang')).toHaveValue('100.000');
  const start = await page.evaluate(() => localStorage.length);
  await page.locator('#coba input#uang').fill('90.000');
  await expect(page.locator('#coba')).toContainText('Rp6.000');
  await page.locator('#coba input#uang').fill('100.000');
  await page.locator('#coba').getByRole('button', { name: 'Periksa kuitansi' }).click();
  await expect(page.locator('#coba')).toContainText('DRAF');
  await expect(page.locator('#coba')).toContainText('Di halaman ini tidak ada yang dicatat.');
  expect(await page.evaluate(() => localStorage.length)).toBe(start);
});

test('landing menu, section links, FAQ, and CTA remain interactive', async ({ page }) => {
  await ready(page);
  await page.getByRole('link', { name: 'Cara kerja' }).first().click();
  await expect(page).toHaveURL(/#cara$/);
  await page.locator('details').nth(2).locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('details[open]')).toHaveCount(1);
  await expect(page.locator('details[open]')).toContainText('Warga cukup menerima');

  await page.locator('.hero-depan').getByRole('link', { name: 'Coba demo' }).click();
  await expect(page).toHaveURL(/\/dashboard\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ringkasan');
});

test('mobile landing menu opens, closes with Escape, and follows section links', async ({ page }) => {
  await ready(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = page.locator('#menu-depan');
  await page.getByRole('button', { name: 'Buka navigasi' }).click();
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).not.toBeVisible();
  await page.getByRole('button', { name: 'Buka navigasi' }).click();
  await menu.getByRole('link', { name: 'Fitur' }).click();
  await expect(page).toHaveURL(/#fitur$/);
  await expect(menu).not.toBeVisible();
});

test('landing meter example and plot filters work without leaving demo mode', async ({ page }) => {
  await ready(page);
  const row = page.locator('#meter form.meter-row').first();
  const openValue = Number((await row.locator('div:nth-child(2) .num').innerText()).replace(/\./g, ''));
  await row.locator('[data-meter="close"]').fill(String(openValue - 1));
  await row.getByRole('button', { name: 'Simpan' }).click();
  await expect(row).toContainText('kurang dari angka awal');
  await row.locator('[data-meter="close"]').fill(String(openValue + 10));
  await row.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.locator('#meter [role="status"]')).toContainText('10 m³');

  const filters = page.locator('.signature .legend button');
  await expect(filters).toHaveCount(5);
  for (const filter of await filters.all()) {
    await filter.click();
    await expect(filter).toHaveAttribute('aria-pressed', 'true');
    await filter.click();
    await expect(filter).toHaveAttribute('aria-pressed', 'false');
  }
  await page.locator('.signature .denah .petak').first().click();
  await expect(page).toHaveURL(/\/dashboard\/#\/tagihan\//);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ringkasan');
});

test('dashboard payment review and receipt issue stay in demo mode', async ({ page }) => {
  await ready(page, '/dashboard/');
  await page.getByRole('button', { name: /^Rumah 5,/ }).click();
  const dialog = page.locator('dialog[open]').last();
  await expect(dialog).toContainText('Uang diterima');
  await expect(dialog.getByRole('button', { name: 'Periksa kuitansi' })).toBeEnabled({ timeout: 3000 });
  await dialog.getByRole('button', { name: 'Periksa kuitansi' }).click();
  await expect(dialog).toContainText('DRAF');
  const receiptButton = dialog.getByRole('button', { name: /^Terima Rp/ });
  await expect(receiptButton).toBeEnabled({ timeout: 3000 });
  await receiptButton.click();
  await expect(dialog).toContainText('tercatat');
  await expect(dialog).toContainText('sekarang lunas');
});

test('dashboard meter validation and mobile navigation work', async ({ page }) => {
  await ready(page, '/dashboard/');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('link', { name: 'Meter air' }).filter({ visible: true }).last().click();
  const row = page.locator('form.meter-row').first();
  await expect(row).toBeVisible();
  const pendingBefore = await page.locator('form.meter-row').count();
  const openValue = Number((await row.locator('div:nth-child(2) .num').innerText()).replace(/\./g, ''));
  await row.locator('[data-meter="close"]').fill(String(openValue - 1));
  await row.getByRole('button', { name: 'Simpan' }).click();
  await expect(row).toContainText('kurang dari angka awal');
  await row.locator('[data-meter="close"]').fill(String(openValue + 10));
  await row.locator('[data-meter="close"]').press('Enter');
  await expect(page.locator('form.meter-row')).toHaveCount(pendingBefore - 1);
  await page.getByRole('button', { name: /Sudah diisi/ }).click();
  await expect(page.locator('table.tabel')).toContainText('10 m³');
  await page.getByRole('button', { name: 'Lainnya' }).click();
  await expect(page.locator('dialog[open]')).toContainText('Laporan');
});

test('landmarks and controls have accessible names and all target widths fit', async ({ page }) => {
  await ready(page);
  await expect(page.getByRole('main')).toBeVisible();
  const unnamed = await page.locator('.rt-preview button, .rt-preview a').evaluateAll((nodes) => nodes
    .filter((node) => {
      const element = node as HTMLElement;
      return !element.getAttribute('aria-label') && !element.innerText.trim() && !element.getAttribute('title');
    }).length);
  expect(unnamed).toBe(0);

  for (const width of [320, 390, 820, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `overflow at ${width}px`).toBe(true);
  }
});

test('captures after-porting desktop and mobile screenshots', async ({ browser }, testInfo) => {
  for (const view of [
    { name: 'landing-desktop', path: '/', width: 1440, height: 900 },
    { name: 'landing-mobile', path: '/', width: 390, height: 844 },
    { name: 'dashboard-desktop', path: '/dashboard/', width: 1440, height: 900 },
    { name: 'dashboard-mobile', path: '/dashboard/', width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await ready(page, view.path);
    if (view.path === '/dashboard/') await page.waitForSelector('.app');
    await page.screenshot({ path: testInfo.outputPath(`${view.name}.png`), fullPage: true, animations: 'disabled' });
    await context.close();
  }
});
