export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getThread, replyToThread } from '@/lib/messaging/conversations';

// POST /api/messaging/threads/:id/reply { body } | { templateId, params?: string[] }  (WhatsApp after the 24h window)
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { body?: string; templateId?: string; params?: unknown };
  const r = await replyToThread(userId, id, {
    body: String(body.body || ''),
    authorName: session?.user?.name ?? null,
    templateId: body.templateId ? String(body.templateId) : null,
    params: Array.isArray(body.params) ? body.params.map(String) : [],
  });
  if (!r.ok) return NextResponse.json({ error: r.error, windowClosed: 'windowClosed' in r ? r.windowClosed : false }, { status: 400 });
  const thread = await getThread(userId, id);
  return NextResponse.json({ ok: true, deliveryStatus: r.deliveryStatus, warning: r.error, thread });
}
