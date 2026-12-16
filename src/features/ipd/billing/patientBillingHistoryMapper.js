/**
 * Map live `/ipd/patients/{id}/billing-history` payloads for the IPD ledger UI.
 * Summary values are taken from the API and are never recomputed here.
 */

export const HISTORY_PAGE_SIZES = [10, 20, 50, 100];
export const HISTORY_DEFAULT_LIMIT = 20;
export const HISTORY_MAX_LIMIT = 100;

export const HISTORY_RECORD_TYPES = [
  { value: '', label: 'All records' },
  { value: 'bill', label: 'Bill' },
  { value: 'payment', label: 'Payment' },
  { value: 'charge', label: 'Charge' },
  { value: 'insurance', label: 'Insurance' },
];

export const HISTORY_STATUSES = ['Paid', 'Pending', 'Cancelled'];

const RECORD_TYPE_LABEL = {
  bill: 'Bill',
  payment: 'Payment',
  charge: 'Charge',
  insurance: 'Insurance',
};

export function isNumericId(value) {
  return /^[1-9]\d*$/.test(String(value ?? '').trim());
}

export function clampHistoryLimit(limit) {
  const parsed = Number(limit);
  if (!Number.isFinite(parsed)) return HISTORY_DEFAULT_LIMIT;
  return Math.min(HISTORY_MAX_LIMIT, Math.max(1, Math.trunc(parsed)));
}

export function buildBillingHistoryParams({
  admissionId,
  recordType,
  search,
  fromDate,
  toDate,
  status,
  page,
  limit,
} = {}) {
  return {
    admission_id: isNumericId(admissionId) ? String(admissionId) : undefined,
    record_type: recordType || undefined,
    search: String(search ?? '').trim() || undefined,
    from_date: fromDate || undefined,
    to_date: toDate || undefined,
    status: status || undefined,
    page: Math.max(1, Number(page) || 1),
    limit: clampHistoryLimit(limit),
  };
}

export function formatIpdHistoryCurrency(amount, { empty = '—' } = {}) {
  if (amount == null || amount === '') return empty;
  const value = Number(amount);
  if (!Number.isFinite(value)) return empty;
  const formatted = Math.abs(value).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

export function titleCasePaymentMode(mode) {
  const key = String(mode || '').trim().toLowerCase();
  if (!key) return '';
  if (key === 'upi') return 'UPI';
  return key.charAt(0).toUpperCase() + key.slice(1);
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function mapAdmission(row = {}) {
  return {
    admissionId: row.admission_id ?? null,
    admissionNo: row.admission_no ?? null,
    admittedAt: row.admitted_at ?? null,
    dischargedAt: row.discharged_at ?? null,
    doctor: row.doctor ?? null,
    department: row.department ?? null,
    wardName: row.ward_name ?? null,
    bedNumber: row.bed_number ?? null,
    status: row.status ?? null,
  };
}

function mapInsurance(row = {}) {
  // History insurance DTO does not expose estimate_amount — never invent it.
  // patient_balance on this DTO is patient contribution (patient_payable), not remaining due.
  const contribution =
    row.patient_contribution ?? row.patient_balance ?? null;
  return {
    claimId: row.claim_id ?? null,
    provider: row.provider ?? null,
    policyNo: row.policy_no ?? null,
    claimStatus: row.claim_status ?? row.claimStatus ?? null,
    claimedAmount: row.claimed_amount ?? null,
    approvedAmount: row.approved_amount ?? row.approvedAmount ?? null,
    estimateAmount: row.estimate_amount ?? null,
    coverageApplied: row.coverage_applied ?? null,
    insuranceReceived: row.insurance_received ?? null,
    patientContribution: contribution,
    insuranceReceivable: row.insurance_receivable ?? null,
  };
}

/**
 * Approved claim amount only. Legitimate zero stays 0.
 * Never substitute estimate or policy coverage.
 */
export function insuranceApprovedDisplayAmount(claim = {}) {
  if (claim?.approvedAmount == null || claim.approvedAmount === '') return null;
  const approved = Number(claim.approvedAmount);
  return Number.isFinite(approved) ? approved : null;
}

function mapRecord(row = {}) {
  const recordType = String(row.record_type || '').toLowerCase();
  const status = row.status ?? null;
  const hasInvoice = row.bill_id != null;
  return {
    id: row.id ?? `${recordType}:${row.bill_id ?? row.receipt_no ?? ''}`,
    recordType,
    recordTypeLabel: RECORD_TYPE_LABEL[recordType] || row.record_type || 'Record',
    occurredAt: row.occurred_at ?? null,
    billId: row.bill_id ?? null,
    billNumber: row.bill_number ?? null,
    receiptNo: row.receipt_no ?? null,
    description: row.description ?? '',
    category: row.category ?? null,
    totalAmount: row.total_amount ?? null,
    paidAmount: row.paid_amount ?? null,
    balanceAmount: row.balance_amount ?? null,
    paymentMode: row.payment_mode ?? null,
    status: recordType === 'charge' && !hasInvoice && ['billed', 'unbilled'].includes(String(status).toLowerCase())
      ? 'Recorded'
      : status,
    reference: row.reference ?? null,
    admissionId: row.admission_id ?? null,
    countsTowardSummary: Boolean(row.counts_toward_summary),
  };
}

export function mapBillingHistoryResponse(raw = {}) {
  const patient = raw.patient ?? {};
  const admissions = asArray(raw.admissions).map(mapAdmission);
  const selectedAdmissionId = raw.selected_admission_id ?? null;
  const selectedAdmission =
    admissions.find((row) => row.admissionId != null && String(row.admissionId) === String(selectedAdmissionId)) ?? null;

  return {
    patient: {
      id: patient.patient_id ?? null,
      name: patient.name ?? '',
      uhid: patient.uhid ?? null,
    },
    selectedAdmissionId,
    admissions,
    selectedAdmission,
    summary: raw.summary ?? null,
    insurance: asArray(raw.insurance).map(mapInsurance),
    records: asArray(raw.records).map(mapRecord),
    total: Number(raw.total ?? 0) || 0,
    page: Number(raw.page ?? 1) || 1,
    limit: clampHistoryLimit(raw.limit ?? HISTORY_DEFAULT_LIMIT),
  };
}

export function recordDisplayAmount(record) {
  if (!record) return null;
  if (record.recordType === 'payment') return record.paidAmount;
  if (
    record.recordType === 'insurance' &&
    String(record.category || '').toLowerCase() === 'insurance_payment'
  ) {
    return record.paidAmount ?? record.totalAmount;
  }
  return record.totalAmount;
}

export function recordReference(record) {
  if (!record) return '—';
  if (record.recordType === 'payment') {
    return record.receiptNo || record.reference || record.billNumber || '—';
  }
  if (record.recordType === 'bill') return record.billNumber || '—';
  if (record.recordType === 'insurance') return record.reference || '—';
  return record.billNumber || record.reference || '—';
}

export function recordDescription(record) {
  if (!record) return '—';
  if (record.recordType === 'payment') {
    const mode = titleCasePaymentMode(record.paymentMode || record.description);
    const bill = record.billNumber ? ` · ${record.billNumber}` : '';
    return `${mode || 'Payment'} payment${bill}`;
  }
  if (record.recordType === 'charge') {
    const category = record.category ? ` · ${record.category}` : '';
    return `${record.description || 'Charge'}${category}`;
  }
  if (record.recordType === 'insurance') {
    const categoryKey = String(record.category || '').toLowerCase();
    if (categoryKey === 'insurance_payment') {
      const mode = titleCasePaymentMode(record.paymentMode);
      return mode
        ? `Insurance payment · ${mode}`
        : (record.description || 'Insurance payment');
    }
    const category = record.category ? ` · ${record.category}` : '';
    return `${record.description || 'Insurance claim'}${category}`;
  }
  return record.description || 'IPD invoice';
}

export function statusBadgeVariant(status) {
  const key = String(status || '').trim().toLowerCase();
  if (['paid', 'received', 'settled', 'approved', 'billed'].includes(key)) return 'success';
  if (['partly paid', 'pending', 'unbilled', 'draft'].includes(key)) return 'warning';
  if (['outstanding', 'cancelled', 'rejected'].includes(key)) return 'danger';
  return 'default';
}

export function insuranceForRecord(record, insurance = []) {
  const match = String(record?.id || '').match(/^insurance:(\d+)$/);
  if (!match) return null;
  return insurance.find((row) => Number(row.claimId) === Number(match[1])) ?? null;
}

export function hasHistoryFilters({ search, recordType, status, fromDate, toDate } = {}) {
  return Boolean(
    String(search ?? '').trim() || recordType || status || fromDate || toDate,
  );
}
