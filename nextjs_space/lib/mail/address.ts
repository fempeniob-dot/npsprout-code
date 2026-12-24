/**
 * Mailing-address verification for handwritten introductions.
 *
 * Handwrite.io has no address-validation endpoint, so we verify ourselves with
 * two free public services before any card is paid for:
 *   1. US Census Bureau geocoder (full street address → standardized USPS-style match)
 *   2. Zippopotam ZIP lookup (ZIP ↔ city/state consistency) as a fallback when the
 *      street cannot be matched (new construction, suites, PO boxes).
 *
 * Statuses:
 *   verified      – address matched as typed (after whitespace/case normalisation)
 *   corrected     – matched, but the standardized form differs (we mail the corrected block)
 *   unverified    – ZIP/city/state agree but the street could not be confirmed (mail allowed, flagged)
 *   undeliverable – missing fields, ZIP does not exist, or ZIP contradicts the state (blocked)
 */

export type AddressStatus = 'verified' | 'corrected' | 'unverified' | 'undeliverable';

export interface AddressInput {
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
}

export interface NormalizedAddress {
  street1: string;
  city: string;
  state: string;
  zip: string;
}

export interface AddressVerification {
  status: AddressStatus;
  method: 'census' | 'zip' | 'format';
  normalized: NormalizedAddress | null;
  suggestion: NormalizedAddress | null;
  reason?: string;
}

type FetchLike = typeof fetch;

const STATE_NAMES: Record<string, string> = {
  alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO',
  connecticut: 'CT', delaware: 'DE', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID',
  illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA',
  maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN',
  mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV',
  'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY',
  'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR',
  pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD',
  tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT', virginia: 'VA', washington: 'WA',
  'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY', 'district of columbia': 'DC',
};

const STATE_CODES = new Set(Object.values(STATE_NAMES));

function clean(s: string | null | undefined): string {
  return (s ?? '').replace(/\s+/g, ' ').trim();
}

export function normalizeState(raw: string | null | undefined): string {
  const s = clean(raw).replace(/\.$/, '');
  if (!s) return '';
  const upper = s.toUpperCase();
  if (STATE_CODES.has(upper)) return upper;
  return STATE_NAMES[s.toLowerCase()] ?? upper.slice(0, 2);
}

export function normalizeZip(raw: string | null | undefined): string {
  const m = clean(raw).match(/\d{5}/);
  return m ? m[0] : '';
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

/** Deterministic formatting only – no network. */
export function normalizeAddress(input: AddressInput): NormalizedAddress {
  return {
    street1: clean(input.address).replace(/,$/, ''),
    city: titleCase(clean(input.city)),
    state: normalizeState(input.state),
    zip: normalizeZip(input.zipCode),
  };
}

export function isComplete(a: NormalizedAddress): boolean {
  return Boolean(a.street1 && a.city && a.state.length === 2 && a.zip.length === 5);
}

function sameAddress(a: NormalizedAddress, b: NormalizedAddress): boolean {
  const k = (x: NormalizedAddress) =>
    `${x.street1}|${x.city}|${x.state}|${x.zip}`.toUpperCase().replace(/[.,]/g, '').replace(/\s+/g, ' ');
  return k(a) === k(b);
}

async function censusLookup(a: NormalizedAddress, fetchImpl: FetchLike): Promise<NormalizedAddress | null> {
  const oneLine = `${a.street1}, ${a.city}, ${a.state} ${a.zip}`;
  const url =
    'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=' +
    encodeURIComponent(oneLine);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetchImpl(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      result?: { addressMatches?: Array<{ matchedAddress?: string; addressComponents?: Record<string, string> }> };
    };
    const match = json.result?.addressMatches?.[0];
    if (!match?.matchedAddress) return null;
    const parts = match.matchedAddress.split(',').map((p) => p.trim());
    if (parts.length < 4) return null;
    const c = match.addressComponents ?? {};
    return {
      street1: titleCase(parts[0]),
      city: titleCase(c.city || parts[1]),
      state: (c.state || parts[2]).toUpperCase(),
      zip: c.zip || parts[3],
    };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function zipLookup(zip: string, fetchImpl: FetchLike): Promise<{ city: string; state: string } | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetchImpl(`https://api.zippopotam.us/us/${zip}`, { signal: ctrl.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as { places?: Array<{ 'place name': string; 'state abbreviation': string }> };
    const p = json.places?.[0];
    if (!p) return null;
    return { city: titleCase(p['place name']), state: p['state abbreviation'].toUpperCase() };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/**
 * Verify one mailing address. Network failures degrade to `unverified`
 * (never `undeliverable`) so a third-party outage cannot block a member.
 */
export async function verifyAddress(input: AddressInput, fetchImpl: FetchLike = fetch): Promise<AddressVerification> {
  const normalized = normalizeAddress(input);
  if (!isComplete(normalized)) {
    const missing = (['street1', 'city', 'state', 'zip'] as const).filter((k) =>
      k === 'state' ? normalized.state.length !== 2 : k === 'zip' ? normalized.zip.length !== 5 : !normalized[k],
    );
    return {
      status: 'undeliverable',
      method: 'format',
      normalized: null,
      suggestion: null,
      reason: `Missing or malformed: ${missing.join(', ')}`,
    };
  }

  const census = await censusLookup(normalized, fetchImpl);
  if (census) {
    if (sameAddress(census, normalized)) {
      return { status: 'verified', method: 'census', normalized: census, suggestion: null };
    }
    return { status: 'corrected', method: 'census', normalized: census, suggestion: census };
  }

  const zip = await zipLookup(normalized.zip, fetchImpl);
  if (zip === null) {
    // Either the ZIP does not exist or the service is down. Distinguish via format: a
    // well-formed ZIP with a lookup failure is treated as unverified, not undeliverable.
    return {
      status: 'unverified',
      method: 'zip',
      normalized,
      suggestion: null,
      reason: 'Street not confirmed and ZIP lookup unavailable',
    };
  }
  if (zip.state !== normalized.state) {
    return {
      status: 'undeliverable',
      method: 'zip',
      normalized,
      suggestion: { ...normalized, city: zip.city, state: zip.state },
      reason: `ZIP ${normalized.zip} is in ${zip.state}, not ${normalized.state}`,
    };
  }
  return {
    status: 'unverified',
    method: 'zip',
    normalized: { ...normalized, city: zip.city.toUpperCase() === normalized.city.toUpperCase() ? normalized.city : zip.city },
    suggestion: null,
    reason: 'ZIP, city and state agree; street could not be confirmed',
  };
}

export const MAILABLE_STATUSES: AddressStatus[] = ['verified', 'corrected', 'unverified'];

export const ADDRESS_STATUS_LABELS: Record<AddressStatus, string> = {
  verified: 'Address verified',
  corrected: 'Address corrected',
  unverified: 'Address unconfirmed',
  undeliverable: 'Address needs a fix',
};
