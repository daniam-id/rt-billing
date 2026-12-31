import { DatabaseSync } from 'node:sqlite';
import { freshDb, startServers, call, makeRt, bills, ledgerViolations, tally, sleep, pool } from './lib.mjs';

const { file, db, sql } = freshDb('concurrency');
let servers = await startServers(file, 4);
let requests = 0;
const api = (method, path, opts, i = Math.floor(Math.random() * servers.length)) => (requests++, call(servers[i % servers.length].url, method, path, opts));
const results = [];
function report(id, pass, detail) {
  const v = ledgerViolations(sql);
  results.push({ id, pass: pass && v.length === 0 });
  console.log(`[${pass && !v.length ? 'LULUS' : 'TEMUAN'}] ${id} :: ${JSON.stringify(detail)}${v.length ? ` :: PELANGGARAN ${v.length} ${v.slice(0, 3).join(' | ')}` : ''}`);
}
const pay = (t, b, amount = String(b.totalAmount), i) => api('PUT', `/api/v1/billing/pay/${b.id}`, { token: t, body: { expectedAmount: amount } }, i);
const voidReq = (t, b, amount, paidAt, i) => api('POST', `/api/v1/billing/void/${b.id}`, { token: t, body: { expectedAmount: amount, expectedPaidAt: paidAt, reason: 'uji audit' } }, i);
const meter = (t, b, initialMeter, finalMeter, seen, i) => api('PUT', `/api/v1/billing/meter/${b.id}`, { token: t, body: { initialMeter, finalMeter, ...(seen ? { seen } : {}) } }, i);
const init = (t, period) => api('POST', '/api/v1/billing/initialize', { token: t, body: { period } });
const events = (billId) => db.paymentEvent.findMany({ where: { billRecordId: billId } });
const jitter = async (fn) => { await sleep(Math.random() * 8); return fn(); };
const P = '2026-06';

async function scenario(id, fn) {
  try { await fn(); } catch (e) { report(id, false, { crash: String(e.stack).slice(0, 400) }); }
}

await scenario('C01 40 bayar serentak untuk 1 tagihan (x25)', async () => {
  const a = await makeRt(db, { households: 25 });
  await init(a.token, P);
  const all = []; let wrong = 0;
  for (const b of await bills(db, a.rt.id, P, 'Flat')) {
    const res = await Promise.all(Array.from({ length: 40 }, (_, i) => pay(a.token, b, undefined, i)));
    all.push(...res);
    if (res.filter((r) => r.json?.data?.alreadyPaid === false).length !== 1 || (await events(b.id)).length !== 1) wrong++;
  }
  report('C01 40 bayar serentak untuk 1 tagihan (x25)', wrong === 0, { status: tally(all), tagihanSalah: wrong });
});

await scenario('C02 bayar vs ubah meter (200 tagihan)', async () => {
  const a = await makeRt(db, { households: 200 });
  await init(a.token, P);
  const list = await bills(db, a.rt.id, P, 'Variable');
  for (const b of list) await meter(a.token, b, 0, 10);
  const c = { bayarMenang: 0, meterMenang: 0, lain: 0, nominalBeda: 0 };
  const all = [];
  await pool(list, 5, async (b) => {
    const [p, m] = await Promise.all([
      jitter(() => pay(a.token, b, '40000')),
      jitter(() => meter(a.token, b, 0, 25, { initialMeter: 0, finalMeter: 10 })),
    ]);
    all.push(p, m);
    const ev = await events(b.id);
    if (p.status === 200 && m.status === 409) c.bayarMenang++;
    else if (p.status === 409 && m.status === 200) c.meterMenang++;
    else c.lain++;
    if (ev.some((e) => String(e.amount) !== '40000')) c.nominalBeda++;
  });
  report('C02 bayar vs ubah meter (200 tagihan)', c.lain === 0 && c.nominalBeda === 0, { ...c, status: tally(all) });
});

await scenario('C03 bayar vs ubah tarif + buat periode vs ubah tarif', async () => {
  const a = await makeRt(db, { households: 100 });
  await init(a.token, P);
  const list = await bills(db, a.rt.id, P, 'Flat');
  const setRate = (r) => api('PUT', `/api/v1/bill-types/${a.flat.id}`, { token: a.token, body: { ratePerUnit: r } });
  const all = (await pool(list, 5, (b, i) => Promise.all([jitter(() => pay(a.token, b, '50000')), jitter(() => setRate(i % 2 ? '60000' : '70000'))]))).flat();
  const amounts = [...new Set((await db.paymentEvent.findMany({ where: { rtId: a.rt.id } })).map((e) => String(e.amount)))];
  const periods = ['2026-07', '2026-08', '2026-09', '2026-10'];
  await Promise.all([...periods.map((p) => init(a.token, p)), ...Array.from({ length: 6 }, (_, i) => jitter(() => setRate(String(80000 + i))))]);
  const mixed = [];
  for (const p of periods) {
    const rates = new Set((await bills(db, a.rt.id, p, 'Flat')).map((r) => String(r.ratePerUnitSnapshot)));
    if (rates.size !== 1) mixed.push({ p, rates: [...rates] });
  }
  report('C03 bayar vs ubah tarif + buat periode vs ubah tarif', amounts.join() === '50000' && !mixed.length, { nominalTercatat: amounts, periodeTarifCampur: mixed, status: tally(all) });
});

await scenario('C04 bayar vs batal pada tagihan lunas (150)', async () => {
  const a = await makeRt(db, { households: 150 });
  await init(a.token, P);
  const list = await bills(db, a.rt.id, P, 'Flat');
  const c = { akhirBelumLunas: 0, akhirLunasLagi: 0 }; const all = [];
  for (const b of list) await pay(a.token, b);
  await pool(list, 5, async (b) => {
    const paidAt = (await db.billRecord.findUnique({ where: { id: b.id } })).paidAt.toISOString();
    const [v, p] = await Promise.all([jitter(() => voidReq(a.token, b, '50000', paidAt)), jitter(() => pay(a.token, b))]);
    all.push(v, p);
    const r = await db.billRecord.findUnique({ where: { id: b.id } });
    c[r.paymentStat === 'Paid' ? 'akhirLunasLagi' : 'akhirBelumLunas']++;
  });
  report('C04 bayar vs batal pada tagihan lunas (150)', true, { ...c, status: tally(all), catatan: 'akhirLunasLagi = bayar diproses sesudah batal' });
});

await scenario('C05 40 pembatalan serentak (x20) + batal dengan paidAt lama', async () => {
  const a = await makeRt(db, { households: 20 });
  await init(a.token, P);
  let wrong = 0; const all = []; const stale = [];
  for (const b of await bills(db, a.rt.id, P, 'Flat')) {
    const first = (await pay(a.token, b)).json.data.paidAt;
    const res = await Promise.all(Array.from({ length: 40 }, (_, i) => voidReq(a.token, b, '50000', first, i)));
    all.push(...res);
    if (res.filter((r) => r.status === 200).length !== 1) wrong++;
    await sleep(3);
    await pay(a.token, b);
    stale.push(await voidReq(a.token, b, '50000', first));
  }
  report('C05 40 pembatalan serentak (x20) + batal dengan paidAt lama', wrong === 0 && stale.every((r) => r.status === 409), { status: tally(all), salah: wrong, batalUlangPaidAtLama: tally(stale) });
});

await scenario('C06 reset periode vs bayar (60 periode)', async () => {
  const c = { resetMenang: 0, bayarMenang: 0, lain: 0 }; const all = [];
  await pool(Array.from({ length: 60 }), 5, async () => {
    const a = await makeRt(db, { households: 2 });
    await init(a.token, P);
    const [b] = await bills(db, a.rt.id, P, 'Flat');
    const [d, p] = await Promise.all([jitter(() => api('DELETE', `/api/v1/billing/reset/${P}`, { token: a.token })), jitter(() => pay(a.token, b))]);
    all.push(d, p);
    const left = await db.billRecord.count({ where: { rtId: a.rt.id } });
    if (d.status === 200 && p.status === 404 && left === 0) c.resetMenang++;
    else if (d.status === 400 && p.status === 200 && left === 4) c.bayarMenang++;
    else c.lain++;
  });
  report('C06 reset periode vs bayar (60 periode)', c.lain === 0, { ...c, status: tally(all) });
});

await scenario('C07 12 initialize + 12 complete serentak', async () => {
  const a = await makeRt(db, { households: 20 });
  const i1 = await Promise.all(Array.from({ length: 12 }, () => init(a.token, P)));
  await db.household.create({ data: { rtId: a.rt.id, houseNumber: `${a.tag}-baru`, headOfFamily: 'Baru' } });
  const i2 = await Promise.all(Array.from({ length: 12 }, () => api('POST', '/api/v1/billing/complete', { token: a.token, body: { period: P } })));
  const n = await db.billRecord.count({ where: { rtId: a.rt.id } });
  report('C07 12 initialize + 12 complete serentak', n === 42 && i1.filter((r) => r.status === 201).length === 1, { initialize: tally(i1), complete: tally(i2), tagihan: n, harus: 42 });
});

await scenario('C08 permintaan bayar lama diulang sesudah pembatalan', async () => {
  const a = await makeRt(db, { households: 1 });
  await init(a.token, P);
  const [b] = await bills(db, a.rt.id, P, 'Flat');
  const request = () => pay(a.token, b, '50000', 0);
  const r1 = await request();
  const r2 = await request();
  const v = await voidReq(a.token, b, '50000', r1.json.data.paidAt);
  const r3 = await request(); // byte sama persis dengan r1
  const r = await db.billRecord.findUnique({ where: { id: b.id } });
  const ev = (await events(b.id)).map((e) => e.type);
  report('C08 permintaan bayar lama diulang sesudah pembatalan', r.paymentStat !== 'Paid', { bayar: r1.status, ulang: [r2.status, r2.json.data.alreadyPaid], batal: v.status, ulangSesudahBatal: [r3.status, r3.json?.data?.alreadyPaid], statusAkhir: r.paymentStat, riwayat: ev });
});

await scenario('C09 respons hilang lalu diulang (100 tagihan)', async () => {
  const a = await makeRt(db, { households: 100 });
  await init(a.token, P);
  const list = await bills(db, a.rt.id, P, 'Flat');
  let aborted = 0;
  await pool(list, 4, async (b) => {
    const ctl = new AbortController();
    const first = fetch(`${servers[0].url}/api/v1/billing/pay/${b.id}`, { method: 'PUT', signal: ctl.signal, headers: { authorization: `Bearer ${a.token}`, 'content-type': 'application/json' }, body: JSON.stringify({ expectedAmount: '50000' }) }).catch(() => { aborted++; });
    requests++;
    await sleep(Math.random() * 40);
    ctl.abort();
    await Promise.all([first, pay(a.token, b), pay(a.token, b)]);
  });
  const n = await db.paymentEvent.count({ where: { rtId: a.rt.id } });
  report('C09 respons hilang lalu diulang (100 tagihan)', n === 100, { permintaanDiputus: aborted, kejadianBayar: n, harus: 100 });
});

await scenario('C10 meter: 30 simpan serentak, dengan dan tanpa seen', async () => {
  const a = await makeRt(db, { households: 1 });
  await init(a.token, P);
  const [b] = await bills(db, a.rt.id, P, 'Variable');
  await meter(a.token, b, 0, 1);
  const withSeen = await Promise.all(Array.from({ length: 30 }, (_, i) => meter(a.token, b, 0, 10 + i, { initialMeter: 0, finalMeter: 1 }, i)));
  const without = await Promise.all(Array.from({ length: 30 }, (_, i) => meter(a.token, b, 0, 100 + i, undefined, i)));
  report('C10a meter dengan seen', withSeen.filter((r) => r.status === 200).length === 1, { status: tally(withSeen) });
  report('C10b meter tanpa seen (timpa diam-diam)', without.filter((r) => r.status === 200).length <= 1, { status: tally(without) });
});

await scenario('C11 nominal dan angka tidak wajar', async () => {
  const a = await makeRt(db, { households: 2 });
  await init(a.token, P);
  const [f] = await bills(db, a.rt.id, P, 'Flat');
  const [m] = await bills(db, a.rt.id, P, 'Variable');
  const rows = [];
  const probe = async (label, req) => { const r = await req; rows.push(`${label} => ${r.status}`); return r; };
  for (const v of ['-50000', '0', '1e3', '50.000', '50000.001', ' 50000', '999999999999999999999', '', 'NaN']) await probe(`bayar expected=${JSON.stringify(v)}`, pay(a.token, f, v));
  for (const v of [50000, -1, null]) await probe(`bayar expected(tipe)=${v}`, api('PUT', `/api/v1/billing/pay/${f.id}`, { token: a.token, body: { expectedAmount: v } }));
  await probe('bayar field tambahan amount', api('PUT', `/api/v1/billing/pay/${f.id}`, { token: a.token, body: { expectedAmount: '50000', amount: '1' } }));
  for (const v of ['-1', -1, '1000000000', 1e21, '0.001', 0.1 + 0.2, '1e3', 'abc']) await probe(`tarif=${JSON.stringify(v)}`, api('PUT', `/api/v1/bill-types/${a.flat.id}`, { token: a.token, body: { ratePerUnit: v } }));
  for (const [x, y] of [[-1, 5], [0, 1.5], [5, 4], [0, 2147483648], [0, 2147483647], [0, '5']]) await probe(`meter ${JSON.stringify([x, y])}`, meter(a.token, m, x, y));
  await probe('meter [5,5] (pemakaian 0)', meter(a.token, m, 5, 5));
  const z = await probe('bayar tagihan Rp0', pay(a.token, m, '0'));
  await probe('JSON rusak', api('PUT', `/api/v1/billing/pay/${f.id}`, { token: a.token, raw: '{"expectedAmount":' }));
  await probe('body 1,1 MB', api('PUT', `/api/v1/billing/pay/${f.id}`, { token: a.token, raw: JSON.stringify({ expectedAmount: 'x'.repeat(1_100_000) }) }));
  await probe('bayar expected="00050000.00"', pay(a.token, f, '00050000.00'));
  console.log('  C11 ' + rows.join('\n  C11 '));
  report('C11 tagihan Rp0 bisa dicatat lunas', z.status !== 200, { statusBayarRp0: z.status });
});

await scenario('C12 fuzz desimal: nominal dikonfirmasi = tersimpan (600)', async () => {
  const a = await makeRt(db, { households: 1 });
  await init(a.token, P);
  const [b] = await bills(db, a.rt.id, P, 'Variable');
  let ok = 0; const bad = []; let over = 0;
  for (let i = 0; i < 600; i++) {
    const cents = 1 + Math.floor(Math.random() * (i % 2 ? 5e6 : 99999999999));
    const usage = 1 + Math.floor(Math.random() * (i % 2 ? 100000 : 3));
    await db.billRecord.update({ where: { id: b.id }, data: { ratePerUnitSnapshot: (cents / 100).toFixed(2) } });
    const m = await meter(a.token, b, 0, usage);
    if (m.status === 400) { over++; continue; }
    const exact = BigInt(cents) * BigInt(usage);
    const want = `${exact / 100n}.${String(exact % 100n).padStart(2, '0')}`;
    const p = await pay(a.token, b, want);
    if (p.status !== 200) { bad.push({ cents, usage, status: p.status, server: m.json?.data?.totalAmount, want }); continue; }
    ok++;
    await voidReq(a.token, b, want, p.json.data.paidAt);
  }
  report('C12 fuzz desimal: nominal dikonfirmasi = tersimpan (600)', bad.length === 0, { lunas: ok, ditolakDiAtasBatas: over, beda: bad.length, contoh: bad.slice(0, 3) });
});

await scenario('C13 600 bayar tagihan berbeda, 8 serentak, 4 proses', async () => {
  const sets = [];
  for (let i = 0; i < 6; i++) { const a = await makeRt(db, { households: 100 }); await init(a.token, P); sets.push({ a, list: await bills(db, a.rt.id, P, 'Flat') }); }
  const t = Date.now();
  const res = await pool(sets.flatMap(({ a, list }) => list.map((b) => ({ a, b }))), 8, ({ a, b }) => pay(a.token, b));
  const n = await db.paymentEvent.count({ where: { rtId: { in: sets.map((s) => s.a.rt.id) } } });
  const okN = res.filter((r) => r.status === 200).length;
  report('C13 600 bayar tagihan berbeda, 8 serentak, 4 proses', n === okN && okN === 600, { status: tally(res), ok: okN, kejadian: n, ms: Date.now() - t });
});

await scenario('C14 kunci tulis dipegang proses lain 25 detik', async () => {
  const a = await makeRt(db, { households: 1 });
  await init(a.token, P);
  const [b] = await bills(db, a.rt.id, P, 'Flat');
  const other = new DatabaseSync(file);
  other.exec('BEGIN IMMEDIATE');
  const t = Date.now();
  const pending = pay(a.token, b);
  await sleep(25000);
  other.exec('ROLLBACK'); other.close();
  const r = await pending;
  await sleep(500);
  const n = (await events(b.id)).length;
  report('C14 kunci tulis dipegang proses lain 25 detik', r.status === 503 && n === 0, { status: r.status, body: r.text.slice(0, 120), ms: Date.now() - t, kejadian: n });
});

await scenario('C15 kill -9 semua server di tengah 500 bayar (8 serentak) (x5)', async () => {
  const rounds = []; let lost = 0;
  for (let k = 0; k < 5; k++) {
    const a = await makeRt(db, { households: 500 });
    await init(a.token, P);
    const list = await bills(db, a.rt.id, P, 'Flat');
    const flying = pool(list, 8, (b) => pay(a.token, b).then((r) => ({ b, r })));
    await sleep(150 + k * 250);
    for (const s of servers) { s.proc.removeAllListeners('exit'); s.proc.kill('SIGKILL'); }
    const res = await flying;
    const paid = new Set((await db.paymentEvent.findMany({ where: { rtId: a.rt.id } })).map((e) => e.billRecordId));
    lost += res.filter(({ b, r }) => r.status === 200 && !paid.has(b.id)).length;
    rounds.push({ ok: res.filter((x) => x.r.status === 200).length, putus: res.filter((x) => x.r.status === 0).length, tersimpan: paid.size });
    servers = await startServers(file, 4);
  }
  const integrity = sql.prepare('PRAGMA integrity_check').get().integrity_check;
  report('C15 kill -9 semua server di tengah 500 bayar (8 serentak) (x5)', lost === 0 && integrity === 'ok', { rounds, hilangPadahal200: lost, integrity });
});

await scenario('C16 riwayat append-only', async () => {
  const tries = [];
  for (const q of ['UPDATE PaymentEvent SET amount = 1', 'DELETE FROM PaymentEvent', 'INSERT OR REPLACE INTO PaymentEvent SELECT * FROM PaymentEvent LIMIT 1']) {
    try { sql.exec(q); tries.push('LOLOS'); } catch (e) { tries.push(e.message); }
  }
  report('C16 riwayat append-only', !tries.includes('LOLOS'), tries);
});

console.log('journal_mode', sql.prepare('PRAGMA journal_mode').get().journal_mode);
const errs = servers.map((s) => s.stderr()).join('').split('\n').filter((l) => /database-contention|unhandled/.test(l));
console.log(`stderr server (setelah restart terakhir): ${errs.length} baris`);
console.log(`RINGKAS: skenario=${results.length} lulus=${results.filter((r) => r.pass).length} temuan=${results.filter((r) => !r.pass).length} permintaanHTTP=${requests}`);
for (const s of servers) { s.proc.removeAllListeners('exit'); s.proc.kill(); }
await db.$disconnect();
