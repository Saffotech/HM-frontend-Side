/**
 * OPD compose bill preview — display helpers only.
 * Monetary totals come from POST /opd/bill/preview (registration + consultation).
 * Extra line items are not part of that contract; never invent their totals on the client.
 */

export function isOpdRegistrationLine(name) {
  const n = String(name || '')
    .trim()
    .toLowerCase();
  return n === 'registration fee' || n === 'registration';
}

export function isOpdConsultationLine(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .includes('consultation');
}

/**
 * Collect fee inputs and extras from compose rows (user inputs for API requests).
 * Does not derive display totals.
 */
export function extractOpdComposeFeeInputs(
  items,
  {
    consultationEnabled = true,
    resolvedConsult = 0,
    allowManualPriceEntry = true,
  } = {},
) {
  let registrationFee = 0;
  let consultationFee = consultationEnabled ? Number(resolvedConsult) || 0 : 0;
  const extraItems = [];

  for (const row of items ?? []) {
    if (isOpdRegistrationLine(row?.name)) {
      registrationFee = Number(row.unitPrice) || 0;
      continue;
    }
    if (isOpdConsultationLine(row?.name)) {
      if (consultationEnabled) {
        consultationFee = allowManualPriceEntry
          ? Number(row.unitPrice) || Number(resolvedConsult) || 0
          : Number(resolvedConsult) || 0;
      }
      continue;
    }
    if (row?.name) extraItems.push(row);
  }

  return { registrationFee, consultationFee, extraItems };
}

/**
 * Map backend preview UI payload (apiToUiBillPreview) to display fields.
 * Missing values stay null — callers render "—".
 */
export function resolveOpdComposePreviewTotals(preview) {
  if (!preview) {
    return {
      subtotal: null,
      tax: null,
      grandTotal: null,
      gstPercent: null,
      items: [],
      available: false,
    };
  }

  const subtotal = preview.subtotal != null && Number.isFinite(Number(preview.subtotal))
    ? Number(preview.subtotal)
    : null;
  const tax = preview.tax != null && Number.isFinite(Number(preview.tax))
    ? Number(preview.tax)
    : null;
  const grandTotal = preview.total != null && Number.isFinite(Number(preview.total))
    ? Number(preview.total)
    : null;
  const gstPercent = preview.gstPercent != null && Number.isFinite(Number(preview.gstPercent))
    ? Number(preview.gstPercent)
    : null;

  return {
    subtotal,
    tax,
    grandTotal,
    gstPercent,
    items: Array.isArray(preview.items) ? preview.items : [],
    available: grandTotal != null || subtotal != null,
  };
}

/** Preview omits extras/discounts — label UI when compose has extra lines. */
export function isOpdComposePreviewPartial(extraItems = []) {
  return (extraItems ?? []).some((row) => String(row?.name || '').trim());
}
