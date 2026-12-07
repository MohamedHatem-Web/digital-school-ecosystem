/**
 * Formats an Arabic count with proper singular / dual / plural grammar.
 * @param {number} count
 * @param {{ zero?: string, one: string, two: string, few: string, many: string }} forms
 * @returns {string}
 */
export function formatArabicCount(count, forms) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n === 0) return forms.zero || `0 ${forms.many || forms.few}`;
  if (n === 1) return `1 ${forms.one}`;
  if (n === 2) return `2 ${forms.two}`;
  const mod100 = n % 100;
  if (mod100 >= 3 && mod100 <= 10) return `${n} ${forms.few}`;
  return `${n} ${forms.many || forms.one}`;
}
