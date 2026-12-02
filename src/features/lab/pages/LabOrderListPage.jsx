import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import LabLayout from '@/features/lab/components/LabLayout';
import { useLabPermissionSet } from '@/features/lab/hooks/useLabPermission';
import { useLabTechnicianProfileQuery } from '@/features/lab/hooks/useLabTechnicianProfileQuery';
import { useLabOrderQuery, useLabOrdersQuery } from '@/shared/hooks/queries/useLabQuery';
import { useAuth } from '@/shared/hooks/useAuth';
import {
  LAB_STATUS_META,
  LAB_ORDER_STATUS,
  statusLabel,
  uploadActionLabel,
  statusBadgeClass,
} from '@/features/lab/utils/labOrderStatus';
import { formatCurrency } from '@/shared/utils/formatCurrency';
import {
  departmentCode,
  isLabOrRadCode,
  labDepartmentLabelFromUser,
  labOrderCategoryOptionsForDept,
  isOrderForLabDept,
  isApiLabOrderCategory,
  orderMatchesCategoryFilter,
  LAB_DEPT_CODE,
} from '@/shared/utils/labDepartments';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { DateInput, EmptyState, QueryFeedback, TablePagination } from '@/shared/components/common';
import { ClipboardList } from 'lucide-react';
import LabEncounterBadge from '@/features/lab/components/LabEncounterBadge';
import LabReportDetailModal from '@/features/lab/components/LabReportDetailModal';
import { toast } from '@/shared/utils/toast';
import { visitLocationLabel, normalizeEncounterType } from '@/features/lab/utils/visitLocation';
import '../styles/lab.css';
import { formatPersonName } from '@/shared/utils/formatPersonName';

const labUploadPath = (id) => `/lab/orders/${id}/upload`;
const PAGE_SIZE = 10;

const VIEW_TABS = [
  { id: 'all', label: 'All', hint: 'Every request' },
  { id: 'ordered', label: 'Waiting', hint: 'Ordered — not started' },
  { id: 'completed', label: 'Completed', hint: 'Test completed' },
];

const LEGACY_VIEW_MAP = {
  sample_collected: 'ordered',
  processing: 'ordered',
};

function reportFromOrderDetail(order, fallback) {
  const report = order?.report;
  const reportDbId = report?.id ?? report?.report_id ?? null;
  if (reportDbId == null) return null;
  return {
    reportDbId,
    reportId: `RPT-${reportDbId}`,
    orderId: order.id ?? fallback?.id,
    patientId: order.patientId ?? fallback?.patientId,
    patientName: formatPersonName(order.patientName) ?? formatPersonName(fallback?.patientName),
    testName: order.testName ?? fallback?.testName,
    doctorName: formatPersonName(order.doctorName) ?? formatPersonName(fallback?.doctorName),
    encounterType: order.encounterType ?? fallback?.encounterType,
    wardName: order.wardName ?? fallback?.wardName,
    bedNumber: order.bedNumber ?? fallback?.bedNumber,
    hasFile: Boolean(
      order.reportUploaded
      || report.file_name
      || report.fileName
      || report.report_file
    ),
    fileName: report.file_name ?? report.fileName ?? null,
  };
}

function orderCreatedAtMs(order) {
  const value = order?.createdAt ?? order?.requestedAt;
  if (!value) return 0;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function resolveTechDeptCode(user, profileData) {
  const profile = profileData?.profile ?? profileData;
  const label = labDepartmentLabelFromUser(profile) || labDepartmentLabelFromUser(user);
  if (label === 'Radiology') return LAB_DEPT_CODE.RAD;
  if (label === 'Laboratory') return LAB_DEPT_CODE.LAB;

  const sources = [profile, profile?.department, user, user?.department];
  for (const src of sources) {
    const code = departmentCode(src);
    if (isLabOrRadCode(code)) return code;
  }
  return '';
}

export default function LabOrderListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { canViewLab } = useLabPermissionSet();
  const profileQuery = useLabTechnicianProfileQuery({ enabled: canViewLab });

  const techDeptCode = useMemo(
    () => resolveTechDeptCode(user, profileQuery.data),
    [user, profileQuery.data],
  );

  const categoryOptions = useMemo(
    () => labOrderCategoryOptionsForDept(techDeptCode),
    [techDeptCode],
  );

  const initialView = searchParams.get('view') || searchParams.get('status') || 'ordered';
  const mappedView = LEGACY_VIEW_MAP[initialView] ?? initialView;
  const normalizedView = VIEW_TABS.some((t) => t.id === mappedView) ? mappedView : 'ordered';

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [view, setView] = useState(normalizedView);
  const [priority, setPriority] = useState(() => {
    const raw = searchParams.get('priority') || 'all';
    return raw === 'stat' ? 'all' : raw;
  });
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [date, setDate] = useState(searchParams.get('date') || '');
  const [filterSource, setFilterSource] = useState(() => {
    const raw = searchParams.get('source') || 'all';
    return raw === 'OPD' || raw === 'IPD' ? raw : 'all';
  });
  const [page, setPage] = useState(1);
  const [viewOrder, setViewOrder] = useState(null);

  const debouncedSearch = useDebouncedValue(search, 300);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, view, priority, category, date, filterSource]);

  // Drop category selections that don't belong to this lab department.
  useEffect(() => {
    if (category === 'all') return;
    if (!categoryOptions.includes(category)) {
      setCategory('all');
    }
  }, [category, categoryOptions]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set('q', search);
    if (view !== 'ordered') params.set('view', view);
    if (priority !== 'all') params.set('priority', priority);
    if (category !== 'all') params.set('category', category);
    if (date) params.set('date', date);
    if (filterSource !== 'all') params.set('source', filterSource);
    setSearchParams(params, { replace: true });
  }, [search, view, priority, category, date, filterSource, setSearchParams]);

  const orderDetailQuery = useLabOrderQuery(viewOrder?.id ?? null, {
    enabled: viewOrder?.id != null,
  });
  const selectedReport = useMemo(
    () => reportFromOrderDetail(orderDetailQuery.data, viewOrder),
    [orderDetailQuery.data, viewOrder],
  );

  useEffect(() => {
    if (!viewOrder) return;
    if (orderDetailQuery.isLoading || orderDetailQuery.isFetching) return;
    if (orderDetailQuery.isError) {
      toast.error(orderDetailQuery.error?.message || 'Could not open this report');
      setViewOrder(null);
      return;
    }
    if (orderDetailQuery.isSuccess && selectedReport == null) {
      toast.error('No laboratory report is available for this test yet.');
      setViewOrder(null);
    }
  }, [
    viewOrder,
    selectedReport,
    orderDetailQuery.isLoading,
    orderDetailQuery.isFetching,
    orderDetailQuery.isError,
    orderDetailQuery.isSuccess,
    orderDetailQuery.error,
  ]);

  const ordersQuery = useLabOrdersQuery(
    {
      view,
      search: debouncedSearch,
      priority,
      // Only send real API categories; test-name options are filtered client-side.
      category: category !== 'all' && isApiLabOrderCategory(category) ? category : 'all',
      date,
      pageSize: 100,
    },
    { enabled: canViewLab },
  );

  const orders = useMemo(() => {
    const rows = ordersQuery.data?.data ?? [];
    return rows
      .filter((order) => {
        if (isLabOrRadCode(techDeptCode) && !isOrderForLabDept(order, techDeptCode)) {
          return false;
        }
        return orderMatchesCategoryFilter(order, category);
      })
      .filter((order) => {
        if (filterSource === 'all') return true;
        return normalizeEncounterType(order.encounterType) === filterSource;
      })
      .sort((a, b) => {
        const byTime = orderCreatedAtMs(b) - orderCreatedAtMs(a);
        if (byTime !== 0) return byTime;
        return Number(b.id) - Number(a.id);
      });
  }, [ordersQuery.data?.data, techDeptCode, category, filterSource]);

  const total = orders.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE) || 1);
  const safePage = Math.min(page, pageCount);
  const pagedOrders = useMemo(
    () => orders.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [orders, safePage],
  );

  const hasExtraFilters = search || priority !== 'all' || category !== 'all' || date || filterSource !== 'all';

  const resetExtraFilters = () => {
    setSearch('');
    setPriority('all');
    setCategory('all');
    setDate('');
    setFilterSource('all');
    setPage(1);
  };

  const handleRowAction = (order) => {
    if (order.status === LAB_ORDER_STATUS.CANCELLED) return;
    if (order.status === LAB_ORDER_STATUS.COMPLETED) {
      setViewOrder(order);
      return;
    }
    navigate(labUploadPath(order.id));
  };

  const activeTab = VIEW_TABS.find((t) => t.id === view) ?? VIEW_TABS[0];

  if (!canViewLab) {
    return (
      <LabLayout pageTitle="Pending Tests" compact>
        <EmptyState
          icon={ClipboardList}
          title="Lab access denied"
          description="You do not have permission to view lab orders."
        />
      </LabLayout>
    );
  }

  const openingOrderId = viewOrder?.id ?? null;
  const openingReport = openingOrderId != null && !selectedReport && (orderDetailQuery.isLoading || orderDetailQuery.isFetching);

  return (
    <LabLayout pageTitle="Pending Tests" compact>
      <LabReportDetailModal
        report={selectedReport}
        onClose={() => setViewOrder(null)}
      />
      <div className="lab-orders-page">
      <div className="lab-card">
        <div className="lab-status-tabs">
          {VIEW_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`lab-status-tab${view === tab.id ? ' is-active' : ''}`}
              onClick={() => setView(tab.id)}
            >
              <span className="lab-status-tab__label">{tab.label}</span>
              <span className="lab-status-tab__hint">{tab.hint}</span>
            </button>
          ))}
        </div>

        <div className="lab-filters">
          <div className="lab-filter-group" style={{ flex: 2, minWidth: 200 }}>
            <label htmlFor="lab-orders-search">Search</label>
            <input
              id="lab-orders-search"
              type="search"
              className="search-input"
              placeholder="Patient, ID, Test, Doctor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="lab-filter-group">
            <label htmlFor="lab-orders-source">Source</label>
            <select
              id="lab-orders-source"
              value={filterSource}
              onChange={(e) => setFilterSource(e.target.value)}
            >
              <option value="all">All</option>
              <option value="OPD">OPD</option>
              <option value="IPD">IPD</option>
            </select>
          </div>
          <div className="lab-filter-group">
            <label htmlFor="lab-orders-priority">Priority</label>
            <select id="lab-orders-priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="all">All</option>
              <option value="urgent">Urgent</option>
              <option value="normal">Normal</option>
            </select>
          </div>
          <div className="lab-filter-group">
            <label htmlFor="lab-orders-category">Category</label>
            <select id="lab-orders-category" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">All</option>
              {categoryOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div className="lab-filter-group">
            <DateInput
              id="lab-orders-date"
              label="Date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          {hasExtraFilters && (
            <button type="button" className="lab-filter-reset" onClick={resetExtraFilters}>
              ✕ Clear filters
            </button>
          )}
        </div>

        <QueryFeedback
          isLoading={ordersQuery.isLoading}
          isError={ordersQuery.isError}
          error={ordersQuery.error}
          onRetry={ordersQuery.refetch}
        >
          <div className="lab-result-count">
            <strong>{activeTab.label}</strong> — {total} test{total !== 1 ? 's' : ''}
          </div>

          {orders.length === 0 ? (
            <div className="lab-empty">
              <div className="lab-empty-icon">📋</div>
              <h3>No orders in this list</h3>
              <p>{activeTab.hint}</p>
            </div>
          ) : (
            <>
              <div className="lab-table-wrap">
                <table className="lab-table lab-table--stack">
                  <thead>
                    <tr>
                      <th>Patient Name</th>
                      <th>Source</th>
                      <th>Ward</th>
                      <th>Bed</th>
                      <th>Doctor</th>
                      <th>Test</th>
                      <th>Price</th>
                      <th>Priority</th>
                      <th>Requested</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedOrders.map((o) => {
                      const location = visitLocationLabel(o);
                      return (
                      <tr key={o.id}>
                        <td className="lab-archive-patient" data-label="Patient Name">
                          <span className="lab-archive-patient__name">{formatPersonName(o.patientName)}</span>
                          <span className="lab-archive-meta lab-archive-patient__id">{o.patientId}</span>
                        </td>
                        <td data-label="Source">
                          <LabEncounterBadge encounterType={o.encounterType} />
                        </td>
                        <td className="lab-location-cell" data-label="Ward">{location.ward}</td>
                        <td className="lab-location-cell" data-label="Bed">{location.bed}</td>
                        <td data-label="Doctor">{formatPersonName(o.doctorName)}</td>
                        <td data-label="Test">{o.testName}</td>
                        <td data-label="Price">{formatCurrency(o.price, { empty: '—' })}</td>
                        <td data-label="Priority">
                          <span className={`lab-badge ${o.priority}`}>
                            {o.priority === 'urgent' || o.priority === 'stat' ? '⚠ ' : ''}
                            {o.priorityLabel ?? o.priority}
                          </span>
                        </td>
                        <td data-label="Requested" style={{ color: '#6b7f99', whiteSpace: 'nowrap' }}>{o.requestedAt}</td>
                        <td data-label="Status">
                          <span
                            className={`lab-badge ${statusBadgeClass(o.status)}`}
                            title={LAB_STATUS_META[o.status]?.description}
                          >
                            {statusLabel(o.status)}
                          </span>
                        </td>
                        <td data-label="Action">
                          <button
                            type="button"
                            className={`lab-btn lab-btn-sm ${
                              o.status === LAB_ORDER_STATUS.COMPLETED || o.status === LAB_ORDER_STATUS.CANCELLED
                                ? 'lab-btn-secondary'
                                : 'lab-btn-primary'
                            }`}
                            disabled={
                              o.status === LAB_ORDER_STATUS.CANCELLED
                              || (openingReport && openingOrderId === o.id)
                            }
                            title={
                              o.status === LAB_ORDER_STATUS.CANCELLED
                                ? 'This test was cancelled. Start / Upload is not available.'
                                : undefined
                            }
                            onClick={() => handleRowAction(o)}
                          >
                            {openingReport && openingOrderId === o.id
                              ? 'Opening…'
                              : uploadActionLabel(o.status)}
                          </button>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <TablePagination
                page={safePage}
                totalPages={pageCount}
                totalItems={total}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
                itemLabel="tests"
              />
            </>
          )}
        </QueryFeedback>
      </div>
      </div>
    </LabLayout>
  );
}
