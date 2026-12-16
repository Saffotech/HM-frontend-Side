/**
 * Map insurance API payloads into the shapes already used by IPD insurance UI.
 * Field names accept snake_case or camelCase. Do not invent financial totals.
 */

import { formatPersonName } from '@/shared/utils/formatPersonName';

function displayPerson(value, fallback = '—') {
  if (value == null || value === '') return fallback;
  return formatPersonName(value) || fallback;
}

function pick(row, ...keys) {
  for (const key of keys) {
    if (row?.[key] != null && row[key] !== '') return row[key];
  }
  return undefined;
}

function numOrNull(...values) {
  for (const value of values) {
    if (value == null || value === '') continue;
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export function mapInsurancePatientRow(row = {}) {
  // Never treat API `id` as patient id — for insurance/admission lists it is often admission id.
  const patientKey = pick(
    row,
    'patient_id',
    'patientId',
    'patient_uid',
    'patientUid',
    'uhid',
  );
  return {
    id: patientKey,
    patientId: pick(row, 'patient_id', 'patientId') ?? null,
    admissionId: pick(row, 'admission_id', 'admissionId') ?? null,
    claimId: pick(row, 'claim_id', 'claimId') ?? null,
    patientName: displayPerson(pick(row, 'patient_name', 'patientName')),
    ageGender: pick(row, 'age_gender', 'ageGender') ?? '—',
    uhid: pick(row, 'uhid', 'patient_uid', 'patientUid') ?? '—',
    coverage: pick(row, 'coverage') ?? 'Cashless Insurance',
    insurer: pick(row, 'insurer', 'insurance_company') ?? '—',
    policyNo: pick(row, 'policy_no', 'policyNo') ?? '—',
    availableSi: pick(row, 'available_si', 'availableSi') ?? null,
    policyStatus: pick(row, 'policy_status', 'policyStatus') ?? 'Active',
  };
}

export function mapInsuranceBillRow(row = {}) {
  const totalBill = numOrNull(row.net_bill, row.netBill, row.total_bill, row.totalBill);
  const claimedAmount = numOrNull(row.claimed, row.claimed_amount, row.claimedAmount);
  const estimateAmount = numOrNull(row.estimate_amount, row.estimateAmount);
  const approved = numOrNull(row.approved, row.approved_amount, row.approvedAmount);
  const pendingDue = numOrNull(row.patient_balance, row.patientBalance);

  return {
    id: pick(row, 'id', 'claim_id', 'claimId'),
    admissionId: pick(row, 'admission_id', 'admissionId') ?? null,
    patientId: pick(row, 'patient_id', 'patientId'),
    ipdId: pick(row, 'ipd_id', 'ipdId', 'admission_no') ?? '—',
    patientName: displayPerson(pick(row, 'patient_name', 'patientName')),
    uhid: pick(row, 'uhid', 'patient_uid') ?? '—',
    ageGender: pick(row, 'age_gender', 'ageGender') ?? '—',
    admitted: pick(row, 'admitted', 'admission_date', 'admissionDate') ?? '—',
    doctor: displayPerson(pick(row, 'doctor', 'doctor_name')),
    wardRoom: pick(row, 'ward_room', 'wardRoom') ?? '—',
    coverage: pick(row, 'coverage') ?? 'Cashless Insurance',
    totalBill,
    netBill: totalBill,
    claimedAmount,
    approved: approved ?? 0,
    estimateAmount,
    pendingDue,
    claimStatus: pick(row, 'claim_status', 'claimStatus') ?? null,
    insuranceShare: numOrNull(row.insurance_share, row.insuranceShare),
    insurancePaid: numOrNull(
      row.insurance_paid,
      row.insurancePaid,
      row.insurance_received,
      row.insuranceReceived,
    ),
    insuranceOutstanding: numOrNull(row.insurance_outstanding, row.insuranceOutstanding),
    patientShare: numOrNull(row.patient_share, row.patientShare),
    hospitalOutstanding: numOrNull(row.hospital_outstanding, row.hospitalOutstanding),
    settlementStatus: pick(row, 'settlement_status', 'settlementStatus') ?? null,
    claimLabel: pick(row, 'claim_label', 'claimLabel', 'status_label') ?? '—',
  };
}

export function mapInsuranceClaim(row = {}) {
  const financials = row.financials ?? null;
  return {
    ...row,
    id: pick(row, 'id', 'claim_id', 'claimId'),
    patientId: pick(row, 'patient_id', 'patientId') ?? null,
    admissionId: pick(row, 'admission_id', 'admissionId') ?? null,
    ipdId: pick(row, 'ipd_id', 'ipdId', 'admission_no') ?? '—',
    patientName: displayPerson(pick(row, 'patient_name', 'patientName')),
    uhid: pick(row, 'uhid', 'patient_uid') ?? '—',
    ageGender: pick(row, 'age_gender', 'ageGender') ?? '—',
    admissionDate: pick(row, 'admission_date', 'admissionDate') ?? '—',
    dischargeDate: pick(row, 'discharge_date', 'dischargeDate') ?? '—',
    doctor: displayPerson(pick(row, 'doctor', 'doctor_name')),
    wardRoom: pick(row, 'ward_room', 'wardRoom') ?? '—',
    insurer: pick(row, 'insurer', 'insurance_company') ?? '—',
    policyNo: pick(row, 'policy_no', 'policyNo') ?? '—',
    policyHolder: pick(row, 'policy_holder', 'policyHolder') ?? '—',
    relationship: pick(row, 'relationship') ?? '—',
    memberId: pick(row, 'member_id', 'memberId') ?? null,
    policyStatus: pick(row, 'policy_status', 'policyStatus') ?? 'Active',
    coverage: pick(row, 'coverage') ?? 'Cashless Insurance',
    claimed: numOrNull(row.claimed, row.claimed_amount, row.claimedAmount) ?? 0,
    claimedAmount: numOrNull(row.claimed, row.claimed_amount, row.claimedAmount),
    estimateAmount: numOrNull(row.estimate_amount, row.estimateAmount),
    approved: numOrNull(row.approved, row.approved_amount, row.approvedAmount) ?? 0,
    approvedAmount: numOrNull(row.approved, row.approved_amount, row.approvedAmount),
    claimStatus: pick(row, 'claim_status', 'claimStatus') ?? null,
    claim_status: pick(row, 'claim_status', 'claimStatus') ?? null,
    netBill: numOrNull(row.net_bill, row.netBill) ?? 0,
    patientPaid: numOrNull(row.patient_paid, row.patientPaid) ?? 0,
    patientPaidTotal: numOrNull(row.patient_paid_total, row.patientPaidTotal),
    insurancePaid:
      numOrNull(
        row.insurance_paid,
        row.insurancePaid,
        row.insurance_received,
        row.insuranceReceived,
      ) ?? 0,
    insuranceShare: numOrNull(row.insurance_share, row.insuranceShare),
    patientShare: numOrNull(row.patient_share, row.patientShare),
    patientBalance: numOrNull(row.patient_balance, row.patientBalance),
    insuranceOutstanding: numOrNull(row.insurance_outstanding, row.insuranceOutstanding),
    hospitalOutstanding: numOrNull(row.hospital_outstanding, row.hospitalOutstanding),
    settlementStatus: pick(row, 'settlement_status', 'settlementStatus') ?? null,
    responsibilityProvisional:
      pick(row, 'responsibility_provisional', 'responsibilityProvisional') ?? null,
    // Only the explicit patient_responsibility fields — never fall back to patient_share
    // (backend leaves patient_responsibility null while provisional / unapproved).
    patientResponsibility: numOrNull(
      row.patient_responsibility,
      row.patientResponsibility,
    ),
    rejectionReason: pick(row, 'rejection_reason', 'rejectionReason') ?? null,
    statusLabel: pick(row, 'status_label', 'statusLabel', 'claim_label') ?? '—',
    createdLabel: pick(row, 'createdLabel', 'created_at') ?? '—',
    charges: row.charges ?? [],
    dailyCharges: row.dailyCharges ?? row.daily_charges ?? [],
    responsibilityLines:
      row.responsibilityLines ?? row.responsibility_lines ?? [],
    insurancePayments: row.insurancePayments ?? row.insurance_payments ?? [],
    patientPayments: row.patientPayments ?? row.patient_payments ?? [],
    financials,
  };
}

/** Map GET /ipd/admissions/{id}/billing financials block when present. */
export function mapAdmissionBillingFinancials(bundle = {}) {
  const financials = bundle.financials ?? null;
  if (!financials || typeof financials !== 'object') return null;
  return {
    scope: financials.scope ?? null,
    ...financials,
  };
}

export function paymentTypeFromRecord(record) {
  const raw = String(
    record?.payment_type ??
      record?.paymentType ??
      record?.coverage_type ??
      record?.claim_type ??
      '',
  )
    .trim()
    .toLowerCase();

  if (
    raw.includes('cashless') ||
    raw === 'insurance_cashless' ||
    raw === 'insurance'
  ) {
    return 'insurance_cashless';
  }
  if (
    raw.includes('copay') ||
    raw.includes('pay_and_claim') ||
    raw === 'insurance_copay'
  ) {
    return 'insurance_copay';
  }
  return 'self';
}
