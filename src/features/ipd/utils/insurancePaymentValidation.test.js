import test from 'node:test';
import assert from 'node:assert/strict';
import {
  insuranceOutstandingAmount,
  insuranceReceivedAmount,
  insuranceShareAmount,
  insurancePaymentWasRecorded,
  validateInsurancePaymentAmount,
} from './insurancePaymentValidation.js';

test('insurance share uses authoritative insurance_share only', () => {
  const claim = {
    approved: 8000,
    estimate_amount: 9000,
    claimed_amount: 10000,
    insurance_share: 7500,
    insurance_paid: 2000,
    insurance_outstanding: 5500,
  };
  assert.equal(insuranceShareAmount(claim), 7500);
  assert.equal(insuranceReceivedAmount(claim), 2000);
  assert.equal(insuranceOutstandingAmount(claim), 5500);
});

test('does not invent share from estimate or claimed', () => {
  assert.equal(
    insuranceShareAmount({ approved: 8000, estimate_amount: 9000, claimed_amount: 10000 }),
    null,
  );
  assert.equal(insuranceOutstandingAmount({ insuranceShare: 7500, insurancePaid: 2000, claimStatus: 'approved' }), 5500);
  assert.equal(insuranceOutstandingAmount({ approvedAmount: 7500, insurancePaid: 2000, claimStatus: 'approved' }), null);
});

test('insurance payment amount rejects empty, zero, negative, excess, and missing cap', () => {
  assert.equal(validateInsurancePaymentAmount('', 100), 'Enter a valid amount');
  assert.equal(validateInsurancePaymentAmount('0', 100), 'Enter a valid amount');
  assert.equal(validateInsurancePaymentAmount('-5', 100), 'Enter a valid amount');
  assert.match(validateInsurancePaymentAmount('150', 100), /cannot exceed/);
  assert.match(validateInsurancePaymentAmount('40.5', null), /unavailable/);
  assert.equal(validateInsurancePaymentAmount('40.5', 100), null);
});

test('uncertain payment outcomes match a newly recorded amount', () => {
  const before = [{ id: 'insurance-1', amount: 100 }];
  const after = [...before, { id: 'insurance-2', amount: 250 }];
  assert.equal(insurancePaymentWasRecorded(before, after, 250), true);
  assert.equal(insurancePaymentWasRecorded(before, before, 250), false);
});
