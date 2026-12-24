import { z } from 'zod';

export const PMHNP_TAXONOMY = '363LP0808X';
export const STATES = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY AS GU MP PR VI'.split(' ');
export const SearchInput = z.object({
  state: z.string().trim().toUpperCase().refine(v => STATES.includes(v), 'Choose a valid state.'),
  city: z.string().trim().max(80).default(''),
  postalCode: z.string().trim().regex(/^\d{5}$|^$/, 'ZIP must contain five digits.').default(''),
  entityType: z.enum(['NPI-1', 'NPI-2']).default('NPI-1'),
  source: z.enum(['cms', 'ropensci', 'ruby']).default('cms'),
  skip: z.number().int().min(0).max(1000).multipleOf(200).default(0),
});
export type SearchFilters = z.infer<typeof SearchInput>;
export type RegistryLead = {
  npi: string; name: string; entityType: string; credential: string; address: string;
  city: string; state: string; postalCode: string; phone: string; taxonomy: string;
  registryUrl: string; enumeratedAt: string | null; registryUpdatedAt: string | null;
};
/** A public email worth contacting: passed a check, or its domain has a working mail route. */
export function isUsableEmail(e: Pick<EmailEvidence, 'status' | 'reason'>) {
  if (e.status === 'safe') return true;
  return e.status === 'unknown' && !!e.reason && /mail routing/i.test(e.reason) && !/could not/i.test(e.reason);
}

export type EmailEvidence = {
  email: string; sourceUrl: string; status: 'unchecked' | 'safe' | 'risky' | 'invalid' | 'unknown' | 'suppressed'; checkedAt: string | null; reason: string | null;
  /** How it appeared on the page (mailto, jsonld, text, …) — optional, newer rows only. */
  via?: string;
  /** Independent places the same address was seen (see lib/enrichment/confidence.ts). */
  sources?: string[];
  /** 0–100; ≥80 Verified, 60–79 Likely, <60 hidden from members. */
  confidence?: number;
  /** Inbox type from the identity graph: referral | billing | direct (general is omitted). */
  label?: string;
};
export type MapCandidate = { name: string; placeId: string; url: string; website: string | null; address: string; phone: string; rating: number | null; reviewCount: number | null; emails: string[]; hours: unknown };

const text = (v: unknown) => typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '';
const obj = (v: any): any => Array.isArray(v) ? v[0] ?? {} : v ?? {};
export function validNpi(value: string) {
  if (!/^\d{10}$/.test(value)) return false;
  const digits = `80840${value}`.split('').reverse().map(Number);
  return digits.reduce((sum, digit, index) => { const n = index % 2 ? digit * 2 : digit; return sum + (n > 9 ? n - 9 : n); }, 0) % 10 === 0;
}
export function normalizeRegistryRecord(raw: any, filters?: Partial<SearchFilters>): RegistryLead | null {
  if (!raw || typeof raw !== 'object') return null;
  const npi = text(raw.number ?? raw.npi);
  const basic = obj(raw.basic ?? raw);
  const type = ({ Individual: 'NPI-1', Organization: 'NPI-2' } as Record<string, string>)[raw.enumeration_type] ?? raw.enumeration_type;
  if (!validNpi(npi) || !['NPI-1', 'NPI-2'].includes(type)) return null;
  if (filters?.entityType && type !== filters.entityType) return null;
  if (basic.status && basic.status !== 'A') return null;
  if (basic.deactivation_date && (!basic.reactivation_date || basic.reactivation_date <= basic.deactivation_date)) return null;
  if (!(Array.isArray(raw.taxonomies) && raw.taxonomies.some((t: any) => t.code === PMHNP_TAXONOMY))) return null;
  const location = (Array.isArray(raw.addresses) ? raw.addresses : []).find((a: any) => a.address_purpose === 'LOCATION');
  if (!location && filters) return null;
  const address = location ?? {};
  const state = text(address.state).toUpperCase();
  const city = text(address.city);
  const zip = text(address.postal_code).slice(0, 5);
  if (filters?.state && state !== filters.state) return null;
  if (filters?.city && city.toLowerCase() !== filters.city.toLowerCase()) return null;
  if (filters?.postalCode && zip !== filters.postalCode) return null;
  const name = type === 'NPI-2' ? text(basic.organization_name) : [basic.first_name, basic.middle_name, basic.last_name].map(text).filter(Boolean).join(' ');
  if (!name) return null;
  return { npi, name, entityType: type, credential: text(basic.credential),
    address: [address.address_1, address.address_2].map(text).filter(Boolean).join(', '), city, state, postalCode: zip,
    phone: text(address.telephone_number), taxonomy: PMHNP_TAXONOMY,
    registryUrl: `https://npiregistry.cms.hhs.gov/provider-view/${npi}`,
    enumeratedAt: text(basic.enumeration_date) || null, registryUpdatedAt: text(basic.last_updated) || null };
}
export function safePublicUrl(value: unknown): string | null {
  try {
    const u = new URL(text(value));
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) return null;
    const host = u.hostname.toLowerCase();
    if (!host.includes('.') || host.includes(':') || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) || /\.(local|internal|localhost)$/.test(host)) return null;
    return u.href;
  } catch { return null; }
}
export function normalizeMapCandidate(raw: any): MapCandidate | null {
  const name = text(raw?.title ?? raw?.name);
  const url = safePublicUrl(raw?.link ?? raw?.url);
  if (!name || !url) return null;
  const host = new URL(url).hostname;
  if (!/(^|\.)google\.[a-z.]+$/.test(host) && host !== 'maps.app.goo.gl') return null;
  const numeric = (v: unknown, max: number) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) && n >= 0 && n <= max ? n : null; };
  const emails = [...new Set((Array.isArray(raw.emails) ? raw.emails : []).map((v: unknown) => text(v).toLowerCase()).filter((v: string) => z.string().email().safeParse(v).success))] as string[];
  return { name, url, placeId: text(raw.place_id ?? raw.placeId ?? raw.cid), website: safePublicUrl(raw.website), address: text(raw.address), phone: text(raw.phone),
    rating: numeric(raw.review_rating ?? raw.rating, 5), reviewCount: numeric(raw.review_count ?? raw.reviewCount, 10000000), emails: emails.slice(0, 20), hours: raw.open_hours ?? raw.hours ?? null };
}
export function salesSignals(input: { mapsCheckedAt?: Date | string | null; website?: string | null; rating?: number | null; reviewCount?: number | null }) {
  const signals: string[] = [];
  let score = 0;
  if (input.mapsCheckedAt) {
    if (!input.website) { signals.push('No website listed on Maps'); score += 40; }
    if (input.reviewCount != null && input.reviewCount < 10) { signals.push('Fewer than 10 reviews'); score += 20; }
    if (input.rating != null && input.rating > 0 && input.rating < 4) { signals.push('Rating below 4'); score += 20; }
  }
  return { signals, score };
}
export function verificationStatus(raw: any): Pick<EmailEvidence, 'status' | 'reason'> {
  if (raw?.is_reachable === 'invalid') return { status: 'invalid', reason: 'Verifier reported invalid.' };
  if (raw?.smtp?.is_catch_all || raw?.misc?.is_disposable || raw?.is_reachable === 'risky') return { status: 'risky', reason: 'Catch-all, disposable, or otherwise risky.' };
  if (raw?.is_reachable === 'safe' && raw?.smtp?.is_deliverable === true) return { status: 'safe', reason: 'Verifier reported deliverable; delivery is not guaranteed.' };
  return { status: 'unknown', reason: 'The verifier could not establish deliverability.' };
}
export function emailEvidence(value: unknown): EmailEvidence[] { return Array.isArray(value) ? value.filter((e: any) => e && typeof e.email === 'string' && typeof e.status === 'string') as EmailEvidence[] : []; }
export function csvCell(v: unknown) { let s = v == null ? '' : String(v); if (/^[\s]*[=+@-]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; }
