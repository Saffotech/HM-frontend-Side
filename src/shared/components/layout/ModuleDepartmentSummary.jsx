import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/shared/hooks/useAuth';
import { activeDepartmentSaveError, activeModuleDepartment, activeModuleMode, assignedModuleDepartments } from '@/shared/api/moduleAccess';
import { useMyModuleAccessQuery } from '@/shared/hooks/queries/useMyModuleAccessQuery';
import { useSetActiveModuleDepartment } from '@/shared/hooks/queries/useSetActiveModuleDepartment';
import { readActiveModuleDepartment, saveActiveModuleDepartment } from '@/shared/utils/activeModuleDepartment';
import { toast } from '@/shared/utils/toast';
import './ModuleDepartmentSummary.css';

const LABELS = { doctor: 'Doctor department', lab: 'Lab department' };

export default function ModuleDepartmentSummary({ moduleKey, className = '' }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const accessQuery = useMyModuleAccessQuery();
  const setActiveDepartmentMutation = useSetActiveModuleDepartment();
  const userId = user?.user_id ?? user?.id;
  const departments = assignedModuleDepartments(accessQuery.data, moduleKey);
  const serverSelection = activeModuleDepartment(accessQuery.data, moduleKey);
  const initialSelection = location.state?.activeDepartment
    ?? readActiveModuleDepartment(userId, moduleKey)
    ?? departments[0]
    ?? null;
  const [activeDepartment, setActiveDepartment] = useState(initialSelection);
  const selectedDepartment = useMemo(() => (
    departments.find((department) => String(department.id) === String(serverSelection?.id))
    ?? departments.find((department) => String(department.id) === String(activeDepartment?.id))
    ?? departments[0]
    ?? null
  ), [activeDepartment?.id, departments, serverSelection?.id]);
  const activeMode = activeModuleMode(accessQuery.data, moduleKey);
  const value = accessQuery.isLoading
    ? 'Loading…'
    : selectedDepartment?.name ?? 'Department not assigned';

  const changeDepartment = async (event) => {
    const department = departments.find((item) => String(item.id) === event.target.value);
    if (!department || setActiveDepartmentMutation.isPending) return;
    // Already active on server — keep local UI in sync without another PUT.
    if (String(serverSelection?.id) === String(department.id)) {
      setActiveDepartment(department);
      saveActiveModuleDepartment(userId, moduleKey, department);
      return;
    }
    try {
      await setActiveDepartmentMutation.mutateAsync({ moduleKey, departmentId: department.id });
      setActiveDepartment(department);
      saveActiveModuleDepartment(userId, moduleKey, department);
      navigate(`${location.pathname}${location.search}`, {
        replace: true,
        state: { ...location.state, activeModule: moduleKey, activeDepartment: department },
      });
    } catch (error) {
      toast.error(activeDepartmentSaveError(error) || `Could not switch to ${department.name}.`);
    }
  };

  return (
    <div className={`module-department-summary${className ? ` ${className}` : ''}`} aria-live="polite">
      <label htmlFor={`active-${moduleKey}-department`}>{LABELS[moduleKey] ?? 'Department'}</label>
      {departments.length > 1 ? (
        <select
          id={`active-${moduleKey}-department`}
          value={selectedDepartment?.id ?? ''}
          disabled={accessQuery.isLoading || setActiveDepartmentMutation.isPending}
          onChange={changeDepartment}
        >
          {departments.map((department) => (
            <option key={department.id} value={department.id}>{department.name}</option>
          ))}
        </select>
      ) : <strong>{value}</strong>}
      {activeMode === 'view' ? <span className="module-department-summary__mode">View only</span> : null}
    </div>
  );
}
