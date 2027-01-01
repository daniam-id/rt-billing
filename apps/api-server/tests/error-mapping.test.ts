import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import http from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { Prisma } from '@prisma/client';
import { testDatabase } from './database';
import { errorHandler } from '../src/middleware/errorHandler';

const dispose = testDatabase();
let prisma: typeof import('../src/lib/prisma').prisma;
let server: Server;
let port: number;
let token: string;

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  const { createApp } = await import('../src/app');
  server = createApp().listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  port = (server.address() as AddressInfo).port;
  await prisma.rt.create({ data: { id: 'rt-err', name: 'RT Error' } });
  await prisma.user.create({ data: { id: 'err-admin', rtId: 'rt-err', username: 'err-admin', passwordHash: 'unused' } });
  token = jwt.sign(
    { userId: 'err-admin', username: 'err-admin', role: 'admin', sessionVersion: 0 },
    process.env.JWT_SECRET!,
    { expiresIn: '1h' }
  );
});

after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
  dispose();
});

function rawRequest(
  method: string,
  pathName: string,
  headers: Record<string, string>,
  body?: Buffer
): Promise<{ status: number; headers: http.IncomingHttpHeaders; text: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port, method, path: pathName, agent: false,
      headers: { ...(body ? { 'Content-Length': String(body.length) } : {}), ...headers },
    }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => { text += chunk; });
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, text }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

async function captureLogs<T>(run: () => Promise<T>): Promise<{ result: T; logs: string[] }> {
  const logs: string[] = [];
  const originalError = console.error;
  const originalWarn = console.warn;
  const originalLog = console.log;
  const capture = (...args: unknown[]) => { logs.push(args.map((arg) => typeof arg === 'string' ? arg : JSON.stringify(arg)).join(' ')); };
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

test('malformed JSON returns 400 and oversized bodies return 413 with the error envelope', async () => {
  for (const [pathName, headers] of [
    ['/api/v1/auth/login', { 'Content-Type': 'application/json' }],
    ['/api/v1/households', { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }],
  ] as const) {
    const malformed = await rawRequest('POST', pathName, headers, Buffer.from('{rusak'));
    assert.equal(malformed.status, 400, malformed.text);
    assert.deepEqual(JSON.parse(malformed.text), { ok: false, error: 'Format data yang dikirim tidak valid' });
  }
  const huge = Buffer.from(JSON.stringify({ houseNumber: 'SYN-BIG', headOfFamily: 'Besar', pad: 'x'.repeat(1_100_000) }));
  const oversized = await rawRequest('POST', '/api/v1/households', {
    'Content-Type': 'application/json', Authorization: `Bearer ${token}`,
  }, huge);
  assert.equal(oversized.status, 413, oversized.text);
  assert.deepEqual(JSON.parse(oversized.text), { ok: false, error: 'Ukuran data yang dikirim terlalu besar' });
});

test('unsupported content encoding and charset return 415', async () => {
  const encoding = await rawRequest('POST', '/api/v1/auth/login', {
    'Content-Type': 'application/json', 'Content-Encoding': 'compress',
  }, Buffer.from('{}'));
  assert.equal(encoding.status, 415, encoding.text);
  assert.deepEqual(JSON.parse(encoding.text), { ok: false, error: 'Encoding data tidak didukung' });

  const charset = await rawRequest('POST', '/api/v1/auth/login', {
    'Content-Type': 'application/json; charset=iso-8859-1',
  }, Buffer.from('{}'));
  assert.equal(charset.status, 415, charset.text);
  assert.deepEqual(JSON.parse(charset.text), { ok: false, error: 'Encoding data tidak didukung' });
});

test('protected route returns 503 with a retry message when a database table is missing', async () => {
  await prisma.$executeRawUnsafe('ALTER TABLE "Household" RENAME TO "UnavailableHousehold"');
  try {
    const { result, logs } = await captureLogs(() => rawRequest('GET', '/api/v1/households', {
      Authorization: `Bearer ${token}`,
    }));
    assert.equal(result.status, 503, result.text);
    assert.deepEqual(JSON.parse(result.text), {
      ok: false, error: 'Layanan database sedang tidak tersedia. Coba lagi sebentar lagi',
    });
    assert.ok(!result.text.includes('stack'));
    const requestId = result.headers['x-request-id'];
    assert.ok(typeof requestId === 'string' && requestId.length > 0);
    const line = logs.find((entry) => entry.includes('[database-unavailable]'));
    assert.ok(line, logs.join('\n'));
    assert.ok(line.includes('PrismaClientKnownRequestError'), line);
    assert.ok(line.includes('P2021'), line);
    assert.ok(line.includes(requestId), line);
    assert.ok(!line.includes('UnavailableHousehold'), line);
    assert.ok(!line.includes('does not exist'), line);
    assert.ok(!line.includes(token), line);
  } finally {
    await prisma.$executeRawUnsafe('ALTER TABLE "UnavailableHousehold" RENAME TO "Household"');
  }
});

test('protected route returns 503 when the auth lookup table is missing', async () => {
  await prisma.$executeRawUnsafe('ALTER TABLE "User" RENAME TO "UnavailableUser"');
  try {
    const result = await rawRequest('GET', '/api/v1/households', { Authorization: `Bearer ${token}` });
    assert.equal(result.status, 503, result.text);
    assert.equal((JSON.parse(result.text) as { ok: boolean }).ok, false);
  } finally {
    await prisma.$executeRawUnsafe('ALTER TABLE "UnavailableUser" RENAME TO "User"');
  }
});

test('error handler logs stay sanitized and include request id for every error class', async () => {
  const runHandler = async (error: unknown) => {
    const response = {
      statusCode: 0,
      body: undefined as unknown,
      locals: { requestId: 'test-request-id' },
      status(code: number) { this.statusCode = code; return this; },
      json(body: unknown) { this.body = body; return this; },
    };
    const { logs } = await captureLogs(async () => {
      errorHandler(
        error,
        { method: 'GET', path: '/x', headers: { authorization: 'Bearer secret-token-value' } } as unknown as Request,
        response as unknown as Response,
        (() => undefined) as NextFunction
      );
    });
    return { status: response.statusCode, body: response.body as Record<string, unknown>, logs };
  };

  const prismaError = new Prisma.PrismaClientKnownRequestError(
    'Raw Prisma detail: SELECT * FROM "User" WHERE token = secret-token-value',
    { code: 'P2021', clientVersion: '5.22.0', meta: { query: 'SELECT secret', password: 'hunter2' } }
  );
  const prismaResult = await runHandler(prismaError);
  assert.equal(prismaResult.status, 503);
  assert.deepEqual(prismaResult.body, { ok: false, error: 'Layanan database sedang tidak tersedia. Coba lagi sebentar lagi' });
  const prismaLog = prismaResult.logs.join('\n');
  assert.ok(prismaLog.includes('PrismaClientKnownRequestError'), prismaLog);
  assert.ok(prismaLog.includes('P2021'), prismaLog);
  assert.ok(prismaLog.includes('test-request-id'), prismaLog);
  assert.ok(!prismaLog.includes('Raw Prisma detail'), prismaLog);
  assert.ok(!prismaLog.includes('secret-token-value'), prismaLog);
  assert.ok(!prismaLog.includes('hunter2'), prismaLog);
  assert.ok(!prismaLog.includes('SELECT secret'), prismaLog);

  const validationError = new Prisma.PrismaClientValidationError(
    'Invalid `prisma.user.findUnique()` invocation: { where: { token: "secret-token-value", password: "hunter2" } }',
    { clientVersion: '5.22.0' }
  );
  const validationResult = await runHandler(validationError);
  assert.equal(validationResult.status, 500);
  assert.deepEqual(validationResult.body, { ok: false, error: 'Terjadi kesalahan pada server. Coba lagi' });
  const validationLog = validationResult.logs.join('\n');
  assert.ok(validationLog.includes('PrismaClientValidationError'), validationLog);
  assert.ok(validationLog.includes('test-request-id'), validationLog);
  assert.ok(!validationLog.includes('Invalid `prisma'), validationLog);
  assert.ok(!validationLog.includes('secret-token-value'), validationLog);
  assert.ok(!validationLog.includes('hunter2'), validationLog);
  assert.ok(!validationLog.includes('invocation'), validationLog);

  const initError = new Prisma.PrismaClientInitializationError('connect ECONNREFUSED 10.0.0.5:5432', '5.22.0', 'P1001');
  const initResult = await runHandler(initError);
  assert.equal(initResult.status, 503);
  const initLog = initResult.logs.join('\n');
  assert.ok(initLog.includes('PrismaClientInitializationError'), initLog);
  assert.ok(initLog.includes('P1001'), initLog);
  assert.ok(!initLog.includes('ECONNREFUSED'), initLog);
  assert.ok(!initLog.includes('10.0.0.5'), initLog);

  const parseError = Object.assign(new SyntaxError('Unexpected token in "super-secret-body"'), {
    status: 400, statusCode: 400, expose: true, type: 'entity.parse.failed',
  });
  const parseResult = await runHandler(parseError);
  assert.equal(parseResult.status, 400);
  assert.deepEqual(parseResult.body, { ok: false, error: 'Format data yang dikirim tidak valid' });
  const parseLog = parseResult.logs.join('\n');
  assert.ok(parseLog.includes('SyntaxError'), parseLog);
  assert.ok(parseLog.includes('entity.parse.failed'), parseLog);
  assert.ok(parseLog.includes('test-request-id'), parseLog);
  assert.ok(!parseLog.includes('super-secret-body'), parseLog);

  const abortedError = Object.assign(new Error('request aborted'), {
    status: 400, statusCode: 400, expose: true, type: 'request.aborted',
  });
  const abortedResult = await runHandler(abortedError);
  assert.equal(abortedResult.status, 400);
  assert.deepEqual(abortedResult.body, { ok: false, error: 'Permintaan dibatalkan' });

  const genericResult = await runHandler(new Error('unexpected internal failure'));
  assert.equal(genericResult.status, 500);
  assert.deepEqual(genericResult.body, { ok: false, error: 'Terjadi kesalahan pada server. Coba lagi' });
  const genericLog = genericResult.logs.join('\n');
  assert.ok(genericLog.includes('[unhandled]'), genericLog);
  assert.ok(genericLog.includes('unexpected internal failure'), genericLog);
  assert.ok(genericLog.includes('test-request-id'), genericLog);
  assert.ok(!JSON.stringify(genericResult.body).includes('unexpected internal failure'));
});
