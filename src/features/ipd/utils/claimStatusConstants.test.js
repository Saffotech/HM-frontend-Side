import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLAIM_STATUS,
  canTransitionClaimStatus,
  validateRejectTransition,
  validateUpdateApprovedAmount,
} from './claimStatusConstants.js';

test('manual claim actions allow rejection from pending and reopening from rejected', () => {
  assert.deepEqual(Object.values(CLAIM_STATUS), ['pending', 'approved', 'rejected']);
  assert.equal(canTransitionClaimStatus(CLAIM_STATUS.PENDING, CLAIM_STATUS.REJECTED), true);
  assert.equal(canTransitionClaimStatus(CLAIM_STATUS.REJECTED, CLAIM_STATUS.PENDING), true);
  assert.equal(canTransitionClaimStatus(CLAIM_STATUS.APPROVED, CLAIM_STATUS.REJECTED), false);
  assert.match(validateRejectTransition('  '), /required/);
  assert.equal(validateRejectTransition('Policy exclusion'), null);
});

test('approval accepts zero or an exact amount within policy coverage', () => {
  assert.equal(validateUpdateApprovedAmount(100000, 80000), null);
  assert.equal(validateUpdateApprovedAmount(100000, 0), null);
  assert.match(validateUpdateApprovedAmount(100000, 100001), /policy coverage/);
});
