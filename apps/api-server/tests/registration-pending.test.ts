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
let resetMailThrottle: typeof import('../src/lib/mail-throttle').resetMailThrottle;
let server: Server;
let base: string;

type Mail = { to: string; subject: string; text: string };
const mails: Mail[] = [];
const captureMail = (mail: Mail): Promise<void> => {
  mails.push(mail);
  return Promise.resolve();
};

const okEnvelope = z.object({ ok: z.literal(true), data: z.object({ message: z.string().min(1) }) });

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function linkFrom(mail: Mail): string {
  const match = mail.text.match(/#token=([A-Za-z0-9_-]+)/);
  assert.ok(match, `mail contains token link: ${mail.text}`);
  return match[1];
}

async function request(route: string, method = 'GET', body?: unknown) {
  return fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function register(body: Record<string, unknown>) {
  const response = await request('/auth/register', 'POST', body);
  const parsed = await response.json();
  return { response, parsed };
}

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  ({ env } = await import('../src/config/env'));
  ({ createApp } = await import('../src/app'));
  const { setMailTransport } = await import('../src/lib/mailer');
  ({ resetMailThrottle } = await import('../src/lib/mail-throttle'));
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

test('re-registering a pending account keeps stored details and answers like a new registration', async () => {
  const email = 'tertunda-ulang@contoh.id';
  const first = await register({
    name: 'Pemilik Asli',
    rtName: 'RT Asli',
    email,
    whatsapp: '0811111111',
  });
  assert.equal(first.response.status, 202);
  const firstBody = okEnvelope.parse(first.parsed);
  assert.equal(mails.length, 1);
  const firstToken = linkFrom(mails[0]);
  const userBefore = await prisma.user.findUniqueOrThrow({ where: { username: email }, include: { rt: true } });
  assert.equal(userBefore.passwordHash, null);
  const rtCount = await prisma.rt.count();
  const typeCount = await prisma.billType.count({ where: { rtId: userBefore.rtId } });

  mails.length = 0;
  const second = await register({
    name: 'Orang Lain',
    rtName: 'RT Diganti',
    email,
    whatsapp: '0899999999',
  });
  assert.equal(second.response.status, 202);
  assert.deepEqual(okEnvelope.parse(second.parsed), firstBody);

  const userAfter = await prisma.user.findUniqueOrThrow({ where: { username: email }, include: { rt: true } });
  assert.equal(userAfter.id, userBefore.id);
  assert.equal(userAfter.rtId, userBefore.rtId);
  assert.equal(userAfter.fullName, 'Pemilik Asli');
  assert.equal(userAfter.rt.name, 'RT Asli');
  assert.equal(userAfter.rt.whatsapp, '0811111111');
  assert.equal(await prisma.rt.count(), rtCount);
  assert.equal(await prisma.billType.count({ where: { rtId: userBefore.rtId } }), typeCount);

  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, email);
  assert.match(mails[0].subject, /RT Asli/);
  assert.ok(!mails[0].text.includes('RT Diganti'));
  assert.equal(await prisma.passwordToken.count({ where: { userId: userBefore.id } }), 1);
  const stored = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: userBefore.id, purpose: 'password' } },
  });
  assert.equal(stored.expiresAt.getTime() - stored.createdAt.getTime(), 24 * 60 * 60 * 1000);
  assert.equal(stored.tokenHash, sha256(linkFrom(mails[0])));
  assert.equal((await request('/auth/set-password', 'POST', { token: firstToken, password: 'password-baru-456' })).status, 400);
  assert.equal((await request('/auth/set-password', 'POST', { token: linkFrom(mails[0]), password: 'password-baru-456' })).status, 204);

  mails.length = 0;
  const fresh = await register({ name: 'Baru Sekali', rtName: 'RT Baru Sekali', email: 'baru-sekali@contoh.id' });
  assert.equal(fresh.response.status, 202);
  assert.deepEqual(okEnvelope.parse(fresh.parsed), firstBody);
});

test('pending re-registration with a mixed-case legacy address keeps stored values and mails the stored address', async () => {
  const rt = await prisma.rt.create({ data: { name: 'RT Asli Case', whatsapp: '0812345678' } });
  const user = await prisma.user.create({
    data: { rtId: rt.id, username: 'TertundaCase@Contoh.id', passwordHash: null, fullName: 'Nama Asli' },
  });
  const rtCount = await prisma.rt.count();
  const userCount = await prisma.user.count();

  const result = await register({
    name: 'Nama Penimpa',
    rtName: 'RT Penimpa',
    email: 'tertundacase@contoh.id',
    whatsapp: '0899999999',
  });
  assert.equal(result.response.status, 202);
  okEnvelope.parse(result.parsed);

  const afterUser = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, include: { rt: true } });
  assert.equal(afterUser.fullName, 'Nama Asli');
  assert.equal(afterUser.rt.name, 'RT Asli Case');
  assert.equal(afterUser.rt.whatsapp, '0812345678');
  assert.equal(await prisma.rt.count(), rtCount);
  assert.equal(await prisma.user.count(), userCount);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'TertundaCase@Contoh.id');
  assert.match(mails[0].subject, /RT Asli Case/);
  const stored = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: user.id, purpose: 'password' } },
  });
  assert.equal(stored.expiresAt.getTime() - stored.createdAt.getTime(), 24 * 60 * 60 * 1000);
});

test('active accounts keep current re-registration behavior', async () => {
  const email = 'aktif-ulang@contoh.id';
  const first = await register({ name: 'Aktif Asli', rtName: 'RT Aktif', email, whatsapp: '0811111111' });
  assert.equal(first.response.status, 202);
  const token = linkFrom(mails.at(-1)!);
  assert.equal((await request('/auth/set-password', 'POST', { token, password: 'password-awal-123' })).status, 204);
  const before = await prisma.user.findUniqueOrThrow({ where: { username: email }, include: { rt: true } });
  const rtCount = await prisma.rt.count();
  mails.length = 0;

  const second = await register({ name: 'Nama Lain', rtName: 'RT Lain', email, whatsapp: '0899999999' });
  assert.equal(second.response.status, 202);
  const after = await prisma.user.findUniqueOrThrow({ where: { username: email }, include: { rt: true } });
  assert.equal(after.fullName, before.fullName);
  assert.equal(after.passwordHash, before.passwordHash);
  assert.equal(after.rtId, before.rtId);
  assert.equal(after.rt.name, before.rt.name);
  assert.equal(after.rt.whatsapp, before.rt.whatsapp);
  assert.equal(await prisma.rt.count(), rtCount);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, email);
  assert.match(mails[0].subject, /Atur ulang password/);
  const stored = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: before.id, purpose: 'password' } },
  });
  assert.equal(stored.expiresAt.getTime() - stored.createdAt.getTime(), 60 * 60 * 1000);
});
