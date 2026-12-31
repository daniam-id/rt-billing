import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { freshDb, startServers, call, makeRt, bills, token, SECRET } from './lib.mjs';
const jwt = createRequire(import.meta.url)('jsonwebtoken');

const { file, db, sql } = freshDb('authz');
const [server] = await startServers(file, 1);
const api = (m, p, o) => call(server.url, m, p, o);
const P = '2026-06';

// 1. Daftar route diambil dari router Express yang berjalan, bukan diketik ulang.
process.env.NODE_ENV = 'test'; process.env.DATABASE_URL = `file:${file}`; process.env.JWT_SECRET = SECRET;
const { createApp } = await import('./src/app.ts');
const found = [];
(function walk(stack, prefix) {
  for (const l of stack) {
    if (l.route) for (const m of Object.keys(l.route.methods)) found.push(`${m.toUpperCase()} ${(prefix + l.route.path).replace(/\/$/, '')}`);
    else if (l.handle?.stack) walk(l.handle.stack, prefix + l.regexp.source.replace(/^\^\\?/, '').replace(/\\\/\?\(\?=\\\/\|\$\)$/, '').replace(/\\\//g, '/'));
  }
})(createApp()._router.stack, '');

// Data RT korban: warga, tipe iuran, periode berisi satu lunas, satu rumah tanpa tagihan.
async function fixture(kind) {
  const a = await makeRt(db);
  const b = await makeRt(db);
  await api('POST', '/api/v1/billing/initialize', { token: a.token, body: { period: P } });
  await api('POST', '/api/v1/billing/initialize', { token: b.token, body: { period: '2026-05' } });
  const flat = await bills(db, a.rt.id, P, 'Flat');
  const [variable] = await bills(db, a.rt.id, P, 'Variable');
  const extra = await db.household.create({ data: { rtId: a.rt.id, houseNumber: `${a.tag}-extra`, headOfFamily: `Warga ${a.tag} extra` } });
  let paid = null;
  if (kind !== 'unpaid') paid = (await api('PUT', `/api/v1/billing/pay/${flat[1].id}`, { token: a.token, body: { expectedAmount: '50000' } })).json.data;
  return { a, b, unpaid: flat[0], paid, variable, extra };
}

const R = {
  'GET /api/v1/households': {},
  'GET /api/v1/households/:id': { path: (f) => `/api/v1/households/${f.a.houses[0].id}`, id: true },
  'POST /api/v1/households': { write: true, body: (f, tag) => ({ houseNumber: `Z-${tag}`, headOfFamily: 'Probe', rtId: f.a.rt.id }) },
  'PUT /api/v1/households/:id': { write: true, id: true, path: (f) => `/api/v1/households/${f.a.houses[0].id}`, body: (f) => ({ headOfFamily: 'DIUBAH', rtId: f.b.rt.id }) },
  'DELETE /api/v1/households/:id': { write: true, id: true, path: (f) => `/api/v1/households/${f.extra.id}` },
  'POST /api/v1/billing/initialize': { write: true, body: (f) => ({ period: '2026-07', rtId: f.a.rt.id }) },
  'POST /api/v1/billing/complete': { write: true, body: (f) => ({ period: P, rtId: f.a.rt.id }) },
  'DELETE /api/v1/billing/reset/:period': { write: true, kind: 'unpaid', path: (f) => `/api/v1/billing/reset/${P}?rtId=${f.a.rt.id}` },
  'PUT /api/v1/billing/meter/:id': { write: true, id: true, path: (f) => `/api/v1/billing/meter/${f.variable.id}`, body: () => ({ initialMeter: 0, finalMeter: 99 }) },
  'PUT /api/v1/billing/pay/:id': { write: true, id: true, path: (f) => `/api/v1/billing/pay/${f.unpaid.id}`, body: () => ({ expectedAmount: '50000' }) },
  'POST /api/v1/billing/void/:id': { write: true, id: true, path: (f) => `/api/v1/billing/void/${f.paid.id}`, body: (f) => ({ expectedAmount: '50000', expectedPaidAt: f.paid.paidAt, reason: 'probe audit' }) },
  'GET /api/v1/billing/events': { path: (f) => `/api/v1/billing/events?period=${P}&rtId=${f.a.rt.id}` },
  'GET /api/v1/billing/records': { path: (f) => `/api/v1/billing/records?period=${P}&rtId=${f.a.rt.id}` },
  'GET /api/v1/dashboard': { path: (f) => `/api/v1/dashboard?period=${P}&rtId=${f.a.rt.id}` },
  'GET /api/v1/dashboard/periods': { path: (f) => `/api/v1/dashboard/periods?rtId=${f.a.rt.id}` },
  'GET /api/v1/bill-types': { path: (f) => `/api/v1/bill-types?rtId=${f.a.rt.id}` },
  'POST /api/v1/bill-types': { write: true, body: (f, tag) => ({ name: `Probe ${tag}`, chargeType: 'Flat', ratePerUnit: '1' }) },
  'PUT /api/v1/bill-types/:id': { write: true, id: true, path: (f) => `/api/v1/bill-types/${f.a.flat.id}`, body: () => ({ ratePerUnit: '1' }) },
  'GET /api/v1/rt': { path: (f) => `/api/v1/rt?rtId=${f.a.rt.id}` },
  'PUT /api/v1/rt': { write: true, body: () => ({ name: 'RT DIUBAH' }) },
  'POST /api/v1/account/email': { write: true, body: () => ({ newEmail: `probe${Math.random().toString(36).slice(2)}@contoh.test`, password: 'password-uji-123' }) },
};
const PUBLIC = ['GET /health', 'GET /api/v1/auth/registration', 'POST /api/v1/auth/login', 'POST /api/v1/auth/register', 'POST /api/v1/auth/forgot-password', 'POST /api/v1/auth/password-link', 'POST /api/v1/auth/set-password'];
const missing = found.filter((r) => !R[r] && !PUBLIC.includes(r));
console.log(`route ditemukan=${found.length} terlindungi=${Object.keys(R).length} publik=${PUBLIC.length} belumDiprobe=${JSON.stringify(missing)}`);

const hash = createRequire(import.meta.url)('bcryptjs').hashSync('password-uji-123', 4);
// Potret semua baris milik dua RT fixture, untuk mendeteksi perubahan.
function snapshot(f) {
  const ids = [f.a.rt.id, f.b.rt.id];
  const q = (t, col = 'rtId') => sql.prepare(`SELECT * FROM ${t} WHERE ${col} IN (?, ?) ORDER BY id`).all(...ids);
  return { rows: JSON.stringify([q('Rt', 'id'), q('User'), q('Household'), q('BillType'), q('BillRecord'), q('PaymentEvent')]),
    tokens: sql.prepare('SELECT count(*) n FROM PasswordToken t JOIN User u ON u.id = t.userId WHERE u.rtId IN (?, ?)').get(...ids).n };
}

async function userToken(f, role, mutate) {
  let u = await db.user.create({ data: { rtId: f.a.rt.id, username: `${role}-probe-${f.a.tag}`, role } });
  u = await db.user.update({ where: { id: u.id }, data: { passwordHash: hash } });
  const t = token(u);
  if (mutate) await db.user.update({ where: { id: u.id }, data: mutate });
  return t;
}

const PROBES = {
  tanpaToken: async () => undefined,
  tandaTanganPalsu: async (f) => token(f.a.admin, {}, 'secret-penyerang-xxxxxxxxxxxx'),
  algNone: async (f) => jwt.sign({ userId: f.a.admin.id, username: 'x', role: 'admin', sessionVersion: 0, exp: Math.floor(Date.now() / 1000) + 600 }, null, { algorithm: 'none' }),
  kedaluwarsa: async (f) => token(f.a.admin, { exp: Math.floor(Date.now() / 1000) - 60 }),
  adminRtLain: async (f) => { await db.user.update({ where: { id: f.b.admin.id }, data: { passwordHash: hash } }); return f.b.token; },
  ketua_rt: (f) => userToken(f, 'ketua_rt'),
  bendahara: (f) => userToken(f, 'bendahara'),
  warga: (f) => userToken(f, 'warga'),
  adminDiturunkanTokenLama: (f) => userToken(f, 'admin', { role: 'ketua_rt' }),
  hashDikosongkanTokenLama: (f) => userToken(f, 'admin', { passwordHash: null }),
  sessionVersionNaikTokenLama: (f) => userToken(f, 'admin', { sessionVersion: { increment: 1 } }),
  kontrolAdmin: (f) => userToken(f, 'admin'),
};

const table = []; let n = 0;
for (const [route, def] of Object.entries(R)) {
  const [method, pattern] = route.split(' ');
  const row = { route };
  for (const [name, mk] of Object.entries(PROBES)) {
    const f = await fixture(def.kind);
    const t = await mk(f);
    const before = snapshot(f);
    const res = await api(method, def.path ? def.path(f) : pattern, { token: t, body: def.body?.(f, n) });
    const after = snapshot(f);
    n++;
    let cell = String(res.status);
    if (before.rows !== after.rows) cell += ' UBAH';
    if (before.tokens !== after.tokens) cell += ' TOKEN';
    if (name === 'adminRtLain') {
      const victim = [f.a.rt.id, `Warga ${f.a.tag}`, f.a.houses[0].id, f.unpaid.id, f.a.flat.id, `RT ${f.a.tag}`];
      if (res.status < 300 && victim.some((s) => res.text.includes(s))) cell += ' BOCOR';
      const own = JSON.parse(before.rows).map((t2) => t2.filter((r) => (r.rtId ?? r.id) === f.a.rt.id));
      const now = JSON.parse(after.rows).map((t2) => t2.filter((r) => (r.rtId ?? r.id) === f.a.rt.id));
      if (JSON.stringify(own) !== JSON.stringify(now)) cell += ' KORBAN-BERUBAH';
    }
    row[name] = cell;
  }
  table.push(row);
}
const cols = Object.keys(PROBES);
const md = [`| route | ${cols.join(' | ')} |`, `|${'---|'.repeat(cols.length + 1)}`, ...table.map((r) => `| ${r.route} | ${cols.map((c) => r[c]).join(' | ')} |`)].join('\n');
writeFileSync(`${process.env.OUT}/tabel-authz.md`, md + '\n');
console.log(md);
console.log(`probe=${n}`);
const count = (col, re) => table.filter((r) => re.test(r[col])).length;
for (const c of cols) console.log(`${c}: 2xx=${count(c, /^2/)} ubahData=${count(c, /UBAH|TOKEN/)} 401=${count(c, /^401/)} 403=${count(c, /^403/)} bocor=${count(c, /BOCOR|KORBAN/)}`);

// 2. Tambahan: body/query silang RT, route publik, dan siklus sesi.
const f = await fixture();
const x = [];
const show = (label, v) => x.push(`${label} => ${v}`);
await db.user.update({ where: { id: f.a.admin.id }, data: { passwordHash: hash } });
const login = await api('POST', '/api/v1/auth/login', { body: { username: f.a.admin.username, password: 'password-uji-123' } });
show('login benar', login.status);
const held = login.json.data.token;
const logout = await api('POST', '/api/v1/auth/logout', { token: held });
show('POST /auth/logout (tidak ada)', logout.status);
const claims = jwt.decode(held);
show('umur token (jam)', (claims.exp - claims.iat) / 3600);
show('register saat ditutup', (await api('POST', '/api/v1/auth/register', { body: { name: 'a', rtName: 'b', email: 'a@contoh.test' } })).status);
await db.user.update({ where: { id: f.a.admin.id }, data: { passwordHash: null } });
show('token lama, passwordHash=null', (await api('GET', '/api/v1/households', { token: held })).status);
show('login, passwordHash=null', (await api('POST', '/api/v1/auth/login', { body: { username: f.a.admin.username, password: 'password-uji-123' } })).status);
const email = `nonaktif-${f.a.tag}@contoh.test`.toLowerCase();
await db.user.update({ where: { id: f.a.admin.id }, data: { username: email } });
const forgot = await api('POST', '/api/v1/auth/forgot-password', { body: { email } });
show('lupa password oleh akun yang dikosongkan', `${forgot.status}, token dibuat=${await db.passwordToken.count({ where: { userId: f.a.admin.id } })}`);
const del = await api('PUT', `/api/v1/households/${f.a.houses[0].id}`, { token: f.b.token, body: { headOfFamily: 'x' } });
const ghost = await api('PUT', '/api/v1/households/tidak-ada', { token: f.b.token, body: { headOfFamily: 'x' } });
show('ID RT lain vs ID tak ada', `${del.status} ${del.json.error} | ${ghost.status} ${ghost.json.error}`);
const inject = await api('POST', '/api/v1/households', { token: f.b.token, body: { houseNumber: 'INJ', headOfFamily: 'x', rtId: f.a.rt.id, rt: { connect: { id: f.a.rt.id } } } });
show('body rtId RT lain: rumah dibuat di', `${inject.status} ${inject.json?.data?.rtId === f.b.rt.id ? 'RT sendiri' : 'RT KORBAN'}`);
// Ketua RT: rangkaian nyata tanpa sentuh pembayaran.
const k = await userToken(await fixture('unpaid').then((g) => (Object.assign(f, g), g)), 'ketua_rt');
const chain = [];
chain.push((await api('PUT', `/api/v1/bill-types/${f.a.flat.id}`, { token: k, body: { ratePerUnit: '1' } })).status);
chain.push((await api('DELETE', `/api/v1/billing/reset/${P}`, { token: k })).status);
chain.push((await api('POST', '/api/v1/billing/initialize', { token: k, body: { period: P } })).status);
show('ketua_rt: tarif=1, reset periode, buat ulang', `${chain.join(',')}; nominal Flat sekarang=${[...new Set((await bills(db, f.a.rt.id, P, 'Flat')).map((r) => String(r.totalAmount)))]}`);
show('records untuk ketua_rt berisi phone', (await api('GET', `/api/v1/billing/records?period=${P}`, { token: k })).text.includes('"phone"'));
console.log(x.join('\n'));
server.proc.removeAllListeners('exit'); server.proc.kill();
await db.$disconnect();
