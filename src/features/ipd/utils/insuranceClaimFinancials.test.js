import test from 'node:test';
import assert from 'node:assert/strict';
import { recalculateClaimFinancials } from './insuranceClaimFinancials.js';

const BILL = 24675;
const CLAIMED = 100000;
const ESTIMATE = 75000;

function claimFromBackend({
  approved = 0,
  claim_status = 'pending',
  insurance_share = null,
  patient_share = null,
  insurance_paid = 0,
  insurance_outstanding = null,
  patient_paid = 0,
  patient_balance = null,
} = {}) {
  return {
    claimed_amount: CLAIMED,
    estimate_amount: ESTIMATE,
    approved_amount: approved,
    claim_status,
    insurance_share,
    patient_share,
    insurance_paid,
    insurance_outstanding,
    patient_paid,
    patient_balance,
    net_bill: BILL,
  };
}

test('reads backend insurance_share and never invents coverage from estimate/claimed', () => {
  const missing = recalculateClaimFinancials(
    claimFromBackend({ approved: 20000, claim_status: 'pending' }),
  );
  assert.equal(missing.insuranceShare, 0);
  assert.equal(missing.claimed, CLAIMED);
  assert.equal(missing.estimate, ESTIMATE);
  assert.equal(missing.approved, 20000);

  const covered = recalculateClaimFinancials(
    claimFromBackend({
      approved: 20000,
      claim_status: 'approved',
      insurance_share: 20000,
      patient_share: 4675,
      insurance_outstanding: 20000,
      patient_balance: 4675,
    }),
  );
  assert.equal(covered.insuranceShare, 20000);
  assert.equal(covered.patientResponsibility, 4675);
  assert.equal(covered.insOutstanding, 20000);
  assert.equal(covered.patientOutstanding, 4675);
});

test('scenario matrix: frontend displays backend-calculated covered amounts', () => {
  const cases = [
    { approved: 0, status: 'approved', share: 0 },
    { approved: 20000, status: 'pending', share: 0 },
    { approved: 20000, status: 'rejected', share: 0 },
    { approved: 20000, status: 'approved', share: 20000 },
    { approved: 30000, status: 'approved', share: 24675 },
    { approved: 80000, status: 'approved', share: 80000, omitShare: true },
  ];

  for (const row of cases) {
    const patientShare = Math.max(0, BILL - row.share);
    const financials = recalculateClaimFinancials(
      claimFromBackend({
        approved: row.approved,
        claim_status: row.status,
        insurance_share: row.omitShare ? undefined : row.share,
        patient_share: patientShare,
        insurance_outstanding: row.share,
        patient_balance: patientShare,
      }),
    );
    assert.equal(
      financials.insuranceShare,
      row.share,
      `covered for approved=${row.approved} status=${row.status}`,
    );
    assert.equal(financials.patientResponsibility, patientShare);
  }
});

test('cashless approved $20k with $5k insurance paid and no patient payments', () => {
  const financials = recalculateClaimFinancials(
    claimFromBackend({
      approved: 20000,
      claim_status: 'approved',
      insurance_share: 20000,
      patient_share: 4675,
      insurance_paid: 5000,
      insurance_outstanding: 15000,
      patient_paid: 0,
      patient_balance: 4675,
    }),
  );
  assert.equal(financials.insuranceShare, 20000);
  assert.equal(financials.insurancePaid, 5000);
  assert.equal(financials.insOutstanding, 15000);
  assert.equal(financials.patientResponsibility, 4675);
  assert.equal(financials.patientOutstanding, 4675);
  assert.equal(financials.patientPaid, 0);
});

test('legitimate zero coverage is preserved and not treated as missing', () => {
  const financials = recalculateClaimFinancials(
    claimFromBackend({
      approved: 0,
      claim_status: 'approved',
      insurance_share: 0,
      patient_share: BILL,
      insurance_outstanding: 0,
      patient_balance: BILL,
    }),
  );
  assert.equal(financials.insuranceShare, 0);
  assert.equal(financials.approved, 0);
  assert.equal(financials.insOutstanding, 0);
  assert.equal(financials.patientResponsibility, BILL);
});

test('unsaved approved patch does not invent insurance_share', () => {
  const financials = recalculateClaimFinancials(
    claimFromBackend({
      approved: 0,
      claim_status: 'pending',
      insurance_share: 0,
      patient_share: BILL,
    }),
    { approved: 20000 },
  );
  assert.equal(financials.approved, 20000);
  assert.equal(financials.insuranceShare, 0);
});

test('full insurance settlement preserves approved claim status', () => {
  const financials = recalculateClaimFinancials({
    claimStatus: 'approved',
    settlementStatus: 'fully_settled',
    insuranceShare: 80000,
    insurancePaid: 80000,
    insuranceOutstanding: 0,
  });
  assert.equal(financials.claimStatus, 'approved');
  assert.equal(financials.settlementStatus, 'fully_settled');
  assert.equal(financials.insOutstanding, 0);
  assert.equal(financials.patientOutstanding, null);
});
