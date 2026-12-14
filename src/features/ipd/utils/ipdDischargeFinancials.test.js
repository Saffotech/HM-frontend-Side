import test from 'node:test';
import assert from 'node:assert/strict';
import {
  billedGrandTotal,
  insuranceOutstandingFromClaim,
  patientOutstandingAmount,
  unbilledChargeAmount,
} from './ipdDischargeFinancials.js';

test('unbilled charges are preview total minus non-void billed totals', () => {
  const bills = [
    { status: 'generated', grand_total: 400 },
    { status: 'void', grand_total: 900 },
  ];
  assert.equal(billedGrandTotal(bills), 400);
  assert.equal(unbilledChargeAmount(650, bills), 250);
});

test('patient and insurance outstanding stay separate', () => {
  assert.equal(
    patientOutstandingAmount({ insurancePatientBalance: 1200, billBalance: 50 }),
    1200,
  );
  assert.equal(
    insuranceOutstandingFromClaim({ insurance_share: 8000, insurance_paid: 1500 }),
    6500,
  );
});
