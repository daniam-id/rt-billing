import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express, { type Request as ExpressRequest, type Response as ExpressResponse } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { testDatabase } from './database';

const dispose = testDatabase();
let prisma: typeof import('../src/lib/prisma').prisma;
let createApp: typeof import('../src/app').createApp;
let requireAdmin: typeof import('../src/middleware/auth').requireAdmin;
let server: Server;
let base: string;

const roles = ['admin', 'ketua_rt', 'bendahara', 'peran_asing'] as const;
type Role = (typeof roles)[number];
const nonAdminRoles = roles.filter((role) => role !== 'admin');
const tokens = {} as Record<Role, string>;
const password = 'synthetic-password-123';

const tokenResponse = z.object({ ok: z.literal(true), data: z.object({ token: z.string() }) });
const okResponse = z.object({ ok: z.literal(true), data: z.unknown() });
const errorResponse = z.object({ ok: z.literal(false), error: z.string().min(1) });

async function json<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  return schema.parse(await response.json());
}

async function request(route: string, method = 'GET', body?: unknown, bearer: string | null = null) {
  return fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function snapshotRt() {
  const [rt, users, households, billTypes, billRecords, passwordTokens] = await Promise.all([
    prisma.rt.findUnique({ where: { id: 'rt-authz' } }),
    prisma.user.findMany({ where: { rtId: 'rt-authz' }, orderBy: { id: 'asc' } }),
    prisma.household.findMany({ where: { rtId: 'rt-authz' }, orderBy: { id: 'asc' } }),
    prisma.billType.findMany({ where: { rtId: 'rt-authz' }, orderBy: { id: 'asc' } }),
    prisma.billRecord.findMany({ where: { rtId: 'rt-authz' }, orderBy: { id: 'asc' } }),
    prisma.passwordToken.findMany({ where: { user: { rtId: 'rt-authz' } }, orderBy: { id: 'asc' } }),
  ]);
  return JSON.stringify({ rt, users, households, billTypes, billRecords, passwordTokens });
}

async function assertDenied(response: Response, status: 401 | 403) {
  assert.equal(response.status, status);
  const body = await json(response, errorResponse);
  assert.deepEqual(Object.keys(body).sort(), ['error', 'ok']);
}

interface Layer {
  route?: { path: string; methods: Record<string, boolean>; stack: Array<{ handle: unknown }> };
  handle?: { stack?: Layer[] };
  regexp?: RegExp & { fast_slash?: boolean };
}

interface RegisteredRoute {
  method: string;
  path: string;
  handlers: unknown[];
}

function mountPath(layer: Layer): string {
  const regexp = layer.regexp;
  if (!regexp || regexp.fast_slash) return '';
  const match = regexp.source.match(/^\^\\\/(.*?)\\\/\?\(\?=\\\/\|\$\)$/);
  if (!match) throw new Error(`Cannot determine mount path from ${regexp.source}`);
  return '/' + match[1].replace(/\\\//g, '/');
}

function joinPath(prefix: string, routePath: string): string {
  const joined = `${prefix}${routePath === '/' ? '' : routePath}`;
  return joined || '/';
}

function walk(stack: Layer[], prefix: string, out: RegisteredRoute[]): void {
  for (const layer of stack) {
    if (layer.route) {
      for (const [method, enabled] of Object.entries(layer.route.methods)) {
        if (!enabled) continue;
        out.push({
          method: method.toUpperCase(),
          path: joinPath(prefix, layer.route.path),
          handlers: layer.route.stack.map((entry) => entry.handle),
        });
      }
      continue;
    }
    const nested = layer.handle?.stack;
    if (Array.isArray(nested)) walk(nested, prefix + mountPath(layer), out);
  }
}

function listRoutes(app: express.Express): RegisteredRoute[] {
  const stack = (app as unknown as { _router: { stack: Layer[] } })._router.stack;
  const out: RegisteredRoute[] = [];
  walk(stack, '', out);
  return out;
}

const writeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function guardRunsBeforeHandler(route: RegisteredRoute, guard: unknown): boolean {
  const index = route.handlers.indexOf(guard);
  return index >= 0 && index < route.handlers.length - 1;
}

function findUnguardedWrites(routes: RegisteredRoute[], allowlist: Set<string>, guard: unknown) {
  return routes
    .filter((route) => writeMethods.has(route.method))
    .filter((route) => !allowlist.has(`${route.method} ${route.path}`))
    .filter((route) => !guardRunsBeforeHandler(route, guard))
    .map((route) => ({ method: route.method, path: route.path }));
}

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  ({ createApp } = await import('../src/app'));
  ({ requireAdmin } = await import('../src/middleware/auth'));
  const { setMailTransport } = await import('../src/lib/mailer');
  setMailTransport(() => Promise.resolve());
  server = createApp({ rateLimits: { login: 1000, mail: 1000, password: 1000 } }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  await prisma.rt.create({ data: { id: 'rt-authz', name: 'RT Authz', whatsapp: '0800000000' } });
  const hash = await bcrypt.hash(password, 12);
  for (const role of roles) {
    await prisma.user.create({
      data: {
        id: `authz-${role}`,
        rtId: 'rt-authz',
        username: `authz-${role}`,
        fullName: `User ${role}`,
        passwordHash: hash,
        role,
      },
    });
    const login = await request('/auth/login', 'POST', { username: `authz-${role}`, password }, null);
    assert.equal(login.status, 200);
    tokens[role] = (await json(login, tokenResponse)).data.token;
  }

  await prisma.household.createMany({
    data: [
      { id: 'h-update', rtId: 'rt-authz', houseNumber: 'AZ-01', headOfFamily: 'Warga Satu' },
      { id: 'h-delete', rtId: 'rt-authz', houseNumber: 'AZ-02', headOfFamily: 'Warga Dua' },
      { id: 'h-legacy', rtId: 'rt-authz', houseNumber: 'AZ-03', headOfFamily: 'Warga Tiga', status: 'Vacant' },
    ],
  });
  await prisma.billType.createMany({
    data: [
      { id: 'bt-flat', rtId: 'rt-authz', name: 'Authz Flat', chargeType: 'Flat', ratePerUnit: '50000' },
      { id: 'bt-water', rtId: 'rt-authz', name: 'Authz Water', chargeType: 'Variable', ratePerUnit: '1000' },
    ],
  });
  await prisma.billRecord.createMany({
    data: [
      {
        id: 'rec-meter', rtId: 'rt-authz', householdId: 'h-update', billTypeId: 'bt-water',
        periodMonth: '2030-01', ratePerUnitSnapshot: '1000', chargeTypeSnapshot: 'Variable',
        totalAmount: '0', paymentStat: 'Pending', initialMeter: 0, finalMeter: 0,
      },
      {
        id: 'rec-pay', rtId: 'rt-authz', householdId: 'h-update', billTypeId: 'bt-flat',
        periodMonth: '2030-02', ratePerUnitSnapshot: '50000', chargeTypeSnapshot: 'Flat',
        totalAmount: '50000', paymentStat: 'Pending',
      },
      {
        id: 'rec-reset', rtId: 'rt-authz', householdId: 'h-legacy', billTypeId: 'bt-flat',
        periodMonth: '2030-03', ratePerUnitSnapshot: '50000', chargeTypeSnapshot: 'Flat',
        totalAmount: '50000', paymentStat: 'Pending',
      },
    ],
  });
});

after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
  dispose();
});

test('every write route rejects non-admin roles with 403 and no mutation, and allows admin', async () => {
  const probes: Array<{
    name: string;
    method: string;
    path: string;
    body?: unknown;
    adminStatus: number;
    adminCheck?: (body: { ok: true; data: Record<string, unknown> }) => Promise<void> | void;
  }> = [
    {
      name: 'POST /households', method: 'POST', path: '/households',
      body: { houseNumber: 'AZ-NEW', headOfFamily: 'Warga Baru' }, adminStatus: 201,
      adminCheck: async (body) => {
        assert.equal(body.data.houseNumber, 'AZ-NEW');
        assert.equal(await prisma.household.count({ where: { id: String(body.data.id), rtId: 'rt-authz' } }), 1);
      },
    },
    {
      name: 'PUT /households/:id', method: 'PUT', path: '/households/h-update',
      body: { headOfFamily: 'Warga Diubah' }, adminStatus: 200,
      adminCheck: async () => {
        const row = await prisma.household.findUniqueOrThrow({ where: { id: 'h-update' } });
        assert.equal(row.headOfFamily, 'Warga Diubah');
      },
    },
    {
      name: 'DELETE /households/:id', method: 'DELETE', path: '/households/h-delete',
      adminStatus: 204,
      adminCheck: async () => {
        assert.equal(await prisma.household.findUnique({ where: { id: 'h-delete' } }), null);
      },
    },
    {
      name: 'POST /billing/initialize', method: 'POST', path: '/billing/initialize',
      body: { period: '2030-04' }, adminStatus: 201,
      adminCheck: async (body) => {
        assert.equal(body.data.periodMonth, '2030-04');
        assert.ok(Number(body.data.created) > 0);
        assert.ok(await prisma.billRecord.count({ where: { rtId: 'rt-authz', periodMonth: '2030-04' } }) > 0);
      },
    },
    {
      name: 'DELETE /billing/reset/:period', method: 'DELETE', path: '/billing/reset/2030-03',
      adminStatus: 200,
      adminCheck: async (body) => {
        assert.equal(body.data.periodMonth, '2030-03');
        assert.equal(body.data.deleted, 1);
        assert.equal(await prisma.billRecord.count({ where: { rtId: 'rt-authz', periodMonth: '2030-03' } }), 0);
      },
    },
    {
      name: 'PUT /billing/meter/:id', method: 'PUT', path: '/billing/meter/rec-meter',
      body: { initialMeter: 10, finalMeter: 15, notes: 'meter ok' }, adminStatus: 200,
      adminCheck: async (body) => {
        assert.equal(body.data.initialMeter, 10);
        assert.equal(body.data.finalMeter, 15);
        assert.equal(body.data.totalAmount, '5000');
        assert.equal(body.data.notes, 'meter ok');
      },
    },
    {
      name: 'PUT /billing/pay/:id', method: 'PUT', path: '/billing/pay/rec-pay',
      adminStatus: 200,
      adminCheck: async (body) => {
        assert.equal(body.data.paymentStat, 'Paid');
        const row = await prisma.billRecord.findUniqueOrThrow({ where: { id: 'rec-pay' } });
        assert.equal(row.paymentStat, 'Paid');
      },
    },
    {
      name: 'POST /bill-types', method: 'POST', path: '/bill-types',
      body: { name: 'Authz Baru', chargeType: 'Flat', ratePerUnit: '10000' }, adminStatus: 201,
      adminCheck: async (body) => {
        assert.equal(body.data.name, 'Authz Baru');
        assert.equal(await prisma.billType.count({ where: { id: String(body.data.id), rtId: 'rt-authz' } }), 1);
      },
    },
    {
      name: 'PUT /bill-types/:id', method: 'PUT', path: '/bill-types/bt-flat',
      body: { ratePerUnit: '55000' }, adminStatus: 200,
      adminCheck: async (body) => {
        assert.equal(body.data.ratePerUnit, '55000');
        const row = await prisma.billType.findUniqueOrThrow({ where: { id: 'bt-flat' } });
        assert.equal(row.ratePerUnit.toString(), '55000');
      },
    },
    {
      name: 'PUT /rt', method: 'PUT', path: '/rt',
      body: { name: 'RT Authz Baru' }, adminStatus: 200,
      adminCheck: async (body) => {
        assert.equal(body.data.name, 'RT Authz Baru');
        const row = await prisma.rt.findUniqueOrThrow({ where: { id: 'rt-authz' } });
        assert.equal(row.name, 'RT Authz Baru');
      },
    },
  ];

  for (const probe of probes) {
    for (const role of nonAdminRoles) {
      const before = await snapshotRt();
      const response = await request(probe.path, probe.method, probe.body, tokens[role]);
      await assertDenied(response, 403);
      assert.equal(await snapshotRt(), before, `${probe.name} mutated data for ${role}`);
    }
    const beforeNoToken = await snapshotRt();
    await assertDenied(await request(probe.path, probe.method, probe.body, null), 401);
    assert.equal(await snapshotRt(), beforeNoToken, `${probe.name} mutated data without a token`);

    const response = await request(probe.path, probe.method, probe.body, tokens.admin);
    assert.equal(response.status, probe.adminStatus, `${probe.name} admin`);
    if (probe.adminStatus === 204) {
      assert.equal(await response.text(), '');
    } else {
      const body = await json(response, z.object({ ok: z.literal(true), data: z.record(z.unknown()) }));
      if (probe.adminCheck) await probe.adminCheck(body);
    }
  }
});

test('authenticated read routes stay open to every role and require a token', async () => {
  const routes = [
    '/households',
    '/households/h-update',
    '/billing/records',
    '/billing/records?period=2030-01',
    '/dashboard?period=2030-01',
    '/dashboard/periods',
    '/bill-types',
    '/rt',
  ];
  for (const route of routes) {
    for (const role of roles) {
      const response = await request(route, 'GET', undefined, tokens[role]);
      assert.equal(response.status, 200, `${route} for ${role}`);
      await json(response, okResponse);
    }
    await assertDenied(await request(route, 'GET', undefined, null), 401);
  }
  assert.equal((await request('/auth/registration', 'GET', undefined, null)).status, 200);
});

test('self-service email change stays available to every authenticated role', async () => {
  await assertDenied(
    await request('/account/email', 'POST', { newEmail: 'baru-tanpa-token@contoh.id', password }, null),
    401
  );
  for (const role of roles) {
    const response = await request(
      '/account/email',
      'POST',
      { newEmail: `baru-${role.replace('_', '-')}@contoh.id`, password },
      tokens[role]
    );
    assert.equal(response.status, 202, `account/email for ${role}`);
    const body = await json(response, z.object({
      ok: z.literal(true), data: z.object({ message: z.string().min(1) }),
    }));
    assert.ok(body.data.message.length > 0);
  }
});

test('every write route is admin-guarded or explicitly allowlisted', async () => {
  const app = createApp();
  const routes = listRoutes(app);
  const keys = routes.map((route) => `${route.method} ${route.path}`);
  for (const expected of [
    'POST /api/v1/households',
    'PUT /api/v1/households/:id',
    'DELETE /api/v1/households/:id',
    'POST /api/v1/billing/initialize',
    'DELETE /api/v1/billing/reset/:period',
    'PUT /api/v1/billing/meter/:id',
    'PUT /api/v1/billing/pay/:id',
    'POST /api/v1/bill-types',
    'PUT /api/v1/bill-types/:id',
    'PUT /api/v1/rt',
    'POST /api/v1/account/email',
    'POST /api/v1/auth/register',
  ]) {
    assert.ok(keys.includes(expected), `route enumerator missed ${expected}`);
  }

  const allowlist = new Set([
    'POST /api/v1/auth/login',
    'POST /api/v1/auth/register',
    'POST /api/v1/auth/forgot-password',
    'POST /api/v1/auth/password-link',
    'POST /api/v1/auth/set-password',
    'POST /api/v1/account/email',
  ]);
  assert.deepEqual(findUnguardedWrites(routes, allowlist, requireAdmin), []);

  for (const key of [
    'POST /api/v1/households',
    'PUT /api/v1/households/:id',
    'DELETE /api/v1/households/:id',
    'POST /api/v1/billing/initialize',
    'DELETE /api/v1/billing/reset/:period',
    'PUT /api/v1/billing/meter/:id',
    'PUT /api/v1/billing/pay/:id',
    'POST /api/v1/bill-types',
    'PUT /api/v1/bill-types/:id',
    'PUT /api/v1/rt',
  ]) {
    const [method, routePath] = key.split(' ');
    const route = routes.find((entry) => entry.method === method && entry.path === routePath);
    assert.ok(route, `route missing ${key}`);
    assert.equal(route.handlers.indexOf(requireAdmin), 0, `${key} admin guard must run first`);
  }

  const dummy = express();
  const dummyRouter = express.Router();
  dummyRouter.post('/terbuka', (_req: ExpressRequest, res: ExpressResponse) => { res.status(204).end(); });
  dummyRouter.put('/tertutup', requireAdmin, (_req: ExpressRequest, res: ExpressResponse) => { res.status(204).end(); });
  dummyRouter.delete(
    '/terlambat',
    (_req: ExpressRequest, res: ExpressResponse) => { res.status(204).end(); },
    requireAdmin
  );
  dummy.use('/api/v1/dummy', dummyRouter);
  const dummyRoutes = listRoutes(dummy);
  assert.deepEqual(findUnguardedWrites(dummyRoutes, new Set(), requireAdmin), [
    { method: 'POST', path: '/api/v1/dummy/terbuka' },
    { method: 'DELETE', path: '/api/v1/dummy/terlambat' },
  ]);
  assert.deepEqual(
    findUnguardedWrites(
      dummyRoutes,
      new Set(['POST /api/v1/dummy/terbuka', 'DELETE /api/v1/dummy/terlambat']),
      requireAdmin
    ),
    []
  );
});

const PUBLIC_POLICY = [
  'GET /health',
  'GET /api/v1/auth/registration',
  'POST /api/v1/auth/login',
  'POST /api/v1/auth/register',
  'POST /api/v1/auth/forgot-password',
  'POST /api/v1/auth/password-link',
  'POST /api/v1/auth/set-password',
];
const AUTHENTICATED_POLICY = [
  'GET /api/v1/households',
  'GET /api/v1/households/:id',
  'GET /api/v1/billing/records',
  'GET /api/v1/dashboard',
  'GET /api/v1/dashboard/periods',
  'GET /api/v1/bill-types',
  'GET /api/v1/rt',
  'POST /api/v1/account/email',
];
const ADMIN_POLICY = [
  'POST /api/v1/households',
  'PUT /api/v1/households/:id',
  'DELETE /api/v1/households/:id',
  'POST /api/v1/billing/initialize',
  'DELETE /api/v1/billing/reset/:period',
  'PUT /api/v1/billing/meter/:id',
  'PUT /api/v1/billing/pay/:id',
  'POST /api/v1/bill-types',
  'PUT /api/v1/bill-types/:id',
  'PUT /api/v1/rt',
];

test('registered routes exactly match the documented authorization policy', () => {
  const routes = listRoutes(createApp({ rateLimits: { login: 1000, mail: 1000, password: 1000 } }));
  const registered = routes.map((route) => `${route.method} ${route.path}`).sort();
  const documented = [...PUBLIC_POLICY, ...AUTHENTICATED_POLICY, ...ADMIN_POLICY].sort();
  assert.deepEqual(registered, documented);

  for (const route of routes) {
    const key = `${route.method} ${route.path}`;
    if (ADMIN_POLICY.includes(key)) {
      assert.equal(route.handlers[0], requireAdmin, `${key} must run requireAdmin before validation and handler`);
    } else {
      assert.ok(!route.handlers.includes(requireAdmin), `${key} must not be admin-guarded`);
    }
  }
});

test('non-public policy routes reject requests without a token and unknown paths are denied by default', async () => {
  const origin = base.replace(/\/api\/v1$/, '');
  const raw = (pathName: string, method = 'GET', body?: unknown, bearer: string | null = null) =>
    fetch(`${origin}${pathName}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const concrete = (key: string) => {
    const [method, routePath] = key.split(' ');
    return { method, path: routePath.replace(':id', 'missing-id').replace(':period', '2026-01') };
  };
  for (const key of [...AUTHENTICATED_POLICY, ...ADMIN_POLICY]) {
    const { method, path } = concrete(key);
    const response = await raw(path, method, method === 'GET' || method === 'DELETE' ? undefined : {});
    assert.equal(response.status, 401, `${key} without token`);
    const body = await json(response, errorResponse);
    assert.deepEqual(Object.keys(body).sort(), ['error', 'ok']);
  }
  for (const key of PUBLIC_POLICY) {
    const { method, path } = concrete(key);
    const response = await raw(path, method, method === 'GET' ? undefined : {});
    assert.notEqual(response.status, 401, `${key} must stay public`);
  }
  assert.equal((await raw('/api/v1/unknown-path')).status, 401);
  assert.equal((await raw('/api/v1/auth/unknown', 'POST', {})).status, 401);
  assert.equal((await raw('/api/v1/unknown-path', 'GET', undefined, tokens.admin)).status, 404);
  assert.equal((await raw('/api/v1/auth/unknown', 'POST', {}, tokens.admin)).status, 404);
});
