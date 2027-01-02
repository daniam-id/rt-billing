import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import net from 'node:net';
import path from 'node:path';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import bcrypt from 'bcryptjs';
import { testDatabase } from './database';

const dispose = testDatabase();
const apiRoot = path.resolve(__dirname, '..');
const children = new Set<ChildProcess>();
let prisma: typeof import('../src/lib/prisma').prisma;
let env: typeof import('../src/config/env').env;
let createApp: typeof import('../src/app').createApp;
let mailer: typeof import('../src/lib/mailer');
let server: Server;
let base: string;

type Mail = { to: string; subject: string; text: string };
const mails: Mail[] = [];
const originalEnv = {} as Record<string, unknown>;
const password = 'synthetic-password-123';

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

async function request(route: string, method = 'GET', body?: unknown, bearer?: string) {
  return fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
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

async function freePort(): Promise<number> {
  const probe = net.createServer();
  await new Promise<void>((resolve, reject) => probe.once('error', reject).listen(0, '127.0.0.1', resolve));
  const selected = (probe.address() as AddressInfo).port;
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  return selected;
}

function setProductionNoMail() {
  env.NODE_ENV = 'production';
  env.SMTP_URL = undefined;
  env.MAIL_FROM = undefined;
}

function setProductionSmtp() {
  env.NODE_ENV = 'production';
  env.SMTP_URL = 'smtp://user:pass@mail.example.test:587';
  env.MAIL_FROM = 'RT-Billing <no-reply@example.test>';
}

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  ({ env } = await import('../src/config/env'));
  ({ createApp } = await import('../src/app'));
  mailer = await import('../src/lib/mailer');
  for (const key of ['NODE_ENV', 'SMTP_URL', 'MAIL_FROM', 'REGISTRATION_OPEN', 'WEB_URL']) {
    originalEnv[key] = (env as unknown as Record<string, unknown>)[key];
  }
  mailer.setMailTransport((mail) => {
    mails.push(mail);
    return Promise.resolve();
  });
  server = createApp({ rateLimits: { login: 1000, mail: 1000, password: 1000 } }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  await prisma.rt.create({ data: { id: 'rt-mail', name: 'RT Mail' } });
  const hash = await bcrypt.hash(password, 12);
  await prisma.user.createMany({
    data: [
      {
        id: 'mail-admin', rtId: 'rt-mail', username: 'mail-admin@contoh.id',
        fullName: 'Admin Mail', passwordHash: hash,
      },
      {
        id: 'mail-smtp', rtId: 'rt-mail', username: 'mail-smtp@contoh.id',
        fullName: 'Admin SMTP', passwordHash: hash,
      },
    ],
  });
});

after(async () => {
  for (const child of children) if (child.exitCode === null) child.kill('SIGKILL');
  Object.assign(env, originalEnv);
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
  dispose();
});

test('production without SMTP returns 503 on email endpoints before issuing tokens or changing state', async () => {
  setProductionNoMail();
  env.REGISTRATION_OPEN = false;
  const userBefore = await prisma.user.findUniqueOrThrow({ where: { id: 'mail-admin' } });
  const tokensBefore = await prisma.passwordToken.findMany({ orderBy: { id: 'asc' } });
  mails.length = 0;

  const forgot = await request('/auth/forgot-password', 'POST', { email: 'mail-admin@contoh.id' });
  assert.equal(forgot.status, 503);
  assert.deepEqual(await forgot.json(), {
    ok: false, error: 'Layanan email belum dikonfigurasi. Hubungi pengurus RT.',
  });
  assert.deepEqual(await prisma.passwordToken.findMany({ orderBy: { id: 'asc' } }), tokensBefore);
  assert.equal(mails.length, 0);

  const login = await request('/auth/login', 'POST', { username: 'mail-admin@contoh.id', password });
  assert.equal(login.status, 200);
  const jwt = ((await login.json()) as { data: { token: string } }).data.token;
  const change = await request(
    '/account/email', 'POST', { newEmail: 'mail-baru@contoh.id', password }, jwt
  );
  assert.equal(change.status, 503);
  assert.deepEqual(await change.json(), {
    ok: false, error: 'Layanan email belum dikonfigurasi. Hubungi pengurus RT.',
  });
  assert.deepEqual(await prisma.passwordToken.findMany({ orderBy: { id: 'asc' } }), tokensBefore);
  assert.deepEqual(await prisma.user.findUniqueOrThrow({ where: { id: 'mail-admin' } }), userBefore);
  assert.equal(mails.length, 0);

  const register = await request('/auth/register', 'POST', {
    name: 'Baru', rtName: 'RT Baru', email: 'baru@contoh.id',
  });
  assert.equal(register.status, 403);
  assert.equal(await prisma.user.count({ where: { username: 'baru@contoh.id' } }), 0);

  const token = randomBytes(32).toString('base64url');
  await prisma.passwordToken.create({
    data: {
      userId: 'mail-admin', purpose: 'password', tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  const inspect = await request('/auth/password-link', 'POST', { token });
  assert.equal(inspect.status, 200);
  const set = await request('/auth/set-password', 'POST', { token, password: 'password-baru-456' });
  assert.equal(set.status, 204);
  const relogin = await request('/auth/login', 'POST', {
    username: 'mail-admin@contoh.id', password: 'password-baru-456',
  });
  assert.equal(relogin.status, 200);
});

test('production with SMTP keeps 202 responses and sends mail', async () => {
  setProductionSmtp();
  mails.length = 0;
  const forgot = await request('/auth/forgot-password', 'POST', { email: 'mail-smtp@contoh.id' });
  assert.equal(forgot.status, 202);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'mail-smtp@contoh.id');
  const login = await request('/auth/login', 'POST', { username: 'mail-smtp@contoh.id', password });
  assert.equal(login.status, 200);
  const jwt = ((await login.json()) as { data: { token: string } }).data.token;
  mails.length = 0;
  const change = await request(
    '/account/email', 'POST', { newEmail: 'mail-smtp-baru@contoh.id', password }, jwt
  );
  assert.equal(change.status, 202);
  assert.ok(mails.some((mail) => mail.to === 'mail-smtp-baru@contoh.id'));
  assert.ok(mails.some((mail) => mail.to === 'mail-smtp@contoh.id'));
});

test('defaultTransport fails closed in production and previews mail in test and development', async () => {
  const mail = { to: 'rahasia@contoh.id', subject: 'Subjek Rahasia', text: 'token RAHASIA-123', purpose: 'password' };
  setProductionNoMail();
  const prodRun = await captureLogs(async () => {
    try {
      await mailer.defaultTransport(mail);
      return undefined;
    } catch (error) {
      return error as { code?: string };
    }
  });
  assert.equal(prodRun.result?.code, 'MAIL_DISABLED');
  assert.deepEqual(prodRun.logs, [], 'production must never print the preview');

  for (const mode of ['test', 'development'] as const) {
    env.NODE_ENV = mode;
    env.SMTP_URL = undefined;
    const run = await captureLogs(() => mailer.defaultTransport(mail));
    const log = run.logs.join('\n');
    assert.ok(log.includes('[mail] to=rahasia@contoh.id'), `${mode}: ${log}`);
    assert.ok(log.includes('Subject: Subjek Rahasia'), `${mode}: ${log}`);
    assert.ok(log.includes('RAHASIA-123'), `${mode}: ${log}`);
  }
});

test('startup warning appears once only in production without SMTP', async () => {
  setProductionNoMail();
  const prod = await captureLogs(async () => mailer.logMailConfigurationWarning());
  assert.deepEqual(prod.logs, ['[mail] disabled: SMTP_URL not set; email-dependent features are disabled']);
  setProductionSmtp();
  const smtp = await captureLogs(async () => mailer.logMailConfigurationWarning());
  assert.deepEqual(smtp.logs, []);
  env.NODE_ENV = 'test';
  env.SMTP_URL = undefined;
  const testMode = await captureLogs(async () => mailer.logMailConfigurationWarning());
  assert.deepEqual(testMode.logs, []);
});

test('production server starts with valid no-mail configuration, warns once and enables WAL without leaking secrets', async () => {
  const secret = 'synthetic-production-signing-key-123456';
  const port = await freePort();
  const child = spawn(process.execPath, ['--import', 'tsx', path.join(apiRoot, 'src/index.ts')], {
    cwd: apiRoot,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      DATABASE_URL: process.env.DATABASE_URL!,
      JWT_SECRET: secret,
      JWT_EXPIRES_IN: '24h',
      WEB_URL: 'https://app.example.test',
      CORS_ORIGIN: 'https://app.example.test',
      TRUST_PROXY: '0',
      REGISTRATION_OPEN: 'false',
      SMTP_URL: '',
      MAIL_FROM: '',
    },
  });
  children.add(child);
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString('utf8'); });
  child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString('utf8'); });
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`child did not start: ${stdout} ${stderr}`)), 20000);
      const onData = () => {
        if (stdout.includes('API server listening')) {
          clearTimeout(timer);
          child.stdout.off('data', onData);
          resolve();
        }
      };
      child.stdout.on('data', onData);
      child.once('exit', (code, signal) => {
        clearTimeout(timer);
        reject(new Error(`child exited before ready code=${code} signal=${signal}: ${stderr}`));
      });
    });
    const health = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(health.status, 200);
    await prisma.$disconnect();
    const rows = await prisma.$queryRawUnsafe<Array<{ journal_mode: string }>>('PRAGMA journal_mode');
    assert.equal(rows[0]?.journal_mode, 'wal');
    await new Promise((resolve) => setTimeout(resolve, 100));
    child.kill('SIGKILL');
    await new Promise<void>((resolve) => child.once('exit', () => resolve()));
    const warning = '[mail] disabled: SMTP_URL not set; email-dependent features are disabled';
    assert.equal(stderr.split(warning).length - 1, 1, stderr);
    assert.ok(!stdout.includes(secret) && !stderr.includes(secret), 'JWT secret must not be logged');
    assert.ok(!stdout.includes('smtp://') && !stderr.includes('smtp://'));
    assert.ok(!stdout.includes(secret.slice(0, 12)) && !stderr.includes(secret.slice(0, 12)));
  } finally {
    if (child.exitCode === null) child.kill('SIGKILL');
  }
});

test('acceptance production environment starts in no-mail mode and serves health', async () => {
  const secret = '0123456789abcdef'.repeat(4);
  const port = await freePort();
  const child = spawn(process.execPath, ['--import', 'tsx', path.join(apiRoot, 'src/index.ts')], {
    cwd: apiRoot,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      DATABASE_URL: process.env.DATABASE_URL!,
      JWT_SECRET: secret,
      CORS_ORIGIN: `http://127.0.0.1:${port}`,
      WEB_URL: 'https://acceptance.invalid',
      TRUST_PROXY: '0',
      REGISTRATION_OPEN: 'false',
      SMTP_URL: '',
      MAIL_FROM: '',
    },
  });
  children.add(child);
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString('utf8'); });
  child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString('utf8'); });
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`child did not start: ${stdout} ${stderr}`)), 20000);
      const onData = () => {
        if (stdout.includes('API server listening')) {
          clearTimeout(timer);
          child.stdout.off('data', onData);
          resolve();
        }
      };
      child.stdout.on('data', onData);
      child.once('exit', (code, signal) => {
        clearTimeout(timer);
        reject(new Error(`child exited before ready code=${code} signal=${signal}: ${stderr}`));
      });
    });
    const health = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(health.status, 200);
    await new Promise((resolve) => setTimeout(resolve, 100));
    child.kill('SIGKILL');
    await new Promise<void>((resolve) => child.once('exit', () => resolve()));
    const warning = '[mail] disabled: SMTP_URL not set; email-dependent features are disabled';
    assert.equal(stderr.split(warning).length - 1, 1, stderr);
    assert.ok(!stdout.includes(secret) && !stderr.includes(secret));
  } finally {
    if (child.exitCode === null) child.kill('SIGKILL');
  }
});

test('operator-created password token recovers an account in production no-mail mode', async () => {
  setProductionNoMail();
  env.REGISTRATION_OPEN = false;
  mails.length = 0;
  const oldPassword = 'password-lama-123';
  await prisma.user.create({
    data: {
      id: 'mail-recover', rtId: 'rt-mail', username: 'mail-recover-lama@contoh.id',
      fullName: 'Admin Recover', passwordHash: await bcrypt.hash(oldPassword, 12), sessionVersion: 0,
    },
  });
  const token = randomBytes(32).toString('base64url');
  await prisma.$transaction([
    prisma.user.update({
      where: { id: 'mail-recover' },
      data: { username: 'mail-recover@contoh.id', passwordHash: '!', sessionVersion: { increment: 1 } },
    }),
    prisma.passwordToken.deleteMany({ where: { userId: 'mail-recover' } }),
    prisma.passwordToken.create({
      data: {
        userId: 'mail-recover', purpose: 'password', tokenHash: sha256(token), newEmail: null,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    }),
  ]);
  assert.equal((await request('/auth/login', 'POST', {
    username: 'mail-recover@contoh.id', password: oldPassword,
  })).status, 401);
  assert.equal((await request('/auth/forgot-password', 'POST', { email: 'mail-recover@contoh.id' })).status, 503);
  assert.equal(mails.length, 0);
  assert.equal((await request('/auth/password-link', 'POST', { token })).status, 200);
  assert.equal((await request('/auth/set-password', 'POST', { token, password: 'password-baru-456' })).status, 204);
  assert.equal((await request('/auth/password-link', 'POST', { token })).status, 400);
  const login = await request('/auth/login', 'POST', {
    username: 'mail-recover@contoh.id', password: 'password-baru-456',
  });
  assert.equal(login.status, 200);
  const jwt = ((await login.json()) as { data: { token: string } }).data.token;
  assert.equal((await request('/account/email', 'POST', {
    newEmail: 'mail-recover-baru@contoh.id', password: 'password-baru-456',
  }, jwt)).status, 503);
  const stored = await prisma.user.findUniqueOrThrow({ where: { id: 'mail-recover' } });
  assert.equal(stored.sessionVersion, 2);
  assert.equal(await prisma.passwordToken.count({ where: { userId: 'mail-recover' } }), 0);
});

test('test-mode API prints the onboarding mail preview for registration', async () => {
  const port = await freePort();
  const secret = 'synthetic-test-signing-key-only';
  const child = spawn(process.execPath, ['--import', 'tsx', path.join(apiRoot, 'src/index.ts')], {
    cwd: apiRoot,
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      NODE_ENV: 'test',
      PORT: String(port),
      DATABASE_URL: process.env.DATABASE_URL!,
      JWT_SECRET: secret,
      JWT_EXPIRES_IN: '1h',
      CORS_ORIGIN: `http://127.0.0.1:${port}`,
      WEB_URL: `http://127.0.0.1:${port}`,
      REGISTRATION_OPEN: 'true',
      SMTP_URL: '',
      MAIL_FROM: '',
      TRUST_PROXY: '0',
    },
  });
  children.add(child);
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString('utf8'); });
  child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString('utf8'); });
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`child did not start: ${stdout} ${stderr}`)), 20000);
      const onData = () => {
        if (stdout.includes('API server listening')) {
          clearTimeout(timer);
          child.stdout.off('data', onData);
          resolve();
        }
      };
      child.stdout.on('data', onData);
      child.once('exit', (code, signal) => {
        clearTimeout(timer);
        reject(new Error(`child exited before ready code=${code} signal=${signal}: ${stderr}`));
      });
    });
    const email = 'onboarding-e2e@contoh.id';
    const response = await fetch(`http://127.0.0.1:${port}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Pemilik Baru', rtName: 'RT Onboarding', email }),
    });
    assert.equal(response.status, 202);
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline && !stdout.includes(`[mail] to=${email}`)) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.ok(stdout.includes(`[mail] to=${email}`), stdout);
    assert.ok(stdout.includes('Subject: Buat password RT-Billing untuk RT Onboarding'), stdout);
    assert.ok(stdout.includes('/buat-password/#token='), stdout);
    assert.ok(!stdout.includes(secret) && !stderr.includes(secret));
  } finally {
    if (child.exitCode === null) child.kill('SIGKILL');
  }
});
