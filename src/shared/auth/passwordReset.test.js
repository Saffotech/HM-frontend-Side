import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GENERIC_FORGOT_MESSAGE,
  OTP_LENGTH,
  classifyResetError,
  confirmPasswordError,
  confirmRecoveryError,
  forgotPasswordFailure,
  forgotPasswordMessage,
  maskEmail,
  normalizeOtp,
  otpVerifyError,
  passwordLengthError,
  resetErrorMessage,
} from './passwordReset.js';

test('password length accepts 8 to 72 characters', () => {
  assert.equal(passwordLengthError(''), 'Password is required.');
  assert.match(passwordLengthError('short'), /at least 8/);
  assert.equal(passwordLengthError('12345678'), '');
  assert.equal(passwordLengthError('a'.repeat(72)), '');
  assert.match(passwordLengthError('a'.repeat(73)), /at most 72/);
});

test('confirm password must be present and identical', () => {
  assert.equal(confirmPasswordError('12345678', ''), 'Confirm your password.');
  assert.equal(confirmPasswordError('12345678', '12345679'), 'Passwords do not match.');
  assert.equal(confirmPasswordError('12345678', '12345678'), '');
});

test('forgot-password success shows the backend message', () => {
  assert.equal(
    forgotPasswordMessage({ message: 'If an account exists, we sent a link.' }),
    'If an account exists, we sent a link.',
  );
  assert.equal(
    forgotPasswordMessage({
      message: 'If an account exists for that email, a reset link is on its way.',
    }),
    'If an account exists for that email, a reset link is on its way.',
  );
});

test('forgot-password hides whether the email exists', () => {
  assert.equal(
    forgotPasswordMessage({ message: 'No account found for that email.' }),
    GENERIC_FORGOT_MESSAGE,
  );
  assert.equal(forgotPasswordFailure({
    status: 404,
    detail: 'User not found',
    message: 'User not found',
  }).concealAccount, true);
  assert.equal(forgotPasswordFailure({
    status: 0,
    message: 'We couldn\'t connect just now. Check your connection and try again.',
  }).concealAccount, false);
});

test('otp entry keeps six digits and hides the email local part', () => {
  assert.equal(OTP_LENGTH, 6);
  assert.equal(normalizeOtp('12a34 56789'), '123456');
  assert.equal(normalizeOtp(''), '');
  assert.equal(maskEmail('asha@city.test'), 'a***@city.test');
  assert.equal(maskEmail('ab@city.test'), 'a**@city.test');
  assert.equal(maskEmail('not-an-email'), '');
});

test('otp verification errors stay specific without exposing the code', () => {
  assert.equal(
    otpVerifyError({ status: 400, detail: 'The code is invalid or has expired.', message: 'The code is invalid or has expired.' }),
    'That code is incorrect or has expired.',
  );
  assert.match(otpVerifyError({ status: 400, detail: 'This code has already been used' }), /already been used/);
  assert.match(otpVerifyError({ status: 400, detail: 'The code has expired' }), /expired/);
  assert.equal(
    otpVerifyError({ status: 429, message: 'Too many requests. Please wait a moment and try again.' }),
    'Too many requests. Please wait a moment and try again.',
  );
  assert.match(otpVerifyError({ status: 0, message: 'We couldn\'t connect just now. Check your connection and try again.' }), /connect/);
});

test('password confirmation errors cover mismatch and a used verification step', () => {
  assert.equal(
    confirmRecoveryError({ status: 422, detail: 'Passwords do not match.', message: 'Passwords do not match.' }),
    'Passwords do not match.',
  );
  assert.match(
    confirmRecoveryError({ status: 400, detail: 'The code is invalid or has expired.' }),
    /expired or was already used/,
  );
  assert.match(confirmRecoveryError({ status: 429, message: 'Please wait a few minutes before trying again.' }), /wait/);
});

test('reset errors distinguish expired, used, and invalid links', () => {
  assert.equal(classifyResetError({ detail: 'Reset token has expired' }), 'expired');
  assert.equal(classifyResetError({ status: 410, detail: 'Gone' }), 'expired');
  assert.equal(classifyResetError({ detail: 'This reset link has already been used' }), 'used');
  assert.equal(classifyResetError({ status: 400, detail: 'Invalid reset token' }), 'invalid');
  assert.match(resetErrorMessage({ detail: 'Reset token has expired' }), /expired/);
  assert.match(resetErrorMessage({ detail: 'Password was recently changed' }), /recently changed|Unable to reset/);
});
