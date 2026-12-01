import { PASSWORD_MAX, PASSWORD_MIN, passwordLengthError } from './passwordReset.js';

export const INCORRECT_CURRENT_PASSWORD = /current password is incorrect/i;

export function changePasswordFieldErrors({ current, next, confirm }) {
  const errors = {};
  if (!String(current ?? '')) errors.current = 'Current password is required.';

  const lengthError = passwordLengthError(next);
  if (!String(next ?? '')) errors.next = 'New password is required.';
  else if (lengthError) errors.next = lengthError;
  else if (next === current) errors.next = 'Choose a password different from the current password.';

  if (!String(confirm ?? '')) errors.confirm = 'Confirm your new password.';
  else if (confirm !== next) errors.confirm = 'Passwords do not match.';

  return errors;
}

export function changePasswordRequirements(current, next, confirm) {
  return [
    {
      label: `Must be ${PASSWORD_MIN} to ${PASSWORD_MAX} characters long`,
      met: next.length >= PASSWORD_MIN && next.length <= PASSWORD_MAX,
    },
    {
      label: 'Must be different from your current password',
      met: Boolean(next) && next !== current,
    },
    {
      label: 'New password and confirm password must match',
      met: Boolean(confirm) && confirm === next,
    },
  ];
}
