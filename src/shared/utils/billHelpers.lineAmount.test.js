import test from 'node:test';
import assert from 'node:assert/strict';
import { billLineAmount, billItemsWithNonZeroAmount } from './billHelpers.js';

test('billLineAmount uses backend amount only and never multiplies qty × price', () => {
  assert.equal(billLineAmount({ amount: 250, qty: 2, unitPrice: 100 }), 250);
  assert.equal(billLineAmount({ qty: 2, unitPrice: 100 }), null);
  assert.equal(billLineAmount(null), null);
});

test('zero-amount rows are omitted; missing amounts are kept for — display', () => {
  const rows = billItemsWithNonZeroAmount([
    { name: 'A', amount: 0 },
    { name: 'B', amount: 10 },
    { name: 'C', qty: 2, unitPrice: 5 },
  ]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].name, 'B');
  assert.equal(rows[1].name, 'C');
});
