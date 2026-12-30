import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes } from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
const directory = mkdtempSync(path.join(tmpdir(), 'rt-billing-acceptance-'));
const prefix = `rt-billing-acceptance-${randomBytes(4).toString('hex')}`;
const secret = randomBytes(32).toString('hex');
const password = 'synthetic-acceptance-password';
const containers = new Set();
const volumes = [];
const evidence = { directory, checks: [], apiImage: '', webImage: '', recovery: {} };
const run = (command, args) => execFileSync(command, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const podman = (...args) => run('podman', args);
const check = (name) => { evidence.checks.push(name); console.log(`PASS ${name}`); };
async function port() {
  const server = createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const selected = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return selected;
}
const apiPort = process.env.ACCEPTANCE_API_PORT ? Number(process.env.ACCEPTANCE_API_PORT) : await port();
const webPort = await port();
const apiOrigin = `http://127.0.0.1:${apiPort}`;
const webOrigin = `http://127.0.0.1:${webPort}`;
async function ready(url) {
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    try { if ((await fetch(url, { signal: AbortSignal.timeout(2000) })).ok) return; }
    catch (error) { if (!(error instanceof TypeError) && error.name !== 'TimeoutError') throw error; }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Readiness timeout: ${url}`);
}
let token;
async function request(route, method = 'GET', body, expected = 200) {
  const response = await fetch(`${apiOrigin}/api/v1${route}`, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  assert.equal(response.status, expected, `${method} ${route}: ${text}`);
  return text ? JSON.parse(text).data : undefined;
}
function databaseSnapshot(volume) {
  const source = `${podman('volume', 'inspect', volume, '--format', '{{.Mountpoint}}')}/rtbilling.db`;
  return run('podman', ['unshare', 'python3', '-c', `import json,sqlite3,sys
with sqlite3.connect('file:'+sys.argv[1]+'?mode=ro',uri=True) as db:
 assert db.execute('PRAGMA integrity_check').fetchall()==[('ok',)]
 assert db.execute('PRAGMA foreign_key_check').fetchall()==[]
 print(json.dumps({t:db.execute('SELECT * FROM "'+t+'" ORDER BY id').fetchall() for t in ['Rt','User','PasswordToken','Household','BillType','BillRecord','PaymentEvent','_prisma_migrations']},sort_keys=True))`, source]);
}
function startApi(name, volume, image) {
  podman('run', '-d', '--name', name, '-p', `127.0.0.1:${apiPort}:3001`, '-v', `${volume}:/data`,
    '-e', 'DATABASE_URL=file:/data/rtbilling.db', '-e', `JWT_SECRET=${secret}`, '-e', `CORS_ORIGIN=${webOrigin}`, image);
  containers.add(name);
}
try {
  if (!process.env.ACCEPTANCE_API_IMAGE) podman('build', '--format', 'docker', '--target', 'api', '-t', `${prefix}-api`, '.');
  if (!process.env.ACCEPTANCE_WEB_IMAGE) podman('build', '--format', 'docker', '--target', 'web', '--build-arg', 'ALLOW_LOCAL_API=true', '--build-arg', `NEXT_PUBLIC_API_URL=${apiOrigin}`, '-t', `${prefix}-web`, '.');
  evidence.apiImage = podman('image', 'inspect', process.env.ACCEPTANCE_API_IMAGE || `${prefix}-api`, '--format', '{{.Id}}');
  evidence.webImage = podman('image', 'inspect', process.env.ACCEPTANCE_WEB_IMAGE || `${prefix}-web`, '--format', '{{.Id}}');
  evidence.rollbackApiImage = podman('image', 'inspect', process.env.ACCEPTANCE_ROLLBACK_API_IMAGE || evidence.apiImage, '--format', '{{.Id}}');
  const volume = `${prefix}-data`;
  podman('volume', 'create', volume); volumes.push(volume);
  const api = `${prefix}-api`;
  startApi(api, volume, evidence.apiImage);
  await ready(`${apiOrigin}/health`);
  assert.equal(JSON.parse(databaseSnapshot(volume)).User.length, 0);
  check('migration startup creates no implicit seed');
  podman('exec', '-e', 'NODE_ENV=test', '-e', 'DEMO_SEED=true', '-e', `DEMO_SEED_PASSWORD=${password}`, api,
    'npm', 'run', 'prisma:seed');
  podman('run', '-d', '--name', `${prefix}-web`, '-p', `127.0.0.1:${webPort}:80`, evidence.webImage);
  containers.add(`${prefix}-web`);
  await ready(`${webOrigin}/login/`);
  token = (await request('/auth/login', 'POST', { username: 'demo-admin', password })).token;
  const created = await request('/households', 'POST', { houseNumber: 'SYN-ACCEPT', headOfFamily: 'Synthetic acceptance' }, 201);
  await request(`/households/${created.id}`, 'PUT', { status: 'Vacant' });
  await request(`/households/${created.id}`, 'DELETE', undefined, 204);
  check('login and household CRUD against container SQLite');
  const types = await request('/bill-types');
  const water = types.find((type) => type.chargeType === 'Variable');
  await request(`/bill-types/${water.id}`, 'PUT', { ratePerUnit: '0.1' });
  assert.equal((await request('/billing/initialize', 'POST', { period: '2026-12' }, 201)).created, 12);
  await request('/billing/initialize', 'POST', { period: '2026-12' }, 409);
  const records = await request('/billing/records?period=2026-12');
  const row = records.find((record) => record.billTypeId === water.id);
  await request(`/billing/pay/${row.id}`, 'PUT', { expectedAmount: '0' }, 400);
  await request(`/bill-types/${water.id}`, 'PUT', { ratePerUnit: '5' });
  await request(`/billing/meter/${row.id}`, 'PUT', { initialMeter: 10, finalMeter: 13 });
  const paid = await request(`/billing/pay/${row.id}`, 'PUT', { expectedAmount: '0.3' });
  await request(`/billing/pay/${row.id}`, 'PUT', { expectedAmount: '15' }, 409);
  assert.equal(paid.totalAmount, '0.3');
  assert.deepEqual(await request(`/billing/pay/${row.id}`, 'PUT', { expectedAmount: '0.3' }), { ...paid, alreadyPaid: true });
  await request(`/billing/meter/${row.id}`, 'PUT', { initialMeter: 0, finalMeter: 1 }, 409);
  await request('/billing/reset/2026-12', 'DELETE', undefined, 400);
  assert.equal((await request('/dashboard?period=2026-12')).totalCollected, 0.3);
  await request('/billing/initialize', 'POST', { period: '2027-01' }, 201);
  await request('/billing/reset/2027-01', 'DELETE');
  check('initialize meter pay replay reset KPI and historical tariff');
  const race = await Promise.all([0, 1].map(async () => {
    const response = await fetch(`${apiOrigin}/api/v1/billing/initialize`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ period: '2027-02' }),
    }); return response.status;
  }));
  assert.deepEqual(race.sort(), [201, 409]);
  check('concurrent HTTP initialization is atomic');
  run('python3', ['scripts/acceptance-browser.py', webOrigin, apiOrigin, directory]);
  check('browser login session household mutation dashboard use configured API origin');
  const beforeRestart = databaseSnapshot(volume);
  writeFileSync(path.join(directory, 'before-recovery.json'), beforeRestart);
  podman('restart', api); await ready(`${apiOrigin}/health`);
  assert.equal(databaseSnapshot(volume), beforeRestart);
  check('container restart preserves all ledger and reference data');
  const source = `${podman('volume', 'inspect', volume, '--format', '{{.Mountpoint}}')}/rtbilling.db`;
  const backup = path.join(directory, 'backup.db');
  run('podman', ['unshare', 'python3', 'scripts/sqlite-backup.py', source, backup]);
  const backupAt = new Date().toISOString();
  const postBackup = await request('/households', 'POST', { houseNumber: 'SYN-AFTER-BACKUP', headOfFamily: 'Synthetic after backup' }, 201);
  assert.ok(postBackup.id);
  const started = performance.now();
  podman('stop', api);
  const restored = `${prefix}-restored`;
  podman('volume', 'create', restored); volumes.push(restored);
  podman('run', '--rm', '--user', '0', '-v', `${restored}:/data`, '-v', `${directory}:/recovery:ro,Z`, evidence.apiImage,
    'sh', '-c', 'cp /recovery/backup.db /data/rtbilling.db && chown node:node /data/rtbilling.db');
  const restoredSnapshot = databaseSnapshot(restored);
  writeFileSync(path.join(directory, 'after-restore.json'), restoredSnapshot);
  assert.equal(restoredSnapshot, beforeRestart);
  const rollback = `${prefix}-rollback`;
  startApi(rollback, restored, evidence.rollbackApiImage); await ready(`${apiOrigin}/health`);
  token = (await request('/auth/login', 'POST', { username: 'demo-admin', password })).token;
  assert.equal((await request('/households')).some((household) => household.id === postBackup.id), false);
  assert.equal(databaseSnapshot(restored), beforeRestart);
  const restoredPaid = (await request('/billing/records?period=2026-12')).find((record) => record.id === paid.id);
  assert.equal(restoredPaid.totalAmount, paid.totalAmount);
  assert.equal(restoredPaid.paidAt, paid.paidAt);
  assert.equal(restoredPaid.paymentStat, 'Paid');
  assert.deepEqual(await request(`/billing/pay/${paid.id}`, 'PUT', { expectedAmount: '0.3' }), { ...paid, alreadyPaid: true });
  assert.equal((await request('/dashboard?period=2026-12')).totalCollected, 0.3);
  await request('/billing/initialize', 'POST', { period: '2027-03' }, 201);
  const freshWater = (await request('/billing/records?period=2027-03')).find((record) => record.billTypeId === water.id);
  await request(`/billing/meter/${freshWater.id}`, 'PUT', { initialMeter: 20, finalMeter: 22 });
  assert.equal((await request(`/billing/pay/${freshWater.id}`, 'PUT', { expectedAmount: '10' })).totalAmount, '10');
  await request('/billing/reset/2027-03', 'DELETE', undefined, 400);
  await request('/billing/initialize', 'POST', { period: '2027-04' }, 201);
  await request('/billing/reset/2027-04', 'DELETE');
  evidence.recovery = { backupAt, backupSha256: createHash('sha256').update(readFileSync(backup)).digest('hex'),
    seconds: Number(((performance.now() - started) / 1000).toFixed(3)), lostSyntheticHouseholds: 1,
    ledgerRowsLost: 0, rollbackImage: evidence.rollbackApiImage,
    distinctArtifacts: evidence.apiImage !== evidence.rollbackApiImage,
    counts: Object.fromEntries(Object.entries(JSON.parse(restoredSnapshot)).map(([table, rows]) => [table, rows.length])),
    equality: 'all columns of Rt/User/PasswordToken/Household/BillType/BillRecord and migration history before post-backup write' };
  check('fresh-volume restore and pinned-image rollback preserve ledger and rerun critical flows');
} catch (error) {
  evidence.error = error.stack;
  for (const name of containers) writeFileSync(path.join(directory, `${name}.log`), podman('logs', name));
  throw error;
} finally {
  writeFileSync(path.join(directory, 'report.json'), JSON.stringify(evidence, null, 2));
  for (const name of containers) podman('rm', '-f', name);
  for (const name of volumes) podman('volume', 'rm', name);
  console.log(`Evidence: ${directory}/report.json`);
}
