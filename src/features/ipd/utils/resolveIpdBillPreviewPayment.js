/** Resolve IPD bill preview payment status + amounts from backend bill rows. */

function isOpenBill(bill) {
  if (!bill || bill.status === 'void') return false;
  const balance = Number(bill.balance_due ?? 0);
  const status = String(bill.payment_status || '').toLowerCase();
  if (balance > 0.01 && status !== 'paid') return true;
  return ['pending', 'partial'].includes(status);
}

/** Unpaid bill row from admission detail — use before generating a new bill. */
export function findOpenUnpaidBill(bills = []) {
  return (bills ?? []).find(isOpenBill) ?? null;
}

function nonVoidBills(bills = []) {
  return (bills ?? []).filter((bill) => bill?.status !== 'void');
}

function roundMoney(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100) / 100;
}

/**
 * Prefer open bill balance_due / paid_amount from API.
 * Do not invent settlement by subtracting summed payments from preview grand total.
 */
export function resolveIpdBillPreviewPayment({
  bills = [],
  lastBillResult = null,
  preview = null,
  grandTotal: grandTotalOverride = null,
} = {}) {
  const billRows = [...(bills ?? [])];
  if (lastBillResult?.id != null) {
    const existingIndex = billRows.findIndex(
      (bill) => bill?.id === lastBillResult.id,
    );
    if (existingIndex >= 0) billRows[existingIndex] = lastBillResult;
    else billRows.push(lastBillResult);
  }
  const openBill = billRows.find(isOpenBill) ?? null;
  const latestPaid = [...nonVoidBills(billRows)]
    .filter((bill) => String(bill.payment_status || '').toLowerCase() === 'paid')
    .sort((a, b) => Number(b?.id ?? 0) - Number(a?.id ?? 0))[0] ?? null;
  const summaryBill = openBill ?? lastBillResult ?? latestPaid ?? null;

  const grandTotal = roundMoney(
    summaryBill?.grand_total ?? grandTotalOverride ?? preview?.grand_total,
  );
  const paid = roundMoney(summaryBill?.paid_amount) ?? 0;
  const balance =
    summaryBill?.balance_due != null
      ? roundMoney(summaryBill.balance_due) ?? 0
      : roundMoney(Math.max(0, (grandTotal ?? 0) - paid)) ?? 0;
  const statusRaw = String(summaryBill?.payment_status || '').toLowerCase();
  const paymentStatusKey =
    statusRaw === 'paid' || statusRaw === 'partial'
      ? statusRaw
      : balance <= 0.01 && paid > 0.01
        ? 'paid'
        : paid > 0.01
          ? 'partial'
          : 'pending';

  return {
    openBill,
    billForSummary: summaryBill,
    printableBill: summaryBill,
    paymentStatusKey,
    paid,
    balance,
    isFullyPaid: balance <= 0.01,
    canCollectPayment: balance > 0.01,
    grandTotal,
  };
}
