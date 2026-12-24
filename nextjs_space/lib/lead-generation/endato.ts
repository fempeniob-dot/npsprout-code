/**
 * Endato (EnformionGO) Contact Enrich adapter — admin lead-gen only.
 *
 * People-search data for individual NPs (NPI-1): a connected mobile, a personal
 * email and the most recent mailing address. Ported from the Prospector spec
 * (Stage 7, "the workhorse"): two passes (city+state, then state only), a strict
 * same-person check on first/last name tokens, best-record selection, a paced
 * limiter (1 request / 1.8 s) and backoff on 429. Results never reach the shared
 * member Lead Pool; they live on LeadGenProspect.enrichment.endato only.
 *
 * No-op (configured() === false) until ENDATO_AP_NAME and ENDATO_AP_PASSWORD exist.
 */

export const ENDATO_COST_PER_ATTEMPT_USD = 0.25; // vendor estimate from the spec; charged per lead attempt
export const ENDATO_NO_MATCH_RETRY_DAYS = 90;

const ENDPOINT = 'https://devapi.endato.com/Contact/Enrich';
const PACE_MS = 1800;
const TIMEOUT_MS = 10_000;

export type EndatoInput = { name: string; city: string; state: string };
export type EndatoMatch = {
  mobile: string | null;
  email: string | null;
  emailValidated: boolean;
  address: string | null;
  identityScore: number | null;
  pass: 'city' | 'state';
};
export type EndatoResult =
  | { status: 'matched'; match: EndatoMatch }
  | { status: 'no_match' }
  | { status: 'error'; retryable: boolean; reason: string }
  | { status: 'skipped'; reason: string };

export function endatoConfigured(): boolean {
  return !!(process.env.ENDATO_AP_NAME && process.env.ENDATO_AP_PASSWORD);
}

/** "Smith, Jane A., PMHNP-BC" / "JANE A SMITH NP" → { first: 'jane', last: 'smith' } */
export function splitPersonName(raw: string): { first: string; last: string } | null {
  let s = raw.replace(/\b(PMHNP|FNP|AGNP|NP|APRN|CRNP|ARNP|CNP|DNP|PhD|MSN|BSN|RN|BC|CNS|PA|MD|DO|LLC|PLLC|PC|INC)\b\.?(-?BC)?/gi, ' ')
    .replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  // "LAST FIRST MIDDLE" registry order is handled by the caller passing display order; here assume "First [Middle] Last".
  const parts = s.split(' ').filter(Boolean);
  if (parts.length < 2) return null;
  return { first: parts[0].toLowerCase(), last: parts[parts.length - 1].toLowerCase() };
}

const token = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z]/g, '');

/** Vendor first AND last token must equal ours (spec 5.1). */
export function samePerson(ours: { first: string; last: string }, theirs: { first?: unknown; last?: unknown }): boolean {
  return token(theirs.first) === token(ours.first) && token(theirs.last) === token(ours.last);
}

type Person = {
  name?: { firstName?: string; lastName?: string };
  identityScore?: number;
  phones?: Array<{ number?: string; type?: string; isConnected?: boolean }>;
  emails?: Array<{ email?: string; isValidated?: boolean; isBusiness?: boolean }>;
  addresses?: Array<{ fullAddress?: string; street?: string; unit?: string; city?: string; state?: string; zip?: string; lastReportedDate?: string }>;
};

function pick(person: Person, pass: 'city' | 'state'): EndatoMatch {
  const phones = person.phones ?? [];
  const mobile = phones.find(p => p.isConnected && /mobile|wireless/i.test(p.type ?? '')) ?? phones.find(p => /mobile|wireless/i.test(p.type ?? '')) ?? phones.find(p => p.isConnected) ?? null;
  const emails = person.emails ?? [];
  const email = emails.find(e => e.isValidated && !e.isBusiness) ?? emails.find(e => !e.isBusiness) ?? emails[0] ?? null;
  const addresses = [...(person.addresses ?? [])].sort((a, b) => Date.parse(b.lastReportedDate ?? '') - Date.parse(a.lastReportedDate ?? ''));
  const a = addresses[0];
  const address = a ? (a.fullAddress || [a.street, a.unit, a.city, a.state, a.zip].filter(Boolean).join(', ')) || null : null;
  const digits = (mobile?.number ?? '').replace(/\D/g, '');
  return {
    mobile: digits.length === 10 ? `+1${digits}` : digits.length === 11 && digits.startsWith('1') ? `+${digits}` : mobile?.number ?? null,
    email: email?.email?.toLowerCase().trim() || null,
    emailValidated: !!email?.isValidated,
    address,
    identityScore: typeof person.identityScore === 'number' ? person.identityScore : null,
    pass,
  };
}

let lastCallAt = 0;
async function pace() {
  const wait = lastCallAt + PACE_MS - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastCallAt = Date.now();
}

async function callOnce(body: Record<string, unknown>, fetchImpl: typeof fetch): Promise<{ ok: true; persons: Person[] } | { ok: false; status: number; reason: string }> {
  await pace();
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'galaxy-ap-name': process.env.ENDATO_AP_NAME ?? '',
        'galaxy-ap-password': process.env.ENDATO_AP_PASSWORD ?? '',
        'galaxy-search-type': 'DevAPIContactEnrich',
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) return { ok: false, status: res.status, reason: `HTTP ${res.status}` };
    const data = (await res.json().catch(() => ({}))) as { person?: Person; persons?: Person[] };
    const persons = data.persons ?? (data.person ? [data.person] : []);
    return { ok: true, persons };
  } catch (e) {
    return { ok: false, status: 0, reason: e instanceof Error && e.name === 'AbortError' ? 'timeout' : 'network' };
  } finally { clearTimeout(t); }
}

/** One lead → best record. Retries 429 once with backoff; other errors are reported, not retried. */
export async function endatoEnrich(input: EndatoInput, fetchImpl: typeof fetch = fetch): Promise<EndatoResult> {
  if (!endatoConfigured()) return { status: 'skipped', reason: 'Endato not configured' };
  const ours = splitPersonName(input.name);
  if (!ours) return { status: 'skipped', reason: 'Name has no first and last token' };
  const passes: Array<{ pass: 'city' | 'state'; line2: string }> = [];
  if (input.city && input.state) passes.push({ pass: 'city', line2: `${input.city}, ${input.state}` });
  if (input.state) passes.push({ pass: 'state', line2: input.state });
  if (!passes.length) return { status: 'skipped', reason: 'No location' };

  let hadError = false; let lastReason = '';
  for (const { pass, line2 } of passes) {
    const body = { FirstName: ours.first, LastName: ours.last, Address: { addressLine2: line2 } };
    let r = await callOnce(body, fetchImpl);
    if (!r.ok && r.status === 429) { await new Promise(res => setTimeout(res, 4000)); r = await callOnce(body, fetchImpl); }
    if (!r.ok) {
      if (r.status === 401 || r.status === 403) return { status: 'error', retryable: false, reason: 'Endato rejected the credentials' };
      hadError = true; lastReason = r.reason; continue;
    }
    const person = r.persons.find(p => samePerson(ours, { first: p.name?.firstName, last: p.name?.lastName }));
    if (person) return { status: 'matched', match: pick(person, pass) };
  }
  return hadError ? { status: 'error', retryable: true, reason: lastReason || 'vendor error' } : { status: 'no_match' };
}
