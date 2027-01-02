import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { testDatabase } from './database';

const dispose = testDatabase();
let prisma: typeof import('../src/lib/prisma').prisma;
let server: Server;
let base: string;
let token: string;

const password = 'synthetic-password-123';
const errorEnvelope = z.object({ ok: z.literal(false), error: z.string().min(1) });

async function json<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  return schema.parse(await response.json());
}

async function request(route: string, method = 'GET', body?: unknown, bearer: string | null = token) {
  return fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function expectBadRequest(response: Response, label: string) {
  assert.equal(response.status, 400, label);
  await json(response, errorEnvelope);
}

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  const { createApp } = await import('../src/app');
  server = createApp({ rateLimits: { login: 1000, mail: 1000, password: 1000 } }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  await prisma.rt.create({ data: { id: 'rt-bounds', name: 'RT Batas' } });
  await prisma.user.create({
    data: {
      id: 'bounds-admin', rtId: 'rt-bounds', username: 'bounds-admin',
      passwordHash: await bcrypt.hash(password, 12),
    },
  });
  const login = await request('/auth/login', 'POST', { username: 'bounds-admin', password }, null);
  assert.equal(login.status, 200);
  token = (await json(login, z.object({
    ok: z.literal(true), data: z.object({ token: z.string() }),
  }))).data.token;

  await prisma.household.create({
    data: { id: 'h-meter', rtId: 'rt-bounds', houseNumber: 'B-01', headOfFamily: 'Warga Meter' },
  });
  await prisma.billType.create({
    data: {
      id: 'bt-water', rtId: 'rt-bounds', name: 'PDAM Batas',
      chargeType: 'Variable', ratePerUnit: '1000',
    },
  });
  await prisma.billRecord.create({
    data: {
      id: 'rec-meter', rtId: 'rt-bounds', householdId: 'h-meter', billTypeId: 'bt-water',
      periodMonth: '2032-01', ratePerUnitSnapshot: '1000', chargeTypeSnapshot: 'Variable',
      totalAmount: '0', paymentStat: 'Pending', initialMeter: 0, finalMeter: 0,
    },
  });
  await prisma.billRecord.create({
    data: {
      id: 'rec-legacy-notes', rtId: 'rt-bounds', householdId: 'h-meter', billTypeId: 'bt-water',
      periodMonth: '2032-02', ratePerUnitSnapshot: '1000', chargeTypeSnapshot: 'Variable',
      totalAmount: '0', paymentStat: 'Pending', initialMeter: 0, finalMeter: 0,
      notes: 'z'.repeat(600),
    },
  });
});

after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
  dispose();
});

test('household create enforces length bounds, non-whitespace names and control-character rejection', async () => {
  const baseBody = { houseNumber: 'B-BASE', headOfFamily: 'Warga Basis' };
  const countBefore = await prisma.household.count({ where: { rtId: 'rt-bounds' } });

  const overlong: Array<[string, Record<string, unknown>]> = [
    ['houseNumber', { ...baseBody, houseNumber: 'x'.repeat(100000) }],
    ['headOfFamily', { ...baseBody, headOfFamily: 'x'.repeat(100000) }],
    ['phone', { ...baseBody, phone: '1'.repeat(100000) }],
    ['address', { ...baseBody, address: 'x'.repeat(100000) }],
    ['notes', { ...baseBody, notes: 'x'.repeat(100000) }],
  ];
  for (const [field, body] of overlong) {
    await expectBadRequest(await request('/households', 'POST', body), `100k ${field}`);
  }

  for (const body of [
    { ...baseBody, houseNumber: '   ' },
    { ...baseBody, houseNumber: '\t\n' },
    { ...baseBody, headOfFamily: '   ' },
    { ...baseBody, headOfFamily: '\u00a0\t ' },
  ]) {
    await expectBadRequest(await request('/households', 'POST', body), `whitespace-only ${JSON.stringify(body)}`);
  }

  for (const field of ['houseNumber', 'headOfFamily', 'phone', 'address', 'notes']) {
    for (const char of ['\u0000', '\u0085', '\u001b', '\u007f', '\r']) {
      await expectBadRequest(
        await request('/households', 'POST', { ...baseBody, [field]: `B${char}X` }),
        `${field} control ${JSON.stringify(char)}`
      );
    }
  }
  for (const field of ['houseNumber', 'headOfFamily', 'phone']) {
    for (const char of ['\n', '\t']) {
      await expectBadRequest(
        await request('/households', 'POST', { ...baseBody, [field]: `B${char}X` }),
        `${field} line/tab ${JSON.stringify(char)}`
      );
    }
  }

  const boundaries: Array<[Record<string, unknown>, number]> = [
    [{ houseNumber: 'n'.repeat(50), headOfFamily: 'Warga 50' }, 201],
    [{ houseNumber: 'n'.repeat(51), headOfFamily: 'Warga 51' }, 400],
    [{ houseNumber: 'B-HEAD-100', headOfFamily: 'h'.repeat(100) }, 201],
    [{ houseNumber: 'B-HEAD-101', headOfFamily: 'h'.repeat(101) }, 400],
    [{ houseNumber: 'B-PHONE-30', headOfFamily: 'Warga Telepon', phone: 'p'.repeat(30) }, 201],
    [{ houseNumber: 'B-PHONE-31', headOfFamily: 'Warga Telepon', phone: 'p'.repeat(31) }, 400],
    [{ houseNumber: 'B-ADDR-300', headOfFamily: 'Warga Alamat', address: 'a'.repeat(300) }, 201],
    [{ houseNumber: 'B-ADDR-301', headOfFamily: 'Warga Alamat', address: 'a'.repeat(301) }, 400],
    [{ houseNumber: 'B-NOTE-500', headOfFamily: 'Warga Catatan', notes: 'c'.repeat(500) }, 201],
    [{ houseNumber: 'B-NOTE-501', headOfFamily: 'Warga Catatan', notes: 'c'.repeat(501) }, 400],
    [{ houseNumber: 'B-PHONE-FREE', headOfFamily: 'Warga Bebas', phone: 'not-a-phone' }, 201],
    [{ houseNumber: 'B-PHONE-EMPTY', headOfFamily: 'Warga Kosong', phone: '', address: '', notes: '' }, 201],
    [{ houseNumber: 'B-PHONE-NULL', headOfFamily: 'Warga Null', phone: null, address: null, notes: null }, 201],
  ];
  for (const [body, expected] of boundaries) {
    const response = await request('/households', 'POST', body);
    assert.equal(response.status, expected, `boundary ${JSON.stringify(body).slice(0, 80)}`);
  }

  const multiline = await request('/households', 'POST', {
    houseNumber: 'B-MULTI',
    headOfFamily: 'Warga Multi',
    address: 'Jl. Melati\nRT 01\tRW 02',
    notes: 'baris satu\nbaris dua\takhir',
  });
  assert.equal(multiline.status, 201);
  const multilineBody = await json(multiline, z.object({ ok: z.literal(true), data: z.record(z.unknown()) }));
  assert.equal(multilineBody.data.address, 'Jl. Melati\nRT 01\tRW 02');
  assert.equal(multilineBody.data.notes, 'baris satu\nbaris dua\takhir');

  const raw = await request('/households', 'POST', {
    houseNumber: ' B-RAW ',
    headOfFamily: ' Ibu Mentah ',
  });
  assert.equal(raw.status, 201);
  const rawBody = await json(raw, z.object({ ok: z.literal(true), data: z.record(z.unknown()) }));
  assert.equal(rawBody.data.houseNumber, ' B-RAW ');
  assert.equal(rawBody.data.headOfFamily, ' Ibu Mentah ');
  const storedRaw = await prisma.household.findUniqueOrThrow({ where: { id: String(rawBody.data.id) } });
  assert.equal(storedRaw.houseNumber, ' B-RAW ');
  assert.equal(storedRaw.headOfFamily, ' Ibu Mentah ');

  assert.equal(await prisma.household.count({ where: { rtId: 'rt-bounds' } }), countBefore + 10);
});

test('household update enforces the same bounds and keeps legacy rows readable and untouched', async () => {
  await prisma.household.create({
    data: {
      id: 'h-legacy', rtId: 'rt-bounds', houseNumber: ' LAMA-1 ',
      headOfFamily: 'Nama Lama Dengan Spasi ', phone: 'not-a-phone',
      address: 'x'.repeat(400), notes: 'y'.repeat(600),
    },
  });
  const listed = await request('/households', 'GET');
  assert.equal(listed.status, 200);
  const rows = await json(listed, z.object({
    ok: z.literal(true), data: z.array(z.object({ id: z.string() }).passthrough()),
  }));
  const legacy = rows.data.find((row) => row.id === 'h-legacy');
  assert.ok(legacy);
  assert.equal(legacy.houseNumber, ' LAMA-1 ');
  assert.equal(legacy.headOfFamily, 'Nama Lama Dengan Spasi ');
  assert.equal(legacy.address, 'x'.repeat(400));
  assert.equal(legacy.notes, 'y'.repeat(600));

  const single = await request('/households/h-legacy', 'GET');
  assert.equal(single.status, 200);
  const singleBody = await json(single, z.object({ ok: z.literal(true), data: z.record(z.unknown()) }));
  assert.equal(singleBody.data.houseNumber, ' LAMA-1 ');

  const statusUpdate = await request('/households/h-legacy', 'PUT', { status: 'Vacant' });
  assert.equal(statusUpdate.status, 200);
  const afterStatus = await prisma.household.findUniqueOrThrow({ where: { id: 'h-legacy' } });
  assert.equal(afterStatus.status, 'Vacant');
  assert.equal(afterStatus.houseNumber, ' LAMA-1 ');
  assert.equal(afterStatus.headOfFamily, 'Nama Lama Dengan Spasi ');
  assert.equal(afterStatus.address, 'x'.repeat(400));
  assert.equal(afterStatus.notes, 'y'.repeat(600));

  const created = await request('/households', 'POST', { houseNumber: 'B-UPD', headOfFamily: 'Warga Ubah' });
  assert.equal(created.status, 201);
  const { data: createdData } = await json(created, z.object({
    ok: z.literal(true), data: z.object({ id: z.string() }).passthrough(),
  }));
  const before = await prisma.household.findUniqueOrThrow({ where: { id: createdData.id } });
  for (const body of [
    { headOfFamily: 'x'.repeat(100000) },
    { headOfFamily: '   ' },
    { houseNumber: '   ' },
    { houseNumber: 'y'.repeat(51) },
    { phone: '1'.repeat(31) },
    { phone: '0812\u0000' },
    { address: 'a'.repeat(301) },
    { address: 'a\u0085b' },
    { notes: 'c'.repeat(501) },
    { notes: 'c\u0000d' },
  ]) {
    await expectBadRequest(await request(`/households/${createdData.id}`, 'PUT', body), `update ${JSON.stringify(body).slice(0, 60)}`);
  }
  const unchanged = await prisma.household.findUniqueOrThrow({ where: { id: createdData.id } });
  assert.equal(unchanged.headOfFamily, before.headOfFamily);
  assert.equal(unchanged.houseNumber, before.houseNumber);
  assert.equal(unchanged.phone, before.phone);
  assert.equal(unchanged.address, before.address);
  assert.equal(unchanged.notes, before.notes);

  const valid = await request(`/households/${createdData.id}`, 'PUT', {
    headOfFamily: 'Nama Baru',
    address: 'Jl. Baru\nNo. 2',
    notes: 'catatan\tbaru',
  });
  assert.equal(valid.status, 200);
  const validBody = await json(valid, z.object({ ok: z.literal(true), data: z.record(z.unknown()) }));
  assert.equal(validBody.data.headOfFamily, 'Nama Baru');
  assert.equal(validBody.data.address, 'Jl. Baru\nNo. 2');
  assert.equal(validBody.data.notes, 'catatan\tbaru');
});

test('meter notes enforce bounds and control characters without mutating records', async () => {
  const before = await prisma.billRecord.findUniqueOrThrow({ where: { id: 'rec-meter' } });

  for (const notes of [
    'n'.repeat(100000),
    'n'.repeat(501),
    'n\u0000',
    'n\u0085',
    'n\u007f',
    'n\r',
  ]) {
    await expectBadRequest(
      await request('/billing/meter/rec-meter', 'PUT', { initialMeter: 5, finalMeter: 8, notes }),
      `meter notes ${JSON.stringify(notes).slice(0, 40)}`
    );
  }
  const unchanged = await prisma.billRecord.findUniqueOrThrow({ where: { id: 'rec-meter' } });
  assert.equal(unchanged.initialMeter, before.initialMeter);
  assert.equal(unchanged.finalMeter, before.finalMeter);
  assert.equal(unchanged.totalAmount.toString(), before.totalAmount.toString());
  assert.equal(unchanged.notes, before.notes);

  const multiline = await request('/billing/meter/rec-meter', 'PUT', {
    initialMeter: 5, finalMeter: 8, notes: 'catatan\nbaris\tdelapan',
  });
  assert.equal(multiline.status, 200);
  const multilineBody = await json(multiline, z.object({ ok: z.literal(true), data: z.record(z.unknown()) }));
  assert.equal(multilineBody.data.notes, 'catatan\nbaris\tdelapan');
  assert.equal(multilineBody.data.totalAmount, '3000');

  const maxNotes = 'm'.repeat(500);
  const boundary = await request('/billing/meter/rec-meter', 'PUT', {
    initialMeter: 5, finalMeter: 8, notes: maxNotes,
  });
  assert.equal(boundary.status, 200);
  assert.equal((await prisma.billRecord.findUniqueOrThrow({ where: { id: 'rec-meter' } })).notes, maxNotes);

  const legacy = await request('/billing/records?period=2032-02', 'GET');
  assert.equal(legacy.status, 200);
  const legacyBody = await json(legacy, z.object({
    ok: z.literal(true), data: z.array(z.object({ id: z.string(), notes: z.string().nullable() }).passthrough()),
  }));
  assert.equal(legacyBody.data.find((row) => row.id === 'rec-legacy-notes')?.notes, 'z'.repeat(600));
});
