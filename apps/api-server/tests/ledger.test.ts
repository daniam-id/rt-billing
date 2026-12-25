import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { testDatabase } from './database';
import { race } from './workers';

const dispose = testDatabase();
let prisma: typeof import('../src/lib/prisma').prisma;
let billing: typeof import('../src/services/billing.service');
let dashboard: typeof import('../src/services/dashboard.service');

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  billing = await import('../src/services/billing.service');
  dashboard = await import('../src/services/dashboard.service');
  await prisma.rt.upsert({ where: { id: 'rt-test' }, update: {}, create: { id: 'rt-test', name: 'RT Test' } });
});
after(async () => { await prisma.$disconnect(); dispose(); });
beforeEach(async () => {
  await prisma.billRecord.deleteMany();
  await prisma.household.deleteMany();
  await prisma.billType.deleteMany();
  await prisma.household.createMany({ data: [
    { id: 'active-a', rtId: 'rt-test', houseNumber: 'TEST-A', headOfFamily: 'Synthetic A' },
    { id: 'active-b', rtId: 'rt-test', houseNumber: 'TEST-B', headOfFamily: 'Synthetic B' },
    { id: 'vacant', rtId: 'rt-test', houseNumber: 'TEST-V', headOfFamily: 'Synthetic V', status: 'Vacant' },
  ] });
  await prisma.billType.createMany({ data: [
    { id: 'flat', rtId: 'rt-test', name: 'Test Flat', chargeType: 'Flat', ratePerUnit: '100.25' },
    { id: 'water', rtId: 'rt-test', name: 'Test Water', chargeType: 'Variable', ratePerUnit: '0.10' },
    { id: 'inactive', rtId: 'rt-test', name: 'Test Inactive', chargeType: 'Flat', ratePerUnit: '5', isActive: false },
  ] });
});

async function record(type = 'water', period = '2026-12') {
  await billing.initializePeriod('rt-test', period);
  return prisma.billRecord.findFirstOrThrow({ where: { householdId: 'active-a', billTypeId: type, periodMonth: period } });
}

test('unmetered variable bills cannot be paid; zero consumption can', async () => {
  const row = await record();
  await assert.rejects(billing.markPaid('rt-test', row.id), { status: 400 });
  assert.deepEqual(await prisma.billRecord.findUnique({ where: { id: row.id } }), row);
  await billing.updateMeter('rt-test', row.id, { initialMeter: 0, finalMeter: 0 });
  const paid = await billing.markPaid('rt-test', row.id);
  assert.equal(paid.paymentStat, 'Paid');
  assert.equal(paid.totalAmount.toString(), '0');
});

test('Paid locks meters, notes, amount and payment timestamp', async () => {
  const row = await record();
  await billing.updateMeter('rt-test', row.id, { initialMeter: 10, finalMeter: 13 });
  const paid = await billing.markPaid('rt-test', row.id);
  await assert.rejects(billing.updateMeter('rt-test', row.id, { initialMeter: 10, finalMeter: 20, notes: 'changed' }), { status: 409 });
  assert.deepEqual(await billing.markPaid('rt-test', row.id), paid);
  assert.deepEqual(await prisma.billRecord.findUnique({ where: { id: row.id } }), paid);
});

test('a record keeps its initialization tariff even before payment', async () => {
  const row = await record();
  await prisma.billType.update({ where: { id: 'water' }, data: { ratePerUnit: '12.50', chargeType: 'Flat' } });
  await billing.updateMeter('rt-test', row.id, { initialMeter: 10, finalMeter: 13 });
  const stored = await prisma.billRecord.findUniqueOrThrow({ where: { id: row.id } });
  assert.equal(stored.totalAmount.toString(), '0.3');
  const listed = await billing.listRecords('rt-test', '2026-12');
  assert.equal(listed.find((r) => r.id === row.id)?.ratePerUnitSnapshot.toString(), '0.1');
});

test('meter validation rejects fractions, negative, inverted, missing and overflowing values without changes', async () => {
  const row = await record();
  for (const input of [
    { initialMeter: -1, finalMeter: 1 }, { initialMeter: 1, finalMeter: 0 },
    { initialMeter: 0.1, finalMeter: 1 }, { initialMeter: 0, finalMeter: 1.1 },
    { initialMeter: 0, finalMeter: 2147483648 },
  ]) {
    await assert.rejects(billing.updateMeter('rt-test', row.id, input), { status: 400 });
    assert.deepEqual(await prisma.billRecord.findUnique({ where: { id: row.id } }), row);
  }
  for (const meters of [
    { initialMeter: 1, finalMeter: null }, { initialMeter: null, finalMeter: 1 },
    { initialMeter: -1, finalMeter: 1 }, { initialMeter: 2, finalMeter: 1 },
  ]) {
    await prisma.billRecord.update({ where: { id: row.id }, data: meters });
    const prior = await prisma.billRecord.findUnique({ where: { id: row.id } });
    await assert.rejects(billing.markPaid('rt-test', row.id), { status: 400 });
    assert.deepEqual(await prisma.billRecord.findUnique({ where: { id: row.id } }), prior);
  }
});

test('initialize selects exactly Active households times active types, preserves flat amounts and rejects repeats', async () => {
  const result = await billing.initializePeriod('rt-test', '2026-12');
  assert.equal(result.created, 4);
  const rows = await billing.listRecords('rt-test', '2026-12');
  assert.deepEqual(rows.map((r) => `${r.householdId}/${r.billTypeId}`).sort(), ['active-a/flat', 'active-a/water', 'active-b/flat', 'active-b/water']);
  assert.equal(rows.find((r) => r.billTypeId === 'flat')?.totalAmount.toString(), '100.25');
  await assert.rejects(billing.initializePeriod('rt-test', '2026-12'), { status: 409 });
  assert.equal(await prisma.billRecord.count(), 4);
});

test('list and all period services reject malformed periods', async () => {
  for (const period of ['', '2026-00', '2026-13', '2026-1', '26-01', '2026-12x']) {
    for (const operation of [billing.listRecords, billing.initializePeriod, billing.resetPeriod, dashboard.getDashboard]) {
      await assert.rejects(operation('rt-test', period), { status: 400 });
    }
  }
});

test('KPI arrears include only Overdue and distinguish all three statuses', async () => {
  await billing.initializePeriod('rt-test', '2026-12');
  const rows = await prisma.billRecord.findMany({ orderBy: { id: 'asc' } });
  await prisma.billRecord.update({ where: { id: rows[0].id }, data: { totalAmount: '10.10', paymentStat: 'Paid', paidAt: new Date() } });
  await prisma.billRecord.update({ where: { id: rows[1].id }, data: { totalAmount: '20.20', paymentStat: 'Overdue' } });
  await prisma.billRecord.update({ where: { id: rows[2].id }, data: { totalAmount: '30.30' } });
  await prisma.billRecord.update({ where: { id: rows[3].id }, data: { totalAmount: '0' } });
  assert.deepEqual(await dashboard.getDashboard('rt-test', '2026-12'), {
    period: '2026-12', totalBilled: 60.6, totalCollected: 10.1, totalArrears: 20.2,
    collectionRate: 0.1667, paidCount: 1, overdueCount: 1, pendingCount: 2, totalCount: 4,
  });
});

test('numeric KPI responses reject a large legacy total that would lose cents in JSON', async () => {
  const row = await record();
  await prisma.billRecord.updateMany({ data: { totalAmount: '0' } });
  await prisma.billRecord.update({ where: { id: row.id }, data: { totalAmount: '9999999999999.99' } });
  assert.equal((await dashboard.getDashboard('rt-test', '2026-12')).totalBilled, 9999999999999.99);
  for (const amount of ['10000000000000', '90071992547409.91']) {
    await prisma.billRecord.update({ where: { id: row.id }, data: { totalAmount: amount } });
    await assert.rejects(dashboard.getDashboard('rt-test', '2026-12'), { status: 422 });
  }
});

test('pay before reset rejects the entire reset; reset before pay returns 404', async () => {
  const row = await record('flat');
  await billing.markPaid('rt-test', row.id);
  await assert.rejects(billing.resetPeriod('rt-test', '2026-12'), { status: 400 });
  assert.equal(await prisma.billRecord.count(), 4);
  const second = await record('flat', '2027-01');
  assert.equal((await billing.resetPeriod('rt-test', '2027-01')).deleted, 4);
  await assert.rejects(billing.markPaid('rt-test', second.id), { status: 404 });
});

test('live database enforces composite uniqueness and both Restrict relations', async () => {
  const row = await record('flat');
  await assert.rejects(prisma.billRecord.create({ data: { ...row, id: 'duplicate' } }), { code: 'P2002' });
  await assert.rejects(prisma.household.delete({ where: { id: row.householdId } }), { code: 'P2003' });
  await assert.rejects(prisma.billType.delete({ where: { id: row.billTypeId } }), { code: 'P2003' });
  assert.equal(await prisma.billRecord.count(), 4);
});

test('concurrent initialize from separate processes returns one conflict without partial rows', { timeout: 30000 }, async () => {
  const results = await race([{ operation: 'initialize', target: '2026-12' }, { operation: 'initialize', target: '2026-12' }]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409], JSON.stringify(results));
  assert.equal(await prisma.billRecord.count(), 4);
});

test('concurrent pay/reset never loses a successful payment or partially deletes a period', { timeout: 60000 }, async () => {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const period = `2027-0${attempt}`;
    const row = await record('flat', period);
    const [pay, reset] = await race([{ operation: 'pay', target: row.id }, { operation: 'reset', target: period }]);
    const rows = await billing.listRecords('rt-test', period);
    if (pay.status === 200) {
      assert.equal(reset.status, 400, JSON.stringify({ pay, reset }));
      assert.equal(rows.length, 4);
      assert.equal(rows.find((r) => r.id === row.id)?.paymentStat, 'Paid');
    } else {
      assert.equal(pay.status, 404, JSON.stringify({ pay, reset }));
      assert.equal(reset.status, 200);
      assert.equal(rows.length, 0);
    }
  }
});

test('concurrent meter/pay and pay replay preserve the winning financial state', { timeout: 60000 }, async () => {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const row = await record('water', `2028-0${attempt}`);
    const [meter, pay] = await race([{ operation: 'meter', target: row.id }, { operation: 'pay', target: row.id }]);
    assert.equal(meter.status, 200, JSON.stringify({ meter, pay }));
    assert.ok([200, 400].includes(pay.status), JSON.stringify({ meter, pay }));
    const paid = await billing.markPaid('rt-test', row.id);
    assert.equal(paid.totalAmount.toString(), '0.3');
    const results = await race([{ operation: 'pay', target: row.id }, { operation: 'meter', target: row.id }]);
    assert.deepEqual(results.map((r) => r.status), [200, 409], JSON.stringify(results));
    assert.deepEqual(await prisma.billRecord.findUnique({ where: { id: row.id } }), paid);
    const replays = await race([{ operation: 'pay', target: row.id }, { operation: 'pay', target: row.id }]);
    assert.deepEqual(replays.map((r) => r.status), [200, 200], JSON.stringify(replays));
    assert.deepEqual(await prisma.billRecord.findUnique({ where: { id: row.id } }), paid);
  }
});

test('bounded Decimal calculations survive SQLite rereads at monetary and integer meter limits', async () => {
  await prisma.billType.update({ where: { id: 'flat' }, data: { ratePerUnit: '999999999.99' } });
  await prisma.billType.update({ where: { id: 'water' }, data: { ratePerUnit: '0.01' } });
  const row = await record('water');
  const flat = await prisma.billRecord.findFirstOrThrow({ where: { billTypeId: 'flat' } });
  assert.equal(flat.totalAmount.toString(), '999999999.99');
  await billing.updateMeter('rt-test', row.id, { initialMeter: 0, finalMeter: 2147483647 });
  assert.equal((await prisma.billRecord.findUniqueOrThrow({ where: { id: row.id } })).totalAmount.toString(), '21474836.47');
  await billing.markPaid('rt-test', row.id);
  await prisma.billType.update({ where: { id: 'water' }, data: { ratePerUnit: '999999999.99' } });
  const overflow = await record('water', '2027-01');
  await assert.rejects(billing.updateMeter('rt-test', overflow.id, { initialMeter: 0, finalMeter: 2 }), { status: 400 });
  assert.deepEqual(await prisma.billRecord.findUnique({ where: { id: overflow.id } }), overflow);
});

test('invalid tariff aborts initialize without a partial ledger', async () => {
  await prisma.billType.update({ where: { id: 'water' }, data: { ratePerUnit: '0.001' } });
  await assert.rejects(billing.initializePeriod('rt-test', '2026-12'), { status: 400 });
  assert.equal(await prisma.billRecord.count(), 0);
});

test('payment rejects inconsistent legacy meter amounts without rewriting them', async () => {
  const row = await record();
  await prisma.billRecord.update({ where: { id: row.id }, data: { initialMeter: 1, finalMeter: 4, totalAmount: '100' } });
  const prior = await prisma.billRecord.findUnique({ where: { id: row.id } });
  await assert.rejects(billing.markPaid('rt-test', row.id), { status: 400 });
  assert.deepEqual(await prisma.billRecord.findUnique({ where: { id: row.id } }), prior);
});

test('payment rejects fractional meter values in a legacy SQLite row', async () => {
  const row = await record();
  await prisma.$executeRaw`UPDATE "BillRecord" SET "initialMeter" = 0.5, "finalMeter" = 1.5, "totalAmount" = 0.1 WHERE "id" = ${row.id}`;
  const prior = await prisma.$queryRaw`SELECT * FROM "BillRecord" WHERE "id" = ${row.id}`;
  await assert.rejects(billing.markPaid('rt-test', row.id), { status: 400 });
  assert.deepEqual(await prisma.$queryRaw`SELECT * FROM "BillRecord" WHERE "id" = ${row.id}`, prior);
});

test('both pay/reset orders are enforced across independent processes', { timeout: 30000 }, async () => {
  const paid = await record('flat');
  assert.equal((await race([{ operation: 'pay', target: paid.id }]))[0].status, 200);
  assert.equal((await race([{ operation: 'reset', target: '2026-12' }]))[0].status, 400);
  assert.equal(await prisma.billRecord.count({ where: { periodMonth: '2026-12' } }), 4);
  const removed = await record('flat', '2027-01');
  assert.equal((await race([{ operation: 'reset', target: '2027-01' }]))[0].status, 200);
  assert.equal((await race([{ operation: 'pay', target: removed.id }]))[0].status, 404);
});

test('racing a revised meter against payment never changes the successful payment response', { timeout: 30000 }, async () => {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const row = await record('water', `2029-0${attempt}`);
    await billing.updateMeter('rt-test', row.id, { initialMeter: 1, finalMeter: 3, notes: 'Original' });
    const [meter, pay] = await race([{ operation: 'meter', target: row.id }, { operation: 'pay', target: row.id }]);
    assert.equal(pay.status, 200, JSON.stringify({ meter, pay }));
    assert.ok([200, 409].includes(meter.status), JSON.stringify({ meter, pay }));
    const stored = await prisma.billRecord.findUniqueOrThrow({ where: { id: row.id } });
    assert.equal(stored.totalAmount.toString(), meter.status === 200 ? '0.3' : '0.2');
    assert.deepEqual(JSON.parse(JSON.stringify(stored)), pay.data);
  }
});
