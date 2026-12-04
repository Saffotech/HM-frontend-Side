import { useAuth } from '@/shared/hooks/useAuth';
import { allowWhenPermissionsKnown, hasBackendPermission } from '@/hooks/permissions';

/**
 * Backend permission keys for IPD.
 * A missing permission list keeps the IPD role fallback.
 * A present list is checked as returned by /auth/me.
 */
export const IPD_PERMISSIONS = {
  dashboardView: 'ipd:dashboard',
  patientsList: 'ipd:patients:list',
  patientsView: 'ipd:patients:view',
  /** Shared Patient Master create (UHID) — not an OPD visit. */
  patientsCreate: 'patients:create',
  admitCreate: 'ipd:admission:create',
  bedsView: 'ipd:beds:view',
  bedsAssign: 'ipd:beds:assign',
  bedsTransfer: 'ipd:beds:transfer',
  billingView: 'ipd:bill:view',
  billingGenerate: 'ipd:bill:generate',
  billingPay: 'ipd:bill:pay',
  paymentHistory: 'ipd:bill:history',
  pricingView: 'ipd:pricing',
  discharge: 'ipd:admission:discharge',
  profileView: 'ipd_profile:view',
  profileUpdate: 'ipd_profile:update',
  profileUploadImage: 'ipd_profile:upload_image',
  profileDeleteImage: 'ipd_profile:delete_image',
};

export function useIpdPermissionSet() {
  const { user } = useAuth();
  const isIpdRole = user?.role === 'ipd';

  const allow = (permission) => allowWhenPermissionsKnown(
    user,
    hasBackendPermission(user, permission),
    isIpdRole,
  );

  return {
    canViewDashboard: allow(IPD_PERMISSIONS.dashboardView),
    canListPatients: allow(IPD_PERMISSIONS.patientsList),
    canViewPatient: allow(IPD_PERMISSIONS.patientsView),
    canCreatePatient: allow(IPD_PERMISSIONS.patientsCreate),
    canAdmit: allow(IPD_PERMISSIONS.admitCreate),
    canViewBeds: allow(IPD_PERMISSIONS.bedsView),
    canAssignBed: allow(IPD_PERMISSIONS.bedsAssign),
    canTransferBed: allow(IPD_PERMISSIONS.bedsTransfer),
    canViewBilling: allow(IPD_PERMISSIONS.billingView),
    canGenerateBill: allow(IPD_PERMISSIONS.billingGenerate),
    canPayBill: allow(IPD_PERMISSIONS.billingPay),
    canViewPaymentHistory: allow(IPD_PERMISSIONS.paymentHistory),
    canViewPricing: allow(IPD_PERMISSIONS.pricingView),
    canDischarge: allow(IPD_PERMISSIONS.discharge),
    canViewProfile: allow(IPD_PERMISSIONS.profileView),
    canUpdateProfile: allow(IPD_PERMISSIONS.profileUpdate),
    canUploadProfileImage: allow(IPD_PERMISSIONS.profileUploadImage),
    canDeleteProfileImage: allow(IPD_PERMISSIONS.profileDeleteImage),
  };
}
