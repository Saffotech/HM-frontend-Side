import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseDispenseQuantityInput,
  validateItemDispenseInputs,
} from './dispenseWorkflow.js';
import { calculateDispenseLineAmount } from './dispensePricing.js';

test('dispense quantity accepts whole numbers and rejects invalid values', () => {
  assert.equal(parseDispenseQuantityInput(''), 0);
  assert.equal(parseDispenseQuantityInput('3'), 3);
  assert.equal(parseDispenseQuantityInput('1.5'), null);
  assert.equal(parseDispenseQuantityInput('-2'), null);
  assert.equal(parseDispenseQuantityInput('abc'), null);
  assert.equal(parseDispenseQuantityInput('1e2'), null);
});

test('line amount follows quantity times known unit price', () => {
  assert.equal(calculateDispenseLineAmount(12.5, 4), 50);
  assert.equal(calculateDispenseLineAmount(0, 4), 0);
});

test('dispense validation rejects empty or negative amounts for a given quantity', () => {
  const items = [{ id: 1, medicine_name: 'Paracetamol', quantity_remaining: 5 }];
  const missing = validateItemDispenseInputs(items, { 1: '2' }, { 1: '' });
  assert.equal(missing.valid, false);
  assert.equal(missing.amountErrors[1], 'Enter amount.');

  const negative = validateItemDispenseInputs(items, { 1: '2' }, { 1: '-4' });
  assert.equal(negative.valid, false);
});

test('zero-value dispense requires authorization remarks', () => {
  const items = [{ id: 1, medicine_name: 'Paracetamol', quantity_remaining: 5 }];
  const withoutRemarks = validateItemDispenseInputs(items, { 1: '1' }, { 1: '0' }, '');
  assert.equal(withoutRemarks.valid, false);
  assert.match(withoutRemarks.formError, /authorization remarks/i);

  const withRemarks = validateItemDispenseInputs(
    items,
    { 1: '1' },
    { 1: '0' },
    'Admin authorized free sample',
  );
  assert.equal(withRemarks.valid, true);
});
