import assert from 'node:assert/strict';
import test from 'node:test';
import {
  changePasswordFieldErrors,
  changePasswordRequirements,
} from './changePassword.js';

test('change password requires every field', () => {
  const errors = changePasswordFieldErrors({ current: '', next: '', confirm: '' });
  assert.equal(errors.current, 'Current password is required.');
  assert.equal(errors.next, 'New password is required.');
  assert.equal(errors.confirm, 'Confirm your new password.');
});

test('change password follows the 8 to 72 character policy', () => {
  assert.match(
    changePasswordFieldErrors({ current: 'old-password', next: 'short', confirm: 'short' }).next,
    /at least 8/,
  );
  assert.match(
    changePasswordFieldErrors({
      current: 'old-password',
      next: 'a'.repeat(73),
      confirm: 'a'.repeat(73),
    }).next,
    /at most 72/,
  );
  assert.equal(
    changePasswordFieldErrors({
      current: 'old-password',
      next: '12345678',
      confirm: '12345678',
    }).next,
    undefined,
  );
});

test('new password must differ and confirmation must match', () => {
  const same = changePasswordFieldErrors({
    current: '12345678',
    next: '12345678',
    confirm: '12345678',
  });
  assert.match(same.next, /different/);

  const mismatch = changePasswordFieldErrors({
    current: 'old-password',
    next: '12345678',
    confirm: '12345679',
  });
  assert.equal(mismatch.confirm, 'Passwords do not match.');
});

test('password requirements track length, difference, and confirmation', () => {
  const items = changePasswordRequirements('old-password', '12345678', '12345678');
  assert.equal(items.every((item) => item.met), true);
  const unmet = changePasswordRequirements('12345678', '12345678', '');
  assert.equal(unmet[1].met, false);
  assert.equal(unmet[2].met, false);
});
