/** IPD Insurance Claim — status values, labels, and transition rules (backend-aligned). */

export const CLAIM_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
};

export const CLAIM_STATUS_LABELS = {
  [CLAIM_STATUS.PENDING]: 'Pending',
  [CLAIM_STATUS.APPROVED]: 'Approved',
  [CLAIM_STATUS.REJECTED]: 'Rejected',
};

/** Explicit actions. Amount edits are resolved by the backend. */
export const ALLOWED_CLAIM_TRANSITIONS = {
  [CLAIM_STATUS.PENDING]: [CLAIM_STATUS.REJECTED],
  [CLAIM_STATUS.APPROVED]: [],
  [CLAIM_STATUS.REJECTED]: [CLAIM_STATUS.PENDING],
};

export function normalizeClaimStatus(status) {
  return String(status || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

export function getClaimStatusLabel(status) {
  const key = normalizeClaimStatus(status);
  return CLAIM_STATUS_LABELS[key] ?? '—';
}

export function canTransitionClaimStatus(fromStatus, toStatus) {
  const from = normalizeClaimStatus(fromStatus);
  const to = normalizeClaimStatus(toStatus);
  const allowed = ALLOWED_CLAIM_TRANSITIONS[from] ?? [];
  return allowed.includes(to);
}

export function claimStatusChipClass(status) {
  const key = normalizeClaimStatus(status);
  if (key === CLAIM_STATUS.APPROVED) return 'ipd-ins-chip--active';
  if (key === CLAIM_STATUS.REJECTED) return 'ipd-ins-chip--pending';
  return 'ipd-ins-chip--warn';
}

export function validateRejectTransition(reason) {
  return String(reason ?? '').trim() ? null : 'Rejection reason is required.';
}

export function validateUpdateApprovedAmount(policyCoverageAmount, approvedAmount) {
  const coverage = Number(policyCoverageAmount);
  const approved = Number(approvedAmount);
  if (!Number.isFinite(approved) || approved < 0) return 'Enter a valid approved amount.';
  if (coverage > 0 && approved > coverage + 0.009) {
    return 'Approved amount cannot exceed the policy coverage amount.';
  }
  return null;
}
