/**
 * IPD patient billing history — live `/ipd/patients/{id}/billing-history`.
 */

import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Badge, Button, DateInput, EmptyState, QueryFeedback } from '@/shared/components/common';
import { ROUTES } from '@/shared/constants';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { classifyApiError } from '@/shared/errors/errorClassification';
import IpdPageHeader from '@/features/ipd/components/IpdPageHeader';
import {
  useIpdAdmissionDetailQuery,
  useIpdPatientBillingHistoryQuery,
} from '@/features/ipd/hooks/useIpdQuery';
import useIpdBackNavigation from '@/features/ipd/hooks/useIpdBackNavigation';
import { useIpdPermissionSet } from '@/features/ipd/hooks/useIpdPermission';
import { formatIpdDateTime } from '@/features/ipd/utils/ipdFormat';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import {
  HISTORY_DEFAULT_LIMIT,
  HISTORY_PAGE_SIZES,
  HISTORY_RECORD_TYPES,
  HISTORY_STATUSES,
  buildBillingHistoryParams,
  hasHistoryFilters,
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

function toIsoDay(value) {
  const text = String(value || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : '';
}

function dash(value) {
  const text = value == null ? '' : String(value).trim();
  return text || '—';
}

function wardBed(admission) {
  const ward = admission?.wardName || admission?.ward_name;
  const bed = admission?.bedNumber || admission?.bed_number;
  if (!ward && !bed) return '—';
  return [ward, bed].filter(Boolean).join(' / ');
}

function HistorySkeleton() {
  return (
    <div className="ipd-history__skeleton" aria-busy="true" aria-label="Loading billing history">
      <div className="ipd-card ipd-history__panel">
        <div className="ipd-skeleton" style={{ width: '38%', height: '1.15rem' }} />
        <div className="ipd-history__facts" style={{ marginTop: '0.75rem' }}>
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="ipd-skeleton" />
          ))}
        </div>
      </div>
      <div className="ipd-history__summary">
        {Array.from({ length: 5 }).map((_, index) => (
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

function SummaryCards({ summary }) {
  if (!summary) return null;
  const cards = [
    { key: 'total', label: 'Issued Invoice Total', value: summary.total_bill, tone: 'bill' },
    { key: 'paid', label: 'Paid on Issued Invoices', value: summary.total_paid, tone: 'paid' },
    { key: 'due', label: 'Issued Invoice Balance', value: summary.outstanding, tone: 'due' },
    { key: 'received', label: 'Insurance Received', value: summary.insurance_received, tone: 'covered' },
  ].filter(({ value }) => value != null);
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

function RecordDetail({ record, insurance }) {
  if (!record) return null;
  const claim = insuranceForRecord(record, insurance);
  const billHref = record.billId
    ? ROUTES.IPD_BILL_VIEW.replace(':billId', String(record.billId))
    : null;

  const rows = [
    ['Record type', record.recordTypeLabel],
    [({ bill: 'Invoice Date', payment: 'Payment Date', insurance: 'Claim Created' })[record.recordType] ?? 'Date & time', formatIpdDateTime(record.occurredAt)],
    ['Reference', recordReference(record)],
    ['Description', recordDescription(record)],
    ['Category', dash(record.category)],
    ['Status', dash(record.status)],
    ['Amount', money(recordDisplayAmount(record))],
  ];

  if (record.recordType === 'bill') {
    rows.push(
      ['Bill number', dash(record.billNumber)],
      ['Paid', money(record.paidAmount)],
      ['Balance', money(record.balanceAmount)],
    );
  }
  if (record.recordType === 'payment') {
    rows.push(
      ['Receipt number', dash(record.receiptNo)],
      ['Payment mode', dash(titleCasePaymentMode(record.paymentMode))],
      ['Payment reference', dash(record.reference)],
      ['Invoice', dash(record.billNumber)],
    );
  }
  if (record.recordType === 'insurance' && claim) {
    rows.push(
      ['Provider', dash(claim.provider)],
      ['Policy number', dash(claim.policyNo)],
      ['Claim status', dash(claim.claimStatus)],
      ['Claimed amount', money(claim.claimedAmount)],
      ['Approved amount', money(claim.approvedAmount)],
      ['Insurance received', money(claim.insuranceReceived)],
      ['Insurance receivable', money(claim.insuranceReceivable)],
    );
  }

  return (
    <section className="ipd-history__detail" aria-label="Record details">
      <h3>{record.recordTypeLabel} details</h3>
      <dl className="ipd-history__detail-grid">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {billHref ? (
        <div className="ipd-form-actions" style={{ marginTop: '0.65rem' }}>
          <Link to={billHref}>
            <Button type="button" variant="outline" size="sm">View invoice</Button>
          </Link>
          {record.recordType === 'bill' && (
            <Link className="btn btn--outline btn--sm" to={`${billHref}?print=1`}>Print invoice</Link>
          )}
        </div>
      ) : null}
    </section>
  );
}

export default function IpdPatientBillingHistoryPage() {
  const { patientId: routePatientId } = useParams();
  const [params, setSearchParams] = useSearchParams();
  const admissionIdParam = params.get('admissionId');
  const numericRoutePatient = isNumericId(routePatientId);
  const validAdmission = admissionIdParam == null || admissionIdParam === '' || isNumericId(admissionIdParam);
  const goBack = useIpdBackNavigation(ROUTES.IPD_BILLING);
  const { canViewPaymentHistory } = useIpdPermissionSet();

  const [search, setSearch] = useState('');
  const [recordType, setRecordType] = useState('');
  const [status, setStatus] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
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

  const dateRangeInvalid = Boolean(fromDate && toDate && fromDate > toDate);
  const queryParams = buildBillingHistoryParams({
    admissionId: validAdmission ? admissionIdParam : undefined,
    recordType,
    search: debouncedSearch,
    fromDate,
    toDate,
    status,
    page,
    limit,
  });

  const historyEnabled = Boolean(
    canViewPaymentHistory &&
    resolvedPatientId &&
    validAdmission &&
    !dateRangeInvalid &&
    (!needsAdmissionLookup || admissionLookup.isSuccess),
  );

  const history = useIpdPatientBillingHistoryQuery(
    resolvedPatientId,
    {
      admissionId: queryParams.admission_id,
      recordType: queryParams.record_type,
      search: queryParams.search,
      fromDate: queryParams.from_date,
      toDate: queryParams.to_date,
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
  const filtersActive = hasHistoryFilters({
    search: debouncedSearch,
    recordType,
    status,
    fromDate,
    toDate,
  });
  const errorClass = history.isError ? classifyApiError(history.error) : null;
  const lookupErrorClass = admissionLookup.isError ? classifyApiError(admissionLookup.error) : null;

  const resetLedgerView = () => {
    setPage(1);
    setSelectedRecordId(null);
  };

  const clearFilters = () => {
    setSearch('');
    setRecordType('');
    setStatus('');
    setFromDate('');
    setToDate('');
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
        <section className="ipd-card ipd-history__panel">
          <div className="ipd-history__identity">
            <div className="ipd-history__identity-main">
              <h2>{formatPersonName(mapped.patient.name) || 'Patient'}</h2>
              <p>
                Patient ID {dash(mapped.patient.id)}
                {mapped.patient.uhid ? ` · UHID ${mapped.patient.uhid}` : ''}
              </p>
            </div>
            <dl className="ipd-history__facts">
              <div>
                <dt>IPD admission</dt>
                <dd>{dash(selectedAdmission?.admissionNo)}</dd>
              </div>
              <div>
                <dt>Admission date</dt>
                <dd>{formatIpdDateTime(selectedAdmission?.admittedAt)}</dd>
              </div>
              <div>
                <dt>Ward / bed</dt>
                <dd>{wardBed(selectedAdmission)}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{dash(selectedAdmission?.status)}</dd>
              </div>
              {selectedAdmission?.doctor ? (
                <div>
                  <dt>Doctor</dt>
                  <dd>{selectedAdmission.doctor}</dd>
                </div>
              ) : null}
              {selectedAdmission?.department ? (
                <div>
                  <dt>Department</dt>
                  <dd>{selectedAdmission.department}</dd>
                </div>
              ) : null}
            </dl>
          </div>
          {mapped.admissions.length > 1 ? (
            <div className="ipd-history__admission-switch">
              <label className="ipd-toolbar__label" htmlFor="ipd-history-admission">
                Selected admission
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
        </section>

        <SummaryCards summary={mapped.summary} />
        <p className="ipd-page__subtitle">
          Invoice totals and payments reflect issued invoices. The ledger shows the records available for this admission.
        </p>

        <section className="ipd-card ipd-history__panel">
          <div className="ipd-history__toolbar">
            <div>
              <label className="ipd-toolbar__label" htmlFor="ipd-history-search">Search</label>
              <input
                id="ipd-history-search"
                className="ipd-input"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Bill, receipt, description, reference"
              />
            </div>
            <div>
              <label className="ipd-toolbar__label" htmlFor="ipd-history-type">Record type</label>
              <select
                id="ipd-history-type"
                className="ipd-select"
                value={recordType}
                onChange={(event) => {
                  setRecordType(event.target.value);
                  resetLedgerView();
                }}
              >
                {HISTORY_RECORD_TYPES.map((option) => (
                  <option key={option.value || 'all'} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="ipd-toolbar__label" htmlFor="ipd-history-status">Status</label>
              <select
                id="ipd-history-status"
                className="ipd-select"
                value={status}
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
            <div>
              <label className="ipd-toolbar__label" htmlFor="ipd-history-from">From date</label>
              <DateInput
                id="ipd-history-from"
                className="ipd-date-input"
                value={fromDate}
                onChange={(event) => {
                  setFromDate(toIsoDay(event.target.value));
                  resetLedgerView();
                }}
                placeholder="DD/MM/YYYY"
                aria-label="From date"
              />
            </div>
            <div>
              <label className="ipd-toolbar__label" htmlFor="ipd-history-to">To date</label>
              <DateInput
                id="ipd-history-to"
                className="ipd-date-input"
                value={toDate}
                onChange={(event) => {
                  setToDate(toIsoDay(event.target.value));
                  resetLedgerView();
                }}
                placeholder="DD/MM/YYYY"
                aria-label="To date"
              />
            </div>
            <div className="ipd-history__toolbar-actions">
              <Button type="button" variant="secondary" size="sm" onClick={clearFilters} disabled={!filtersActive && !search}>
                Clear filters
              </Button>
            </div>
            {dateRangeInvalid ? (
              <p className="ipd-history__date-error">From date cannot be after to date.</p>
            ) : null}
          </div>

          <div className="ipd-history__ledger-head">
            <h2>Transaction ledger</h2>
            <p className="ipd-history__ledger-meta">
              {history.isFetching ? 'Updating records…' : `${total} record${total === 1 ? '' : 's'}`}
            </p>
          </div>

          {dateRangeInvalid ? (
            <EmptyState
              title="Adjust the date range"
              description="From date must be on or before to date."
            />
          ) : records.length === 0 ? (
            <EmptyState
              title={filtersActive ? 'No records match the selected filters' : 'No billing history found for this admission'}
              description={
                filtersActive
                  ? 'Clear or change the search, record type, status, or date range.'
                  : 'Bills, payments, charges, and insurance records will appear here when they exist.'
              }
            />
          ) : (
            <div className={`ipd-table-wrap${history.isFetching ? ' ipd-history__fetching' : ''}`}>
              <table className="ipd-table ipd-table--stack">
                <thead>
                  <tr>
                    <th>Date & Time</th>
                    <th>Record Type</th>
                    <th>Reference</th>
                    <th>Description</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((row) => {
                    const amount = recordDisplayAmount(row);
                    const amountClass = Number(amount) < 0
                      ? 'ipd-history__amount ipd-history__amount--out'
                      : row.recordType === 'payment'
                        ? 'ipd-history__amount ipd-history__amount--in'
                        : 'ipd-history__amount';
                    return (
                      <tr key={row.id}>
                        <td data-label="Date & Time">{formatIpdDateTime(row.occurredAt)}</td>
                        <td data-label="Record Type">
                          <span className="ipd-history__type" data-type={row.recordType}>
                            {row.recordTypeLabel}
                          </span>
                        </td>
                        <td data-label="Reference">
                          <span className="ipd-history__clip" title={recordReference(row)}>
                            {recordReference(row)}
                          </span>
                          {row.recordType === 'payment' && row.reference ? (
                            <span className="ipd-history__sub" title={row.reference}>{row.reference}</span>
                          ) : null}
                        </td>
                        <td data-label="Description">
                          <span className="ipd-history__clip" title={recordDescription(row)}>
                            {recordDescription(row)}
                          </span>
                        </td>
                        <td data-label="Amount">
                          <span className={amountClass}>{money(amount)}</span>
                          {row.recordType === 'bill' && row.balanceAmount != null ? (
                            <span className="ipd-history__sub">Due {money(row.balanceAmount)}</span>
                          ) : null}
                        </td>
                        <td data-label="Status">
                          <Badge variant={statusBadgeVariant(row.status)}>{dash(row.status)}</Badge>
                        </td>
                        <td data-label="Action">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedRecordId(row.id === selectedRecordId ? null : row.id)}
                          >
                            {row.id === selectedRecordId ? 'Hide' : 'View'}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <RecordDetail record={selectedRecord} insurance={mapped.insurance} />

          <div className="ipd-history__pager">
            <p className="ipd-history__ledger-meta">
              Page {mapped.page} of {totalPages} · {total} record{total === 1 ? '' : 's'}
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
        </section>
      </>
    );
  } else if (history.data) {
    body = <EmptyState title="Billing history does not match the selected patient or admission" />;
  }

  return (
    <div className="ipd-page ipd-page--compact ipd-history">
      <IpdPageHeader
        title="IPD Billing History"
        subtitle={selectedAdmission?.admissionNo || (admissionIdParam ? `Admission #${admissionIdParam}` : undefined)}
        actions={<Button type="button" variant="secondary" size="sm" onClick={goBack}>Back</Button>}
      />
      {body}
    </div>
  );
}
