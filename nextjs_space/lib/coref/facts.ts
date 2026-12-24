/**
 * Contact facts (plan §3.1 LeadFact): every email / phone / website / address ever
 * observed for a pool row, with where it was seen and a 0–100 confidence. Facts are
 * never deleted — members only see ≥ 60, admins grade the rest later.
 */
import { prisma } from '@/lib/db';
import { BLOCKED_EMAIL_STATUS, emailConfidence, inferEmailSources, MEMBER_CONFIRMED, phoneConfidence } from '@/lib/enrichment/confidence';
import { emailEvidence } from '@/lib/lead-generation/core';
import { formatPhone, normalizeAddress, normalizePhone } from '@/lib/listings/nap';
import { asRecord, FREEMAIL, isDirectoryPhone, ownDomain, rowPhoneSources, strList, type CorefRow } from './keys';

export type FactField = 'email' | 'phone' | 'website' | 'address';

export interface FactInput {
  field: FactField;
  value: string;
  display: string;
  label: string;
  method: string;
  sourceUrl: string;
  sources: string[];
  confidence: number;
  verification: string;
}

/** Unknown provenance (rows saved before sources were tracked) stays visible as "Likely". */
const UNKNOWN_EMAIL_CONFIDENCE = 60;
const UNKNOWN_PHONE_CONFIDENCE = 50;
const DAY_MS = 86_400_000;

export function emailLabel(email: string): string {
  const [local = '', domain = ''] = email.toLowerCase().split('@');
  if (/^(referrals?|intake|new-?patients?|appointments?|scheduling|schedule|appt)/.test(local)) return 'referral';
  if (/^(billing|accounts?|ar|payments?|invoices?|finance)\b/.test(local)) return 'billing';
  if (FREEMAIL.has(domain)) return 'direct';
  if (/^(info|office|contact|hello|admin|front-?desk|reception|team|support|mail|general|care|clinic)\b/.test(local)) return 'general';
  return 'direct';
}

export function phoneLabel(sources: string[], shared: boolean): string {
  if (shared) return 'switchboard';
  if (isDirectoryPhone(sources)) return 'directory_forwarding';
  if (sources.some((s) => ['google', 'serper_places', 'website', 'website_text', 'serper_site', 'member'].includes(s))) return 'front_desk';
  if (sources.length && sources.every((s) => s === 'npi')) return 'registry';
  return 'general';
}

export function phoneFact(e164: string, sources: string[], shared: boolean): FactInput {
  const confidence = sources.length ? phoneConfidence(sources) : UNKNOWN_PHONE_CONFIDENCE;
  return {
    field: 'phone', value: e164, display: formatPhone(e164), label: phoneLabel(sources, shared), method: '', sourceUrl: '',
    sources, confidence: confidence || UNKNOWN_PHONE_CONFIDENCE, verification: 'unchecked',
  };
}

export function emailFact(e: { email: string; status?: string; sourceUrl?: string | null; via?: string; sources?: string[] }): FactInput | null {
  const email = e.email?.trim().toLowerCase();
  if (!email || !email.includes('@')) return null;
  const sources = inferEmailSources({ ...e, email });
  const confidence = sources.length ? emailConfidence({ ...e, email, sources }) : BLOCKED_EMAIL_STATUS.has(e.status ?? '') ? 0 : UNKNOWN_EMAIL_CONFIDENCE;
  return {
    field: 'email', value: email, display: email, label: emailLabel(email), method: e.via ?? '', sourceUrl: e.sourceUrl ?? '',
    sources, confidence, verification: e.status || 'unchecked',
  };
}

export function addressFact(street: string, city: string, state: string, zip: string, sources: string[], sourceUrl = ''): FactInput | null {
  if (!street.trim()) return null;
  const zip5 = (zip || '').replace(/\D/g, '').slice(0, 5);
  const display = [street.trim(), city.trim(), [state.trim(), zip5].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return {
    field: 'address', value: normalizeAddress(`${street} ${zip5}`), display, label: 'practice', method: '', sourceUrl,
    sources, confidence: (sources.length && phoneConfidence(sources)) || UNKNOWN_PHONE_CONFIDENCE, verification: 'unchecked',
  };
}

export function websiteFact(url: string, sources: string[]): FactInput | null {
  const domain = ownDomain(url);
  if (!domain) return null;
  return {
    field: 'website', value: domain, display: url, label: 'practice', method: '', sourceUrl: url,
    sources, confidence: (sources.length && phoneConfidence(sources)) || 65, verification: 'unchecked',
  };
}

/** All facts a pool row carries (main phone, alternates with their sources, emails, website, address). */
export function factsFor(row: CorefRow, sharedPhones: Set<string>): FactInput[] {
  const out: FactInput[] = [];
  const extra = asRecord(row.enrichment);
  for (const e of emailEvidence(row.emails)) {
    const f = emailFact(e);
    if (f) out.push(f);
  }
  const main = normalizePhone(row.phone);
  if (main) out.push(phoneFact(main, rowPhoneSources(row), sharedPhones.has(main)));
  const altSources = asRecord(extra.altPhoneSources);
  for (const alt of new Set([...strList(extra.altPhones), ...Object.keys(altSources)])) {
    const e164 = normalizePhone(alt);
    if (!e164 || e164 === main || out.some((f) => f.field === 'phone' && f.value === e164)) continue;
    out.push(phoneFact(e164, strList(altSources[alt] ?? altSources[e164]), sharedPhones.has(e164)));
  }
  const origin = row.sources.includes('google') ? ['google'] : row.sources.includes('npi') ? ['npi'] : [];
  const site = row.website ? websiteFact(row.website, row.sources.includes('google') ? ['google'] : ['website']) : null;
  if (site) out.push(site);
  const addr = addressFact(row.address, row.city, row.state, row.zip, origin);
  if (addr) out.push(addr);
  return out;
}

function recompute(field: string, verification: string, sources: string[], fallback: number): number {
  if (verification === 'rejected' || (field === 'email' && BLOCKED_EMAIL_STATUS.has(verification))) return 0;
  // Only the member-confirmed marker (no observed source): keep the stored score, which already has the bonus.
  if (!sources.some((s) => s !== MEMBER_CONFIRMED)) return fallback;
  if (field === 'email') return emailConfidence({ email: 'x', status: verification, sources });
  return phoneConfidence(sources) || fallback;
}

const SPECIFIC_LABEL = (l: string) => l !== 'general' && l !== 'practice';
/** Suppression outcomes (and values 2+ members rejected) are global and sticky: a later sighting never clears them. */
const STICKY = new Set(['bounced', 'complained', 'suppressed', 'rejected']);

/** Which verification a known fact keeps when the same value is observed again. */
function mergeVerification(prior: string, next: string, nextSources: string[]): string {
  if (STICKY.has(prior)) return prior;
  if (STICKY.has(next)) return next;
  // A guessed address that is now actually seen somewhere takes the observation's status.
  if (prior === 'inferred' && nextSources.some((s) => s !== 'inferred')) return next;
  return prior !== 'unchecked' ? prior : next;
}

/**
 * Union facts into LeadFact for many rows at once: new facts are inserted, known facts
 * gain sources (re-scored) and an observation. Returns { created, updated }.
 */
export async function upsertFacts(items: { entityId: string; facts: FactInput[] }[]): Promise<{ created: number; updated: number }> {
  const ids = [...new Set(items.filter((i) => i.facts.length).map((i) => i.entityId))];
  if (!ids.length) return { created: 0, updated: 0 };
  const existing = await prisma.leadFact.findMany({ where: { entityId: { in: ids } } });
  const byKey = new Map(existing.map((f) => [`${f.entityId}|${f.field}|${f.value}`, f]));
  const now = new Date();
  const toCreate: { entityId: string; field: string; value: string; display: string; label: string; method: string; sourceUrl: string; sources: string[]; confidence: number; verification: string; source: string }[] = [];
  let updated = 0;
  for (const { entityId, facts } of items) {
    for (const f of facts) {
      const k = `${entityId}|${f.field}|${f.value}`;
      const prior = byKey.get(k);
      if (!prior) {
        if (toCreate.some((c) => `${c.entityId}|${c.field}|${c.value}` === k)) continue;
        toCreate.push({ entityId, field: f.field, value: f.value, display: f.display, label: f.label, method: f.method, sourceUrl: f.sourceUrl, sources: f.sources, confidence: f.confidence, verification: f.verification, source: f.sources[0] ?? '' });
        continue;
      }
      const sources = [...new Set([...prior.sources, ...f.sources])];
      const verification = mergeVerification(prior.verification, f.verification, f.sources);
      const confidence = recompute(f.field, verification, sources, Math.max(prior.confidence, f.confidence));
      const label = f.label === 'switchboard' ? 'switchboard' : SPECIFIC_LABEL(prior.label) ? prior.label : f.label;
      const changed = sources.length !== prior.sources.length || confidence !== prior.confidence || label !== prior.label || verification !== prior.verification || (!prior.display && f.display);
      const stale = now.getTime() - prior.lastSeen.getTime() > DAY_MS;
      if (!changed && !stale) continue;
      await prisma.leadFact.update({
        where: { id: prior.id },
        data: {
          sources, confidence, label, verification,
          ...(!prior.display && f.display ? { display: f.display } : {}),
          ...(!prior.method && f.method ? { method: f.method } : {}),
          ...(!prior.sourceUrl && f.sourceUrl ? { sourceUrl: f.sourceUrl } : {}),
          ...(stale ? { lastSeen: now, observations: { increment: 1 } } : {}),
        },
      });
      updated++;
    }
  }
  let created = 0;
  for (let i = 0; i < toCreate.length; i += 200) {
    const r = await prisma.leadFact.createMany({ data: toCreate.slice(i, i + 200), skipDuplicates: true });
    created += r.count;
  }
  return { created, updated };
}
