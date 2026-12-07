import { apiClient } from '@/shared/api/client';

export function getModuleCatalog() {
  return apiClient('/modules/catalog');
}

export function updateHospitalModules(modules) {
  return apiClient('/modules/hospital', {
    method: 'PUT',
    body: JSON.stringify({ modules }),
  });
}

export function getStaffModuleAccess(userId) {
  return apiClient(`/modules/staff/${userId}`);
}

export function updateStaffModuleAccess(userId, moduleKeys, departmentAssignments = {}) {
  return apiClient(`/modules/staff/${userId}`, {
    method: 'PUT',
    body: JSON.stringify({
      module_keys: moduleKeys,
      department_assignments: departmentAssignments,
    }),
  });
}

export function revokeStaffModuleAccess(userId, moduleKey) {
  return apiClient(`/modules/staff/${userId}/${encodeURIComponent(moduleKey)}`, {
    method: 'DELETE',
  });
}
