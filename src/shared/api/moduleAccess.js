import { apiClient } from '@/shared/api/client';

export function getMyModuleAccess() {
  return apiClient('/modules/me');
}

export function setMyActiveModuleDepartment(moduleKey, departmentId) {
  return apiClient('/modules/me/active-department', {
    method: 'PUT',
    body: JSON.stringify({ module_key: moduleKey, department_id: Number(departmentId) }),
  }).then(async () => {
    const access = await getMyModuleAccess();
    const active = activeModuleDepartment(access, moduleKey);
    if (String(active?.id) !== String(departmentId)) {
      const error = new Error(
        'The server accepted the department change but still reports the previous selection. The change was not persisted.',
      );
      error.code = 'ACTIVE_DEPARTMENT_NOT_PERSISTED';
      throw error;
    }
    return access;
  });
}

export function activeDepartmentSaveError(error) {
  if (error?.code === 'ACTIVE_DEPARTMENT_NOT_PERSISTED') {
    return 'The backend did not persist this department change. Please contact the backend developer to fix the active-department save transaction.';
  }
  if (error?.status === 404) {
    return 'The connected API does not have the department switch route. Restart the backend with the latest code and check VITE_DEV_API_TARGET.';
  }
  return error?.message || 'Could not save the active department.';
}

export function assignedModuleDepartmentNames(access, moduleKey) {
  return assignedModuleDepartments(access, moduleKey)
    .map((department) => department?.name)
    .filter((name) => typeof name === 'string' && name.trim())
    .map((name) => name.trim());
}

export function assignedModuleDepartments(access, moduleKey) {
  const assignments = access?.department_assignments?.[moduleKey];
  return Array.isArray(assignments) ? assignments.filter((department) => department?.id != null) : [];
}

export function activeModuleDepartment(access, moduleKey) {
  const value = access?.active_departments?.[moduleKey];
  if (!value || typeof value !== 'object') return null;
  const department = value.department && typeof value.department === 'object'
    ? value.department
    : value;
  const id = department.id ?? department.department_id ?? value.department_id;
  if (id == null) return null;
  return { ...department, id, mode: value.mode ?? department.mode };
}

export function activeModuleMode(access, moduleKey) {
  return access?.active_departments?.[moduleKey]?.mode
    ?? access?.active_departments?.[moduleKey]?.department?.mode
    ?? null;
}
