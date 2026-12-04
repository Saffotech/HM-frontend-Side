export const PROFILE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PROFILE_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const PROFILE_PHOTO_ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';

const PROFILE_PHOTO_NAME = /\.(jpe?g|png|webp)$/i;

/**
 * Shared profile-photo check. Returns the existing toast string, or null when the file is allowed.
 * Callers keep their own upload requests and permission messages.
 */
export function rejectProfilePhoto(file, options = {}) {
  const {
    allowNameFallback = true,
    typeMessage = 'Use a JPG, PNG, or WebP image',
    sizeMessage = 'Image must be 5 MB or smaller',
  } = options;
  if (!file) return null;
  const typeMatches = PROFILE_PHOTO_MIME_TYPES.includes(file.type);
  const nameMatches = allowNameFallback && PROFILE_PHOTO_NAME.test(file.name || '');
  if (!typeMatches && !nameMatches) return typeMessage;
  if (file.size > PROFILE_PHOTO_MAX_BYTES) return sizeMessage;
  return null;
}
