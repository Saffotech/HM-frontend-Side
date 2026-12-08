import { filterHospitalStaffRecords } from '../../manager/utils/hospitalManagerRoles.js';
import { formatPersonName } from '@/shared/utils/formatPersonName';

export const DASHBOARD_FILTERS = {
  TOTAL_STAFF: 'total_staff',
  ACTIVE_STAFF: 'active_staff',
  TODAY_EVENTS: 'today_events',
};

export const DASHBOARD_FILTER_META = {
  [DASHBOARD_FILTERS.TOTAL_STAFF]: {
    tableTitle: 'All staff',
    emptyMessage: 'No staff records found.',
    searchPlaceholder: 'Search by name, email, role, department…',
    noResultsMessage: 'No staff match your search.',
    columns: [
      { key: 'name', label: 'Name' },
      { key: 'email', label: 'Email' },
      { key: 'role', label: 'Role' },
      { key: 'department', label: 'Department' },
      { key: 'status', label: 'Status' },
    ],
  },
  [DASHBOARD_FILTERS.ACTIVE_STAFF]: {
    tableTitle: 'Active staff',
    emptyMessage: 'No active staff found.',
    searchPlaceholder: 'Search by name, email, role, department…',
    noResultsMessage: 'No active staff match your search.',
    columns: [
      { key: 'name', label: 'Name' },
      { key: 'email', label: 'Email' },
      { key: 'role', label: 'Role' },
      { key: 'department', label: 'Department' },
      { key: 'joined', label: 'Joined' },
    ],
  },
  [DASHBOARD_FILTERS.TODAY_EVENTS]: {
    tableTitle: "Today's audit events",
    emptyMessage: 'No audit events recorded today.',
    searchPlaceholder: 'Search by actor, action, target…',
    noResultsMessage: 'No events match your search.',
    columns: [
      { key: 'time', label: 'Time' },
      { key: 'actor', label: 'Actor' },
      { key: 'action', label: 'Action' },
      { key: 'target', label: 'Target' },
    ],
  },
};

function staffDisplayName(user) {
  const name = String(user.full_name || '').trim()
    || `${user.first_name || ''} ${user.last_name || ''}`.trim();
  if (name) return formatPersonName(name);
  return user.email || '—';
}

function formatJoinedDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatAuditTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildStaffRows(staff = [], { activeOnly = false } = {}) {
  const visible = filterHospitalStaffRecords(staff);
  const rows = activeOnly ? visible.filter((s) => s.is_active) : visible;
  return rows.map((user) => ({
    id: user.id,
    name: staffDisplayName(user),
    email: user.email || '—',
    role: user.role_name || user.role || '—',
    department: user.department_name || user.department || '—',
    status: user.is_active ? 'Active' : 'Inactive',
    joined: formatJoinedDate(user.created_at),
    isActive: Boolean(user.is_active),
  }));
}

export function buildAuditRows(logs = []) {
  return logs.map((log) => ({
    id: log.id,
    time: formatAuditTime(log.timestamp),
    actor: log.actor || '—',
    action: log.action?.replace(/_/g, ' ') || '—',
    target: log.target || '—',
    actionKey: log.action,
  }));
}

export function getDashboardTableRows(
  filter,
  { staff = [], auditLogs = [] } = {},
) {
  switch (filter) {
    case DASHBOARD_FILTERS.ACTIVE_STAFF:
      return buildStaffRows(staff);
    case DASHBOARD_FILTERS.TODAY_EVENTS:
      return buildAuditRows(auditLogs);
    case DASHBOARD_FILTERS.TOTAL_STAFF:
    default:
      return buildStaffRows(staff);
  }
}

