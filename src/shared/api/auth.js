/**
 * Auth API — live FastAPI only (no mock).
 * Base: {VITE_API_BASE_URL}/auth/* (no /api prefix)
 */

import { apiClient } from './client';
import { trimCredentials } from '@/shared/utils/credentials';
import { TIMEOUT_MESSAGE } from '@/shared/errors/errorClassification';

const LOGIN_TIMEOUT_MS = 8000;

function withTimeout(promise, ms, message) {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => {
        const err = new Error(message);
        err.status = 0;
        reject(err);
      }, ms);
    }),
  ]);
}

export async function login(credentials) {
  const trimmed = trimCredentials(credentials);
  return withTimeout(
    apiClient('/auth/login', {
      method: 'POST',
      body: JSON.stringify(trimmed),
    }),
    LOGIN_TIMEOUT_MS,
    TIMEOUT_MESSAGE
  );
}

export async function register(userData) {
  return apiClient('/auth/register', {
    method: 'POST',
    body: JSON.stringify(userData),
  });
}

export function logout(token) {
  if (!token) return Promise.resolve(null);
  // Start the request immediately so the Bearer header is attached before
  // the caller deletes the stored hospital session. Failures are ignored.
  return apiClient('/auth/logout', {
    method: 'POST',
    token,
    skipSessionLogout: true,
  }).catch(() => null);
}

export async function getCurrentUser(token) {
  return apiClient('/auth/me', { token });
}

export async function refreshAccessToken(refreshToken) {
  return apiClient('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refresh_token: refreshToken }),
    skipSessionLogout: true,
  });
}

/** Public. The server answers with the same message whether or not the email exists. */
export async function forgotPassword(email) {
  const trimmed = trimCredentials({ email, password: '' });
  return apiClient('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email: trimmed.email }),
    skipSessionLogout: true,
  });
}

/** Public. Checks the emailed 6-digit code and returns a single-use verification token. */
export async function verifyForgotPassword(email, otp) {
  const trimmed = trimCredentials({ email, password: '' });
  return apiClient('/auth/forgot-password/verify', {
    method: 'POST',
    body: JSON.stringify({
      email: trimmed.email,
      otp: String(otp || '').trim(),
    }),
    skipSessionLogout: true,
  });
}

/** Public. Sets a new password with the verification token from the OTP step. */
export async function confirmForgotPassword({ verificationToken, password, confirmPassword }) {
  return apiClient('/auth/forgot-password/confirm', {
    method: 'POST',
    body: JSON.stringify({
      verification_token: verificationToken,
      password,
      confirm_password: confirmPassword,
    }),
    skipSessionLogout: true,
  });
}

/**
 * Signed-in user changes their own password.
 * A wrong current password is a 401 and must not end the hospital session.
 * The token stays in the existing request header and is never rewritten here.
 */
export async function changePassword({ currentPassword, newPassword }) {
  return apiClient('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    }),
    skipSessionLogout: true,
  });
}
