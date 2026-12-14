/**
 * Discharge financial warnings from existing bill preview, bills, and insurance claim data.
 * Insurer pending settlement is informational and does not block discharge.
 */

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function billedGrandTotal(bills = []) {
  return roundMoney(
    (bills ?? [])
      .filter((bill) => bill && bill.status !== 'void')
      .reduce((sum, bill) => sum + (Number(bill.grand_total) || 0), 0),
  );
}

export function unbilledChargeAmount(previewGrandTotal, bills = []) {
  return roundMoney(Math.max(0, Number(previewGrandTotal) - billedGrandTotal(bills)));
}

export function patientOutstandingAmount({ insurancePatientBalance, billBalance } = {}) {
  if (insurancePatientBalance != null && insurancePatientBalance !== '') {
    return roundMoney(Math.max(0, Number(insurancePatientBalance) || 0));
  }
  return roundMoney(Math.max(0, Number(billBalance) || 0));
}

export function insuranceOutstandingFromClaim(claim) {
  if (!claim) return 0;
  const shareRaw = claim.insurance_share ?? claim.insuranceShare;
  const share = Number(shareRaw);
  if (!Number.isFinite(share) || share < 0) return 0;
  const received = Number(claim.insurance_paid ?? claim.insurancePaid ?? 0) || 0;
  return roundMoney(Math.max(0, share - received));
}
