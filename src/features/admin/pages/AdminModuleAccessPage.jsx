import { useMemo, useState } from 'react';
import { KeyRound, Search, ShieldCheck, Users } from 'lucide-react';
import AdminLayout from '@/features/admin/components/AdminLayout';
import { Avatar, Button, Modal, SearchBar, Select, TablePagination } from '@/shared/components/common';
import PageHeader from '@/components/ui/PageHeader';
import { toast } from '@/shared/utils/toast';
import {
  getModuleAccessUsers,
  HOSPITAL_MODULES,
  saveModuleAccessUsers,
} from '@/features/admin/data/moduleAccessMockData';
import '@/features/admin/styles/admin-module-access.css';

const PAGE_SIZE = 8;

function SummaryCard({ icon: Icon, label, value, tone }) {
  return (
    <article className={`module-access-summary-card module-access-summary-card--${tone}`}>
      <span className="module-access-summary-card__icon"><Icon size={19} aria-hidden /></span>
      <span className="module-access-summary-card__label">{label}</span>
      <strong className="module-access-summary-card__value">{value}</strong>
    </article>
  );
}

function AccessToggle({ moduleName, checked, onChange }) {
  const id = `module-access-${moduleName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <label className={`module-access-toggle${checked ? ' is-enabled' : ''}`} htmlFor={id}>
      <span className="module-access-toggle__copy">
        <strong>{moduleName}</strong>
        <small>{checked ? 'Access enabled' : 'Access disabled'}</small>
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={onChange}
        aria-label={`${moduleName} access`}
      />
      <span className="module-access-toggle__track" aria-hidden="true"><span /></span>
    </label>
  );
}

export default function AdminModuleAccessPage() {
  const [users, setUsers] = useState(() => getModuleAccessUsers());
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState(null);
  const [draftModules, setDraftModules] = useState([]);
  const [confirming, setConfirming] = useState(false);

  const assignedUsers = users.filter((user) => user.modules.length > 0).length;
  const roleOptions = useMemo(() => [
    { value: 'all', label: 'All roles' },
    ...[...new Set(users.map((user) => user.role))].sort().map((role) => ({ value: role, label: role })),
  ], [users]);
  const moduleOptions = useMemo(() => [
    { value: 'all', label: 'All modules' },
    ...HOSPITAL_MODULES.map((moduleName) => ({ value: moduleName, label: moduleName })),
    { value: 'none', label: 'No module assigned' },
  ], []);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((user) => {
      const matchesSearch = !term || user.name.toLowerCase().includes(term) || user.employeeId.toLowerCase().includes(term);
      const matchesRole = roleFilter === 'all' || user.role === roleFilter;
      const matchesModule = moduleFilter === 'all'
        || (moduleFilter === 'none' ? user.modules.length === 0 : user.modules.includes(moduleFilter));
      return matchesSearch && matchesRole && matchesModule;
    });
  }, [users, search, roleFilter, moduleFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const pageUsers = filteredUsers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hasDraftChanges = Boolean(selectedUser) && (
    draftModules.length !== selectedUser.modules.length
    || draftModules.some((moduleName) => !selectedUser.modules.includes(moduleName))
  );

  const openAccess = (user) => {
    setSelectedUser(user);
    setDraftModules([...user.modules]);
    setConfirming(false);
  };

  const closeAccess = () => {
    setSelectedUser(null);
    setDraftModules([]);
    setConfirming(false);
  };

  const toggleModule = (moduleName) => {
    setDraftModules((current) => current.includes(moduleName)
      ? current.filter((item) => item !== moduleName)
      : [...current, moduleName]);
  };

  const saveAccess = () => {
    if (!selectedUser) return;
    const nextUsers = users.map((user) => (
      user.id === selectedUser.id ? { ...user, modules: [...draftModules] } : user
    ));
    setUsers(nextUsers);
    saveModuleAccessUsers(nextUsers);
    toast.success(`Module access updated for ${selectedUser.name} (demo only)`);
    closeAccess();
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
          subtitle="Manage module permissions and control which hospital users can access specific modules."
          eyebrow="Hospital administration"
        />
        <div className="module-access-demo-note" role="note">
          <ShieldCheck size={16} aria-hidden />
          <span>Frontend demo using sample staff data. Changes are temporary and are not saved to the hospital system.</span>
        </div>

        <section className="module-access-summary" aria-label="Module access overview">
          <SummaryCard icon={Users} label="Total Users" value={users.length} tone="blue" />
          <SummaryCard icon={Users} label="Users With Module Access" value={assignedUsers} tone="green" />
          <SummaryCard icon={KeyRound} label="Available Modules" value={HOSPITAL_MODULES.length} tone="purple" />
        </section>

        <section className="admin-card admin-panel-panel-card module-access-table-card" aria-label="Hospital users">
          <div className="module-access-toolbar">
            <div className="module-access-toolbar__intro">
              <h2>Hospital users</h2>
              <p>{filteredUsers.length} {filteredUsers.length === 1 ? 'user' : 'users'} shown</p>
            </div>
            <div className="module-access-filters">
              <div className="module-access-search">
                <label htmlFor="module-access-user-search">Search users</label>
                <div className="module-access-search__control">
                  <Search size={16} aria-hidden />
                  <SearchBar id="module-access-user-search" value={search} onChange={setFilter(setSearch)} placeholder="Name or employee ID" />
                </div>
              </div>
              <Select label="Filter by role" value={roleFilter} onChange={setFilter(setRoleFilter)} options={roleOptions} />
              <Select label="Filter by module" value={moduleFilter} onChange={setFilter(setModuleFilter)} options={moduleOptions} />
            </div>
          </div>

          {pageUsers.length ? (
            <>
              <div className="admin-table-wrap module-access-table-wrap">
                <table className="admin-table admin-table--stack module-access-table">
                  <thead>
                    <tr>
                      <th>User</th><th>Employee ID</th><th>Role</th><th>Department</th>
                      <th>Assigned Modules</th><th>Access Status</th><th className="admin-table__actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageUsers.map((user) => (
                      <tr key={user.id}>
                        <td data-label="User">
                          <span className="module-access-user">
                            <Avatar name={user.name} size={36} />
                            <strong>{user.name}</strong>
                          </span>
                        </td>
                        <td data-label="Employee ID">{user.employeeId}</td>
                        <td data-label="Role"><span className="module-access-role">{user.role}</span></td>
                        <td data-label="Department">{user.department}</td>
                        <td data-label="Assigned Modules"><span className="module-access-count">{user.modules.length}</span></td>
                        <td data-label="Access Status">
                          <span className={`module-access-status${user.modules.length ? ' is-active' : ''}`}>
                            <span aria-hidden="true" />{user.modules.length ? 'Active' : 'No Access'}
                          </span>
                        </td>
                        <td data-label="Actions" className="admin-table__actions">
                          <Button type="button" size="sm" className="module-access-manage-button" onClick={() => openAccess(user)}>Manage Access</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <TablePagination page={page} totalPages={totalPages} totalItems={filteredUsers.length} pageSize={PAGE_SIZE} onPageChange={setPage} itemLabel="users" />
            </>
          ) : (
            <div className="module-access-empty">
              <span><Search size={20} aria-hidden /></span>
              <h3>No users match these filters</h3>
              <p>Try a different name, employee ID, role, or module.</p>
              <Button type="button" variant="outline" onClick={() => { setSearch(''); setRoleFilter('all'); setModuleFilter('all'); setPage(1); }}>Clear filters</Button>
            </div>
          )}
        </section>
      </div>

      <Modal
        isOpen={Boolean(selectedUser)}
        onClose={closeAccess}
        title={confirming ? 'Confirm access changes' : 'Manage module access'}
        size="lg"
        panelClassName="module-access-modal"
        footer={confirming ? (
          <>
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>Review changes</Button>
            <Button type="button" onClick={saveAccess}>Confirm and save</Button>
          </>
        ) : (
          <>
            <Button type="button" variant="outline" onClick={closeAccess}>Cancel</Button>
            <Button type="button" disabled={!hasDraftChanges} onClick={() => setConfirming(true)}>Review and save</Button>
          </>
        )}
      >
        {selectedUser && (confirming ? (
          <div className="module-access-confirm">
            <span className="module-access-confirm__icon"><ShieldCheck size={23} aria-hidden /></span>
            <h3>Save module access for {selectedUser.name}?</h3>
            <p>This updates the demo table and summary only. No permissions or server data will change.</p>
            <div className="module-access-confirm__summary">
              <strong>{draftModules.length} {draftModules.length === 1 ? 'module' : 'modules'} selected</strong>
              <span>{draftModules.length ? draftModules.join(', ') : 'This user will have no module access.'}</span>
            </div>
          </div>
        ) : (
          <>
            <div className="module-access-user-detail">
              <Avatar name={selectedUser.name} size={48} />
              <div><h3>{selectedUser.name}</h3><p>{selectedUser.employeeId} <span>·</span> {selectedUser.role} <span>·</span> {selectedUser.department}</p></div>
            </div>
            <p className="module-access-modal__hint">Select the hospital modules this user can access. Changes remain a frontend demo.</p>
            <div className="module-access-module-list">
              {HOSPITAL_MODULES.map((moduleName) => (
                <AccessToggle key={moduleName} moduleName={moduleName} checked={draftModules.includes(moduleName)} onChange={() => toggleModule(moduleName)} />
              ))}
            </div>
            <p className="module-access-selected-count">{draftModules.length} of {HOSPITAL_MODULES.length} modules selected</p>
          </>
        ))}
      </Modal>
    </AdminLayout>
  );
}
