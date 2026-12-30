import { expect, test } from '@playwright/test';
import { getErrorMessage } from '../src/lib/axios';

function axiosError(data: unknown) {
  return { isAxiosError: true, message: 'Request failed with status code 400', response: { data } };
}

test('getErrorMessage prefers the first field detail message over the envelope error', () => {
  expect(getErrorMessage(axiosError({
    ok: false,
    error: 'Data yang dikirim tidak valid',
    details: { rtName: ['Nama RT tidak boleh berisi tautan'] },
  }))).toBe('Nama RT tidak boleh berisi tautan.');
  expect(getErrorMessage(axiosError({
    ok: false,
    error: 'Pendaftaran segera dibuka',
  }))).toBe('Pendaftaran segera dibuka.');
  expect(getErrorMessage(axiosError({
    ok: false,
    error: 'Data yang dikirim tidak valid',
    details: { name: [] },
  }))).toBe('Data yang dikirim tidak valid.');
});

test('getErrorMessage reads nested fieldErrors and maps network failures', () => {
  expect(getErrorMessage(axiosError({
    ok: false,
    error: 'Angka meter tidak valid',
    details: { formErrors: [], fieldErrors: { initialMeter: ['Meter awal wajib diisi'] } },
  }))).toBe('Meter awal wajib diisi.');
  expect(getErrorMessage({ isAxiosError: true, message: 'Network Error' }))
    .toBe('Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.');
});
