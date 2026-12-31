// API-compatible demo adapter. All data stays in the browser and uses the same
// demo ledger as the handover preview; production requests keep the real Axios transport.
import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { initializePreviewLedger, savePreviewLedger } from './preview/ledger';

interface Route {
  method: string;
  pattern: RegExp;
  handle: (params: Record<string, string>, body: unknown, query: Record<string, string>) => unknown;
}

function ledger() {
  const search = typeof window === 'undefined' ? '' : window.location.search;
  const kind = new URLSearchParams(search).get('data') || 'normal';
  return initializePreviewLedger(kind);
}

function houseDto(house: any) {
  const timestamp = new Date().toISOString();
  return {
    id: house.id,
    houseNumber: house.no,
    headOfFamily: house.name,
    phone: house.phone || null,
    address: null,
    status: house.active ? 'Active' : 'Vacant',
    notes: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function dueDto(due: any) {
  const timestamp = new Date().toISOString();
  return {
    id: due.id,
    name: due.name,
    chargeType: due.unit ? 'Variable' : 'Flat',
    ratePerUnit: String(due.rate),
    unit: due.unit ?? null,
    description: null,
    isActive: Boolean(due.active),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function recordStatus(item: any, current: any) {
  if (item.amount !== null && item.amount > 0 && item.paid === item.amount) return 'Paid';
  return current.isLate(item) ? 'Overdue' : 'Pending';
}

function recordDto(item: any, current: any) {
  const house = current.house(item.h);
  const due = current.dues.find((entry: any) => entry.id === item.d);
  const paidReceipt = current.receiptsOf(item).at(-1);
  const paymentStat = recordStatus(item, current);
  return {
    id: item.id,
    householdId: item.h,
    billTypeId: item.d,
    periodMonth: item.p,
    totalAmount: String(item.amount ?? 0),
    ratePerUnitSnapshot: String(item.rate),
    initialMeter: item.unit ? item.open : null,
    finalMeter: item.unit ? item.close : null,
    paymentStat,
    paidAt: paymentStat === 'Paid' ? paidReceipt?.on ?? null : null,
    notes: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    household: house ? houseDto(house) : undefined,
    billType: due ? dueDto(due) : undefined,
  };
}

function formattedRate(value: number): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(value);
}

function saveHouse(current: any, id: string | undefined, body: any) {
  const before = id ? current.house(id) : undefined;
  const input = {
    no: String(body?.houseNumber ?? before?.no ?? ''),
    name: String(body?.headOfFamily ?? before?.name ?? ''),
    phone: String(body?.phone ?? before?.phone ?? ''),
    active: body?.status === undefined ? Boolean(before?.active ?? true) : body.status === 'Active',
  };
  const result = current.saveHouse(id, input);
  if (result.errors) throw new HttpErr(400, Object.values(result.errors).join(' '));
  savePreviewLedger(current);
  return houseDto(current.house(result.id));
}

const routes: Route[] = [
  {
    method: 'POST', pattern: /^\/api\/v1\/auth\/login$/,
    handle: () => ({ ok: true, data: { token: `demo-token-${Date.now().toString(36)}`, user: { id: 'u-1', username: 'admin', fullName: 'RT Administrator (Demo)', role: 'admin' } } }),
  },
  { method: 'GET', pattern: /^\/api\/v1\/auth\/registration$/, handle: () => ({ ok: true, data: { open: false } }) },
  { method: 'POST', pattern: /^\/api\/v1\/auth\/register$/, handle: () => { throw new HttpErr(403, 'Pendaftaran segera dibuka'); } },
  { method: 'POST', pattern: /^\/api\/v1\/auth\/forgot-password$/, handle: () => ({ ok: true, data: { message: 'Cek email Anda untuk membuat password.' } }) },
  { method: 'POST', pattern: /^\/api\/v1\/auth\/(?:password-link|set-password)$/, handle: () => { throw new HttpErr(400, 'Link tidak berlaku atau sudah dipakai'); } },
  {
    method: 'GET', pattern: /^\/api\/v1\/rt$/,
    handle: () => ({ ok: true, data: { id: 'demo-rt', name: ledger().rt.name, username: 'admin' } }),
  },
  {
    method: 'PUT', pattern: /^\/api\/v1\/rt$/,
    handle: (_params, body) => {
      const current = ledger();
      const name = typeof (body as { name?: unknown } | undefined)?.name === 'string' ? String((body as { name: string }).name).trim() : '';
      if (!name || name.length > 100 || /[\u0000-\u001f\u007f]|:\/\/|www\./i.test(name)) throw new HttpErr(400, 'Nama RT tidak valid.');
      current.rt.name = name;
      savePreviewLedger(current);
      return { ok: true, data: { id: 'demo-rt', name, username: 'admin' } };
    },
  },
  { method: 'POST', pattern: /^\/api\/v1\/account\/email$/, handle: () => { throw new HttpErr(400, 'Ganti email tidak tersedia di mode demo.'); } },
  { method: 'GET', pattern: /^\/api\/v1\/households$/, handle: () => ({ ok: true, data: ledger().houses.map(houseDto) }) },
  {
    method: 'POST', pattern: /^\/api\/v1\/households$/,
    handle: (_params, body) => ({ ok: true, data: saveHouse(ledger(), undefined, body) }),
  },
  {
    method: 'PUT', pattern: /^\/api\/v1\/households\/(.+)$/,
    handle: (params, body) => {
      const current = ledger();
      if (!current.house(params[1]!)) throw new HttpErr(404, 'Warga tidak ditemukan');
      return { ok: true, data: saveHouse(current, params[1]!, body) };
    },
  },
  {
    method: 'DELETE', pattern: /^\/api\/v1\/households\/(.+)$/,
    handle: (params) => {
      const current = ledger();
      try {
        if (!current.deleteHouse(params[1]!)) throw new HttpErr(404, 'Warga tidak ditemukan');
        savePreviewLedger(current);
        return { ok: true, data: null };
      } catch (error) {
        if (error instanceof HttpErr) throw error;
        throw new HttpErr(409, (error as Error).message);
      }
    },
  },
  {
    method: 'POST', pattern: /^\/api\/v1\/billing\/initialize$/,
    handle: (_params, body) => {
      const current = ledger();
      const period = (body as { period?: string } | undefined)?.period ?? '';
      try {
        const created = current.createPeriod(period);
        savePreviewLedger(current);
        return { ok: true, data: { periodMonth: period, created, skipped: 0 } };
      } catch (error) { throw new HttpErr(409, (error as Error).message); }
    },
  },
  {
    method: 'DELETE', pattern: /^\/api\/v1\/billing\/reset\/(.+)$/,
    handle: (params) => {
      const current = ledger();
      const period = params[1]!;
      const deleted = current.bills.filter((item: any) => item.p === period).length;
      try {
        current.undoPeriod(period);
        savePreviewLedger(current);
        return { ok: true, data: { deleted, periodMonth: period } };
      } catch (error) { throw new HttpErr(400, (error as Error).message); }
    },
  },
  {
    method: 'PUT', pattern: /^\/api\/v1\/billing\/meter\/(.+)$/,
    handle: (params, body) => {
      const current = ledger();
      const input = body as { initialMeter?: number; finalMeter?: number };
      try {
        const item = current.saveMeter(params[1]!, Number(input.initialMeter), Number(input.finalMeter));
        savePreviewLedger(current);
        return { ok: true, data: recordDto(item, current) };
      } catch (error) { throw new HttpErr(400, (error as Error).message); }
    },
  },
  {
    method: 'PUT', pattern: /^\/api\/v1\/billing\/pay\/(.+)$/,
    handle: (params) => {
      const current = ledger();
      const item = current.bills.find((entry: any) => entry.id === params[1]);
      if (!item) throw new HttpErr(404, 'Tagihan tidak ditemukan');
      try {
        const left = current.left(item);
        if (left === 0 && recordStatus(item, current) === 'Paid') return { ok: true, data: recordDto(item, current) };
        if (left === null || left <= 0) throw new Error('Tagihan ini tidak bisa dibayar.');
        current.pay(item.h, [{ id: item.id, amount: left, left }], `api:${item.id}`);
        savePreviewLedger(current);
        return { ok: true, data: recordDto(item, current) };
      } catch (error) { throw new HttpErr(400, (error as Error).message); }
    },
  },
  {
    method: 'GET', pattern: /^\/api\/v1\/billing\/records$/,
    handle: (_params, _body, query) => {
      const current = ledger();
      return { ok: true, data: current.bills.filter((item: any) => !query.period || item.p === query.period).map((item: any) => recordDto(item, current)) };
    },
  },
  {
    method: 'GET', pattern: /^\/api\/v1\/bill-types$/,
    handle: () => ({ ok: true, data: ledger().dues.map(dueDto) }),
  },
  {
    method: 'POST', pattern: /^\/api\/v1\/bill-types$/,
    handle: (_params, body) => {
      const current = ledger();
      const input = (body ?? {}) as { name?: string; chargeType?: 'Flat' | 'Variable'; ratePerUnit?: number | string; unit?: string | null; isActive?: boolean };
      const rate = Number(input.ratePerUnit);
      const result = current.saveDue(undefined, { name: input.name ?? '', rate: formattedRate(rate), active: input.isActive ?? true, unit: input.chargeType === 'Variable' ? input.unit || 'm³' : undefined }) as { errors?: Record<string, string> };
      if (result.errors) {
        const message = Object.values(result.errors).join(' ');
        throw new HttpErr(message.includes('sudah ada') ? 409 : 400, message);
      }
      savePreviewLedger(current);
      return { ok: true, data: dueDto(current.dues.at(-1)) };
    },
  },
  {
    method: 'PUT', pattern: /^\/api\/v1\/bill-types\/(.+)$/,
    handle: (params, body) => {
      const current = ledger();
      const due = current.dues.find((item: any) => item.id === params[1]);
      if (!due) throw new HttpErr(404, 'Jenis iuran tidak ditemukan');
      const input = body as { ratePerUnit?: number | string; isActive?: boolean };
      const result = current.saveDue(due.id, { name: due.name, rate: formattedRate(Number(input.ratePerUnit ?? due.rate)), active: input.isActive ?? due.active, unit: due.unit });
      if (result.errors) throw new HttpErr(400, Object.values(result.errors).join(' '));
      savePreviewLedger(current);
      return { ok: true, data: dueDto(due) };
    },
  },
  {
    method: 'GET', pattern: /^\/api\/v1\/dashboard$/,
    handle: (_params, _body, query) => {
      const current = ledger();
      const period = query.period || current.period;
      const records = current.bills.filter((item: any) => item.p === period);
      const totals = current.totals(period);
      const paidCount = records.filter((item: any) => recordStatus(item, current) === 'Paid').length;
      const overdueCount = records.filter((item: any) => recordStatus(item, current) === 'Overdue').length;
      return { ok: true, data: {
        period,
        totalBilled: totals.billed,
        totalCollected: totals.got,
        totalArrears: totals.left,
        collectionRate: totals.billed ? (totals.got / totals.billed) * 100 : 0,
        paidCount,
        pendingCount: records.length - paidCount - overdueCount,
        overdueCount,
        totalCount: records.length,
      } };
    },
  },
  { method: 'GET', pattern: /^\/api\/v1\/dashboard\/periods$/, handle: () => ({ ok: true, data: [...ledger().periods] }) },
];

class HttpErr extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function paramsFromUrl(url: string): { path: string; query: Record<string, string> } {
  const [path, qs = ''] = url.split('?');
  const query: Record<string, string> = {};
  new URLSearchParams(qs).forEach((value, key) => { query[key] = value; });
  return { path: path ?? url, query };
}

export const demoAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
  await new Promise((resolve) => setTimeout(resolve, 80 + Math.random() * 120));
  const method = (config.method ?? 'get').toUpperCase();
  const { path, query } = paramsFromUrl(config.url ?? '');
  if (config.params) for (const [key, value] of Object.entries(config.params)) query[key] = String(value);
  let body: unknown;
  if (config.data) {
    try { body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data; }
    catch { body = config.data; }
  }

  for (const route of routes) {
    if (route.method !== method) continue;
    const match = path.match(route.pattern);
    if (!match) continue;
    try {
      const data = route.handle(match[1] ? { 1: match[1] } : {}, body, query);
      return { data, status: 200, statusText: 'OK', headers: {}, config };
    } catch (error) {
      if (error instanceof HttpErr) {
        const response: AxiosResponse = { data: { ok: false, error: error.message }, status: error.status, statusText: error.message, headers: {}, config };
        throw new AxiosError(error.message, String(error.status), config, undefined, response);
      }
      throw error;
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
