import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Users } from 'lucide-react';
import { usePatientsQuery, useDeletePatientMutation } from '@/shared/hooks/queries/usePatientQuery';
import { asPatientList, asPatientPageMeta } from '@/shared/hooks/queries/listDataUtils';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { usePagination } from '@/shared/hooks/usePagination';
import { useTableSort } from '@/shared/hooks/useTableSort';
import {
  REGISTRATION_DATE_FILTER_OPTIONS,
  matchesRegistrationDateFilter,
} from '@/features/opd/utils/patientRegisteredDateFilter';
import { Avatar, Button, DateInput, SearchBar, DataTableShell, QueryFeedback, ConfirmDialog, EmptyState } from '@/shared/components/common';
import { ROUTES } from '@/shared/constants';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import { toast } from '@/shared/utils/toast';
import AdminGatedDeleteButton from '@/features/opd/components/AdminGatedDeleteButton';
import { useOpdDeleteControls } from '@/features/opd/hooks/useOpdBillingSettingsQuery';
import './PatientListPage.css';

export default function PatientListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const deletePatient = useDeletePatientMutation();
  const { allowPatientDelete } = useOpdDeleteControls();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const registeredParam = searchParams.get('registered');
  const [dateFilter, setDateFilter] = useState(() =>
    REGISTRATION_DATE_FILTER_OPTIONS.some((option) => option.id === registeredParam)
      ? registeredParam
      : 'all'
  );
  const [customDate, setCustomDate] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [serverPage, setServerPage] = useState(1);
  const pageSize = 10;
  const useClientDateFilter = dateFilter !== 'all';

  useEffect(() => {
    setServerPage(1);
  }, [debouncedSearch, dateFilter, customDate]);

  const { data, isLoading, isError, error } = usePatientsQuery({
    fetchAll: useClientDateFilter,
    search: debouncedSearch || undefined,
    page: useClientDateFilter ? undefined : serverPage,
    limit: pageSize,
    keepPreviousData: !useClientDateFilter,
  });

  const patients = asPatientList(data);
  const pageMeta = asPatientPageMeta(data);

  const filtered = useMemo(
    () =>
      patients.filter((p) =>
        useClientDateFilter
          ? matchesRegistrationDateFilter(p, dateFilter, customDate)
          : true
      ),
    [patients, dateFilter, customDate, useClientDateFilter]
  );

  const { sorted, sortKey, sortDir, toggleSort } = useTableSort(filtered, 'name', 'asc');
  const clientPagination = usePagination(sorted, pageSize);
  const resetClientPage = clientPagination.resetPage;
  const payloadOverflowsPage = sorted.length > pageSize;
  const paginateLocally = useClientDateFilter || payloadOverflowsPage;

  const paginatedItems = paginateLocally ? clientPagination.paginatedItems : sorted;
  const page = paginateLocally ? clientPagination.page : pageMeta.page || 1;
  const totalItems = paginateLocally
    ? clientPagination.totalItems
    : Number(pageMeta.total) > 0
      ? pageMeta.total
      : sorted.length;
  const totalPages = Math.max(1, Math.ceil((totalItems || 0) / pageSize));
  const goToPage = paginateLocally ? clientPagination.goToPage : (p) => setServerPage(p);

  useEffect(() => {
    if (useClientDateFilter) resetClientPage();
  }, [debouncedSearch, dateFilter, customDate, useClientDateFilter, resetClientPage]);

  const SortTh = ({ label, field, className = '' }) => (
    <th
      className={`sortable ${sortKey === field ? 'sorted' : ''} ${className}`.trim()}
      onClick={() => toggleSort(field)}
    >
      {label}
      <span className="sort-icon">{sortKey === field ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}</span>
    </th>
  );

  return (
    <QueryFeedback isLoading={isLoading} isError={isError} error={error}>
    <div className="page-stack patients-page">
      <div className="card patients-page__card">
        <div className="page-toolbar patients-page__toolbar">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search Name, Phone or ID..."
            className="search-bar--wide patients-page__search"
          />
          <div className="patients-page__date-filters" role="group" aria-label="Filter by registration date">
            {REGISTRATION_DATE_FILTER_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`patients-page__date-filter${dateFilter === f.id ? ' patients-page__date-filter--active' : ''}`}
                onClick={() => setDateFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
            {dateFilter === 'custom' && (
              <DateInput
                className="patients-page__custom-date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                aria-label="Custom registration date"
              />
            )}
          </div>
          <Link to={ROUTES.PATIENTS_REGISTER} className="patients-page__register-link">
            <Button>
              <Plus size={16} /> Register New Patient
            </Button>
          </Link>
        </div>

        <DataTableShell
          className="patients-page__table-shell"
          pagination={{
            page,
            totalPages,
            totalItems,
            pageSize,
            onPageChange: goToPage,
            itemLabel: 'patients',
            alwaysVisible: true,
          }}
        >
          <table className="data-table patients-table data-table--stack">
            <thead>
              <tr>
                <SortTh label="Patient" field="name" />
                <SortTh label="Contact" field="phone" className="col-optional" />
                <th className="col-optional">Blood</th>
                <SortTh label="Registered" field="registeredDate" className="col-optional" />
                <th className="patients-table__actions-head">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedItems.map((p) => (
                <tr
                  key={p.id}
                  className="patients-table__row"
                  onClick={() => navigate(`/patients/${p.id}/profile`)}
                  style={{ cursor: 'pointer' }}
                >
                  <td data-label="Patient">
                    <div className="patient-cell">
                      <Avatar name={formatPersonName(p.name)} size={32} />
                      <div className="patient-cell__meta">
                        <div className="patient-cell__name">
                          <strong>{formatPersonName(p.name)}</strong>
                          <span className={`patient-cell__source patient-cell__source--${p.registrationSource.toLowerCase()}`}>
                            {p.registrationSource}
                          </span>
                        </div>
                        <span className="id-badge">{p.id}</span>
                        <span className="patient-cell__phone">{p.phone}</span>
                        <span className="patient-cell__gender">{p.gender}</span>
                      </div>
                    </div>
                  </td>
                  <td className="col-optional" data-label="Contact">
                    <div>
                      {p.phone}
                      <div className="text-muted">{p.gender}</div>
                    </div>
                  </td>
                  <td className="col-optional" data-label="Blood">
                    <span className="blood-badge">{p.bloodGroup}</span>
                  </td>
                  <td className="col-optional" data-label="Registered">{p.registeredDate}</td>
                  <td className="actions-cell patients-table__actions" data-label="Actions">
                    <AdminGatedDeleteButton
                      disabledByAdmin={!allowPatientDelete}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(p);
                      }}
                    />
                  </td>
                </tr>
              ))}
              {!paginatedItems.length && (
                <tr>
                  <td colSpan={5} className="empty-row patients-table__empty-cell">
                    <EmptyState
                      icon={Users}
                      title={
                        debouncedSearch || dateFilter !== 'all'
                          ? 'No patients found'
                          : 'No patients yet'
                      }
                      description={
                        debouncedSearch || dateFilter !== 'all'
                          ? 'Try a different name, phone, ID, or clear filters'
                          : 'Register your first patient to get started'
                      }
                      action={
                        debouncedSearch || dateFilter !== 'all'
                          ? undefined
                          : 'Register patient'
                      }
                      onAction={
                        debouncedSearch || dateFilter !== 'all'
                          ? undefined
                          : () => navigate(ROUTES.PATIENTS_REGISTER)
                      }
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </DataTableShell>
      </div>
    </div>
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        message={deleteTarget ? `Delete patient ${deleteTarget.name} (${deleteTarget.id})?` : ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          deletePatient.mutate(deleteTarget.dbId ?? deleteTarget.id, {
            onSuccess: () => {
              toast.success('Patient deleted');
              setDeleteTarget(null);
            },
          });
        }}
      />
    </QueryFeedback>
  );
}
