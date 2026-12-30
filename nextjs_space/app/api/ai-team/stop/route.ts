export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { requestStop } from '@/lib/ai-team/engine';

/** POST /api/ai-team/stop { agentId } — asks the running turn to stop before its next step. */
export async function POST(req: NextRequest) {
  const userId = (await auth())?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { agentId?: unknown };
  const ok = typeof body.agentId === 'string' && (await requestStop(userId, body.agentId));
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Nothing is running to stop.' }, { status: 404 });
}
