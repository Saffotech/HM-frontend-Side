import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  ClipboardList,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import AdminLayout from '@/features/admin/components/AdminLayout';
import ManagerStatCard from '@/features/manager/components/ManagerStatCard';
import ManagerRoleBadge from '@/features/manager/components/ManagerRoleBadge';
import ManagerStaffStatusBadge from '@/features/manager/components/ManagerStaffStatusBadge';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import {
  useAdminDashboardQuery,
  useAdminStaffListQuery,
} from '@/shared/hooks/queries/useAdminQuery';
import { useAdminAuditQuery } from '@/features/admin/hooks/useAdminQuery';
import { QueryFeedback, SearchBar, TablePagination } from '@/shared/components/common';
import { adminPanelRoutes } from '@/shared/constants';
import { getAuditActionBadgeClass, formatAuditActionLabel } from '@/features/admin/utils/auditActionBadges';
import {
  DASHBOARD_FILTERS,
  DASHBOARD_FILTER_META,
  getDashboardTableRows,
} from '@/features/admin/utils/adminDashboardFilters';

const PAGE_SIZE = 20;

const EMPTY_CELL = new Set(['', '—', '–', '-']);

function DashboardTableCell({ column, row }) {
  if (column.key === 'role') {
    return <ManagerRoleBadge roleName={row.role} />;
  }
  if (column.key === 'status') {
    return <ManagerStaffStatusBadge isActive={row.isActive} />;
  }
  if (column.key === 'action') {
    const badgeClass = getAuditActionBadgeClass(row.actionKey);
    return (
      <span className={`admin-badge ${badgeClass}`}>
        {formatAuditActionLabel(row.actionKey)}
      </span>
    );
  }
  const raw = row[column.key];
  const missing = raw == null || EMPTY_CELL.has(String(raw).trim());
  const text = missing ? 'N/A' : String(raw);
  return (
    <span
      className="admin-panel-dashboard-cell"
      title={missing ? `${column.label} not applicable` : text}
    >
      {text}
    </span>
  );
}

/* Legacy identifier preserved: SuperAdminDashboardPage. Active name: AdminDashboardPage. */
export default function AdminDashboardPage() {
  const { pathname } = useLocation();
  const panel = adminPanelRoutes(pathname);
  const [activeFilter, setActiveFilter] = useState(DASHBOARD_FILTERS.TOTAL_STAFF);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(searchQuery, 300);

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const apiQuery = useAdminDashboardQuery();

  const isStaffTab =
    activeFilter === DASHBOARD_FILTERS.TOTAL_STAFF
    || activeFilter === DASHBOARD_FILTERS.ACTIVE_STAFF;
  const isAuditTab = activeFilter === DASHBOARD_FILTERS.TODAY_EVENTS;

  useEffect(() => {
    setPage(1);
  }, [activeFilter, debouncedSearch]);

  const staffListParams = useMemo(() => {
    if (!isStaffTab) return null;
    const params = { page, limit: PAGE_SIZE };
    if (debouncedSearch) params.search = debouncedSearch;
    if (activeFilter === DASHBOARD_FILTERS.ACTIVE_STAFF) params.is_active = true;
    return params;
  }, [activeFilter, debouncedSearch, isStaffTab, page]);

  const staffQuery = useAdminStaffListQuery(
    staffListParams ?? { page: 1, limit: 1 },
    { enabled: isStaffTab },
  );

  const auditListParams = useMemo(() => {
    if (!isAuditTab) return null;
    return {
      dateFrom: today,
      dateTo: today,
      actor: debouncedSearch || undefined,
      page,
      limit: PAGE_SIZE,
    };
  }, [debouncedSearch, isAuditTab, page, today]);

  const auditQuery = useAdminAuditQuery(
    auditListParams ?? { page: 1, limit: 1 },
    { enabled: isAuditTab },
  );

  const todayAuditCountQuery = useAdminAuditQuery(
    { dateFrom: today, dateTo: today, page: 1, limit: 1 },
    { enabled: true },
  );

  const data = apiQuery.data;
  const staff = useMemo(() => staffQuery.data?.staff ?? [], [staffQuery.data?.staff]);
  const staffTotal = staffQuery.data?.total ?? 0;
  const staffTotalPages = Math.max(1, Math.ceil(staffTotal / PAGE_SIZE));
  const auditLogs = useMemo(
    () => auditQuery.data?.entries ?? [],
    [auditQuery.data?.entries],
  );
  const auditTotal = auditQuery.data?.total ?? 0;
  const auditTotalPages = Math.max(1, Math.ceil(auditTotal / PAGE_SIZE));
  const todayEventsTotal = todayAuditCountQuery.data?.total ?? 0;

  const isLoading = apiQuery.isLoading;
  const isError = apiQuery.isError;
  const error = apiQuery.error;

  const refetch = useCallback(() => {
    apiQuery.refetch();
    if (isStaffTab) staffQuery.refetch();
    if (isAuditTab) auditQuery.refetch();
    todayAuditCountQuery.refetch();
  }, [apiQuery, staffQuery, auditQuery, todayAuditCountQuery, isStaffTab, isAuditTab]);

  useEffect(() => {
    setSearchQuery('');
    setPage(1);
  }, [activeFilter]);

  const stats = useMemo(
    () => [
      {
        key: DASHBOARD_FILTERS.TOTAL_STAFF,
        label: 'Total Staff',
        value: data?.total_staff ?? '—',
        sub: 'Registered employees',
        tone: 'primary',
        icon: <Users size={18} />,
      },
      {
        key: DASHBOARD_FILTERS.ACTIVE_STAFF,
        label: 'Active Staff',
        value: data?.active_staff ?? '—',
        sub: data?.inactive_staff != null
          ? `${data.inactive_staff} inactive`
          : 'Currently active',
        tone: 'success',
        icon: <UserCheck size={18} />,
      },
      {
        key: DASHBOARD_FILTERS.TODAY_EVENTS,
        label: "Today's Events",
        value: todayEventsTotal ?? '—',
        sub: 'Audit log entries today',
        tone: 'info',
        icon: <ClipboardList size={18} />,
      },
    ],
    [data, todayEventsTotal],
  );

  const tableMeta = DASHBOARD_FILTER_META[activeFilter];
  const tableRows = useMemo(
    () =>
      getDashboardTableRows(activeFilter, {
        staff,
        auditLogs,
      }),
    [activeFilter, auditLogs, staff],
  );

  const tableLoading =
    (isStaffTab && staffQuery.isLoading)
    || (isAuditTab && auditQuery.isLoading);

  const paginationProps = useMemo(() => {
    if (isStaffTab) {
      return {
        page,
        totalPages: staffTotalPages,
        totalItems: staffTotal,
        pageSize: PAGE_SIZE,
        onPageChange: setPage,
        itemLabel: 'staff',
      };
    }
    if (isAuditTab) {
      return {
        page,
        totalPages: auditTotalPages,
        totalItems: auditTotal,
        pageSize: PAGE_SIZE,
        onPageChange: setPage,
        itemLabel: 'events',
      };
    }
    return null;
  }, [
    auditTotal,
    auditTotalPages,
    isAuditTab,
    isStaffTab,
    page,
    staffTotal,
    staffTotalPages,
  ]);

  return (
    <AdminLayout pageTitle="Admin">
      <div className="admin-page admin-page--dashboard">
        <QueryFeedback isLoading={isLoading} isError={isError} error={error} onRetry={refetch}>
          <div className="admin-stats admin-stats--dashboard admin-panel-dashboard-stats">
            {stats.map((s) => (
              <button
                key={s.key}
                type="button"
                className={`admin-panel-dashboard-stat-btn${activeFilter === s.key ? ' admin-panel-dashboard-stat-btn--active' : ''}`}
                onClick={() => setActiveFilter(s.key)}
                aria-pressed={activeFilter === s.key}
              >
                <ManagerStatCard
                  title={s.label}
                  value={s.value}
                  subtitle={s.sub}
                  icon={s.icon}
                  tone={s.tone}
                  isLoading={isLoading && s.key !== DASHBOARD_FILTERS.TODAY_EVENTS}
                />
              </button>
            ))}
            <Link to={panel.staffNew} className="admin-panel-register-staff-card">
              <span className="admin-panel-register-staff-card__icon" aria-hidden="true">
                <UserPlus size={20} />
              </span>
              <span className="admin-panel-register-staff-card__copy">
                <strong>Register Staff</strong>
                <span>Add a new employee</span>
              </span>
              <ArrowRight className="admin-panel-register-staff-card__arrow" size={19} aria-hidden="true" />
            </Link>
          </div>

          <div className="admin-detail-grid admin-detail-grid--single admin-panel-dashboard-grid">
            <div className="admin-card admin-panel-panel-card admin-panel-dashboard-table-card">
              <div className="admin-card__body admin-panel-dashboard-table-body">
                <SearchBar
                  className="admin-panel-dashboard-table-search"
                  value={searchQuery}
                  onChange={setSearchQuery}
                  placeholder={tableMeta.searchPlaceholder}
                />
                {tableLoading ? (
                  <div className="admin-empty-state"><p>Loading records…</p></div>
                ) : !tableRows.length ? (
                  <div className="admin-empty-state"><p>{tableMeta.emptyMessage}</p></div>
                ) : (
                  <>
                    <div className="admin-table-wrap admin-panel-dashboard-table-wrap">
                      <table className="admin-table admin-table--stack">
                        <colgroup>
                          {tableMeta.columns.map((col) => (
                            <col key={col.key} className={`admin-panel-dashboard-col admin-panel-dashboard-col--${col.key}`} />
                          ))}
                        </colgroup>
                        <thead>
                          <tr>
                            {tableMeta.columns.map((col) => (
                              <th key={col.key}>{col.label}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {tableRows.map((row) => (
                            <tr key={row.id}>
                              {tableMeta.columns.map((col) => (
                                <td key={col.key} data-label={col.label}>
                                  <DashboardTableCell column={col} row={row} />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {paginationProps ? (
                      <TablePagination {...paginationProps} />
                    ) : null}
                  </>
                )}
              </div>
            </div>

          </div>
        </QueryFeedback>
      </div>
    </AdminLayout>
  );
}
