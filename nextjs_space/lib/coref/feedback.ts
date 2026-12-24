/**
 * Review feedback → fact confidence (plan §6.3). When a member accepts a suggested
 * contact detail, every global LeadFact with the same value gains the
 * 'member_confirmed' marker (+10, capped at 100). A member's reject hides the value
 * for that member only; once two or more different members reject it, the fact is
 * marked 'rejected' (confidence 0) for everyone. Facts are never deleted, and a
 * member changing their mind re-syncs the global state.
 */
import { prisma } from '@/lib/db';
import { BLOCKED_EMAIL_STATUS, emailConfidence, MEMBER_CONFIRMED, phoneConfidence } from '@/lib/enrichment/confidence';
import { normalizeAddress, normalizePhone } from '@/lib/listings/nap';
import type { DiscoveredProvider } from '@/lib/referrals/discover';
import { ownDomain } from './keys';

export const GLOBAL_REJECT_MIN = 2;
export type FeedbackField = 'email' | 'phone' | 'website' | 'address';
const FIELDS = new Set<string>(['email', 'phone', 'website', 'address']);
const CONFIRM_BONUS = 10;
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/** The LeadFact.value form of a reviewed detail (same normalization as lib/coref/facts.ts). */
export function normalizeFactValue(field: string, value: string, address?: { street: string; zip: string | null }): string | null {
  const v = (value ?? '').trim();
  if (!v) return null;
  if (field === 'email') return v.includes('@') ? v.toLowerCase() : null;
  if (field === 'phone') return normalizePhone(v);
  if (field === 'website') return ownDomain(v);
  if (field === 'address') {
    const street = (address?.street ?? v).trim();
    const zip5 = (address?.zip ?? '').replace(/\D/g, '').slice(0, 5);
    return street ? normalizeAddress(`${street} ${zip5}`) : null;
  }
  return null;
}

/** Confidence after the marker or the 'rejected' verdict changed (mirrors facts.ts recompute). */
function rescore(field: string, verification: string, sources: string[], prior: number, delta: number): number {
  if (verification === 'rejected' || (field === 'email' && BLOCKED_EMAIL_STATUS.has(verification))) return 0;
  const observed = sources.some((s) => s !== MEMBER_CONFIRMED);
  if (observed) {
    const c = field === 'email' ? emailConfidence({ email: 'x', status: verification, sources }) : phoneConfidence(sources);
    if (c) return c;
  }
  return clamp(prior + delta);
}

/** Bring every global fact with this value in line with the members' current verdicts. */
async function syncFacts(field: FeedbackField, value: string): Promise<{ facts: number; changed: number; rejected: boolean; confirmed: boolean }> {
  const [accepts, rejects, facts] = await Promise.all([
    prisma.leadFactFeedback.count({ where: { field, value, verdict: 'accept' } }),
    prisma.leadFactFeedback.count({ where: { field, value, verdict: 'reject' } }),
    prisma.leadFact.findMany({ where: { field, value }, select: { id: true, sources: true, confidence: true, verification: true } }),
  ]);
  const rejected = rejects >= GLOBAL_REJECT_MIN;
  const confirmed = accepts > 0;
  let changed = 0;
  for (const f of facts) {
    const has = f.sources.includes(MEMBER_CONFIRMED);
    const sources = confirmed && !has ? [...f.sources, MEMBER_CONFIRMED] : !confirmed && has ? f.sources.filter((s) => s !== MEMBER_CONFIRMED) : f.sources;
    const delta = sources.length > f.sources.length ? CONFIRM_BONUS : sources.length < f.sources.length ? -CONFIRM_BONUS : 0;
    // Only a members' verdict is lifted here; bounces / suppressions stay final.
    const verification = rejected ? (BLOCKED_EMAIL_STATUS.has(f.verification) && f.verification !== 'rejected' ? f.verification : 'rejected')
      : f.verification === 'rejected' ? 'unchecked' : f.verification;
    const restoreFrom = f.verification === 'rejected' && verification !== 'rejected' ? (field === 'email' ? 60 : 50) : f.confidence;
    const confidence = rescore(field, verification, sources, restoreFrom, delta);
    if (sources.length === f.sources.length && verification === f.verification && confidence === f.confidence) continue;
    await prisma.leadFact.update({ where: { id: f.id }, data: { sources, verification, confidence } });
    changed++;
  }
  return { facts: facts.length, changed, rejected, confirmed };
}

export interface ReviewFeedbackInput {
  userId: string;
  contactId?: string | null;
  field: string;
  value: string;
  decision: 'accept' | 'reject';
  address?: { street: string; zip: string | null };
}

/** Record one member's accept / reject and re-sync the shared facts. Best-effort: never throws. */
export async function recordReviewFeedback(i: ReviewFeedbackInput): Promise<{ recorded: boolean; facts: number; changed: number; rejected: boolean; confirmed: boolean }> {
  const none = { recorded: false, facts: 0, changed: 0, rejected: false, confirmed: false };
  try {
    if (!FIELDS.has(i.field)) return none;
    const field = i.field as FeedbackField;
    const value = normalizeFactValue(field, i.value, i.address);
    if (!value) return none;
    const entity = await prisma.leadFact.findFirst({ where: { field, value }, orderBy: { confidence: 'desc' }, select: { entityId: true } });
    await prisma.leadFactFeedback.upsert({
      where: { userId_field_value: { userId: i.userId, field, value } },
      update: { verdict: i.decision, contactId: i.contactId ?? null, ...(entity ? { entityId: entity.entityId } : {}) },
      create: { userId: i.userId, field, value, verdict: i.decision, contactId: i.contactId ?? null, entityId: entity?.entityId ?? null },
    });
    return { recorded: true, ...(await syncFacts(field, value)) };
  } catch (e) {
    console.error('[coref/feedback] record failed', e);
    return none;
  }
}

/**
 * Member view: drop the emails, phones and websites this member rejected before
 * (other members still see them until two reject). Mutates and returns the providers.
 */
export async function hideRejectedForUser<T extends DiscoveredProvider>(userId: string, providers: T[]): Promise<T[]> {
  if (!providers.length) return providers;
  const rows = await prisma.leadFactFeedback.findMany({ where: { userId, verdict: 'reject' }, select: { field: true, value: true } }).catch(() => []);
  if (!rows.length) return providers;
  const set = (field: string) => new Set(rows.filter((r) => r.field === field).map((r) => r.value));
  const emails = set('email');
  const phones = set('phone');
  const sites = set('website');
  for (const p of providers) {
    if (emails.size) p.emails = p.emails.filter((e) => !emails.has(e.email.trim().toLowerCase()));
    if (phones.size) {
      const main = normalizePhone(p.phone);
      if (main && phones.has(main)) {
        p.phone = '';
        p.phoneSources = [];
        p.phoneConfidence = undefined;
      }
      if (p.phoneFacts) {
        const kept = p.phoneFacts.filter((f) => !phones.has(normalizePhone(f.phone) ?? ''));
        p.phoneFacts = kept.length ? kept : undefined;
      }
      if (p.altPhones) p.altPhones = p.altPhones.filter((a) => !phones.has(normalizePhone(a) ?? ''));
    }
    if (sites.size && p.website && sites.has(ownDomain(p.website) ?? '')) p.website = '';
  }
  return providers;
}

/** Admin numbers for the KPI panel. */
export async function feedbackStats() {
  const [byVerdict, members, rejectedFacts, confirmedFacts] = await Promise.all([
    prisma.leadFactFeedback.groupBy({ by: ['verdict'], _count: { _all: true } }),
    prisma.leadFactFeedback.groupBy({ by: ['userId'] }),
    prisma.leadFact.count({ where: { verification: 'rejected' } }),
    prisma.leadFact.count({ where: { sources: { has: MEMBER_CONFIRMED } } }),
  ]);
  const n = (v: string) => byVerdict.find((b) => b.verdict === v)?._count._all ?? 0;
  return { accepts: n('accept'), rejects: n('reject'), members: members.length, rejectedFacts, confirmedFacts };
}
