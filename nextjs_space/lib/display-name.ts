/**
 * Resolve a safe, human-friendly first name for greetings.
 *
 * Guarantees we NEVER render a raw email address as the user's name.
 * The dashboard session sometimes carries the email in `name` (e.g. when a
 * user signed up without a display name), and a naive `name.split(' ')[0]`
 * would print the whole email in the biggest type on the page. This guard
 * strips that case and falls back gracefully.
 *
 * @param raw - the candidate name (typically session.user.name)
 * @param fallback - what to show when there is no usable name (default "there")
 */
export function getDisplayName(raw?: string | null, fallback = 'there'): string {
  if (!raw) return fallback;
  const value = raw.trim();
  if (!value) return fallback;
  // Never show an email address as a name.
  if (value.includes('@')) return fallback;
  const tokens = value.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return fallback;
  const norm = (t: string) => t.toLowerCase().replace(/\.$/, '');
  // "Dr. Jane Doe" → "Dr. Doe" (a bare "Dr." greeting reads like a bug).
  if (norm(tokens[0]) === 'dr') {
    const last = tokens.length > 1 ? tokens[tokens.length - 1] : '';
    return last ? `Dr. ${last}` : fallback;
  }
  // Skip other honorifics so "Ms. Jane Doe" greets as "Jane".
  const honorifics = new Set(['mr', 'mrs', 'ms', 'mx', 'prof', 'miss']);
  const firstReal = tokens.find((t) => !honorifics.has(norm(t)));
  return firstReal || fallback;
}
