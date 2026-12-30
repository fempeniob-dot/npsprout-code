import { hasSensitiveRequest } from './policy';
/** Same constraint for chat corrections on both existing execution adapters. */
export function interventionText(value: unknown, page?: string): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 2000) throw new Error('Enter a correction of 1–2000 characters.');
  const text = value.trim();
  if (hasSensitiveRequest(text, page)) throw new Error('Do not include patient, personal or credential information in a correction.');
  return text;
}
