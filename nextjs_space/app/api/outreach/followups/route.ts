export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireSender } from '@/lib/outreach/session';
import { prisma } from '@/lib/db';
import { publicBaseUrl } from '@/lib/outreach/send';
import { listFollowups, markFollowupSeen, refreshPreview, type ApprovedFollowups } from '@/lib/outreach/followups';

/**
 * GET /api/outreach/followups[?runId=|?contactId=] → { runs } for the signed-in member. Stop, pause and resume use sequences/runs/[id].
 * GET /api/outreach/followups?messageId= → { preview } of emails that still wait for approval, with today's dates and problems.
 */
export async function GET(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const q = new URL(req.url).searchParams;
  const messageId = q.get('messageId');
  if (messageId) {
    const msg = await prisma.copilotMessage.findFirst({ where: { id: messageId, conversation: { userId: user.id } }, select: { meta: true } });
    const pending = (msg?.meta as Record<string, any> | null)?.pendingAction;
    const preview = pending?.tool === 'np_start_followups' && pending.status === 'pending' ? await refreshPreview(user.id, pending.payload?.plan as ApprovedFollowups, publicBaseUrl(req)) : null;
    return preview ? NextResponse.json({ preview }) : NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }
  return NextResponse.json({ runs: await listFollowups(user, { runId: q.get('runId') || undefined, contactId: q.get('contactId') || undefined, baseUrl: publicBaseUrl(req) }) });
}

/** POST /api/outreach/followups { runId, action: 'seen' } closes the message about a reply or an opt-out. */
export async function POST(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const b = await req.json().catch(() => ({}));
  if (b.action !== 'seen' || typeof b.runId !== 'string') return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  return (await markFollowupSeen(user.id, b.runId)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Not found.' }, { status: 404 });
}
