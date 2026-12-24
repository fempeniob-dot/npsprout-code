/**
 * Lead quality KPIs for the admin panel (plan §8) and the weekly precision audit.
 * Member-side rates come from the Discover baseline (what members were shown);
 * the rest are computed from the shared facts and outreach history.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { BLOCKED_EMAIL_STATUS, LIKELY_MIN, MEMBER_CONFIRMED } from '@/lib/enrichment/confidence';
import { getMonthSpend } from '@/lib/enrichment/spend';
import { getDiscoverBaseline } from '@/lib/lead-pool/discover-stats';
import { feedbackStats } from './feedback';

export const AUDIT_SAMPLE = 50;
export const PRECISION_TARGET = 95;
export const BOUNCE_TARGET = 2;
const GOOD_PHONE = 75;
const VERIFIED_PHONE = 80;
const WEEK_MS = 7 * 86_400_000;
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : null);
const BLOCKED = [...BLOCKED_EMAIL_STATUS];

function monthStart(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

// A member-visible email fact: not blocked, ≥ 60, and not an unconfirmed pattern guess.
const VISIBLE_EMAIL = Prisma.sql`confidence >= ${LIKELY_MIN} AND NOT (verification = ANY(${BLOCKED}::text[]))
  AND NOT (cardinality(sources) > 0 AND sources <@ ARRAY['inferred']::text[] AND verification <> 'safe')`;
// Verified = mailbox check said safe, or MX ok and seen in 2+ places (before Reacher is set up).
const VERIFIED_EMAIL = Prisma.sql`(verification = 'safe' OR (verification = 'mx_ok'
  AND cardinality(array_remove(array_remove(sources, ${MEMBER_CONFIRMED}), 'inferred')) >= 2))`;

type EmailRow = { visible: number; verified: number; new_verified: number };
type PhoneRow = { entities: number; good: number; new_verified: number };

export async function auditStats(now = new Date()) {
  const since = new Date(now.getTime() - WEEK_MS);
  const [week, all] = await Promise.all([
    prisma.leadAudit.groupBy({ by: ['verdict'], where: { createdAt: { gte: since } }, _count: { _all: true } }),
    prisma.leadAudit.groupBy({ by: ['verdict'], _count: { _all: true } }),
  ]);
  const n = (rows: typeof week, v: string) => rows.find((r) => r.verdict === v)?._count._all ?? 0;
  const wRight = n(week, 'right'), wWrong = n(week, 'wrong'), aRight = n(all, 'right'), aWrong = n(all, 'wrong');
  return {
    week: { sampled: wRight + wWrong, right: wRight, wrong: wWrong, precisionPct: pct(wRight, wRight + wWrong) },
    allTime: { sampled: aRight + aWrong, right: aRight, wrong: aWrong, precisionPct: pct(aRight, aRight + aWrong) },
    target: PRECISION_TARGET,
    sampleSize: AUDIT_SAMPLE,
  };
}

/** baseline: pass this month's Discover baseline when the caller already has it. */
export async function kpiStats(now = new Date(), baselineIn?: Awaited<ReturnType<typeof getDiscoverBaseline>>) {
  const start = monthStart(now);
  const since30 = new Date(now.getTime() - 30 * 86_400_000);
  // Staged in small groups: the database pooler is small and shared with the live site.
  const baseline = baselineIn ?? await getDiscoverBaseline(start);
  const [emailRows, phoneRows] = await Promise.all([
    prisma.$queryRaw<EmailRow[]>`
      SELECT COUNT(*) FILTER (WHERE ${VISIBLE_EMAIL})::int AS visible,
             COUNT(*) FILTER (WHERE ${VISIBLE_EMAIL} AND ${VERIFIED_EMAIL})::int AS verified,
             COUNT(*) FILTER (WHERE ${VISIBLE_EMAIL} AND ${VERIFIED_EMAIL} AND "firstSeen" >= ${start})::int AS new_verified
      FROM "LeadFact" WHERE field = 'email'`,
    prisma.$queryRaw<PhoneRow[]>`
      SELECT COUNT(DISTINCT "entityId")::int AS entities,
             COUNT(DISTINCT "entityId") FILTER (WHERE confidence >= ${GOOD_PHONE} AND verification <> 'rejected')::int AS good,
             COUNT(*) FILTER (WHERE confidence >= ${VERIFIED_PHONE} AND verification <> 'rejected' AND "firstSeen" >= ${start})::int AS new_verified
      FROM "LeadFact" WHERE field = 'phone'`,
  ]);
  const [sends, bounces, spend] = await Promise.all([
    prisma.outreachEmail.count({ where: { isTest: false, sentAt: { gte: since30 } } }),
    prisma.outreachEmail.count({ where: { isTest: false, status: 'bounced', sentAt: { gte: since30 } } }),
    getMonthSpend('serper'),
  ]);
  const audit = await auditStats(now);
  const feedback = await feedbackStats();
  const e = emailRows[0] ?? { visible: 0, verified: 0, new_verified: 0 };
  const p = phoneRows[0] ?? { entities: 0, good: 0, new_verified: 0 };
  const newVerified = e.new_verified + p.new_verified;
  return {
    month: start.toISOString().slice(0, 7),
    searches: baseline.searches,
    emailFindPct: baseline.withEmailPct,
    // Members' view once searches carry the ≥ 75 count; until then the pool-level rate.
    phoneFindPct: baseline.withPhone75Pct ?? pct(p.good, p.entities),
    phoneFindScope: baseline.withPhone75Pct != null ? 'members' : 'pool',
    verifiedEmailPct: pct(e.verified, e.visible),
    verifiedEmails: e.verified,
    visibleEmails: e.visible,
    precisionPct: audit.week.precisionPct,
    audit,
    bounce: { sends, bounces, pct: pct(bounces, sends), target: BOUNCE_TARGET, windowDays: 30 },
    poolReusePct: baseline.servedFromCachePct,
    spendUsd: spend.costUsd,
    newVerifiedContacts: newVerified,
    newVerifiedEmails: e.new_verified,
    newVerifiedPhones: p.new_verified,
    costPerVerifiedUsd: newVerified > 0 ? Math.round((spend.costUsd / newVerified) * 1000) / 1000 : null,
    feedback,
  };
}

export interface AuditItem {
  entityId: string;
  field: string;
  value: string;
  display: string;
  label: string;
  confidence: number;
  sources: string[];
  verification: string;
  name: string;
  city: string;
  state: string;
  website: string | null;
  npi: string | null;
}

type SampleRow = Omit<AuditItem, 'name' | 'city' | 'state' | 'website' | 'npi'>;

/** A random sample of member-visible emails and phones nobody has audited yet. */
export async function auditSample(n = AUDIT_SAMPLE): Promise<AuditItem[]> {
  const take = Math.max(1, Math.min(AUDIT_SAMPLE, Math.round(n)));
  const rows = await prisma.$queryRaw<SampleRow[]>`
    SELECT f."entityId", f.field, f.value, f.display, f.label, f.confidence, f.sources, f.verification
    FROM "LeadFact" f
    LEFT JOIN "LeadAudit" a ON a."entityId" = f."entityId" AND a.field = f.field AND a.value = f.value
    WHERE a.id IS NULL AND (
      (f.field = 'email' AND f.confidence >= ${LIKELY_MIN} AND NOT (f.verification = ANY(${BLOCKED}::text[]))
        AND NOT (cardinality(f.sources) > 0 AND f.sources <@ ARRAY['inferred']::text[] AND f.verification <> 'safe'))
      OR (f.field = 'phone' AND f.confidence >= ${LIKELY_MIN} AND f.verification <> 'rejected'))
    ORDER BY random() LIMIT ${take}`;
  if (!rows.length) return [];
  const entities = await prisma.leadPoolEntry.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.entityId))] } },
    select: { id: true, name: true, city: true, state: true, website: true, npi: true },
  });
  const byId = new Map(entities.map((x) => [x.id, x]));
  return rows.map((r) => {
    const x = byId.get(r.entityId);
    return { ...r, name: x?.name ?? '', city: x?.city ?? '', state: x?.state ?? '', website: x?.website ?? null, npi: x?.npi ?? null };
  });
}

export async function markAudit(i: { entityId: string; field: string; value: string; verdict: string; adminId: string; note?: string }) {
  if (i.verdict !== 'right' && i.verdict !== 'wrong') throw new Error('verdict must be right or wrong');
  if (!i.entityId || !i.field || !i.value) throw new Error('entityId, field and value are required');
  const note = (i.note ?? '').slice(0, 500);
  await prisma.leadAudit.upsert({
    where: { entityId_field_value: { entityId: i.entityId, field: i.field, value: i.value } },
    update: { verdict: i.verdict, adminId: i.adminId, note, createdAt: new Date() },
    create: { entityId: i.entityId, field: i.field, value: i.value, verdict: i.verdict, adminId: i.adminId, note },
  });
  return auditStats();
}
