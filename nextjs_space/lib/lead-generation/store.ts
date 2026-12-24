import { prisma } from '@/lib/db';
import { RegistryLead, EmailEvidence, emailEvidence } from './core';
import type { PtLead } from './apify';
import { emailHash } from '@/lib/outreach/rules';
import { writeAdminLeadsToPool } from '@/lib/lead-pool/service';

export async function saveRegistryLeads(leads: RegistryLead[], source: string) {
  for (let offset = 0; offset < leads.length; offset += 20) {
    await prisma.$transaction(leads.slice(offset, offset + 20).map(lead => prisma.leadGenProspect.upsert({ where: { npi: lead.npi },
      create: { ...lead, registrySource: source }, update: { ...lead, registrySource: source, registrySeenAt: new Date() } })));
  }
  // Mirror into the shared Lead Pool so members reuse these without re-querying the registry.
  await writeAdminLeadsToPool(
    leads.map((l) => ({ key: `npi:${l.npi}`, npi: l.npi, name: l.name, entityType: l.entityType, credential: l.credential, taxonomy: l.taxonomy, address: l.address, city: l.city, state: l.state, zip: l.postalCode, phone: l.phone })),
    'npi',
  ).catch((e) => console.error('[lead-pool] registry mirror failed', e instanceof Error ? e.message : e));
  return leads.length;
}

// Union existing and freshly scraped emails, keeping any prior verification evidence.
function mergeEvidence(existing: EmailEvidence[], incoming: EmailEvidence[]): EmailEvidence[] {
  const byEmail = new Map(existing.map(e => [e.email, e]));
  for (const e of incoming) if (!byEmail.has(e.email)) byEmail.set(e.email, e);
  return [...byEmail.values()].slice(0, 40);
}

// Psychology Today (Apify) leads. Keyed by the synthetic pt: id so re-scrapes upsert
// in place; confirmed status, team notes and verified email evidence are preserved.
export async function savePtLeads(leads: PtLead[], source: string) {
  if (!leads.length) return 0;
  const existing = await prisma.leadGenProspect.findMany({ where: { npi: { in: leads.map(l => l.npi) } } });
  const prior = new Map(existing.map(p => [p.npi, p]));
  const json = (v: unknown) => JSON.parse(JSON.stringify(v));
  for (let offset = 0; offset < leads.length; offset += 20) {
    await prisma.$transaction(leads.slice(offset, offset + 20).map(lead => {
      const before = prior.get(lead.npi);
      const mergedEmails = mergeEvidence(before ? emailEvidence(before.emails) : [], lead.emails);
      const base = {
        npi: lead.npi,
        name: lead.name, entityType: lead.entityType, credential: lead.credential, taxonomy: lead.taxonomy,
        address: lead.address, city: lead.city, state: lead.state, postalCode: lead.postalCode, phone: lead.phone,
        registryUrl: lead.registryUrl, registrySource: source,
        website: lead.website ?? before?.website ?? null,
        emails: json(mergedEmails), signals: lead.signals, opportunityScore: lead.opportunityScore,
        enrichment: json({ ...(before && typeof before.enrichment === 'object' && before.enrichment && !Array.isArray(before.enrichment) ? before.enrichment : {}), ...lead.enrichment }),
      };
      return prisma.leadGenProspect.upsert({ where: { npi: lead.npi },
        create: base,
        // Never overwrite the admin's status/notes on refresh.
        update: { ...base, registrySeenAt: new Date() } });
    }));
  }
  // Mirror Psychology Today (Apify) leads into the shared pool (kept long-term; licensed data).
  await writeAdminLeadsToPool(
    leads.map((l) => ({ key: l.npi, npi: null, name: l.name, entityType: l.entityType, credential: l.credential, taxonomy: l.taxonomy, address: l.address, city: l.city, state: l.state, zip: l.postalCode, phone: l.phone, website: l.website, emails: l.emails, signals: l.signals, opportunityScore: l.opportunityScore, enrichment: l.enrichment })),
    'apify',
  ).catch((e) => console.error('[lead-pool] apify mirror failed', e instanceof Error ? e.message : e));
  return leads.length;
}
export async function suppressedEmails(emails: string[]) {
  if (!emails.length) return new Set<string>();
  // Sales prospecting observes every recorded opt-out, not just a member's own list.
  const rows = await prisma.emailSuppression.findMany({ where: { emailHash: { in: emails.map(emailHash) } }, select: { emailHash: true } });
  return new Set(rows.map(r => r.emailHash));
}
export async function maskSuppressed<T extends { emails: unknown; status: string }>(rows: T[]) {
  const blocked = await suppressedEmails(rows.flatMap(r => emailEvidence(r.emails).map(e => e.email)));
  return rows.map(r => ({ ...r, emails: emailEvidence(r.emails).map(e => r.status === 'do_not_contact' || blocked.has(emailHash(e.email)) ? { ...e, status: 'suppressed' as const, reason: 'Do not contact / suppression list.' } : e) }));
}
