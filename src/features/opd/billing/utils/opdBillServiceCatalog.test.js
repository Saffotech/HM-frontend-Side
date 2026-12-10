import test from 'node:test';
import assert from 'node:assert/strict';
import { findMatchingOpdServices } from './opdBillServiceCatalog.js';

test('service search is case-insensitive and matches configured names', () => {
  const services = [
    { name: 'CBC Test', price: 400 },
    { name: 'Chest X-Ray', price: 800 },
    { name: 'Urine Test', price: 250 },
  ];

  assert.deepEqual(findMatchingOpdServices(services, 'x-ray'), [services[1]]);
  assert.deepEqual(findMatchingOpdServices(services, 'test'), [services[0], services[2]]);
});

test('empty query and missing catalog produce no suggestions', () => {
  assert.deepEqual(findMatchingOpdServices([{ name: 'CBC' }], ''), []);
  assert.deepEqual(findMatchingOpdServices(undefined, 'cbc'), []);
});
