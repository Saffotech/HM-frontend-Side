import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInsuranceIpdBillPrintModel } from './buildInsuranceIpdBillPrintModel.js';

test('print model maps backend split fields and does not invent zeros', () => {
  const model = buildInsuranceIpdBillPrintModel({
    claim: {
      id: 9,
      ipdId: 'IPD-9',
      claimed: 100000,
      estimateAmount: 75000,
      approved: 20000,
      claimStatus: 'approved',
      insuranceShare: 20000,
      patientShare: 4675,
      insurancePaid: 5000,
      insuranceOutstanding: 15000,
      patientPaid: 0,
      patientBalance: 4675,
      ageGender: '40 · M',
    },
    patient: { phone: '999' },
    charges: [{ label: 'Room', amount: 24675 }],
    grossBill: 24675,
  });

  assert.equal(model.summary.insurance_covered, 20000);
  assert.equal(model.summary.ins_received, 5000);
  assert.equal(model.summary.ins_outstanding, 15000);
  assert.equal(model.summary.patient_responsibility, 4675);
  assert.equal(model.summary.patient_outstanding, 4675);
  assert.equal(model.summary.patient_paid, 0);
  assert.equal(model.summary.claim_status, 'approved');
  assert.equal(model.insurance.estimate_amount, 75000);
  assert.equal(model.summary.no_patient_due, false);
  assert.equal(model.summary.no_insurance_pending, false);
});

test('print model shows zero cover without approval and preserves missing balances', () => {
  const model = buildInsuranceIpdBillPrintModel({
    claim: {
      id: 1,
      claimed: 10000,
      approved: 8000,
      estimateAmount: null,
    },
    charges: [],
    grossBill: 5000,
  });

  assert.equal(model.summary.insurance_covered, 0);
  assert.equal(model.summary.ins_received, null);
  assert.equal(model.summary.ins_outstanding, null);
  assert.equal(model.summary.patient_outstanding, null);
  assert.equal(model.summary.no_patient_due, null);
  assert.equal(model.summary.no_insurance_pending, null);
  assert.equal(model.insurance.estimate_amount, null);
});
