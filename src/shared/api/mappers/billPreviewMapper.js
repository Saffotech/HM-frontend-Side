/** Map BillPreviewResponse → UI totals (backend values only; no client math). */

function asNullableNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function apiToUiBillPreview(raw) {
  if (!raw?.summary) return null;
  const summary = raw.summary;
  const items = (raw.bill_items ?? []).map((item) => ({
    name: item.description,
    qty: item.qty ?? 1,
    unitPrice: asNullableNumber(item.unit_price ?? item.unitPrice),
    amount: asNullableNumber(item.amount),
  }));
  return {
    items,
    subtotal: asNullableNumber(summary.subtotal),
    tax: asNullableNumber(summary.gst_amount ?? summary.tax),
    total: asNullableNumber(summary.grand_total ?? summary.total),
    gstPercent: asNullableNumber(summary.gst_percent),
  };
}
