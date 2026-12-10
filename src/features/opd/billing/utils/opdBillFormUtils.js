let fallbackRowSequence = 0;

export function createEmptyBillLineRow() {
  const id = globalThis.crypto?.randomUUID?.() ??
    `bill-line-${Date.now().toString(36)}-${(++fallbackRowSequence).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return { id, name: '', qty: 1, unitPrice: 0 };
}

export function insertBillLineAtTop(items, row) {
  return [row, ...(items ?? [])];
}
