import assert from 'node:assert/strict';
import test from 'node:test';
import { receiptAmountInWords } from './receiptAmountInWords.js';

test('writes the selected receipt amount in configured currency units', () => {
  assert.equal(receiptAmountInWords(5000, '₹'), 'Rupees Five Thousand Only');
  assert.equal(receiptAmountInWords(150000.25, '₹'), 'Rupees One Lakh Fifty Thousand and Twenty Five Paise Only');
  assert.equal(receiptAmountInWords('200.01', '$'), 'Two Hundred Dollars and One Cent Only');
  assert.equal(receiptAmountInWords(null, '$'), '—');
});
