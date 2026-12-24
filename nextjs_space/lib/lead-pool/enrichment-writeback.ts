/**
 * G1 — a member's "Find contact details" run (lib/enrichment/pipeline.ts) also feeds
 * the shared Lead Pool, so the next Discover search in that area shows what was found.
 * Update-only: the pool row must already exist (npi:<n> / place:<id>), emails are
 * unioned, and a stored phone / address / website is never overwritten.
 */
import { prisma } from '@/lib/db';
import { emailEvidence, type EmailEvidence } from '@/lib/lead-generation/core';
import { mergeEmails } from '@/lib/referrals/discover';
import { formatPhone, normalizePhone, splitAddress } from '@/lib/listings/nap';
import { recordCorefInBackground } from '@/lib/coref/resolve';

export interface PoolFinding {
  field: 'email' | 'phone' | 'website' | 'address' | 'npi';
  value: string;
  source: 'npi_registry' | 'serper' | 'website';
  sourceUrl: string | null;
  confidence: 'high' | 'medium' | 'low';
  mxValid?: boolean | null;
}

const asRecord = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Pipeline confidence → confidence.ts source (high ≈ verified site, medium ≈ site text, low ≈ web mention). */
const EMAIL_SOURCE = { high: 'website', medium: 'website_text', low: 'serper_snippet' } as const;
const phoneSource = (f: PoolFinding) => (f.source === 'npi_registry' ? 'npi' : f.source === 'website' ? (f.confidence === 'low' ? 'website_text' : 'website') : 'serper_snippet');

export function poolKeysFor(c: { npi?: string | null; placeId?: string | null }, npi?: string | null): string[] {
  return [...new Set([npi, c.npi].filter(Boolean).map((n) => `npi:${n}`).concat(c.placeId ? [`place:${c.placeId}`] : []))];
}

export async function writeEnrichmentToPool(keys: string[], found: PoolFinding[], website: string | null): Promise<number> {
  if (!keys.length || (!found.length && !website)) return 0;
  const rows = await prisma.leadPoolEntry.findMany({
    where: { key: { in: keys } },
    select: { key: true, emails: true, phone: true, address: true, website: true, enrichment: true },
  });
  const emails: EmailEvidence[] = found
    .filter((f) => f.field === 'email')
    .map((f) => ({
      email: f.value.toLowerCase(), sourceUrl: f.sourceUrl ?? '', status: f.mxValid === false ? 'invalid' : 'unchecked',
      checkedAt: null, reason: f.mxValid === false ? 'domain does not accept mail' : null, sources: [EMAIL_SOURCE[f.confidence]],
    }));
  const phones = found.filter((f) => f.field === 'phone' && normalizePhone(f.value));
  const fullAddress = found.find((f) => f.field === 'address' && f.confidence !== 'low')?.value ?? '';
  const address = fullAddress ? splitAddress(fullAddress).street || fullAddress : '';
  let n = 0;
  for (const row of rows) {
    const extra = asRecord(row.enrichment);
    let phone = row.phone;
    let phoneSources = strList(extra.phoneSources);
    let altPhones = strList(extra.altPhones);
    // Where each alternate was seen; also keeps numbers past the 4-alternate display cap (graph facts read it).
    const altPhoneSources: Record<string, string[]> = Object.fromEntries(Object.entries(asRecord(extra.altPhoneSources)).map(([k, v]) => [k, strList(v)]));
    for (const f of phones) {
      const e164 = normalizePhone(f.value) as string;
      const src = phoneSource(f);
      if (!normalizePhone(phone)) { phone = formatPhone(e164); phoneSources = [src]; }
      else if (normalizePhone(phone) === e164) phoneSources = [...new Set([...phoneSources, src])];
      else {
        const alt = formatPhone(e164);
        if (!altPhones.includes(alt)) altPhones = [...altPhones, alt].slice(0, 4);
        altPhoneSources[alt] = [...new Set([...(altPhoneSources[alt] ?? []), src])];
      }
    }
    await prisma.leadPoolEntry.update({
      where: { key: row.key },
      data: {
        emails: JSON.parse(JSON.stringify(mergeEmails(emailEvidence(row.emails), emails))),
        phone,
        ...(!row.address && address ? { address } : {}),
        ...(!row.website && website ? { website } : {}),
        enrichment: JSON.parse(JSON.stringify({
          ...extra, ...(phoneSources.length ? { phoneSources } : {}), ...(altPhones.length ? { altPhones } : {}),
          ...(Object.keys(altPhoneSources).length ? { altPhoneSources } : {}),
        })),
        enrichedAt: new Date(),
      },
    });
    n++;
  }
  if (n) recordCorefInBackground(rows.map((r) => r.key));
  return n;
}
