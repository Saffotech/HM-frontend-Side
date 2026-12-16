import test from 'node:test';
import assert from 'node:assert/strict';
import { formatOpdBillCurrency } from './opdBillCurrency.js';

test('formats OPD bill currency with two decimal places', () => {
  assert.equal(formatOpdBillCurrency(500), '₹500.00');
  assert.equal(formatOpdBillCurrency(123456.7), '₹1,23,456.70');
  assert.equal(formatOpdBillCurrency(12.345), '₹12.35');
});

test('missing amounts render as em dash and zero stays visible', () => {
  assert.equal(formatOpdBillCurrency(null), '—');
  assert.equal(formatOpdBillCurrency(undefined), '—');
  assert.equal(formatOpdBillCurrency(Number.NaN), '—');
  assert.equal(formatOpdBillCurrency(0), '₹0.00');
});
