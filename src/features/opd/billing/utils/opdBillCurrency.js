const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function formatOpdBillCurrency(amount) {
  const value = Number(amount);
  return `₹${INR_FORMATTER.format(Number.isFinite(value) ? value : 0)}`;
}
