export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import {
  getActiveJob,
  startBackfill,
  pauseBackfill,
  resumeBackfill,
  runBackfillBatch,
  retryFailed,
  DEFAULT_BATCH_SIZE,
} from '@/lib/outreach-mailbox/backfill';

// GET /api/admin/outreach/backfill — current job status.
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  const job = await getActiveJob();
  return NextResponse.json({ job });
}

// POST /api/admin/outreach/backfill — drive the backfill.
// Body: { action: 'start' | 'pause' | 'resume' | 'run' | 'retry', batchSize? }
// 'run' processes ONE bounded batch; the client calls it repeatedly while running.
export async function POST(request: Request) {
  const { admin, response } = await requireAdmin();
  if (response) return response;

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const action = String(body.action || '');
  const batchSize = Number.isFinite(body.batchSize) ? Number(body.batchSize) : DEFAULT_BATCH_SIZE;

  switch (action) {
    case 'start': {
      const job = await startBackfill(admin.email);
      await logAdminAction(admin, { action: 'outreach.backfill.start', targetType: 'outreach_backfill', targetId: job.id, summary: 'Started Outreach mailbox backfill' });
      return NextResponse.json({ job });
    }
    case 'pause': {
      const job = await pauseBackfill();
      await logAdminAction(admin, { action: 'outreach.backfill.pause', targetType: 'outreach_backfill', targetId: job?.id ?? null, summary: 'Paused Outreach mailbox backfill' });
      return NextResponse.json({ job });
    }
    case 'resume': {
      const job = await resumeBackfill();
      await logAdminAction(admin, { action: 'outreach.backfill.resume', targetType: 'outreach_backfill', targetId: job?.id ?? null, summary: 'Resumed Outreach mailbox backfill' });
      return NextResponse.json({ job });
    }
    case 'run': {
      const result = await runBackfillBatch(batchSize);
      return NextResponse.json(result);
    }
    case 'retry': {
      const result = await retryFailed(batchSize);
      await logAdminAction(admin, { action: 'outreach.backfill.retry', targetType: 'outreach_backfill', summary: 'Retried stuck Outreach mailboxes', meta: result });
      return NextResponse.json({ retry: result });
    }
    default:
      return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  }
}
