import { History } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/shared/components/common';
import { ROUTES } from '@/shared/constants';
import { useIpdPermissionSet } from '@/features/ipd/hooks/useIpdPermission';

export default function IpdBillingHistoryButton({ admissionId, patientId }) {
  const navigate = useNavigate();
  const { canViewPaymentHistory } = useIpdPermissionSet();
  const patientKey = String(patientId ?? '').trim();
  if (!canViewPaymentHistory || !patientKey || !/^[1-9]\d*$/.test(String(admissionId ?? ''))) return null;

  const params = new URLSearchParams({ admissionId: String(admissionId) });
  const path = ROUTES.IPD_PATIENT_BILLING_HISTORY.replace(':patientId', encodeURIComponent(patientKey));

  return (
    <Button type="button" variant="secondary" size="sm" className="ipd-action ipd-action--history" onClick={() => navigate(`${path}?${params}`)}>
      <History size={16} aria-hidden="true" /> View Billing History
    </Button>
  );
}
