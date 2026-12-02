import { useState } from 'react';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { usePharmacyPrescriptionsQuery } from '@/shared/hooks/queries/usePharmacyQuery';
import { useNavigate } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import PharmacyLayout from '@/features/pharmacy/components/PharmacyLayout';
import PharmacyStatusBadge from '@/features/pharmacy/components/PharmacyStatusBadge';
import { usePharmacyPermissionSet } from '@/features/pharmacy/hooks/usePharmacyPermission';
import {
  DataTableShell,
  DateInput,
  EmptyState,
  QueryFeedback,
  SearchBar,
} from '@/shared/components/common';
import { formatPharmacyPatientIdDisplay } from '@/shared/api/mappers/pharmacyMapper';
import './PrescriptionListPage.css';
import { formatPersonName } from '@/shared/utils/formatPersonName';

function formatDate(d) {
  return new Date(d).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'partially_dispensed', label: 'Partially dispensed' },
  { value: 'dispensed', label: 'Dispensed' },
];

const STATUS_LABELS = Object.fromEntries(STATUS_OPTIONS.map((o) => [o.value, o.label]));

/** Accept only ISO YYYY-MM-DD (DateInput stores this; display is DD/MM/YYYY). */
function toIsoDateParam(value) {
  const s = String(value || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

/** YYYY-MM-DD in local time for date filter comparison. */
function toLocalDateKey(d) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${dt.getFullYear()}-${m}-${day}`;
}

export default function PrescriptionListPage() {
  const navigate = useNavigate();
  const { canViewPrescriptions } = usePharmacyPermissionSet();
  const [statusFilter, setStatusFilter] = useState('pending');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const status = statusFilter === 'all' ? undefined : statusFilter;
  const dateFilterIso = toIsoDateParam(dateFilter);

  const { data, isLoading, isError, error, isFetching, refetch } = usePharmacyPrescriptionsQuery(
    {
      status,
      search: debouncedSearch || undefined,
    },
    { enabled: canViewPrescriptions },
  );

  const allPrescriptions = data?.data ?? [];
  const prescriptions = dateFilterIso
    ? allPrescriptions.filter((rx) => toLocalDateKey(rx.created_at) === dateFilterIso)
    : allPrescriptions;
  const statusLabel = STATUS_LABELS[statusFilter] ?? 'All';
  const hasActiveFilters = Boolean(debouncedSearch) || Boolean(dateFilterIso);
  const showInitialLoading = isLoading && !data;

  if (!canViewPrescriptions) {
    return (
      <PharmacyLayout compact>
        <EmptyState
          icon={ClipboardList}
          title="Prescriptions access denied"
          description="You do not have permission to view pharmacy prescriptions."
        />
      </PharmacyLayout>
    );
  }

  return (
    <PharmacyLayout compact>
      <div className="pharmacy-rx-page">
        <div
          className={`pharmacy-rx-card${
            prescriptions.length === 0 ? ' pharmacy-rx-card--empty' : ''
          }`}
        >
          <div className="pharmacy-rx-card__toolbar">
            <div className="pharmacy-rx-toolbar-strip">
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Search Patient"
                className="pharmacy-rx-card__search"
              />
              <span className="pharmacy-rx-toolbar-strip__divider" aria-hidden />
              <label className="pharmacy-rx-filter">
                <span
                  className={`pharmacy-rx-filter__dot pharmacy-rx-filter__dot--${statusFilter}`}
                  aria-hidden
                />
                <select
                  className="pharmacy-rx-filter__select"
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <span className="pharmacy-rx-toolbar-strip__divider" aria-hidden />
              <div className="pharmacy-rx-date-filter">
                <DateInput
                  id="pharmacy-rx-date"
                  className="pharmacy-rx-date-filter__input"
                  value={dateFilterIso}
                  onChange={(e) => setDateFilter(toIsoDateParam(e.target.value))}
                  placeholder="DD/MM/YYYY"
                  aria-label="Filter by date"
                />
                {dateFilterIso ? (
                  <button
                    type="button"
                    className="pharmacy-rx-date-filter__clear"
                    aria-label="Show all time"
                    title="Show all time"
                    onClick={() => setDateFilter('')}
                  >
                    ×
                  </button>
                ) : null}
              </div>
            </div>
            <span className="pharmacy-rx-card__meta">
              <strong>{prescriptions.length}</strong> · {statusLabel}
              {dateFilterIso ? ` · ${formatDate(dateFilterIso)}` : ' · All time'}
              {isFetching && data ? ' · Updating…' : ''}
            </span>
          </div>

          <QueryFeedback
            isLoading={showInitialLoading}
            isError={isError && !data}
            error={error}
            onRetry={refetch}
          >
            <DataTableShell>
              <table className="data-table pharmacy-rx-table pharmacy-table--stack">
                <thead>
                  <tr>
                    <th>Patient ID</th>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Diagnosis</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {prescriptions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="pharmacy-table-empty">
                        <EmptyState
                          title={
                            hasActiveFilters
                              ? 'No matching prescriptions'
                              : 'No prescriptions found'
                          }
                          description={
                            hasActiveFilters
                              ? 'Try a different search term, status or date filter.'
                              : `No ${statusLabel.toLowerCase()} prescriptions at the moment.`
                          }
                        />
                      </td>
                    </tr>
                  ) : (
                    prescriptions.map((rx) => (
                      <tr
                        key={rx.id}
                        className="pharmacy-rx-table__row"
                        onClick={() => navigate(`/pharmacy/prescriptions/${rx.id}`)}
                      >
                        <td data-label="Patient ID">
                          <span className="pharmacy-rx-table__id">
                            {formatPharmacyPatientIdDisplay(rx)}
                          </span>
                        </td>
                        <td className="pharmacy-rx-table__patient-cell" data-label="Patient">
                          <span className="pharmacy-rx-table__patient">
                            {formatPersonName(rx.patient_name) || '—'}
                          </span>
                          {rx.patient_allergies && (
                            <span className="pharmacy-allergy-tag">Allergies</span>
                          )}
                        </td>
                        <td className="pharmacy-rx-table__doctor" data-label="Doctor">{formatPersonName(rx.doctor_name)}</td>
                        <td className="pharmacy-rx-table__diagnosis" data-label="Diagnosis">{rx.diagnosis}</td>
                        <td data-label="Status">
                          <PharmacyStatusBadge status={rx.status} />
                        </td>
                        <td className="pharmacy-rx-table__date" data-label="Date">{formatDate(rx.created_at)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </DataTableShell>
          </QueryFeedback>
        </div>
      </div>
    </PharmacyLayout>
  );
}
