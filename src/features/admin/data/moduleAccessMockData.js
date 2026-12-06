export const HOSPITAL_MODULES = [
  'OPD',
  'IPD',
  'Doctor',
  'Nurse',
  'Pharmacy',
  'Lab Technician',
  'Receptionist',
  'Hospital Admin',
  'Manager',
];

const STORAGE_KEY = 'saffocare.module-access-demo.v1';
const ACCESS_CHANGE_EVENT = 'saffocare:module-access-demo-change';

export function getModuleAccessUsers() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
    if (Array.isArray(saved) && saved.every((user) => user && Array.isArray(user.modules))) return saved;
  } catch {
    // Fall back to the bundled demo records when storage is unavailable or invalid.
  }
  return MODULE_ACCESS_USERS;
}

export function saveModuleAccessUsers(users) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
    window.dispatchEvent(new Event(ACCESS_CHANGE_EVENT));
  } catch {
    // In-memory state still works if browser storage is unavailable.
  }
}

function roleLabel(role) {
  const key = String(role || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  const labels = {
    admin: 'Hospital Admin',
    super_admin: 'Hospital Admin',
    manager: 'Manager',
    doctor: 'Doctor',
    nurse: 'Nurse',
    pharmacist: 'Pharmacy',
    pharmacy: 'Pharmacy',
    lab_technician: 'Lab Technician',
    receptionist: 'Receptionist',
    opd: 'OPD',
    opd_billing: 'OPD',
    ipd: 'IPD',
  };
  return labels[key] || '';
}

function normalizedName(user) {
  const name = user?.full_name || [user?.first_name, user?.last_name].filter(Boolean).join(' ');
  return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function assignedModulesForUser(user, users = getModuleAccessUsers()) {
  const employeeId = String(user?.employee_id || user?.employeeId || '').trim().toLowerCase();
  const name = normalizedName(user);
  const exact = users.find((record) => (
    (employeeId && String(record.employeeId || '').toLowerCase() === employeeId)
    || (name && String(record.name || '').toLowerCase() === name)
  ));
  if (exact) return new Set(exact.modules);

  const role = roleLabel(user?.role || user?.role_name);
  return new Set(users
    .filter((record) => record.role === role)
    .flatMap((record) => record.modules));
}

export function subscribeToModuleAccessChanges(callback) {
  window.addEventListener(ACCESS_CHANGE_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(ACCESS_CHANGE_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

export const MODULE_ACCESS_USERS = [
  { id: 1, name: 'Aarav Mehta', employeeId: 'SC-1001', role: 'Doctor', department: 'Cardiology', modules: ['Doctor', 'OPD', 'IPD'] },
  { id: 2, name: 'Priya Sharma', employeeId: 'SC-1002', role: 'Nurse', department: 'Emergency', modules: ['Nurse', 'IPD'] },
  { id: 3, name: 'Rohan Iyer', employeeId: 'SC-1003', role: 'Receptionist', department: 'Front Office', modules: ['Receptionist', 'OPD'] },
  { id: 4, name: 'Ananya Rao', employeeId: 'SC-1004', role: 'Lab Technician', department: 'Laboratory', modules: ['Lab Technician', 'Doctor'] },
  { id: 5, name: 'Kabir Nair', employeeId: 'SC-1005', role: 'Pharmacist', department: 'Pharmacy', modules: ['Pharmacy', 'OPD'] },
  { id: 6, name: 'Meera Kapoor', employeeId: 'SC-1006', role: 'Manager', department: 'Administration', modules: ['Manager', 'Hospital Admin'] },
  { id: 7, name: 'Ishaan Das', employeeId: 'SC-1007', role: 'Doctor', department: 'Orthopedics', modules: ['Doctor', 'OPD'] },
  { id: 8, name: 'Sana Fernandes', employeeId: 'SC-1008', role: 'Nurse', department: 'Pediatrics', modules: ['Nurse', 'IPD', 'Doctor'] },
  { id: 9, name: 'Dev Patel', employeeId: 'SC-1009', role: 'OPD', department: 'Outpatient Services', modules: ['OPD', 'Receptionist'] },
  { id: 10, name: 'Tara Menon', employeeId: 'SC-1010', role: 'Lab Technician', department: 'Radiology', modules: ['Lab Technician'] },
  { id: 11, name: 'Arjun Bose', employeeId: 'SC-1011', role: 'IPD', department: 'Inpatient Services', modules: ['IPD'] },
  { id: 12, name: 'Nisha Kulkarni', employeeId: 'SC-1012', role: 'Doctor', department: 'Neurology', modules: [] },
  { id: 13, name: 'Vikram Joshi', employeeId: 'SC-1013', role: 'Pharmacist', department: 'Pharmacy', modules: [] },
  { id: 14, name: 'Leah D’Souza', employeeId: 'SC-1014', role: 'Receptionist', department: 'Front Office', modules: [] },
  { id: 15, name: 'Saffo Hospital Admin', employeeId: 'SC-1015', role: 'Hospital Admin', department: 'Administration', modules: ['Hospital Admin', 'Manager'] },
];
