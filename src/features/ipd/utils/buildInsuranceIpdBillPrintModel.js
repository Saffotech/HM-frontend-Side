import { confirmedInsuranceCover, insuranceOutstandingAmount } from './insurancePaymentValidation.js';
/** Build insurance IPD final bill / claim statement print payload from available data. */

import { isDiscountCharge } from './insuranceChargeHeads.js';

function formatBillDate(label) {
  if (!label) {
    return new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  return String(label);
}

function parseAgeGender(ageGender) {
  const parts = String(ageGender || '')
    .split('·')
    .map((s) => s.trim());
  const age = parts[0]?.replace(/\s*y\s*$/i, '') || null;
  const gender = parts[1] || null;
  return { age, gender };
}

function numOrNull(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Prefer backend split fields; never invent coverage from estimate/claimed. */
function firstFinite(...values) {
  for (const value of values) {
    const n = numOrNull(value);
    if (n != null) return n;
  }
  return null;
}

export function buildInsuranceIpdBillPrintModel({
  claim,
  patient,
  charges = [],
  grossBill = 0,
  useInsurance = true,
}) {
  if (!claim) return null;

  const chargeRows = charges.filter((row) => !isDiscountCharge(row));
  const discountRow = charges.find((row) => isDiscountCharge(row));
  const discount =
    numOrNull(discountRow?.amount) ?? numOrNull(claim.discount) ?? 0;

  const lineItems = chargeRows.map((row) => {
    const amount = numOrNull(row.amount) ?? 0;
    return {
      description: row.label,
      qty: 1,
      rate: amount,
      amount,
    };
  });

  const grossBeforeDiscount = lineItems.reduce((sum, row) => sum + row.amount, 0);
  const netFromCharges = Math.max(0, grossBeforeDiscount - discount);
  const netHospitalBill =
    grossBill > 0 ? Math.max(0, grossBill) : netFromCharges;

  const { age, gender } = parseAgeGender(claim.ageGender);

  const claimed = firstFinite(claim.claimed, claim.claimedAmount, claim.claimed_amount);
  const approved = firstFinite(claim.approved, claim.approvedAmount, claim.approved_amount);
  const insuranceCovered = confirmedInsuranceCover(claim);
  const patientShare = firstFinite(
    claim.patientShare,
    claim.patient_share,
    claim.patientResponsibility,
    claim.patient_responsibility,
  );
  const patientOutstanding = firstFinite(
    claim.patientBalance,
    claim.patient_balance,
    claim.patientOutstanding,
  );
  const patientPaid = firstFinite(
    claim.patientPaidTotal,
    claim.patient_paid_total,
    claim.patientPaid,
    claim.patient_paid,
  );
  const insReceived = firstFinite(
    claim.insurancePaid,
    claim.insurance_paid,
    claim.insReceived,
    claim.insurance_received,
  );
  const insOutstanding = insuranceOutstandingAmount(claim);
  const claimStatus =
    claim.claimStatus ??
    claim.claim_status ??
    null;

  return {
    document_title: 'IPD INSURANCE FINAL BILL / CLAIM STATEMENT',
    bill_number: claim.ipdId || null,
    bill_date: formatBillDate(claim.dischargeDate || claim.createdLabel),
    payment_mode: useInsurance
      ? claim.coverage || 'Insurance'
      : 'Self Pay',
    claim_id: claim.id || null,
    coverage: claim.coverage || null,
    patient: {
      name: claim.patientName || null,
      patient_id: claim.uhid || null,
      age,
      gender,
      age_gender: claim.ageGender || null,
      phone: patient?.phone || null,
    },
    admission: {
      ipd_id: claim.ipdId || null,
      admission_date: claim.admissionDate || null,
      discharge_date: claim.dischargeDate || null,
      doctor: claim.doctor || null,
      ward_room: claim.wardRoom || null,
    },
    insurance: useInsurance
      ? {
          company: claim.insurer || null,
          policy_no: claim.policyNo || null,
          policy_holder: claim.policyHolder || null,
          relationship: claim.relationship || null,
          claimed: claimed,
          estimate_amount: firstFinite(claim.estimateAmount, claim.estimate_amount),
          policy_status: claim.policyStatus || null,
        }
      : null,
    line_items: lineItems,
    gross_before_discount: grossBeforeDiscount,
    discount,
    net_hospital_bill: netHospitalBill,
    summary: {
      total_hospital_bill: netHospitalBill,
      claim_amount: claimed,
      approved_amount: approved,
      insurance_covered: insuranceCovered,
      ins_received: insReceived,
      ins_outstanding: insOutstanding,
      patient_responsibility: patientShare,
      patient_paid: patientPaid,
      patient_outstanding: patientOutstanding,
      claim_status: claimStatus,
      ins_payment_status: claim.insPaymentLabel || null,
      patient_payment_status: claim.patientPaymentLabel || null,
      patient_amount_due: patientOutstanding,
      insurance_amount_pending: insOutstanding,
      // Missing balances stay null — print sheet shows N/A, not invented zeros.
      no_patient_due: patientOutstanding == null ? null : patientOutstanding <= 0,
      no_insurance_pending: insOutstanding == null ? null : insOutstanding <= 0,
    },
  };
}
