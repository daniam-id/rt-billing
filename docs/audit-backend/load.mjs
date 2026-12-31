// Ketersediaan: N bayar serentak (tagihan berbeda) ke server. PROC=1 = seperti docker-compose.
import { freshDb, startServers, call, makeRt, bills, ledgerViolations, tally, sleep } from './lib.mjs';
const { file, db, sql } = freshDb('load');
const MANY = [2, 4, 8, 12, 16, 24, 32, 64];
// cpus: taskset, meniru VPS kecil. suffix: parameter Prisma sebagai calon perbaikan.
const CONFIGS = [
  { label: 'apa-adanya, semua CPU', procs: 1, ns: MANY },
  { label: 'apa-adanya, 1 CPU', procs: 1, cpus: '0', ns: [2, 4, 8, 16] },
  { label: 'apa-adanya, 2 CPU', procs: 1, cpus: '0,1', ns: [2, 4, 8, 16] },
  { label: 'connection_limit=1, semua CPU', procs: 1, suffix: '?connection_limit=1', ns: MANY },
  { label: 'connection_limit=1, 1 CPU', procs: 1, suffix: '?connection_limit=1', cpus: '0', ns: MANY },
  { label: 'apa-adanya, 4 proses', procs: 4, ns: [8, 16, 64] },
];
for (const { label, procs, ns, ...opts } of CONFIGS) {
  const servers = await startServers(file, procs, opts);
  for (const n of ns) {
    const a = await makeRt(db, { households: n });
    await call(servers[0].url, 'POST', '/api/v1/billing/initialize', { token: a.token, body: { period: '2026-06' } });
    const list = await bills(db, a.rt.id, '2026-06', 'Flat');
    const t = Date.now();
    const res = await Promise.all(list.map((b, i) => call(servers[i % procs].url, 'PUT', `/api/v1/billing/pay/${b.id}`, { token: a.token, body: { expectedAmount: '50000' } })));
    const ms = Date.now() - t;
    const events = await db.paymentEvent.count({ where: { rtId: a.rt.id } });
    const ok = res.filter((r) => r.status === 200).length;
    console.log(`${label} | serentak=${n} status=${JSON.stringify(tally(res))} ms=${ms} kejadian=${events} cocok=${events === ok}`);
    await sleep(500);
  }
  for (const s of servers) { s.proc.removeAllListeners('exit'); s.proc.kill(); }
}
// Saat macet: apakah permintaan baca ikut terhenti? Dan seberapa sering 2 bayar bersamaan gagal di 1 CPU?
for (const [label, opts] of [['1 CPU', { cpus: '0' }], ['semua CPU', {}]]) {
  const [s] = await startServers(file, 1, opts);
  const a = await makeRt(db, { households: 40 });
  await call(s.url, 'POST', '/api/v1/billing/initialize', { token: a.token, body: { period: '2026-06' } });
  const list = await bills(db, a.rt.id, '2026-06', 'Flat');
  const pay = (b) => call(s.url, 'PUT', `/api/v1/billing/pay/${b.id}`, { token: a.token, body: { expectedAmount: '50000' } });
  const storm = Promise.all(list.slice(0, 20).map(pay));
  await sleep(100);
  const t = Date.now();
  const health = await call(s.url, 'GET', '/health');
  console.log(`macet ${label}: GET /health selama 20 bayar serentak => ${health.status} setelah ${Date.now() - t} ms; bayar=${JSON.stringify(tally(await storm))}`);
  let failedPairs = 0;
  for (let i = 20; i < 40; i += 2) if ((await Promise.all([pay(list[i]), pay(list[i + 1])])).some((r) => r.status !== 200)) failedPairs++;
  console.log(`macet ${label}: pasangan 2 bayar bersamaan yang gagal = ${failedPairs}/10`);
  s.proc.removeAllListeners('exit'); s.proc.kill();
}
console.log(`pelanggaran buku besar=${ledgerViolations(sql).length}`);
await db.$disconnect();
