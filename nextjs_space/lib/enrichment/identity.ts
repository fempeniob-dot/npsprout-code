/**
 * Who are we looking for? A referral contact is either a person ("Dr. Ana Ruiz,
 * MD" at a practice) or a practice ("Riverside Family Medicine"). This builds
 * the search subject and, for free, looks the contact up in the NPI Registry so
 * the registry phone/address can serve as location evidence. A registry match is
 * only accepted when the location agrees (same ZIP, phone or city) — never on
 * name alone.
 */
import { nameTokens, normalizeAddress, normalizePhone, splitAddress } from '@/lib/listings/nap';

const ORG_WORDS = /\b(clinic|center|centre|group|health|medical|medicine|associates|practice|pllc|llc|inc|pc|care|services|counseling|therapy|wellness|hospital|pediatrics|family|partners|institute|physicians|specialists|urgent|primary|behavioral|obgyn|women'?s|healthcare|system|network|office)\b/i;
const ORG_STOP = new Set(['the', 'and', 'of', 'for', 'at', 'llc', 'pllc', 'inc', 'pc', 'pa', 'md', 'group', 'practice', 'associates', 'clinic', 'center', 'centre', 'medical', 'health', 'healthcare', 'care', 'services', 'office', 'of']);

export interface ContactForIdentity {
  name: string;
  practiceName?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  address?: string | null;
  phone?: string | null;
  npi?: string | null;
  specialty?: string | null;
  practiceType?: string | null;
}

export interface Subject {
  personName: string | null;
  personTokens: string[];
  first: string | null;
  last: string | null;
  orgName: string | null;
  /** All meaningful org tokens ("riverside", "family", "medicine"). */
  orgTokens: string[];
  /** Distinctive org tokens (generic words like "clinic" removed). */
  orgKeyTokens: string[];
  city: string | null;
  state: string | null;
  zip: string | null;
  phone: string | null;
}

export function looksLikeOrg(name: string): boolean {
  return ORG_WORDS.test(name) || nameTokens(name).length > 4;
}

function orgTokenList(name: string): string[] {
  return name.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9\s'-]/g, ' ').split(/\s+/).map((t) => t.replace(/'s$/, '').replace(/^-+|-+$/g, '')).filter((t) => t.length > 2 && t !== 'the' && t !== 'and');
}

export function buildSubject(c: ContactForIdentity): Subject {
  const nameIsOrg = looksLikeOrg(c.name || '');
  const personName = !nameIsOrg && c.name?.trim() ? c.name.trim() : null;
  const personTokens = personName ? nameTokens(personName) : [];
  const orgName = c.practiceName?.trim() || (nameIsOrg ? c.name.trim() : null);
  const orgTokens = orgName ? orgTokenList(orgName) : [];
  const split = splitAddress(c.address);
  return {
    personName,
    personTokens,
    first: personTokens.length >= 2 ? personTokens[0] : null,
    last: personTokens.length ? personTokens[personTokens.length - 1] : null,
    orgName,
    orgTokens,
    orgKeyTokens: orgTokens.filter((t) => !ORG_STOP.has(t) && !ORG_WORDS.test(t)),
    city: c.city?.trim() || split.city || null,
    state: (c.state?.trim() || split.state || '').toUpperCase() || null,
    zip: (c.zipCode || split.zip || '').slice(0, 5) || null,
    phone: normalizePhone(c.phone),
  };
}

export interface NpiMatch {
  npi: string;
  name: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  taxonomy: string | null;
  confidence: 'high' | 'medium';
  url: string;
}

const NPI_API = 'https://npiregistry.cms.hhs.gov/api/';

async function npiQuery(params: Record<string, string>): Promise<any[]> {
  const qs = new URLSearchParams({ version: '2.1', limit: '20', ...params });
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetch(`${NPI_API}?${qs}`, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.results) ? data.results : [];
  } catch {
    return [];
  } finally {
    clearTimeout(t);
  }
}

function toMatch(r: any, confidence: NpiMatch['confidence']): NpiMatch {
  const loc = (r.addresses || []).find((a: any) => a.address_purpose === 'LOCATION') || (r.addresses || [])[0] || {};
  const zip = String(loc.postal_code || '').slice(0, 5) || null;
  const street = [loc.address_1, loc.address_2].filter(Boolean).join(' ');
  const tax = (r.taxonomies || []).find((x: any) => x.primary) || (r.taxonomies || [])[0];
  const b = r.basic || {};
  const name = b.organization_name || [b.first_name, b.last_name].filter(Boolean).join(' ') + (b.credential ? `, ${b.credential}` : '');
  return {
    npi: String(r.number),
    name: String(name || '').trim(),
    phone: normalizePhone(loc.telephone_number),
    address: street ? `${street}, ${loc.city || ''}, ${loc.state || ''} ${zip || ''}`.replace(/\s+,/g, ',').trim() : null,
    city: loc.city || null,
    state: loc.state || null,
    zip,
    taxonomy: tax?.desc || null,
    confidence,
    url: `https://npiregistry.cms.hhs.gov/provider-view/${r.number}`,
  };
}

function locationAgrees(m: NpiMatch, s: Subject): 'strong' | 'city' | null {
  if ((s.zip && m.zip === s.zip) || (s.phone && m.phone === s.phone)) return 'strong';
  if (s.city && m.city && m.city.toLowerCase() === s.city.toLowerCase()) return 'city';
  return null;
}

/** Free NPI Registry lookup. Returns null unless exactly one location-consistent record is found. */
export async function lookupNpi(c: ContactForIdentity, s: Subject): Promise<NpiMatch | null> {
  const npi = c.npi?.replace(/\D/g, '');
  if (npi && npi.length === 10) {
    const rows = await npiQuery({ number: npi });
    return rows[0] ? toMatch(rows[0], 'high') : null;
  }
  if (!s.city && !s.zip && !s.phone) return null; // no location evidence → never guess
  let rows: any[] = [];
  if (s.first && s.last) {
    rows = await npiQuery({ first_name: s.first, last_name: s.last, enumeration_type: 'NPI-1', ...(s.state ? { state: s.state } : {}) });
  } else if (s.orgName && s.orgKeyTokens.length) {
    rows = await npiQuery({ organization_name: `${s.orgName.replace(/[^a-z0-9\s&'-]/gi, ' ').trim()}*`.slice(0, 60), enumeration_type: 'NPI-2', ...(s.state ? { state: s.state } : {}) });
  }
  const matches = rows.map((r) => toMatch(r, 'medium')).map((m) => ({ m, loc: locationAgrees(m, s) })).filter((x) => x.loc);
  const strong = matches.filter((x) => x.loc === 'strong');
  if (strong.length === 1) return { ...strong[0].m, confidence: 'high' };
  if (!strong.length && matches.length === 1) return { ...matches[0].m, confidence: 'medium' };
  return null;
}

/** True when the registry record's name agrees with the contact (guards a mistyped NPI). */
export function npiNameAgrees(m: NpiMatch, s: Subject): boolean {
  const name = m.name.toLowerCase();
  const has = (t: string) => new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(name);
  if (s.last && has(s.last)) return true;
  return s.orgKeyTokens.length > 0 && s.orgKeyTokens.every(has);
}

// ── Who works at a practice? (free NPI Registry, individual providers at the same street address) ──

export type PersonRole = 'doctor' | 'nurse_practitioner' | 'physician_assistant' | 'therapist' | 'other';
export const PERSON_ROLE_LABEL: Record<PersonRole, string> = {
  doctor: 'Doctor', nurse_practitioner: 'Nurse practitioner', physician_assistant: 'Physician assistant', therapist: 'Therapist', other: 'Other staff',
};
const ROLE_RANK: Record<PersonRole, number> = { doctor: 0, nurse_practitioner: 1, physician_assistant: 2, therapist: 3, other: 4 };

export interface PracticePerson {
  npi: string;
  name: string;
  first: string | null;
  last: string | null;
  credential: string | null;
  taxonomy: string | null;
  role: PersonRole;
  phone: string | null;
  street: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
}

/** Role from the NPI taxonomy code (20* physicians, 363L NPs, 363A PAs, behavioral health), else the credential. */
export function roleFromTaxonomy(code: string | null | undefined, credential: string | null | undefined): PersonRole {
  const c = (code || '').toUpperCase();
  if (c.startsWith('20')) return 'doctor';
  if (c.startsWith('363L')) return 'nurse_practitioner';
  if (c.startsWith('363A')) return 'physician_assistant';
  if (/^(101Y|103T|103G|1041|106H)/.test(c)) return 'therapist';
  const cr = (credential || '').toUpperCase().replace(/\./g, '');
  if (/\b(MD|DO)\b/.test(cr)) return 'doctor';
  if (/\b(NP|FNP|FNP-C|PMHNP|APRN|CRNP|ANP|AGNP|DNP)\b/.test(cr)) return 'nurse_practitioner';
  if (/\bPA(-C)?\b/.test(cr)) return 'physician_assistant';
  if (/\b(LCSW|LPC|LMFT|LMHC|PSYD|PHD)\b/.test(cr)) return 'therapist';
  return 'other';
}

const UNIT = new Set(['ste', 'bldg', 'fl', 'rm']);
const DIRS = new Set(['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']);
const SUFFIX = new Set(['st', 'ave', 'blvd', 'rd', 'dr', 'ln', 'ct', 'pl', 'pkwy', 'hwy', 'cir', 'ter', 'trl', 'way', 'sq']);
const ORDINAL: Record<string, string> = { first: '1st', second: '2nd', third: '3rd', fourth: '4th', fifth: '5th', sixth: '6th', seventh: '7th', eighth: '8th', ninth: '9th', tenth: '10th' };

/** "3828 South 1st Street, Suite 200" → { num: '3828', words: ['1st'] } (unit, direction and suffix dropped). */
export function streetKey(line: string | null | undefined): { num: string; words: string[] } | null {
  const t = normalizeAddress(line).split(' ').filter(Boolean).map((w) => ORDINAL[w] || w);
  const cut = t.findIndex((w) => UNIT.has(w));
  const core = cut >= 0 ? t.slice(0, cut) : t;
  if (!core.length || !/^\d+[a-z]?$/.test(core[0])) return null;
  return { num: core[0], words: core.slice(1).filter((w) => !DIRS.has(w) && !SUFFIX.has(w)) };
}

/** "8920 Wilshire Blvd Ste 310" / "#310" → "310"; null when no suite/unit is given. */
export function unitOf(line: string | null | undefined): string | null {
  const m = String(line || '').match(/(?:#|\b(?:ste|suite|unit|rm|room|bldg|building|fl|floor)\b\.?)\s*#?\s*([a-z0-9-]+)/i);
  return m ? m[1].toLowerCase().replace(/^0+(?=\d)/, '') : null;
}

export function sameStreet(a: ReturnType<typeof streetKey>, b: ReturnType<typeof streetKey>): boolean {
  if (!a || !b || a.num !== b.num || !a.words.length || !b.words.length) return false;
  return a.words.some((w) => b.words.includes(w));
}

const PRIMARY_TAXONOMIES = ['Family', 'Internal Medicine', 'Pediatrics', 'Nurse Practitioner', 'Physician Assistant', 'Obstetrics', 'Psychiatry'];
const BEHAVIORAL_TAXONOMIES = ['Counselor', 'Social Worker', 'Psycholog', 'Marriage', 'Psychiatry', 'Nurse Practitioner'];

export function practiceFocus(text: string): 'primary' | 'behavioral' | 'all' {
  const t = text.toLowerCase();
  if (/therap|counsel|behavior|mental|psycholog|social work|marriage/.test(t)) return 'behavioral';
  if (/primary|family|internal|pediatric|medical|medicine|clinic|ob\/?gyn|obstetric|women|urgent/.test(t)) return 'primary';
  return 'all';
}

const titleCase = (s: string) => s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());

/** Individual providers whose practice location is the same street address + ZIP. Doctors and NPs first. */
export async function findPeopleAtAddress(street: string, zip: string, focus: 'primary' | 'behavioral' | 'all'): Promise<{ people: PracticePerson[]; total: number }> {
  const target = streetKey(street);
  const zip5 = zip.slice(0, 5);
  if (!target || !/^\d{5}$/.test(zip5)) return { people: [], total: 0 };
  const taxonomies = focus === 'primary' ? PRIMARY_TAXONOMIES : focus === 'behavioral' ? BEHAVIORAL_TAXONOMIES : [...new Set([...PRIMARY_TAXONOMIES, ...BEHAVIORAL_TAXONOMIES])];
  const base = { postal_code: zip5, address_purpose: 'LOCATION', enumeration_type: 'NPI-1', limit: '200' };
  const pages = await Promise.all(taxonomies.map(async (taxonomy_description) => {
    const first = await npiQuery({ ...base, taxonomy_description });
    return first.length === 200 ? [...first, ...(await npiQuery({ ...base, taxonomy_description, skip: '200' }))] : first;
  }));
  const byNpi = new Map<string, PracticePerson>();
  for (const r of pages.flat()) {
    const npi = String(r?.number || '');
    if (!npi || byNpi.has(npi)) continue;
    const loc = (r.addresses || []).find((a: any) => a.address_purpose === 'LOCATION');
    if (!loc || String(loc.postal_code || '').slice(0, 5) !== zip5 || !sameStreet(streetKey(loc.address_1), target)) continue;
    const b = r.basic || {};
    const tax = (r.taxonomies || []).find((x: any) => x.primary) || (r.taxonomies || [])[0];
    const first = b.first_name ? titleCase(String(b.first_name)) : null;
    const last = b.last_name ? titleCase(String(b.last_name)) : null;
    const credential = b.credential ? String(b.credential).replace(/\s+/g, ' ').trim() : null;
    byNpi.set(npi, {
      npi,
      name: [first, last].filter(Boolean).join(' ') + (credential ? `, ${credential}` : ''),
      first, last, credential,
      taxonomy: tax?.desc || null,
      role: roleFromTaxonomy(tax?.code, credential),
      phone: normalizePhone(loc.telephone_number),
      street: [loc.address_1, loc.address_2].filter(Boolean).map((x: string) => titleCase(x)).join(' ') || null,
      city: loc.city ? titleCase(String(loc.city)) : null,
      state: loc.state || null,
      zip: zip5,
    });
  }
  let people = [...byNpi.values()];
  // Medical buildings hold many practices: when the contact gives a suite and providers share it, keep only that suite.
  const unit = unitOf(street);
  if (unit) {
    const sameSuite = people.filter((p) => unitOf(p.street) === unit);
    if (sameSuite.length) people = sameSuite;
  }
  people.sort((a, b) => ROLE_RANK[a.role] - ROLE_RANK[b.role] || (a.last || '').localeCompare(b.last || ''));
  return { people: people.slice(0, 30), total: people.length };
}
