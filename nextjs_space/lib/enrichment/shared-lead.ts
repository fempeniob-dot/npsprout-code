/**
 * Shared lead library (meeting decision Oct 6, 2026): every referral source is
 * enriched once from public sources and the result is reused for every member,
 * so the same lead is never searched twice. Only pipeline-found public facts are
 * stored here (registry record, verified website, emails/phones read from that
 * site, providers at the address) — never anything a member typed.
 */
import { prisma } from '@/lib/db';
import { REENRICH_AFTER_DAYS } from './config';
import { npiNameAgrees, type NpiMatch, type PracticePerson, type Subject } from './identity';

/** A complete shared record is reused this long; "Search again" may refresh it after REENRICH_AFTER_DAYS. */
export const SHARED_LEAD_FRESH_DAYS = 180;

export interface PublicFacts {
  npi: NpiMatch | null;
  website: { url: string; how: 'existing' | 'search'; ownSite: boolean; bestUrl: string; phoneMatch: boolean; location: boolean; personHits: number; orgHits: number } | null;
  emails: { email: string; via: string; url: string; mx: boolean | null }[];
  phones: { e164: string; url: string }[];
  addresses: { value: string; url: string }[];
  directories: string[];
  people: PracticePerson[];
  peopleTotal: number;
}

export const EMPTY_FACTS: PublicFacts = { npi: null, website: null, emails: [], phones: [], addresses: [], directories: [], people: [], peopleTotal: 0 };

const LEGAL = new Set(['llc', 'pllc', 'inc', 'pc', 'pa', 'ltd', 'corp', 'co', 'lp', 'llp', 'md', 'dba']);

/** Registry NPI (when its name agrees with the contact), else sorted name tokens + ZIP (or phone). */
export function sharedLeadKey(s: Subject, npi: NpiMatch | null): string | null {
  if (npi && npi.confidence === 'high' && npiNameAgrees(npi, s)) return `npi:${npi.npi}`;
  const tokens = s.personTokens.length ? s.personTokens : s.orgTokens.filter((t) => !LEGAL.has(t));
  if (!tokens.length) return null;
  const name = [...new Set(tokens)].sort().join('-');
  if (s.zip) return `name:${name}|${s.zip}`;
  if (s.phone) return `name:${name}|${s.phone}`;
  return null;
}

export async function findSharedLead(key: string, force: boolean) {
  const row = await prisma.sharedLead.findUnique({ where: { identityKey: key } });
  if (!row || row.status !== 'done') return { row, reusable: false };
  const maxDays = force ? REENRICH_AFTER_DAYS : SHARED_LEAD_FRESH_DAYS;
  return { row, reusable: Date.now() - row.enrichedAt.getTime() < maxDays * 86400000 };
}

/** A saved website only counts as public fact when the page itself names the contact AND the location. */
export function shareableFacts(facts: PublicFacts): { facts: PublicFacts; complete: boolean } {
  const w = facts.website;
  if (w && w.how === 'existing' && !(w.location && (w.personHits > 0 || w.orgHits > 0))) {
    return { facts: { ...facts, website: null, emails: [], phones: [], addresses: [] }, complete: false };
  }
  return { facts, complete: true };
}

export async function saveSharedLead(
  key: string,
  data: { name: string; npi: string | null; zip: string | null; status: 'done' | 'partial'; facts: PublicFacts; grade: number | null; searches: number; costUsd: number },
  existing: { id: string; status: string } | null,
): Promise<string> {
  // Never replace a complete record with a partial one.
  if (existing && existing.status === 'done' && data.status !== 'done') return existing.id;
  const row = await prisma.sharedLead.upsert({
    where: { identityKey: key },
    create: { identityKey: key, name: data.name, npi: data.npi, zip: data.zip, status: data.status, facts: data.facts as any, grade: data.grade, searches: data.searches, costUsd: data.costUsd, enrichedAt: new Date() },
    update: { name: data.name, npi: data.npi, zip: data.zip, status: data.status, facts: data.facts as any, grade: data.grade, searches: { increment: data.searches }, costUsd: { increment: data.costUsd }, enrichedAt: new Date() },
    select: { id: true },
  });
  return row.id;
}

export function readFacts(raw: unknown): PublicFacts {
  const f = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Partial<PublicFacts>) : {};
  return {
    npi: f.npi ?? null,
    website: f.website ?? null,
    emails: Array.isArray(f.emails) ? f.emails : [],
    phones: Array.isArray(f.phones) ? f.phones : [],
    addresses: Array.isArray(f.addresses) ? f.addresses : [],
    directories: Array.isArray(f.directories) ? f.directories : [],
    people: Array.isArray(f.people) ? f.people : [],
    peopleTotal: typeof f.peopleTotal === 'number' ? f.peopleTotal : 0,
  };
}
