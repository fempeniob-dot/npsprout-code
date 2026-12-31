export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { getThread, replyToThread } from '@/lib/messaging/conversations';
import type { ThreadReplyResponse } from '@/lib/messaging/channel-contracts';

// POST /api/messaging/threads/:id/reply { body, clientRequestId?, via?: 'channel' | 'email' } | { templateId, params?: string[], clientRequestId? }  (WhatsApp)
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (freeUserPreviewActive(session)) return NextResponse.json({ error: 'Changes cannot be saved in preview mode.' }, { status: 403 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { body?: string; templateId?: string; params?: unknown; clientRequestId?: unknown; via?: unknown };
  const r = await replyToThread(userId, id, {
    body: String(body.body || ''),
    authorName: session?.user?.name ?? null,
    templateId: body.templateId ? String(body.templateId) : null,
    params: Array.isArray(body.params) ? body.params : [],
    clientRequestId: body.clientRequestId ? String(body.clientRequestId) : null,
    via: body.via === 'email' || body.via === 'channel' ? body.via : null,
  });
  if (!r.ok) return NextResponse.json({ error: r.error, windowClosed: 'windowClosed' in r ? r.windowClosed : false }, { status: 'notFound' in r ? 404 : 400 });
  // The message may be out, so a problem with reading the thread must not look like a failed reply. A join may have moved it to another thread.
  const thread = await getThread(userId, r.threadId).catch((e: unknown) => {
    console.error('[messaging] thread not read after a reply', e instanceof Error ? e.name : 'error');
    return null;
  });
  // "queued" is another request with the same id that is still sending.
  const pending = r.deliveryStatus === 'queued';
  const answer: ThreadReplyResponse = {
    ok: true,
    deliveryStatus: pending ? 'sent' : (r.deliveryStatus as ThreadReplyResponse['deliveryStatus']),
    ...('deduplicated' in r ? { deduplicated: true } : {}),
    ...('uncertain' in r ? { uncertain: true } : {}),
    warning: pending ? 'This reply is still being sent. Check the conversation in a moment.' : r.error,
    thread,
  };
  return NextResponse.json(answer);
}
