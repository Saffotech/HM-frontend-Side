import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractOpdComposeFeeInputs,
  isOpdComposePreviewPartial,
  resolveOpdComposePreviewTotals,
} from './opdComposePreview.js';
import { formatOpdBillCurrency } from './opdBillCurrency.js';
import { apiToUiBillPreview } from '../../../../shared/api/mappers/billPreviewMapper.js';
import { mapExtraBillItemsToApi } from '../../../../shared/api/mappers/billPayloadHelpers.js';

test('compose preview totals come only from backend preview payload', () => {
  const totals = resolveOpdComposePreviewTotals({
    subtotal: 1000,
    tax: 50,
    total: 1050,
    gstPercent: 5,
    items: [{ name: 'Registration Fee', amount: 200 }],
  });

  assert.equal(totals.subtotal, 1000);
  assert.equal(totals.tax, 50);
  assert.equal(totals.grandTotal, 1050);
  assert.equal(totals.gstPercent, 5);
  assert.equal(totals.available, true);
});

test('missing preview financial fields stay null and format as em dash', () => {
  const totals = resolveOpdComposePreviewTotals({
    subtotal: null,
    tax: undefined,
    total: null,
    gstPercent: null,
  });

  assert.equal(totals.subtotal, null);
  assert.equal(totals.tax, null);
  assert.equal(totals.grandTotal, null);
  assert.equal(totals.available, false);
  assert.equal(formatOpdBillCurrency(totals.subtotal), '—');
  assert.equal(formatOpdBillCurrency(totals.tax), '—');
  assert.equal(formatOpdBillCurrency(0), '₹0.00');
});

test('api preview mapper does not invent GST or totals', () => {
  const mapped = apiToUiBillPreview({
    bill_items: [],
    summary: {
      subtotal: 800,
      gst_percent: 5,
      gst_amount: 40,
      grand_total: 840,
    },
  });

  assert.equal(mapped.subtotal, 800);
  assert.equal(mapped.tax, 40);
  assert.equal(mapped.total, 840);
  assert.equal(mapped.gstPercent, 5);

  const incomplete = apiToUiBillPreview({
    bill_items: [],
    summary: { subtotal: 100 },
  });
  assert.equal(incomplete.tax, null);
  assert.equal(incomplete.total, null);
  assert.equal(incomplete.gstPercent, null);
});

test('extra services mark preview as partial without client total math', () => {
  const { extraItems, registrationFee, consultationFee } = extractOpdComposeFeeInputs(
    [
      { name: 'Registration Fee', unitPrice: 200, qty: 1 },
      { name: 'Consultation', unitPrice: 500, qty: 1 },
      { name: 'Dressing', unitPrice: 150, qty: 2 },
    ],
    { consultationEnabled: true, resolvedConsult: 500, allowManualPriceEntry: true },
  );

  assert.equal(registrationFee, 200);
  assert.equal(consultationFee, 500);
  assert.equal(extraItems.length, 1);
  assert.equal(isOpdComposePreviewPartial(extraItems), true);

  // Extractors collect inputs only — they must not return a derived grand total.
  assert.equal(Object.prototype.hasOwnProperty.call(extraItems[0], 'grandTotal'), false);
});

test('generate payload still sends custom price reason as reason', () => {
  const extras = mapExtraBillItemsToApi([
    { name: 'Dressing', qty: 1, unitPrice: 175, priceReason: 'Special packing' },
  ]);
  assert.equal(extras[0].reason, 'Special packing');
  assert.equal(extras[0].unit_price, 175);
  assert.equal(extras[0].price_reason, undefined);
});

test('empty preview resolves to unavailable totals', () => {
  assert.equal(resolveOpdComposePreviewTotals(null).available, false);
  assert.equal(resolveOpdComposePreviewTotals(undefined).available, false);
});
