/**
 * Map insurance API payloads into the shapes already used by IPD insurance UI.
 * Field names accept snake_case or camelCase until the backend contract is frozen.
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

function roundMoney(amount) {
  return Math.round((Number(amount) || 0) * 100) / 100;
}

function resolveInsuranceBillPendingDue(row = {}) {
  const backendBalance = pick(row, 'patient_balance', 'patientBalance');
  if (backendBalance != null) return roundMoney(backendBalance);
  const totalBill = Number(pick(row, 'net_bill', 'netBill', 'total_bill', 'totalBill') ?? 0);
  const approved = Number(pick(row, 'approved', 'approved_amount') ?? 0);
  const estimateRaw = pick(row, 'estimate_amount', 'estimateAmount');
  const estimate =
    estimateRaw != null && estimateRaw !== '' ? Number(estimateRaw) : null;
  const claimedRaw = pick(row, 'claimed', 'claimed_amount', 'claimedAmount');
  const claimed =
    claimedRaw != null && claimedRaw !== '' ? Number(claimedRaw) : 0;
  const patientPaid = Number(pick(row, 'patient_paid', 'patientPaid') ?? 0);
  const insuranceCover =
    estimate != null && Number.isFinite(estimate) && estimate > 0
      ? estimate
      : Number.isFinite(claimed) && claimed > 0
        ? claimed
        : 0;

  // The list total already includes GST. Do not add tax again.
  if (insuranceCover > 0) {
    return Math.max(0, roundMoney(totalBill - insuranceCover - patientPaid));
  }

  const patientResponsibility = pick(row, 'patient_responsibility', 'patientResponsibility');
  const responsibility =
    patientResponsibility != null && patientResponsibility !== ''
      ? Number(patientResponsibility)
      : Math.max(0, totalBill - approved);

  return Math.max(0, roundMoney(responsibility - patientPaid));
}

export function mapInsuranceBillRow(row = {}) {
  const totalBill = Number(pick(row, 'net_bill', 'netBill', 'total_bill', 'totalBill') ?? 0);
  const claimedRaw = pick(row, 'claimed', 'claimed_amount', 'claimedAmount');
  const claimedAmount =
    claimedRaw != null && claimedRaw !== '' ? Number(claimedRaw) : null;
  const estimateRaw = pick(row, 'estimate_amount', 'estimateAmount');
  const estimateAmount =
    estimateRaw != null && estimateRaw !== '' ? Number(estimateRaw) : null;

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
    claimedAmount:
      claimedAmount != null && Number.isFinite(claimedAmount) ? claimedAmount : null,
    approved: Number(pick(row, 'approved', 'approved_amount') ?? 0),
    estimateAmount:
      estimateAmount != null && Number.isFinite(estimateAmount)
        ? estimateAmount
        : null,
    pendingDue: resolveInsuranceBillPendingDue(row),
    claimLabel: pick(row, 'claim_label', 'claimLabel', 'status_label') ?? '—',
  };
}

export function mapInsuranceClaim(row = {}) {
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
    claimed: Number(pick(row, 'claimed', 'claimed_amount', 'claimedAmount') ?? 0),
    estimateAmount: pick(row, 'estimate_amount', 'estimateAmount') ?? null,
    approved: Number(pick(row, 'approved', 'approved_amount') ?? 0),
    netBill: Number(pick(row, 'net_bill', 'netBill') ?? 0),
    patientPaid: Number(pick(row, 'patient_paid', 'patientPaid') ?? 0),
    insurancePaid: Number(pick(row, 'insurance_paid', 'insurancePaid') ?? 0),
    patientResponsibility: pick(
      row,
      'patient_responsibility',
      'patientResponsibility',
    ),
    statusLabel: pick(row, 'status_label', 'statusLabel', 'claim_label') ?? '—',
    createdLabel: pick(row, 'createdLabel', 'created_at') ?? '—',
    charges: row.charges ?? [],
    dailyCharges: row.dailyCharges ?? row.daily_charges ?? [],
    responsibilityLines:
      row.responsibilityLines ?? row.responsibility_lines ?? [],
    insurancePayments: row.insurancePayments ?? row.insurance_payments ?? [],
    patientPayments: row.patientPayments ?? row.patient_payments ?? [],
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
    raw.includes('co-pay') ||
    raw.includes('pay_and_claim') ||
    raw.includes('pay-and-claim') ||
    raw === 'insurance_copay'
  ) {
    return 'insurance_copay';
  }
  if (raw === 'self' || raw === 'self_pay' || raw === 'self-pay') {
    return 'self';
  }
  return null;
}
