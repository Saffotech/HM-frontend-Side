export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

export const GENERIC_FORGOT_MESSAGE =
  'If an account exists for this email, a verification code has been sent.';

export const OTP_LENGTH = 6;

const ACCOUNT_LEAK =
  /no account|account (?:was )?not found|does not exist|doesn't exist|do not exist|unknown email|no user|user not found|email (?:is )?not registered|not registered|isn't registered|is not registered|no such user/i;

const RESET_USED =
  /already been used|already used|token has been used|link has been used|previously used/i;

const RESET_EXPIRED = /expired|no longer valid/i;

const RESET_INVALID = /invalid|not found|malformed|unrecognized|unknown token|bad token/i;

export function passwordLengthError(password) {
  const value = String(password ?? '');
  if (!value) return 'Password is required.';
  if (value.length < PASSWORD_MIN) {
    return `Password must be at least ${PASSWORD_MIN} characters.`;
  }
  if (value.length > PASSWORD_MAX) {
    return `Password must be at most ${PASSWORD_MAX} characters.`;
  }
  return '';
}

export function confirmPasswordError(password, confirm) {
  const value = String(confirm ?? '');
  if (!value) return 'Confirm your password.';
  if (password !== confirm) return 'Passwords do not match.';
  return '';
}

function readableText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/** Success copy from the API. Account-existence wording is replaced with the generic line. */
export function forgotPasswordMessage(body) {
  const message = readableText(body?.message);
  if (message && !ACCOUNT_LEAK.test(message)) return message;
  const detail = readableText(body?.detail);
  if (detail && !ACCOUNT_LEAK.test(detail)) return detail;
  return GENERIC_FORGOT_MESSAGE;
}

/**
 * A failure that says the email is unknown is treated as the generic success
 * so the screen never confirms whether an account exists.
 */
export function forgotPasswordFailure(error) {
  const raw = `${error?.detail || ''} ${error?.message || ''}`.trim();
  if (ACCOUNT_LEAK.test(raw)) {
    return { concealAccount: true, message: GENERIC_FORGOT_MESSAGE };
  }
  return {
    concealAccount: false,
    message: readableText(error?.message) || 'Unable to send a verification code. Please try again.',
  };
}

export function normalizeOtp(value) {
  return String(value ?? '').replace(/\D/g, '').slice(0, OTP_LENGTH);
}

/** Show the domain and the first character. The rest of the local part stays hidden. */
export function maskEmail(email) {
  const value = String(email ?? '').trim();
  const at = value.indexOf('@');
  if (at <= 0) return '';
  const name = value.slice(0, at);
  const domain = value.slice(at);
  const hidden = Math.max(2, name.length - 1);
  return `${name.slice(0, 1)}${'*'.repeat(hidden)}${domain}`;
}

export function otpVerifyError(error) {
  if (error?.status === 429) {
    return readableText(error?.message) || 'Please wait a few minutes before trying again.';
  }
  const raw = `${error?.detail || ''} ${error?.message || ''}`;
  if (/already been used|already used/i.test(raw)) {
    return 'This code has already been used. Request a new one.';
  }
  if (/invalid or has expired|invalid or expired/i.test(raw)) {
    return 'That code is incorrect or has expired.';
  }
  if (/expired/i.test(raw)) return 'This code has expired. Request a new one.';
  if (/invalid/i.test(raw)) return 'That code is incorrect. Check the email and try again.';
  return readableText(error?.message) || 'Unable to verify the code. Please try again.';
}

export function confirmRecoveryError(error) {
  if (error?.status === 429) {
    return readableText(error?.message) || 'Please wait a few minutes before trying again.';
  }
  const raw = `${error?.detail || ''} ${error?.message || ''}`;
  if (/do not match|don't match|mismatch/i.test(raw)) return 'Passwords do not match.';
  if (error?.status === 422) {
    return readableText(error?.message) || 'Check the password and try again.';
  }
  if (error?.status === 400 || /expired|already used|invalid/i.test(raw)) {
    return 'This recovery step has expired or was already used. Request a new code.';
  }
  return readableText(error?.message) || 'Unable to update your password. Please try again.';
}

export function classifyResetError(error) {
  const raw = `${error?.detail || ''} ${error?.message || ''}`;
  if (RESET_USED.test(raw)) return 'used';
  if (RESET_EXPIRED.test(raw) || error?.status === 410) return 'expired';
  if (RESET_INVALID.test(raw) && /token|link|reset/i.test(raw)) return 'invalid';
  if (error?.status === 404 && /token|link|reset/i.test(raw)) return 'invalid';
  return 'other';
}

export function resetErrorMessage(error) {
  const kind = classifyResetError(error);
  if (kind === 'used') return 'This reset link has already been used. Request a new one.';
  if (kind === 'expired') return 'This reset link has expired. Request a new one.';
  if (kind === 'invalid') return 'This reset link is invalid. Request a new one.';
  return readableText(error?.message) || 'Unable to reset your password. Please try again.';
}
