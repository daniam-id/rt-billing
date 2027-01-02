import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { testDatabase } from './database';

const dispose = testDatabase();
let prisma: typeof import('../src/lib/prisma').prisma;
let env: typeof import('../src/config/env').env;
let createApp: typeof import('../src/app').createApp;
let setMailTransport: typeof import('../src/lib/mailer').setMailTransport;
let resetMailThrottle: typeof import('../src/lib/mail-throttle').resetMailThrottle;
let accountService: typeof import('../src/services/account.service');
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

async function authRequest(
  token: string,
  route: string,
  method = 'GET',
  body?: unknown,
  appBase = base
) {
  return fetch(`${appBase}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function loginToken(username: string, password: string): Promise<string> {
  const response = await request('/auth/login', 'POST', { username, password });
  assert.equal(response.status, 200);
  return (await json(response, tokenResponse)).data.token;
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
  ({ resetMailThrottle } = await import('../src/lib/mail-throttle'));
  accountService = await import('../src/services/account.service');
  env.REGISTRATION_OPEN = true;
  setMailTransport(captureMail);
  server = createApp({ rateLimits: { login: 1000, mail: 1000, password: 1000 } }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});

beforeEach(() => {
  mails.length = 0;
  resetMailThrottle();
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

test('legacy username containing @ keeps logging in with its original casing', async () => {
  const rt = await prisma.rt.create({ data: { name: 'RT Lama' } });
  await prisma.user.create({
    data: {
      rtId: rt.id,
      username: 'Admin@RT.id',
      passwordHash: await bcrypt.hash('password-lama-123', 12),
      fullName: 'Admin Lama',
      role: 'admin',
    },
  });
  const response = await request('/auth/login', 'POST', {
    username: 'Admin@RT.id',
    password: 'password-lama-123',
  });
  assert.equal(response.status, 200);
  assert.ok((await json(response, tokenResponse)).data.token);
});

test('legacy mixed-case email logs in and receives a reset link', async () => {
  const rt = await prisma.rt.create({ data: { name: 'RT Lama Reset' } });
  const user = await prisma.user.create({
    data: {
      rtId: rt.id,
      username: 'AdminReset@RT.id',
      passwordHash: await bcrypt.hash('password-lama-123', 12),
      fullName: 'Admin Lama',
      role: 'admin',
    },
  });
  for (const username of ['AdminReset@RT.id', 'adminreset@rt.id']) {
    const login = await request('/auth/login', 'POST', { username, password: 'password-lama-123' });
    assert.equal(login.status, 200, username);
  }
  mails.length = 0;
  const forgot = await request('/auth/forgot-password', 'POST', { email: 'AdminReset@RT.id' });
  assert.equal(forgot.status, 202);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'AdminReset@RT.id');
  assert.match(mails[0].subject, /Atur ulang password/);
  const token = linkFrom(mails[0]);
  assert.equal((await request('/auth/set-password', 'POST', { token, password: 'password-baru-456' })).status, 204);
  assert.equal((await request('/auth/login', 'POST', { username: 'AdminReset@RT.id', password: 'password-lama-123' })).status, 401);
  assert.equal((await request('/auth/login', 'POST', { username: 'AdminReset@RT.id', password: 'password-baru-456' })).status, 200);
  assert.equal((await request('/auth/login', 'POST', { username: 'adminreset@rt.id', password: 'password-baru-456' })).status, 200);
  const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  assert.equal(stored.username, 'AdminReset@RT.id');
});

test('legacy mixed-case email is reused by registration and reset without duplicates', async () => {
  const rt = await prisma.rt.create({ data: { name: 'RT Lama Daftar' } });
  const active = await prisma.user.create({
    data: {
      rtId: rt.id,
      username: 'LamaDaftar@Contoh.id',
      passwordHash: await bcrypt.hash('password-lama-123', 12),
      fullName: 'Lama Asli',
    },
  });
  const rtCount = await prisma.rt.count();
  mails.length = 0;
  const registerActive = await request('/auth/register', 'POST', {
    name: 'Nama Baru',
    rtName: 'RT Baru',
    email: 'lamadaftar@contoh.id',
    whatsapp: '0899999999',
  });
  assert.equal(registerActive.status, 202);
  assert.equal(await prisma.rt.count(), rtCount);
  assert.equal(await prisma.user.count({ where: { username: 'lamadaftar@contoh.id' } }), 0);
  const afterActive = await prisma.user.findUniqueOrThrow({ where: { id: active.id }, include: { rt: true } });
  assert.equal(afterActive.fullName, 'Lama Asli');
  assert.equal(afterActive.rt.name, 'RT Lama Daftar');
  assert.equal(afterActive.rt.whatsapp, null);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'LamaDaftar@Contoh.id');
  assert.match(mails[0].subject, /Atur ulang password/);

  const rtPending = await prisma.rt.create({ data: { name: 'RT Lama Tertunda' } });
  const pending = await prisma.user.create({
    data: { rtId: rtPending.id, username: 'TertundaDaftar@Contoh.id', passwordHash: null, fullName: 'Tertunda Asli' },
  });
  mails.length = 0;
  assert.equal((await request('/auth/forgot-password', 'POST', { email: 'tertundadaftar@contoh.id' })).status, 202);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'TertundaDaftar@Contoh.id');
  const forgotToken = linkFrom(mails[0]);
  const forgotStored = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: pending.id, purpose: 'password' } },
  });
  assert.equal(forgotStored.expiresAt.getTime() - forgotStored.createdAt.getTime(), 24 * 60 * 60 * 1000);

  const rtCountBefore = await prisma.rt.count();
  mails.length = 0;
  const registerPending = await request('/auth/register', 'POST', {
    name: 'Nama Diperbarui',
    rtName: 'RT Diperbarui',
    email: 'tertundadaftar@contoh.id',
    whatsapp: '0812345678',
  });
  assert.equal(registerPending.status, 202);
  assert.equal(await prisma.rt.count(), rtCountBefore);
  assert.equal(await prisma.user.count({ where: { username: 'tertundadaftar@contoh.id' } }), 0);
  const afterPending = await prisma.user.findUniqueOrThrow({ where: { id: pending.id }, include: { rt: true } });
  assert.equal(afterPending.fullName, 'Tertunda Asli');
  assert.equal(afterPending.rt.name, 'RT Lama Tertunda');
  assert.equal(afterPending.rt.whatsapp, null);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'TertundaDaftar@Contoh.id');
  const registerToken = linkFrom(mails[0]);
  const stored = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: pending.id, purpose: 'password' } },
  });
  assert.equal(stored.expiresAt.getTime() - stored.createdAt.getTime(), 24 * 60 * 60 * 1000);
  assert.equal((await request('/auth/set-password', 'POST', { token: forgotToken, password: 'password-baru-456' })).status, 400);
  assert.equal((await request('/auth/set-password', 'POST', { token: registerToken, password: 'password-baru-456' })).status, 204);
});

test('case-colliding accounts are rejected without merging or overwriting', async () => {
  const rtUpper = await prisma.rt.create({ data: { name: 'RT Bentrok Atas' } });
  const rtLower = await prisma.rt.create({ data: { name: 'RT Bentrok Bawah' } });
  const upper = await prisma.user.create({
    data: {
      rtId: rtUpper.id,
      username: 'Bentrok@RT.id',
      passwordHash: await bcrypt.hash('password-atas-123', 12),
      fullName: 'Atas',
    },
  });
  const lower = await prisma.user.create({
    data: {
      rtId: rtLower.id,
      username: 'bentrok@rt.id',
      passwordHash: await bcrypt.hash('password-bawah-123', 12),
      fullName: 'Bawah',
    },
  });
  const unknown = await request('/auth/login', 'POST', { username: 'tidak-ada@contoh.id', password: 'password-salah-123' });
  assert.equal(unknown.status, 401);
  const generic = await unknown.json();
  for (const [username, password] of [
    ['Bentrok@RT.id', 'password-atas-123'],
    ['Bentrok@RT.id', 'password-bawah-123'],
    ['bentrok@rt.id', 'password-bawah-123'],
    ['bentrok@rt.id', 'password-atas-123'],
  ] as const) {
    const response = await request('/auth/login', 'POST', { username, password });
    assert.equal(response.status, 401, `${username}/${password}`);
    assert.deepEqual(await response.json(), generic);
  }

  mails.length = 0;
  for (const email of ['Bentrok@RT.id', 'bentrok@rt.id']) {
    assert.equal((await request('/auth/forgot-password', 'POST', { email })).status, 202);
  }
  assert.equal(mails.length, 0);
  assert.equal(await prisma.passwordToken.count({ where: { userId: { in: [upper.id, lower.id] } } }), 0);

  const rtCount = await prisma.rt.count();
  const register = await request('/auth/register', 'POST', {
    name: 'Nama Penimpa',
    rtName: 'RT Penimpa',
    email: 'Bentrok@RT.id',
    whatsapp: '0899999999',
  });
  assert.equal(register.status, 202);
  assert.equal(mails.length, 0);
  assert.equal(await prisma.rt.count(), rtCount);
  const afterUpper = await prisma.user.findUniqueOrThrow({ where: { id: upper.id }, include: { rt: true } });
  const afterLower = await prisma.user.findUniqueOrThrow({ where: { id: lower.id }, include: { rt: true } });
  assert.equal(afterUpper.fullName, 'Atas');
  assert.equal(afterUpper.rt.name, 'RT Bentrok Atas');
  assert.equal(afterUpper.rt.whatsapp, null);
  assert.equal(afterLower.fullName, 'Bawah');
  assert.equal(afterLower.rt.name, 'RT Bentrok Bawah');
  assert.equal(afterLower.rt.whatsapp, null);
});

test('pending case-colliding accounts are not overwritten by registration', async () => {
  const rtUpper = await prisma.rt.create({ data: { name: 'RT Tertunda Atas' } });
  const rtLower = await prisma.rt.create({ data: { name: 'RT Tertunda Bawah' } });
  const upper = await prisma.user.create({
    data: { rtId: rtUpper.id, username: 'TertundaBentrok@RT.id', passwordHash: null, fullName: 'Atas' },
  });
  const lower = await prisma.user.create({
    data: { rtId: rtLower.id, username: 'tertundabentrok@rt.id', passwordHash: null, fullName: 'Bawah' },
  });
  const rtCount = await prisma.rt.count();
  mails.length = 0;
  const response = await request('/auth/register', 'POST', {
    name: 'Nama Penimpa',
    rtName: 'RT Penimpa',
    email: 'tertundabentrok@rt.id',
    whatsapp: '0899999999',
  });
  assert.equal(response.status, 202);
  assert.equal(mails.length, 0);
  assert.equal(await prisma.rt.count(), rtCount);
  assert.equal(await prisma.passwordToken.count({ where: { userId: { in: [upper.id, lower.id] } } }), 0);
  const afterUpper = await prisma.user.findUniqueOrThrow({ where: { id: upper.id }, include: { rt: true } });
  const afterLower = await prisma.user.findUniqueOrThrow({ where: { id: lower.id }, include: { rt: true } });
  assert.equal(afterUpper.fullName, 'Atas');
  assert.equal(afterUpper.rt.name, 'RT Tertunda Atas');
  assert.equal(afterLower.fullName, 'Bawah');
  assert.equal(afterLower.rt.name, 'RT Tertunda Bawah');
});

test('email change treats legacy mixed-case and colliding emails as taken', async () => {
  const legacyRt = await prisma.rt.create({ data: { name: 'RT Email Lama' } });
  const legacy = await prisma.user.create({
    data: {
      rtId: legacyRt.id,
      username: 'EmailLama@Contoh.id',
      passwordHash: await bcrypt.hash('password-lama-123', 12),
      fullName: 'Email Lama',
    },
  });
  await createActive('pengubah-email@contoh.id', 'password-awal-123', { rtName: 'RT Pengubah' });
  const token = await loginToken('pengubah-email@contoh.id', 'password-awal-123');
  const user = await prisma.user.findUniqueOrThrow({ where: { username: 'pengubah-email@contoh.id' } });
  mails.length = 0;

  const taken = await authRequest(token, '/account/email', 'POST', {
    newEmail: 'emaillama@contoh.id',
    password: 'password-awal-123',
  });
  assert.equal(taken.status, 202);
  const notice = mails.find((mail) => mail.to === 'emaillama@contoh.id');
  assert.ok(notice, 'legacy mixed-case address gets a taken notice');
  assert.ok(!notice.text.includes('#token='), 'taken notice has no link');
  assert.ok(mails.some((mail) => mail.to === 'pengubah-email@contoh.id'), 'old address notified');
  assert.equal(await prisma.passwordToken.count({ where: { userId: user.id, purpose: 'email' } }), 0);
  const afterLegacy = await prisma.user.findUniqueOrThrow({ where: { id: legacy.id } });
  assert.equal(afterLegacy.username, 'EmailLama@Contoh.id');
  assert.equal(await prisma.user.count({ where: { username: 'emaillama@contoh.id' } }), 0);
});

test('email change link cannot claim a legacy mixed-case email that appears later', async () => {
  await createActive('pengubah-rebut@contoh.id', 'password-awal-123', { rtName: 'RT Perebut' });
  const token = await loginToken('pengubah-rebut@contoh.id', 'password-awal-123');
  const userBefore = await prisma.user.findUniqueOrThrow({ where: { username: 'pengubah-rebut@contoh.id' } });
  mails.length = 0;
  assert.equal((await authRequest(token, '/account/email', 'POST', {
    newEmail: 'rebutan-lama@contoh.id',
    password: 'password-awal-123',
  })).status, 202);
  const changeToken = linkFrom(mails.find((mail) => mail.to === 'rebutan-lama@contoh.id')!);

  const legacyRt = await prisma.rt.create({ data: { name: 'RT Perebut Lama' } });
  const legacy = await prisma.user.create({
    data: {
      rtId: legacyRt.id,
      username: 'Rebutan-Lama@Contoh.id',
      passwordHash: await bcrypt.hash('password-lama-123', 12),
      fullName: 'Perebut Lama',
    },
  });
  mails.length = 0;

  const inspect = await request('/auth/password-link', 'POST', { token: changeToken });
  assert.equal(inspect.status, 400);
  assert.equal((await json(inspect, errorEnvelope)).error, 'Link tidak berlaku atau sudah dipakai');
  assert.ok(
    await prisma.passwordToken.findUnique({ where: { tokenHash: sha256(changeToken) } }),
    'inspect does not consume the token'
  );

  const rejected = await request('/auth/set-password', 'POST', { token: changeToken, password: 'password-baru-456' });
  assert.equal(rejected.status, 400);
  assert.equal((await json(rejected, errorEnvelope)).error, 'Link tidak berlaku atau sudah dipakai');
  const userAfter = await prisma.user.findUniqueOrThrow({ where: { id: userBefore.id } });
  assert.equal(userAfter.username, 'pengubah-rebut@contoh.id');
  assert.equal(userAfter.passwordHash, userBefore.passwordHash);
  assert.equal(userAfter.sessionVersion, userBefore.sessionVersion);
  assert.ok(
    await prisma.passwordToken.findUnique({ where: { tokenHash: sha256(changeToken) } }),
    'token restored by rollback'
  );
  const legacyAfter = await prisma.user.findUniqueOrThrow({ where: { id: legacy.id } });
  assert.equal(legacyAfter.username, 'Rebutan-Lama@Contoh.id');
  assert.equal(legacyAfter.passwordHash, legacy.passwordHash);
  assert.equal(await prisma.user.count({ where: { username: 'rebutan-lama@contoh.id' } }), 0);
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

test('registering again before activation keeps stored details and replaces the old link', async () => {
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
  assert.equal(updated.fullName, 'Nama Lama');
  assert.equal(updated.rt.name, 'RT Lama');
  assert.equal(updated.rt.whatsapp, '0811111111');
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

test('stale pending registration snapshot cannot overwrite an activated profile', async () => {
  const { token } = await registerAndLink('balapan@contoh.id', {
    name: 'Nama Tertunda',
    rtName: 'RT Tertunda',
    whatsapp: '0811111111',
  });
  const stale = await prisma.user.findUniqueOrThrow({
    where: { username: 'balapan@contoh.id' },
    include: { rt: true },
  });
  assert.equal(stale.passwordHash, null);
  assert.equal((await request('/auth/set-password', 'POST', { token, password: 'password-aktif-123' })).status, 204);
  const active = await prisma.user.findUniqueOrThrow({
    where: { username: 'balapan@contoh.id' },
    include: { rt: true },
  });
  assert.notEqual(active.passwordHash, null);
  mails.length = 0;

  await accountService.handleExistingRegistration(stale, {
    name: 'Nama Lain',
    rtName: 'RT Lain',
    email: 'balapan@contoh.id',
    whatsapp: '0899999999',
  });

  const after = await prisma.user.findUniqueOrThrow({
    where: { username: 'balapan@contoh.id' },
    include: { rt: true },
  });
  assert.equal(after.fullName, active.fullName);
  assert.equal(after.rt.name, active.rt.name);
  assert.equal(after.rt.whatsapp, active.rt.whatsapp);
  assert.equal(after.passwordHash, active.passwordHash);
  assert.equal(after.rtId, active.rtId);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'balapan@contoh.id');
  assert.match(mails[0].subject, /Atur ulang password/);
  assert.match(mails[0].text, /mengatur ulang password/);
  const resetToken = linkFrom(mails[0]);
  const stored = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: active.id, purpose: 'password' } },
  });
  assert.equal(stored.expiresAt.getTime() - stored.createdAt.getTime(), 60 * 60 * 1000);
  assert.equal(stored.tokenHash, sha256(resetToken));
  assert.equal((await request('/auth/set-password', 'POST', { token: resetToken, password: 'password-reset-456' })).status, 204);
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
    const expected = rtName.includes('http') || rtName.toLowerCase().includes('www.')
      ? 'Nama RT tidak boleh berisi tautan'
      : rtName.trim() === ''
        ? 'Nama RT wajib diisi'
        : rtName.length > 100
          ? 'Nama RT maksimal 100 karakter'
          : 'Nama RT tidak boleh berisi karakter kontrol';
    assert.equal((await json(response, errorEnvelope)).error, expected, JSON.stringify(rtName));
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
  for (const [body, message] of [
    [{ name: '', rtName: 'RT Valid', email: 'validasi-nama@contoh.id' }, 'Nama pengurus wajib diisi'],
    [{ name: 'x'.repeat(101), rtName: 'RT Valid', email: 'validasi-nama@contoh.id' }, 'Nama pengurus maksimal 100 karakter'],
    [{ name: 'Ketua', rtName: 'RT Valid', email: 'validasi-nama@contoh.id', whatsapp: 'abc' }, 'Nomor WhatsApp tidak valid'],
    [{ name: 'Ketua', rtName: 'RT Valid', email: 'validasi-nama@contoh.id', whatsapp: '123' }, 'Nomor WhatsApp tidak valid'],
    [{ name: 'Ketua', rtName: 'RT Valid', email: 'bukan-email' }, 'Email tidak valid'],
  ] as const) {
    const response = await request('/auth/register', 'POST', body);
    assert.equal(response.status, 400, JSON.stringify(body));
    assert.equal((await json(response, errorEnvelope)).error, message, JSON.stringify(body));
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

test('wrong current password returns 400, sends no mail and keeps the session', async () => {
  await createActive('salah-pass@contoh.id', 'password-awal-123', { rtName: 'RT Salah' });
  const token = await loginToken('salah-pass@contoh.id', 'password-awal-123');
  mails.length = 0;

  const response = await authRequest(token, '/account/email', 'POST', {
    newEmail: 'baru-salah@contoh.id',
    password: 'password-salah-123',
  });
  assert.equal(response.status, 400);
  assert.equal((await json(response, errorEnvelope)).error, 'Password sekarang salah');
  assert.equal(mails.length, 0);

  assert.equal((await authRequest(token, '/rt')).status, 200);
  const user = await prisma.user.findUniqueOrThrow({ where: { username: 'salah-pass@contoh.id' } });
  assert.equal(await prisma.passwordToken.count({ where: { userId: user.id, purpose: 'email' } }), 0);
});

test('email change keeps the old email until the new owner sets a password', async () => {
  await createActive('lama@contoh.id', 'password-lama-123', { rtName: 'RT Ganti' });
  const oldToken = await loginToken('lama@contoh.id', 'password-lama-123');
  mails.length = 0;

  const requestChange = await authRequest(oldToken, '/account/email', 'POST', {
    newEmail: ' Baru@Contoh.ID ',
    password: 'password-lama-123',
  });
  assert.equal(requestChange.status, 202);
  const body = await json(requestChange, z.object({
    ok: z.literal(true),
    data: z.object({ message: z.string().min(1) }),
  }));
  assert.ok(body.data.message.length > 0);

  const linkMail = mails.find((mail) => mail.to === 'baru@contoh.id');
  assert.ok(linkMail, 'link sent to new email');
  const token = linkFrom(linkMail);
  assert.ok(mails.some((mail) => mail.to === 'lama@contoh.id'), 'old email notified');

  assert.equal((await request('/auth/login', 'POST', {
    username: 'lama@contoh.id',
    password: 'password-lama-123',
  })).status, 200);
  assert.equal((await request('/auth/login', 'POST', {
    username: 'baru@contoh.id',
    password: 'password-lama-123',
  })).status, 401);
  assert.equal((await authRequest(oldToken, '/rt')).status, 200);

  const inspect = await request('/auth/password-link', 'POST', { token });
  assert.equal(inspect.status, 200);
  const inspected = await json(inspect, z.object({
    ok: z.literal(true),
    data: z.object({ rtName: z.string(), email: z.string(), purpose: z.string() }),
  }));
  assert.deepEqual(inspected.data, {
    rtName: 'RT Ganti',
    email: 'baru@contoh.id',
    purpose: 'email',
  });

  const set = await request('/auth/set-password', 'POST', {
    token,
    password: 'password-baru-456',
  });
  assert.equal(set.status, 204);

  assert.equal((await request('/auth/login', 'POST', {
    username: 'lama@contoh.id',
    password: 'password-lama-123',
  })).status, 401);
  assert.equal((await request('/auth/login', 'POST', {
    username: 'lama@contoh.id',
    password: 'password-baru-456',
  })).status, 401);
  assert.equal((await request('/auth/login', 'POST', {
    username: 'baru@contoh.id',
    password: 'password-lama-123',
  })).status, 401);
  assert.equal((await request('/auth/login', 'POST', {
    username: 'baru@contoh.id',
    password: 'password-baru-456',
  })).status, 200);
  assert.equal((await authRequest(oldToken, '/rt')).status, 401);

  const newToken = await loginToken('baru@contoh.id', 'password-baru-456');
  const profile = await json(await authRequest(newToken, '/rt'), z.object({
    ok: z.literal(true),
    data: z.object({ id: z.string(), name: z.string(), username: z.string() }),
  }));
  assert.equal(profile.data.username, 'baru@contoh.id');
  assert.equal(profile.data.name, 'RT Ganti');

  const reuse = await request('/auth/set-password', 'POST', {
    token,
    password: 'password-lain-789',
  });
  assert.equal(reuse.status, 400);
  assert.equal((await json(reuse, errorEnvelope)).error, 'Link tidak berlaku atau sudah dipakai');
});

test('old address is notified on request and on completion', async () => {
  await createActive('notif-lama@contoh.id', 'password-awal-123', { rtName: 'RT Notif' });
  const token = await loginToken('notif-lama@contoh.id', 'password-awal-123');
  mails.length = 0;

  assert.equal((await authRequest(token, '/account/email', 'POST', {
    newEmail: 'notif-baru@contoh.id',
    password: 'password-awal-123',
  })).status, 202);

  const requestNotice = mails.find((mail) => mail.to === 'notif-lama@contoh.id');
  assert.ok(requestNotice, 'old address notified on request');
  assert.match(requestNotice.text, /RT Notif/);
  assert.match(requestNotice.text, /lupa password/i);
  assert.ok(!requestNotice.text.includes('#token='), 'request notice has no link');

  const linkMail = mails.find((mail) => mail.to === 'notif-baru@contoh.id');
  assert.ok(linkMail, 'new address gets link');
  const changeToken = linkFrom(linkMail);

  mails.length = 0;
  assert.equal((await request('/auth/set-password', 'POST', {
    token: changeToken,
    password: 'password-baru-456',
  })).status, 204);

  const completionNotice = mails.find((mail) => mail.to === 'notif-lama@contoh.id');
  assert.ok(completionNotice, 'old address notified on completion');
  assert.match(completionNotice.text, /RT Notif/);
  assert.match(completionNotice.text, /notif-baru@contoh\.id/);
  assert.ok(!completionNotice.text.includes('#token='), 'completion notice has no link');
});

test('a used email gets a notice without a link and the same response', async () => {
  await createActive('pemakai@contoh.id', 'password-awal-123', { rtName: 'RT Pemakai' });
  await createActive('terpakai@contoh.id', 'password-terpakai-123', { rtName: 'RT Terpakai' });
  const token = await loginToken('pemakai@contoh.id', 'password-awal-123');
  const user = await prisma.user.findUniqueOrThrow({ where: { username: 'pemakai@contoh.id' } });
  mails.length = 0;

  const taken = await authRequest(token, '/account/email', 'POST', {
    newEmail: 'terpakai@contoh.id',
    password: 'password-awal-123',
  });
  assert.equal(taken.status, 202);
  const takenBody = await taken.json();

  const takenNotice = mails.find((mail) => mail.to === 'terpakai@contoh.id');
  assert.ok(takenNotice, 'used address gets a notice');
  assert.ok(!takenNotice.text.includes('#token='), 'used address notice has no link');
  assert.ok(!takenNotice.text.includes('http'), 'used address notice has no URL');
  assert.ok(mails.some((mail) => mail.to === 'pemakai@contoh.id'), 'old address notified');
  assert.equal(await prisma.passwordToken.count({ where: { userId: user.id, purpose: 'email' } }), 0);
  assert.equal((await request('/auth/login', 'POST', {
    username: 'terpakai@contoh.id',
    password: 'password-terpakai-123',
  })).status, 200);

  mails.length = 0;
  const free = await authRequest(token, '/account/email', 'POST', {
    newEmail: 'gratis@contoh.id',
    password: 'password-awal-123',
  });
  assert.equal(free.status, 202);
  assert.deepEqual(await free.json(), takenBody);
  const freeMail = mails.find((mail) => mail.to === 'gratis@contoh.id');
  assert.ok(freeMail, 'free address gets link');
  linkFrom(freeMail);
});

test('email taken before confirmation rejects the link and keeps the old account usable', async () => {
  await createActive('aman-lama@contoh.id', 'password-awal-123', { rtName: 'RT Aman' });
  const token = await loginToken('aman-lama@contoh.id', 'password-awal-123');
  const userBefore = await prisma.user.findUniqueOrThrow({ where: { username: 'aman-lama@contoh.id' } });
  mails.length = 0;

  assert.equal((await authRequest(token, '/account/email', 'POST', {
    newEmail: 'rebutan@contoh.id',
    password: 'password-awal-123',
  })).status, 202);
  const changeToken = linkFrom(mails.find((mail) => mail.to === 'rebutan@contoh.id')!);

  await registerAndLink('rebutan@contoh.id', { rtName: 'RT Perebut' });
  mails.length = 0;

  const inspectTaken = await request('/auth/password-link', 'POST', { token: changeToken });
  assert.equal(inspectTaken.status, 400);
  assert.equal((await json(inspectTaken, errorEnvelope)).error, 'Link tidak berlaku atau sudah dipakai');
  assert.ok(
    await prisma.passwordToken.findUnique({ where: { tokenHash: sha256(changeToken) } }),
    'inspect does not consume the token'
  );

  const rejected = await request('/auth/set-password', 'POST', {
    token: changeToken,
    password: 'password-baru-456',
  });
  assert.equal(rejected.status, 400);
  assert.equal((await json(rejected, errorEnvelope)).error, 'Link tidak berlaku atau sudah dipakai');

  const userAfter = await prisma.user.findUniqueOrThrow({ where: { id: userBefore.id } });
  assert.equal(userAfter.username, 'aman-lama@contoh.id');
  assert.equal(userAfter.passwordHash, userBefore.passwordHash);
  assert.equal(userAfter.sessionVersion, userBefore.sessionVersion);
  assert.ok(
    await prisma.passwordToken.findUnique({ where: { tokenHash: sha256(changeToken) } }),
    'token restored by rollback'
  );

  assert.equal((await request('/auth/login', 'POST', {
    username: 'aman-lama@contoh.id',
    password: 'password-awal-123',
  })).status, 200);
  assert.equal((await authRequest(token, '/rt')).status, 200);
  const taken = await prisma.user.findUniqueOrThrow({ where: { username: 'rebutan@contoh.id' } });
  assert.equal(taken.passwordHash, null);
});

test('forgot-password on the old email cancels a pending change after completion', async () => {
  await createActive('batal@contoh.id', 'password-awal-123', { rtName: 'RT Batal' });
  const token = await loginToken('batal@contoh.id', 'password-awal-123');
  mails.length = 0;

  assert.equal((await authRequest(token, '/account/email', 'POST', {
    newEmail: 'batal-baru@contoh.id',
    password: 'password-awal-123',
  })).status, 202);
  const changeToken = linkFrom(mails.find((mail) => mail.to === 'batal-baru@contoh.id')!);

  mails.length = 0;
  assert.equal((await request('/auth/forgot-password', 'POST', { email: 'batal@contoh.id' })).status, 202);
  const resetMail = mails.find((mail) => mail.to === 'batal@contoh.id');
  assert.ok(resetMail, 'reset link sent to old email');
  const resetToken = linkFrom(resetMail);

  assert.equal((await request('/auth/set-password', 'POST', {
    token: resetToken,
    password: 'password-reset-789',
  })).status, 204);

  const cancelled = await request('/auth/set-password', 'POST', {
    token: changeToken,
    password: 'password-baru-456',
  });
  assert.equal(cancelled.status, 400);
  assert.equal((await json(cancelled, errorEnvelope)).error, 'Link tidak berlaku atau sudah dipakai');
  assert.equal((await request('/auth/password-link', 'POST', { token: changeToken })).status, 400);

  assert.equal((await request('/auth/login', 'POST', {
    username: 'batal@contoh.id',
    password: 'password-awal-123',
  })).status, 401);
  assert.equal((await request('/auth/login', 'POST', {
    username: 'batal@contoh.id',
    password: 'password-reset-789',
  })).status, 200);
  assert.equal(await prisma.user.count({ where: { username: 'batal-baru@contoh.id' } }), 0);
});

test('email change link lives 24h', async () => {
  await createActive('umur-email@contoh.id', 'password-awal-123');
  const token = await loginToken('umur-email@contoh.id', 'password-awal-123');
  mails.length = 0;

  assert.equal((await authRequest(token, '/account/email', 'POST', {
    newEmail: 'umur-email-baru@contoh.id',
    password: 'password-awal-123',
  })).status, 202);

  const user = await prisma.user.findUniqueOrThrow({ where: { username: 'umur-email@contoh.id' } });
  const stored = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: user.id, purpose: 'email' } },
  });
  assert.equal(stored.newEmail, 'umur-email-baru@contoh.id');
  assert.equal(stored.expiresAt.getTime() - stored.createdAt.getTime(), 24 * 60 * 60 * 1000);
  const linkMail = mails.find((mail) => mail.to === 'umur-email-baru@contoh.id');
  assert.ok(linkMail);
  assert.match(linkMail.text, /24 jam/);
});

test('legacy username account can attach an email', async () => {
  const rt = await prisma.rt.create({ data: { name: 'RT Lama' } });
  const hash = await bcrypt.hash('password-lama-123', 12);
  await prisma.user.create({
    data: { rtId: rt.id, username: 'admin-lama', passwordHash: hash },
  });
  const token = await loginToken('admin-lama', 'password-lama-123');
  mails.length = 0;

  assert.equal((await authRequest(token, '/account/email', 'POST', {
    newEmail: 'lama-baru@contoh.id',
    password: 'password-lama-123',
  })).status, 202);

  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'lama-baru@contoh.id');
  const changeToken = linkFrom(mails[0]);

  mails.length = 0;
  assert.equal((await request('/auth/set-password', 'POST', {
    token: changeToken,
    password: 'password-baru-456',
  })).status, 204);
  assert.equal(mails.length, 0, 'no notice sent to legacy username');

  assert.equal((await request('/auth/login', 'POST', {
    username: 'admin-lama',
    password: 'password-lama-123',
  })).status, 401);
  assert.equal((await request('/auth/login', 'POST', {
    username: 'lama-baru@contoh.id',
    password: 'password-baru-456',
  })).status, 200);
  const updated = await prisma.user.findUniqueOrThrow({ where: { username: 'lama-baru@contoh.id' } });
  assert.equal(updated.rtId, rt.id);
});

test('requesting the current email returns 400', async () => {
  await createActive('sama@contoh.id', 'password-awal-123', { rtName: 'RT Sama' });
  const token = await loginToken('sama@contoh.id', 'password-awal-123');
  const user = await prisma.user.findUniqueOrThrow({ where: { username: 'sama@contoh.id' } });
  mails.length = 0;

  const response = await authRequest(token, '/account/email', 'POST', {
    newEmail: ' SAMA@Contoh.ID ',
    password: 'password-awal-123',
  });
  assert.equal(response.status, 400);
  assert.equal((await json(response, errorEnvelope)).error, 'Email baru sama dengan email sekarang');
  assert.equal(mails.length, 0);
  assert.equal(await prisma.passwordToken.count({ where: { userId: user.id, purpose: 'email' } }), 0);
});

test('email change endpoint is rate limited by the mail limiter', async () => {
  await createActive('batas-email@contoh.id', 'password-awal-123');
  const token = await loginToken('batas-email@contoh.id', 'password-awal-123');
  const limited = createApp({ rateLimits: { mail: 2 } }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => limited.once('listening', resolve));
  const limitedBase = `http://127.0.0.1:${(limited.address() as AddressInfo).port}/api/v1`;
  try {
    for (let i = 0; i < 2; i++) {
      const response = await authRequest(token, '/account/email', 'POST', {
        newEmail: `batas-${i}@contoh.id`,
        password: 'password-awal-123',
      }, limitedBase);
      assert.equal(response.status, 202);
    }
    const blocked = await authRequest(token, '/account/email', 'POST', {
      newEmail: 'batas-3@contoh.id',
      password: 'password-awal-123',
    }, limitedBase);
    assert.equal(blocked.status, 429);
    assert.deepEqual(await blocked.json(), { ok: false, error: 'Terlalu banyak percobaan. Coba lagi nanti.' });
  } finally {
    await new Promise<void>((resolve, reject) => limited.close((error) => error ? reject(error) : resolve()));
  }
});
