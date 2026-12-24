/**
 * Casual status phrases rotated while a lead search is running, so a long
 * search never looks frozen. Picked at random, never the same one twice in a row.
 */
export const LEAD_SEARCH_PHRASES: readonly string[] = [
  'thinking…',
  'finding them…',
  'verifying found data…',
  'hmmm, are these real?',
  "I'm validating them…",
  "wait a sec, I'm collating them for you…",
  'checking licences against the NPI Registry…',
  'cross-checking with Google Maps…',
  'tossing out the duplicates…',
  'skipping anyone already in your contacts…',
  'ranking who fits your practice best…',
  'double-checking phone numbers…',
  'hunting for email addresses…',
  'still here — bigger areas take a moment…',
  'sorting the good ones to the top…',
  'almost there, tidying up the list…',
  'making sure nobody is listed twice…',
  'reading practice websites for contact details…',
  'matching specialties to partner types…',
  'nearly done, just polishing…',
];

export function nextPhrase(previous: string | null): string {
  const pool = LEAD_SEARCH_PHRASES.filter((p) => p !== previous);
  return pool[Math.floor(Math.random() * pool.length)] ?? LEAD_SEARCH_PHRASES[0];
}
