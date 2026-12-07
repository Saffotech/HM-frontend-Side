import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/shared/hooks/useAuth';
import { assignedModuleDepartments } from '@/shared/api/moduleAccess';
import { useMyModuleAccessQuery } from '@/shared/hooks/queries/useMyModuleAccessQuery';
import { readActiveModuleDepartment, saveActiveModuleDepartment } from '@/shared/utils/activeModuleDepartment';
import './ModuleDepartmentSummary.css';

const LABELS = { doctor: 'Doctor department', lab: 'Lab department' };

export default function ModuleDepartmentSummary({ moduleKey }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const accessQuery = useMyModuleAccessQuery();
  const userId = user?.user_id ?? user?.id;
  const departments = assignedModuleDepartments(accessQuery.data, moduleKey);
  const initialSelection = location.state?.activeDepartment
    ?? readActiveModuleDepartment(userId, moduleKey)
    ?? departments[0]
    ?? null;
  const [activeDepartment, setActiveDepartment] = useState(initialSelection);
  const selectedDepartment = useMemo(() => (
    departments.find((department) => String(department.id) === String(activeDepartment?.id))
    ?? departments[0]
    ?? null
  ), [activeDepartment?.id, departments]);
  const value = accessQuery.isLoading
    ? 'Loading…'
    : selectedDepartment?.name ?? 'Department not assigned';

  const changeDepartment = (event) => {
    const department = departments.find((item) => String(item.id) === event.target.value);
    if (!department) return;
    setActiveDepartment(department);
    saveActiveModuleDepartment(userId, moduleKey, department);
    navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: { ...location.state, activeModule: moduleKey, activeDepartment: department },
    });
  };

  return (
    <div className="module-department-summary" aria-live="polite">
      <label htmlFor={`active-${moduleKey}-department`}>{LABELS[moduleKey] ?? 'Department'}</label>
      {departments.length > 1 ? (
        <select
          id={`active-${moduleKey}-department`}
          value={selectedDepartment?.id ?? ''}
          disabled={accessQuery.isLoading}
          onChange={changeDepartment}
        >
          {departments.map((department) => (
            <option key={department.id} value={department.id}>{department.name}</option>
          ))}
        </select>
      ) : <strong>{value}</strong>}
    </div>
  );
}
