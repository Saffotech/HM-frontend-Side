/**
 * Display IPD totals from authoritative backend preview only.
 * Do not recompute GST or grand total on the client.
 */

function roundMoney(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100) / 100;
}

/**
 * @param {number|null|undefined} _localSubtotal unused — kept for call-site compatibility
 * @param {object|null|undefined} preview backend GET/preview bill payload
 */
export function resolveIpdDisplayTotals(_localSubtotal, preview) {
  if (!preview) {
    return {
      gstPercent: null,
      gstAmount: null,
      grandTotal: null,
      subtotal: null,
      available: false,
    };
  }

  const gstPercent = Number(preview.gst_percent);
  return {
    gstPercent: Number.isFinite(gstPercent) && gstPercent >= 0 ? gstPercent : null,
    gstAmount: roundMoney(preview.gst_amount),
    grandTotal: roundMoney(preview.grand_total),
    subtotal: roundMoney(preview.subtotal),
    available: preview.grand_total != null || preview.subtotal != null,
  };
}
