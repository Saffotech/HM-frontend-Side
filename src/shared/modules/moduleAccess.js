import { ROUTES } from '@/shared/constants';

export const STAFF_MODULES = [
  { key: 'opd', label: 'OPD', route: ROUTES.APP_ENTRY, prefixes: ['/dashboard', '/billing', '/appointments', '/patients', '/pricing', '/payment-history', '/opd'] },
  { key: 'ipd', label: 'IPD', route: ROUTES.IPD_DASHBOARD, prefixes: ['/ipd'] },
  { key: 'doctor', label: 'Doctor', route: ROUTES.DOCTOR_DASHBOARD, prefixes: ['/doctor'] },
  { key: 'nurse', label: 'Nurse', route: ROUTES.NURSE_DASHBOARD, prefixes: ['/nurse'] },
  { key: 'pharmacy', label: 'Pharmacy', route: ROUTES.PHARMACY_PRESCRIPTIONS, prefixes: ['/pharmacy'] },
  { key: 'lab', label: 'Lab Technician', route: ROUTES.LAB_DASHBOARD, prefixes: ['/lab'] },
  { key: 'reception', label: 'Receptionist', route: ROUTES.RECEPTIONIST_DASHBOARD, prefixes: ['/receptionist'] },
];

const STAFF_MODULE_KEYS = new Set(STAFF_MODULES.map(({ key }) => key));

export function isStaffModuleKey(key) {
  return STAFF_MODULE_KEYS.has(key);
}

export function staffModuleForPath(pathname) {
  return STAFF_MODULES.find(({ prefixes }) => (
    prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  )) ?? null;
}

export function canAccessPathThroughModule(pathname, allowedModules) {
  const module = staffModuleForPath(pathname);
  return Boolean(module && Array.isArray(allowedModules)
    && allowedModules.some((item) => item?.key === module.key));
}
