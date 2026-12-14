/** App-wide constants — mirrors backend Constants/ */

function isLocalDevApiUrl(url) {
  if (!url) return true;
  try {
    const { hostname, protocol } = new URL(url);
    if (protocol !== 'https:' && protocol !== 'http:') return false;
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  } catch {
    return false;
  }
}

if (import.meta.env.PROD && !import.meta.env.VITE_API_BASE_URL?.trim()) {
  throw new Error('VITE_API_BASE_URL must be set in production builds');
}

/**
 * Dev: empty base URL + API_PREFIX `/api` → Vite proxy (see vite.config.js).
 * Set VITE_API_BASE_URL to a full URL to bypass the proxy and call the backend directly.
 * Prod: VITE_API_BASE_URL is required; no /api prefix.
 */
export const API_BASE_URL = (() => {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  if (import.meta.env.PROD) {
    if (!configured) return configured;
    if (!configured.startsWith('https://') && !isLocalDevApiUrl(configured)) {
      throw new Error(
        'VITE_API_BASE_URL must use HTTPS in production builds (http allowed only for localhost).'
      );
    }
    return configured;
  }
  if (configured) return configured;
  return '';
})();

/** `/api` prefix in dev proxy mode only — backend has no /api segment. */
export const API_PREFIX =
  !import.meta.env.PROD && !import.meta.env.VITE_API_BASE_URL?.trim() ? '/api' : '';

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  USER: 'user',
};

export const APP_NAME = 'SaffoCare';
export const BRAND_NAME_LEAD = 'Saffo';
export const BRAND_NAME_TRAIL = 'Care';
export const APP_LOGO_SRC = '/saffocare-logo.png';
export const APP_LOGO_ALT = 'SaffoCare';
export const APP_ROLE = 'Billing Counter';

/** Staff roles — keep in sync with backend seed (admin, doctor, opd_billing, etc.) */
export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  /** Hospital operations manager — separate from the hospital owner admin. */
  MANAGER: 'manager',
  DOCTOR: 'doctor',
  RECEPTIONIST: 'receptionist',
  LAB_TECHNICIAN: 'lab_technician',
  PHARMACIST: 'pharmacist',
  BILLING: 'billing',
  /** OPD front desk — patients, appointments, visit billing, payments */
  OPD: 'opd',
  NURSE: 'nurse',
  /** IPD front desk — admissions, beds, stay billing, discharge */
  IPD: 'ipd',
};

export const REGISTRATION_FEE = 200;
export const TAX_RATE = 0.05;
export const REVISIT_DAYS = 30;

/** OPD payment buttons — Insurance is IPD-only (claim module). */
export const PAYMENT_MODES = ['Cash', 'Card', 'UPI'];

/** IPD bill collect / discharge — insurance is handled via the claim module. */
export const IPD_COLLECT_PAYMENT_MODES = ['Cash', 'Card', 'UPI'];

/** @deprecated Prefer live IPD ward stats (`useIpdWardOptions`) — inventory is admin-driven. */
export const WARDS = ['General', 'ICU', 'Private', 'Pediatric'];

export const ROUTES = {
  HOME: '/',
  ABOUT: '/about',
  LOGIN: '/login',
  PATIENT_LOGIN: '/patient-login',
  /** Default page after login — OPD / admin home */
  APP_ENTRY: '/dashboard',
  /** Doctor module home (placeholder until full dashboard) */
  DOCTOR_DASHBOARD: '/doctor/dashboard',
  // Doctor Phase 2 by Atharva — self-service doctor profile page
  DOCTOR_PROFILE: '/doctor/profile',
  LAB_DASHBOARD: '/lab/dashboard',
  LAB_ORDERS: '/lab/orders',
  LAB_ORDER_UPLOAD: '/lab/orders/:id/upload',
  LAB_REPORTS: '/lab/reports',
  LAB_PROFILE: '/lab/profile',
  LAB_NOTIFICATIONS: '/lab/notifications',
  PHARMACY_LOGIN: '/pharmacy/login',
  PHARMACY_DASHBOARD: '/pharmacy/dashboard',
  PHARMACY_PRESCRIPTIONS: '/pharmacy/prescriptions',
  PHARMACY_PRESCRIPTION_DETAIL: '/pharmacy/prescriptions/:id',
  PHARMACY_DISPENSE: '/pharmacy/dispense/:id',
  PHARMACY_HISTORY: '/pharmacy/history',
  PHARMACY_PROFILE: '/pharmacy/profile',
  PHARMACY_NOTIFICATIONS: '/pharmacy/notifications',
  NURSE_DASHBOARD: '/nurse/dashboard',
  NURSE_MY_DUTY: '/nurse/my-duty',
  NURSE_QUEUE: '/nurse/queue',
  NURSE_PATIENT: '/nurse/patients/:patientId',
  NURSE_PATIENT_VITALS: '/nurse/patients/:patientId/vitals',
  NURSE_PATIENT_NOTES: '/nurse/patients/:patientId/notes',
  NURSE_VITALS: '/nurse/vitals',
  NURSE_VITALS_NEW: '/nurse/vitals/new',
  NURSE_VITAL_DETAIL: '/nurse/vitals/:vitalId',
  NURSE_VITAL_EDIT: '/nurse/vitals/:vitalId/edit',
  NURSE_NOTES: '/nurse/notes',
  NURSE_NOTES_NEW: '/nurse/notes/new',
  NURSE_NOTE_DETAIL: '/nurse/notes/:noteId',
  NURSE_NOTE_EDIT: '/nurse/notes/:noteId/edit',
  NURSE_LAB_REPORTS: '/nurse/lab-reports',
  NURSE_LAB_REPORT_DETAIL: '/nurse/lab-reports/:reportId',
  NURSE_MEDICATIONS: '/nurse/medications',
  NURSE_MEDICATIONS_PATIENT: '/nurse/medications/patient/:patientId',
  NURSE_MEDICATIONS_HISTORY: '/nurse/medications/history',
  NURSE_MEDICATIONS_PATIENT_HISTORY: '/nurse/medications/history/:patientId',
  NURSE_HANDOVER: '/nurse/handover',
  NURSE_HANDOVER_NEW: '/nurse/handover/new',
  NURSE_HANDOVER_DETAIL: '/nurse/handover/:id',
  NURSE_ALERTS: '/nurse/alerts',
  NURSE_DOCTOR_VISITS: '/nurse/doctor-visits',
  NURSE_DOCTOR_VISITS_PATIENT: '/nurse/doctor-visits/patient/:patientId',
  NURSE_ALERTS_NEW: '/nurse/alerts/new',
  NURSE_ALERT_DETAIL: '/nurse/alerts/:alertId',
  NURSE_PROFILE: '/nurse/profile',
  // Nurse Phase 2 by Atharva — notifications inbox page
  NURSE_NOTIFICATIONS: '/nurse/notifications',
  RECEPTIONIST_LOGIN: '/receptionist/login',
  RECEPTIONIST_REGISTER: '/receptionist/register',
  RECEPTIONIST_DASHBOARD: '/receptionist/dashboard',
  RECEPTIONIST_TODAY_QUEUE: '/receptionist/today-queue',
  RECEPTIONIST_DOCTOR_QUEUES: '/receptionist/doctor-queues',
  RECEPTIONIST_PRICING: '/receptionist/pricing',
  RECEPTIONIST_QUEUE_HISTORY: '/receptionist/queue-history',
  RECEPTIONIST_PROFILE: '/receptionist/profile',
  RECEPTIONIST_NOTIFICATIONS: '/receptionist/notifications',
  IPD_DASHBOARD: '/ipd/dashboard',
  IPD_PATIENTS: '/ipd/patients',
  IPD_PATIENT_DETAIL: '/ipd/patients/:admissionId',
  IPD_INSURANCE_PATIENT: '/ipd/patients/insurance/:patientId',
  IPD_ADMIT: '/ipd/admit',
  IPD_BEDS: '/ipd/beds',
  IPD_BED_TRANSFER: '/ipd/beds/transfer',
  IPD_BILLING: '/ipd/billing',
  IPD_INSURANCE_BILLING: '/ipd/billing/insurance/:patientId',
  IPD_BILL_PREVIEW: '/ipd/billing/preview/:admissionId',
  IPD_BILL_VIEW: '/ipd/billing/bills/:billId',
  IPD_PAYMENT_HISTORY: '/ipd/payment-history',
  IPD_PATIENT_BILLING_HISTORY: '/ipd/billing/history/:patientId',
  IPD_DISCHARGE: '/ipd/discharge',
  IPD_DISCHARGE_ADMISSION: '/ipd/discharge/:admissionId',
  IPD_PRICING: '/ipd/pricing',
  IPD_PROFILE: '/ipd/profile',
  IPD_NOTIFICATIONS: '/ipd/notifications',
  ADMIN_LOGIN: '/admin/login',
  ADMIN_DASHBOARD: '/admin/dashboard',
  ADMIN_STAFF: '/admin/staff',
  ADMIN_STAFF_NEW: '/admin/staff/new',
  ADMIN_STAFF_DETAIL: '/admin/staff/:id',
  ADMIN_DEPARTMENTS: '/admin/departments',
  ADMIN_DEPARTMENTS_NEW: '/admin/departments/new',
  ADMIN_DEPARTMENT_DETAIL: '/admin/departments/:id',
  ADMIN_ROLES: '/admin/roles',
  ADMIN_ROLES_NEW: '/admin/roles/new',
  ADMIN_ROLES_ASSIGN: '/admin/roles/:roleId/permissions',
  ADMIN_REPORTS: '/admin/reports',
  ADMIN_REPORTS_VISITS: '/admin/reports/visits',
  ADMIN_AUDIT: '/admin/audit',
  ADMIN_MODULE_ACCESS: '/admin/module-access',
  ADMIN_BED_ALLOCATION: '/admin/bed-allocation',
  ADMIN_BED_ALLOCATION_NEW: '/admin/bed-allocation/new',
  ADMIN_BED_ALLOCATION_DETAIL: '/admin/bed-allocation/:id',
  ADMIN_BED_ALLOCATION_EDIT: '/admin/bed-allocation/:id/edit',
  ADMIN_NURSE_WORKFORCE: '/admin/nurse-workforce',
  ADMIN_NURSE_WORKFORCE_SHIFTS: '/admin/nurse-workforce/shifts',
  ADMIN_NURSE_WORKFORCE_ROSTER: '/admin/nurse-workforce/roster',
  ADMIN_SETTINGS: '/admin/settings',
  ADMIN_SETTINGS_OPD: '/admin/settings/opd',
  ADMIN_SETTINGS_DOCTOR: '/admin/settings/doctor',
  ADMIN_SETTINGS_RECEPTIONIST: '/admin/settings/receptionist',
  ADMIN_SETTINGS_LAB: '/admin/settings/lab',
  ADMIN_SETTINGS_NURSE: '/admin/settings/nurse',
  ADMIN_SETTINGS_PHARMACY: '/admin/settings/pharmacy',
  ADMIN_PROFILE: '/admin/profile',
  ADMIN_NOTIFICATIONS: '/admin/notifications',
  MANAGER_DASHBOARD: '/manager/dashboard',
  MANAGER_STAFF: '/manager/staff',
  MANAGER_STAFF_NEW: '/manager/staff/new',
  MANAGER_STAFF_DETAIL: '/manager/staff/:id',
  MANAGER_DEPARTMENTS: '/manager/departments',
  MANAGER_DEPARTMENTS_NEW: '/manager/departments/new',
  MANAGER_DEPARTMENT_DETAIL: '/manager/departments/:id',
  MANAGER_ROLES: '/manager/roles',
  MANAGER_REPORTS: '/manager/reports',
  MANAGER_REPORTS_VISITS: '/manager/reports/visits',
  MANAGER_BED_ALLOCATION: '/manager/bed-allocation',
  MANAGER_BED_ALLOCATION_NEW: '/manager/bed-allocation/new',
  MANAGER_BED_ALLOCATION_DETAIL: '/manager/bed-allocation/:id',
  MANAGER_BED_ALLOCATION_EDIT: '/manager/bed-allocation/:id/edit',
  MANAGER_NURSE_WORKFORCE: '/manager/nurse-workforce',
  MANAGER_NURSE_WORKFORCE_SHIFTS: '/manager/nurse-workforce/shifts',
  MANAGER_NURSE_WORKFORCE_ROSTER: '/manager/nurse-workforce/roster',
  MANAGER_SETTINGS: '/manager/settings',
  MANAGER_SETTINGS_OPD: '/manager/settings/opd',
  MANAGER_SETTINGS_DOCTOR: '/manager/settings/doctor',
  MANAGER_SETTINGS_RECEPTIONIST: '/manager/settings/receptionist',
  MANAGER_SETTINGS_LAB: '/manager/settings/lab',
  MANAGER_SETTINGS_NURSE: '/manager/settings/nurse',
  MANAGER_SETTINGS_PHARMACY: '/manager/settings/pharmacy',
  MANAGER_PROFILE: '/manager/profile',
  MANAGER_NOTIFICATIONS: '/manager/notifications',
  SUPER_ADMIN_LOGIN: '/super-admin/login',
  SUPER_ADMIN_DASHBOARD: '/super-admin/dashboard',
  SUPER_ADMIN_STAFF: '/super-admin/staff',
  SUPER_ADMIN_STAFF_NEW: '/super-admin/staff/new',
  SUPER_ADMIN_STAFF_DETAIL: '/super-admin/staff/:id',
  SUPER_ADMIN_DEPARTMENTS: '/super-admin/departments',
  SUPER_ADMIN_DEPARTMENTS_NEW: '/super-admin/departments/new',
  SUPER_ADMIN_DEPARTMENT_DETAIL: '/super-admin/departments/:id',
  SUPER_ADMIN_ROLES: '/super-admin/roles',
  SUPER_ADMIN_ROLES_NEW: '/super-admin/roles/new',
  SUPER_ADMIN_ROLES_ASSIGN: '/super-admin/roles/:roleId/permissions',
  SUPER_ADMIN_SETTINGS: '/super-admin/settings',
  SUPER_ADMIN_SETTINGS_OPD: '/super-admin/settings/opd',
  SUPER_ADMIN_SETTINGS_DOCTOR: '/super-admin/settings/doctor',
  SUPER_ADMIN_SETTINGS_RECEPTIONIST: '/super-admin/settings/receptionist',
  SUPER_ADMIN_SETTINGS_LAB: '/super-admin/settings/lab',
  SUPER_ADMIN_SETTINGS_NURSE: '/super-admin/settings/nurse',
  SUPER_ADMIN_SETTINGS_PHARMACY: '/super-admin/settings/pharmacy',
  SUPER_ADMIN_REPORTS: '/super-admin/reports',
  SUPER_ADMIN_AUDIT: '/super-admin/audit',
  SUPER_ADMIN_PROFILE: '/super-admin/profile',
  DASHBOARD: '/dashboard',
  OPD_PROFILE: '/opd/profile',
  OPD_NOTIFICATIONS: '/opd/notifications',
  BILLING: '/billing',
  BILLING_OPD_NEW: '/billing/opd/new',
  BILLING_VIEW: '/billing/:id',
  APPOINTMENTS: '/appointments',
  APPOINTMENTS_BOOK: '/appointments/book',
  APPOINTMENTS_AVAILABILITY: '/appointments/availability',
  PATIENTS: '/patients',
  PATIENTS_REGISTER: '/patients/register',
  PATIENT_PROFILE: '/patients/:id/profile',
  PATIENT_UPDATE: '/patients/:id/update',
  PRICING: '/pricing',
  PAYMENT_HISTORY: '/payment-history',
  UNAUTHORIZED: '/unauthorized',
  // Platform Admin: base path for the SaaS-owner panels (keep in sync with features/Platform Admin/shared/paths.js)
  PLATFORM: '/platform',
};

/**
 * Hospital owner screen paths. Always `/admin`.
 * `/super-admin/...` bookmarks redirect before these screens mount.
 */
export function adminPanelRoutes(_pathname = '') {
  const base = '/admin';
  const path = (suffix) => `${base}${suffix}`;
  return {
    root: base,
    dashboard: path('/dashboard'),
    staff: path('/staff'),
    staffNew: path('/staff/new'),
    staffDetail: (id) => path(`/staff/${id}`),
    departments: path('/departments'),
    departmentsNew: path('/departments/new'),
    departmentDetail: (id) => path(`/departments/${id}`),
    roles: path('/roles'),
    rolesNew: path('/roles/new'),
    rolesAssign: (roleId) => path(`/roles/${roleId}/permissions`),
    settings: path('/settings'),
    settingsOpd: path('/settings/opd'),
    settingsDoctor: path('/settings/doctor'),
    settingsReceptionist: path('/settings/receptionist'),
    settingsLab: path('/settings/lab'),
    settingsNurse: path('/settings/nurse'),
    settingsPharmacy: path('/settings/pharmacy'),
    reports: path('/reports'),
    audit: path('/audit'),
    moduleAccess: path('/module-access'),
    profile: path('/profile'),
  };
}

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const GENDERS = ['Male', 'Female', 'Other', 'Prefer not to say'];
