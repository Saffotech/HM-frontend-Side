const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

/**
 * Format OPD bill money for display.
 * Null / undefined / non-finite → `empty` (default "—").
 * Legitimate zero formats as ₹0.00.
 *
 * @param {unknown} amount
 * @param {{ empty?: string }} [options]
 */
export function formatOpdBillCurrency(amount, options = {}) {
  const { empty = '—' } = options;
  if (amount == null || amount === '') return empty;
  const value = Number(amount);
  if (!Number.isFinite(value)) return empty;
  return `₹${INR_FORMATTER.format(value)}`;
}
