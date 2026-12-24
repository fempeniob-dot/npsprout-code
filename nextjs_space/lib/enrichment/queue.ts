/**
 * Enrichment run bookkeeping: run one now (manual), queue many (bulk / auto on
 * contact creation) and drain the queue (scheduled job or the bulk status poll).
 * Quota is enforced when a run STARTS; runs over today's allowance wait for the
 * next UTC day instead of failing.
 */
import { prisma } from '@/lib/db';
import { getEnrichmentSettings, MAX_RUN_ATTEMPTS } from './config';
import { enrichContact, type EnrichSummary, type Trigger } from './pipeline';
import { getEnrichmentQuota, nextUtcDay, startOfUtcDay } from './quota';
import { getPlanLimits } from '@/lib/plan-limits';

function compact(s: EnrichSummary) {
  return {
    status: s.status, reason: s.reason ?? null, website: s.website, directories: s.directories, appliedEmail: s.appliedEmail,
    searchSkipped: s.searchSkipped, notes: s.notes, reused: s.reused, grade: s.grade, gradeNotes: s.gradeNotes,
    people: s.people.slice(0, 30), peopleTotal: s.peopleTotal,
    found: s.found.map((f) => ({ field: f.field, value: f.value, confidence: f.confidence, emailType: f.emailType ?? null, status: f.status, source: f.source })),
  };
}

async function execute(runId: string, contactId: string, trigger: Trigger, attempts: number, opts: { dryRun?: boolean; force?: boolean } = {}): Promise<EnrichSummary | null> {
  try {
    const summary = await enrichContact(contactId, { trigger, dryRun: opts.dryRun, force: opts.force });
    await prisma.enrichmentRun.update({
      where: { id: runId },
      data: {
        status: summary.status === 'skipped' ? 'skipped' : summary.status === 'failed' ? 'failed' : 'done',
        stage: summary.status === 'partial' ? 'partial' : 'finished',
        searches: summary.searches, pagesFetched: summary.pagesFetched, costUsd: summary.costUsd,
        result: compact(summary) as any, error: summary.reason ?? null, finishedAt: new Date(),
        // Skipped runs do not use the daily allowance.
        ...(summary.status === 'skipped' ? { startedAt: null } : {}),
      },
    });
    return summary;
  } catch (e) {
    const message = e instanceof Error ? e.message.slice(0, 300) : 'enrichment failed';
    console.error('[enrichment] run failed', runId, message);
    const retry = attempts < MAX_RUN_ATTEMPTS;
    await prisma.enrichmentRun.update({
      where: { id: runId },
      data: retry
        ? { status: 'queued', startedAt: null, error: message, nextAttemptAt: new Date(Date.now() + attempts * 10 * 60 * 1000) }
        : { status: 'failed', error: message, finishedAt: new Date() },
    }).catch(() => {});
    return null;
  }
}

/** Manual "Find contact details": runs immediately (caller checks the quota first). */
export async function runEnrichmentNow(userId: string, contactId: string, trigger: Trigger = 'manual', opts: { dryRun?: boolean; force?: boolean } = {}) {
  await prisma.enrichmentRun.updateMany({ where: { contactId, status: 'queued' }, data: { status: 'skipped', error: 'superseded by a manual run', finishedAt: new Date() } });
  const run = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: userId }, select: { plan: true } });
    const limit = getPlanLimits(user?.plan).enrichmentsPerDay;
    const used = await tx.enrichmentRun.count({ where: { userId, startedAt: { gte: startOfUtcDay() } } });
    if (limit >= 0 && used >= limit) return null;
    return tx.enrichmentRun.create({ data: { userId, contactId, trigger, status: 'running', startedAt: new Date(), attempts: 1 } });
  });
  if (!run) return { runId: null, summary: null, limitReached: true };
  const summary = await execute(run.id, contactId, trigger, MAX_RUN_ATTEMPTS, opts);
  return { runId: run.id, summary };
}

/** Queue contacts that are not already queued or running. */
export async function enqueueEnrichment(userId: string, contactIds: string[], trigger: Trigger): Promise<{ queued: number; alreadyQueued: number }> {
  const ids = [...new Set(contactIds)];
  if (!ids.length) return { queued: 0, alreadyQueued: 0 };
  const active = await prisma.enrichmentRun.findMany({ where: { contactId: { in: ids }, status: { in: ['queued', 'running'] } }, select: { contactId: true } });
  const busy = new Set(active.map((a) => a.contactId));
  const toQueue = ids.filter((id) => !busy.has(id));
  if (toQueue.length) await prisma.enrichmentRun.createMany({ data: toQueue.map((contactId) => ({ userId, contactId, trigger, status: 'queued' })) });
  return { queued: toQueue.length, alreadyQueued: busy.size };
}

/**
 * Hook for every place that creates real (non-sample) contacts. Never throws, so
 * contact creation can't fail because of enrichment. Contacts that already have
 * an email, phone and website are skipped (nothing to find).
 */
export async function autoEnrichNewContacts(userId: string, contactIds: string[]): Promise<void> {
  try {
    if (!contactIds.length) return;
    const settings = await getEnrichmentSettings();
    if (!settings.enabled || !settings.autoNewContacts) return;
    const rows = await prisma.referralContact.findMany({ where: { id: { in: contactIds }, userId, isSample: false }, select: { id: true, email: true, phone: true, website: true } });
    const ids = rows.filter((r) => !(r.email && r.phone && r.website)).map((r) => r.id);
    if (ids.length) await enqueueEnrichment(userId, ids, 'auto');
  } catch (e) {
    console.error('[enrichment] auto-enqueue failed:', e instanceof Error ? e.message : e);
  }
}

export interface QueueReport { picked: number; done: number; partial: number; skipped: number; failed: number; deferred: number; disabled?: boolean }

/** Drain queued runs (oldest first) within a time budget. */
export async function processQueue(opts: { limit?: number; userId?: string; budgetMs?: number; concurrency?: number } = {}): Promise<QueueReport> {
  const report: QueueReport = { picked: 0, done: 0, partial: 0, skipped: 0, failed: 0, deferred: 0 };
  const settings = await getEnrichmentSettings();
  if (!settings.enabled) return { ...report, disabled: true };
  const now = new Date();
  const runs = await prisma.enrichmentRun.findMany({
    where: { status: 'queued', OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }], ...(opts.userId ? { userId: opts.userId } : {}) },
    orderBy: { createdAt: 'asc' },
    take: Math.min(Math.max(opts.limit ?? 10, 1), 100),
    select: { id: true, userId: true, contactId: true, trigger: true, attempts: true },
  });
  report.picked = runs.length;
  if (!runs.length) return report;

  const deadline = Date.now() + (opts.budgetMs ?? 240_000);
  const remaining = new Map<string, number | null>();
  const remainingFor = async (userId: string) => {
    if (!remaining.has(userId)) {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { plan: true } });
      remaining.set(userId, (await getEnrichmentQuota(userId, user?.plan)).remaining);
    }
    return remaining.get(userId)!;
  };

  const queue = [...runs];
  const worker = async () => {
    while (queue.length && Date.now() < deadline) {
      const run = queue.shift()!;
      const left = await remainingFor(run.userId);
      if (left !== null && left <= 0) {
        await prisma.enrichmentRun.update({ where: { id: run.id }, data: { nextAttemptAt: nextUtcDay() } });
        report.deferred++;
        continue;
      }
      const claimed = await prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${run.userId} FOR UPDATE`;
        const account = await tx.user.findUnique({ where: { id: run.userId }, select: { plan: true } });
        const limit = getPlanLimits(account?.plan).enrichmentsPerDay;
        const used = await tx.enrichmentRun.count({ where: { userId: run.userId, startedAt: { gte: startOfUtcDay() } } });
        if (limit >= 0 && used >= limit) {
          await tx.enrichmentRun.updateMany({ where: { id: run.id, status: 'queued' }, data: { nextAttemptAt: nextUtcDay() } });
          return { count: 0 };
        }
        return tx.enrichmentRun.updateMany({ where: { id: run.id, status: 'queued' }, data: { status: 'running', startedAt: new Date(), attempts: { increment: 1 } } });
      });
      if (claimed.count !== 1) continue;
      if (left !== null) remaining.set(run.userId, left - 1);
      const summary = await execute(run.id, run.contactId, run.trigger as Trigger, run.attempts + 1);
      if (!summary) report.failed++;
      else if (summary.status === 'skipped') { report.skipped++; if (left !== null) remaining.set(run.userId, (remaining.get(run.userId) ?? 0) + 1); }
      else if (summary.status === 'partial') report.partial++;
      else report.done++;
    }
  };
  await Promise.all(Array.from({ length: Math.min(opts.concurrency ?? 2, runs.length) }, worker));
  return report;
}
