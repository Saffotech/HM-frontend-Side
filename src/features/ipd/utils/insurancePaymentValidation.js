/**
 * Insurance settlement payment checks against authoritative backend balances.
 * Do not derive coverage from estimate or policy limit.
 */

import { CLAIM_STATUS, normalizeClaimStatus } from './claimStatusConstants.js';

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function firstFiniteNumber(...values) {
  for (const value of values) {
    if (value == null || value === '') continue;
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

/** Authoritative insurance share only — never invent from estimate/claimed. */
export function insuranceShareAmount(claim = {}) {
  const share = firstFiniteNumber(
    claim.insurance_share,
    claim.insuranceShare,
  );
  return share != null && share >= 0 ? roundMoney(share) : null;
}

export function insuranceReceivedAmount(claim = {}) {
  const received = firstFiniteNumber(
    claim.insurance_paid,
    claim.insurancePaid,
    claim.insuranceReceived,
    claim.insurance_received,
  );
  if (received != null) return roundMoney(Math.max(0, received));
  return null;
}

/** Confirmed cover for display, with the approval fallback for older responses. */
export function confirmedInsuranceCover(claim = {}) {
  if (normalizeClaimStatus(claim.claim_status ?? claim.claimStatus) !== CLAIM_STATUS.APPROVED) return 0;
  return insuranceShareAmount(claim) ?? firstFiniteNumber(
    claim.approved_amount,
    claim.approvedAmount,
    claim.approved,
  );
}

/** Use the API balance first, then confirmed share less receipts when both are available. */
export function insuranceOutstandingAmount(claim = {}) {
  const outstanding = firstFiniteNumber(
    claim.insurance_outstanding,
    claim.insuranceOutstanding,
  );
  if (outstanding != null) return roundMoney(Math.max(0, outstanding));
  if (normalizeClaimStatus(claim.claim_status ?? claim.claimStatus) !== CLAIM_STATUS.APPROVED) return null;
  const share = insuranceShareAmount(claim);
  const received = insuranceReceivedAmount(claim);
  return share == null || received == null ? null : roundMoney(Math.max(0, share - received));
}

export function validateInsurancePaymentAmount(rawAmount, outstanding) {
  const trimmed = String(rawAmount ?? '').trim();
  if (!trimmed) return 'Enter a valid amount';
  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount <= 0) return 'Enter a valid amount';
  if (outstanding == null || outstanding === '') {
    return 'Insurance outstanding balance is unavailable. Refresh and try again.';
  }
  const cap = Number(outstanding);
  if (!Number.isFinite(cap) || cap < 0) {
    return 'Insurance outstanding balance is unavailable. Refresh and try again.';
  }
  if (amount - cap > 0.009) {
    return `Payment cannot exceed the insurance outstanding balance of ${roundMoney(cap)}`;
  }
  return null;
}

export function insurancePaymentWasRecorded(beforePayments, afterPayments, amount) {
  const beforeIds = new Set((beforePayments ?? []).map((row) => row?.id).filter(Boolean));
  return (afterPayments ?? []).some((row) => {
    if (row?.id && beforeIds.has(row.id)) return false;
    return Math.abs(Number(row?.amount) - Number(amount)) <= 0.009;
  });
}
