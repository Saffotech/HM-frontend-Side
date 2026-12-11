import { apiClient } from '@/shared/api/client';

export function getMyModuleAccess() {
  return apiClient('/modules/me');
}

export function setMyActiveModuleDepartment(moduleKey, departmentId) {
  const parsedId = Number(departmentId);
  if (!Number.isSafeInteger(parsedId) || parsedId <= 0) {
    const error = new Error('Choose a valid department before switching.');
    error.status = 422;
    error.code = 'INVALID_DEPARTMENT_ID';
    return Promise.reject(error);
  }
  const key = String(moduleKey || '').trim().toLowerCase();
  if (!key) {
    const error = new Error('Module is required to switch department.');
    error.status = 422;
    error.code = 'INVALID_MODULE_KEY';
    return Promise.reject(error);
  }

  return apiClient('/modules/me/active-department', {
    method: 'PUT',
    body: JSON.stringify({ module_key: key, department_id: parsedId }),
  }).then(async () => {
    const access = await getMyModuleAccess();
    const active = activeModuleDepartment(access, key);
    if (String(active?.id) !== String(parsedId)) {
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
  if (error?.code === 'INVALID_DEPARTMENT_ID' || error?.code === 'INVALID_MODULE_KEY') {
    return error.message;
  }
  if (error?.status === 404) {
    return 'The connected API does not have the department switch route. Restart the backend with the latest code and check VITE_DEV_API_TARGET.';
  }
  if (error?.status >= 500) {
    return 'Department switch failed on the server. Restart the backend and try again.';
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
