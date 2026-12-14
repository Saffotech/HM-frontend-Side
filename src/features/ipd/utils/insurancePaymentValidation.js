/**
 * Insurance settlement payment checks.
 * Outstanding is derived from existing claim fields. Approval is not treated as money received.
 */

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

export function insuranceShareAmount(claim = {}) {
  const share = firstFiniteNumber(claim.insurance_share, claim.insuranceShare);
  if (share != null && share >= 0) return roundMoney(share);
  const approved = firstFiniteNumber(claim.approved, claim.approved_amount, claim.approvedAmount);
  if (approved != null && approved > 0) return roundMoney(approved);
  const estimate = firstFiniteNumber(claim.estimateAmount, claim.estimate_amount);
  if (estimate != null && estimate > 0) return roundMoney(estimate);
  const claimed = firstFiniteNumber(claim.claimed, claim.claimed_amount, claim.claimedAmount);
  return claimed != null && claimed > 0 ? roundMoney(claimed) : 0;
}

export function insuranceReceivedAmount(claim = {}) {
  const received = firstFiniteNumber(claim.insurancePaid, claim.insurance_paid);
  if (received != null) return roundMoney(Math.max(0, received));
  const payments = claim.insurancePayments ?? claim.insurance_payments ?? [];
  return roundMoney(
    payments.reduce((sum, row) => sum + (Number(row?.amount) || 0), 0),
  );
}

export function insuranceOutstandingAmount(claim = {}) {
  return roundMoney(Math.max(0, insuranceShareAmount(claim) - insuranceReceivedAmount(claim)));
}

export function validateInsurancePaymentAmount(rawAmount, outstanding) {
  const trimmed = String(rawAmount ?? '').trim();
  if (!trimmed) return 'Enter a valid amount';
  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount <= 0) return 'Enter a valid amount';
  const cap = Number(outstanding);
  if (Number.isFinite(cap) && cap >= 0 && amount - cap > 0.009) {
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
