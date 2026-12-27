import { expect, test, type Page, type Route } from '@playwright/test';

const validToken = 'synthetic-valid-token';
const rtName = 'RT 04 RW 09 Sukamaju';
const email = 'pengurus@contoh.id';
const oldUser = { id: 'old-user', username: 'old-admin', fullName: 'Old Admin', role: 'admin' };

async function fixture(page: Page, options: { open?: boolean; authenticated?: boolean } = {}) {
  const state = {
    open: options.open ?? true,
    registerCalls: [] as unknown[],
    forgotCalls: [] as unknown[],
    passwordLinkCalls: [] as string[],
    setPasswordCalls: [] as unknown[],
  };
  if (options.authenticated) {
    await page.addInitScript(({ user }) => {
      localStorage.setItem('rt-billing-auth', JSON.stringify({ token: 'old-session-token', user }));
    }, { user: oldUser });
  }
  const fulfill = (route: Route, data: unknown, status = 200) => route.fulfill({ status, json: { ok: true, data } });
  const fail = (route: Route, status: number, error: string) => route.fulfill({ status, json: { ok: false, error } });
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();
    if (path.endsWith('/auth/registration') && method === 'GET') {
      return fulfill(route, { open: state.open });
    }
    if (path.endsWith('/auth/register') && method === 'POST') {
      state.registerCalls.push(route.request().postDataJSON());
      await new Promise<void>((resolve) => setTimeout(resolve, 250));
      return fulfill(route, { message: 'Cek email Anda untuk membuat password.' }, 202);
    }
    if (path.endsWith('/auth/forgot-password') && method === 'POST') {
      state.forgotCalls.push(route.request().postDataJSON());
      return fulfill(route, { message: 'Cek email Anda untuk membuat password.' }, 202);
    }
    if (path.endsWith('/auth/password-link') && method === 'POST') {
      const body = route.request().postDataJSON() as { token: string };
      state.passwordLinkCalls.push(body.token);
      if (body.token !== validToken) return fail(route, 400, 'Link tidak berlaku atau sudah dipakai');
      return fulfill(route, { rtName, email, purpose: 'password' });
    }
    if (path.endsWith('/auth/set-password') && method === 'POST') {
      const body = route.request().postDataJSON() as { token: string; password: string };
      state.setPasswordCalls.push(body);
      if (body.token !== validToken) return fail(route, 400, 'Link tidak berlaku atau sudah dipakai');
      return route.fulfill({ status: 204 });
    }
    return fail(route, 404, 'Fixture 404');
  });
  return state;
}

test('register shows the check-email message and submits once on double click', async ({ page }) => {
  const state = await fixture(page);
  await page.goto('/daftar/');
  await expect(page.getByText('Gratis selama masa awal.')).toBeVisible();
  await page.getByLabel('Nama pengurus').fill('Budi Santoso');
  await page.getByLabel('Nama RT').fill(rtName);
  await page.getByLabel('Email').fill('budi@contoh.id');
  await page.getByLabel('Nomor WhatsApp').fill('0812-3456-7890');
  await page.getByRole('button', { name: 'Daftar', exact: true }).dblclick();
  await expect(page.getByText('Cek email Anda untuk membuat password.')).toBeVisible();
  expect(state.registerCalls).toHaveLength(1);
  expect(state.registerCalls[0]).toEqual({
    name: 'Budi Santoso',
    rtName,
    email: 'budi@contoh.id',
    whatsapp: '0812-3456-7890',
  });
});

test('closed registration shows Pendaftaran RT sedang ditutup without a form', async ({ page }) => {
  await fixture(page, { open: false });
  await page.goto('/daftar/');
  await expect(page.getByText('Pendaftaran RT sedang ditutup')).toBeVisible();
  await expect(page.locator('form')).toHaveCount(0);
  await expect(page.getByRole('textbox')).toHaveCount(0);
});

test('forgot password always shows the same confirmation', async ({ page }) => {
  const state = await fixture(page);
  for (const address of ['terdaftar@contoh.id', 'tidak-terdaftar@contoh.id']) {
    await page.goto('/lupa-password/');
    await page.getByLabel('Email').fill(address);
    await page.getByRole('button', { name: 'Kirim link', exact: true }).click();
    await expect(page.getByText('Cek email Anda untuk membuat password.')).toBeVisible();
  }
  expect(state.forgotCalls).toEqual([
    { email: 'terdaftar@contoh.id' },
    { email: 'tidak-terdaftar@contoh.id' },
  ]);
});

test('set password shows RT name and email, clears the old session and opens login', async ({ page }) => {
  const state = await fixture(page, { authenticated: true });
  await page.goto(`/buat-password/#token=${validToken}`);
  await expect(page.getByText(rtName)).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page).not.toHaveURL(/token/);
  await expect(page).toHaveURL(/\/buat-password\/$/);
  expect(await page.evaluate(() => localStorage.getItem('rt-billing-auth'))).not.toBeNull();
  await page.getByLabel('Password baru').fill('password-baru-123');
  await page.getByLabel('Ulangi password').fill('password-baru-123');
  await page.getByRole('button', { name: 'Simpan password', exact: true }).click();
  await expect(page).toHaveURL(/\/login\/?$/);
  expect(await page.evaluate(() => localStorage.getItem('rt-billing-auth'))).toBeNull();
  expect(state.setPasswordCalls).toEqual([{ token: validToken, password: 'password-baru-123' }]);
});

test('short or mismatched passwords are blocked before sending', async ({ page }) => {
  const state = await fixture(page);
  await page.goto(`/buat-password/#token=${validToken}`);
  await expect(page.getByText(rtName)).toBeVisible();
  await page.getByLabel('Password baru').fill('pendek');
  await page.getByLabel('Ulangi password').fill('pendek');
  await page.getByRole('button', { name: 'Simpan password', exact: true }).click();
  await expect(page.locator('main').getByRole('alert')).toContainText('minimal 12 karakter');
  await page.getByLabel('Password baru').fill('password-baru-123');
  await page.getByLabel('Ulangi password').fill('password-baru-456');
  await page.getByRole('button', { name: 'Simpan password', exact: true }).click();
  await expect(page.locator('main').getByRole('alert')).toContainText('tidak sama');
  await page.getByLabel('Password baru').fill('a'.repeat(73));
  await page.getByLabel('Ulangi password').fill('a'.repeat(73));
  await page.getByRole('button', { name: 'Simpan password', exact: true }).click();
  await expect(page.locator('main').getByRole('alert')).toContainText('maksimal 72 byte');
  expect(state.setPasswordCalls).toHaveLength(0);
});

test('invalid link offers Minta link baru', async ({ page }) => {
  await fixture(page);
  await page.goto('/buat-password/');
  await expect(page.getByRole('link', { name: 'Minta link baru' })).toBeVisible();
  await page.goto('/login/');
  await page.goto('/buat-password/#token=expired-token');
  await expect(page.getByText('Link tidak berlaku atau sudah dipakai')).toBeVisible();
  await expect(page).toHaveURL(/#token=/);
  await page.getByRole('link', { name: 'Minta link baru' }).click();
  await expect(page).toHaveURL(/\/lupa-password\/$/);
});

test('public pages fit 360px and expose labels', async ({ page }) => {
  await fixture(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/daftar/');
  await expect(page.locator('h1')).toBeVisible();
  for (const label of ['Nama pengurus', 'Nama RT', 'Email', 'Nomor WhatsApp']) {
    await expect(page.getByLabel(label)).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.goto('/lupa-password/');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.getByLabel('Email')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.goto(`/buat-password/#token=${validToken}`);
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.getByLabel('Password baru')).toBeVisible();
  await expect(page.getByLabel('Ulangi password')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('login starts empty and links to registration and forgot password', async ({ page }) => {
  await fixture(page);
  await page.goto('/login/');
  await expect(page.getByLabel('Email atau nama pengguna')).toHaveValue('');
  await expect(page.getByRole('link', { name: 'Daftar', exact: true })).toHaveAttribute('href', '/daftar/');
  await expect(page.getByRole('link', { name: 'Lupa password', exact: true })).toHaveAttribute('href', '/lupa-password/');
});
