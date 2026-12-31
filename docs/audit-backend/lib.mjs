import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { copyFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
const require = createRequire(import.meta.url);
export const { PrismaClient } = require('@prisma/client');
const jwt = require('jsonwebtoken');
export const SECRET = 'audit-secret-hanya-untuk-uji-lokal';
export const OUT = process.env.OUT;

export function freshDb(name) {
  const file = `${OUT}/${name}.db`;
  copyFileSync(`${OUT}/template.db`, file);
  const db = new PrismaClient({ datasources: { db: { url: `file:${file}` } } });
  const sql = new DatabaseSync(file, { timeout: 20000 });
  return { file, db, sql };
}

export async function startServers(file, n, { suffix = process.env.DB_SUFFIX ?? '', cpus = '' } = {}) {
  return Promise.all(Array.from({ length: n }, () => new Promise((resolve, reject) => {
    const cmd = [process.execPath, '--no-warnings', '--import', 'tsx', 'server.mjs'];
    if (cpus) cmd.unshift('taskset', '-c', cpus);
    const proc = spawn(cmd[0], cmd.slice(1), {
      env: { PATH: process.env.PATH, NODE_ENV: 'test', DATABASE_URL: `file:${file}${suffix}`, JWT_SECRET: SECRET, CHECKPOINT_DISABLE: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    process.on('exit', () => proc.kill());
    let err = '';
    proc.stderr.on('data', (d) => { err += d; });
    proc.stdout.on('data', (d) => {
      const m = /PORT=(\d+)/.exec(d);
      if (m) resolve({ proc, url: `http://127.0.0.1:${m[1]}`, stderr: () => err });
    });
    proc.on('exit', (c) => reject(new Error(`server exit ${c} ${err}`)));
  })));
}

export async function call(url, method, path, { token, body, raw, headers = {} } = {}) {
  const h = { ...headers };
  if (token) h.authorization = `Bearer ${token}`;
  if (body !== undefined || raw !== undefined) h['content-type'] = 'application/json';
  try {
    const res = await fetch(url + path, { method, headers: h, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, text };
  } catch (e) {
    return { status: 0, json: null, text: String(e.cause?.code ?? e) };
  }
}

export const token = (user, extra = {}, secret = SECRET) => jwt.sign(
  { userId: user.id, username: user.username, role: user.role, sessionVersion: user.sessionVersion, ...extra },
  secret, extra.exp ? {} : { expiresIn: '1h' });

let seq = 0;
export async function makeRt(db, { households = 3, rate = '50000', variableRate = '4000' } = {}) {
  const tag = `T${++seq}x`;
  const rt = await db.rt.create({ data: { name: `RT ${tag}` } });
  const user = (role) => db.user.create({ data: { rtId: rt.id, username: `${role}-${tag}`, role, passwordHash: 'x', fullName: `${role} ${tag}` } });
  const admin = await user('admin');
  const flat = await db.billType.create({ data: { rtId: rt.id, name: `Keamanan ${tag}`, chargeType: 'Flat', ratePerUnit: rate } });
  const pdam = await db.billType.create({ data: { rtId: rt.id, name: `PDAM ${tag}`, chargeType: 'Variable', ratePerUnit: variableRate, unit: 'm3' } });
  await db.household.createMany({ data: Array.from({ length: households }, (_, i) => ({ rtId: rt.id, houseNumber: `${tag}-${i + 1}`, headOfFamily: `Warga ${tag} ${i + 1}` })) });
  const houses = await db.household.findMany({ where: { rtId: rt.id }, orderBy: { createdAt: 'asc' } });
  return { tag, rt, admin, flat, pdam, houses, user, token: token(admin) };
}

export async function bills(db, rtId, period, type) {
  return db.billRecord.findMany({ where: { rtId, periodMonth: period, ...(type ? { chargeTypeSnapshot: type } : {}) }, orderBy: { id: 'asc' } });
}

// Invarian buku besar, dibaca langsung dari SQLite.
export function ledgerViolations(sql) {
  const bad = [];
  const events = sql.prepare('SELECT billRecordId b, rtId, type, amount, paidAt FROM PaymentEvent ORDER BY rowid').all();
  const by = new Map();
  for (const e of events) (by.get(e.b) ?? by.set(e.b, []).get(e.b)).push(e);
  for (const r of sql.prepare('SELECT id, rtId, paymentStat, totalAmount, paidAt FROM BillRecord').all()) {
    const ev = by.get(r.id) ?? [];
    ev.forEach((e, i) => {
      if (e.type !== (i % 2 ? 'Voided' : 'Paid')) bad.push(`urutan ${r.id} #${i} ${e.type}`);
      if (e.rtId !== r.rtId) bad.push(`rt ${r.id}`);
      if (i % 2 && e.amount !== ev[i - 1].amount) bad.push(`void != bayar ${r.id}`);
    });
    const last = ev.at(-1);
    if ((r.paymentStat === 'Paid') !== (last?.type === 'Paid')) bad.push(`status ${r.id} ${r.paymentStat} vs ${last?.type}`);
    if (r.paymentStat === 'Paid' && last && (last.amount !== r.totalAmount || last.paidAt !== r.paidAt)) bad.push(`nominal/waktu ${r.id} ${r.totalAmount} vs ${last.amount}`);
  }
  return bad;
}

export const tally = (responses) => responses.reduce((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Paralel dengan batas, supaya uji integritas tidak tenggelam dalam 503 (lihat load.mjs).
export async function pool(items, limit, fn) {
  const out = []; let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); } }));
  return out;
}
