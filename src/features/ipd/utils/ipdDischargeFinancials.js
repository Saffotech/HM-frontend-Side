/**
 * Discharge financial helpers — prefer backend financial_summary / claim balances.
 * Do not invent clearance from estimate coverage.
 */

function roundMoney(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100) / 100;
}

/** Sum of non-void bill grand_totals from API rows (presentation of issued invoices). */
export function billedGrandTotal(bills = []) {
  return roundMoney(
    (bills ?? [])
      .filter((bill) => bill && bill.status !== 'void')
      .reduce((sum, bill) => sum + (Number(bill.grand_total) || 0), 0),
  ) ?? 0;
}

/**
 * Prefer backend total_unbilled when present.
 * Do not treat preview − billed as authoritative outstanding.
 */
export function unbilledChargeAmount(previewGrandTotal, bills = [], position = null) {
  const fromSummary = roundMoney(position?.total_unbilled);
  if (fromSummary != null) return Math.max(0, fromSummary);
  if (previewGrandTotal == null || previewGrandTotal === '') return null;
  return roundMoney(Math.max(0, Number(previewGrandTotal) - billedGrandTotal(bills)));
}

/** Patient outstanding from backend split / financial_summary only. */
export function patientOutstandingAmount({
  insurancePatientBalance,
  billBalance,
  financialSummary,
} = {}) {
  const fromSummary = roundMoney(financialSummary?.patient_outstanding);
  if (fromSummary != null) return Math.max(0, fromSummary);
  if (insurancePatientBalance != null && insurancePatientBalance !== '') {
    return Math.max(0, roundMoney(insurancePatientBalance) ?? 0);
  }
  if (billBalance != null && billBalance !== '') {
    return Math.max(0, roundMoney(billBalance) ?? 0);
  }
  return null;
}

/** Prefer insurance_outstanding from API; unavailable otherwise. */
export function insuranceOutstandingFromClaim(claim) {
  if (!claim) return null;
  const direct = roundMoney(
    claim.insurance_outstanding ?? claim.insuranceOutstanding,
  );
  return direct != null ? Math.max(0, direct) : null;
}
