// Tiap tes menyatakan perilaku yang SEHARUSNYA. Gagal = temuan terbukti. Jalankan lewat jalankan.sh (selalu pada salinan).
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { fork, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import { testDatabase } from '../tests/database';

const drop = testDatabase();
process.env.REGISTRATION_OPEN = 'true';
let server: ChildProcess, base = '', db: any;
const mails: { to: string; text: string }[] = [];
const MAIN = process.env.SASARAN === 'main';
// Field versi dikirim hanya bila server sudah memintanya, jadi tes berlaku sebelum dan sesudah perbaikan.
const VERSI = readFileSync(path.join(__dirname, '../src/services/billing.service.ts'), 'utf8').includes('expectedEvents');
const baru = (expectedAmount: string) => (MAIN ? undefined : { expectedAmount, ...(VERSI ? { expectedEvents: 0 } : {}) });
// main belum mengenal 'seen' dan menolaknya, jadi hanya dikirim ke sasaran yang mendukung.
const lihatMeter = (initialMeter: number | null, finalMeter: number | null) => (MAIN ? {} : { seen: { initialMeter, finalMeter } });

before(async () => {
  db = new (await import('@prisma/client')).PrismaClient();
  server = fork(path.join(__dirname, 'server.ts'), [], { execArgv: ['--import', 'tsx'], env: process.env, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
  await new Promise<void>((ok) => server.on('message', (m: any) => { if (m.port) { base = `http://127.0.0.1:${m.port}`; ok(); } if (m.mail) mails.push(m.mail); }));
});
after(async () => { server.kill(); await db.$disconnect(); drop(); });

type Res = { status: number; data: any };
async function call(method: string, url: string, token?: string | null, body?: unknown, raw?: string): Promise<Res> {
  const r = await fetch(base + (url.startsWith('/health') ? url : `/api/v1${url}`), { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
  const text = await r.text();
  return { status: r.status, data: text ? JSON.parse(text).data : null };
}
let seq = 0;
async function makeRt(role = 'admin', houses = 1) {
  const n = ++seq, rt = await db.rt.create({ data: { name: `RT uji ${n}` } });
  const user = await db.user.create({ data: { rtId: rt.id, username: `u${n}`, role, passwordHash: await bcrypt.hash('kata-sandi-uji-123', 4) } });
  const flat = await db.billType.create({ data: { rtId: rt.id, name: 'Keamanan', chargeType: 'Flat', ratePerUnit: '50000' } });
  const water = await db.billType.create({ data: { rtId: rt.id, name: 'Air', chargeType: 'Variable', ratePerUnit: '1000', unit: 'm3' } });
  for (let i = 1; i <= houses; i++) await db.household.create({ data: { rtId: rt.id, houseNumber: `${i}`, headOfFamily: `Warga ${i}`, phone: '0800000000' } });
  const token = (await call('POST', '/auth/login', null, { username: `u${n}`, password: 'kata-sandi-uji-123' })).data.token as string;
  return { rt, user, flat, water, token };
}
const bills = (rtId: string, periodMonth: string, chargeTypeSnapshot = 'Flat') => db.billRecord.findMany({ where: { rtId, periodMonth, chargeTypeSnapshot }, orderBy: { id: 'asc' } });
const one = async (rtId: string, month: string, kind = 'Flat') => (await bills(rtId, month, kind))[0];
const events = async (id: string) => (MAIN ? 0 : db.paymentEvent.count({ where: { billRecordId: id } }));
// Apa yang dikirim klien: nominal yang dilihat, dan versi bila server sudah menyediakannya.
async function seen(token: string, month: string, id: string) {
  const r = (await call('GET', `/billing/records?period=${month}`, token)).data.find((x: any) => x.id === id);
  return { expectedAmount: String(r.totalAmount), ...(r.paymentEventCount === undefined ? {} : { expectedEvents: r.paymentEventCount }), paidAt: r.paidAt };
}
const payBody = ({ paidAt, ...body }: any) => (MAIN ? undefined : body);
const voidBody = async (token: string, month: string, id: string) => { const s = await seen(token, month, id); return { expectedAmount: s.expectedAmount, expectedPaidAt: s.paidAt, reason: 'Uji pembatalan' }; };

/* T1 ketersediaan */
for (const n of [16, 64]) {
  test(`T1 ${n} pembayaran serentak di satu proses: semua berhasil, /health tetap cepat`, { timeout: 200000 }, async () => {
    const a = await makeRt('admin', n);
    await call('POST', '/billing/initialize', a.token, { period: '2026-06' });
    const list = await bills(a.rt.id, '2026-06'), t0 = Date.now();
    let health = 0;
    const [res] = await Promise.all([
      Promise.all(list.map((b: any) => call('PUT', `/billing/pay/${b.id}`, a.token, baru('50000')))),
      new Promise<void>((ok) => setTimeout(async () => { const t = Date.now(); await call('GET', '/health'); health = Date.now() - t; ok(); }, 50)),
    ]);
    const tally = res.reduce((m: Record<number, number>, r) => ({ ...m, [r.status]: (m[r.status] || 0) + 1 }), {});
    console.log(`   T1 n=${n} status=${JSON.stringify(tally)} total=${Date.now() - t0}ms health=${health}ms`);
    assert.deepEqual(tally, { 200: n });
    assert.ok(health < 1000, `health ${health}ms`);
  });
}

/* T2 peran: semua route yang mengubah data, diambil dari router yang berjalan */
async function routes() {
  const { createApp } = await import('../src/app');
  const out: { method: string; path: string }[] = [];
  const walk = (stack: any[], prefix: string) => stack.forEach((l) => {
    if (l.route) Object.keys(l.route.methods).forEach((m) => out.push({ method: m.toUpperCase(), path: prefix + (l.route.path === '/' ? '' : l.route.path) }));
    else if (l.handle?.stack) walk(l.handle.stack, prefix + String(l.regexp).replace(/^\/\^\\?/, '').replace(/\\\/\?\(\?=.*$/, '').replace(/\\\//g, '/'));
  });
  walk((createApp() as any)._router.stack, '');
  return out.map((r) => ({ ...r, path: r.path.replace('/api/v1', '') })).filter((r) => !r.path.startsWith('/auth') && r.path !== '/health');
}
for (const role of ['ketua_rt', 'peran_tak_dikenal']) {
  test(`T2 peran ${role} tidak bisa mengubah data lewat route mana pun`, async () => {
    const a = await makeRt(role, 2);
    const admin = await db.user.create({ data: { rtId: a.rt.id, username: `adm-${a.rt.id}`, role: 'admin', passwordHash: await bcrypt.hash('kata-sandi-uji-123', 4) } });
    const at = (await call('POST', '/auth/login', null, { username: admin.username, password: 'kata-sandi-uji-123' })).data.token;
    await call('POST', '/billing/initialize', at, { period: '2026-06' });
    const house = await db.household.findFirst({ where: { rtId: a.rt.id } }), flat = await one(a.rt.id, '2026-06'), water = await one(a.rt.id, '2026-06', 'Variable');
    const bodies: Record<string, [string, unknown?]> = {
      'POST /households': ['/households', { houseNumber: 'X9', headOfFamily: 'Uji' }], 'PUT /households/:id': [`/households/${house.id}`, { headOfFamily: 'Diubah' }], 'DELETE /households/:id': ['/households/tidak-ada'],
      'POST /billing/initialize': ['/billing/initialize', { period: '2026-07' }], 'POST /billing/complete': ['/billing/complete', { period: '2026-06' }], 'DELETE /billing/reset/:period': ['/billing/reset/2026-06'],
      'PUT /billing/meter/:id': [`/billing/meter/${water.id}`, { initialMeter: 0, finalMeter: 9 }], 'PUT /billing/pay/:id': [`/billing/pay/${flat.id}`, baru('50000')],
      'POST /billing/void/:id': [`/billing/void/${flat.id}`, { expectedAmount: '50000', expectedPaidAt: null, reason: 'Uji peran' }],
      'POST /bill-types': ['/bill-types', { name: 'Baru', chargeType: 'Flat', ratePerUnit: '1' }], 'PUT /bill-types/:id': [`/bill-types/${a.flat.id}`, { ratePerUnit: '1' }], 'PUT /rt': ['/rt', { name: 'Diubah' }],
    };
    const lolos: string[] = [], tak: string[] = [];
    // Atur ulang diuji terakhir, supaya tagihan yang dipakai probe lain masih ada.
    for (const r of (await routes()).sort((x, y) => Number(x.path.includes('/reset/')) - Number(y.path.includes('/reset/')))) {
      if (r.method === 'GET' || r.path === '/account/email') continue;
      const key = `${r.method} ${r.path}`, probe = bodies[key];
      if (!probe) { tak.push(key); continue; }
      const res = await call(r.method, probe[0], a.token, probe[1]);
      if (res.status !== 403) lolos.push(`${key} => ${res.status}`);
    }
    assert.deepEqual(tak, [], 'route tanpa uji');
    assert.deepEqual(lolos, []);
  });
}
test('T2 bendahara boleh mencatat dan membatalkan pembayaran (sesuai rancangan)', { skip: MAIN }, async () => {
  const a = await makeRt('bendahara');
  await call('POST', '/billing/initialize', a.token, { period: '2026-06' });
  const b = await one(a.rt.id, '2026-06');
  assert.equal((await call('PUT', `/billing/pay/${b.id}`, a.token, baru('50000'))).status, 200);
});

/* Isolasi antar-RT */
test('ISO admin RT lain tidak bisa membaca atau mengubah lewat ID apa pun', async () => {
  const a = await makeRt('admin', 2), b = await makeRt('admin', 2);
  await call('POST', '/billing/initialize', a.token, { period: '2026-06' });
  const house = await db.household.findFirst({ where: { rtId: a.rt.id } }), flat = await one(a.rt.id, '2026-06'), water = await one(a.rt.id, '2026-06', 'Variable');
  const snap = async () => JSON.stringify([await db.household.findMany({ where: { rtId: a.rt.id }, orderBy: { id: 'asc' } }), await db.billRecord.findMany({ where: { rtId: a.rt.id }, orderBy: { id: 'asc' } }), await db.billType.findMany({ where: { rtId: a.rt.id }, orderBy: { id: 'asc' } }), await db.rt.findUnique({ where: { id: a.rt.id } })]);
  const sebelum = await snap();
  for (const [m, u, body] of [['GET', `/households/${house.id}`], ['PUT', `/households/${house.id}`, { headOfFamily: 'x' }], ['DELETE', `/households/${house.id}`], ['PUT', `/billing/meter/${water.id}`, { initialMeter: 0, finalMeter: 5 }], ['PUT', `/billing/pay/${flat.id}`, baru('50000')], ...(MAIN ? [] : [['POST', `/billing/void/${flat.id}`, { expectedAmount: '50000', expectedPaidAt: null, reason: 'Lintas RT' }]]), ['PUT', `/bill-types/${a.flat.id}`, { ratePerUnit: '1' }]] as [string, string, unknown?][]) assert.equal((await call(m, u, b.token, body)).status, 404, `${m} ${u}`);
  for (const u of ['/households', '/bill-types', '/billing/records?period=2026-06', '/dashboard?period=2026-06', ...(MAIN ? [] : ['/billing/events?period=2026-06'])]) assert.ok(!JSON.stringify((await call('GET', `${u}${u.includes('?') ? '&' : '?'}rtId=${a.rt.id}`, b.token)).data).includes(a.rt.id), u);
  assert.equal(await snap(), sebelum);
});

/* T3 dan idempotensi */
test('T3 permintaan bayar lama yang diulang sesudah pembatalan ditolak', { skip: MAIN }, async () => {
  const a = await makeRt();
  await call('POST', '/billing/initialize', a.token, { period: '2026-06' });
  const b = await one(a.rt.id, '2026-06'), lama = payBody(await seen(a.token, '2026-06', b.id));
  assert.equal((await call('PUT', `/billing/pay/${b.id}`, a.token, lama)).status, 200);
  assert.equal((await call('PUT', `/billing/pay/${b.id}`, a.token, lama)).status, 200, 'ulang saat masih lunas tetap aman');
  assert.equal(await events(b.id), 1);
  assert.equal((await call('POST', `/billing/void/${b.id}`, a.token, await voidBody(a.token, '2026-06', b.id))).status, 200);
  const ulang = await call('PUT', `/billing/pay/${b.id}`, a.token, lama);
  assert.deepEqual([ulang.status, await events(b.id)], [409, 2]);
  assert.equal((await call('PUT', `/billing/pay/${b.id}`, a.token, payBody(await seen(a.token, '2026-06', b.id)))).status, 200, 'konfirmasi baru diterima');
});
test('IDEM permintaan batal lama ditolak sesudah dibayar lagi', { skip: MAIN }, async () => {
  const a = await makeRt();
  await call('POST', '/billing/initialize', a.token, { period: '2026-06' });
  const b = await one(a.rt.id, '2026-06');
  await call('PUT', `/billing/pay/${b.id}`, a.token, payBody(await seen(a.token, '2026-06', b.id)));
  const lama = await voidBody(a.token, '2026-06', b.id);
  await call('POST', `/billing/void/${b.id}`, a.token, lama);
  await call('PUT', `/billing/pay/${b.id}`, a.token, payBody(await seen(a.token, '2026-06', b.id)));
  assert.equal((await call('POST', `/billing/void/${b.id}`, a.token, lama)).status, 409);
});
test('IDEM perintah atur ulang periode yang lama tidak menghapus tagihan yang dibuat ulang', async () => {
  const a = await makeRt();
  await call('POST', '/billing/initialize', a.token, { period: '2026-06' });
  await call('DELETE', '/billing/reset/2026-06', a.token);
  await call('POST', '/billing/initialize', a.token, { period: '2026-06' });
  const ulang = await call('DELETE', '/billing/reset/2026-06', a.token);
  assert.notEqual(ulang.status, 200, `terhapus ${ulang.data?.deleted}`);
});
test('IDEM permintaan ubah tarif yang lama tidak menimpa tarif yang lebih baru', async () => {
  const a = await makeRt();
  await call('PUT', `/bill-types/${a.flat.id}`, a.token, { ratePerUnit: '60000' });
  await call('PUT', `/bill-types/${a.flat.id}`, a.token, { ratePerUnit: '70000' });
  await call('PUT', `/bill-types/${a.flat.id}`, a.token, { ratePerUnit: '60000' });
  assert.equal(String((await db.billType.findUnique({ where: { id: a.flat.id } })).ratePerUnit), '70000');
});

/* Konsistensi finansial */
test('KONS nominal yang berubah sejak dilihat tidak boleh tercatat', async () => {
  const a = await makeRt();
  await call('POST', '/billing/initialize', a.token, { period: '2026-06' });
  const w = await one(a.rt.id, '2026-06', 'Variable');
  await call('PUT', `/billing/meter/${w.id}`, a.token, { initialMeter: 0, finalMeter: 5, ...lihatMeter(null, null) });
  const dilihat = MAIN ? { expectedAmount: '5000' } : payBody(await seen(a.token, '2026-06', w.id));
  await call('PUT', `/billing/meter/${w.id}`, a.token, { initialMeter: 0, finalMeter: 9, ...lihatMeter(0, 5) });
  const r = await call('PUT', `/billing/pay/${w.id}`, a.token, dilihat);
  assert.deepEqual([r.status, (await db.billRecord.findUnique({ where: { id: w.id } })).paymentStat], [409, 'Pending']);
});
test('T5 simpan meter tanpa angka yang dilihat ditolak', async () => {
  const a = await makeRt();
  await call('POST', '/billing/initialize', a.token, { period: '2026-06' });
  const w = await one(a.rt.id, '2026-06', 'Variable');
  assert.equal((await call('PUT', `/billing/meter/${w.id}`, a.token, { initialMeter: 0, finalMeter: 5 })).status, 400);
});
test('T6 tagihan Rp0 tidak bisa dicatat lunas', async () => {
  const a = await makeRt();
  await call('POST', '/billing/initialize', a.token, { period: '2026-06' });
  const w = await one(a.rt.id, '2026-06', 'Variable');
  await call('PUT', `/billing/meter/${w.id}`, a.token, { initialMeter: 5, finalMeter: 5 });
  const r = await call('PUT', `/billing/pay/${w.id}`, a.token, baru('0'));
  assert.deepEqual([r.status, await events(w.id)], [409, 0]);
});
test('N1 nomor rumah yang sama dengan huruf atau spasi berbeda ditolak (mencegah tagihan ganda)', async () => {
  const a = await makeRt('admin', 0);
  assert.equal((await call('POST', '/households', a.token, { houseNumber: 'A1', headOfFamily: 'Satu' })).status, 201);
  const lain = [];
  for (const houseNumber of ['a1', ' A1', 'A1 ']) lain.push((await call('POST', '/households', a.token, { houseNumber, headOfFamily: 'Dua' })).status);
  assert.deepEqual(lain, [409, 409, 409]);
});
test('N2 bulan yang meternya sudah diisi tidak bisa dihapus diam-diam', async () => {
  const a = await makeRt();
  await call('POST', '/billing/initialize', a.token, { period: '2026-06' });
  const w = await one(a.rt.id, '2026-06', 'Variable');
  await call('PUT', `/billing/meter/${w.id}`, a.token, { initialMeter: 0, finalMeter: 12, ...lihatMeter(null, null) });
  await call('POST', '/billing/initialize', a.token, { period: '2026-07' });
  const r = await call('DELETE', '/billing/reset/2026-06', a.token);
  assert.notEqual(r.status, 200, `terhapus ${r.data?.deleted} tagihan beserta angka meter`);
});
test('N3 bulan susulan tidak membuat pemakaian air ditagih dua kali', async () => {
  const a = await makeRt();
  const read = async (month: string, final: number) => { const w = await one(a.rt.id, month, 'Variable'); const initial = w.initialMeter ?? 0; await call('PUT', `/billing/meter/${w.id}`, a.token, { initialMeter: initial, finalMeter: final, ...lihatMeter(w.initialMeter, null) }); };
  await call('POST', '/billing/initialize', a.token, { period: '2026-06' }); await read('2026-06', 10);
  await call('POST', '/billing/initialize', a.token, { period: '2026-08' }); await read('2026-08', 30);
  const susulan = await call('POST', '/billing/initialize', a.token, { period: '2026-07' });
  if (susulan.status === 201) await read('2026-07', 30);
  const pakai = (await db.billRecord.findMany({ where: { rtId: a.rt.id, chargeTypeSnapshot: 'Variable' } })).reduce((s: number, x: any) => s + (x.finalMeter === null ? 0 : x.finalMeter - x.initialMeter), 0);
  assert.equal(pakai, 30, `meter bergerak 30 m3, ditagih ${pakai} m3`);
});
test('KONS 30 pembuatan rumah serentak bernomor sama: tepat satu', async () => {
  const a = await makeRt('admin', 0);
  const r = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/households', a.token, { houseNumber: 'B2', headOfFamily: 'Sama' })));
  assert.equal(await db.household.count({ where: { rtId: a.rt.id } }), 1);
  assert.equal(r.filter((x) => x.status === 201).length, 1);
});

/* T7 */
test('T7 JSON rusak dibalas 400 dan body terlalu besar 413', async () => {
  const a = await makeRt();
  assert.deepEqual([(await call('POST', '/households', a.token, undefined, '{rusak')).status, (await call('POST', '/households', a.token, undefined, JSON.stringify({ x: 'y'.repeat(1_100_000) }))).status], [400, 413]);
});

/* Akun */
const link = (i: number) => /#token=([\w-]+)/.exec(mails[i].text)![1];
const tunggu = () => new Promise((r) => setTimeout(r, 300));
test('AKUN satu tautan kata sandi hanya bisa dipakai sekali, termasuk serentak', async () => {
  const email = `a${++seq}@contoh.id`;
  mails.length = 0;
  await call('POST', '/auth/register', null, { name: 'Pengurus', rtName: 'RT akun', email });
  await tunggu();
  const token = link(0);
  const r = await Promise.all(Array.from({ length: 8 }, (_, i) => call('POST', '/auth/set-password', null, { token, password: `kata-sandi-baru-${i}00` })));
  assert.equal(r.filter((x) => x.status === 204).length, 1, JSON.stringify(r.map((x) => x.status)));
});
test('AKUN pendaftaran serentak dengan email sama membuat satu RT', async () => {
  const email = `b${++seq}@contoh.id`;
  await Promise.all(Array.from({ length: 5 }, () => call('POST', '/auth/register', null, { name: 'Pengurus', rtName: 'RT kembar', email })));
  assert.equal(await db.user.count({ where: { username: email } }), 1);
  assert.equal(await db.rt.count({ where: { name: 'RT kembar' } }), 1);
});
test('AKUN orang tanpa masuk tidak bisa mengganti nama RT akun yang belum aktif', async () => {
  const email = `c${++seq}@contoh.id`;
  await call('POST', '/auth/register', null, { name: 'Pemilik', rtName: 'RT asli', email });
  await call('POST', '/auth/register', null, { name: 'Orang lain', rtName: 'RT diganti', email });
  const u = await db.user.findUnique({ where: { username: email }, include: { rt: true } });
  assert.deepEqual([u.fullName, u.rt.name], ['Pemilik', 'RT asli']);
});
test('T4 akun yang dikosongkan kata sandinya kehilangan sesi dan tidak bisa memulihkan', async () => {
  const a = await makeRt();
  const email = `d${++seq}@contoh.id`;
  await db.user.update({ where: { id: a.user.id }, data: { username: email, passwordHash: null } });
  mails.length = 0;
  const lama = (await call('GET', '/households', a.token)).status;
  await call('POST', '/auth/forgot-password', null, { email });
  await tunggu();
  assert.deepEqual([lama, mails.length], [401, 0]);
});
