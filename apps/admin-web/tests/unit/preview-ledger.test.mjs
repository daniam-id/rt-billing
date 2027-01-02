import assert from 'node:assert/strict';
import test from 'node:test';
import { Ledger, parseRupiah } from '../../src/lib/preview/ledger.js';

test('preview ledger parses Indonesian rupiah grouping without accepting ambiguous decimals', () => {
  assert.equal(parseRupiah('55.000'), 55_000);
  assert.equal(parseRupiah('Rp 1.250.000'), 1_250_000);
  assert.ok(Number.isNaN(parseRupiah('55.00')));
});

test('payment retries are idempotent and voiding restores the synthetic bill balance', () => {
  const ledger = new Ledger('normal');
  const bill = ledger.bills.find((item) => item.p === ledger.period && item.amount > 0 && item.paid < item.amount);
  assert.ok(bill, 'the normal fixture contains an unpaid bill in the current period');
  const before = bill.paid;
  const remaining = ledger.left(bill);
  const input = [{ id: bill.id, amount: 1_000, left: remaining }];

  const first = ledger.pay(bill.h, input, 'unit-payment');
  const replay = ledger.pay(bill.h, input, 'unit-payment');
  assert.equal(first.repeated, false);
  assert.equal(replay.repeated, true);
  assert.equal(replay.receipt.no, first.receipt.no);
  assert.equal(bill.paid, before + 1_000);

  ledger.void(first.receipt.no, 'Salah catat');
  assert.equal(bill.paid, before);
  assert.equal(first.receipt.void.reason, 'Salah catat');
});

test('households with ledger history cannot be deleted', () => {
  const ledger = new Ledger('normal');
  const householdId = ledger.houses[0].id;
  assert.throws(() => ledger.deleteHouse(householdId), /tidak dapat dihapus/);
});
