import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import bcrypt from 'bcryptjs';
import { testDatabase } from './database';

const dispose = testDatabase();
let prisma: typeof import('../src/lib/prisma').prisma;
let server: Server;
let base: string;
const password = 'synthetic-password-123';
const newPassword = 'password-baru-456';
const mails: Array<{ to: string; subject: string; text: string }> = [];

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function newToken(): string {
  return randomBytes(32).toString('base64url');
}

async function request(route: string, method = 'GET', body?: unknown) {
  return fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  const { createApp } = await import('../src/app');
  const { setMailTransport } = await import('../src/lib/mailer');
  setMailTransport((mail) => {
    mails.push(mail);
    return Promise.resolve();
  });
  server = createApp({ rateLimits: { login: 1000, mail: 1000, password: 1000 } }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  await prisma.rt.create({ data: { id: 'rt-precheck', name: 'RT Precheck' } });
  const hash = await bcrypt.hash(password, 12);
  await prisma.user.createMany({
    data: [
      {
        id: 'precheck-a', rtId: 'rt-precheck', username: 'precheck-a@contoh.id',
        fullName: 'Admin A', passwordHash: hash,
      },
      {
        id: 'precheck-b', rtId: 'rt-precheck', username: 'precheck-taken@contoh.id',
        fullName: 'Admin B', passwordHash: hash,
      },
    ],
  });
});

after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
  dispose();
});

test('set-password rejects unknown, expired and unavailable tokens before hashing and still works once', async () => {
  let hashCalls = 0;
  const originalHash = bcrypt.hash;
  (bcrypt as unknown as { hash: typeof bcrypt.hash }).hash = ((...args: Parameters<typeof bcrypt.hash>) => {
    hashCalls += 1;
    return originalHash.apply(bcrypt, args);
  }) as typeof bcrypt.hash;

  try {
    const unknown = await request('/auth/set-password', 'POST', {
      token: newToken(), password: newPassword,
    });
    assert.equal(unknown.status, 400);
    assert.equal(hashCalls, 0, 'unknown token must be rejected before bcrypt.hash');

    const expiredToken = newToken();
    await prisma.passwordToken.create({
      data: {
        userId: 'precheck-a', purpose: 'password', tokenHash: sha256(expiredToken),
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    const expired = await request('/auth/set-password', 'POST', {
      token: expiredToken, password: newPassword,
    });
    assert.equal(expired.status, 400);
    assert.equal(hashCalls, 0, 'expired token must be rejected before bcrypt.hash');
    await prisma.passwordToken.deleteMany({ where: { tokenHash: sha256(expiredToken) } });

    const takenToken = newToken();
    await prisma.passwordToken.create({
      data: {
        userId: 'precheck-a', purpose: 'email', tokenHash: sha256(takenToken),
        newEmail: 'precheck-taken@contoh.id', expiresAt: new Date(Date.now() + 60_000),
      },
    });
    const taken = await request('/auth/set-password', 'POST', {
      token: takenToken, password: newPassword,
    });
    assert.equal(taken.status, 400);
    assert.equal(hashCalls, 0, 'unavailable new email must be rejected before bcrypt.hash');
    assert.ok(
      await prisma.passwordToken.findUnique({ where: { tokenHash: sha256(takenToken) } }),
      'token must remain when pre-validation fails'
    );
    await prisma.passwordToken.deleteMany({ where: { tokenHash: sha256(takenToken) } });

    const validToken = newToken();
    await prisma.passwordToken.create({
      data: {
        userId: 'precheck-a', purpose: 'password', tokenHash: sha256(validToken),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    const valid = await request('/auth/set-password', 'POST', {
      token: validToken, password: newPassword,
    });
    assert.equal(valid.status, 204);
    assert.equal(hashCalls, 1, 'valid token hashes exactly once');
    const reuse = await request('/auth/set-password', 'POST', {
      token: validToken, password: 'password-lain-789',
    });
    assert.equal(reuse.status, 400);
    assert.equal(hashCalls, 1, 'used token must be rejected before bcrypt.hash');
    const login = await request('/auth/login', 'POST', {
      username: 'precheck-a@contoh.id', password: newPassword,
    });
    assert.equal(login.status, 200);
  } finally {
    (bcrypt as unknown as { hash: typeof bcrypt.hash }).hash = originalHash;
  }
});

test('email-purpose set-password still changes the address and notifies the old email', async () => {
  mails.length = 0;
  const token = newToken();
  await prisma.passwordToken.create({
    data: {
      userId: 'precheck-a', purpose: 'email', tokenHash: sha256(token),
      newEmail: 'precheck-new@contoh.id', expiresAt: new Date(Date.now() + 60_000),
    },
  });
  const set = await request('/auth/set-password', 'POST', { token, password: 'password-ganti-789' });
  assert.equal(set.status, 204);
  const updated = await prisma.user.findUniqueOrThrow({ where: { id: 'precheck-a' } });
  assert.equal(updated.username, 'precheck-new@contoh.id');
  assert.ok(updated.sessionVersion > 0);
  assert.equal(await prisma.passwordToken.count({ where: { userId: 'precheck-a' } }), 0);
  assert.ok(mails.some((mail) => mail.to === 'precheck-a@contoh.id'));
  const login = await request('/auth/login', 'POST', {
    username: 'precheck-new@contoh.id', password: 'password-ganti-789',
  });
  assert.equal(login.status, 200);
});
