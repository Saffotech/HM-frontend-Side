import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mapExtraBillItemsToApi,
  resolveGenerateBillRegistrationFee,
  resolveOpdVisitWaiveRegistration,
  shouldSendWaiveRegistrationOnGenerate,
} from './billPayloadHelpers.js';

test('extra items map custom price reason to ExtraBillItem.reason', () => {
  const items = mapExtraBillItemsToApi([
    { name: 'Dressing', qty: 1, unitPrice: 175, priceReason: 'Special packing' },
  ]);

  assert.equal(items[0].reason, 'Special packing');
  assert.equal(items[0].price_reason, undefined);
});

test('generate-bill registration fee uses 0 without a waive flag', () => {
  assert.equal(
    resolveGenerateBillRegistrationFee({ registrationFee: 0, waiveRegistrationFee: true }),
    0,
  );
  assert.equal(shouldSendWaiveRegistrationOnGenerate(), false);
});

test('opd visit waive_registration_fee never defaults to true', () => {
  assert.equal(resolveOpdVisitWaiveRegistration({ registrationFee: 0 }), false);
  assert.equal(
    resolveOpdVisitWaiveRegistration({ registrationFee: 0, waiveRegistrationFee: true }),
    true,
  );
});
