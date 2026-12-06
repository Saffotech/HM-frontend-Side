import { useMemo, useRef, useState } from 'react';
import { KeyRound, Search, ShieldCheck, Users } from 'lucide-react';
import AdminLayout from '@/features/admin/components/AdminLayout';
import { Avatar, Button, Modal, QueryFeedback, SearchBar, Select, TablePagination } from '@/shared/components/common';
import PageHeader from '@/components/ui/PageHeader';
import { toast } from '@/shared/utils/toast';
import { useAdminRolesQuery, useAdminStaffListQuery } from '@/shared/hooks/queries/useAdminQuery';
import { filterHospitalStaffRecords } from '@/features/manager/utils/hospitalManagerRoles';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import { STAFF_MODULES, isStaffModuleKey } from '@/shared/modules/moduleAccess';
import {
  getModuleCatalog,
  getStaffModuleAccess,
  updateStaffModuleAccess,
} from '@/features/admin/api/moduleAccess';
import '@/features/admin/styles/admin-module-access.css';

const PAGE_SIZE = 20;
const ROLE_BY_MODULE = {
  opd: 'opd_billing', ipd: 'ipd', doctor: 'doctor', nurse: 'nurse',
  pharmacy: 'pharmacist', lab: 'lab_technician', reception: 'receptionist',
};

function SummaryCard({ icon: Icon, label, value, tone }) {
  return (
    <article className={`module-access-summary-card module-access-summary-card--${tone}`}>
      <span className="module-access-summary-card__icon"><Icon size={19} aria-hidden /></span>
      <span className="module-access-summary-card__label">{label}</span>
      <strong className="module-access-summary-card__value">{value}</strong>
    </article>
  );
}

function AccessToggle({ module, checked, disabled, locked, onChange }) {
  const id = `module-access-${module.key}`;
  const note = locked
    ? 'Primary desk · always assigned'
    : disabled
      ? 'Unavailable for this hospital'
      : checked ? 'Additional desk assigned' : 'Additional desk not assigned';

  return (
    <label className={`module-access-toggle${checked ? ' is-enabled' : ''}${disabled ? ' is-disabled' : ''}`} htmlFor={id}>
      <span className="module-access-toggle__copy">
        <strong>{module.label}</strong>
        <small>{note}</small>
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled || locked}
        onChange={onChange}
        aria-label={`${module.label} access`}
      />
      <span className="module-access-toggle__track" aria-hidden="true"><span /></span>
    </label>
  );
}

function staffName(user) {
  const raw = user?.full_name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim();
  return formatPersonName(raw) || user?.email || 'Staff member';
}

function roleLabel(user) {
  const role = user?.role_name || user?.role || '';
  return String(role).replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) || '—';
}

function isGrantableStaff(user) {
  const role = user?.role_name || user?.role;
  return Object.values(ROLE_BY_MODULE).includes(role);
}

function errorMessage(error) {
  if (error?.status === 403) return 'You do not have permission to manage module access.';
  if (error?.status === 404) return 'This staff member was not found in your hospital.';
  if (error?.status === 422) return error.detail || error.message || 'The module selection is invalid.';
  if (error?.status === 400) return error.detail || error.message || 'The selected module cannot be assigned.';
  return error?.message || 'Unable to load module access. Check your connection and try again.';
}

export default function AdminModuleAccessPage() {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState(null);
  const [access, setAccess] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [draftGrants, setDraftGrants] = useState([]);
  const [loadingAccess, setLoadingAccess] = useState(false);
  const [accessError, setAccessError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [accessByUser, setAccessByUser] = useState({});
  const requestId = useRef(0);

  const queryParams = useMemo(() => ({
    page,
    limit: PAGE_SIZE,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(roleFilter !== 'all' ? { role_id: Number(roleFilter) } : {}),
  }), [page, roleFilter, search]);
  const rolesQuery = useAdminRolesQuery();
  const staffQuery = useAdminStaffListQuery(queryParams);
  const users = useMemo(
    () => filterHospitalStaffRecords(staffQuery.data?.staff ?? []),
    [staffQuery.data?.staff],
  );
  const total = staffQuery.data?.total ?? 0;
  const roleOptions = useMemo(() => [
    { value: 'all', label: 'All roles' },
    ...(rolesQuery.data ?? [])
      .filter((role) => role?.id != null && (role.name === 'manager' || Object.values(ROLE_BY_MODULE).includes(role.name)))
      .map((role) => ({ value: String(role.id), label: roleLabel({ role_name: role.name }) })),
  ], [rolesQuery.data]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasDraftChanges = Boolean(access) && (
    draftGrants.length !== (access.grants ?? []).length
    || draftGrants.some((key) => !(access.grants ?? []).includes(key))
  );
  const supportedCatalog = useMemo(() => {
    const byKey = new Map(catalog.filter((item) => isStaffModuleKey(item?.key)).map((item) => [item.key, item]));
    return STAFF_MODULES.filter((module) => byKey.has(module.key))
      .map((module) => ({ ...module, ...byKey.get(module.key) }));
  }, [catalog]);

  const loadAccess = async (user) => {
    const currentRequest = ++requestId.current;
    setSelectedUser(user);
    setAccess(null);
    setCatalog([]);
    setDraftGrants([]);
    setAccessError(null);
    setConfirming(false);
    setLoadingAccess(true);
    try {
      const [staffAccess, catalogResponse] = await Promise.all([
        getStaffModuleAccess(user.id ?? user.user_id),
        getModuleCatalog(),
      ]);
      if (currentRequest !== requestId.current) return;
      const normalizedAccess = {
        ...staffAccess,
        grants: Array.isArray(staffAccess?.grants)
          ? staffAccess.grants.filter(isStaffModuleKey)
          : [],
      };
      setAccess(normalizedAccess);
      setCatalog(Array.isArray(catalogResponse?.modules) ? catalogResponse.modules : []);
      setDraftGrants(normalizedAccess.grants.filter((key) => key !== normalizedAccess.primary_module));
      setAccessByUser((previous) => ({ ...previous, [user.id ?? user.user_id]: normalizedAccess }));
    } catch (error) {
      if (currentRequest === requestId.current) setAccessError(error);
    } finally {
      if (currentRequest === requestId.current) setLoadingAccess(false);
    }
  };

  const closeAccess = () => {
    if (saving) return;
    requestId.current += 1;
    setSelectedUser(null);
    setAccess(null);
    setCatalog([]);
    setDraftGrants([]);
    setLoadingAccess(false);
    setAccessError(null);
    setConfirming(false);
  };

  const toggleModule = (moduleKey) => {
    setDraftGrants((current) => current.includes(moduleKey)
      ? current.filter((key) => key !== moduleKey)
      : [...current, moduleKey]);
  };

  const saveAccess = async () => {
    if (!selectedUser || !access || saving) return;
    const userId = selectedUser.id ?? selectedUser.user_id;
    const enabledKeys = new Set(catalog.filter((item) => item?.enabled && isStaffModuleKey(item.key)).map((item) => item.key));
    const moduleKeys = [...new Set(draftGrants)]
      .filter((key) => isStaffModuleKey(key) && key !== access.primary_module && enabledKeys.has(key));
    setSaving(true);
    try {
      const updatedAccess = await updateStaffModuleAccess(userId, moduleKeys);
      const normalizedAccess = {
        ...updatedAccess,
        grants: Array.isArray(updatedAccess?.grants) ? updatedAccess.grants.filter(isStaffModuleKey) : [],
      };
      setAccess(normalizedAccess);
      setDraftGrants(normalizedAccess.grants.filter((key) => key !== normalizedAccess.primary_module));
      setAccessByUser((previous) => ({ ...previous, [userId]: normalizedAccess }));
      setConfirming(false);
      toast.success(`Module access updated for ${staffName(selectedUser)}`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const setFilter = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  return (
    <AdminLayout pageTitle="Module Access" compact>
      <div className="admin-page admin-page--compact admin-module-access-page">
        <PageHeader
          title="Module Access Management"
          subtitle="Manage which hospital desks staff can access. Each person keeps their existing account and primary role."
          eyebrow="Hospital administration"
        />

        <section className="module-access-summary" aria-label="Module access overview">
          <SummaryCard icon={Users} label="Hospital Staff" value={total} tone="blue" />
          <SummaryCard icon={Users} label="Staff on This Page" value={users.length} tone="green" />
          <SummaryCard icon={KeyRound} label="Supported Desks" value={STAFF_MODULES.length} tone="purple" />
        </section>

        <section className="admin-card admin-panel-panel-card module-access-table-card" aria-label="Hospital users">
          <div className="module-access-toolbar">
            <div className="module-access-toolbar__intro">
              <h2>Hospital users</h2>
              <p>{total} {total === 1 ? 'staff member' : 'staff members'} found</p>
            </div>
            <div className="module-access-filters">
              <div className="module-access-search">
                <label htmlFor="module-access-user-search">Search staff</label>
                <div className="module-access-search__control">
                  <Search size={16} aria-hidden />
                  <SearchBar id="module-access-user-search" value={search} onChange={setFilter(setSearch)} placeholder="Name or email" />
                </div>
              </div>
              <Select label="Filter by role" value={roleFilter} onChange={setFilter(setRoleFilter)} options={roleOptions} />
            </div>
          </div>

          <QueryFeedback
            isLoading={staffQuery.isLoading}
            isError={staffQuery.isError}
            error={staffQuery.error}
            onRetry={staffQuery.refetch}
          >
            {users.length ? (
              <>
                <div className="admin-table-wrap module-access-table-wrap">
                  <table className="admin-table admin-table--stack module-access-table">
                    <thead>
                      <tr>
                        <th>User</th><th>Employee ID</th><th>Role</th><th>Department</th>
                        <th>Assigned Desks</th><th>Access Status</th><th className="admin-table__actions">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((user) => {
                        const userId = user.id ?? user.user_id;
                        const loadedAccess = accessByUser[userId];
                        const moduleCount = loadedAccess?.allowed_modules?.length;
                        const grantable = isGrantableStaff(user);
                        return (
                          <tr key={userId}>
                            <td data-label="User">
                              <span className="module-access-user">
                                <Avatar name={staffName(user)} size={36} />
                                <strong>{staffName(user)}</strong>
                              </span>
                            </td>
                            <td data-label="Employee ID">{user.employee_id || '—'}</td>
                            <td data-label="Role"><span className="module-access-role">{roleLabel(user)}</span></td>
                            <td data-label="Department">{user.department_name || '—'}</td>
                            <td data-label="Assigned Desks">
                              <span className="module-access-count">{moduleCount == null ? 'Open to view' : moduleCount}</span>
                            </td>
                            <td data-label="Access Status">
                              <span className={`module-access-status${moduleCount > 0 ? ' is-active' : ''}`}>
                                <span aria-hidden="true" />{moduleCount == null ? 'Not loaded' : moduleCount ? 'Active' : 'No Access'}
                              </span>
                            </td>
                            <td data-label="Actions" className="admin-table__actions">
                              {grantable ? (
                                <Button type="button" size="sm" className="module-access-manage-button" onClick={() => loadAccess(user)}>
                                  Manage Access
                                </Button>
                              ) : <span className="module-access-status">Primary role cannot receive extra desks</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <TablePagination page={page} totalPages={totalPages} totalItems={total} pageSize={PAGE_SIZE} onPageChange={setPage} itemLabel="staff" />
              </>
            ) : (
              <div className="module-access-empty">
                <span><Search size={20} aria-hidden /></span>
                <h3>{search || roleFilter !== 'all' ? 'No staff match these filters' : 'No hospital staff found'}</h3>
                <p>{search || roleFilter !== 'all' ? 'Try a different name, email, or role.' : 'Staff accounts will appear here when they are registered.'}</p>
                {(search || roleFilter !== 'all') && (
                  <Button type="button" variant="outline" onClick={() => { setSearch(''); setRoleFilter('all'); setPage(1); }}>Clear filters</Button>
                )}
              </div>
            )}
          </QueryFeedback>
        </section>
      </div>

      <Modal
        isOpen={Boolean(selectedUser)}
        onClose={closeAccess}
        title={confirming ? 'Confirm access changes' : 'Manage module access'}
        size="lg"
        panelClassName="module-access-modal"
        footer={access && !loadingAccess && !accessError ? (confirming ? (
          <>
            <Button type="button" variant="outline" disabled={saving} onClick={() => setConfirming(false)}>Review changes</Button>
            <Button type="button" disabled={saving} onClick={saveAccess}>{saving ? 'Saving…' : 'Confirm and save'}</Button>
          </>
        ) : (
          <>
            <Button type="button" variant="outline" disabled={saving} onClick={closeAccess}>Close</Button>
            <Button type="button" disabled={!hasDraftChanges || saving} onClick={() => setConfirming(true)}>Review and save</Button>
          </>
        )) : null}
      >
        {selectedUser && (
          <>
            <div className="module-access-user-detail">
              <Avatar name={staffName(selectedUser)} size={48} />
              <div>
                <h3>{staffName(selectedUser)}</h3>
                <p>{selectedUser.employee_id || selectedUser.email || 'Staff account'} <span>·</span> {roleLabel(selectedUser)} <span>·</span> {selectedUser.department_name || 'No department'}</p>
              </div>
            </div>
            {(loadingAccess || accessError) && (
              <QueryFeedback
                isLoading={loadingAccess}
                isError={Boolean(accessError)}
                error={accessError ? { ...accessError, message: errorMessage(accessError) } : null}
                onRetry={() => loadAccess(selectedUser)}
              />
            )}
            {access && !loadingAccess && !accessError && (confirming ? (
              <div className="module-access-confirm">
                <span className="module-access-confirm__icon"><ShieldCheck size={23} aria-hidden /></span>
                <h3>Save module access for {staffName(selectedUser)}?</h3>
                <p>The primary desk remains assigned. This replaces only the additional desk grants.</p>
                <div className="module-access-confirm__summary">
                  <strong>{draftGrants.length} additional {draftGrants.length === 1 ? 'desk' : 'desks'} selected</strong>
                  <span>{draftGrants.length ? draftGrants.map((key) => STAFF_MODULES.find((item) => item.key === key)?.label || key).join(', ') : 'All additional desk access will be cleared.'}</span>
                </div>
              </div>
            ) : (
              <>
                <p className="module-access-modal__hint">Choose additional desks for this staff account. The primary desk is assigned and locked.</p>
                <div className="module-access-module-list">
                  {supportedCatalog.map((module) => {
                    const isPrimary = module.key === access.primary_module;
                    const enabled = module.enabled === true;
                    return (
                      <AccessToggle
                        key={module.key}
                        module={module}
                        checked={isPrimary || draftGrants.includes(module.key)}
                        disabled={!enabled || saving}
                        locked={isPrimary}
                        onChange={() => toggleModule(module.key)}
                      />
                    );
                  })}
                </div>
                <p className="module-access-selected-count">{draftGrants.length} additional {draftGrants.length === 1 ? 'desk' : 'desks'} selected</p>
              </>
            ))}
          </>
        )}
      </Modal>
    </AdminLayout>
  );
}
