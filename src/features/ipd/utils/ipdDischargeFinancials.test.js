import test from 'node:test';
import assert from 'node:assert/strict';
import {
  billedGrandTotal,
  insuranceOutstandingFromClaim,
  patientOutstandingAmount,
  unbilledChargeAmount,
} from './ipdDischargeFinancials.js';

test('unbilled prefers financial_summary total_unbilled', () => {
  const bills = [
    { status: 'generated', grand_total: 400 },
    { status: 'void', grand_total: 900 },
  ];
  assert.equal(billedGrandTotal(bills), 400);
  assert.equal(unbilledChargeAmount(650, bills, { total_unbilled: 180 }), 180);
  assert.equal(unbilledChargeAmount(650, bills), 250);
});

test('patient and insurance outstanding use backend fields only', () => {
  assert.equal(
    patientOutstandingAmount({
      financialSummary: { patient_outstanding: 900 },
      insurancePatientBalance: 1200,
      billBalance: 50,
    }),
    900,
  );
  assert.equal(
    patientOutstandingAmount({ insurancePatientBalance: 1200, billBalance: 50 }),
    1200,
  );
  assert.equal(
    insuranceOutstandingFromClaim({ insurance_outstanding: 6500, insurance_share: 8000 }),
    6500,
  );
  assert.equal(
    insuranceOutstandingFromClaim({ insurance_share: 8000, insurance_paid: 1500 }),
    null,
  );
});
