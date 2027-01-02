import { expect, test, type Frame, type Page } from '@playwright/test';

const axePath = require.resolve('axe-core/axe.min.js');
const AXE_RUN = {
  runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
};

const DEMO_VIEWS = [
  { name: 'ringkasan', path: '/dashboard/', ready: '#judul' },
  { name: 'tagihan', path: '/dashboard/#/tagihan', ready: '#judul' },
  { name: 'kuitansi', path: '/dashboard/#/kuitansi', ready: '#judul' },
  { name: 'warga', path: '/dashboard/#/warga', ready: '#judul' },
  { name: 'meter', path: '/dashboard/#/meter', ready: '#judul' },
  { name: 'laporan', path: '/dashboard/#/laporan', ready: '#judul' },
  { name: 'pengaturan', path: '/dashboard/#/pengaturan', ready: '#judul' },
];

function track(page: Page) {
  const errors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 300)); });
  page.on('pageerror', (err) => errors.push(`PAGEERROR ${err.message.slice(0, 300)}`));
  return errors;
}

async function openDemo(page: Page, path: string, ready = 'h1') {
  await page.goto(path);
  await page.locator('.rt-preview').waitFor();
  await expect(page.locator(ready).first()).toBeVisible();
  await page.waitForFunction(() => {
    const el = document.querySelector('.rt-preview .app') || document.querySelector('.rt-preview');
    return !!el && Object.keys(el).some((key) => key.startsWith('__react'));
  });
}

async function runAxe(target: Page | Frame) {
  await target.addScriptTag({ path: axePath });
  return target.evaluate(async (runOnly) => {
    const axe = (window as unknown as { axe: { run: (ctx: Document, options: unknown) => Promise<{ violations: { id: string; impact: string | null; nodes: { target: unknown; failureSummary?: string }[] }[] }> } }).axe;
    const result = await axe.run(document, runOnly);
    return result.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.length,
      samples: v.nodes.slice(0, 3).map((n) => ({ target: n.target, summary: n.failureSummary?.slice(0, 220) })),
    }));
  }, AXE_RUN);
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

for (const width of [390, 1440]) {
  test(`demo landing passes axe at ${width}px`, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const errors = track(page);
    await openDemo(page, '/');
    await page.waitForTimeout(400);
    expect(await runAxe(page)).toEqual([]);
    const handle = await page.locator('iframe[title="Dashboard interaktif RT Billing"]').elementHandle();
    const frame = await handle!.contentFrame();
    await frame!.locator('#judul').waitFor();
    expect(await runAxe(frame!), `iframe at ${width}px`).toEqual([]);
    expect(errors).toEqual([]);
  });

  test(`demo dashboard views pass axe at ${width}px`, async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const errors = track(page);
    for (const view of DEMO_VIEWS) {
      await openDemo(page, view.path, view.ready);
      await page.waitForTimeout(400);
      expect(await runAxe(page), `${view.path} at ${width}px`).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}

for (const view of [{ name: 'landing', path: '/', ready: 'h1' }, ...DEMO_VIEWS]) {
  test(`demo ${view.name} fits every target width and 200% zoom`, async ({ page }) => {
    test.setTimeout(120000);
    const errors = track(page);
    for (const width of [320, 375, 390, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: width <= 390 ? 844 : 900 });
      await openDemo(page, view.path, view.ready);
      await page.waitForTimeout(200);
      expect(await overflow(page), `${view.path} at ${width}px`).toBeLessThanOrEqual(1);
    }
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: width <= 390 ? 844 : 900 });
      await openDemo(page, view.path, view.ready);
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      await page.waitForTimeout(200);
      expect(await overflow(page), `${view.path} 200% zoom at ${width}px`).toBeLessThanOrEqual(1);
    }
    expect(errors).toEqual([]);
  });
}

test('embedded dashboard never steals focus from the landing page', async ({ page }) => {
  const errors = track(page);
  for (const path of ['/', '/benchmark/']) {
    await page.goto(path);
    await expect(page.locator('.rt-preview h1')).toBeVisible();
    await page.locator('.rt-preview .lompat').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#isi')).toBeFocused();
    const frame = page.frameLocator('iframe[title="Dashboard interaktif RT Billing"]');
    await frame.locator('#judul').waitFor();
    await page.waitForTimeout(300);
    await expect(page.locator('#isi')).toBeFocused();
  }

  await page.route(/\/dashboard\/$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 350));
    await route.continue();
  });
  await page.goto('/');
  const input = page.locator('#coba input#uang');
  await expect(input).toBeVisible();
  await input.focus();
  const frame = page.frameLocator('iframe[title="Dashboard interaktif RT Billing"]');
  await frame.locator('#judul').waitFor();
  await page.waitForTimeout(300);
  await expect(input).toBeFocused();
  await input.fill('90.000');
  await expect(page.locator('#coba')).toContainText('Rp6.000');
  expect(errors).toEqual([]);
});

test('demo view switcher keeps focus on the landing controls', async ({ page }) => {
  const errors = track(page);
  await openDemo(page, '/');
  const frame = page.frameLocator('iframe[title="Dashboard interaktif RT Billing"]');
  await frame.locator('#judul').waitFor();
  const switcher = page.locator('.switcher');
  const tagihan = switcher.getByRole('button', { name: 'Tagihan' });
  await tagihan.click();
  await frame.locator('#judul', { hasText: 'Tagihan' }).waitFor();
  await expect(tagihan).toBeFocused();

  const ringkasan = switcher.getByRole('button', { name: 'Ringkasan' });
  await ringkasan.focus();
  await page.keyboard.press('Enter');
  await frame.locator('#judul', { hasText: 'Ringkasan' }).waitFor();
  await expect(ringkasan).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(switcher.getByRole('button', { name: 'Tagihan' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(switcher.getByRole('button', { name: 'Kuitansi' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.demo-bar').getByRole('link', { name: /Buka demo/ })).toBeFocused();
  expect(errors).toEqual([]);
});

test('Escape closes only the topmost receipt dialog and keeps the sheet open', async ({ page }) => {
  const errors = track(page);
  await openDemo(page, '/dashboard/#/kuitansi', '#judul');
  const firstRow = page.locator('.tabel-wrap tbody tr').first();
  await expect(firstRow).toBeVisible();
  await firstRow.click();
  const sheet = page.locator('dialog[open]');
  await expect(sheet.locator('article.paper')).toBeVisible();
  const receiptUrl = page.url();

  await sheet.getByRole('button', { name: 'Ubah tanggal' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(2);
  const dateDialog = page.locator('dialog[open]').last();
  await expect(dateDialog.getByRole('heading', { name: 'Ubah tanggal terima' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await expect(sheet.locator('article.paper')).toBeVisible();
  await expect(page).toHaveURL(receiptUrl);
  await expect(sheet.getByRole('button', { name: 'Ubah tanggal' })).toBeFocused();

  await page.waitForTimeout(400);
  await sheet.getByRole('button', { name: 'Batalkan kuitansi' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(2);
  const voidDialog = page.locator('dialog[open]').last();
  await expect(voidDialog.getByRole('heading', { name: /Batalkan kuitansi/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await expect(sheet.locator('article.paper')).toBeVisible();
  await expect(page).toHaveURL(receiptUrl);
  await expect(sheet.getByRole('button', { name: 'Batalkan kuitansi' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('command palette opens with Ctrl+K, navigates with keyboard, and restores focus on Escape', async ({ page }) => {
  const errors = track(page);
  await openDemo(page, '/dashboard/');
  const trigger = page.locator('.rt-preview .cari');
  await trigger.click();
  const dialog = page.locator('dialog[open]');
  const input = dialog.getByRole('combobox');
  await expect(input).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await page.keyboard.press('Control+k');
  await expect(input).toBeFocused();
  await page.keyboard.type('rumah 5');
  await expect(dialog.locator('.opt').first()).toBeVisible();
  await expect(input).toHaveAttribute('aria-activedescendant', 'opt0');
  await page.keyboard.press('ArrowDown');
  await expect(input).toHaveAttribute('aria-activedescendant', 'opt1');
  await page.keyboard.press('ArrowUp');
  await expect(input).toHaveAttribute('aria-activedescendant', 'opt0');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/tagihan\//);
  await expect(page.getByRole('combobox')).toHaveCount(0);
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('.cari')).toBeFocused();
  expect(errors).toEqual([]);
});

test('receipt redate and void flows validate and persist in the demo ledger', async ({ page }) => {
  const errors = track(page);
  await openDemo(page, '/dashboard/#/kuitansi', '#judul');
  const firstRow = page.locator('.tabel-wrap tbody tr').first();
  await expect(firstRow).toBeVisible();
  await firstRow.click();
  const sheet = page.locator('dialog[open]').last();
  await expect(sheet.locator('article.paper')).toBeVisible();

  await sheet.getByRole('button', { name: 'Ubah tanggal' }).click();
  const dateDialog = page.locator('dialog[open]').last();
  await expect(dateDialog.getByRole('heading', { name: 'Ubah tanggal terima' })).toBeVisible();
  const year = await dateDialog.locator('#ubah-tahun').inputValue();
  const monthLabel = await dateDialog.locator('#ubah-bulan').evaluate((el) => (el as HTMLSelectElement).options[(el as HTMLSelectElement).selectedIndex].text);
  const day = await dateDialog.locator('#ubah-hari').inputValue();
  const newDay = day === '1' ? '2' : '1';
  await dateDialog.locator('#ubah-hari').selectOption(newDay);
  await dateDialog.getByRole('button', { name: 'Simpan tanggal' }).click();
  await expect(dateDialog.locator('.err')).toContainText('minimal 5 huruf');
  await dateDialog.locator('#sebab').fill('Salah tanggal catat');
  await dateDialog.getByRole('button', { name: 'Simpan tanggal' }).click();
  await expect(page.locator('.toast')).toContainText('Tanggal terima diubah.');
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await expect(sheet.locator('article.paper')).toContainText(`${Number(newDay)} ${monthLabel} ${year}`);

  await page.waitForTimeout(400);
  await sheet.getByRole('button', { name: 'Batalkan kuitansi' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(2);
  const voidDialog = page.locator('dialog[open]').last();
  const voidButton = voidDialog.getByRole('button', { name: 'Batalkan kuitansi' });
  await expect(voidButton).toBeEnabled({ timeout: 3000 });
  await voidButton.click();
  await expect(voidDialog.locator('.err')).toContainText('minimal 5 huruf');
  await voidDialog.locator('#alasan').fill('Salah pilih rumah');
  await voidButton.click();
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await expect(page.locator('.toast').filter({ hasText: 'dibatalkan.' })).toBeVisible();
  await expect(sheet.locator('.pill').first()).toContainText('Dibatalkan');
  await expect(sheet.locator('article.paper')).toContainText('BATAL');
  expect(errors).toEqual([]);
});

test('household create and edit validate duplicates and persist changes', async ({ page }) => {
  const errors = track(page);
  await openDemo(page, '/dashboard/#/warga', '#judul');
  await page.locator('.tabel-wrap tbody tr').first().waitFor();
  await page.getByRole('link', { name: 'Tambah warga' }).click();
  const dialog = page.locator('dialog[open]');
  await dialog.getByRole('button', { name: 'Simpan' }).click();
  await expect(dialog.locator('.err')).toHaveCount(2);
  await dialog.locator('#w-no').fill('1');
  await dialog.locator('#w-name').fill('Warga Uji');
  await dialog.getByRole('button', { name: 'Simpan' }).click();
  await expect(dialog.locator('.err')).toContainText('sudah terdaftar');
  await dialog.locator('#w-no').fill('99A');
  await dialog.locator('#w-phone').fill('0812-0000-9999');
  await dialog.getByRole('button', { name: 'Simpan' }).click();
  await expect(page).toHaveURL(/#\/warga\//);
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  const sheet = page.locator('dialog[open]');
  await expect(sheet).toContainText('Warga Uji');
  await expect(sheet).toContainText('99A');
  await page.waitForTimeout(400);
  await sheet.getByRole('button', { name: 'Ubah data' }).click();
  const edit = page.locator('dialog[open]').last();
  await expect(edit.locator('#w-name')).toBeVisible();
  await edit.locator('#w-name').fill('Warga Uji Diubah');
  await edit.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await expect(page.locator('dialog[open]')).toContainText('Warga Uji Diubah');
  expect(errors).toEqual([]);
});

test('settings due creation validates rate format and demo data tab renders', async ({ page }) => {
  const errors = track(page);
  await openDemo(page, '/dashboard/#/pengaturan', '#judul');
  await page.getByRole('button', { name: 'Tambah iuran' }).click();
  const dialog = page.locator('dialog[open]');
  await dialog.getByRole('button', { name: 'Simpan' }).click();
  await expect(dialog.locator('.err')).toHaveCount(2);
  await dialog.locator('#i-name').fill('Iuran Uji');
  await dialog.locator('#i-rate').fill('55.00');
  await dialog.getByRole('button', { name: 'Simpan' }).click();
  await expect(dialog.locator('.err')).toContainText('Titik untuk ribuan');
  await dialog.locator('#i-rate').fill('12.500');
  await dialog.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('.toast')).toContainText('Iuran ditambahkan.');
  await expect(page.locator('.list')).toContainText('Iuran Uji');
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Data demo' }).click();
  await expect(page.locator('.rt-preview')).toContainText('Kumpulan data');
  expect(errors).toEqual([]);
});

test('closing a past book requires the checklist and records the close', async ({ page }) => {
  const errors = track(page);
  await openDemo(page, '/dashboard/#/laporan', '#judul');
  await page.getByRole('button', { name: /Pilih bulan laporan/ }).click();
  await page.getByRole('menuitem', { name: /November 2026/ }).click();
  await page.getByRole('button', { name: /Tutup buku November 2026/ }).click();
  const dialog = page.locator('dialog[open]');
  const submit = dialog.getByRole('button', { name: 'Tutup buku', exact: true });
  await expect(submit).toBeDisabled();
  await dialog.locator('input[type=checkbox]').check();
  await expect(submit).toBeEnabled({ timeout: 3000 });
  await submit.click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('.toast')).toContainText('Buku November 2026 ditutup.');
  expect(errors).toEqual([]);
});

test('fault simulation keeps the unsure state until the payment is checked', async ({ page }) => {
  const errors = track(page);
  await openDemo(page, '/dashboard/?uji=putus#/tagihan', '#judul');
  const row = page.locator('.tabel-wrap tbody tr').first();
  await expect(row).toBeVisible();
  await row.click();
  const sheet = page.locator('dialog[open]');
  await sheet.getByRole('button', { name: 'Periksa kuitansi' }).click();
  const pay = sheet.getByRole('button', { name: /^Terima Rp/ });
  await expect(pay).toBeEnabled({ timeout: 3000 });
  await pay.click();
  await expect(sheet).toContainText('belum pasti tercatat', { timeout: 4000 });
  await sheet.getByRole('button', { name: 'Periksa sekarang' }).click();
  await expect(page.locator('dialog[open]').last()).toContainText(/tercatat/);
  expect(errors).toEqual([]);
});

test('empty and large demo datasets fit at 320px on every view', async ({ page }) => {
  test.setTimeout(180000);
  const errors = track(page);
  const views: [string, string][] = [
    ['', 'Ringkasan'],
    ['#/tagihan', 'Tagihan'],
    ['#/kuitansi', 'Kuitansi'],
    ['#/warga', 'Warga'],
    ['#/laporan', 'Laporan'],
    ['#/meter', 'Meter air'],
    ['#/pengaturan', 'Pengaturan'],
  ];
  await page.setViewportSize({ width: 320, height: 844 });
  for (const data of ['kosong', 'besar']) {
    for (const [hash, heading] of views) {
      await page.goto(`/dashboard/?data=${data}${hash}`);
      await expect(page.locator('#judul')).toHaveText(heading);
      await page.waitForTimeout(250);
      expect(await overflow(page), `?data=${data}${hash || '#/'} at 320px`).toBeLessThanOrEqual(1);
    }
  }
  expect(errors).toEqual([]);
});

test('demo app routes redirect to their dashboard views', async ({ page }) => {
  const errors = track(page);
  for (const [path, hash, heading] of [
    ['/households/', '#/warga', 'Warga'],
    ['/invoices/', '#/pengaturan/iuran', 'Pengaturan'],
    ['/ledger/', '#/laporan', 'Laporan'],
    ['/pengaturan/', '#/pengaturan', 'Pengaturan'],
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/dashboard/${hash}$`));
    await expect(page.locator('#judul')).toHaveText(heading);
  }
  expect(errors).toEqual([]);
});
