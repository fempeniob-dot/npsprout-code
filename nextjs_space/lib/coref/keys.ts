/**
 * Coreference keys (plan §3.2). Pure — no database access.
 *
 *   strong (40): npi, place_id, cid, pt_id, exact email, phone (unless shared/directory)
 *   medium (25): own website domain, street number + street words + ZIP5, shared phone
 *   weak   (10): compatible names — scored, never stored, never enough on its own
 *
 * Merge = score ≥ 50 AND (≥ 1 strong OR ≥ 2 medium) AND compatible names, unless the
 * two rows share a source id (npi/place_id/cid/pt_id). Different NPIs never merge.
 */
import { classifyUrl } from '@/lib/enrichment/classify-url';
import { inferPhoneSources } from '@/lib/enrichment/confidence';
import { looksLikeOrg, streetKey } from '@/lib/enrichment/identity';
import { emailEvidence } from '@/lib/lead-generation/core';
import { nameTokens, normalizePhone } from '@/lib/listings/nap';

export type KeyKind = 'npi' | 'place_id' | 'cid' | 'pt_id' | 'phone' | 'email' | 'domain' | 'street_zip';
export type Strength = 'strong' | 'medium' | 'weak';
export const STRENGTH_SCORE: Record<Strength, number> = { strong: 40, medium: 25, weak: 10 };
export const SOURCE_ID_KINDS = new Set<KeyKind>(['npi', 'place_id', 'cid', 'pt_id']);
/** A phone seen on more than this many pool rows is a switchboard / shared front desk. */
export const SHARED_PHONE_MIN = 6;

export interface IdentityKey { kind: KeyKind; value: string; strength: Strength }

/** The pool-row fields coreference reads. */
export interface CorefRow {
  id: string;
  key: string;
  npi: string | null;
  placeId: string | null;
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  website: string | null;
  emails: unknown;
  enrichment: unknown;
  sources: string[];
  canonicalId: string | null;
  worksAtId: string | null;
  createdAt: Date;
}

export const FREEMAIL = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'aol.com', 'icloud.com', 'me.com', 'mac.com', 'msn.com', 'live.com',
  'comcast.net', 'att.net', 'sbcglobal.net', 'verizon.net', 'bellsouth.net', 'cox.net', 'charter.net', 'protonmail.com', 'proton.me', 'ymail.com', 'mail.com', 'gmx.com',
]);

export const asRecord = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
export const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Host without "www.", or null. */
export function hostOf(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const host = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname.toLowerCase().replace(/^www\./, '');
    return host.includes('.') ? host : null;
  } catch {
    return null;
  }
}

/** The provider's own site domain — never a directory, social page or freemail host. */
export function ownDomain(website: string | null | undefined): string | null {
  if (!website) return null;
  const url = /^https?:\/\//i.test(website) ? website : `https://${website}`;
  if (classifyUrl(url) !== 'candidate') return null;
  const host = hostOf(url);
  return host && !FREEMAIL.has(host) ? host : null;
}

export function streetZipKey(address: string, zip: string): string | null {
  const sk = streetKey(address);
  const zip5 = (zip || '').replace(/\D/g, '').slice(0, 5);
  if (!sk || !sk.words.length || zip5.length !== 5) return null;
  return `${sk.num} ${sk.words.join(' ')}|${zip5}`;
}

/** Phone sources stored on the row (enrichment.phoneSources), else inferred from row sources. */
export function rowPhoneSources(row: Pick<CorefRow, 'phone' | 'enrichment' | 'sources'>): string[] {
  const stored = strList(asRecord(row.enrichment).phoneSources);
  return inferPhoneSources({ emails: [], phone: row.phone, phoneSources: stored, sources: row.sources });
}

/** Psychology Today numbers are often call-tracking/forwarding lines: evidence, never an identity. */
export const isDirectoryPhone = (sources: string[]) => sources.length > 0 && sources.every((s) => s === 'apify');

/** NPI-1 style individual (an NPI row whose name doesn't read like an organisation). */
export const isPerson = (row: Pick<CorefRow, 'npi' | 'name'>) => Boolean(row.npi) && !looksLikeOrg(row.name);

const GENERIC = new Set([
  'health', 'healthcare', 'medical', 'medicine', 'clinic', 'clinics', 'center', 'centre', 'centers', 'family', 'care', 'services', 'service', 'group', 'associates',
  'practice', 'wellness', 'behavioral', 'mental', 'psychiatry', 'psychiatric', 'counseling', 'therapy', 'therapies', 'primary', 'urgent', 'pediatrics', 'pediatric',
  'llc', 'pllc', 'inc', 'pc', 'pa', 'ltd', 'corp', 'co', 'the', 'of', 'and', 'at', 'for', 'dba', 'office', 'offices', 'partners', 'institute', 'solutions', 'integrative',
  'womens', 'women', 'mens', 'internal', 'specialists', 'specialty', 'hospital', 'system', 'network', 'community', 'llp', 'lp', 'nursing', 'home',
]);

const distinctive = (name: string) => nameTokens(name).filter((t) => t.length >= 3 && !GENERIC.has(t));

/**
 * Could these names describe the same practice/provider? Person vs organisation needs the
 * person's surname inside the organisation's name; two organisations need a shared
 * distinctive word. Two different people are never compatible (their NPIs differ).
 */
export function namesCompatible(a: { name: string; person: boolean }, b: { name: string; person: boolean }): boolean {
  if (a.person && b.person) return false;
  if (a.person || b.person) {
    const person = a.person ? a : b;
    const org = a.person ? b : a;
    const t = nameTokens(person.name);
    const last = t[t.length - 1];
    return Boolean(last && last.length >= 3 && nameTokens(org.name).includes(last));
  }
  const ta = distinctive(a.name);
  const tb = new Set(distinctive(b.name));
  return ta.some((t) => tb.has(t));
}

/** Every identifying key of a pool row. `sharedPhones` = E.164 numbers seen on many rows. */
export function identityKeysFor(row: CorefRow, sharedPhones: Set<string>): IdentityKey[] {
  const keys: IdentityKey[] = [];
  const add = (kind: KeyKind, value: string | null | undefined, strength: Strength) => {
    if (value && !keys.some((k) => k.kind === kind && k.value === value)) keys.push({ kind, value, strength });
  };
  add('npi', row.npi, 'strong');
  add('place_id', row.placeId, 'strong');
  if (row.key.startsWith('cid:')) add('cid', row.key.slice(4), 'strong');
  if (row.key.startsWith('pt:')) add('pt_id', row.key.slice(3), 'strong');
  const phone = normalizePhone(row.phone);
  if (phone && !isDirectoryPhone(rowPhoneSources(row))) add('phone', phone, sharedPhones.has(phone) ? 'medium' : 'strong');
  for (const e of emailEvidence(row.emails)) {
    if (e.status === 'invalid' || e.status === 'suppressed') continue;
    add('email', e.email.trim().toLowerCase(), 'strong');
  }
  add('domain', ownDomain(row.website), 'medium');
  add('street_zip', streetZipKey(row.address, row.zip), 'medium');
  return keys;
}

export const keyId = (k: { kind: string; value: string }) => `${k.kind}|${k.value}`;
