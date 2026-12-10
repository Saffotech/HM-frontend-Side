import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyBillLineRow, insertBillLineAtTop } from './opdBillFormUtils.js';

test('new bill rows have unique IDs and keep quantity one', () => {
  const first = createEmptyBillLineRow();
  const second = createEmptyBillLineRow();

  assert.notEqual(first.id, second.id);
  assert.equal(first.qty, 1);
  assert.equal(first.unitPrice, 0);
});

test('new rows are prepended while preserving existing row data and identity', () => {
  const existing = { id: 'existing', name: 'CBC Test', qty: 2, unitPrice: 400 };
  const added = createEmptyBillLineRow();
  const result = insertBillLineAtTop([existing], added);

  assert.equal(result[0], added);
  assert.equal(result[1], existing);
  assert.deepEqual(result[1], { id: 'existing', name: 'CBC Test', qty: 2, unitPrice: 400 });
});
