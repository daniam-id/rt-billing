import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { z } from 'zod';
import { testDatabase } from './database';

const dispose = testDatabase();
let prisma: typeof import('../src/lib/prisma').prisma;
let env: typeof import('../src/config/env').env;
let createApp: typeof import('../src/app').createApp;
let setMailTransport: typeof import('../src/lib/mailer').setMailTransport;
let server: Server;
let base: string;

type Mail = { to: string; subject: string; text: string };
const mails: Mail[] = [];
const captureMail = (mail: Mail): Promise<void> => {
  mails.push(mail);
  return Promise.resolve();
};

const errorEnvelope = z.object({ ok: z.literal(false), error: z.string() });
const okEnvelope = z.object({ ok: z.literal(true), data: z.unknown() });
const tokenResponse = z.object({ ok: z.literal(true), data: z.object({ token: z.string() }) });

async function json<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  return schema.parse(await response.json());
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function linkFrom(mail: Mail): string {
  const match = mail.text.match(/#token=([A-Za-z0-9_-]+)/);
  assert.ok(match, `mail contains token link: ${mail.text}`);
  return match[1];
}

async function request(route: string, method = 'GET', body?: unknown, appBase = base) {
  return fetch(`${appBase}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function registerAndLink(
  email: string,
  overrides: Partial<{ name: string; rtName: string; whatsapp: string }> = {}
) {
  const response = await request('/auth/register', 'POST', {
    name: 'Ketua',
    rtName: 'RT Uji',
    email,
    ...overrides,
  });
  assert.equal(response.status, 202);
  const mail = mails.at(-1);
  assert.ok(mail, 'registration email sent');
  return { mail, token: linkFrom(mail) };
}

async function createActive(
  email: string,
  password = 'password-awal-123',
  overrides: Partial<{ name: string; rtName: string; whatsapp: string }> = {}
) {
  const { token } = await registerAndLink(email, overrides);
  const response = await request('/auth/set-password', 'POST', { token, password });
  assert.equal(response.status, 204);
}

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  ({ env } = await import('../src/config/env'));
  ({ createApp } = await import('../src/app'));
  ({ setMailTransport } = await import('../src/lib/mailer'));
  env.REGISTRATION_OPEN = true;
  setMailTransport(captureMail);
  server = createApp({ rateLimits: { login: 1000, mail: 1000, password: 1000 } }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});

beforeEach(() => {
  mails.length = 0;
});

after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
  dispose();
});

test('register creates one RT, an account without password and three inactive zero-rate types', async () => {
  const registration = await request('/auth/registration');
  assert.deepEqual(await json(registration, okEnvelope), { ok: true, data: { open: true } });

  const response = await request('/auth/register', 'POST', {
    name: ' Ketua Satu ',
    rtName: ' RT 04 RW 09 Sukamaju ',
    email: ' Ketua@Contoh.ID ',
    whatsapp: '0812-3456-7890',
  });
  assert.equal(response.status, 202);
  const body = await json(response, z.object({
    ok: z.literal(true),
    data: z.object({ message: z.string().min(1) }),
  }));
  assert.ok(body.data.message.length > 0);

  const user = await prisma.user.findUniqueOrThrow({
    where: { username: 'ketua@contoh.id' },
    include: { rt: true },
  });
  assert.equal(user.passwordHash, null);
  assert.equal(user.fullName, 'Ketua Satu');
  assert.equal(user.rt.name, 'RT 04 RW 09 Sukamaju');
  assert.equal(user.rt.whatsapp, '0812-3456-7890');

  const types = await prisma.billType.findMany({ where: { rtId: user.rtId } });
  assert.equal(types.length, 3);
  for (const type of types) {
    assert.equal(type.ratePerUnit.toString(), '0');
    assert.equal(type.isActive, false);
  }
  const byName = Object.fromEntries(types.map((type) => [type.name, type]));
  assert.equal(byName['Iuran Keamanan'].chargeType, 'Flat');
  assert.equal(byName['Iuran Kebersihan'].chargeType, 'Flat');
  assert.equal(byName['PDAM'].chargeType, 'Variable');
  assert.equal(byName['PDAM'].unit, 'm3');

  const login = await request('/auth/login', 'POST', { username: 'ketua@contoh.id', password: 'password-apa-saja' });
  assert.equal(login.status, 401);

  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'ketua@contoh.id');
  assert.match(mails[0].text, /RT 04 RW 09 Sukamaju/);
  const token = linkFrom(mails[0]);
  assert.ok(mails[0].text.includes(`http://localhost:3000/buat-password/#token=${token}`));
  const stored = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: user.id, purpose: 'password' } },
  });
  assert.equal(stored.tokenHash, sha256(token));
  assert.notEqual(stored.tokenHash, token);
});

test('set-password activates login and the link works once', async () => {
  const { token } = await registerAndLink('aktifkan@contoh.id', { rtName: 'RT Aktifkan' });
  const set = await request('/auth/set-password', 'POST', { token, password: 'password-baru-123' });
  assert.equal(set.status, 204);
  assert.equal(await set.text(), '');

  const login = await request('/auth/login', 'POST', {
    username: ' Aktifkan@Contoh.ID ',
    password: 'password-baru-123',
  });
  assert.equal(login.status, 200);
  assert.ok((await json(login, tokenResponse)).data.token);

  const reuse = await request('/auth/set-password', 'POST', { token, password: 'password-lain-123' });
  assert.equal(reuse.status, 400);
  assert.equal((await json(reuse, errorEnvelope)).error, 'Link tidak berlaku atau sudah dipakai');

  const second = await registerAndLink('validasi@contoh.id');
  for (const password of ['12345678901', 'a'.repeat(73), 'é'.repeat(37)]) {
    const invalid = await request('/auth/set-password', 'POST', { token: second.token, password });
    assert.equal(invalid.status, 400, password);
  }
  const stillValid = await request('/auth/set-password', 'POST', {
    token: second.token,
    password: 'password-valid-123',
  });
  assert.equal(stillValid.status, 204);
});

test('inspecting a link repeatedly does not consume it', async () => {
  const { token } = await registerAndLink('periksa@contoh.id', { rtName: 'RT Periksa' });
  for (let i = 0; i < 2; i++) {
    const response = await request('/auth/password-link', 'POST', { token });
    assert.equal(response.status, 200);
    const body = await json(response, z.object({
      ok: z.literal(true),
      data: z.object({ rtName: z.string(), email: z.string(), purpose: z.string() }),
    }));
    assert.deepEqual(body.data, { rtName: 'RT Periksa', email: 'periksa@contoh.id', purpose: 'password' });
  }
  assert.equal((await request('/auth/set-password', 'POST', { token, password: 'password-baru-123' })).status, 204);
  assert.equal((await request('/auth/password-link', 'POST', { token })).status, 400);
});

test('registering again before activation replaces details and the old link', async () => {
  const first = await registerAndLink('ulang@contoh.id', {
    name: 'Nama Lama',
    rtName: 'RT Lama',
    whatsapp: '0811111111',
  });
  const user = await prisma.user.findUniqueOrThrow({ where: { username: 'ulang@contoh.id' } });
  const rtCount = await prisma.rt.count();
  const typeCount = await prisma.billType.count({ where: { rtId: user.rtId } });

  const second = await registerAndLink('ulang@contoh.id', {
    name: 'Nama Baru',
    rtName: 'RT Baru',
    whatsapp: '0822222222',
  });
  assert.equal(await prisma.rt.count(), rtCount);
  assert.equal(await prisma.billType.count({ where: { rtId: user.rtId } }), typeCount);
  const updated = await prisma.user.findUniqueOrThrow({
    where: { username: 'ulang@contoh.id' },
    include: { rt: true },
  });
  assert.equal(updated.id, user.id);
  assert.equal(updated.rtId, user.rtId);
  assert.equal(updated.fullName, 'Nama Baru');
  assert.equal(updated.rt.name, 'RT Baru');
  assert.equal(updated.rt.whatsapp, '0822222222');
  assert.equal(await prisma.passwordToken.count({ where: { userId: user.id } }), 1);

  assert.equal((await request('/auth/set-password', 'POST', { token: first.token, password: 'password-baru-123' })).status, 400);
  assert.equal((await request('/auth/set-password', 'POST', { token: second.token, password: 'password-baru-123' })).status, 204);
});

test('registering an active email changes nothing and mails a password link', async () => {
  await createActive('aktif-lagi@contoh.id', 'password-awal-123', {
    name: 'Aktif',
    rtName: 'RT Aktif',
    whatsapp: '0812345678',
  });
  const before = await prisma.user.findUniqueOrThrow({
    where: { username: 'aktif-lagi@contoh.id' },
    include: { rt: true },
  });
  const rtCount = await prisma.rt.count();
  mails.length = 0;

  const response = await request('/auth/register', 'POST', {
    name: 'Nama Lain',
    rtName: 'RT Lain',
    email: 'aktif-lagi@contoh.id',
    whatsapp: '0899999999',
  });
  assert.equal(response.status, 202);
  const after = await prisma.user.findUniqueOrThrow({
    where: { username: 'aktif-lagi@contoh.id' },
    include: { rt: true },
  });
  assert.equal(after.fullName, before.fullName);
  assert.equal(after.passwordHash, before.passwordHash);
  assert.equal(after.rtId, before.rtId);
  assert.equal(after.rt.name, before.rt.name);
  assert.equal(after.rt.whatsapp, before.rt.whatsapp);
  assert.equal(await prisma.rt.count(), rtCount);

  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'aktif-lagi@contoh.id');
  assert.match(mails[0].text, /RT Aktif/);
  const token = linkFrom(mails[0]);
  assert.equal((await request('/auth/set-password', 'POST', { token, password: 'password-baru-456' })).status, 204);
  assert.equal((await request('/auth/login', 'POST', { username: 'aktif-lagi@contoh.id', password: 'password-awal-123' })).status, 401);
  assert.equal((await request('/auth/login', 'POST', { username: 'aktif-lagi@contoh.id', password: 'password-baru-456' })).status, 200);
});

test('register and forgot responses are identical for known, pending and unknown emails', async () => {
  await createActive('dikenal@contoh.id');
  await registerAndLink('tertunda@contoh.id');
  const unknown = 'tidak-dikenal@contoh.id';

  const responses: Array<{ status: number; body: unknown }> = [];
  const capture = async (route: string, body: unknown) => {
    const response = await request(route, 'POST', body);
    const parsed = await response.json();
    responses.push({ status: response.status, body: parsed });
    return { response, body: parsed };
  };

  mails.length = 0;
  const forgotUnknown = await capture('/auth/forgot-password', { email: unknown });
  assert.equal(forgotUnknown.response.status, 202);
  assert.equal(mails.length, 0);

  for (const email of ['dikenal@contoh.id', 'tertunda@contoh.id']) {
    const { response } = await capture('/auth/forgot-password', { email });
    assert.equal(response.status, 202);
  }
  assert.equal(mails.length, 2);

  for (const email of ['dikenal@contoh.id', 'tertunda@contoh.id', unknown]) {
    const { response } = await capture('/auth/register', { name: 'Ketua', rtName: 'RT Uji', email });
    assert.equal(response.status, 202);
  }
  assert.equal(mails.length, 5);
  for (const entry of responses) {
    assert.equal(entry.status, 202);
    assert.deepEqual(entry.body, responses[0].body);
  }
});

test('link lifetime is 24h without a password and 1h for an active account', async () => {
  await registerAndLink('umur-tertunda@contoh.id');
  const pendingUser = await prisma.user.findUniqueOrThrow({ where: { username: 'umur-tertunda@contoh.id' } });
  const pendingToken = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: pendingUser.id, purpose: 'password' } },
  });
  assert.equal(pendingToken.expiresAt.getTime() - pendingToken.createdAt.getTime(), 24 * 60 * 60 * 1000);

  mails.length = 0;
  assert.equal((await request('/auth/forgot-password', 'POST', { email: 'umur-tertunda@contoh.id' })).status, 202);
  const pendingForgot = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: pendingUser.id, purpose: 'password' } },
  });
  assert.equal(pendingForgot.expiresAt.getTime() - pendingForgot.createdAt.getTime(), 24 * 60 * 60 * 1000);
  assert.notEqual(pendingForgot.tokenHash, pendingToken.tokenHash);

  await createActive('umur-aktif@contoh.id');
  const activeUser = await prisma.user.findUniqueOrThrow({ where: { username: 'umur-aktif@contoh.id' } });
  mails.length = 0;
  assert.equal((await request('/auth/forgot-password', 'POST', { email: 'umur-aktif@contoh.id' })).status, 202);
  const activeForgot = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: activeUser.id, purpose: 'password' } },
  });
  assert.equal(activeForgot.expiresAt.getTime() - activeForgot.createdAt.getTime(), 60 * 60 * 1000);

  mails.length = 0;
  assert.equal((await request('/auth/register', 'POST', {
    name: 'X',
    rtName: 'RT X',
    email: 'umur-aktif@contoh.id',
  })).status, 202);
  const activeRegister = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: activeUser.id, purpose: 'password' } },
  });
  assert.equal(activeRegister.expiresAt.getTime() - activeRegister.createdAt.getTime(), 60 * 60 * 1000);
});

test('expired links are rejected', async () => {
  const { token } = await registerAndLink('kedaluwarsa@contoh.id');
  await prisma.passwordToken.update({
    where: { tokenHash: sha256(token) },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  const inspect = await request('/auth/password-link', 'POST', { token });
  assert.equal(inspect.status, 400);
  assert.equal((await json(inspect, errorEnvelope)).error, 'Link tidak berlaku atau sudah dipakai');
  const set = await request('/auth/set-password', 'POST', { token, password: 'password-baru-123' });
  assert.equal(set.status, 400);
  const user = await prisma.user.findUniqueOrThrow({ where: { username: 'kedaluwarsa@contoh.id' } });
  assert.equal(user.passwordHash, null);
});

test('two concurrent registrations create one RT', async () => {
  const body = { name: 'Bersamaan', rtName: 'RT Bersamaan', email: 'bersamaan@contoh.id' };
  const rtCount = await prisma.rt.count();
  const [first, second] = await Promise.all([
    request('/auth/register', 'POST', body),
    request('/auth/register', 'POST', body),
  ]);
  assert.equal(first.status, 202);
  assert.equal(second.status, 202);
  assert.deepEqual(await first.json(), await second.json());
  assert.equal(await prisma.rt.count(), rtCount + 1);
  const users = await prisma.user.findMany({ where: { username: 'bersamaan@contoh.id' } });
  assert.equal(users.length, 1);
  assert.equal(await prisma.billType.count({ where: { rtId: users[0].rtId } }), 3);
  assert.equal(await prisma.passwordToken.count({ where: { userId: users[0].id } }), 1);
});

test('password reset ends old sessions and accepts an immediate new login', async () => {
  await createActive('sesi@contoh.id', 'password-lama-123');
  const login = await request('/auth/login', 'POST', { username: 'sesi@contoh.id', password: 'password-lama-123' });
  assert.equal(login.status, 200);
  const oldToken = (await json(login, tokenResponse)).data.token;
  const protectedBefore = await fetch(`${base}/households`, {
    headers: { Authorization: `Bearer ${oldToken}` },
  });
  assert.equal(protectedBefore.status, 200);

  mails.length = 0;
  assert.equal((await request('/auth/forgot-password', 'POST', { email: 'sesi@contoh.id' })).status, 202);
  const resetToken = linkFrom(mails[0]);
  assert.equal((await request('/auth/set-password', 'POST', { token: resetToken, password: 'password-baru-456' })).status, 204);

  const protectedAfter = await fetch(`${base}/households`, {
    headers: { Authorization: `Bearer ${oldToken}` },
  });
  assert.equal(protectedAfter.status, 401);
  assert.equal((await request('/auth/login', 'POST', { username: 'sesi@contoh.id', password: 'password-lama-123' })).status, 401);
  assert.equal((await request('/auth/login', 'POST', { username: 'sesi@contoh.id', password: 'password-baru-456' })).status, 200);
});

test('closed registration rejects register but allows forgot-password', async () => {
  await createActive('tutup@contoh.id');
  const rtCount = await prisma.rt.count();
  mails.length = 0;
  env.REGISTRATION_OPEN = false;
  try {
    const closed = await request('/auth/register', 'POST', {
      name: 'Tutup',
      rtName: 'RT Tutup',
      email: 'tutup-baru@contoh.id',
    });
    assert.equal(closed.status, 403);
    assert.equal((await json(closed, errorEnvelope)).error, 'Pendaftaran segera dibuka');
    assert.equal(await prisma.rt.count(), rtCount);
    assert.equal(await prisma.user.count({ where: { username: 'tutup-baru@contoh.id' } }), 0);
    assert.equal(mails.length, 0);

    const registration = await request('/auth/registration');
    assert.deepEqual(await json(registration, okEnvelope), { ok: true, data: { open: false } });

    const forgot = await request('/auth/forgot-password', 'POST', { email: 'tutup@contoh.id' });
    assert.equal(forgot.status, 202);
    assert.equal(mails.length, 1);
  } finally {
    env.REGISTRATION_OPEN = true;
  }
  const open = await request('/auth/registration');
  assert.deepEqual(await json(open, okEnvelope), { ok: true, data: { open: true } });
});

test('mail failure keeps the account and does not leak the token to logs', async () => {
  const logs: string[] = [];
  const originalError = console.error;
  const originalLog = console.log;
  const originalWarn = console.warn;
  console.error = (...args: unknown[]) => { logs.push(args.map(String).join(' ')); };
  console.log = (...args: unknown[]) => { logs.push(args.map(String).join(' ')); };
  console.warn = (...args: unknown[]) => { logs.push(args.map(String).join(' ')); };
  let captured: Mail | undefined;
  setMailTransport((mail) => {
    captured = mail;
    throw new Error('smtp down');
  });
  try {
    const response = await request('/auth/register', 'POST', {
      name: 'Gagal',
      rtName: 'RT Gagal',
      email: 'gagal@contoh.id',
    });
    assert.equal(response.status, 202);
  } finally {
    console.error = originalError;
    console.log = originalLog;
    console.warn = originalWarn;
    setMailTransport(captureMail);
  }
  assert.ok(captured);
  const token = linkFrom(captured);
  const user = await prisma.user.findUniqueOrThrow({ where: { username: 'gagal@contoh.id' } });
  assert.equal(user.passwordHash, null);
  assert.ok(!logs.join('\n').includes(token), 'token must not be logged');
  assert.ok(logs.some((line) => line.includes('[mail] failed')), 'mail failure logged');
});

test('RT name rejects line breaks, control characters and web links', async () => {
  const invalid = [
    'RT 1\nBcc: x',
    'RT https://x.id',
    'RT www.x.id',
    'RT 1\r\nX',
    'RT \u0007',
    'RT \u0000',
    'RT WWW.x.id',
    '',
    '   ',
    'x'.repeat(101),
  ];
  for (const [index, rtName] of invalid.entries()) {
    const response = await request('/auth/register', 'POST', {
      name: 'Ketua',
      rtName,
      email: `rt-invalid-${index}@contoh.id`,
    });
    assert.equal(response.status, 400, JSON.stringify(rtName));
  }
  assert.equal(await prisma.user.count({ where: { username: { startsWith: 'rt-invalid-' } } }), 0);
  const valid = await request('/auth/register', 'POST', {
    name: 'Ketua',
    rtName: '  RT 05  ',
    email: 'rt-valid@contoh.id',
  });
  assert.equal(valid.status, 202);
  const user = await prisma.user.findUniqueOrThrow({
    where: { username: 'rt-valid@contoh.id' },
    include: { rt: true },
  });
  assert.equal(user.rt.name, 'RT 05');
});

test('register validates the manager name and optional WhatsApp number', async () => {
  for (const body of [
    { name: '', rtName: 'RT Valid', email: 'validasi-nama@contoh.id' },
    { name: 'x'.repeat(101), rtName: 'RT Valid', email: 'validasi-nama@contoh.id' },
    { name: 'Ketua', rtName: 'RT Valid', email: 'validasi-nama@contoh.id', whatsapp: 'abc' },
    { name: 'Ketua', rtName: 'RT Valid', email: 'validasi-nama@contoh.id', whatsapp: '123' },
    { name: 'Ketua', rtName: 'RT Valid', email: 'bukan-email' },
  ]) {
    const response = await request('/auth/register', 'POST', body);
    assert.equal(response.status, 400, JSON.stringify(body));
  }
  const emptyWhatsapp = await request('/auth/register', 'POST', {
    name: 'Ketua',
    rtName: 'RT Valid',
    email: 'validasi-wa@contoh.id',
    whatsapp: '',
  });
  assert.equal(emptyWhatsapp.status, 202);
  const user = await prisma.user.findUniqueOrThrow({
    where: { username: 'validasi-wa@contoh.id' },
    include: { rt: true },
  });
  assert.equal(user.rt.whatsapp, null);
  const validWhatsapp = await request('/auth/register', 'POST', {
    name: 'Ketua',
    rtName: 'RT Valid',
    email: 'validasi-wa2@contoh.id',
    whatsapp: '+62 812-3456-7890',
  });
  assert.equal(validWhatsapp.status, 202);
});

test('rate limits answer 429 with the API envelope', async () => {
  const mailLimited = createApp({ rateLimits: { mail: 2 } }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => mailLimited.once('listening', resolve));
  const mailBase = `http://127.0.0.1:${(mailLimited.address() as AddressInfo).port}/api/v1`;
  try {
    for (let i = 0; i < 2; i++) {
      const response = await request('/auth/forgot-password', 'POST', { email: 'tidak-ada@contoh.id' }, mailBase);
      assert.equal(response.status, 202);
    }
    const limited = await request('/auth/forgot-password', 'POST', { email: 'tidak-ada@contoh.id' }, mailBase);
    assert.equal(limited.status, 429);
    assert.deepEqual(await limited.json(), { ok: false, error: 'Terlalu banyak percobaan. Coba lagi nanti.' });
  } finally {
    await new Promise<void>((resolve, reject) => mailLimited.close((error) => error ? reject(error) : resolve()));
  }

  const loginLimited = createApp({ rateLimits: { login: 2 } }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => loginLimited.once('listening', resolve));
  const loginBase = `http://127.0.0.1:${(loginLimited.address() as AddressInfo).port}/api/v1`;
  try {
    for (let i = 0; i < 2; i++) {
      const response = await request('/auth/login', 'POST', {
        username: 'tidak-ada@contoh.id',
        password: 'salah-password-123',
      }, loginBase);
      assert.equal(response.status, 401);
    }
    const limited = await request('/auth/login', 'POST', {
      username: 'tidak-ada@contoh.id',
      password: 'salah-password-123',
    }, loginBase);
    assert.equal(limited.status, 429);
    assert.deepEqual(await limited.json(), { ok: false, error: 'Terlalu banyak percobaan. Coba lagi nanti.' });
  } finally {
    await new Promise<void>((resolve, reject) => loginLimited.close((error) => error ? reject(error) : resolve()));
  }
});
