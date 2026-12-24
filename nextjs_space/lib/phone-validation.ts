/** Shared rules for optional practice contact numbers (client and server). */
export const PHONE_CHARACTERS_MESSAGE = 'Use digits, spaces, parentheses or hyphens, with an optional leading +.';
export const PHONE_NUMBER_MESSAGE = 'Enter a 10-digit US number (optional leading 1), or an international number starting with +.';

export function hasPhoneCharacters(value: string): boolean {
  return /^\+?[0-9().\- ]*$/.test(value.trim());
}

export function phoneValidationError(value: unknown): string | null {
  if (value == null || value === '') return null; // Optional; never make a blank number required.
  if (typeof value !== 'string') return PHONE_NUMBER_MESSAGE;
  const text = value.trim();
  if (!text) return null;
  if (!hasPhoneCharacters(text)) return PHONE_CHARACTERS_MESSAGE;
  const digits = text.replace(/\D/g, '');
  const parentheses = text.match(/[()]/g)?.join('') || '';
  if (parentheses && parentheses !== '()') return PHONE_NUMBER_MESSAGE;
  const validLength = text.startsWith('+')
    ? digits.length >= 8 && digits.length <= 15
    : digits.length === 10 || (digits.length === 11 && digits.startsWith('1'));
  return validLength ? null : PHONE_NUMBER_MESSAGE;
}
