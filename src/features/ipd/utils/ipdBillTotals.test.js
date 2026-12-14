import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveIpdDisplayTotals } from './ipdBillTotals.js';

test('matching preview uses backend GST totals', () => {
  const totals = resolveIpdDisplayTotals(1000, {
    subtotal: 1000,
    gst_percent: 5,
    gst_amount: 50,
    grand_total: 1050,
  });
  assert.equal(totals.gstAmount, 50);
  assert.equal(totals.grandTotal, 1050);
});

test('edited local charges keep hospital GST percent without hardcoding a rate', () => {
  const totals = resolveIpdDisplayTotals(800, {
    subtotal: 1000,
    gst_percent: 12,
    gst_amount: 120,
    grand_total: 1120,
  });
  assert.equal(totals.gstPercent, 12);
  assert.equal(totals.gstAmount, 96);
  assert.equal(totals.grandTotal, 896);
});
