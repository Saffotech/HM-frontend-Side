import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, UserPlus } from 'lucide-react';
import AdminLayout from '@/features/admin/components/AdminLayout';
import {
  useAdminDepartmentsQuery,
  useAdminRolesQuery,
  useRegisterStaffMutation,
} from '@/shared/hooks/queries/useAdminQuery';
import { Button, Input, Label, QueryFeedback, Select } from '@/shared/components/common';
import { adminPanelRoutes } from '@/shared/constants';
import { filterHospitalOwnerRegisterRoles } from '@/features/manager/utils/hospitalManagerRoles';
import { toast } from '@/shared/utils/toast';
import { normalizeEmailInput } from '@/shared/utils/credentials';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import { ensureLabTechDepartmentId } from '@/features/manager/utils/ensureLabTechDepartment';
import {
  isLabTechnicianRole,
  resolveStaffDepartmentPayloadId,
  roleRequiresDepartment,
  staffDepartmentSelectOptions,
  staffDepartmentSelectValue,
} from '@/shared/utils/labDepartments';

const EMPTY_FORM = {
  first_name: '',
  last_name: '',
  email: '',
  password: '',
  role_id: '',
  department_id: '',
};

function formatRoleLabel(name) {
  if (!name) return '—';
  if (name === 'admin') return 'Admin';
  if (name === 'opd_billing') return 'OPD';
  if (name === 'lab_technician') return 'Lab Technician';
  return name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function RegisterField({ id, label, required, children, className = '' }) {
  return (
    <div className={`admin-panel-register-field ${className}`.trim()}>
      <Label htmlFor={id}>
        {label}
        {required ? <span className="admin-panel-register-field__req" aria-hidden> *</span> : null}
      </Label>
      {children}
    </div>
  );
}



/* Legacy identifier preserved: SuperAdminStaffRegisterPage. Active name: AdminStaffRegisterPage. */
export default function AdminStaffRegisterPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const panel = adminPanelRoutes(pathname);
  const [form, setForm] = useState(EMPTY_FORM);

  const rolesQuery = useAdminRolesQuery();
  const departmentsQuery = useAdminDepartmentsQuery({ is_active: true });
  const registerMutation = useRegisterStaffMutation();

  const roles = rolesQuery.data;
  const departments = departmentsQuery.data;
  const rolesLoading = rolesQuery.isLoading;
  const rolesError = rolesQuery.isError;
  const departmentsLoading = departmentsQuery.isLoading;
  const departmentsError = departmentsQuery.isError;

  const selectedRole = roles?.find((r) => String(r.id) === String(form.role_id));
  const departmentEnabled = roleRequiresDepartment(selectedRole?.name);
  const isLabTech = isLabTechnicianRole(selectedRole?.name);

  const roleOptions = useMemo(
    () =>
      filterHospitalOwnerRegisterRoles(roles)?.map((role) => ({
        value: String(role.id),
        label: formatRoleLabel(role.name),
      })) ?? [],
    [roles],
  );

  const departmentOptions = useMemo(
    () => staffDepartmentSelectOptions(departments, selectedRole?.name),
    [departments, selectedRole?.name],
  );

  const handleChange = (field) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({
      ...prev,
      [field]: field === 'email'
        ? normalizeEmailInput(value)
        : field === 'first_name' || field === 'last_name'
          ? formatPersonName(value)
          : value,
    }));
  };

  const handleRoleChange = (value) => {
    const nextRole = roles?.find((r) => String(r.id) === String(value));
    setForm((prev) => ({
      ...prev,
      role_id: value,
      department_id: nextRole?.name === selectedRole?.name ? prev.department_id : '',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.first_name.trim() || !form.email.trim() || !form.password || !form.role_id) {
      toast.error('Please fill all required fields');
      return;
    }

    if (form.password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }

    if (departmentEnabled && !form.department_id) {
      toast.error(
        isLabTech
          ? 'Please select Laboratory or Radiology for lab technician'
          : 'Please select a department for doctor',
      );
      return;
    }

    const departmentId = departmentEnabled
      ? isLabTech
        ? await ensureLabTechDepartmentId(departments, form.department_id)
        : resolveStaffDepartmentPayloadId(departments, selectedRole?.name, form.department_id)
      : null;
    if (departmentEnabled && departmentId == null) {
      toast.error(
        isLabTech
          ? 'Please select Laboratory or Radiology for lab technician'
          : 'Please select a department for doctor',
      );
      return;
    }

    const payload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim() || null,
      email: normalizeEmailInput(form.email.trim()),
      password: form.password,
      role_id: Number(form.role_id),
      department_id: departmentId,
    };

    try {
      const result = await registerMutation.mutateAsync({ data: payload });
      toast.success(result?.message || 'Staff registered successfully');
      setForm(EMPTY_FORM);
      navigate(panel.staff);
    } catch (err) {
      const message =
        err?.status === 409
          ? 'Email already registered'
          : err?.message || 'Failed to register staff';
      toast.error(message);
    }
  };

  return (
    <AdminLayout pageTitle="Register Staff" compact>
      <div className="admin-page admin-panel-register-page">
        <div className="admin-panel-register-shell admin-card admin-panel-panel-card">
          <header className="admin-panel-register-shell__toolbar">
            <Button
              type="button"
              variant="ghost"
              className="admin-panel-register-back"
              onClick={() => navigate(panel.staff)}
            >
              <ArrowLeft size={16} aria-hidden />
              Back
            </Button>
            <div className="admin-panel-register-shell__title-wrap">
              <span className="admin-panel-register-shell__icon" aria-hidden>
                <UserPlus size={22} strokeWidth={2} />
              </span>
              <div>
                <h1 className="admin-panel-register-shell__title">New staff member</h1>
                <p className="admin-panel-register-shell__desc">
                  Create login access for any hospital role
                </p>
              </div>
            </div>
          </header>

          {rolesError ? (
            <div className="admin-panel-register-shell__body">
              <QueryFeedback isError error={rolesQuery.error} onRetry={rolesQuery.refetch} />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="admin-panel-register-form">
              <div className="admin-panel-register-shell__body">
                <section className="admin-panel-register-section">
                  <h2 className="admin-panel-register-section__title">Personal details</h2>
                  <div className="admin-panel-register-grid">
                    <RegisterField id="sa_first_name" label="First name" required>
                      <Input
                        id="sa_first_name"
                        value={form.first_name}
                        onChange={handleChange('first_name')}
                        placeholder="Enter first name"
                        required
                      />
                    </RegisterField>
                    <RegisterField id="sa_last_name" label="Last name">
                      <Input
                        id="sa_last_name"
                        value={form.last_name}
                        onChange={handleChange('last_name')}
                        placeholder="Enter last name"
                      />
                    </RegisterField>
                  </div>
                </section>

                <section className="admin-panel-register-section">
                  <h2 className="admin-panel-register-section__title">Account credentials</h2>
                  <div className="admin-panel-register-grid">
                    <RegisterField id="sa_email" label="Email" required>
                      <Input
                        id="sa_email"
                        type="email"
                        value={form.email}
                        onChange={handleChange('email')}
                        placeholder="Enter official email address"
                        autoCapitalize="none"
                        spellCheck={false}
                        required
                      />
                    </RegisterField>
                    <RegisterField id="sa_password" label="Password" required>
                      <Input
                        id="sa_password"
                        type="text"
                        autoComplete="new-password"
                        value={form.password}
                        onChange={handleChange('password')}
                        placeholder="Enter temporary password"
                        minLength={8}
                        required
                      />
                      <p className="admin-panel-register-field__hint">
                        Minimum 8 characters
                      </p>
                    </RegisterField>
                  </div>
                </section>

                <section className="admin-panel-register-section">
                  <h2 className="admin-panel-register-section__title">Role assignment</h2>
                  <div className="admin-panel-register-grid">
                    <RegisterField id="sa_role" label="Role" required>
                      <Select
                        value={form.role_id}
                        onChange={handleRoleChange}
                        options={roleOptions}
                        placeholder={rolesLoading ? 'Loading…' : 'Select staff role'}
                        disabled={rolesLoading || rolesError}
                      />
                    </RegisterField>
                    <RegisterField
                      id="sa_department"
                      label="Department"
                      required={departmentEnabled}
                    >
                      {departmentsError ? (
                        <p className="admin-panel-register-field__error" role="alert">
                          {departmentsQuery.error?.message || 'Could not load departments'}
                        </p>
                      ) : null}
                      <Select
                        value={staffDepartmentSelectValue(
                          departments,
                          selectedRole?.name,
                          form.department_id,
                        )}
                        onChange={(value) =>
                          setForm((prev) => ({ ...prev, department_id: value }))
                        }
                        options={departmentOptions}
                        placeholder={
                          departmentEnabled && departmentsLoading
                            ? 'Loading…'
                            : 'Select department'
                        }
                        disabled={
                          !departmentEnabled || departmentsLoading || departmentsError
                        }
                      />
                      {!departmentEnabled ? (
                        <p className="admin-panel-register-field__hint">
                          Required only for applicable roles
                        </p>
                      ) : null}
                    </RegisterField>
                  </div>
                </section>
              </div>

              <div className="admin-panel-register-actions">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => navigate(panel.staff)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={
                    registerMutation.isPending ||
                    rolesLoading ||
                    rolesError ||
                    !roleOptions.length
                  }
                >
                  <UserPlus size={17} aria-hidden />
                  {registerMutation.isPending ? 'Registering…' : 'Register staff'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
