export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSupportAgent } from '@/lib/support/require-agent';
import { queueForAgent, todayStats } from '@/lib/support/agent-query';
import { getSupportSettings } from '@/lib/support/settings';
import { agentPresenceList } from '@/lib/support/conversations';

/** GET /api/support/agent — queue + mine + closed today + stats. Polled every 10s. Also records presence. */
export async function GET() {
  const { me, response } = await requireSupportAgent();
  if (!me) return response;
  await prisma.supportPresence.upsert({ where: { userId: me.id }, create: { userId: me.id, lastSeenAt: new Date() }, update: { lastSeenAt: new Date() } });
  const [lists, stats, settings, agents] = await Promise.all([queueForAgent(me.id), todayStats(), getSupportSettings(), agentPresenceList()]);
  return NextResponse.json({ me, ...lists, stats, slaMinutes: settings.slaMinutes, snippets: settings.snippets, agents });
}
