/**
 * FinScope search utilities.
 */

/**
 * Escapes characters that have special meaning in regular expressions.
 * Used for safe user-input regex searches (e.g. description search in MongoDB).
 *
 * @param {string} string - Raw user input string.
 * @returns {string} Escaped string safe for regular expression patterns.
 */
export function escapeRegex(string) {
  if (typeof string !== 'string') return '';
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
