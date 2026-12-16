import { formatOpdDisplayDate } from './opdDates.js';

/**
 * Backend-provided line amount only. Does not invent qty × unitPrice.
 * @returns {number|null}
 */
export function billLineAmount(item) {
  if (!item) return null;
  const explicit = Number(item.amount);
  if (!Number.isFinite(explicit)) return null;
  return explicit;
}

/**
 * Bill rows for print/display.
 * Explicit zero amounts are omitted; missing amounts are kept (UI shows "—").
 */
export function billItemsWithNonZeroAmount(items) {
  return (items ?? []).filter((item) => {
    const amount = billLineAmount(item);
    if (amount == null) return true;
    return amount > 0;
  });
}

export function getBillStatus(paid, total) {
  const balance = Math.round((total - paid) * 100) / 100;
  if (balance <= 0) return { status: 'Paid', balance: 0 };
  if (paid > 0) return { status: 'Partial', balance };
  return { status: 'Unpaid', balance };
}

/** Collected amount toward a bill (uses balance when paid_amount is overstated). */
export function billCollectedAmount(total, balance, paidAmount) {
  const grandTotal = Number(total) || 0;
  const balanceDue = Math.max(0, Number(balance) || 0);
  const paid = Number(paidAmount) || 0;

  if (grandTotal <= 0) return 0;
  if (balanceDue <= 0.01) return grandTotal;

  const settled = Math.max(0, grandTotal - balanceDue);
  return Math.min(paid, settled);
}

export function formatBillDate(date = new Date()) {
  return formatOpdDisplayDate(date);
}

export function hasOpenBillToday(bills, patientId, dateStr = formatBillDate()) {
  return bills.some(
    (b) => b.patientId === patientId && b.date === dateStr && b.status !== 'Paid'
  );
}

export function generateBillId(billsCount) {
  return `BILL-${String(billsCount + 1).padStart(3, '0')}`;
}

export function generatePatientId(patientsCount) {
  return `P-${1000 + patientsCount + 1}`;
}

export function generateAppointmentId(appointmentsCount) {
  return `APT-${String(appointmentsCount + 1).padStart(3, '0')}`;
}
