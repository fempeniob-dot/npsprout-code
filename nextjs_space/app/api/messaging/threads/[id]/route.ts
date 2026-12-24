export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getThread, updateThread } from '@/lib/messaging/conversations';
import { setHandling } from '@/lib/messaging/handling';

// GET /api/messaging/threads/:id — full thread; marks it read.
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await ctx.params;
  const thread = await getThread(userId, id, { markRead: true });
  if (!thread) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ thread });
}

// PATCH /api/messaging/threads/:id { assignedToId?, status?, contactName? }
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as {
    assignedToId?: string | null;
    status?: 'open' | 'closed';
    contactName?: string | null;
    contactStatus?: string;
    smsConsent?: string;
    tags?: unknown;
    handling?: string;
  };
  const patch: Parameters<typeof updateThread>[2] = {};
  if ('assignedToId' in body) patch.assignedToId = body.assignedToId || null;
  if (body.status === 'open' || body.status === 'closed') patch.status = body.status;
  if ('contactName' in body) patch.contactName = typeof body.contactName === 'string' ? body.contactName.slice(0, 80) : null;
  if (body.contactStatus === 'new' || body.contactStatus === 'patient' || body.contactStatus === 'closed') patch.contactStatus = body.contactStatus;
  if (body.smsConsent === 'opted_in' || body.smsConsent === 'opted_out') {
    patch.smsConsent = body.smsConsent;
    patch.staffName = session.user?.name ?? null;
  }
  if (Array.isArray(body.tags)) patch.tags = body.tags.filter((t): t is string => typeof t === 'string').slice(0, 20);
  if (body.handling === 'staff' || body.handling === 'ai') {
    const h = await setHandling(userId, id, body.handling, session.user?.name ?? null);
    if (!h.ok) return NextResponse.json({ error: h.error }, { status: 400 });
  }
  const r = await updateThread(userId, id, patch);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  const thread = await getThread(userId, id);
  return NextResponse.json({ thread });
}
