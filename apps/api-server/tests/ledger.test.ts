import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { testDatabase } from './database';
import { actor, officer } from './officer';
import { race } from './workers';

const dispose = testDatabase();
let prisma: typeof import('../src/lib/prisma').prisma;
let billing: typeof import('../src/services/billing.service');
let dashboard: typeof import('../src/services/dashboard.service');
let overdue: typeof import('../src/lib/overdue');

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  billing = await import('../src/services/billing.service');
  dashboard = await import('../src/services/dashboard.service');
  overdue = await import('../src/lib/overdue');
  await prisma.rt.upsert({ where: { id: 'rt-test' }, update: {}, create: { id: 'rt-test', name: 'RT Test' } });
  await prisma.user.create({ data: { id: actor.userId, rtId: 'rt-test', username: actor.username } });
  // Payment history cannot be deleted. Only this disposable database drops the guard, to reset between tests.
  await prisma.$executeRawUnsafe('DROP TRIGGER "PaymentEvent_no_delete"');
});
after(async () => { await prisma.$disconnect(); dispose(); });
beforeEach(async () => {
  await prisma.paymentEvent.deleteMany();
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
  await assert.rejects(officer(prisma, billing).pay(row.id), { status: 400 });
  assert.deepEqual(await prisma.billRecord.findUnique({ where: { id: row.id } }), row);
  await billing.updateMeter('rt-test', row.id, { initialMeter: 0, finalMeter: 0 });
  const paid = await officer(prisma, billing).pay(row.id);
  assert.equal(paid.paymentStat, 'Paid');
  assert.equal(paid.totalAmount.toString(), '0');
});

test('Paid locks meters, notes, amount and payment timestamp', async () => {
  const row = await record();
  await billing.updateMeter('rt-test', row.id, { initialMeter: 10, finalMeter: 13 });
  const paid = await officer(prisma, billing).pay(row.id);
  await assert.rejects(billing.updateMeter('rt-test', row.id, { initialMeter: 10, finalMeter: 20, notes: 'changed' }), { status: 409 });
  assert.deepEqual(await officer(prisma, billing).pay(row.id), { ...paid, alreadyPaid: true });
  assert.deepEqual({ ...await prisma.billRecord.findUnique({ where: { id: row.id } }), alreadyPaid: false }, paid);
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
    await assert.rejects(officer(prisma, billing).pay(row.id), { status: 400 });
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
  const now = new Date('2026-12-15T00:00:00.000Z');
  assert.deepEqual(await dashboard.getDashboard('rt-test', '2026-12', now), {
    period: '2026-12', totalBilled: 60.6, totalCollected: 10.1, totalArrears: 20.2,
    collectionRate: 0.1667, paidCount: 1, overdueCount: 1, pendingCount: 2, totalCount: 4,
  });
});

test('overdue starts at 00:00 WIB on the 11th of the next month', async () => {
  await billing.initializePeriod('rt-test', '2026-06');
  const before = new Date('2026-07-10T16:59:59.999Z');
  const exact = new Date('2026-07-10T17:00:00.000Z');
  const after = new Date('2026-07-10T17:00:00.001Z');
  assert.equal(overdue.overdueCutoff('2026-06')?.toISOString(), '2026-07-10T17:00:00.000Z');
  assert.equal(overdue.overdueCutoff('2026-12')?.toISOString(), '2027-01-10T17:00:00.000Z');
  assert.equal(overdue.effectivePaymentStat('Pending', '2026-06', before), 'Pending');
  assert.equal(overdue.effectivePaymentStat('Pending', '2026-06', exact), 'Overdue');
  assert.equal(overdue.effectivePaymentStat('Pending', '2026-06', after), 'Overdue');
  assert.equal(overdue.effectivePaymentStat('Pending', '2026-12', new Date('2027-01-10T16:59:59.999Z')), 'Pending');
  assert.equal(overdue.effectivePaymentStat('Pending', '2026-12', new Date('2027-01-10T17:00:00.000Z')), 'Overdue');
  assert.equal(overdue.effectivePaymentStat('Paid', '2026-06', after), 'Paid');
  assert.equal(overdue.effectivePaymentStat('Overdue', '2026-06', before), 'Overdue');

  const beforeRows = await billing.listRecords('rt-test', '2026-06', before);
  assert.equal(beforeRows.length, 4);
  assert.ok(beforeRows.every((row) => row.paymentStat === 'Pending'));
  assert.deepEqual(await dashboard.getDashboard('rt-test', '2026-06', before), {
    period: '2026-06', totalBilled: 200.5, totalCollected: 0, totalArrears: 0,
    collectionRate: 0, paidCount: 0, overdueCount: 0, pendingCount: 4, totalCount: 4,
  });

  for (const now of [exact, after]) {
    const rows = await billing.listRecords('rt-test', '2026-06', now);
    assert.ok(rows.every((row) => row.paymentStat === 'Overdue'));
    assert.deepEqual(await dashboard.getDashboard('rt-test', '2026-06', now), {
      period: '2026-06', totalBilled: 200.5, totalCollected: 0, totalArrears: 200.5,
      collectionRate: 0, paidCount: 0, overdueCount: 4, pendingCount: 0, totalCount: 4,
    });
  }
});

test('Paid bills stay Paid after the due date and are excluded from arrears', async () => {
  await billing.initializePeriod('rt-test', '2026-06');
  const paidRow = await prisma.billRecord.findFirstOrThrow({
    where: { householdId: 'active-a', billTypeId: 'flat', periodMonth: '2026-06' },
  });
  const paid = await officer(prisma, billing).pay(paidRow.id);
  const after = new Date('2026-07-11T00:00:00.000+07:00');
  const rows = await billing.listRecords('rt-test', '2026-06', after);
  assert.equal(rows.find((row) => row.id === paidRow.id)?.paymentStat, 'Paid');
  assert.equal(rows.filter((row) => row.paymentStat === 'Overdue').length, 3);
  assert.deepEqual(await dashboard.getDashboard('rt-test', '2026-06', after), {
    period: '2026-06', totalBilled: 200.5, totalCollected: 100.25, totalArrears: 100.25,
    collectionRate: 0.5, paidCount: 1, overdueCount: 3, pendingCount: 0, totalCount: 4,
  });
  const stored = await prisma.billRecord.findUniqueOrThrow({ where: { id: paidRow.id } });
  assert.equal(stored.paymentStat, 'Paid');
  assert.deepEqual(stored.paidAt, paid.paidAt);
});

test('overdue evaluation leaves stored amounts, snapshots and payment history untouched', async () => {
  const row = await prisma.billRecord.create({
    data: {
      rtId: 'rt-test',
      householdId: 'active-a',
      billTypeId: 'flat',
      periodMonth: '2020-01',
      totalAmount: '100',
      ratePerUnitSnapshot: '100',
      chargeTypeSnapshot: 'Flat',
      paymentStat: 'Pending',
    },
  });
  const before = await prisma.billRecord.findUniqueOrThrow({ where: { id: row.id } });
  const now = new Date('2026-12-27T00:00:00.000Z');
  const rows = await billing.listRecords('rt-test', '2020-01', now);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].paymentStat, 'Overdue');
  assert.deepEqual(await dashboard.getDashboard('rt-test', '2020-01', now), {
    period: '2020-01', totalBilled: 100, totalCollected: 0, totalArrears: 100,
    collectionRate: 0, paidCount: 0, overdueCount: 1, pendingCount: 0, totalCount: 1,
  });
  const after = await prisma.billRecord.findUniqueOrThrow({ where: { id: row.id } });
  assert.deepEqual(after, before);
});

test('past-due variable bills report Overdue until paid', async () => {
  await billing.initializePeriod('rt-test', '2020-01');
  const row = await prisma.billRecord.findFirstOrThrow({
    where: { householdId: 'active-a', billTypeId: 'water', periodMonth: '2020-01' },
  });
  const now = new Date('2026-12-27T00:00:00.000Z');
  const updated = await billing.updateMeter('rt-test', row.id, { initialMeter: 1, finalMeter: 3 }, now);
  assert.equal(updated.paymentStat, 'Overdue');
  assert.equal(updated.totalAmount.toString(), '0.2');
  const paid = await officer(prisma, billing).pay(row.id);
  assert.equal(paid.paymentStat, 'Paid');
  const listed = await billing.listRecords('rt-test', '2020-01', now);
  assert.equal(listed.find((r) => r.id === row.id)?.paymentStat, 'Paid');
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
  await officer(prisma, billing).pay(row.id);
  await assert.rejects(billing.resetPeriod('rt-test', '2026-12'), { status: 400 });
  assert.equal(await prisma.billRecord.count(), 4);
  const second = await record('flat', '2027-01');
  assert.equal((await billing.resetPeriod('rt-test', '2027-01')).deleted, 4);
  await assert.rejects(officer(prisma, billing).pay(second.id), { status: 404 });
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
    // 409: the reading arrived after the officer looked at the bill, so nothing may be recorded.
    assert.ok([200, 400, 409].includes(pay.status), JSON.stringify({ meter, pay }));
    await officer(prisma, billing).pay(row.id);
    const paid = await prisma.billRecord.findUniqueOrThrow({ where: { id: row.id } });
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
  await officer(prisma, billing).pay(row.id);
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
  await assert.rejects(officer(prisma, billing).pay(row.id), { status: 400 });
  assert.deepEqual(await prisma.billRecord.findUnique({ where: { id: row.id } }), prior);
});

test('payment rejects fractional meter values in a legacy SQLite row', async () => {
  const row = await record();
  await prisma.$executeRaw`UPDATE "BillRecord" SET "initialMeter" = 0.5, "finalMeter" = 1.5, "totalAmount" = 0.1 WHERE "id" = ${row.id}`;
  const prior = await prisma.$queryRaw`SELECT * FROM "BillRecord" WHERE "id" = ${row.id}`;
  await assert.rejects(officer(prisma, billing).pay(row.id), { status: 400 });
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
    assert.ok([200, 409].includes(meter.status), JSON.stringify({ meter, pay }));
    const stored = await prisma.billRecord.findUniqueOrThrow({ where: { id: row.id } });
    assert.equal(stored.totalAmount.toString(), meter.status === 200 ? '0.3' : '0.2');
    if (pay.status === 200) assert.deepEqual({ ...JSON.parse(JSON.stringify(stored)), alreadyPaid: false }, pay.data);
    else {
      // The amount changed after the officer looked, so the payment is refused, not recorded at the new amount.
      assert.deepEqual([pay.status, meter.status, stored.paymentStat], [409, 200, 'Pending'], JSON.stringify({ meter, pay }));
    }
  }
});
