export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { cancelJob, resumeJobs, retryJob, seenJob } from '@/lib/ai-team/engine';
import { jobViews } from '@/lib/ai-team/job-store';

const headers = { 'Cache-Control': 'private, no-store' };

/** GET: what this member's agents are doing, and what ended while they were away. Reads only. */
export async function GET() {
  const userId = (await auth())?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401, headers });
  return NextResponse.json({ jobs: await jobViews(userId) }, { headers });
}

/**
 * POST { action: 'look' | 'cancel' | 'again' | 'seen', id? }
 * `look` closes work whose server went away and starts the next one waiting. The others are about one of
 * the member's own requests. Every answer carries the list as it is now.
 */
export async function POST(req: NextRequest) {
  const userId = (await auth())?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401, headers });
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return NextResponse.json({ error: 'Not allowed from another site.' }, { status: 403, headers });
  const { action, id } = (await req.json().catch(() => ({}))) as { action?: unknown; id?: unknown };
  let ok = true;
  if (action === 'look') await resumeJobs(userId);
  else if (typeof id !== 'string' || !id) return NextResponse.json({ error: 'Which request?' }, { status: 400, headers });
  else if (action === 'cancel') ok = await cancelJob(userId, id);
  else if (action === 'again') ok = await retryJob(userId, id);
  else if (action === 'seen') ok = await seenJob(userId, id);
  else return NextResponse.json({ error: 'Unknown action.' }, { status: 400, headers });
  return NextResponse.json({ ok, jobs: await jobViews(userId) }, { status: ok ? 200 : 409, headers });
}
