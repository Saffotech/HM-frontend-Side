import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyBillLineRow,
  insertBillLineAtTop,
  syncConsultationBillLines,
} from './opdBillFormUtils.js';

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

test('consultation fee stays read-only configured amount when manual editing is disabled', () => {
  const items = [
    { id: 'c1', name: 'Consultation', qty: 1, unitPrice: 999 },
    { id: 'x1', name: 'Dressing', qty: 1, unitPrice: 150 },
  ];
  const result = syncConsultationBillLines(items, {
    consultationEnabled: true,
    resolvedFee: 500,
    allowManualPriceEntry: false,
  });
  assert.equal(result[0].unitPrice, 500);
  assert.equal(result[1].unitPrice, 150);
});

test('manual consultation edits are preserved unless the row still uses the previous configured fee', () => {
  const edited = syncConsultationBillLines(
    [{ id: 'c1', name: 'Follow-up Consultation', qty: 1, unitPrice: 300 }],
    {
      consultationEnabled: true,
      resolvedFee: 500,
      allowManualPriceEntry: true,
      previousResolvedFee: 450,
    },
  );
  assert.equal(edited[0].unitPrice, 300);

  const synced = syncConsultationBillLines(
    [{ id: 'c1', name: 'Consultation', qty: 1, unitPrice: 450 }],
    {
      consultationEnabled: true,
      resolvedFee: 500,
      allowManualPriceEntry: true,
      previousResolvedFee: 450,
    },
  );
  assert.equal(synced[0].unitPrice, 500);
});
