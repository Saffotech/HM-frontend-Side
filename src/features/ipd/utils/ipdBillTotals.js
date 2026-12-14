/**
 * Prefer backend preview GST totals when the on-screen pretax bill still matches
 * the preview subtotal. Local charge edits keep the existing hospital GST rate.
 */

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function previewTotalsMatch(localSubtotal, preview) {
  if (!preview || preview.subtotal == null) return false;
  return Math.abs(roundMoney(localSubtotal) - roundMoney(preview.subtotal)) <= 0.01;
}

export function resolveIpdDisplayTotals(localSubtotal, preview) {
  const gstPercent = Number(preview?.gst_percent);
  const safePercent = Number.isFinite(gstPercent) && gstPercent >= 0 ? gstPercent : 0;
  if (previewTotalsMatch(localSubtotal, preview)) {
    return {
      gstPercent: safePercent,
      gstAmount: roundMoney(preview.gst_amount ?? 0),
      grandTotal: roundMoney(
        preview.grand_total ?? roundMoney(localSubtotal) + roundMoney(preview.gst_amount ?? 0),
      ),
      subtotal: roundMoney(preview.subtotal),
    };
  }
  const subtotal = roundMoney(localSubtotal);
  const gstAmount =
    safePercent > 0
      ? roundMoney((subtotal * safePercent) / 100)
      : roundMoney(preview?.gst_amount ?? 0);
  return {
    gstPercent: safePercent,
    gstAmount,
    grandTotal: roundMoney(subtotal + gstAmount),
    subtotal,
  };
}
