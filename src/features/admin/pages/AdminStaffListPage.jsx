import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Eye, Plus, Trash2, UserCheck, UserX } from 'lucide-react';
import AdminLayout from '@/features/admin/components/AdminLayout';
import AdminPageHeader from '@/features/admin/components/AdminPageHeader';
import ManagerRoleBadge from '@/features/manager/components/ManagerRoleBadge';
import ManagerStaffStatusBadge from '@/features/manager/components/ManagerStaffStatusBadge';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import {
  useActivateStaffMutation,
  useAdminRolesQuery,
  useAdminStaffListQuery,
  useDeleteStaffMutation,
} from '@/shared/hooks/queries/useAdminQuery';
import {
  Button,
  ConfirmDialog,
  QueryFeedback,
  SearchBar,
  Select,
  TablePagination,
} from '@/shared/components/common';
import { adminPanelRoutes } from '@/shared/constants';
import { filterHospitalStaffRecords, filterHospitalRoleRecords } from '@/features/manager/utils/hospitalManagerRoles';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import { toast } from '@/shared/utils/toast';

const PAGE_SIZE = 20;

function staffName(u) {
  if (!u) return 'this user';
  const raw = formatPersonName(u.full_name) || `${u.first_name || ''} ${u.last_name || ''}`.trim();
  if (!raw) return u.email || 'this user';
  if (raw.includes('@')) return raw;
  return formatPersonName(raw);
}

/* Legacy identifier preserved: SuperAdminStaffListPage. Active name: AdminStaffListPage. */
export default function AdminStaffListPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const panel = adminPanelRoutes(pathname);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState(null);
  const debouncedSearch = useDebouncedValue(search, 300);

  const rolesQuery = useAdminRolesQuery();
  const roles = rolesQuery.data;

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, roleFilter, statusFilter]);

  const queryParams = useMemo(() => {
    const params = { page, limit: PAGE_SIZE };
    if (debouncedSearch) params.search = debouncedSearch;
    if (roleFilter !== 'all') params.role_id = Number(roleFilter);
    if (statusFilter === 'active') params.is_active = true;
    if (statusFilter === 'inactive') params.is_active = false;
    return params;
  }, [debouncedSearch, roleFilter, statusFilter, page]);

  const staffQuery = useAdminStaffListQuery(queryParams);

  const staff = useMemo(
    () => filterHospitalStaffRecords(staffQuery.data?.staff ?? []),
    [staffQuery.data?.staff],
  );
  const total = staffQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const isLoading = staffQuery.isLoading;
  const isError = staffQuery.isError;
  const error = staffQuery.error;

  const activateMutation = useActivateStaffMutation();
  const deleteMutation = useDeleteStaffMutation();

  const roleOptions = useMemo(
    () => [
      { value: 'all', label: 'All roles' },
      ...(filterHospitalRoleRecords(roles)?.map((r) => ({
        value: String(r.id),
        label: r.name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      })) ?? []),
    ],
    [roles],
  );

  const statusOptions = [
    { value: 'all', label: 'All statuses' },
    { value: 'active', label: 'Active only' },
    { value: 'inactive', label: 'Inactive only' },
  ];

  async function handleConfirm() {
    if (!confirm) return;

    try {
      if (confirm.type === 'delete') {
        await deleteMutation.mutateAsync({ id: confirm.user.id });
        toast.success('Staff member deleted successfully');
      } else {
        await activateMutation.mutateAsync({
          id: confirm.user.id,
          is_active: !confirm.user.is_active,
        });
        toast.success('Staff status updated');
      }
    } catch (err) {
      toast.error(err?.message || 'Action failed');
    } finally {
      setConfirm(null);
    }
  }

  return (
    <AdminLayout pageTitle="Staff" compact>
      <div className="admin-page admin-page--compact admin-panel-staff-list-page">
        <AdminPageHeader
          title="Staff Member"
          actions={(
            <Button onClick={() => navigate(panel.staffNew)}>
              <Plus size={16} aria-hidden />
              Register Staff
            </Button>
          )}
        />

        <div className="admin-card admin-panel-panel-card admin-panel-filters-card">
          <div className="admin-card__body">
            <div className="admin-filters">
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Search by Name or Email…"
              />
              <Select
                value={roleFilter}
                onChange={setRoleFilter}
                options={roleOptions}
                placeholder="All roles"
              />
              <Select
                value={statusFilter}
                onChange={setStatusFilter}
                options={statusOptions}
                placeholder="All statuses"
              />
            </div>
          </div>
        </div>

        <div className="admin-card admin-panel-panel-card admin-card--flat admin-datatable">
          <QueryFeedback
            isLoading={isLoading}
            isError={isError}
            error={error}
            onRetry={staffQuery.refetch}
          >
            {!staff.length ? (
              <div className="admin-empty-state">
                <p>No staff found.</p>
              </div>
            ) : (
              <>
                <div className="admin-table-wrap">
                  <table className="admin-table admin-table--stack">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Status</th>
                        <th className="admin-table__actions">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {staff.map((u) => (
                        <tr key={u.id}>
                          <td data-label="Name"><span>{staffName(u)}</span></td>
                          <td data-label="Email"><span>{u.email}</span></td>
                          <td data-label="Role"><ManagerRoleBadge roleName={u.role || u.role_name} /></td>
                          <td data-label="Status">
                            <ManagerStaffStatusBadge isActive={u.is_active !== false} />
                          </td>
                          <td className="admin-table__actions" data-label="Actions">
                            <div className="admin-table__actions-inner admin-panel-staff-list__actions">
                              <button
                                type="button"
                                className="admin-panel-staff-list__action admin-panel-staff-list__action--view"
                                onClick={() => navigate(panel.staffDetail(u.id))}
                              >
                                <Eye size={14} aria-hidden />
                                View
                              </button>
                              <button
                                type="button"
                                className={`admin-panel-staff-list__action ${
                                  u.is_active === false
                                    ? 'admin-panel-staff-list__action--activate'
                                    : 'admin-panel-staff-list__action--deactivate'
                                }`}
                                onClick={() => setConfirm({ type: 'activate', user: u })}
                              >
                                {u.is_active === false ? (
                                  <UserCheck size={14} aria-hidden />
                                ) : (
                                  <UserX size={14} aria-hidden />
                                )}
                                {u.is_active === false ? 'Activate' : 'Deactivate'}
                              </button>
                              <button
                                type="button"
                                className="admin-panel-staff-list__action admin-panel-staff-list__action--delete"
                                onClick={() => setConfirm({ type: 'delete', user: u })}
                              >
                                <Trash2 size={14} aria-hidden />
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  page={page}
                  totalPages={totalPages}
                  totalItems={total}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPage}
                  itemLabel="staff"
                />
              </>
            )}
          </QueryFeedback>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(confirm)}
        title={confirm?.type === 'delete' ? 'Delete user' : 'Update status'}
        message={
          confirm
            ? confirm.type === 'delete'
              ? `Permanently delete ${staffName(confirm.user)}?`
              : `Change status for ${staffName(confirm.user)}?`
            : ''
        }
        confirmLabel={confirm?.type === 'delete' ? 'Delete' : 'Confirm'}
        onConfirm={handleConfirm}
        onCancel={() => setConfirm(null)}
      />
    </AdminLayout>
  );
}
