import { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, KeyRound, Layers, Search, ShieldCheck, Users } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import AdminLayout from '@/features/admin/components/AdminLayout';
import { Avatar, Button, Modal, QueryFeedback, SearchBar, Select, TablePagination } from '@/shared/components/common';
import PageHeader from '@/components/ui/PageHeader';
import { toast } from '@/shared/utils/toast';
import { useAdminRolesQuery, useAdminStaffListQuery } from '@/shared/hooks/queries/useAdminQuery';
import { queryKeys } from '@/shared/api/queryKeys';
import { adminPanelRoutes } from '@/shared/constants';
import { filterHospitalRoleRecords, filterHospitalStaffRecords } from '@/features/manager/utils/hospitalManagerRoles';
import ManagerRoleBadge from '@/features/manager/components/ManagerRoleBadge';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import { STAFF_MODULES, isStaffModuleKey } from '@/shared/modules/moduleAccess';
import { asDepartmentList } from '@/shared/utils/labDepartments';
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

function SummaryCard({ icon: Icon, label, value, tone, onClick }) {
  const className = `module-access-summary-card module-access-summary-card--${tone}${onClick ? ' module-access-summary-card--interactive' : ''}`;
  const content = (
    <>
      <span className="module-access-summary-card__icon"><Icon size={19} aria-hidden /></span>
      <span className="module-access-summary-card__label">{label}</span>
      <strong className="module-access-summary-card__value">{value}</strong>
    </>
  );
  if (onClick) {
    return <button type="button" className={className} onClick={onClick} aria-haspopup="dialog">{content}</button>;
  }
  return <article className={className}>{content}</article>;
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

function DepartmentMultiSelect({ id, label, options, values, onChange, placeholder, disabled }) {
  const [open, setOpen] = useState(false);
  const selected = options.filter((option) => values.includes(option.value));
  const toggleValue = (value) => {
    onChange(values.includes(value)
      ? values.filter((current) => current !== value)
      : [...values, value]);
  };

  return (
    <div className="module-access-department-picker">
      <span className="module-access-department-picker__label" id={`${id}-label`}>{label}</span>
      <button
        type="button"
        id={id}
        className="module-access-department-picker__trigger"
        aria-expanded={open}
        aria-controls={`${id}-options`}
        aria-labelledby={`${id}-label`}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{selected.length ? `${selected.length} ${selected.length === 1 ? 'department' : 'departments'} selected` : placeholder}</span>
        <ChevronDown size={17} aria-hidden />
      </button>
      {open && !disabled && (
        <div className="module-access-department-picker__options" id={`${id}-options`} role="group" aria-labelledby={`${id}-label`}>
          {options.length ? options.map((option) => (
            <label key={option.value} className="module-access-department-picker__option">
              <input
                type="checkbox"
                checked={values.includes(option.value)}
                onChange={() => toggleValue(option.value)}
              />
              <span>{option.label}</span>
            </label>
          )) : <p className="module-access-department-picker__empty">No departments available.</p>}
        </div>
      )}
      {selected.length > 0 && (
        <div className="module-access-department-picker__selected" aria-label={`Selected ${label.toLowerCase()}`}>
          {selected.map((option) => (
            <span key={option.value}>{option.label}</span>
          ))}
        </div>
      )}
    </div>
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

function assignmentIdsByModule(assignments) {
  return ['doctor', 'lab'].reduce((result, moduleKey) => {
    const list = Array.isArray(assignments?.[moduleKey]) ? assignments[moduleKey] : [];
    result[moduleKey] = list
      .map((department) => department?.id ?? department?.department_id ?? department)
      .filter((id) => id != null)
      .map(String);
    return result;
  }, { doctor: [], lab: [] });
}

export default function AdminModuleAccessPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const panel = adminPanelRoutes(pathname);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState(null);
  const [access, setAccess] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [departmentCatalog, setDepartmentCatalog] = useState([]);
  const [draftGrants, setDraftGrants] = useState([]);
  const [departmentSelections, setDepartmentSelections] = useState({ doctor: [], lab: [] });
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
  const moduleCatalogQuery = useQuery({
    queryKey: queryKeys.admin.moduleAccessCatalog,
    queryFn: getModuleCatalog,
  });
  const users = useMemo(
    () => filterHospitalStaffRecords(staffQuery.data?.staff ?? []),
    [staffQuery.data?.staff],
  );
  const total = staffQuery.data?.total ?? 0;
  const departmentOptionsByKind = useMemo(
    () => asDepartmentList(departmentCatalog).reduce((groups, department) => {
      if (department?.id == null || !department?.name || !department?.kind) return groups;
      const kind = String(department.kind).toLowerCase();
      groups[kind] ??= [];
      groups[kind].push({ value: String(department.id), label: department.name });
      return groups;
    }, {}),
    [departmentCatalog],
  );
  const roleOptions = useMemo(() => [
    { value: 'all', label: 'All roles' },
    ...(rolesQuery.data ?? [])
      .filter((role) => role?.id != null && (role.name === 'manager' || Object.values(ROLE_BY_MODULE).includes(role.name)))
      .map((role) => ({ value: String(role.id), label: roleLabel({ role_name: role.name }) })),
  ], [rolesQuery.data]);
  const totalModuleCount = useMemo(
    () => filterHospitalRoleRecords(rolesQuery.data ?? [])
      .filter((role) => String(role?.name || '').toLowerCase() !== 'patient')
      .length,
    [rolesQuery.data],
  );
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const savedDepartmentSelections = assignmentIdsByModule(access?.department_assignments);
  const departmentChanges = ['doctor', 'lab'].some((moduleKey) => {
    const current = [...(departmentSelections[moduleKey] ?? [])].map(String).sort();
    const saved = [...(savedDepartmentSelections[moduleKey] ?? [])].map(String).sort();
    return current.length !== saved.length || current.some((id, index) => id !== saved[index]);
  });
  const hasDraftChanges = Boolean(access) && (
    draftGrants.length !== (access.grants ?? []).length
    || draftGrants.some((key) => !(access.grants ?? []).includes(key))
    || departmentChanges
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
    setDepartmentCatalog([]);
    setDraftGrants([]);
    setDepartmentSelections({ doctor: [], lab: [] });
    setAccessError(null);
    setConfirming(false);
    setLoadingAccess(true);
    try {
      const [staffAccess, catalogResponse] = await Promise.all([
        getStaffModuleAccess(user.id ?? user.user_id),
        moduleCatalogQuery.data ?? getModuleCatalog(),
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
      setDepartmentCatalog(asDepartmentList(catalogResponse?.departments).length
        ? catalogResponse.departments
        : staffAccess?.departments ?? []);
      setDraftGrants(normalizedAccess.grants.filter((key) => key !== normalizedAccess.primary_module));
      setDepartmentSelections(assignmentIdsByModule(staffAccess?.department_assignments));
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
    setDepartmentCatalog([]);
    setDraftGrants([]);
    setDepartmentSelections({ doctor: [], lab: [] });
    setLoadingAccess(false);
    setAccessError(null);
    setConfirming(false);
  };

  const toggleModule = (moduleKey) => {
    if (draftGrants.includes(moduleKey) && (moduleKey === 'doctor' || moduleKey === 'lab')) {
      setDepartmentSelections((current) => ({ ...current, [moduleKey]: [] }));
    }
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
      const heldDepartmentModules = new Set([
        ...moduleKeys,
        ...(access.primary_module ? [access.primary_module] : []),
      ]);
      const departmentAssignments = ['doctor', 'lab'].reduce((result, moduleKey) => {
        if (heldDepartmentModules.has(moduleKey)) {
          result[moduleKey] = (departmentSelections[moduleKey] ?? []).map(Number).filter(Number.isFinite);
        }
        return result;
      }, {});
      const updatedAccess = await updateStaffModuleAccess(userId, moduleKeys, departmentAssignments);
      const normalizedAccess = {
        ...updatedAccess,
        grants: Array.isArray(updatedAccess?.grants) ? updatedAccess.grants.filter(isStaffModuleKey) : [],
      };
      setAccess(normalizedAccess);
      setDepartmentSelections(assignmentIdsByModule(normalizedAccess?.department_assignments));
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
        />

        <section className="module-access-summary" aria-label="Module access overview">
          <SummaryCard icon={Users} label="Hospital Staff" value={total} tone="blue" />
          <SummaryCard icon={Users} label="Staff on This Page" value={users.length} tone="green" />
          <SummaryCard icon={KeyRound} label="Supported Desks" value={STAFF_MODULES.length} tone="purple" />
          <SummaryCard
            icon={Layers}
            label="Total Modules"
            value={rolesQuery.isLoading ? '…' : rolesQuery.isError ? '—' : totalModuleCount}
            tone="teal"
            onClick={() => navigate(panel.roles)}
          />
        </section>

        <section className="admin-card admin-panel-panel-card module-access-table-card" aria-label="Hospital users">
          <div className="module-access-toolbar">
            <div className="module-access-toolbar__intro">
              <h2>Hospital users</h2>
            </div>
            <div className="module-access-filters">
              <div className="module-access-search">
                <label htmlFor="module-access-user-search">Search staff</label>
                <div className="module-access-search__control">
                  <Search size={16} aria-hidden />
                  <SearchBar id="module-access-user-search" value={search} onChange={setFilter(setSearch)} placeholder="Name or Email" />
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
                        const departmentName = loadedAccess
                          ? loadedAccess.department?.name
                          : typeof user.department === 'object'
                            ? user.department?.name
                            : user.department_name || user.department;
                        return (
                          <tr key={userId}>
                            <td data-label="User">
                              <span className="module-access-user">
                                <Avatar name={staffName(user)} size={36} />
                                <strong>{staffName(user)}</strong>
                              </span>
                            </td>
                            <td data-label="Employee ID">{user.employee_id || '—'}</td>
                            <td data-label="Role"><ManagerRoleBadge roleName={user.role || user.role_name} /></td>
                            <td
                              data-label="Department"
                              title={departmentName ? undefined : 'Department not applied'}
                            >
                              {departmentName || 'N/A'}
                            </td>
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
                <p>{selectedUser.employee_id || selectedUser.email || 'Staff account'} <span>·</span> {roleLabel(selectedUser)} <span>·</span> {access ? access.department?.name || 'No department' : selectedUser.department_name || (typeof selectedUser.department === 'object' ? selectedUser.department?.name : selectedUser.department) || 'No department'}</p>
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
                <div className="module-access-confirm__intro">
                  <span className="module-access-confirm__icon"><ShieldCheck size={22} aria-hidden /></span>
                  <div>
                    <h3>Confirm desk access</h3>
                    <p>Review the additional desks for {staffName(selectedUser)}. Their primary desk stays assigned.</p>
                  </div>
                </div>
                <section className="module-access-confirm__summary" aria-label="Additional desk access summary">
                  <div className="module-access-confirm__summary-head">
                    <strong>Additional desks</strong>
                    <span className="module-access-confirm__count">{draftGrants.length} selected</span>
                  </div>
                  {draftGrants.length ? (
                    <ul className="module-access-confirm__desks">
                      {draftGrants.map((key) => (
                        <li key={key}>{STAFF_MODULES.find((item) => item.key === key)?.label || key}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="module-access-confirm__empty">No additional desk access will remain.</p>
                  )}
                </section>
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
                {supportedCatalog.some((module) => module.needs_department === true
                  && (access.primary_module === module.key || draftGrants.includes(module.key))) && (
                  <div className={`module-access-departments${supportedCatalog.filter((module) => module.needs_department === true
                    && (access.primary_module === module.key || draftGrants.includes(module.key))).length > 1 ? ' is-paired' : ''}`}>
                    {supportedCatalog.filter((module) => module.needs_department === true
                      && (access.primary_module === module.key || draftGrants.includes(module.key))).map((module) => {
                      const kind = String(module.department_kind || '').toLowerCase();
                      const fieldKey = module.key === 'lab' ? 'lab' : module.key;
                      const label = kind === 'lab' ? 'Lab Department' : `${module.label} Department`;
                      const options = departmentOptionsByKind[kind] ?? [];
                      return (
                        <div className="module-access-department-field" key={module.key}>
                          <DepartmentMultiSelect
                            id={`module-access-${module.key}-department`}
                            label={label}
                            options={options}
                            values={departmentSelections[fieldKey] ?? []}
                            onChange={(values) => setDepartmentSelections((current) => ({ ...current, [fieldKey]: values }))}
                            placeholder={moduleCatalogQuery.isLoading ? 'Loading departments…' : `Select ${kind || module.label.toLowerCase()} department`}
                            disabled={moduleCatalogQuery.isLoading || moduleCatalogQuery.isError || saving}
                          />
                          {moduleCatalogQuery.isError && <p className="module-access-department-field__error" role="alert">Could not load departments.</p>}
                        </div>
                      );
                    })}
                  </div>
                )}
                {(access.primary_module === 'doctor' || access.primary_module === 'lab' || draftGrants.includes('doctor') || draftGrants.includes('lab')) && (
                  <p className="module-access-department-note">Department assignments apply to the selected Doctor or Lab module.</p>
                )}
                <p className="module-access-selected-count">{draftGrants.length} additional {draftGrants.length === 1 ? 'desk' : 'desks'} selected</p>
              </>
            ))}
          </>
        )}
      </Modal>

    </AdminLayout>
  );
}
