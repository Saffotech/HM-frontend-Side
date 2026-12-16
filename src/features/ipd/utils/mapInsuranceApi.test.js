/**
 * Mapping rules for claim financials are covered here without loading the full
 * mapInsuranceApi module (which depends on Vite `@/` aliases).
 */
import test from 'node:test';
import assert from 'node:assert/strict';

function numOrNull(...values) {
  for (const value of values) {
    if (value == null || value === '') continue;
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function pick(row, ...keys) {
  for (const key of keys) {
    if (row?.[key] != null && row[key] !== '') return row[key];
  }
  return undefined;
}

/** Mirrors mapInsuranceClaim financial field rules. */
function mapClaimFinancialSlice(row = {}) {
  return {
    claimStatus: pick(row, 'claim_status', 'claimStatus') ?? null,
    patientResponsibility: numOrNull(
      row.patient_responsibility,
      row.patientResponsibility,
    ),
    patientShare: numOrNull(row.patient_share, row.patientShare),
    insuranceShare: numOrNull(row.insurance_share, row.insuranceShare),
    estimateAmount: numOrNull(row.estimate_amount, row.estimateAmount),
    approved: numOrNull(row.approved, row.approved_amount, row.approvedAmount) ?? 0,
  };
}

test('maps claim_status and keeps provisional patient_responsibility null', () => {
  const mapped = mapClaimFinancialSlice({
    claim_status: 'pending',
    claimed_amount: 100000,
    estimate_amount: 75000,
    approved_amount: 20000,
    patient_responsibility: null,
    patient_share: 24675,
    insurance_share: 0,
  });

  assert.equal(mapped.claimStatus, 'pending');
  assert.equal(mapped.patientResponsibility, null);
  assert.equal(mapped.patientShare, 24675);
  assert.equal(mapped.insuranceShare, 0);
  assert.equal(mapped.estimateAmount, 75000);
});

test('preserves legitimate zero approved and covered amounts', () => {
  const mapped = mapClaimFinancialSlice({
    claim_status: 'approved',
    approved_amount: 0,
    insurance_share: 0,
    patient_share: 100,
    patient_responsibility: 100,
  });
  assert.equal(mapped.approved, 0);
  assert.equal(mapped.insuranceShare, 0);
  assert.equal(mapped.patientResponsibility, 100);
});
