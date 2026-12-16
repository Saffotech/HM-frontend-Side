import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveIpdDisplayTotals } from './ipdBillTotals.js';

test('uses backend preview GST totals only', () => {
  const totals = resolveIpdDisplayTotals(1000, {
    subtotal: 1000,
    gst_percent: 5,
    gst_amount: 50,
    grand_total: 1050,
  });
  assert.equal(totals.gstAmount, 50);
  assert.equal(totals.grandTotal, 1050);
  assert.equal(totals.subtotal, 1000);
  assert.equal(totals.available, true);
});

test('does not invent totals when local subtotal differs from preview', () => {
  const totals = resolveIpdDisplayTotals(800, {
    subtotal: 1000,
    gst_percent: 12,
    gst_amount: 120,
    grand_total: 1120,
  });
  assert.equal(totals.gstPercent, 12);
  assert.equal(totals.gstAmount, 120);
  assert.equal(totals.grandTotal, 1120);
  assert.equal(totals.subtotal, 1000);
});

test('missing preview yields unavailable totals', () => {
  const totals = resolveIpdDisplayTotals(800, null);
  assert.equal(totals.available, false);
  assert.equal(totals.grandTotal, null);
});
