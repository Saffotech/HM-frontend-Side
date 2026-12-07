function storageKey(userId, moduleKey) {
  return `saffocare.active-department.${userId ?? 'current'}.${moduleKey}`;
}

export function readActiveModuleDepartment(userId, moduleKey) {
  try {
    const value = sessionStorage.getItem(storageKey(userId, moduleKey));
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

export function saveActiveModuleDepartment(userId, moduleKey, department) {
  try {
    if (department?.id == null) return;
    sessionStorage.setItem(storageKey(userId, moduleKey), JSON.stringify({
      id: department.id,
      name: department.name,
      code: department.code,
      kind: department.kind,
    }));
  } catch {
    // Keep department navigation usable when browser storage is unavailable.
  }
}
