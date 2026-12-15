/**
 * IPD patient billing history — live `/ipd/patients/{id}/billing-history`.
 */

import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Printer,
  Receipt,
  Search,
  X,
} from 'lucide-react';
import { Badge, Button, EmptyState, QueryFeedback } from '@/shared/components/common';
import { ROUTES } from '@/shared/constants';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { classifyApiError } from '@/shared/errors/errorClassification';
import IpdPageHeader from '@/features/ipd/components/IpdPageHeader';
import IpdStatusBadge from '@/features/ipd/components/IpdStatusBadge';
import {
  useIpdAdmissionDetailQuery,
  useIpdBillPreviewQuery,
  useIpdPatientBillingHistoryQuery,
} from '@/features/ipd/hooks/useIpdQuery';
import useIpdBackNavigation from '@/features/ipd/hooks/useIpdBackNavigation';
import { useIpdPermissionSet } from '@/features/ipd/hooks/useIpdPermission';
import { formatIpdDateTime } from '@/features/ipd/utils/ipdFormat';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import {
  HISTORY_DEFAULT_LIMIT,
  HISTORY_PAGE_SIZES,
  HISTORY_STATUSES,
  buildBillingHistoryParams,
  hasHistoryFilters,
  insuranceApprovedDisplayAmount,
  insuranceForRecord,
  isNumericId,
  mapBillingHistoryResponse,
  recordDescription,
  recordDisplayAmount,
  recordReference,
  statusBadgeVariant,
  titleCasePaymentMode,
} from '@/features/ipd/billing/patientBillingHistoryMapper';
import '../styles/patientBillingHistory.css';
import { formatCurrency } from '@/shared/utils/formatCurrency';

const money = (value) => formatCurrency(value, { empty: '—' });

function dash(value) {
  const text = value == null ? '' : String(value).trim();
  return text || '—';
}

function prettyText(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function wardBed(admission) {
  const ward = admission?.wardName || admission?.ward_name;
  const bed = admission?.bedNumber || admission?.bed_number;
  if (!ward && !bed) return '—';
  return [ward, bed].filter(Boolean).join(' / ');
}

function splitWhen(raw) {
  if (!raw) return { date: '—', time: '' };
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return { date: String(raw), time: '' };
  const midnight = date.getHours() === 0 && date.getMinutes() === 0;
  return {
    date: date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    time: midnight ? '' : date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
  };
}

function ledgerCopy(row) {
  const category = prettyText(row.category);
  if (row.recordType === 'charge' || row.recordType === 'insurance') {
    const primary = String(row.description || '').trim() || recordDescription(row);
    return {
      primary,
      secondary: category && category.toLowerCase() !== primary.toLowerCase() ? category : '',
    };
  }
  return {
    primary: recordDescription(row),
    secondary: category && !recordDescription(row).toLowerCase().includes(category.toLowerCase())
      ? category
      : '',
  };
}

function HistorySkeleton() {
  return (
    <div className="ipd-history__skeleton" aria-busy="true" aria-label="Loading billing history">
      <div className="ipd-card ipd-history__panel ipd-history__identity-card">
        <div className="ipd-history__identity">
          <div className="ipd-skeleton ipd-history__avatar-skel" />
          <div className="ipd-history__identity-main">
            <div className="ipd-skeleton" style={{ width: '11rem', height: '1.2rem' }} />
            <div className="ipd-skeleton" style={{ width: '16rem', marginTop: '0.45rem' }} />
          </div>
        </div>
        <div className="ipd-history__facts">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="ipd-skeleton" />
          ))}
        </div>
      </div>
      <div className="ipd-history__summary">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="ipd-history__summary-card">
            <div className="ipd-skeleton" style={{ width: '55%' }} />
            <div className="ipd-skeleton" style={{ width: '70%', marginTop: '0.45rem', height: '1.15rem' }} />
          </div>
        ))}
      </div>
      <div className="ipd-card ipd-history__panel">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="ipd-history__skeleton-row" style={{ marginBottom: '0.45rem' }}>
            {Array.from({ length: 6 }).map((__, cell) => (
              <div key={cell} className="ipd-skeleton" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function hasSummaryValue(value) {
  return value != null && value !== '';
}

function ledgerAmount(row, insurance) {
  if (!row) return null;
  if (row.recordType !== 'insurance') return recordDisplayAmount(row);
  const claim = insuranceForRecord(row, insurance);
  if (!claim) return recordDisplayAmount(row);
  const approvedOrEstimate = insuranceApprovedDisplayAmount(claim);
  if (approvedOrEstimate != null) return approvedOrEstimate;
  if (claim.claimedAmount != null) return claim.claimedAmount;
  return recordDisplayAmount(row);
}

function ledgerAmountNote(row, insurance) {
  if (row?.recordType !== 'insurance') return '';
  const claim = insuranceForRecord(row, insurance);
  if (!claim) return '';
  if (Number(claim.approvedAmount) > 0) return 'Approved';
  if (Number(claim.estimateAmount) > 0) return 'Estimate';
  return 'Claimed';
}

function SummaryCards({ summary, stayTotal, hasClaim, claimAmount, approvedAmount }) {
  if (!summary) return null;
  const totalAmount = hasSummaryValue(summary.total_amount)
    ? summary.total_amount
    : Number(summary.total_bill) > 0
      ? summary.total_bill
      : stayTotal;
  const outstanding = Number(summary.outstanding) || 0;
  const payable = summary.patient_payable;
  const claimed = hasSummaryValue(summary.insurance_claimed)
    ? summary.insurance_claimed
    : claimAmount;
  const approved = hasSummaryValue(approvedAmount) ? approvedAmount : null;
  const cards = [
    hasSummaryValue(totalAmount) ? {
      key: 'total',
      label: 'Total amount',
      value: totalAmount,
      tone: 'bill',
    } : null,
    hasSummaryValue(summary.total_paid) ? {
      key: 'paid',
      label: 'Collected',
      value: summary.total_paid,
      tone: 'paid',
    } : null,
    hasSummaryValue(summary.outstanding) ? {
      key: 'due',
      label: 'Balance due',
      value: summary.outstanding,
      tone: outstanding > 0 ? 'due' : 'settled',
    } : null,
    hasSummaryValue(payable) && Number(payable) !== Number(totalAmount) ? {
      key: 'payable',
      label: 'Patient payable',
      value: payable,
      tone: 'payable',
    } : null,
    hasSummaryValue(claimed) && (hasClaim || Number(claimed) > 0) ? {
      key: 'claimed',
      label: 'Claim amount',
      value: claimed,
      tone: 'claim',
    } : null,
    hasSummaryValue(approved) && (hasClaim || Number(approved) > 0) ? {
      key: 'approved',
      label: 'Insurance Approved',
      value: approved,
      tone: 'covered',
    } : null,
  ].filter(Boolean);

  if (!cards.length) return null;

  return (
    <section className="ipd-history__summary" aria-label="Admission financial summary">
      {cards.map((card) => (
        <article key={card.key} className="ipd-history__summary-card" data-tone={card.tone}>
          <span>{card.label}</span>
          <strong>{money(card.value)}</strong>
        </article>
      ))}
    </section>
  );
}

function RecordDetail({ record, insurance, onClose }) {
  if (!record) return null;
  const claim = insuranceForRecord(record, insurance);
  const billHref = record.billId
    ? ROUTES.IPD_BILL_VIEW.replace(':billId', String(record.billId))
    : null;
  const copy = ledgerCopy(record);
  const when = splitWhen(record.occurredAt);
  const whenLabel = when.time ? `${when.date}, ${when.time}` : when.date;
  const amountNote = ledgerAmountNote(record, insurance);

  const facts = [
    [({ bill: 'Invoice date', payment: 'Payment date', insurance: 'Claim created' })[record.recordType] ?? 'Date', whenLabel],
  ];

  if (record.recordType === 'bill') {
    facts.push(
      ['Bill number', dash(record.billNumber)],
      ['Category', dash(prettyText(record.category))],
      ['Paid', money(record.paidAmount)],
      ['Balance', money(record.balanceAmount)],
    );
  } else if (record.recordType === 'payment') {
    facts.push(
      ['Receipt number', dash(record.receiptNo)],
      ['Payment mode', dash(titleCasePaymentMode(record.paymentMode))],
      ['Payment reference', dash(record.reference)],
      ['Invoice', dash(record.billNumber)],
    );
  } else if (record.recordType === 'insurance') {
    facts.push(
      ['Provider', dash(claim?.provider || copy.primary)],
      ['Policy number', dash(claim?.policyNo || record.reference)],
      ['Cover type', dash(prettyText(record.category))],
      ['Claimed amount', money(claim?.claimedAmount ?? ledgerAmount(record, insurance))],
      ['Insurance Approved', money(insuranceApprovedDisplayAmount(claim))],
    );
  } else {
    facts.push(
      ['Reference', recordReference(record)],
      ['Category', dash(prettyText(record.category))],
    );
  }

  return (
    <aside className="ipd-history__detail" aria-label="Record details">
      <div className="ipd-history__detail-head">
        <div className="ipd-history__detail-title">
          <span className="ipd-history__type" data-type={record.recordType}>{record.recordTypeLabel}</span>
          <div>
            <h3>{copy.primary}</h3>
            <p>
              {whenLabel}
              {copy.secondary ? ` · ${copy.secondary}` : ''}
            </p>
          </div>
        </div>
        <div className="ipd-history__detail-side">
          <div>
            <strong className="ipd-history__detail-amount">{money(ledgerAmount(record, insurance))}</strong>
            {amountNote ? <span>{amountNote}</span> : null}
          </div>
          <Badge variant={statusBadgeVariant(record.status)}>{prettyText(dash(record.status))}</Badge>
          <button type="button" className="ipd-history__detail-close" onClick={onClose} aria-label="Close record details">
            <X size={16} aria-hidden />
          </button>
        </div>
      </div>
      <dl className="ipd-history__detail-grid">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {billHref ? (
        <div className="ipd-history__detail-actions">
          <Link to={billHref}>
            <Button type="button" variant="outline" size="sm">View invoice</Button>
          </Link>
          {record.recordType === 'bill' && (
            <Link className="btn btn--outline btn--sm" to={`${billHref}?print=1`}>
              <Printer size={14} aria-hidden /> Print invoice
            </Link>
          )}
        </div>
      ) : null}
    </aside>
  );
}

const admissionDayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
});

function AdmissionTiming({ admission }) {
  const start = new Date(admission.admittedAt);
  const end = admission.dischargedAt ? new Date(admission.dischargedAt) : new Date();
  const validDates = Number.isFinite(start.getTime()) && Number.isFinite(end.getTime());
  const days = validDates && (admission.dischargedAt || admission.status === 'admitted')
    ? (Date.parse(admissionDayFormatter.format(end)) - Date.parse(admissionDayFormatter.format(start))) / 86400000 + 1
    : null;

  return (
    <>
      <strong className="ipd-history__admitted-at">{formatIpdDateTime(admission.admittedAt)}</strong>
      {days > 0 && <small>{days} {days === 1 ? 'day' : 'days'} {admission.dischargedAt ? 'in hospital' : 'since admission'}</small>}
    </>
  );
}

export default function IpdPatientBillingHistoryPage() {
  const { patientId: routePatientId } = useParams();
  const [params, setSearchParams] = useSearchParams();
  const admissionIdParam = params.get('admissionId');
  const numericRoutePatient = isNumericId(routePatientId);
  const validAdmission = admissionIdParam == null || admissionIdParam === '' || isNumericId(admissionIdParam);
  const goBack = useIpdBackNavigation(ROUTES.IPD_BILLING);
  const { canViewPaymentHistory, canViewBilling } = useIpdPermissionSet();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(HISTORY_DEFAULT_LIMIT);
  const [selectedRecordId, setSelectedRecordId] = useState(null);
  const debouncedSearch = useDebouncedValue(search, 300);

  const needsAdmissionLookup = Boolean(
    canViewPaymentHistory && !numericRoutePatient && isNumericId(admissionIdParam),
  );
  const admissionLookup = useIpdAdmissionDetailQuery(
    needsAdmissionLookup ? admissionIdParam : null,
  );
  const lookupAdmission = admissionLookup.data?.admission;
  const lookupMatchesPatient = String(lookupAdmission?.patient_uid ?? '').toLowerCase() ===
    String(routePatientId ?? '').trim().toLowerCase();
  const resolvedPatientId = numericRoutePatient
    ? String(routePatientId)
    : lookupMatchesPatient && isNumericId(lookupAdmission?.patient_id)
      ? String(lookupAdmission.patient_id)
      : '';

  const queryParams = buildBillingHistoryParams({
    admissionId: validAdmission ? admissionIdParam : undefined,
    search: debouncedSearch,
    status,
    page,
    limit,
  });

  const historyEnabled = Boolean(
    canViewPaymentHistory &&
    resolvedPatientId &&
    validAdmission &&
    (!needsAdmissionLookup || admissionLookup.isSuccess),
  );

  const history = useIpdPatientBillingHistoryQuery(
    resolvedPatientId,
    {
      admissionId: queryParams.admission_id,
      search: queryParams.search,
      status: queryParams.status,
      page: queryParams.page,
      limit: queryParams.limit,
    },
    { enabled: historyEnabled },
  );

  const mapped = useMemo(
    () => {
      const response = history.data;
      if (!response || String(response.patient?.patient_id) !== resolvedPatientId) return null;
      if (admissionIdParam && String(response.selected_admission_id) !== admissionIdParam) return null;
      return mapBillingHistoryResponse(response);
    },
    [admissionIdParam, history.data, resolvedPatientId],
  );

  useEffect(() => {
    setPage(1);
    setSelectedRecordId(null);
  }, [debouncedSearch, resolvedPatientId, admissionIdParam]);

  const selectedAdmission = mapped?.selectedAdmission;
  const records = mapped?.records ?? [];
  const selectedRecord = records.find((row) => row.id === selectedRecordId) ?? null;
  const total = mapped?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / (mapped?.limit || limit)));
  const pageSize = mapped?.limit || limit;
  const filtersActive = hasHistoryFilters({
    search: debouncedSearch,
    status,
  });
  const errorClass = history.isError ? classifyApiError(history.error) : null;
  const lookupErrorClass = admissionLookup.isError ? classifyApiError(admissionLookup.error) : null;
  const patientName = formatPersonName(mapped?.patient?.name) || 'Patient';
  const doctorName = formatPersonName(selectedAdmission?.doctor) || dash(selectedAdmission?.doctor);
  const stayAdmissionId = mapped?.selectedAdmissionId
    || (isNumericId(admissionIdParam) ? admissionIdParam : null);
  const needsStayTotal = Boolean(
    canViewBilling &&
    historyEnabled &&
    mapped &&
    mapped.summary?.total_amount == null,
  );
  const stayPreview = useIpdBillPreviewQuery(stayAdmissionId, { enabled: needsStayTotal });
  const stayTotal = stayPreview.data?.grand_total;

  const resetLedgerView = () => {
    setPage(1);
    setSelectedRecordId(null);
  };

  const clearFilters = () => {
    setSearch('');
    setStatus('');
    resetLedgerView();
  };

  const onAdmissionChange = (event) => {
    const nextId = event.target.value;
    const next = new URLSearchParams(params);
    if (nextId) next.set('admissionId', nextId);
    else next.delete('admissionId');
    setSearchParams(next, { replace: true });
    resetLedgerView();
  };

  const selectRecord = (id) => {
    setSelectedRecordId((current) => (current === id ? null : id));
  };

  let body = null;
  if (!canViewPaymentHistory) {
    body = (
      <EmptyState
        title="Billing history access required"
        description="You do not have permission to view IPD billing history."
      />
    );
  } else if (!numericRoutePatient && !isNumericId(admissionIdParam)) {
    body = (
      <EmptyState
        title="Invalid patient"
        description="Open billing history from a selected IPD patient and admission."
      />
    );
  } else if (!validAdmission) {
    body = (
      <EmptyState
        title="Invalid admission"
        description="The selected admission could not be used for billing history."
      />
    );
  } else if (needsAdmissionLookup && admissionLookup.isLoading) {
    body = <HistorySkeleton />;
  } else if (needsAdmissionLookup && admissionLookup.isError) {
    body = (
      <QueryFeedback
        isError
        error={admissionLookup.error}
        onRetry={lookupErrorClass?.retryable ? admissionLookup.refetch : undefined}
      />
    );
  } else if (!resolvedPatientId) {
    body = (
      <EmptyState
        title="Invalid patient"
        description="A numeric patient ID is required to load billing history."
      />
    );
  } else if ((history.isLoading || history.isPending) && !mapped) {
    body = <HistorySkeleton />;
  } else if (history.isError) {
    const retryable = errorClass?.category !== 'forbidden' && errorClass?.category !== 'not_found';
    body = (
      <QueryFeedback
        isError
        error={history.error}
        onRetry={retryable ? history.refetch : undefined}
      />
    );
  } else if (mapped) {
    body = (
      <>
        <section className="ipd-card ipd-history__panel ipd-history__identity-card">
          <div className="ipd-history__identity">
            <div className="ipd-history__identity-main">
              <span className="ipd-history__avatar" aria-hidden="true">{initialsOf(patientName)}</span>
              <div>
                <div className="ipd-history__name-row">
                  <h2>{patientName}</h2>
                  {selectedAdmission?.status ? <IpdStatusBadge status={selectedAdmission.status} /> : null}
                </div>
                <p>Patient ID {dash(mapped.patient.uhid || mapped.patient.id)}</p>
              </div>
            </div>
            {mapped.admissions.length > 1 ? (
              <div className="ipd-history__admission-switch">
                <label className="ipd-toolbar__label" htmlFor="ipd-history-admission">
                  Stay
                </label>
                <select
                  id="ipd-history-admission"
                  className="ipd-select"
                  value={String(mapped.selectedAdmissionId ?? '')}
                  onChange={onAdmissionChange}
                >
                  {mapped.admissions.map((stay) => (
                    <option key={stay.admissionId} value={String(stay.admissionId)}>
                      {stay.admissionNo} · {formatIpdDateTime(stay.admittedAt)}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>
          <div className="ipd-history__meta ipd-history__meta--grouped">
            <div data-tone="admission">
              <em>Admission</em>
              <strong>{dash(selectedAdmission?.admissionNo)}</strong>
            </div>
            {selectedAdmission?.admittedAt && (
              <div data-tone="admitted">
                <em>Admitted</em>
                <AdmissionTiming admission={selectedAdmission} />
              </div>
            )}
            <div data-tone="ward">
              <em>Ward / bed</em>
              <strong>{wardBed(selectedAdmission)}</strong>
            </div>
            <div data-tone="team">
              <em>Care team</em>
              <strong>{doctorName}</strong>
              {selectedAdmission?.department && <small>{selectedAdmission.department}</small>}
            </div>
            {selectedAdmission?.dischargedAt ? (
              <div><em>Discharged</em><strong>{formatIpdDateTime(selectedAdmission.dischargedAt)}</strong></div>
            ) : null}
          </div>
        </section>

        <SummaryCards
          summary={mapped.summary}
          stayTotal={stayTotal}
          hasClaim={(mapped.insurance ?? []).length > 0}
          claimAmount={(mapped.insurance ?? []).reduce(
            (sum, row) => sum + (Number(row.claimedAmount) || 0),
            0,
          )}
          approvedAmount={(mapped.insurance ?? []).reduce(
            (sum, row) => sum + (Number(insuranceApprovedDisplayAmount(row)) || 0),
            0,
          )}
        />

        <section className="ipd-card ipd-history__panel ipd-history__ledger">
          <div className="ipd-history__ledger-head">
            <div className="ipd-history__ledger-title">
              <h2>Billing records</h2>
              {history.isFetching && <p className="ipd-history__ledger-meta">Updating records…</p>}
            </div>
            <div className="ipd-history__ledger-filters">
              <div className="ipd-history__field ipd-history__field--search">
                <div className="ipd-history__search">
                  <Search size={15} aria-hidden />
                  <input
                    id="ipd-history-search"
                    className="ipd-input"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search by Bill, Receipt, Description..."
                    aria-label="Search by bill, receipt, description"
                  />
                </div>
              </div>
              <div className="ipd-history__field ipd-history__field--status">
                <select
                  id="ipd-history-status"
                  className="ipd-select"
                  value={status}
                  aria-label="Status"
                  onChange={(event) => {
                    setStatus(event.target.value);
                    resetLedgerView();
                  }}
                >
                  <option value="">All statuses</option>
                  {HISTORY_STATUSES.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {records.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title={filtersActive ? 'No records match the selected filters' : 'No billing history found for this admission'}
              description={
                filtersActive
                  ? 'Clear or change the search or status filter.'
                  : 'Bills, payments, charges, and insurance records will appear here when they exist.'
              }
              action={filtersActive ? 'Clear filters' : undefined}
              onAction={filtersActive ? clearFilters : undefined}
            />
          ) : (
            <div className="ipd-history__workspace">
              <div className={`ipd-table-wrap${history.isFetching ? ' ipd-history__fetching' : ''}`}>
                <table className="ipd-table ipd-table--stack">
                  <thead>
                    <tr>
                      <th>Date & time</th>
                      <th>Type</th>
                      <th>Reference</th>
                      <th>Description</th>
                      <th className="ipd-history__th-amount">Amount</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((row) => {
                      const amount = ledgerAmount(row, mapped.insurance);
                      const amountNote = ledgerAmountNote(row, mapped.insurance);
                      const when = splitWhen(row.occurredAt);
                      const copy = ledgerCopy(row);
                      const selected = row.id === selectedRecordId;
                      const amountClass = Number(amount) < 0
                        ? 'ipd-history__amount ipd-history__amount--out'
                        : row.recordType === 'payment'
                          ? 'ipd-history__amount ipd-history__amount--in'
                          : 'ipd-history__amount';
                      return (
                        <tr
                          key={row.id}
                          className={selected ? 'ipd-history__row is-selected' : 'ipd-history__row'}
                          aria-selected={selected}
                          onClick={() => selectRecord(row.id)}
                        >
                          <td data-label="Date & Time">
                            <span className="ipd-history__when">
                              <strong>{when.date}</strong>
                              {when.time ? <span>{when.time}</span> : null}
                            </span>
                          </td>
                          <td data-label="Record Type">
                            <span className="ipd-history__type" data-type={row.recordType}>
                              {row.recordTypeLabel}
                            </span>
                          </td>
                          <td data-label="Reference">
                            <span className="ipd-history__ref" title={recordReference(row)}>
                              {recordReference(row)}
                            </span>
                            {row.recordType === 'insurance' && recordReference(row) !== '—' ? (
                              <span className="ipd-history__sub">Policy number</span>
                            ) : null}
                            {row.recordType === 'payment' && row.reference ? (
                              <span className="ipd-history__sub" title={row.reference}>{row.reference}</span>
                            ) : null}
                          </td>
                          <td data-label="Description">
                            <span className="ipd-history__clip" title={copy.primary}>{copy.primary}</span>
                            {copy.secondary ? (
                              <span className="ipd-history__sub">{copy.secondary}</span>
                            ) : null}
                          </td>
                          <td data-label="Amount">
                            <span className={amountClass}>{money(amount)}</span>
                            {amountNote ? (
                              <span className="ipd-history__sub">{amountNote}</span>
                            ) : null}
                            {row.recordType === 'bill' && Number(row.balanceAmount) > 0 ? (
                              <span className="ipd-history__sub">Due {money(row.balanceAmount)}</span>
                            ) : null}
                          </td>
                          <td data-label="Status">
                            <Badge variant={statusBadgeVariant(row.status)}>{prettyText(dash(row.status))}</Badge>
                          </td>
                          <td data-label="Action">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={(event) => {
                                event.stopPropagation();
                                selectRecord(row.id);
                              }}
                            >
                              {selected ? 'Hide' : 'View'}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <RecordDetail
                record={selectedRecord}
                insurance={mapped.insurance}
                onClose={() => setSelectedRecordId(null)}
              />
            </div>
          )}

          {totalPages > 1 || total > HISTORY_DEFAULT_LIMIT ? (
            <div className="ipd-history__pager">
              <p className="ipd-history__ledger-meta">
                Page {mapped.page} of {totalPages}
              </p>
              <div className="ipd-history__pager-controls">
                <label className="ipd-history__pager-size" htmlFor="ipd-history-limit">
                  Rows
                  <select
                    id="ipd-history-limit"
                    className="ipd-select"
                    value={limit}
                    onChange={(event) => {
                      setLimit(Number(event.target.value));
                      resetLedgerView();
                    }}
                  >
                    {HISTORY_PAGE_SIZES.map((size) => (
                      <option key={size} value={size}>{size}</option>
                    ))}
                  </select>
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || history.isFetching}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || history.isFetching}
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </section>
      </>
    );
  } else if (history.data) {
    body = <EmptyState title="Billing history does not match the selected patient or admission" />;
  }

  return (
    <div className="ipd-page ipd-page--compact ipd-history">
      <IpdPageHeader
        title="Billing history"
        actions={(
          <Button type="button" variant="secondary" size="sm" onClick={goBack}>
            <ArrowLeft size={14} aria-hidden />
            Back
          </Button>
        )}
      />
      {body}
    </div>
  );
}
