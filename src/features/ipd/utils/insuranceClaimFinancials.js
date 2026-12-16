import { confirmedInsuranceCover, insuranceOutstandingAmount } from './insurancePaymentValidation.js';

/**
 * Read claim financial fields from the API. Do not invent coverage or outstanding.
 * Zero is a legitimate value; null/undefined means unavailable.
 */

function numOrNull(...values) {
  for (const value of values) {
    if (value == null || value === '') continue;
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

/**
 * @param {object} claim mapped claim / API claim
 * @param {object} [patch] unsaved form edits (claimed/approved/estimate inputs only)
 */
export function recalculateClaimFinancials(claim, patch = {}) {
  const claimed = numOrNull(patch.claimed, claim?.claimed, claim?.claimed_amount, claim?.claimedAmount);
  const approved = numOrNull(
    patch.approved,
    claim?.approved,
    claim?.approved_amount,
    claim?.approvedAmount,
  );
  const estimate = numOrNull(
    patch.estimateAmount,
    claim?.estimateAmount,
    claim?.estimate_amount,
  );

  // Backend-calculated only — never derive from estimate/claimed/approved.
  const patientResponsibility = numOrNull(
    claim?.patient_share,
    claim?.patientShare,
  );
  const insOutstanding = insuranceOutstandingAmount(claim ?? {});
  // Claim/split APIs: patient_balance = remaining patient outstanding.
  // History insurance DTO patient_balance is contribution — map via patientBillingHistoryMapper instead.
  const patientOutstanding = numOrNull(
    claim?.patient_balance,
    claim?.patientBalance,
  );
  const hospitalOutstanding = numOrNull(
    claim?.hospital_outstanding,
    claim?.hospitalOutstanding,
  );
  const insuranceShare = confirmedInsuranceCover(claim ?? {});
  const insurancePaid = numOrNull(
    claim?.insurance_paid,
    claim?.insurancePaid,
    claim?.insurance_received,
    claim?.insuranceReceived,
  );
  const patientPaid = numOrNull(
    claim?.patient_paid_total,
    claim?.patientPaidTotal,
    claim?.patient_paid,
    claim?.patientPaid,
  );
  const settlementStatus =
    claim?.settlement_status ?? claim?.settlementStatus ?? null;
  const responsibilityProvisional =
    claim?.responsibility_provisional ?? claim?.responsibilityProvisional ?? null;
  const claimStatus =
    claim?.claim_status ?? claim?.claimStatus ?? null;

  const notApproved =
    claimed != null && approved != null ? Math.max(0, claimed - approved) : null;

  return {
    claimed,
    approved,
    estimate,
    notApproved,
    patientResponsibility,
    insOutstanding,
    patientOutstanding,
    hospitalOutstanding,
    insuranceShare,
    insurancePaid,
    patientPaid,
    settlementStatus,
    responsibilityProvisional,
    claimStatus,
  };
}
