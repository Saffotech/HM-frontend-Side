import { apiClient } from '@/shared/api/client';

export function getMyModuleAccess() {
  return apiClient('/modules/me');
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
