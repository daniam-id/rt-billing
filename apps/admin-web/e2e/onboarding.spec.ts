import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { WEB_ORIGIN, stateFile, type E2eState } from './state';

function apiLog(): string {
  const state = JSON.parse(readFileSync(stateFile, 'utf8')) as E2eState;
  return readFileSync(state.apiLog, 'utf8');
}

async function waitForMailLink(to: string, subjectPrefix: string): Promise<string> {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    const log = apiLog();
    for (const block of log.split(/(?=\[mail\] to=)/)) {
      if (!block.startsWith(`[mail] to=${to}\n`)) continue;
      if (!block.includes(`Subject: ${subjectPrefix}`)) continue;
      const match = /http:\/\/127\.0\.0\.1:3412\/buat-password\/#token=[A-Za-z0-9_-]+/.exec(block);
      if (match) return match[0];
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`No mail link for ${to} (${subjectPrefix}) in API log:\n${apiLog()}`);
}

async function registerAndSetPassword(
  page: Page,
  input: { name: string; rtName: string; email: string; password: string }
): Promise<void> {
  await page.goto('/daftar/');
  await page.getByLabel('Nama pengurus').fill(input.name);
  await page.getByLabel('Nama RT').fill(input.rtName);
  await page.getByLabel('Email').fill(input.email);
  await page.getByRole('button', { name: 'Daftar', exact: true }).click();
  await expect(page.getByText('Cek email Anda untuk membuat password.')).toBeVisible();

  const link = await waitForMailLink(input.email, 'Buat password RT-Billing');
  await page.goto(link);
  await expect(page.getByText(input.rtName, { exact: true })).toBeVisible();
  await expect(page.getByText(input.email, { exact: true })).toBeVisible();
  await page.getByLabel('Password baru').fill(input.password);
  await page.getByLabel('Ulangi password').fill(input.password);
  await page.getByRole('button', { name: 'Simpan password', exact: true }).click();
  await expect(page).toHaveURL(/\/login\/?$/);
}

async function login(page: Page, username: string, password: string): Promise<void> {
  await page.goto('/login/');
  await page.getByLabel('Email atau nama pengguna').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
}

async function onboard(
  page: Page,
  input: {
    name: string;
    rtName: string;
    email: string;
    password: string;
    houseNumber: string;
    headOfFamily: string;
  }
): Promise<string> {
  await registerAndSetPassword(page, input);
  await login(page, input.email, input.password);

  await page.getByRole('link', { name: 'Jenis iuran dan tarif', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Jenis iuran dan tarif', exact: true })).toBeVisible();
  const rateForm = page.getByRole('form', { name: 'Iuran Keamanan' });
  await rateForm.getByLabel('Tarif per satuan (Rp)').fill('50000');
  await rateForm.getByLabel('Aktif untuk tagihan baru').check();
  await rateForm.getByRole('button', { name: 'Simpan tarif' }).click();
  await expect(rateForm.getByRole('status')).toContainText('Tersimpan.');

  await page.getByRole('link', { name: 'Warga', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Warga', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Tambah warga' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nomor rumah').fill(input.houseNumber);
  await dialog.getByLabel('Kepala keluarga').fill(input.headOfFamily);
  await dialog.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: input.houseNumber })).toBeVisible();

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Mulai dalam 3 langkah' })).toBeVisible();
  const period = await page.getByLabel('Periode', { exact: true }).inputValue();
  await page.getByRole('button', { name: 'Buat tagihan bulan ini' }).click();
  await expect(page.getByText(`Berhasil membuat 1 tagihan untuk ${period}.`)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Mulai dalam 3 langkah' })).toHaveCount(0);

  const row = page
    .getByRole('row')
    .filter({ hasText: input.houseNumber })
    .filter({ hasText: 'Iuran Keamanan' });
  await expect(row).toBeVisible();
  await expect(row).toContainText('50.000');
  await expect(row).toContainText('Belum dibayar');
  return period;
}

test('a new RT reaches its first bill and cannot see another RT', async ({ page }) => {
  const periodA = await onboard(page, {
    name: 'Pengurus A',
    rtName: 'RT 01 RW 01 Melati',
    email: 'rt-a@contoh.id',
    password: 'password-rt-a-123',
    houseNumber: 'A-01',
    headOfFamily: 'Warga A',
  });
  expect(periodA).toMatch(/^\d{4}-\d{2}$/);
  await expect(page.locator('tbody[data-house]').filter({ hasText: 'Warga A' })).toHaveCount(1);

  await page.getByRole('button', { name: 'Keluar', exact: true }).click();
  await expect(page).toHaveURL(/\/login\/?$/);

  const periodB = await onboard(page, {
    name: 'Pengurus B',
    rtName: 'RT 02 RW 02 Anggrek',
    email: 'rt-b@contoh.id',
    password: 'password-rt-b-123',
    houseNumber: 'A-01',
    headOfFamily: 'Warga B',
  });
  expect(periodB).toBe(periodA);
  await expect(page.locator('tbody[data-house]').filter({ hasText: 'Warga B' })).toHaveCount(1);
  await expect(page.getByText('Warga A')).toHaveCount(0);

  await page.getByRole('button', { name: 'Tandai lunas Iuran Keamanan rumah A-01' }).click();
  await page.getByRole('button', { name: 'Ya, tandai lunas' }).click();
  const notice = page.locator('[data-notice]');
  await expect(notice).toContainText('Pembayaran tercatat.');
  await expect(page.getByText('1 lunas dari 1 tagihan')).toBeVisible();
  await notice.getByRole('button', { name: 'Batalkan pembayaran yang baru dicatat' }).click();
  await page.getByLabel('Alasan pembatalan').fill('Uang belum diterima');
  await page.getByRole('dialog').getByRole('button', { name: 'Batalkan pembayaran' }).click();
  await expect(notice).toContainText('Pembayaran dibatalkan.');
  await expect(page.getByText('0 lunas dari 1 tagihan')).toBeVisible();
  await page.getByRole('link', { name: 'Buku pembayaran', exact: true }).click();
  const history = page.getByRole('region', { name: 'Riwayat pembayaran' }).getByRole('listitem');
  await expect(history).toHaveCount(2);
  await expect(history.first()).toContainText('Alasan: Uang belum diterima');
  await expect(history.first()).toContainText('oleh rt-b@contoh.id');
  await expect(history.last()).toContainText('Pembayaran dicatat · Rumah A-01');

  await page.getByRole('link', { name: 'Warga', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Warga', exact: true })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'A-01' }).filter({ hasText: 'Warga B' })).toBeVisible();
  await expect(page.getByText('Warga A')).toHaveCount(0);
});

test('handover: new officer takes over and the old password stops working', async ({ page, browser }) => {
  const oldEmail = 'pengurus-lama@contoh.id';
  const newEmail = 'pengurus-baru@contoh.id';
  const oldPassword = 'password-lama-123';
  const newPassword = 'password-baru-456';
  const rtName = 'RT 03 RW 03 Handover';

  await registerAndSetPassword(page, {
    name: 'Pengurus Lama',
    rtName,
    email: oldEmail,
    password: oldPassword,
  });
  await login(page, oldEmail, oldPassword);

  await page.getByRole('link', { name: 'Pengaturan RT', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Pengaturan RT', exact: true })).toBeVisible();
  const form = page.getByRole('form', { name: 'Ganti email' });
  await form.getByLabel('Email baru').fill(newEmail);
  await form.getByLabel('Password sekarang').fill(oldPassword);
  await form.getByRole('button', { name: 'Kirim link verifikasi' }).click();
  await expect(form.getByRole('status')).toContainText('Jika email baru dapat digunakan');

  const link = await waitForMailLink(newEmail, 'Verifikasi email baru');
  const newOfficer = await browser.newContext({
    baseURL: WEB_ORIGIN,
    viewport: { width: 1440, height: 1000 },
  });
  try {
    const newPage = await newOfficer.newPage();
    await newPage.goto(link);
    await expect(newPage.getByText(rtName, { exact: true })).toBeVisible();
    await expect(newPage.getByText(newEmail, { exact: true })).toBeVisible();
    await newPage.getByLabel('Password baru').fill(newPassword);
    await newPage.getByLabel('Ulangi password').fill(newPassword);
    await newPage.getByRole('button', { name: 'Simpan password', exact: true }).click();
    await expect(newPage).toHaveURL(/\/login\/?$/);

    await newPage.getByLabel('Email atau nama pengguna').fill(oldEmail);
    await newPage.getByLabel('Password').fill(oldPassword);
    await newPage.getByRole('button', { name: 'Masuk', exact: true }).click();
    await expect(newPage.locator('main').getByRole('alert')).toContainText('Email, nama pengguna, atau password salah');
    await expect(newPage).toHaveURL(/\/login\/?$/);

    await newPage.getByLabel('Email atau nama pengguna').fill(newEmail);
    await newPage.getByLabel('Password').fill(newPassword);
    await newPage.getByRole('button', { name: 'Masuk', exact: true }).click();
    await expect(newPage.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
  } finally {
    await newOfficer.close();
  }

  await page.reload();
  await expect(page).toHaveURL(/\/login\/?$/);
});
