import { formatBillDate } from '@/shared/utils/billHelpers';
import { formatPersonName } from '@/shared/utils/formatPersonName';

function getTodayDateString() {
  return formatBillDate();
}

function appointmentScheduledTime(appt) {
  if (!appt) return null;
  if (appt.scheduledAt) {
    const d = new Date(appt.scheduledAt);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const dateStr = appt.date;
  const timeStr = appt.time;
  if (!dateStr) return null;
  if (timeStr) {
    const combined = `${dateStr} ${timeStr}`;
    const d = new Date(combined);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isBillSearchEligibleStatus(appt) {
  const status = String(appt?.status ?? '');
  return status === 'Scheduled' || status === 'Completed';
}

/**
 * Pick the best billable appointment to prefill department/doctor.
 * Expects appointments already filtered by list_filter=bill_search when available.
 * Only Scheduled or Completed rows are eligible — never cancelled/waiting/other.
 */
export function pickAppointmentForBillPrefill(appointments = []) {
  const list = (appointments ?? []).filter(isBillSearchEligibleStatus);
  if (!list.length) return null;

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const upcomingScheduled = list
    .filter((appt) => {
      if (String(appt.status ?? '') !== 'Scheduled') return false;
      const at = appointmentScheduledTime(appt);
      return at && at >= todayStart;
    })
    .sort((a, b) => appointmentScheduledTime(a) - appointmentScheduledTime(b));

  if (upcomingScheduled.length) return upcomingScheduled[0];

  const latest = [...list]
    .filter((appt) => appointmentScheduledTime(appt))
    .sort((a, b) => appointmentScheduledTime(b) - appointmentScheduledTime(a));

  return latest[0] ?? list[0] ?? null;
}

export function resolveServiceFromAppointment(appointment, patient, refs = {}) {
  const doctorId = appointment?.doctorId || patient?.doctorId;
  const deptId = appointment?.deptId || patient?.deptId;
  const { doctors = [], departments = [] } = refs;
  const doctor = doctors.find((d) => String(d.id) === String(doctorId));
  const dept = departments.find((d) => String(d.id) === String(deptId));
  return {
    appointmentId: appointment?.id,
    doctorId,
    deptId,
    doctorName:
      formatPersonName(appointment?.doctorName) || (doctor ? `Dr. ${formatPersonName(doctor.name)}` : undefined),
    deptName: appointment?.deptName || dept?.name,
    doctor,
  };
}

export function createOpdBillRecord({
  billId,
  patient,
  items,
  amountReceived,
  paymentMode,
  notes,
  appointment,
  visitType,
  paymentRef,
  registrationFee,
  consultationFee,
  gstPercent,
  payLater = false,
}) {
  // Payment amount is collected input only — server caps against authoritative grand total.
  const paid = payLater ? 0 : Math.max(0, Number(amountReceived) || 0);
  const date = getTodayDateString();
  const service = resolveServiceFromAppointment(appointment, patient);
  const appointmentDbId = Number(appointment?.dbId);

  const payments =
    paid > 0
      ? [
          {
            date,
            amount: paid,
            mode: paymentMode,
            ref: paymentRef || undefined,
          },
        ]
      : [];

  return {
    id: billId,
    patientId: patient.id,
    patientDbId: patient.dbId,
    patientName: patient.name,
    date,
    items: items.map(({ name, qty, unitPrice, priceReason, fromCatalog }) => ({
      name,
      qty,
      unitPrice,
      ...(priceReason ? { priceReason } : {}),
      ...(fromCatalog != null ? { fromCatalog } : {}),
    })),
    // Totals / status / balance come from generate/invoice responses — not invented here.
    paid,
    paymentMode: paid > 0 ? paymentMode : undefined,
    payments,
    notes: notes?.trim() || undefined,
    appointmentId: service.appointmentId,
    appointmentDbId:
      Number.isSafeInteger(appointmentDbId) && appointmentDbId > 0
        ? appointmentDbId
        : undefined,
    doctorId: service.doctorId,
    deptId: service.deptId,
    doctorName: service.doctorName,
    deptName: service.deptName,
    visitType,
    registrationFee: registrationFee != null ? Number(registrationFee) : undefined,
    consultationFee: consultationFee != null ? Number(consultationFee) : undefined,
    gstPercent: gstPercent != null ? Number(gstPercent) : undefined,
    payLater: Boolean(payLater),
  };
}
