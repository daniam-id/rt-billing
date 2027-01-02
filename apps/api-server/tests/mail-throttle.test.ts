import assert from 'node:assert/strict';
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
let resetMailThrottle: typeof import('../src/lib/mail-throttle').resetMailThrottle;
let createMailThrottle: typeof import('../src/lib/mail-throttle').createMailThrottle;
let server: Server;
let base: string;

type Mail = { to: string; subject: string; text: string };
const mails: Mail[] = [];
const password = 'synthetic-password-123';
const messageEnvelope = z.object({ ok: z.literal(true), data: z.object({ message: z.string().min(1) }) });

async function request(route: string, method = 'GET', body?: unknown, bearer?: string) {
  return fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function authRequest(bearer: string, route: string, method = 'GET', body?: unknown) {
  return request(route, method, body, bearer);
}

async function captureLogs<T>(run: () => Promise<T>): Promise<{ result: T; logs: string[] }> {
  const logs: string[] = [];
  const originalError = console.error;
  const originalWarn = console.warn;
  const originalLog = console.log;
  const capture = (...args: unknown[]) => {
    logs.push(args.map((arg) => typeof arg === 'string' ? arg : JSON.stringify(arg)).join(' '));
  };
  console.error = capture;
  console.warn = capture;
  console.log = capture;
  try {
    return { result: await run(), logs };
  } finally {
    console.error = originalError;
    console.warn = originalWarn;
    console.log = originalLog;
  }
}

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  ({ env } = await import('../src/config/env'));
  ({ createApp } = await import('../src/app'));
  ({ resetMailThrottle, createMailThrottle } = await import('../src/lib/mail-throttle'));
  const { setMailTransport } = await import('../src/lib/mailer');
  env.REGISTRATION_OPEN = true;
  setMailTransport((mail) => {
    mails.push(mail);
    return Promise.resolve();
  });
  server = createApp({ rateLimits: { login: 1000, mail: 1000, password: 1000 } }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  await prisma.rt.create({ data: { id: 'rt-throttle', name: 'RT Throttle' } });
  const hash = await bcrypt.hash(password, 12);
  await prisma.user.createMany({
    data: [
      {
        id: 'throttle-a', rtId: 'rt-throttle', username: 'throttle-a@contoh.id',
        fullName: 'Admin A', passwordHash: hash,
      },
      {
        id: 'throttle-b', rtId: 'rt-throttle', username: 'throttle-b@contoh.id',
        fullName: 'Admin B', passwordHash: hash,
      },
      {
        id: 'throttle-change', rtId: 'rt-throttle', username: 'throttle-change@contoh.id',
        fullName: 'Admin Change', passwordHash: hash,
      },
      {
        id: 'throttle-pending', rtId: 'rt-throttle', username: 'throttle-pending@contoh.id',
        fullName: 'Admin Pending', passwordHash: null,
      },
    ],
  });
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

test('mail throttle enforces a sliding window per normalized recipient', () => {
  let current = 1_000_000;
  const throttle = createMailThrottle({ limit: 2, windowMs: 1000, now: () => current });
  assert.equal(throttle.tryConsume(' Sama@Contoh.ID '), true);
  assert.equal(throttle.tryConsume('sama@contoh.id'), true);
  assert.equal(throttle.tryConsume('SAMA@CONTOH.ID'), false);
  assert.equal(throttle.tryConsume('lain@contoh.id'), true);
  current += 999;
  assert.equal(throttle.tryConsume('sama@contoh.id'), false);
  current += 1;
  assert.equal(throttle.tryConsume('sama@contoh.id'), true);
  throttle.reset();
  assert.equal(throttle.tryConsume('sama@contoh.id'), true);
});

test('mail throttle hard-caps tracked recipients and evicts expired then least recent entries', () => {
  let current = 1_000_000;
  const throttle = createMailThrottle({ limit: 2, windowMs: 1000, maxRecipients: 2, now: () => current });
  assert.equal(throttle.tryConsume('a@contoh.id'), true);
  current += 10;
  assert.equal(throttle.tryConsume('b@contoh.id'), true);
  current += 10;
  assert.equal(throttle.tryConsume('c@contoh.id'), true);
  assert.equal(throttle.tryConsume('b@contoh.id'), true);
  assert.equal(throttle.tryConsume('b@contoh.id'), false, 'tracked recipient is still limited');
  assert.equal(throttle.tryConsume('a@contoh.id'), true, 'least recent recipient is evicted when full');
  assert.equal(throttle.tryConsume('b@contoh.id'), false, 'active recipient stays tracked');
  assert.equal(throttle.tryConsume('c@contoh.id'), true, 'evicted recipient gets a fresh quota');

  let now = 2_000_000;
  const expiry = createMailThrottle({ limit: 1, windowMs: 1000, maxRecipients: 2, now: () => now });
  assert.equal(expiry.tryConsume('lama@contoh.id'), true);
  now += 900;
  assert.equal(expiry.tryConsume('baru@contoh.id'), true);
  now += 200;
  assert.equal(expiry.tryConsume('ketiga@contoh.id'), true);
  assert.equal(expiry.tryConsume('baru@contoh.id'), false, 'active recipient survives pruning expired entries');
});

test('forgot-password caps mail per recipient, stops token churn and keeps uniform 202', async () => {
  const email = 'throttle-a@contoh.id';
  const user = await prisma.user.findUniqueOrThrow({ where: { username: email } });
  const bodies: unknown[] = [];
  const hashes: string[] = [];
  for (let i = 0; i < 3; i++) {
    const response = await request('/auth/forgot-password', 'POST', { email });
    assert.equal(response.status, 202);
    bodies.push(await response.json());
    assert.equal(mails.length, i + 1);
    const token = await prisma.passwordToken.findUniqueOrThrow({
      where: { userId_purpose: { userId: user.id, purpose: 'password' } },
    });
    hashes.push(token.tokenHash);
  }
  assert.equal(new Set(hashes).size, 3, 'each allowed request rotates the token');

  const beforeFourth = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: user.id, purpose: 'password' } },
  });
  const { result, logs } = await captureLogs(async () => {
    const response = await request('/auth/forgot-password', 'POST', { email });
    return { status: response.status, body: await response.json() };
  });
  assert.equal(result.status, 202);
  assert.deepEqual(result.body, bodies[0]);
  assert.equal(mails.length, 3, 'no mail beyond the cap');
  const afterFourth = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: user.id, purpose: 'password' } },
  });
  assert.equal(afterFourth.tokenHash, beforeFourth.tokenHash, 'suppressed request must not churn the token');
  const log = logs.join('\n');
  assert.ok(log.includes('[mail] suppressed'), log);
  assert.ok(log.includes('password'), log);
  assert.ok(log.includes('recipient-limit'), log);
  assert.ok(!log.includes(email), log);
  assert.ok(!log.includes('RT Throttle'), log);

  const other = await request('/auth/forgot-password', 'POST', { email: 'throttle-b@contoh.id' });
  assert.equal(other.status, 202);
  assert.equal(mails.length, 4);
  assert.equal(mails[3].to, 'throttle-b@contoh.id');
});

test('register over the recipient limit creates no account rows and stays uniform 202', async () => {
  const email = 'throttle-new@contoh.id';
  const rtCount = await prisma.rt.count();
  const userCount = await prisma.user.count();
  for (let i = 0; i < 3; i++) {
    const response = await request('/auth/forgot-password', 'POST', { email });
    assert.equal(response.status, 202);
  }
  assert.equal(mails.length, 0, 'unknown email receives no mail');

  const { result, logs } = await captureLogs(async () => {
    const response = await request('/auth/register', 'POST', {
      name: 'Baru', rtName: 'RT Baru', email, whatsapp: '0812345678',
    });
    return { status: response.status, body: await response.json() };
  });
  assert.equal(result.status, 202);
  assert.deepEqual(result.body, { ok: true, data: { message: 'Cek email Anda untuk membuat password.' } });
  assert.equal(await prisma.rt.count(), rtCount);
  assert.equal(await prisma.user.count(), userCount);
  assert.equal(await prisma.user.count({ where: { username: email } }), 0);
  assert.equal(mails.length, 0);
  const log = logs.join('\n');
  assert.ok(log.includes('[mail] suppressed'), log);
  assert.ok(log.includes('register'), log);
  assert.ok(log.includes('recipient-limit'), log);
  assert.ok(!log.includes(email), log);

  const fresh = await request('/auth/register', 'POST', {
    name: 'Lain', rtName: 'RT Lain', email: 'throttle-new2@contoh.id',
  });
  assert.equal(fresh.status, 202);
  messageEnvelope.parse(await fresh.json());
  assert.equal(mails.length, 1);
  assert.equal(await prisma.user.count({ where: { username: 'throttle-new2@contoh.id' } }), 1);
});

test('re-registering an existing pending account over the limit keeps its token and sends nothing', async () => {
  const email = 'throttle-pending@contoh.id';
  const user = await prisma.user.findUniqueOrThrow({ where: { username: email } });
  for (let i = 0; i < 3; i++) {
    const response = await request('/auth/register', 'POST', { name: 'P', rtName: 'RT P', email });
    assert.equal(response.status, 202);
  }
  assert.equal(mails.length, 3);
  const tokenBefore = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: user.id, purpose: 'password' } },
  });
  const { result, logs } = await captureLogs(async () => {
    const response = await request('/auth/register', 'POST', { name: 'P', rtName: 'RT P', email });
    return { status: response.status, body: await response.json() };
  });
  assert.equal(result.status, 202);
  assert.equal(mails.length, 3);
  const tokenAfter = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: user.id, purpose: 'password' } },
  });
  assert.equal(tokenAfter.tokenHash, tokenBefore.tokenHash);
  assert.ok(logs.join('\n').includes('[mail] suppressed'));
});

test('email change over the recipient limit skips token issuance and notices while keeping 202', async () => {
  const email = 'throttle-change@contoh.id';
  const user = await prisma.user.findUniqueOrThrow({ where: { username: email } });
  const login = await request('/auth/login', 'POST', { username: email, password });
  assert.equal(login.status, 200);
  const jwt = ((await login.json()) as { data: { token: string } }).data.token;
  const newEmail = 'throttle-target@contoh.id';
  const bodies: unknown[] = [];
  for (let i = 0; i < 3; i++) {
    const response = await authRequest(jwt, '/account/email', 'POST', { newEmail, password });
    assert.equal(response.status, 202);
    bodies.push(await response.json());
    assert.equal(mails.filter((mail) => mail.to === newEmail).length, i + 1);
    assert.equal(mails.filter((mail) => mail.to === email).length, i + 1);
  }
  const tokenBefore = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: user.id, purpose: 'email' } },
  });
  const mailCount = mails.length;
  const { result, logs } = await captureLogs(async () => {
    const response = await authRequest(jwt, '/account/email', 'POST', { newEmail, password });
    return { status: response.status, body: await response.json() };
  });
  assert.equal(result.status, 202);
  assert.deepEqual(result.body, bodies[0]);
  assert.equal(mails.length, mailCount, 'no mail beyond the cap');
  const tokenAfter = await prisma.passwordToken.findUniqueOrThrow({
    where: { userId_purpose: { userId: user.id, purpose: 'email' } },
  });
  assert.equal(tokenAfter.tokenHash, tokenBefore.tokenHash, 'existing link must not be invalidated');
  const log = logs.join('\n');
  assert.ok(log.includes('[mail] suppressed'), log);
  assert.ok(log.includes('email-change'), log);
  assert.ok(log.includes('recipient-limit'), log);
  assert.ok(!log.includes(newEmail), log);
  assert.ok(!log.includes(email), log);

  const { result: otherStatus, logs: otherLogs } = await captureLogs(async () => {
    const response = await authRequest(jwt, '/account/email', 'POST', {
      newEmail: 'throttle-target-2@contoh.id', password,
    });
    return response.status;
  });
  assert.equal(otherStatus, 202);
  assert.ok(mails.some((mail) => mail.to === 'throttle-target-2@contoh.id'));
  const otherLog = otherLogs.join('\n');
  assert.ok(otherLog.includes('[mail] suppressed'), otherLog);
  assert.ok(otherLog.includes('email-notice'), otherLog);
  assert.ok(!otherLog.includes(email), otherLog);
});
