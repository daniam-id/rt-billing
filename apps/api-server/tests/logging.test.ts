import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import type { AddressInfo } from 'node:net';
import net from 'node:net';
import path from 'node:path';
import { after, before, test } from 'node:test';
import type { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { testDatabase } from './database';

const dispose = testDatabase();
const apiRoot = path.resolve(__dirname, '..');
const children = new Set<ChildProcess>();
let sendMail: typeof import('../src/lib/mailer').sendMail;
let setMailTransport: typeof import('../src/lib/mailer').setMailTransport;

before(async () => {
  ({ sendMail, setMailTransport } = await import('../src/lib/mailer'));
});

after(() => {
  for (const child of children) if (child.exitCode === null) child.kill('SIGKILL');
  dispose();
});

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
    const result = await run();
    return { result, logs };
  } finally {
    console.error = originalError;
    console.warn = originalWarn;
    console.log = originalLog;
  }
}

test('mail failure logs omit recipient, subject, RT name, token and raw error message', async () => {
  const recipient = 'rahasia-penerima@example.test';
  const subject = 'Buat password RT-Billing untuk RT Rahasia';
  const token = 'SECRET-TOKEN-XYZ';

  const syncFailure = await captureLogs(async () => {
    setMailTransport(() => {
      throw Object.assign(new Error(`SMTP rejected ${recipient} for ${subject}`), { code: 'EAUTH' });
    });
    sendMail({ to: recipient, subject, text: `token ${token}`, purpose: 'password', userId: 'user-123' });
    await new Promise((resolve) => setImmediate(resolve));
  });
  const syncLog = syncFailure.logs.join('\n');
  assert.ok(syncLog.includes('[mail] failed'), syncLog);
  assert.ok(syncLog.includes('EAUTH'), syncLog);
  assert.ok(syncLog.includes('password'), syncLog);
  assert.ok(syncLog.includes('user-123'), syncLog);
  assert.ok(!syncLog.includes(recipient), syncLog);
  assert.ok(!syncLog.includes('RT Rahasia'), syncLog);
  assert.ok(!syncLog.includes('Buat password'), syncLog);
  assert.ok(!syncLog.includes(token), syncLog);
  assert.ok(!syncLog.includes('SMTP rejected'), syncLog);

  const asyncFailure = await captureLogs(async () => {
    setMailTransport(async () => {
      throw Object.assign(new Error(`delivery failed for ${recipient}`), { code: 'ECONNECTION' });
    });
    sendMail({ to: recipient, subject, text: `token ${token}`, purpose: 'email', userId: 'user-456' });
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
  });
  const asyncLog = asyncFailure.logs.join('\n');
  assert.ok(asyncLog.includes('[mail] failed'), asyncLog);
  assert.ok(asyncLog.includes('ECONNECTION'), asyncLog);
  assert.ok(asyncLog.includes('email'), asyncLog);
  assert.ok(asyncLog.includes('user-456'), asyncLog);
  assert.ok(!asyncLog.includes(recipient), asyncLog);
  assert.ok(!asyncLog.includes('RT Rahasia'), asyncLog);
  assert.ok(!asyncLog.includes(token), asyncLog);
  assert.ok(!asyncLog.includes('delivery failed'), asyncLog);
});

test('production morgan access logs escape Unicode line separators and quotes in headers', async () => {
  const child = spawn(process.execPath, ['--import', 'tsx', path.join(__dirname, 'child-server.ts')], {
    cwd: apiRoot,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      JWT_SECRET: 'synthetic-production-signing-key-123456',
      REGISTRATION_OPEN: 'false',
      WEB_URL: 'https://app.example.test',
      CORS_ORIGIN: 'https://app.example.test',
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
    const port = await new Promise<number>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`child did not start: ${stdout} ${stderr}`)), 20000);
      const onData = () => {
        const match = stdout.match(/READY (\d+)/);
        if (match) {
          clearTimeout(timer);
          child.stdout.off('data', onData);
          resolve(Number(match[1]));
        }
      };
      child.stdout.on('data', onData);
      child.once('exit', (code, signal) => {
        clearTimeout(timer);
        reject(new Error(`child exited before ready code=${code} signal=${signal}: ${stderr}`));
      });
    });
    const sendRaw = (headerValue: Buffer) => new Promise<void>((resolve, reject) => {
      const socket = net.connect(port, '127.0.0.1', () => {
        socket.write(Buffer.concat([
          Buffer.from('GET /api/v1/auth/registration HTTP/1.1\r\nHost: 127.0.0.1\r\nUser-Agent: '),
          headerValue,
          Buffer.from('\r\nConnection: close\r\n\r\n'),
        ]));
      });
      socket.on('data', () => undefined);
      socket.on('end', () => resolve());
      socket.on('error', reject);
      socket.setTimeout(5000, () => { socket.destroy(); resolve(); });
    });
    await sendRaw(Buffer.concat([Buffer.from('audit-agent'), Buffer.from([0x85]), Buffer.from('forged-entry')]));
    await sendRaw(Buffer.from('audit-agent"forged-entry'));
    await new Promise((resolve) => setTimeout(resolve, 500));
    child.kill('SIGKILL');
    await new Promise<void>((resolve) => child.once('exit', () => resolve()));
    assert.ok(!stdout.includes('\u0085'), 'raw U+0085 must not appear in access logs');
    assert.ok(!stdout.includes('\u2028') && !stdout.includes('\u2029'), 'raw line separators must not appear');
    const requestLines = stdout.split('\n').filter((line) => line.includes('GET /api/v1/auth/registration'));
    assert.equal(requestLines.length, 2, stdout);
    assert.ok(requestLines.some((line) => line.includes('audit-agent\\u0085forged-entry')), stdout);
    assert.ok(requestLines.some((line) => line.includes('audit-agent\\"forged-entry')), stdout);
    const segments = stdout.split(/\r?\n|\u0085|\u2028|\u2029/).filter((line) => line.includes('forged-entry'));
    assert.equal(segments.length, 2, 'forged header must not split into extra log records');
    for (const line of requestLines) {
      assert.match(
        line,
        /requestId=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/,
        `access log line must include requestId: ${line}`
      );
    }
    assert.ok(!stdout.includes('synthetic-production-signing-key-123456'), 'JWT secret must not be logged');
    assert.ok(!stderr.includes('synthetic-production-signing-key-123456'), 'JWT secret must not be logged');
  } finally {
    if (child.exitCode === null) child.kill('SIGKILL');
  }
});

test('request flows, mail logs and error handlers never log credentials, tokens or PII', async () => {
  const { prisma } = await import('../src/lib/prisma');
  const { createApp } = await import('../src/app');
  const { env } = await import('../src/config/env');
  const { errorHandler } = await import('../src/middleware/errorHandler');
  const { configureMailThrottle, resetMailThrottle } = await import('../src/lib/mail-throttle');

  const secrets = {
    password: 'Sensitive-Password-123!',
    wrongPassword: 'Wrong-Password-999!',
    email: 'rahasia-pengguna@contoh.id',
    phone: '081299998888',
    name: 'Nama Rahasia Warga',
    address: 'Jl. Rahasia No. 9',
    token: 'TOKEN-SECRET-VALUE-XYZ',
    jwtSecret: process.env.JWT_SECRET!,
    smtpUrl: 'smtp://smtp-user:smtp-pass@mail.example.test:587',
    authorization: '',
  };

  await prisma.rt.create({ data: { id: 'rt-log', name: 'RT Log' } });
  const hash = await bcrypt.hash(secrets.password, 12);
  await prisma.user.createMany({
    data: [
      {
        id: 'log-admin', rtId: 'rt-log', username: 'log-admin@contoh.id',
        fullName: 'Admin Log', passwordHash: hash,
      },
      {
        id: 'log-forgot', rtId: 'rt-log', username: secrets.email,
        fullName: 'Admin Rahasia', passwordHash: hash,
      },
      {
        id: 'log-suppress', rtId: 'rt-log', username: 'suppress-log@contoh.id',
        fullName: 'Admin Suppress', passwordHash: hash,
      },
    ],
  });

  const originalEnvOpen = env.REGISTRATION_OPEN;
  env.REGISTRATION_OPEN = true;
  const sentMails: Array<{ to: string; subject: string; text: string }> = [];
  setMailTransport((mail) => {
    sentMails.push(mail);
    return Promise.resolve();
  });
  resetMailThrottle();
  const server = createApp({ rateLimits: { login: 1000, mail: 1000, password: 1000 } }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const api = (route: string, method = 'GET', body?: unknown, bearer?: string) =>
    fetch(`${origin}/api/v1${route}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  try {
    const login = await api('/auth/login', 'POST', {
      username: 'log-admin@contoh.id', password: secrets.password,
    });
    assert.equal(login.status, 200);
    const jwt = ((await login.json()) as { data: { token: string } }).data.token;
    secrets.authorization = `Bearer ${jwt}`;

    const { logs: flowLogs } = await captureLogs(async () => {
      assert.equal(
        (await api('/auth/login', 'POST', { username: secrets.email, password: secrets.wrongPassword })).status,
        401
      );
      assert.equal((await api('/auth/forgot-password', 'POST', { email: secrets.email })).status, 202);
      assert.equal((await api('/auth/register', 'POST', {
        name: secrets.name, rtName: 'RT Log Baru', email: 'daftar-log@contoh.id', whatsapp: secrets.phone,
      })).status, 202);
      assert.equal(
        (await api('/auth/set-password', 'POST', { token: secrets.token, password: secrets.password })).status,
        400
      );
      assert.equal((await api('/households', 'POST', {
        houseNumber: 'LOG-01', headOfFamily: secrets.name, phone: secrets.phone, address: secrets.address,
      }, jwt)).status, 201);
      assert.equal((await api('/account/email', 'POST', {
        newEmail: 'ganti-log@contoh.id', password: secrets.wrongPassword,
      }, jwt)).status, 400);
    });
    const flowText = flowLogs.join('\n');
    assert.equal(flowLogs.length, 0, `normal request flows must not log: ${flowText}`);
    for (const sensitive of [
      secrets.password, secrets.wrongPassword, secrets.email, secrets.phone, secrets.name,
      secrets.address, secrets.token, secrets.jwtSecret, secrets.authorization,
    ]) {
      assert.ok(!flowText.includes(sensitive), `flow logs leaked ${sensitive.slice(0, 12)}: ${flowText}`);
    }

    const mailFailure = await captureLogs(async () => {
      setMailTransport(() => {
        throw Object.assign(
          new Error(`SMTP rejected ${secrets.email} with ${secrets.authorization} and ${secrets.smtpUrl}`),
          { code: 'EAUTH' }
        );
      });
      sendMail({
        to: secrets.email,
        subject: `Subjek ${secrets.name}`,
        text: `token ${secrets.token}`,
        purpose: 'password',
        userId: 'log-user-id',
      });
      await new Promise((resolve) => setImmediate(resolve));
    });
    const failureLog = mailFailure.logs.join('\n');
    assert.ok(failureLog.includes('[mail] failed'), failureLog);
    assert.ok(failureLog.includes('EAUTH'), failureLog);
    assert.ok(failureLog.includes('log-user-id'), failureLog);
    assert.ok(failureLog.includes('password'), failureLog);
    for (const sensitive of [
      secrets.email, secrets.name, secrets.token, secrets.jwtSecret, secrets.authorization,
      secrets.smtpUrl, 'SMTP rejected', 'Subjek',
    ]) {
      assert.ok(!failureLog.includes(sensitive), `mail failure log leaked ${sensitive.slice(0, 12)}: ${failureLog}`);
    }

    setMailTransport((mail) => {
      sentMails.push(mail);
      return Promise.resolve();
    });
    resetMailThrottle();
    configureMailThrottle({ limit: 1 });
    const suppressed = await captureLogs(async () => {
      assert.equal((await api('/auth/forgot-password', 'POST', { email: 'suppress-log@contoh.id' })).status, 202);
      assert.equal((await api('/auth/forgot-password', 'POST', { email: 'suppress-log@contoh.id' })).status, 202);
    });
    const suppressedLog = suppressed.logs.join('\n');
    assert.ok(suppressedLog.includes('[mail] suppressed'), suppressedLog);
    assert.ok(suppressedLog.includes('recipient-limit'), suppressedLog);
    assert.ok(suppressedLog.includes('password'), suppressedLog);
    assert.ok(!suppressedLog.includes('suppress-log@contoh.id'), suppressedLog);
    assert.ok(!suppressedLog.includes('RT Log'), suppressedLog);
    resetMailThrottle();

    const invoke = async (error: unknown, requestId: string) => {
      const response = {
        statusCode: 0,
        body: undefined as unknown,
        locals: { requestId },
        status(code: number) { this.statusCode = code; return this; },
        json(body: unknown) { this.body = body; return this; },
      };
      const { logs } = await captureLogs(async () => {
        errorHandler(
          error,
          {
            method: 'POST',
            path: '/api/v1/households',
            headers: { authorization: secrets.authorization, cookie: 'session=secret-cookie' },
            body: { password: secrets.password, phone: secrets.phone, address: secrets.address },
          } as unknown as Request,
          response as unknown as Response,
          (() => undefined) as NextFunction
        );
      });
      return { status: response.statusCode, body: response.body as Record<string, unknown>, logs };
    };

    const prisma503 = await invoke(
      new Prisma.PrismaClientKnownRequestError(
        `raw ${secrets.password} ${secrets.email} ${secrets.token} ${secrets.smtpUrl}`,
        {
          code: 'P2021',
          clientVersion: '5.22.0',
          meta: { query: `SELECT ${secrets.authorization}`, password: secrets.password },
        }
      ),
      'req-503'
    );
    assert.equal(prisma503.status, 503);
    assert.deepEqual(prisma503.body, {
      ok: false, error: 'Layanan database sedang tidak tersedia. Coba lagi sebentar lagi',
    });
    const log503 = prisma503.logs.join('\n');
    assert.ok(log503.includes('[database-unavailable]'), log503);
    assert.ok(log503.includes('PrismaClientKnownRequestError'), log503);
    assert.ok(log503.includes('P2021'), log503);
    assert.ok(log503.includes('req-503'), log503);

    const generic500 = await invoke(
      new Error([
        'boom', secrets.password, secrets.email, secrets.phone, secrets.name,
        secrets.address, secrets.token, secrets.authorization, secrets.jwtSecret, secrets.smtpUrl,
      ].join(' ')),
      'req-500'
    );
    assert.equal(generic500.status, 500);
    assert.deepEqual(generic500.body, { ok: false, error: 'Terjadi kesalahan pada server. Coba lagi' });
    const log500 = generic500.logs.join('\n');
    assert.ok(log500.includes('[unhandled]'), log500);
    assert.ok(log500.includes('Error'), log500);
    assert.ok(log500.includes('req-500'), log500);

    const rejected400 = await invoke(
      Object.assign(new SyntaxError(`Unexpected token in ${secrets.password}`), {
        status: 400, statusCode: 400, expose: true, type: 'entity.parse.failed',
      }),
      'req-400'
    );
    assert.equal(rejected400.status, 400);
    const log400 = rejected400.logs.join('\n');
    assert.ok(log400.includes('[request-rejected]'), log400);
    assert.ok(log400.includes('SyntaxError'), log400);
    assert.ok(log400.includes('entity.parse.failed'), log400);
    assert.ok(log400.includes('req-400'), log400);

    for (const text of [log503, log500, log400]) {
      for (const sensitive of [
        secrets.password, secrets.email, secrets.phone, secrets.name, secrets.address,
        secrets.token, secrets.authorization, secrets.jwtSecret, secrets.smtpUrl, 'secret-cookie',
      ]) {
        assert.ok(!text.includes(sensitive), `error log leaked ${sensitive.slice(0, 12)}: ${text}`);
      }
    }
  } finally {
    env.REGISTRATION_OPEN = originalEnvOpen;
    resetMailThrottle();
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await prisma.$disconnect();
  }
});
