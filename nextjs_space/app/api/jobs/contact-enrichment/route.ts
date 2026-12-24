/**
 * Scheduled job: work through queued contact-detail searches (bulk + automatic
 * for new contacts). Called by the platform scheduler with `x-jobs-secret`.
 * - Oldest queued first, within each member's daily allowance; runs over the
 *   allowance wait for the next UTC day.
 * - `?batch=N` (default 30, max 100), `?userId=` to limit to one member.
 * - `?dryRun=1` only reports what is waiting; nothing runs and nothing is spent.
 */
import { NextResponse } from 'next/server';
import { isJobAuthorized } from '@/lib/jobs/auth';
import { processQueue } from '@/lib/enrichment/queue';
import { getQueueCounts } from '@/lib/enrichment/server';
import { getEnrichmentSettings, serperConfigured } from '@/lib/enrichment/config';
import { getMonthSpend } from '@/lib/enrichment/spend';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const DEFAULT_BATCH = 30;
const MAX_BATCH = 100;

async function run(req: Request) {
  if (!isJobAuthorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const dryRun = url.searchParams.get('dryRun') === '1';
  const batchRaw = Number(url.searchParams.get('batch'));
  const batch = Number.isFinite(batchRaw) && batchRaw > 0 ? Math.min(Math.round(batchRaw), MAX_BATCH) : DEFAULT_BATCH;
  const userId = url.searchParams.get('userId') || undefined;

  const [settings, spend] = await Promise.all([getEnrichmentSettings(true), getMonthSpend('serper')]);
  const context = { enabled: settings.enabled, webSearchAvailable: serperConfigured(), monthSpendUsd: spend.costUsd, monthCapUsd: settings.monthlyCapUsd };

  if (dryRun) {
    const out = { ok: true, dryRun, ...context, counts: await getQueueCounts(userId) };
    console.log('[jobs/contact-enrichment]', JSON.stringify(out));
    return NextResponse.json(out);
  }

  const report = await processQueue({ limit: batch, userId, budgetMs: 240_000, concurrency: 3 });
  const out = { ok: true, dryRun, ...context, report, counts: await getQueueCounts(userId) };
  console.log('[jobs/contact-enrichment]', JSON.stringify(out));
  return NextResponse.json(out);
}

async function safeRun(req: Request) {
  try {
    return await run(req);
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 300) : 'job failed';
    console.error('[jobs/contact-enrichment] error', message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  return safeRun(req);
}

export async function GET(req: Request) {
  return safeRun(req);
}
