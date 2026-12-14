/** TanStack Query key factory — shared across OPD and doctor features */

import { getHospitalStorageScope } from '../../components/security/hospitalStorageScope.js';

/** Identity segment for hospital-specific caches. Prefix `all` keys stay unscoped so existing invalidation still matches. */
const scopeCache = { key: '', value: { tenantId: null, userId: null } };
const scopedKeyCache = new Map();

export function hospitalQueryScope() {
  const scope = getHospitalStorageScope();
  const tenantId = scope?.tenantId ?? null;
  const userId = scope?.userId ?? null;
  const key = `${tenantId}\0${userId}`;
  if (scopeCache.key === key) return scopeCache.value;
  scopeCache.key = key;
  scopeCache.value = { tenantId, userId };
  scopedKeyCache.clear();
  return scopeCache.value;
}

function scoped(key) {
  const scope = hospitalQueryScope();
  const primitive = key.every((part) => part == null || (typeof part !== 'object' && typeof part !== 'function'));
  if (!primitive) return [...key, scope];
  const signature = `${scope.tenantId}\0${scope.userId}\0${key.map((part) => String(part)).join('\0')}`;
  const existing = scopedKeyCache.get(signature);
  if (existing) return existing;
  const next = [...key, scope];
  scopedKeyCache.set(signature, next);
  return next;
}

export const queryKeys = {
  patients: {
    all: ['patients'],
    list: (filters) => scoped(['patients', 'list', filters]),
    detail: (id) => scoped(['patients', id]),
    profile: (dbId) => scoped(['patients', 'profile', dbId]),
    searchPhone: (phone) => scoped(['patients', 'search-phone', phone]),
  },

  appointments: {
    all: ['appointments'],
    list: (filters) => scoped(['appointments', 'list', filters]),
    get today() { return scoped(['appointments', 'today']); },
    doctorSlots: (doctorId, deptId, date) => scoped(['appointments', 'slots', doctorId, deptId, date]),
    detail: (id) => scoped(['appointments', id]),
  },

  bills: {
    all: ['bills'],
    list: (filters) => scoped(['bills', 'list', filters]),
    detail: (id) => scoped(['bills', id]),
    invoice: (visitId) => scoped(['bills', 'invoice', visitId]),
    get payments() { return scoped(['bills', 'payments']); },
    paymentHistory: (filters) => scoped(['bills', 'payment-history', filters]),
  },

  beds: {
    all: ['beds'],
    list: (filters) => scoped(['beds', 'list', filters]),
  },

  opd: {
    get departments() { return scoped(['opd', 'departments']); },
    get labDepartments() { return scoped(['opd', 'departments', 'lab-routing']); },
    doctors: (departmentId) => scoped(['opd', 'doctors', departmentId]),
    get dashboard() { return scoped(['opd', 'dashboard']); },
    get settings() { return scoped(['opd', 'settings']); },
    get profile() { return scoped(['opd', 'profile']); },
    notifications: ['opd', 'notifications'],
    notificationsList: (filters) => scoped(['opd', 'notifications', 'list', filters]),
    get notificationsUnreadCount() { return scoped(['opd', 'notifications', 'unread-count']); },
  },

  pharmacy: {
    all: ['pharmacy'],
    prescriptions: (filters) => scoped(['pharmacy', 'prescriptions', filters]),
    prescription: (id) => scoped(['pharmacy', 'prescription', id]),
    history: (params) => scoped(['pharmacy', 'history', params]),
    prescriptionHistory: (id) => scoped(['pharmacy', 'prescription-history', id]),
    get profile() { return scoped(['pharmacy', 'profile']); },
    notifications: ['pharmacy', 'notifications'],
    notificationsList: (filters) => scoped(['pharmacy', 'notifications', 'list', filters]),
    get notificationsUnreadCount() { return scoped(['pharmacy', 'notifications', 'unread-count']); },
  },

  nurse: {
    all: ['nurse'],
    get myDuty() { return scoped(['nurse', 'my-duty']); },
    queue: (filters) => scoped(['nurse', 'queue', filters]),
    bedPatients: (filters) => scoped(['nurse', 'bed-patients', filters]),
    bedAllocationSummary: (filters = {}) => scoped(['nurse', 'bed-allocation-summary', filters]),
    patientAppointment: (patientId) => scoped(['nurse', 'patient-appointment', patientId]),
    vitals: (filters) => scoped(['nurse', 'vitals', filters]),
    vitalsSearch: (filters) => scoped(['nurse', 'vitals-search', filters]),
    vital: (id) => scoped(['nurse', 'vital', id]),
    notes: (filters) => scoped(['nurse', 'notes', filters]),
    notesSearch: (filters) => scoped(['nurse', 'notes-search', filters]),
    note: (id) => scoped(['nurse', 'note', id]),
    medicationPatients: (filters) => scoped(['nurse', 'medication-patients', filters]),
    patientMedications: (patientId) => scoped(['nurse', 'patient-medications', patientId]),
    medicationHistory: (filters) => scoped(['nurse', 'medication-history', filters]),
    patientMedHistory: (patientId) => scoped(['nurse', 'patient-med-history', patientId]),
    handovers: (filters) => scoped(['nurse', 'handovers', filters]),
    handover: (id) => scoped(['nurse', 'handover', id]),
    alerts: (filters) => scoped(['nurse', 'alerts', filters]),
    alertSummary: (filters = {}) => scoped(['nurse', 'alert-summary', filters]),
    alert: (id) => scoped(['nurse', 'alert', id]),
    doctorVisits: (filters) => scoped(['nurse', 'doctor-visits', filters]),
    doctorVisitsDoctors: (filters = {}) => scoped(['nurse', 'doctor-visits', 'doctors', filters]),
    doctorVisitsDepartments: (filters = {}) => scoped(['nurse', 'doctor-visits', 'departments', filters]),
    labReports: (filters) => scoped(['nurse', 'lab-reports', filters]),
    labReport: (id, filters = {}) => scoped(['nurse', 'lab-reports', 'detail', id, filters]),
    get profile() { return scoped(['nurse', 'profile']); },
    notifications: ['nurse', 'notifications'],
    notificationsList: (filters) => scoped(['nurse', 'notifications', 'list', filters]),
    get notificationsUnreadCount() { return scoped(['nurse', 'notifications', 'unread-count']); },
  },

  admin: {
    all: ['admin'],
    get dashboard() { return scoped(['admin', 'dashboard']); },
    staff: (filters) => scoped(['admin', 'staff', filters]),
    staffDetail: (id) => scoped(['admin', 'staff', id]),
    get roles() { return scoped(['admin', 'roles']); },
    get moduleAccessCatalog() { return scoped(['admin', 'module-access', 'catalog']); },
    departments: (filters) => scoped(['admin', 'departments', filters]),
    departmentDetail: (id) => scoped(['admin', 'departments', id]),
    reportsOverview: (filters) => scoped(['admin', 'reports', 'overview', filters]),
    reportsVisits: (filters) => scoped(['admin', 'reports', 'visits', filters]),
    get permissionCatalog() { return scoped(['admin', 'permission-catalog']); },
    bedAllocations: (filters) => scoped(['admin', 'bed-allocations', filters]),
    bedAllocationDetail: (id) => scoped(['admin', 'bed-allocations', 'detail', id]),
    workforceDashboard: (filters) => scoped(['admin', 'workforce', 'dashboard', filters]),
    workforceShifts: (filters) => scoped(['admin', 'workforce', 'shifts', filters]),
    workforceRoster: (filters) => scoped(['admin', 'workforce', 'roster', filters]),
    get profile() { return scoped(['admin', 'profile']); },
    notifications: ['admin', 'notifications'],
    notificationsList: (filters) => scoped(['admin', 'notifications', 'list', filters]),
    get notificationsUnreadCount() { return scoped(['admin', 'notifications', 'unread-count']); },
    get opdSettings() { return scoped(['admin', 'settings', 'opd']); },
    labCatalog: (filters = {}) => scoped(['admin', 'lab-catalog', filters]),
  },

  doctor: {
    records: ['doctor', 'records'],
    prescriptions: ['doctor', 'prescriptions'],
    prescriptionDetail: (id) => scoped(['doctor', 'prescriptions', 'detail', id]),
    get labs() { return scoped(['doctor', 'labs']); },
    labCatalog: (filters = {}) => scoped(['doctor', 'lab-catalog', filters]),
    labReport: (testId) => scoped(['doctor', 'labs', 'report', testId]),
    notifications: ['doctor', 'notifications'],
    get profile() { return scoped(['doctor', 'profile']); },
    notificationsList: (filters) => scoped(['doctor', 'notifications', 'list', filters]),
    get notificationsUnreadCount() { return scoped(['doctor', 'notifications', 'unread-count']); },

    appointments: {
      all: ['doctor', 'appointments'],
      get dashboardStats() { return scoped(['doctor', 'appointments', 'dashboard-stats']); },
      get today() { return scoped(['doctor', 'appointments', 'today']); },
      byDate: (date) => scoped(['doctor', 'appointments', 'by-date', date]),
      get history() { return scoped(['doctor', 'appointments', 'history']); },
      detail: (id) => scoped(['doctor', 'appointments', 'detail', id]),
    },

    queue: {
      all: ['doctor', 'queue'],
      get today() { return scoped(['doctor', 'queue', 'today']); },
      get current() { return scoped(['doctor', 'queue', 'current']); },
    },

    consultations: {
      context: (appointmentId) => scoped(['doctor', 'consultations', 'context', appointmentId]),
    },

    patients: {
      get visits() { return scoped(['doctor', 'patients', 'visits']); },
      patientVisits: (params) => scoped(['doctor', 'patients', 'patient-visits', params]),
      history: (uhid, params) => scoped(['doctor', 'patients', 'history', uhid, params]),
      prescriptions: (patientId) => scoped(['doctor', 'patients', 'prescriptions', patientId]),
      vitals: (patientId, filters) => scoped(['doctor', 'patients', 'vitals', patientId, filters]),
      notes: (patientId, filters) => scoped(['doctor', 'patients', 'notes', patientId, filters]),
    },

    ipd: {
      admissions: (filters) => scoped(['doctor', 'ipd', 'admissions', filters]),
    },
  },

  lab: {
    all: ['lab'],
    get dashboard() { return scoped(['lab', 'dashboard']); },
    orders: (filters) => scoped(['lab', 'orders', filters]),
    order: (id) => scoped(['lab', 'order', id]),
    reports: (filters) => scoped(['lab', 'reports', filters]),
    report: (id) => scoped(['lab', 'report', id]),
    get profile() { return scoped(['lab', 'profile']); },
    notifications: ['lab', 'notifications'],
    notificationsList: (filters) => scoped(['lab', 'notifications', 'list', filters]),
    get notificationsUnreadCount() { return scoped(['lab', 'notifications', 'unread-count']); },
  },

  receptionist: {
    all: ['receptionist'],
    get profile() { return scoped(['receptionist', 'profile']); },
    notifications: ['receptionist', 'notifications'],
    notificationsList: (filters) => scoped(['receptionist', 'notifications', 'list', filters]),
    get notificationsUnreadCount() { return scoped(['receptionist', 'notifications', 'unread-count']); },
  },

  ipd: {
    all: ['ipd'],
    get dashboard() { return scoped(['ipd', 'dashboard']); },
    patients: (filters) => scoped(['ipd', 'patients', filters]),
    admission: (id) => scoped(['ipd', 'admission', id == null ? id : String(id)]),
    beds: (filters) => scoped(['ipd', 'beds', filters]),
    get wards() { return scoped(['ipd', 'beds', 'wards']); },
    runningBills: (filters) => scoped(['ipd', 'billing', 'running', filters]),
    billPreview: (admissionId) => scoped(['ipd', 'billing', 'preview', admissionId]),
    billingAdmission: (admissionId) => scoped(['ipd', 'billing', 'admission', admissionId]),
    dailyBilling: (admissionId) => scoped(['ipd', 'billing', 'daily', admissionId]),
    finalBilling: (admissionId) => scoped(['ipd', 'billing', 'final', admissionId]),
    insuranceBillingBundle: (patientId) => scoped(['ipd', 'billing', 'insurance', patientId]),
    billInvoice: (billId) => scoped(['ipd', 'billing', 'invoice', billId]),
    paymentHistory: (filters) => scoped(['ipd', 'payments', 'history', filters]),
    billingHistory: (patientId, filters) =>
      scoped(['ipd', 'billing', 'history', patientId == null ? patientId : String(patientId), filters]),
    get profile() { return scoped(['ipd', 'profile']); },
    notifications: ['ipd', 'notifications'],
    notificationsList: (filters) => scoped(['ipd', 'notifications', 'list', filters]),
    get notificationsUnreadCount() { return scoped(['ipd', 'notifications', 'unread-count']); },
    get departments() { return scoped(['ipd', 'reference', 'departments']); },
    doctors: (departmentId) => scoped(['ipd', 'reference', 'doctors', departmentId]),
  },

  superAdmin: {
    get profile() { return scoped(['super-admin', 'profile']); },
  },
};
