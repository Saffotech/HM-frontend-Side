/**
 * Format a person's name for display.
 * "sAtYaM pAtEl" → "Satyam Patel"
 * "mary-jane o'brien" → "Mary-Jane O'Brien"
 *
 * Each word, and each part split by a hyphen, apostrophe, or initial period,
 * starts with a capital letter. Remaining letters are lowercase.
 * Leading, trailing, and repeated spaces are collapsed.
 * Email addresses are returned unchanged so this is never applied to them by mistake.
 * Null, undefined, and blank values become an empty string.
 */
const NAME_BOUNDARY = new Set([
  '-',
  '\u2010',
  '\u2011',
  "'",
  '\u2019',
  '\u2018',
  '\u02BC',
  '.',
]);

function isLetter(char) {
  return /\p{L}/u.test(char);
}

function formatNameToken(token) {
  let result = '';
  let capitalizeNext = true;

  for (const char of token) {
    if (NAME_BOUNDARY.has(char)) {
      result += char;
      capitalizeNext = true;
      continue;
    }
    if (capitalizeNext && isLetter(char)) {
      result += char.toUpperCase();
      capitalizeNext = false;
      continue;
    }
    if (isLetter(char)) {
      result += char.toLowerCase();
      continue;
    }
    result += char;
    capitalizeNext = false;
  }

  return result;
}

export function formatPersonName(value) {
  if (value == null) return '';
  const collapsed = String(value).trim().replace(/\s+/g, ' ');
  if (!collapsed) return '';
  if (collapsed.includes('@')) return collapsed;
  return collapsed.split(' ').map(formatNameToken).join(' ');
}
