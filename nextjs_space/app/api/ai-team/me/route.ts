export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { AI_AGENTS } from '@/lib/ai-team/agents';
import { agentStatuses, pendingApprovals, weeklyPlan } from '@/lib/ai-team/server';

/** GET /api/ai-team/me — agents with live status, this week's plan and pending approvals count. */
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  const approvals = await pendingApprovals(userId);
  const [statuses, plan] = await Promise.all([agentStatuses(userId, approvals), weeklyPlan(userId)]);
  return NextResponse.json({
    agents: AI_AGENTS.map((a) => ({ id: a.id, status: statuses[a.id] })),
    plan,
    approvals: approvals.length,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
