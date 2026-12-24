export const dynamic = 'force-dynamic';
export const maxDuration = 300;

import { NextResponse } from 'next/server';
import { isJobAuthorized } from '@/lib/jobs/auth';
import { getKnowledgeStatus, runKnowledgeAgent } from '@/lib/admin/sitebot/knowledge-agent';

/**
 * POST /api/jobs/knowledge-refresh — hands-off trigger for the SiteBot Knowledge Agent.
 * Runs only when the app's release version differs from the last synced one
 * (pass ?force=1 to run regardless). Guarded by JOBS_SECRET like every /api/jobs route.
 */
export async function POST(req: Request) {
  if (!isJobAuthorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const force = new URL(req.url).searchParams.get('force') === '1';
  try {
    const outcome = await runKnowledgeAgent({ trigger: 'scheduler', actorName: 'Scheduler', force });
    const status = await getKnowledgeStatus();
    return NextResponse.json({ ok: outcome.status !== 'failed', outcome, lastSyncedVersion: status.lastSyncedVersion, latestVersion: status.latestVersion }, { status: outcome.status === 'failed' ? 500 : 200 });
  } catch (e) {
    console.error('[jobs] knowledge-refresh failed:', e);
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : 'failed' }, { status: 500 });
  }
}

/** GET — read-only status for the scheduler (same secret). */
export async function GET(req: Request) {
  if (!isJobAuthorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const s = await getKnowledgeStatus();
  return NextResponse.json({ latestVersion: s.latestVersion, lastSyncedVersion: s.lastSyncedVersion, needsRefresh: s.needsRefresh, lastRunAt: s.state.lastRunAt, lastStatus: s.state.lastStatus });
}
