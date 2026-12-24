/**
 * Phase 4 email verification (plan §4). Every email fact climbs the ladder
 *   syntax → MX (free DNS) → Reacher SMTP + catch-all (only when REACHER_URL is set)
 * and global bounces / complaints / suppressions are written onto the facts. Results
 * land in LeadFact.verification + lastVerifiedAt + confidence; nothing is deleted.
 *
 * Verification values: unchecked | mx_ok | safe | risky | unknown | inferred (guess, not
 * yet mailbox-checked) | invalid | no_mx | suppressed | bounced | complained.
 */
import { prisma } from '@/lib/db';
import { BLOCKED_EMAIL_STATUS, emailConfidence, isGuessOnly } from '@/lib/enrichment/confidence';
import { domainAcceptsMail } from '@/lib/enrichment/mx';
import { checkEmailReachable, reacherConfigured } from '@/lib/enrichment/reacher';
import { isValidEmail, type SkipReason } from '@/lib/outreach/rules';

export const REVERIFY_MS = 30 * 86_400_000;
/** Statuses the ladder may (re)check. Blocked ones stay final until an admin clears them. */
const CHECKABLE = ['unchecked', 'unknown', 'mx_ok', 'inferred', 'risky', 'safe'];
/** Suppression outcomes, weakest first: a stronger one replaces a weaker one, never the reverse. */
const SUPPRESSION_RANK = ['suppressed', 'bounced', 'complained'] as const;
export type SuppressionStatus = (typeof SUPPRESSION_RANK)[number];
const BATCH = 40;

type RawCheck = 'invalid' | 'no_mx' | 'safe' | 'risky' | 'mx_ok' | null;
type CheckFact = { id: string; value: string; verification: string; sources: string[]; confidence: number };

/** One address through the ladder. null = could not tell (DNS / verifier did not answer). */
async function rawCheck(email: string, useReacher: boolean, reacherTimeoutMs = 15_000): Promise<RawCheck> {
  if (!isValidEmail(email)) return 'invalid';
  const mx = await domainAcceptsMail(email.split('@')[1] ?? '');
  if (mx === false) return 'no_mx';
  if (useReacher) {
    const r = await checkEmailReachable(email, reacherTimeoutMs);
    if (r === 'safe' || r === 'risky' || r === 'invalid') return r;
  }
  return mx ? 'mx_ok' : null;
}

/** MX alone proves the domain takes mail, not the mailbox: it never downgrades a mailbox result or a guess. */
function settle(prior: string, raw: RawCheck): string {
  if (raw === null) return prior;
  if (raw === 'mx_ok' && (prior === 'safe' || prior === 'risky' || prior === 'inferred')) return prior;
  return raw;
}

function scored(f: CheckFact, verification: string): number {
  if (BLOCKED_EMAIL_STATUS.has(verification)) return 0;
  return f.sources.length ? emailConfidence({ email: f.value, status: verification, sources: f.sources }) : f.confidence;
}

async function applyResults(facts: CheckFact[], results: Map<string, RawCheck>): Promise<Map<string, string>> {
  const now = new Date();
  const out = new Map<string, string>();
  for (const f of facts) {
    const raw = results.get(f.value) ?? null;
    const verification = settle(f.verification, raw);
    out.set(f.id, verification);
    if (raw === null) continue; // could not tell: leave it due for the next run
    await prisma.leadFact.update({ where: { id: f.id }, data: { verification, confidence: scored(f, verification), lastVerifiedAt: now } });
  }
  return out;
}

async function eachLimit<T>(items: T[], n: number, fn: (t: T) => Promise<void>): Promise<void> {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await fn(items[i++]); }));
}

export interface VerifyResult {
  checked: number; safe: number; risky: number; invalid: number; noMx: number; mxOk: number; inferred: number; unknown: number;
  reacher: boolean; done: boolean; cursor: string | null;
}

/** Check email facts that were never verified (or not in 30 days), time-boxed; call again with the cursor until done. */
export async function verifyFacts(opts: { cursor?: string | null; limit?: number; maxMs?: number } = {}): Promise<VerifyResult> {
  const started = Date.now();
  const maxMs = opts.maxMs ?? 40_000;
  const limit = opts.limit ?? 300;
  const useReacher = reacherConfigured();
  const out: VerifyResult = { checked: 0, safe: 0, risky: 0, invalid: 0, noMx: 0, mxOk: 0, inferred: 0, unknown: 0, reacher: useReacher, done: false, cursor: opts.cursor ?? null };
  const cutoff = new Date(Date.now() - REVERIFY_MS);
  while (out.checked < limit && Date.now() - started < maxMs) {
    const batch = await prisma.leadFact.findMany({
      where: { field: 'email', verification: { in: CHECKABLE }, OR: [{ lastVerifiedAt: null }, { lastVerifiedAt: { lt: cutoff } }], ...(out.cursor ? { id: { gt: out.cursor } } : {}) },
      orderBy: { id: 'asc' },
      take: BATCH,
      select: { id: true, value: true, verification: true, sources: true, confidence: true },
    });
    if (batch.length) out.cursor = batch[batch.length - 1].id;
    // One check per distinct address; the same email on several rows shares the result.
    const results = new Map<string, RawCheck>();
    await eachLimit([...new Set(batch.map((f) => f.value))], useReacher ? 4 : 8, async (v) => { results.set(v, await rawCheck(v, useReacher)); });
    const settled = await applyResults(batch, results);
    for (const f of batch) {
      out.checked++;
      const v = results.get(f.value) == null ? 'unknown' : settled.get(f.id);
      if (v === 'safe') out.safe++;
      else if (v === 'risky') out.risky++;
      else if (v === 'invalid') out.invalid++;
      else if (v === 'no_mx') out.noMx++;
      else if (v === 'mx_ok') out.mxOk++;
      else if (v === 'inferred') out.inferred++;
      else out.unknown++;
    }
    if (batch.length < BATCH) { out.done = true; out.cursor = null; break; }
  }
  return out;
}

/** Write a global suppression outcome onto every fact carrying these addresses (all rows). */
export async function suppressFactsForEmails(emails: string[], status: SuppressionStatus): Promise<number> {
  const values = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  if (!values.length) return 0;
  const sameOrStronger = SUPPRESSION_RANK.slice(SUPPRESSION_RANK.indexOf(status));
  let n = 0;
  for (let i = 0; i < values.length; i += 200) {
    const r = await prisma.leadFact.updateMany({
      where: { field: 'email', value: { in: values.slice(i, i + 200) }, verification: { notIn: [...sameOrStronger] } },
      data: { verification: status, confidence: 0, lastVerifiedAt: new Date() },
    });
    n += r.count;
  }
  return n;
}

/** An admin lifted a global suppression: its facts go back to unchecked (re-scored) for the next verification run. */
export async function releaseFactsForEmail(email: string): Promise<number> {
  const value = email.trim().toLowerCase();
  const facts = await prisma.leadFact.findMany({
    where: { field: 'email', value, verification: { in: [...SUPPRESSION_RANK] } },
    select: { id: true, value: true, verification: true, sources: true, confidence: true },
  });
  for (const f of facts) {
    await prisma.leadFact.update({ where: { id: f.id }, data: { verification: 'unchecked', lastVerifiedAt: null, confidence: f.sources.length ? scored(f, 'unchecked') : 60 } });
  }
  return facts.length;
}

/** Global suppression reason → fact verification. */
export function suppressionStatusFor(reason: string | null | undefined): SuppressionStatus {
  const r = (reason ?? '').toLowerCase();
  if (/complain|spam|abuse/.test(r)) return 'complained';
  if (/bounce|hard|undeliverable/.test(r)) return 'bounced';
  return 'suppressed';
}

/**
 * Fold the GLOBAL do-not-email list and recorded hard bounces onto the facts. A member's own
 * unsubscribe list (userId set) is theirs alone and is never applied to shared facts.
 */
export async function syncSuppressionsToFacts(): Promise<{ suppressions: number; bounces: number; updated: number }> {
  const rows = await prisma.emailSuppression.findMany({ where: { userId: null, email: { not: null } }, select: { email: true, reason: true } });
  const groups: Record<SuppressionStatus, string[]> = { suppressed: [], bounced: [], complained: [] };
  for (const r of rows) if (r.email) groups[suppressionStatusFor(r.reason)].push(r.email);
  const bounced = await prisma.outreachEmail.findMany({ where: { status: 'bounced', isTest: false }, distinct: ['recipientEmail'], select: { recipientEmail: true } });
  groups.bounced.push(...bounced.map((b) => b.recipientEmail));
  let updated = 0;
  for (const s of SUPPRESSION_RANK) updated += await suppressFactsForEmails(groups[s], s);
  return { suppressions: rows.length, bounces: bounced.length, updated };
}

export interface VerificationStats {
  reacher: boolean;
  emails: number;
  byStatus: Record<string, number>;
  due: number;
  inferred: number;
  inferredConfirmed: number;
  globalSuppressions: number;
}

/** Sequential on purpose: the pooler is small and shared with the live site. */
export async function verificationStats(): Promise<VerificationStats> {
  const by = await prisma.leadFact.groupBy({ by: ['verification'], where: { field: 'email' }, _count: { _all: true } });
  const cutoff = new Date(Date.now() - REVERIFY_MS);
  const due = await prisma.leadFact.count({ where: { field: 'email', verification: { in: CHECKABLE }, OR: [{ lastVerifiedAt: null }, { lastVerifiedAt: { lt: cutoff } }] } });
  const inferred = await prisma.leadFact.count({ where: { field: 'email', method: 'inferred' } });
  const inferredConfirmed = await prisma.leadFact.count({ where: { field: 'email', method: 'inferred', verification: 'safe' } });
  const globalSuppressions = await prisma.emailSuppression.count({ where: { userId: null } });
  const byStatus = Object.fromEntries(by.map((b) => [b.verification, b._count._all]));
  return { reacher: reacherConfigured(), emails: by.reduce((s, b) => s + b._count._all, 0), byStatus, due, inferred, inferredConfirmed, globalSuppressions };
}

export type SendCheck = { ok: true } | { ok: false; reason: SkipReason; detail: string };

function blockedReason(v: string): SendCheck {
  if (v === 'bounced') return { ok: false, reason: 'bounced', detail: 'This address bounced before, so it is no longer emailed.' };
  if (v === 'suppressed' || v === 'complained') return { ok: false, reason: 'suppressed', detail: 'This address is on the do-not-email list.' };
  if (v === 'rejected') return { ok: false, reason: 'invalid_email', detail: 'Several members reported this address as wrong. Check the address and try again.' };
  if (v === 'no_mx') return { ok: false, reason: 'invalid_email', detail: 'This email’s domain cannot receive mail. Check the address and try again.' };
  return { ok: false, reason: 'invalid_email', detail: 'This address failed an email check (bad format or no such mailbox). Check the address and try again.' };
}

/**
 * Last check before an outreach send. Blocks addresses the graph knows are bounced,
 * complained, suppressed, invalid or without a mail route; re-checks addresses not verified
 * in 30 days (and pattern guesses not yet mailbox-confirmed). Unknown addresses pass.
 * Never throws — a verification outage must not stop outreach.
 */
export async function verifyEmailForSend(email: string): Promise<SendCheck> {
  try {
    const value = email.trim().toLowerCase();
    if (!value) return { ok: true };
    const facts = await prisma.leadFact.findMany({
      where: { field: 'email', value },
      select: { id: true, value: true, verification: true, sources: true, confidence: true, lastVerifiedAt: true },
    });
    if (!facts.length) return { ok: true };
    const blocked = facts.find((f) => BLOCKED_EMAIL_STATUS.has(f.verification));
    if (blocked) return blockedReason(blocked.verification);
    const fresh = facts.some((f) => f.lastVerifiedAt && Date.now() - f.lastVerifiedAt.getTime() < REVERIFY_MS);
    const unconfirmedGuess = facts.every((f) => isGuessOnly(f.sources)) && !facts.some((f) => f.verification === 'safe');
    if (fresh && !unconfirmedGuess) return { ok: true };
    const raw = await rawCheck(value, reacherConfigured(), 8_000);
    const settled = await applyResults(facts, new Map([[value, raw]]));
    const now = [...settled.values()].find((v) => BLOCKED_EMAIL_STATUS.has(v));
    return now ? blockedReason(now) : { ok: true };
  } catch (e) {
    console.error('[coref/verify] send check failed', e);
    return { ok: true };
  }
}
