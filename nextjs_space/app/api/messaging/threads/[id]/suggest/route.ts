export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { getInboxFlags } from '@/lib/messaging/flags';
import { isCrisisOrEmergency } from '@/lib/messaging/member-inbound';
import { suggestReply } from '@/lib/messaging/suggest';

// POST /api/messaging/threads/:id/suggest — one suggested reply for the composer (IN-05).
// Off until the AI privacy agreement is confirmed (D45), and never for a message that may be about a crisis.
export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!getInboxFlags().patientSuggest) return NextResponse.json({ error: 'Suggested replies are not available yet.' }, { status: 403 });
  const { id } = await ctx.params;
  const thread = await prisma.msgConversation.findFirst({
    where: { id, userId },
    // Every message the suggestion could read, not only the last one.
    select: { crisisAt: true, tags: true, messages: { where: { direction: 'inbound' }, orderBy: { createdAt: 'desc' }, take: 8, select: { body: true } } },
  });
  if (!thread) return NextResponse.json({ error: 'Thread not found.' }, { status: 404 });
  if (thread.crisisAt || thread.tags.includes('crisis') || thread.messages.some((m) => isCrisisOrEmergency(m.body))) {
    return NextResponse.json({ error: 'This message may be about a crisis. Read it and answer it yourself.' }, { status: 422 });
  }
  const r = await suggestReply(userId, id, session.user?.name ?? null);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 404 });
  return NextResponse.json({ suggestion: r.suggestion, source: r.source });
}
