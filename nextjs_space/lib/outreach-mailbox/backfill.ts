/**
 * Mandatory backfill of Outreach mailboxes for existing eligible users.
 *
 * The walk is cursor-based (stable `orderBy: id asc`), bounded per call, fully
 * idempotent and resumable. It NEVER provisions an entire user base inside a
 * single HTTP request — the admin API drives it in bounded batches that can be
 * started, paused, resumed and retried.
 */
import { prisma } from '@/lib/db';
import type { OutreachBackfillJob } from '@prisma/client';
import { provisionMailboxForUser } from './provision';

export const DEFAULT_BATCH_SIZE = 25;
const MAX_BATCH_SIZE = 100;

/** The current backfill job is the most recently created one, if any. */
export async function getActiveJob(): Promise<OutreachBackfillJob | null> {
  return prisma.outreachBackfillJob.findFirst({ orderBy: { createdAt: 'desc' } });
}

/** Total users the backfill will walk (idempotent, so this is the whole base). */
async function countEligible(): Promise<number> {
  return prisma.user.count();
}

/**
 * Start (or restart) a backfill job. Resets the cursor and counters and marks
 * the job running. Existing active mailboxes are left untouched by the walk.
 */
export async function startBackfill(startedBy: string): Promise<OutreachBackfillJob> {
  const totalEligible = await countEligible();
  const active = await getActiveJob();
  if (active && (active.status === 'running' || active.status === 'paused')) {
    return prisma.outreachBackfillJob.update({
      where: { id: active.id },
      data: {
        status: 'running',
        totalEligible,
        processedCount: 0,
        successCount: 0,
        failureCount: 0,
        skippedCount: 0,
        pendingCount: 0,
        checkpoint: null,
        lastError: null,
        startedAt: new Date(),
        completedAt: null,
        startedBy,
      },
    });
  }
  return prisma.outreachBackfillJob.create({
    data: { status: 'running', totalEligible, startedAt: new Date(), startedBy },
  });
}

export async function pauseBackfill(): Promise<OutreachBackfillJob | null> {
  const job = await getActiveJob();
  if (!job || job.status !== 'running') return job;
  return prisma.outreachBackfillJob.update({ where: { id: job.id }, data: { status: 'paused' } });
}

export async function resumeBackfill(): Promise<OutreachBackfillJob | null> {
  const job = await getActiveJob();
  if (!job || job.status !== 'paused') return job;
  return prisma.outreachBackfillJob.update({ where: { id: job.id }, data: { status: 'running' } });
}

/**
 * Process ONE bounded batch of the active job. Returns the updated job plus a
 * `done` flag. Safe to call repeatedly; a no-op unless the job is running.
 */
export async function runBackfillBatch(
  batchSize = DEFAULT_BATCH_SIZE,
): Promise<{ job: OutreachBackfillJob | null; done: boolean; processed: number }> {
  const size = Math.min(Math.max(1, batchSize), MAX_BATCH_SIZE);
  const job = await getActiveJob();
  if (!job || job.status !== 'running') return { job, done: job?.status === 'completed', processed: 0 };

  const users = await prisma.user.findMany({
    where: job.checkpoint ? { id: { gt: job.checkpoint } } : {},
    orderBy: { id: 'asc' },
    take: size,
    select: { id: true },
  });

  if (users.length === 0) {
    const completed = await prisma.outreachBackfillJob.update({
      where: { id: job.id },
      data: { status: 'completed', completedAt: new Date() },
    });
    return { job: completed, done: true, processed: 0 };
  }

  let success = 0;
  let failure = 0;
  let skipped = 0;
  let pending = 0;
  let lastError: string | null = null;

  for (const u of users) {
    try {
      const res = await provisionMailboxForUser(u.id, { actor: 'backfill' });
      if (res.status === 'provisioned') success++;
      else if (res.status === 'exists') skipped++;
      else if (res.status === 'skipped') skipped++;
      else if (res.status === 'pending_domain') pending++;
      else if (res.status === 'failed') failure++;
    } catch (e) {
      failure++;
      lastError = e instanceof Error ? e.message : 'provision_error';
    }
  }

  const lastId = users[users.length - 1].id;
  const updated = await prisma.outreachBackfillJob.update({
    where: { id: job.id },
    data: {
      processedCount: { increment: users.length },
      successCount: { increment: success },
      failureCount: { increment: failure },
      skippedCount: { increment: skipped },
      pendingCount: { increment: pending },
      checkpoint: lastId,
      ...(lastError ? { lastError } : {}),
    },
  });
  return { job: updated, done: false, processed: users.length };
}

/**
 * Re-attempt provisioning for mailboxes left in `pending_domain` or `failed`
 * (e.g. after an admin activates the first eligible domain). Bounded per call.
 */
export async function retryFailed(
  batchSize = DEFAULT_BATCH_SIZE,
): Promise<{ retried: number; provisioned: number; stillPending: number; stillFailed: number }> {
  const size = Math.min(Math.max(1, batchSize), MAX_BATCH_SIZE);
  const stuck = await prisma.outreachProvisionedMailbox.findMany({
    where: { status: { in: ['pending_domain', 'failed'] } },
    orderBy: { updatedAt: 'asc' },
    take: size,
    select: { userId: true },
  });
  let provisioned = 0;
  let stillPending = 0;
  let stillFailed = 0;
  for (const m of stuck) {
    const res = await provisionMailboxForUser(m.userId, { actor: 'backfill', allowRetry: true });
    if (res.status === 'provisioned' || res.status === 'exists') provisioned++;
    else if (res.status === 'pending_domain') stillPending++;
    else stillFailed++;
  }
  return { retried: stuck.length, provisioned, stillPending, stillFailed };
}
