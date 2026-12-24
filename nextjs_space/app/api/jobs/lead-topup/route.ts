/**
 * Scheduled job: nightly lead top-up (lib/enrichment/topup.ts). Called by the platform
 * scheduler with `x-jobs-secret`; safe to call hourly — it self-gates to one run per 20h.
 * - `?limit=N` (default 20, max 40) providers per run, within the monthly search cap.
 * - `?dryRun=1` reports what would be enriched; nothing is fetched or spent.
 * - `?force=1` skips the 20h gate.
 */
import { NextResponse } from 'next/server';
import { isJobAuthorized } from '@/lib/jobs/auth';
import { runLeadTopup, topupDueIn, TOPUP_DEFAULT_LIMIT } from '@/lib/enrichment/topup';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

async function run(req: Request) {
  if (!isJobAuthorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const dryRun = url.searchParams.get('dryRun') === '1';
  const force = url.searchParams.get('force') === '1';
  const limitRaw = Number(url.searchParams.get('limit'));
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : TOPUP_DEFAULT_LIMIT;

  if (!dryRun && !force) {
    const waitMinutes = await topupDueIn();
    if (waitMinutes > 0) {
      const out = { ok: true, skipped: 'ran_recently', nextRunInMinutes: waitMinutes };
      console.log('[jobs/lead-topup]', JSON.stringify(out));
      return NextResponse.json(out);
    }
  }

  const report = await runLeadTopup({ dryRun, limit, trigger: 'scheduler' });
  const out = { ok: true, report };
  console.log('[jobs/lead-topup]', JSON.stringify(out));
  return NextResponse.json(out);
}

async function safeRun(req: Request) {
  try {
    return await run(req);
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 300) : 'job failed';
    console.error('[jobs/lead-topup] error', message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  return safeRun(req);
}

export async function GET(req: Request) {
  return safeRun(req);
}
