/**
 * Pure OPD bill payload helpers (no path aliases — unit-test friendly).
 */

export function mapExtraBillItemToApi(item = {}) {
  const line = {
    description: item.name,
    qty: Number(item.qty) || 1,
    unit_price: Number(item.unitPrice) || 0,
  };
  const reason = String(item.priceReason ?? item.price_reason ?? item.reason ?? '').trim();
  if (reason) line.reason = reason;
  return line;
}

export function mapExtraBillItemsToApi(items) {
  return (items ?? [])
    .filter((item) => item?.name)
    .map(mapExtraBillItemToApi);
}

/**
 * GenerateBillRequest has no waive_registration_fee.
 * Authorized waiver is registration_fee: 0 (admin allow_registration_waiver on router).
 */
export function resolveGenerateBillRegistrationFee(uiBill = {}) {
  return Number(uiBill.registrationFee ?? uiBill.registration_fee ?? 0);
}

export function shouldSendWaiveRegistrationOnGenerate() {
  return false;
}

/** OpdVisitCreate waive flag — never default to true. */
export function resolveOpdVisitWaiveRegistration(uiPatient = {}) {
  return Boolean(
    uiPatient.waiveRegistrationFee ?? uiPatient.waive_registration_fee ?? false,
  );
}
