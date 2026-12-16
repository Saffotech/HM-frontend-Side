let fallbackRowSequence = 0;

export function createEmptyBillLineRow() {
  const id = globalThis.crypto?.randomUUID?.() ??
    `bill-line-${Date.now().toString(36)}-${(++fallbackRowSequence).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return { id, name: '', qty: 1, unitPrice: 0, priceReason: '', fromCatalog: false };
}

/**
 * Extra lines with a custom / off-catalog unit price need a short reason (backend ExtraBillItem.reason).
 * Registration and consultation heads are billed as core fees, not extras.
 */
export function isCustomPricedExtraLine(item, { catalog = [] } = {}) {
  if (!item?.name) return false;
  const name = String(item.name).trim().toLowerCase();
  if (!name) return false;
  if (name.includes('consultation')) return false;
  if (name === 'registration fee' || name === 'registration') return false;
  if (item.fromCatalog === true) {
    const match = (catalog ?? []).find(
      (service) => String(service?.name || '').trim().toLowerCase() === name,
    );
    if (!match) return true;
    const catalogPrice = Number(match.price);
    const unitPrice = Number(item.unitPrice);
    if (!Number.isFinite(catalogPrice) || !Number.isFinite(unitPrice)) return true;
    return Math.abs(unitPrice - catalogPrice) > 0.009;
  }
  return true;
}

export function customPriceReasonError(item, { catalog = [] } = {}) {
  if (!isCustomPricedExtraLine(item, { catalog })) return null;
  const reason = String(item.priceReason ?? item.price_reason ?? item.reason ?? '').trim();
  if (reason.length >= 3) return null;
  return 'A custom price requires a short reason (min 3 characters).';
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
