import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Request } from 'express';
import bcrypt from 'bcryptjs';
import { testDatabase } from './database';

const dispose = testDatabase();
const apiRoot = path.resolve(__dirname, '..');
const children = new Set<ChildProcess>();
let prisma: typeof import('../src/lib/prisma').prisma;
const password = 'synthetic-password-123';
const rateLimitError = { ok: false, error: 'Terlalu banyak percobaan. Coba lagi nanti.' };

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  await prisma.rt.create({ data: { id: 'rt-login', name: 'RT Login' } });
  const hash = await bcrypt.hash(password, 12);
  await prisma.user.createMany({
    data: [
      { id: 'login-user', rtId: 'rt-login', username: 'login-user', passwordHash: hash },
      { id: 'login-other', rtId: 'rt-login', username: 'login-other', passwordHash: hash },
      { id: 'login-dist', rtId: 'rt-login', username: 'login-dist', passwordHash: hash },
    ],
  });
});

after(async () => {
  for (const child of children) if (child.exitCode === null) child.kill('SIGKILL');
  await prisma.$disconnect();
  dispose();
});

async function startChild(extraEnv: Record<string, string>): Promise<number> {
  const child = spawn(process.execPath, ['--import', 'tsx', path.join(__dirname, 'child-server.ts')], {
    cwd: apiRoot,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      TRUST_PROXY: '1',
      REGISTRATION_OPEN: 'false',
      JWT_EXPIRES_IN: '1h',
      ...extraEnv,
    },
  });
  children.add(child);
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString('utf8'); });
  child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString('utf8'); });
  return new Promise<number>((resolve, reject) => {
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
}

test('per-account limiter counts failed logins across username casing and ignores successes', async () => {
  const { createApp } = await import('../src/app');
  const server: Server = createApp({
    rateLimits: { login: 1000, loginAccount: 2, mail: 1000, password: 1000 },
  }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  const login = (username: string, secret: string) => fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: secret }),
  });
  try {
    assert.equal((await login('LOGIN-USER', 'wrong-password-123')).status, 401);
    assert.equal((await login('login-user', password)).status, 200);
    assert.equal((await login(' Login-User ', 'wrong-password-123')).status, 401);
    const blocked = await login('login-user', password);
    assert.equal(blocked.status, 429);
    assert.deepEqual(await blocked.json(), rateLimitError);
    assert.equal((await login('login-other', password)).status, 200, 'other accounts are not blocked');
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test('distributed IP failures trigger the per-account limit while each per-IP bucket stays under limit', async () => {
  const port = await startChild({ TRUST_PROXY: '1' });
  const attempt = (username: string, ip: string, secret = 'wrong-password-123') =>
    fetch(`http://127.0.0.1:${port}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
      body: JSON.stringify({ username, password: secret }),
    });

  for (let i = 0; i < 20; i++) {
    const response = await attempt('login-dist', `10.0.0.${i + 1}`);
    assert.equal(response.status, 401, `attempt ${i + 1}`);
  }
  const blocked = await attempt('login-dist', '10.0.0.21');
  assert.equal(blocked.status, 429);
  assert.deepEqual(await blocked.json(), rateLimitError);

  assert.equal((await attempt('login-other', '10.0.0.99')).status, 401);
  assert.equal((await attempt('login-other', '10.0.0.99', password)).status, 200);

  for (let i = 0; i < 10; i++) {
    assert.equal((await attempt(`other-${i}`, '10.9.9.9')).status, 401, `ip attempt ${i + 1}`);
  }
  const ipBlocked = await attempt('other-10', '10.9.9.9');
  assert.equal(ipBlocked.status, 429);
  assert.deepEqual(await ipBlocked.json(), rateLimitError);
});

test('login account key hashes normalized usernames into a bounded key', async () => {
  const { loginAccountKey } = await import('../src/lib/rate-limits');
  const req = (body: unknown, ip = '10.0.0.1') => ({ body, ip }) as unknown as Request;
  const huge = 'A'.repeat(500_000);
  const hugeKey = loginAccountKey(req({ username: huge }));
  assert.ok(hugeKey.startsWith('account:'), hugeKey);
  assert.equal(hugeKey.length, 'account:'.length + 64);
  assert.equal(loginAccountKey(req({ username: ` ${huge} ` }, '10.0.0.2')), hugeKey);
  assert.equal(
    loginAccountKey(req({ username: `${'a'.repeat(254)}-one` })),
    loginAccountKey(req({ username: `${'a'.repeat(254)}-two` }))
  );
  const userKey = loginAccountKey(req({ username: 'login-user' }));
  assert.equal(userKey.length, 'account:'.length + 64);
  assert.notEqual(userKey, loginAccountKey(req({ username: 'login-other' })));
  assert.equal(loginAccountKey(req({ username: '   ' }, '10.0.0.7')), loginAccountKey(req({}, '10.0.0.7')));
});

test('oversized usernames are throttled under the bounded account key', async () => {
  const { createApp } = await import('../src/app');
  const server: Server = createApp({
    rateLimits: { login: 1000, loginAccount: 2, mail: 1000, password: 1000 },
  }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  const attempt = (username: string) => fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'wrong-password-123' }),
  });
  try {
    const prefix = 'x'.repeat(300);
    assert.equal((await attempt(`${prefix}-one`)).status, 400);
    assert.equal((await attempt(`${prefix}-two`)).status, 400);
    const blocked = await attempt(`${prefix}-three`);
    assert.equal(blocked.status, 429);
    assert.deepEqual(await blocked.json(), rateLimitError);
    assert.equal((await attempt(`${'y'.repeat(300)}-one`)).status, 400, 'different oversized prefix is a different bucket');
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
