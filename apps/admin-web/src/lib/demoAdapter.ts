// Mock API router for demo mode. Returns shapes identical to the real backend.
import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { demoDb, previousReading, type DemoRecord } from './demoDb';

interface Route {
  method: string;
  pattern: RegExp;
  handle: (params: Record<string, string>, body: unknown, query: Record<string, string>) => unknown;
}

function buildRecord(r: DemoRecord) {
  const household = demoDb.getHousehold(r.householdId);
  const billType = demoDb.listBillTypes().find((b) => b.id === r.billTypeId);
  return { ...r, previousReading: previousReading(r.householdId, r.billTypeId, r.periodMonth), totalAmount: String(r.totalAmount), ratePerUnitSnapshot: String(r.ratePerUnitSnapshot), household, billType: billType && { ...billType, ratePerUnit: String(billType.ratePerUnit) } };
}

const routes: Route[] = [
  {
    method: 'POST',
    pattern: /^\/api\/v1\/auth\/login$/,
    handle: () => ({
      ok: true,
      data: {
        token: 'demo-token-' + Date.now().toString(36),
        user: { id: 'u-1', username: 'admin', fullName: 'RT Administrator (Demo)', role: 'admin' },
      },
    }),
  },
  {
    method: 'GET',
    pattern: /^\/api\/v1\/auth\/registration$/,
    handle: () => ({ ok: true, data: { open: false } }),
  },
  {
    method: 'POST',
    pattern: /^\/api\/v1\/auth\/register$/,
    handle: () => { throw new HttpErr(403, 'Pendaftaran segera dibuka'); },
  },
  {
    method: 'POST',
    pattern: /^\/api\/v1\/auth\/forgot-password$/,
    handle: () => ({ ok: true, data: { message: 'Cek email Anda untuk membuat password.' } }),
  },
  {
    method: 'POST',
    pattern: /^\/api\/v1\/auth\/password-link$/,
    handle: () => { throw new HttpErr(400, 'Link tidak berlaku atau sudah dipakai'); },
  },
  {
    method: 'POST',
    pattern: /^\/api\/v1\/auth\/set-password$/,
    handle: () => { throw new HttpErr(400, 'Link tidak berlaku atau sudah dipakai'); },
  },

  {
    method: 'GET',
    pattern: /^\/api\/v1\/rt$/,
    handle: () => ({ ok: true, data: { id: 'demo-rt', name: demoDb.getRtName(), username: 'admin' } }),
  },
  {
    method: 'PUT',
    pattern: /^\/api\/v1\/rt$/,
    handle: (_p, body) => {
      const name = (body as { name?: unknown } | undefined)?.name;
      try {
        const renamed = demoDb.renameRt(typeof name === 'string' ? name : '');
        return { ok: true, data: { id: 'demo-rt', name: renamed, username: 'admin' } };
      } catch (e) { throw new HttpErr(400, (e as Error).message); }
    },
  },
  {
    method: 'POST',
    pattern: /^\/api\/v1\/account\/email$/,
    handle: () => { throw new HttpErr(400, 'Ganti email tidak tersedia di mode demo.'); },
  },

  { method: 'GET', pattern: /^\/api\/v1\/households$/, handle: () => ({ ok: true, data: demoDb.listHouseholds() }) },
  {
    method: 'POST',
    pattern: /^\/api\/v1\/households$/,
    handle: (_p, body) => ({ ok: true, data: demoDb.createHousehold(body as never) }),
  },
  {
    method: 'PUT',
    pattern: /^\/api\/v1\/households\/(.+)$/,
    handle: (p, body) => {
      const data = demoDb.updateHousehold(p[1]!, body as never);
      if (!data) throw new HttpErr(404, 'Warga tidak ditemukan');
      return { ok: true, data };
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/v1\/households\/(.+)$/,
    handle: (p) => {
      if (!demoDb.deleteHousehold(p[1]!)) throw new HttpErr(404, 'Warga tidak ditemukan');
      return { ok: true, data: null };
    },
  },

  {
    method: 'POST',
    pattern: /^\/api\/v1\/billing\/initialize$/,
    handle: (_p, body) => {
      const { period } = body as { period: string };
      try {
        const data = demoDb.initializePeriod(period);
        return { ok: true, data: { periodMonth: data.period, created: data.created, skipped: 0 } };
      } catch (e) {
        throw new HttpErr(409, (e as Error).message);
      }
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/v1\/billing\/reset\/(.+)$/,
    handle: (p) => {
      try {
        const data = demoDb.resetPeriod(p[1]!);
        return { ok: true, data: { deleted: data.deleted, periodMonth: data.period } };
      } catch (e) {
        throw new HttpErr(400, (e as Error).message);
      }
    },
  },
  {
    method: 'PUT',
    pattern: /^\/api\/v1\/billing\/meter\/(.+)$/,
    handle: (p, body) => {
      const { initialMeter, finalMeter, notes } = body as { initialMeter: number; finalMeter: number; notes?: string | null };
      try {
        const r = demoDb.updateMeter(p[1]!, initialMeter, finalMeter, notes);
        return { ok: true, data: buildRecord(r) };
      } catch (e) {
        throw new HttpErr(400, (e as Error).message);
      }
    },
  },
  {
    method: 'PUT',
    pattern: /^\/api\/v1\/billing\/pay\/(.+)$/,
    handle: (p) => {
      try {
        const r = demoDb.markPaid(p[1]!);
        return { ok: true, data: buildRecord(r) };
      } catch (e) {
        throw new HttpErr(404, (e as Error).message);
      }
    },
  },
  {
    method: 'POST',
    pattern: /^\/api\/v1\/billing\/complete$/,
    handle: (_p, body) => {
      try {
        const data = demoDb.completePeriod((body as { period: string }).period);
        return { ok: true, data: { periodMonth: data.period, created: data.created, households: data.households } };
      } catch (e) {
        throw new HttpErr(409, (e as Error).message);
      }
    },
  },
  {
    method: 'POST',
    pattern: /^\/api\/v1\/billing\/void\/(.+)$/,
    handle: (p, body) => {
      try {
        return { ok: true, data: buildRecord(demoDb.voidPayment(p[1]!, (body as { reason: string }).reason)) };
      } catch (e) {
        throw new HttpErr(409, (e as Error).message);
      }
    },
  },
  {
    method: 'GET',
    pattern: /^\/api\/v1\/billing\/events$/,
    handle: (_p, _b, query) => ({
      ok: true,
      data: demoDb.listEvents(query.period!).map((event) => ({ ...event, amount: String(event.amount) })),
    }),
  },
  {
    method: 'GET',
    pattern: /^\/api\/v1\/billing\/records$/,
    handle: (_p, _b, query) => {
      const period = query.period;
      return { ok: true, data: demoDb.listRecords(period).map(buildRecord) };
    },
  },

  {
    method: 'GET', pattern: /^\/api\/v1\/bill-types$/,
    handle: () => ({ ok: true, data: demoDb.listBillTypes().map((type) => ({ ...type, ratePerUnit: String(type.ratePerUnit) })) }),
  },
  {
    method: 'POST', pattern: /^\/api\/v1\/bill-types$/,
    handle: (_p, body) => {
      const input = (body ?? {}) as { name: string; chargeType: 'Flat' | 'Variable'; ratePerUnit: string | number; unit?: string | null; isActive?: boolean };
      if (typeof input.ratePerUnit === 'string' && !input.ratePerUnit.trim()) throw new HttpErr(400, 'Tarif tidak valid');
      try {
        const type = demoDb.createBillType({ ...input, ratePerUnit: Number(input.ratePerUnit) });
        return { ok: true, data: { ...type, ratePerUnit: String(type.ratePerUnit) } };
      } catch (e) {
        const message = (e as Error).message;
        throw new HttpErr(message.includes('sudah dipakai') ? 409 : 400, message);
      }
    },
  },
  {
    method: 'PUT', pattern: /^\/api\/v1\/bill-types\/(.+)$/,
    handle: (params, body) => {
      const input = body as { ratePerUnit: number; isActive: boolean };
      try {
        const type = demoDb.updateBillType(params[1]!, input);
        return { ok: true, data: { ...type, ratePerUnit: String(type.ratePerUnit) } };
      } catch (e) { throw new HttpErr(400, (e as Error).message); }
    },
  },
  {
    method: 'GET',
    pattern: /^\/api\/v1\/dashboard$/,
    handle: (_p, _b, query) => ({ ok: true, data: demoDb.computeKpi(query.period!) }),
  },
  {
    method: 'GET',
    pattern: /^\/api\/v1\/dashboard\/periods$/,
    handle: () => ({ ok: true, data: demoDb.listAvailablePeriods() }),
  },
];

class HttpErr extends Error {
  status: number;
  constructor(status: number, msg: string) {
    super(msg);
    this.status = status;
  }
}

function paramsFromUrl(url: string): { path: string; query: Record<string, string> } {
  const [path, qs = ''] = url.split('?');
  const query: Record<string, string> = {};
  new URLSearchParams(qs).forEach((v, k) => (query[k] = v));
  return { path: path ?? url, query };
}

export const demoAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
  // Small delay so loading states are visible in demo mode.
  await new Promise((r) => setTimeout(r, 80 + Math.random() * 120));

  const method = (config.method ?? 'get').toUpperCase();
  const url = config.url ?? '';
  const { path, query } = paramsFromUrl(url);
  if (config.params) for (const [key, value] of Object.entries(config.params)) query[key] = String(value);
  let body: unknown = undefined;
  if (config.data) {
    try {
      body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
    } catch {
      body = config.data;
    }
  }

  for (const route of routes) {
    if (route.method !== method) continue;
    const m = path.match(route.pattern);
    if (!m) continue;
    const params: Record<string, string> = {};
    if (m[1]) params[1] = m[1];
    try {
      const data = route.handle(params, body, query);
      return {
        data,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    } catch (e) {
      if (e instanceof HttpErr) {
        const response: AxiosResponse = {
          data: { ok: false, error: e.message },
          status: e.status,
          statusText: e.message,
          headers: {},
          config,
        };
        throw new AxiosError(e.message, String(e.status), config, undefined, response);
      }
      throw e;
    }
  }

  const response: AxiosResponse = {
    data: { ok: false, error: `Fitur tidak tersedia di mode demo: ${method} ${path}` },
    status: 404,
    statusText: 'Not Found',
    headers: {},
    config,
  };
  throw new AxiosError('Fitur tidak tersedia di mode demo', '404', config, undefined, response);
};
