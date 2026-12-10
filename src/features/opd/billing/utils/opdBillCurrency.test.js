import test from 'node:test';
import assert from 'node:assert/strict';
import { formatOpdBillCurrency } from './opdBillCurrency.js';

test('formats OPD bill currency in Indian rupees without unnecessary decimals', () => {
  assert.equal(formatOpdBillCurrency(500), '₹500');
  assert.equal(formatOpdBillCurrency(123456.7), '₹1,23,456.7');
  assert.equal(formatOpdBillCurrency(12.345), '₹12.35');
});
