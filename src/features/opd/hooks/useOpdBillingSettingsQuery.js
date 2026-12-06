import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getOpdBillingSettings } from '@/features/opd/api/opdSettings';
import { mapOpdSettingsApiResponse } from '@/shared/api/services/adminOpdSettings';
import { queryKeys } from '@/shared/api/queryKeys';
import { QUICK_BILL_ITEMS } from '@/shared/constants/billing';
import { TAX_RATE } from '@/shared/constants';

/**
 * OPD Billing Counter reads Admin-controlled OPD settings (delete gates, pricing).
 */
export function useOpdBillingSettingsQuery(options = {}) {
  const { enabled = true } = options;
  return useQuery({
    queryKey: queryKeys.opd.settings,
    enabled,
    queryFn: async () => {
      const data = await getOpdBillingSettings();
      return mapOpdSettingsApiResponse(data);
    },
    staleTime: 30_000,
  });
}

export function useOpdDeleteControls() {
  const query = useOpdBillingSettingsQuery();
  const controls = query.data?.delete_controls ?? {
    allow_patient_delete: true,
    allow_appointment_delete: true,
    allow_unpaid_bill_delete: true,
  };

  return {
    ...query,
    allowPatientDelete: Boolean(controls.allow_patient_delete),
    allowAppointmentDelete: Boolean(controls.allow_appointment_delete),
    allowUnpaidBillDelete: Boolean(controls.allow_unpaid_bill_delete),
  };
}

/** Missing flag means consultation charges stay on. */
export function isConsultationEnabled(pricing) {
  return pricing?.consultation_enabled !== false;
}

/** Same priority as backend: doctor → department → hospital default. */
export function resolveConsultationFee(pricing, { doctorId, departmentId } = {}) {
  if (!isConsultationEnabled(pricing)) return 0;

  const doctorFees = pricing?.doctor_consultation_fees ?? [];
  const deptFees = pricing?.department_consultation_fees ?? [];
  const hospitalDefault = Number(pricing?.consultation_fee ?? 500);

  if (doctorId != null && doctorId !== '') {
    const match = doctorFees.find(
      (row) => String(row.doctor_id) === String(doctorId),
    );
    if (match && match.fee !== '' && match.fee != null) {
      return Number(match.fee);
    }
  }

  if (departmentId != null && departmentId !== '') {
    const match = deptFees.find(
      (row) => String(row.department_id) === String(departmentId),
    );
    if (match && match.fee !== '' && match.fee != null) {
      return Number(match.fee);
    }
  }

  return Number.isFinite(hospitalDefault) ? hospitalDefault : 500;
}

function paymentModeLabel(mode) {
  const code = String(mode?.code || '').toLowerCase();
  if (code === 'upi') return 'UPI';
  if (code) return code.charAt(0).toUpperCase() + code.slice(1);
  return String(mode?.label || '').trim();
}

export function useOpdPaymentControls() {
  const query = useOpdBillingSettingsQuery();
  const pm = query.data?.payment_modes;
  const modes = pm?.modes;

  const { enabledModes, disabledModes } = useMemo(() => {
    const named = (modes ?? []).filter((mode) => String(mode?.code || '').toLowerCase() !== 'insurance');
    return {
      enabledModes: named.filter((mode) => mode.enabled !== false).map(paymentModeLabel),
      disabledModes: named.filter((mode) => mode.enabled === false).map(paymentModeLabel),
    };
  }, [modes]);

  return {
    ...query,
    enabledPaymentModes: enabledModes.length ? enabledModes : ['Cash', 'Card', 'UPI'],
    disabledPaymentModes: disabledModes,
    bankDetails: pm?.bank_details ?? {},
    insuranceProviders: (pm?.insurance_providers ?? []).filter((p) => p.is_active),
  };
}

export function useOpdPricingControls() {
  const query = useOpdBillingSettingsQuery();
  const pricing = query.data?.pricing;

  const gstPercent = Number(pricing?.gst_percent ?? TAX_RATE * 100);
  const registrationFee = Number(pricing?.registration_fee ?? 200);
  const consultationEnabled = isConsultationEnabled(pricing);
  const consultationFeeDefault = consultationEnabled
    ? Number(pricing?.consultation_fee ?? 500)
    : 0;
  const allowManualPriceEntry = pricing?.allow_manual_price_entry !== false;

  const billItems = (() => {
    const fromSettings = (pricing?.bill_items ?? []).filter(
      (item) => item?.is_active !== false && String(item?.name || '').trim(),
    );
    if (fromSettings.length) {
      return fromSettings.map((item) => ({
        name: String(item.name).trim(),
        price: Number(item.price) || 0,
      }));
    }
    return QUICK_BILL_ITEMS.map((item) => ({ ...item }));
  })();

  return {
    ...query,
    pricing,
    gstPercent: Number.isFinite(gstPercent) ? gstPercent : 5,
    taxRate: (Number.isFinite(gstPercent) ? gstPercent : 5) / 100,
    registrationFee: Number.isFinite(registrationFee) ? registrationFee : 200,
    consultationEnabled,
    consultationFeeDefault: consultationEnabled && Number.isFinite(consultationFeeDefault)
      ? consultationFeeDefault
      : consultationEnabled
        ? 500
        : 0,
    allowManualPriceEntry,
    billItems,
    resolveConsultationFee: (doctorId, departmentId) =>
      resolveConsultationFee(pricing, { doctorId, departmentId }),
  };
}
