/**
 * Identity-graph backfill + health numbers (admin "Rebuild identity graph").
 * Walks every LeadPoolEntry by id in batches (resumable via cursor, time-boxed per call)
 * and, once the walk finishes, folds the shared lead library's public facts (website
 * emails/phones/addresses found for members' referral sources) onto the matching pool
 * rows by NPI. Facts only: no pool row is created, nothing stored is overwritten.
 */
import { prisma } from '@/lib/db';
import { LIKELY_MIN } from '@/lib/enrichment/confidence';
import { normalizePhone, splitAddress } from '@/lib/listings/nap';
import { addressFact, emailFact, phoneFact, upsertFacts, websiteFact, type FactInput } from './facts';
import { asRecord } from './keys';
import { addStats, COREF_SELECT, emptyStats, recordCorefRows, type CorefStats } from './resolve';

const BATCH = 100;

export interface GraphStats {
  poolRows: number;
  rowsWithFacts: number;
  identities: number;
  facts: number;
  factsByField: Record<string, number>;
  visibleContacts: number;
  mergedRows: number;
  groups: number;
  worksAt: number;
  conflicts: number;
}

const one = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;

/** Sequential on purpose: the pooler is small and shared with the live site. */
export async function graphStats(): Promise<GraphStats> {
  const poolRows = await prisma.leadPoolEntry.count();
  const identities = await prisma.leadIdentity.count();
  const byField = await prisma.leadFact.groupBy({ by: ['field'], _count: { _all: true } });
  const visibleContacts = await prisma.leadFact.count({ where: { field: { in: ['email', 'phone'] }, confidence: { gte: LIKELY_MIN } } });
  const rowsWithFacts = await one(prisma.$queryRaw<{ n: number }[]>`SELECT COUNT(DISTINCT "entityId")::int AS n FROM "LeadFact"`);
  const mergedRows = await prisma.leadPoolEntry.count({ where: { canonicalId: { not: null } } });
  const groups = await one(prisma.$queryRaw<{ n: number }[]>`SELECT COUNT(DISTINCT "canonicalId")::int AS n FROM "LeadPoolEntry" WHERE "canonicalId" IS NOT NULL`);
  const worksAt = await prisma.leadPoolEntry.count({ where: { worksAtId: { not: null } } });
  const conflicts = await one(prisma.$queryRaw<{ n: number }[]>`SELECT COUNT(*)::int AS n FROM "LeadPoolEntry" WHERE enrichment->'corefConflicts' IS NOT NULL`);
  const factsByField = Object.fromEntries(byField.map((b) => [b.field, b._count._all]));
  const facts = byField.reduce((s, b) => s + b._count._all, 0);
  return { poolRows, rowsWithFacts, identities, facts, factsByField, visibleContacts, mergedRows, groups, worksAt, conflicts };
}

const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.map(asRecord) : []);
const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** Public facts of one shared-library record (lib/enrichment/shared-lead.ts PublicFacts). */
function sharedLeadFacts(raw: unknown): FactInput[] {
  const f = asRecord(raw);
  const out: FactInput[] = [];
  for (const e of list(f.emails)) {
    const fact = emailFact({ email: str(e.email), via: str(e.via) || undefined, sourceUrl: str(e.url), status: e.mx === false ? 'invalid' : 'unchecked' });
    if (fact) out.push(fact);
  }
  for (const p of list(f.phones)) {
    const e164 = normalizePhone(str(p.e164));
    if (e164) out.push({ ...phoneFact(e164, ['website'], false), sourceUrl: str(p.url) });
  }
  const w = asRecord(f.website);
  if (w.ownSite === true) {
    const site = websiteFact(str(w.bestUrl) || str(w.url), ['website']);
    if (site) out.push(site);
  }
  for (const a of list(f.addresses)) {
    const s = splitAddress(str(a.value));
    const fact = addressFact(s.street, s.city, s.state, s.zip, ['website'], str(a.url));
    if (fact) out.push(fact);
  }
  return out;
}

/** Fold shared-library facts onto pool rows with the same NPI (the npi:<n> row first). */
export async function importSharedLeadFacts(): Promise<{ matched: number; created: number; updated: number }> {
  const leads = await prisma.sharedLead.findMany({ where: { npi: { not: null } }, select: { npi: true, facts: true } });
  const npis = [...new Set(leads.map((l) => l.npi as string))];
  if (!npis.length) return { matched: 0, created: 0, updated: 0 };
  const rows = await prisma.leadPoolEntry.findMany({ where: { npi: { in: npis } }, select: { id: true, key: true, npi: true } });
  const target = new Map<string, string>();
  for (const r of rows) if (r.npi && (!target.has(r.npi) || r.key === `npi:${r.npi}`)) target.set(r.npi, r.id);
  const items = leads
    .map((l) => ({ entityId: target.get(l.npi as string) ?? '', facts: sharedLeadFacts(l.facts) }))
    .filter((i) => i.entityId && i.facts.length);
  let created = 0;
  let updated = 0;
  for (let i = 0; i < items.length; i += BATCH) {
    const r = await upsertFacts(items.slice(i, i + BATCH));
    created += r.created;
    updated += r.updated;
  }
  return { matched: items.length, created, updated };
}

export interface RebuildResult {
  stats: CorefStats;
  done: boolean;
  cursor: string | null;
  shared: { matched: number; created: number; updated: number } | null;
}

/** Resolve pool rows after `cursor` until done or the time box runs out (call again with the cursor). */
export async function rebuildGraph(opts: { cursor?: string | null; maxMs?: number } = {}): Promise<RebuildResult> {
  const started = Date.now();
  const maxMs = opts.maxMs ?? 45_000;
  let cursor = opts.cursor ?? null;
  let stats = emptyStats();
  let done = false;
  while (Date.now() - started < maxMs) {
    const rows = await prisma.leadPoolEntry.findMany({
      where: cursor ? { id: { gt: cursor } } : {},
      orderBy: { id: 'asc' },
      take: BATCH,
      select: COREF_SELECT,
    });
    if (rows.length) {
      stats = addStats(stats, await recordCorefRows(rows));
      cursor = rows[rows.length - 1].id;
    }
    if (rows.length < BATCH) { done = true; break; }
  }
  const shared = done ? await importSharedLeadFacts() : null;
  return { stats, done, cursor: done ? null : cursor, shared };
}
