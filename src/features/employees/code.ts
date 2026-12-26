import { latinDigits } from '../calendar/jalali';

/** Employee codes are stored as Latin digits; leading zeroes are preserved on import. */
export function normalizeEmployeeCode(value: string): string {
  return latinDigits(value.trim());
}

export function isNumericEmployeeCode(value: string): boolean {
  return /^[0-9]+$/.test(normalizeEmployeeCode(value));
}

function incrementDecimal(value: string): string {
  const digits = value.split('');
  let carry = 1;
  for (let i = digits.length - 1; i >= 0 && carry; i--) {
    const next = digits[i].charCodeAt(0) - 48 + carry;
    digits[i] = String.fromCharCode(48 + (next % 10));
    carry = Math.floor(next / 10);
  }
  if (carry) digits.unshift('1');
  return digits.join('');
}

/** Return max(existing numeric codes) + 1, starting at 1 when none exist. */
export function nextNumericCode(codes: Iterable<string>): string {
  let maximum: string | null = null;
  for (const code of codes) {
    const normalized = normalizeEmployeeCode(code);
    if (!/^[0-9]+$/.test(normalized)) continue;
    const canonical = normalized.replace(/^0+(?=\d)/, '');
    if (maximum === null || canonical.length > maximum.length || (canonical.length === maximum.length && canonical > maximum)) {
      maximum = canonical;
    }
  }
  return maximum === null ? '1' : incrementDecimal(maximum);
}
