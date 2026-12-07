import { useMemo } from 'react';
import { ArrowLeft, ShieldPlus } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import AdminLayout from '@/features/admin/components/AdminLayout';
import AdminPageHeader from '@/features/admin/components/AdminPageHeader';
import AdminRoleCard from '@/features/admin/components/AdminRoleCard';
import ManagerEmptyState from '@/features/manager/components/ManagerEmptyState';
import { useAdminDashboardQuery, useAdminRolesQuery } from '@/shared/hooks/queries/useAdminQuery';
import { Button, QueryFeedback } from '@/shared/components/common';
import { adminPanelRoutes } from '@/shared/constants';
import { filterHospitalRoleRecords } from '@/features/manager/utils/hospitalManagerRoles';

/** Display order for System roles cards (API may return any order). */
const ROLE_CARD_ORDER = [
  'admin',
  'receptionist',
  'opd_billing',
  'doctor',
  'ipd',
  'nurse',
  'lab_technician',
  'pharmacist',
  'manager',
];

function roleSortIndex(name) {
  const idx = ROLE_CARD_ORDER.indexOf(String(name || '').toLowerCase());
  return idx === -1 ? ROLE_CARD_ORDER.length + 1 : idx;
}

function buildStaffCounts(staffByRole = []) {
  return staffByRole.reduce((acc, row) => {
    if (row.role_name) acc[row.role_name] = row.count ?? 0;
    return acc;
  }, {});
}

/* Legacy identifier preserved: SuperAdminRolesListPage. Active name: AdminRolesListPage. */
export default function AdminRolesListPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const panel = adminPanelRoutes(location.pathname);
  const apiQuery = useAdminRolesQuery();
  const dashboardQuery = useAdminDashboardQuery();

  const roles = useMemo(() => {
    const list = filterHospitalRoleRecords(apiQuery.data ?? [])
      .filter((role) => String(role?.name || '').toLowerCase() !== 'patient');
    return [...list].sort((a, b) => {
      const byOrder = roleSortIndex(a.name) - roleSortIndex(b.name);
      if (byOrder !== 0) return byOrder;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
  }, [apiQuery.data]);

  const staffCounts = useMemo(
    () => buildStaffCounts(dashboardQuery.data?.staff_by_role ?? []),
    [dashboardQuery.data?.staff_by_role],
  );

  const isLoading = apiQuery.isLoading;
  const isError = apiQuery.isError;
  const error = apiQuery.error;

  return (
    <AdminLayout pageTitle="Roles">
      <div className="admin-page admin-panel-roles-page">
        <AdminPageHeader
          title="Total Module"
          actions={(
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(location.key === 'default' ? panel.dashboard : -1)}
            >
              <ArrowLeft size={16} aria-hidden />
              Back
            </Button>
          )}
        />

        <QueryFeedback
          isLoading={isLoading}
          isError={isError}
          error={error}
          onRetry={() => {
            apiQuery.refetch();
            dashboardQuery.refetch();
          }}
        >
          {!roles?.length ? (
            <div className="admin-card admin-panel-panel-card">
              <ManagerEmptyState
                icon={<ShieldPlus size={22} />}
                title="No roles found"
                description="Create a role to begin assigning permissions."
              />
            </div>
          ) : (
            <div className="admin-panel-role-cards-grid">
              {roles.map((role) => (
                <AdminRoleCard
                  key={role.id}
                  role={role}
                  staffCount={staffCounts[role.name] ?? 0}
                />
              ))}
            </div>
          )}
        </QueryFeedback>
      </div>
    </AdminLayout>
  );
}
