let fallbackRowSequence = 0;

export function createEmptyBillLineRow() {
  const id = globalThis.crypto?.randomUUID?.() ??
    `bill-line-${Date.now().toString(36)}-${(++fallbackRowSequence).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return { id, name: '', qty: 1, unitPrice: 0 };
}

export function insertBillLineAtTop(items, row) {
  return [row, ...(items ?? [])];
}

export function isConsultationBillLine(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .includes('consultation');
}

/**
 * Keep Consultation rows aligned with Admin doctor → department → hospital fees.
 * Manual price entry may keep a previously edited fee. Disabled editing always
 * restores the configured fee. Historical bills are not rewritten here.
 */
export function syncConsultationBillLines(
  items,
  {
    consultationEnabled = true,
    resolvedFee = 0,
    allowManualPriceEntry = true,
    previousResolvedFee = null,
  } = {},
) {
  if (!consultationEnabled) return items ?? [];
  const fee = Number(resolvedFee);
  const nextFee = Number.isFinite(fee) && fee >= 0 ? fee : 0;
  const previous = Number(previousResolvedFee);

  return (items ?? []).map((item) => {
    if (!isConsultationBillLine(item?.name)) return item;
    const current = Number(item.unitPrice);
    if (!allowManualPriceEntry) {
      return current === nextFee ? item : { ...item, unitPrice: nextFee };
    }
    const unset = !Number.isFinite(current) || current <= 0;
    const stillConfigured =
      Number.isFinite(previous) && Number.isFinite(current) && Math.abs(current - previous) < 0.001;
    if (unset || stillConfigured) {
      return current === nextFee ? item : { ...item, unitPrice: nextFee };
    }
    return item;
  });
}
