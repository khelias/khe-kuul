// Numbers as letters and digits, for links. Sent links depend on this order: it never changes.

export const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const BASE = BigInt(DIGITS.length);

/** Empty for nought. */
export function toDigits(n: bigint): string {
  let text = '';
  for (; n > 0n; n /= BASE) text = (DIGITS[Number(n % BASE)] ?? '') + text;
  return text;
}

/** The number again, from a text that holds nothing but letters and digits. */
export function fromDigits(text: string): bigint {
  let n = 0n;
  for (const digit of text) n = n * BASE + BigInt(DIGITS.indexOf(digit));
  return n;
}
