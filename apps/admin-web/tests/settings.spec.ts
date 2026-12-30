import { expect, test, type Page, type Route } from '@playwright/test';

const rtName = 'RT 04 RW 09 Sukamaju';
const currentEmail = 'lama@contoh.id';
const user = { id: 'synthetic-admin', username: currentEmail, fullName: 'Synthetic Admin', role: 'admin' };

type FixtureBillType = {
  id: string;
  name: string;
  chargeType: 'Flat' | 'Variable';
  ratePerUnit: string;
  unit: string | null;
  isActive: boolean;
};

const flatType: FixtureBillType = { id: 'flat', name: 'Fixture flat', chargeType: 'Flat', ratePerUnit: '1250.50', unit: null, isActive: true };
const zeroType: FixtureBillType = { id: 'zero', name: 'Iuran Keamanan', chargeType: 'Flat', ratePerUnit: '0', unit: null, isActive: false };
const waterType: FixtureBillType = { id: 'water', name: 'Fixture water', chargeType: 'Variable', ratePerUnit: '9000', unit: 'm3', isActive: true };
const activeHousehold = {
  id: 'synthetic-house',
  houseNumber: 'TEST-01',
  headOfFamily: 'Synthetic Family',
  phone: null as string | null,
  address: null as string | null,
  status: 'Active' as 'Active' | 'Vacant',
  notes: null as string | null,
  createdAt: '2026-06-01T00:00:00Z',
  updatedAt: '2026-06-01T00:00:00Z',
};

async function fixture(
  page: Page,
  options: { periods?: string[]; periodsError?: number; types?: FixtureBillType[]; households?: typeof activeHousehold[] } = {}
) {
  const state = {
    rt: { id: 'rt-fixture', name: rtName, username: currentEmail },
    rtWrites: [] as unknown[],
    emailCalls: [] as unknown[],
    types: structuredClone(options.types ?? [flatType, waterType]),
    typeCreates: [] as unknown[],
    rateWrites: [] as unknown[],
    periods: options.periods ?? ['2026-06'],
    periodsError: options.periodsError ?? 0,
    households: structuredClone(options.households ?? [activeHousehold]),
    initializeCalls: [] as unknown[],
  };
  await page.addInitScript(({ user }) => {
    localStorage.setItem('rt-billing-auth', JSON.stringify({ token: 'synthetic-token', user }));
  }, { user });
  const fulfill = (route: Route, data: unknown, status = 200) => route.fulfill({ status, json: { ok: true, data } });
  const fail = (route: Route, status: number, error: string) => route.fulfill({ status, json: { ok: false, error } });
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();
    if (path.endsWith('/rt')) {
      if (method === 'GET') return fulfill(route, state.rt);
      if (method === 'PUT') {
        const body = route.request().postDataJSON() as { name: string };
        state.rtWrites.push(body);
        state.rt = { ...state.rt, name: body.name.trim() };
        return fulfill(route, state.rt);
      }
    }
    if (path.endsWith('/account/email') && method === 'POST') {
      const body = route.request().postDataJSON() as { newEmail: string; password: string };
      state.emailCalls.push(body);
      if (body.password !== 'password-benar-123') return fail(route, 400, 'Password sekarang salah');
      return fulfill(route, { message: 'Jika email baru dapat digunakan, kami telah mengirim link verifikasi ke email tersebut.' }, 202);
    }
    if (path.endsWith('/bill-types')) {
      if (method === 'GET') return fulfill(route, state.types);
      if (method === 'POST') {
        const body = route.request().postDataJSON() as { name: string; chargeType: 'Flat' | 'Variable'; ratePerUnit: number; unit?: string | null; isActive?: boolean };
        state.typeCreates.push(body);
        if (state.types.some((type) => type.name === body.name.trim())) return fail(route, 409, 'Unique constraint violation');
        const created: FixtureBillType = {
          id: `created-${state.types.length + 1}`,
          name: body.name.trim(),
          chargeType: body.chargeType,
          ratePerUnit: String(body.ratePerUnit),
          unit: body.unit ?? null,
          isActive: body.isActive ?? true,
        };
        state.types.push(created);
        return fulfill(route, created, 201);
      }
    }
    if (path.includes('/bill-types/') && method === 'PUT') {
      const body = route.request().postDataJSON() as { ratePerUnit: number; isActive: boolean };
      state.rateWrites.push(body);
      const type = state.types.find((item) => item.id === path.split('/').pop())!;
      Object.assign(type, body, { ratePerUnit: String(body.ratePerUnit) });
      return fulfill(route, type);
    }
    if (path.endsWith('/dashboard/periods')) {
      if (state.periodsError) return fail(route, state.periodsError, `Fixture ${state.periodsError}`);
      return fulfill(route, state.periods);
    }
    if (path.endsWith('/billing/events')) return fulfill(route, []);
    if (path.endsWith('/billing/records')) return fulfill(route, []);
    if (path.endsWith('/dashboard')) {
      return fulfill(route, { period: url.searchParams.get('period'), totalBilled: 0, totalCollected: 0, totalArrears: 0, collectionRate: 0, paidCount: 0, pendingCount: 0, overdueCount: 0, totalCount: 0 });
    }
    if (path.endsWith('/households')) return fulfill(route, state.households);
    if (path.endsWith('/billing/initialize') && method === 'POST') {
      const body = route.request().postDataJSON() as { period: string };
      state.initializeCalls.push(body);
      state.periods = [body.period];
      return fulfill(route, { periodMonth: body.period, created: 3 });
    }
    return fail(route, 404, 'Fixture 404');
  });
  return state;
}

test('renaming the RT updates the sidebar without reload', async ({ page }) => {
  const state = await fixture(page);
  await page.goto('/pengaturan/');
  await expect(page.getByRole('link', { name: 'Pengaturan RT', exact: true })).toHaveAttribute('href', '/pengaturan/');
  const sidebar = page.locator('aside');
  await expect(sidebar.getByText(rtName, { exact: true })).toBeVisible();
  const form = page.getByRole('form', { name: 'Ubah nama RT' });
  await form.getByLabel('Nama RT').fill('RT 05 RW 10 Sukamaju');
  await form.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(sidebar.getByText('RT 05 RW 10 Sukamaju', { exact: true })).toBeVisible();
  await expect(form.getByRole('status')).toContainText('Nama RT tersimpan.');
  expect(state.rtWrites).toEqual([{ name: 'RT 05 RW 10 Sukamaju' }]);
});

test('wrong password on email change shows an error and keeps the session', async ({ page }) => {
  const state = await fixture(page);
  await page.goto('/pengaturan/');
  const form = page.getByRole('form', { name: 'Ganti email' });
  await expect(form.getByText(currentEmail, { exact: true })).toBeVisible();
  await form.getByLabel('Email baru').fill('baru@contoh.id');
  await form.getByLabel('Password sekarang').fill('password-salah-123');
  await form.getByRole('button', { name: 'Kirim link verifikasi' }).click();
  await expect(form.getByRole('alert')).toContainText('Password sekarang salah');
  expect(state.emailCalls).toEqual([{ newEmail: 'baru@contoh.id', password: 'password-salah-123' }]);
  expect(await page.evaluate(() => localStorage.getItem('rt-billing-auth'))).not.toBeNull();
  await expect(page).toHaveURL(/\/pengaturan\/$/);
  await expect(form.getByText(currentEmail, { exact: true })).toBeVisible();
});

test('email change confirms and keeps showing the current email', async ({ page }) => {
  const state = await fixture(page);
  await page.goto('/pengaturan/');
  const form = page.getByRole('form', { name: 'Ganti email' });
  await form.getByLabel('Email baru').fill('baru@contoh.id');
  await form.getByLabel('Password sekarang').fill('password-benar-123');
  await form.getByRole('button', { name: 'Kirim link verifikasi' }).click();
  await expect(form.getByRole('status')).toContainText('Jika email baru dapat digunakan, kami telah mengirim link verifikasi ke email tersebut.');
  await expect(form.getByText(currentEmail, { exact: true })).toBeVisible();
  await expect(form.getByLabel('Email baru')).toHaveValue('');
  await expect(form.getByLabel('Password sekarang')).toHaveValue('');
  expect(state.emailCalls).toEqual([{ newEmail: 'baru@contoh.id', password: 'password-benar-123' }]);
});

test('adding a bill type shows it and reports a duplicate name', async ({ page }) => {
  const state = await fixture(page);
  await page.goto('/invoices/');
  const form = page.getByRole('form', { name: 'Tambah jenis iuran' });
  await form.getByLabel('Nama iuran').fill('Iuran Parkir');
  await form.getByLabel('Jenis').selectOption('Flat');
  await form.getByLabel('Tarif (Rp)').fill('15000');
  await form.getByRole('button', { name: 'Tambah iuran' }).click();
  await expect(form.getByRole('status')).toContainText('Jenis iuran ditambahkan.');
  await expect(page.getByRole('form', { name: 'Iuran Parkir' })).toBeVisible();
  expect(state.typeCreates).toEqual([{ name: 'Iuran Parkir', chargeType: 'Flat', ratePerUnit: 15000, unit: null, isActive: true }]);

  await form.getByLabel('Nama iuran').fill('Iuran Parkir');
  await form.getByLabel('Tarif (Rp)').fill('15000');
  await form.getByRole('button', { name: 'Tambah iuran' }).click();
  await expect(form.getByRole('alert')).toContainText('Nama iuran sudah dipakai.');
  expect(state.typeCreates).toHaveLength(2);

  await form.getByLabel('Nama iuran').fill('PDAM Baru');
  await form.getByLabel('Jenis').selectOption('Variable');
  await form.getByLabel('Tarif (Rp)').fill('4500');
  await form.getByLabel('Satuan').fill('m3');
  await form.getByRole('button', { name: 'Tambah iuran' }).click();
  await expect(page.getByRole('form', { name: 'PDAM Baru' })).toBeVisible();
  expect(state.typeCreates[2]).toEqual({ name: 'PDAM Baru', chargeType: 'Variable', ratePerUnit: 4500, unit: 'm3', isActive: true });
});

test('a zero rate cannot be activated', async ({ page }) => {
  const state = await fixture(page, { types: [flatType, zeroType] });
  await page.goto('/invoices/');
  const editForm = page.getByRole('form', { name: 'Iuran Keamanan' });
  await editForm.getByLabel('Aktif').check();
  await editForm.getByRole('button', { name: 'Simpan tarif' }).click();
  await expect(editForm.getByRole('alert')).toContainText('Isi tarif lebih dari 0 sebelum mengaktifkan.');
  expect(state.rateWrites).toHaveLength(0);

  const addForm = page.getByRole('form', { name: 'Tambah jenis iuran' });
  await addForm.getByLabel('Nama iuran').fill('Iuran Baru');
  await addForm.getByLabel('Tarif (Rp)').fill('0');
  await addForm.getByRole('button', { name: 'Tambah iuran' }).click();
  await expect(addForm.getByRole('alert')).toContainText('Isi tarif lebih dari 0 sebelum mengaktifkan.');
  expect(state.typeCreates).toHaveLength(0);

  await addForm.getByLabel('Aktif untuk tagihan baru').uncheck();
  await addForm.getByRole('button', { name: 'Tambah iuran' }).click();
  await expect(addForm.getByRole('status')).toContainText('Jenis iuran ditambahkan.');
  expect(state.typeCreates).toEqual([{ name: 'Iuran Baru', chargeType: 'Flat', ratePerUnit: 0, unit: null, isActive: false }]);
});

test('getting started shows until the first bill exists and links to rates and households', async ({ page }) => {
  const state = await fixture(page, {
    periods: [],
    types: [zeroType],
    households: [{ ...activeHousehold, status: 'Vacant' }],
  });
  await page.goto('/dashboard/');
  const panel = page.getByRole('region', { name: 'Mulai dalam 3 langkah' });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Buka tarif' })).toHaveAttribute('href', '/invoices/');
  await expect(panel.getByRole('link', { name: 'Buka warga' })).toHaveAttribute('href', '/households/');
  await expect(panel.getByText('Buat tagihan bulan ini')).toBeVisible();
  await expect(panel.getByText('Selesai')).toHaveCount(0);

  state.types = [flatType];
  state.households = [activeHousehold];
  await page.reload();
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('listitem').filter({ hasText: 'Isi dan aktifkan tarif iuran' }).getByText('Selesai')).toBeVisible();
  await expect(panel.getByRole('listitem').filter({ hasText: 'Tambah warga' }).getByText('Selesai')).toBeVisible();
  await expect(panel.getByText('Selesai')).toHaveCount(2);

  await page.getByRole('button', { name: 'Buat tagihan bulan ini' }).click();
  await expect(page.getByText('Berhasil membuat 3 tagihan untuk')).toBeVisible();
  await expect(panel).toHaveCount(0);
  expect(state.initializeCalls).toHaveLength(1);

  state.periods = ['2026-06'];
  await page.reload();
  await expect(panel).toHaveCount(0);

  state.periodsError = 500;
  await page.reload();
  await expect(panel).toHaveCount(0);
});
