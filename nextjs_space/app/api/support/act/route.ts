export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { allowMessage, cleanBody } from '@/lib/support/shared';
import { resolveActor, act, confirmPending } from '@/lib/support/ava-actions/runner';

/**
 * POST /api/support/act — Sprout action mode for signed-in users.
 * Body: { message?, history?, pageUrl?, confirm?: pendingId, cancel?: pendingId }
 * The audience (member | admin) is derived from the session + database role only.
 */
export async function POST(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  if (!allowMessage(`act:${userId}`, 12)) return NextResponse.json({ error: 'Too many requests at once — give me a moment.' }, { status: 429 });

  const actor = await resolveActor(userId);
  if (!actor) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const pageUrl = typeof body?.pageUrl === 'string' ? body.pageUrl.slice(0, 200) : null;

  const pendingId = typeof body?.confirm === 'string' ? body.confirm : typeof body?.cancel === 'string' ? body.cancel : null;
  if (pendingId) {
    try {
      const result = await confirmPending(actor, pendingId.slice(0, 64), typeof body?.confirm === 'string');
      return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
    } catch (e) {
      console.error('[support/act confirmation]', e);
      return NextResponse.json({ error: 'Could not confirm the result. Check outreach history before trying another send.' }, { status: 500 });
    }
  }

  const message = cleanBody(body?.message, 1000);
  if (!message) return NextResponse.json({ error: 'Tell me what to do first' }, { status: 400 });
  const history: { role: 'user' | 'assistant'; content: string }[] = Array.isArray(body?.history)
    ? body.history
        .filter((h: { role?: string; content?: string }) => (h?.role === 'user' || h?.role === 'assistant') && typeof h?.content === 'string')
        .slice(-6)
        .map((h: { role: 'user' | 'assistant'; content: string }) => ({ role: h.role, content: h.content.slice(0, 1200) }))
    : [];

  try {
    const result = await act(actor, message, history, pageUrl);
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[support/act]', e);
    return NextResponse.json({ handled: true, reply: '', cards: [{ kind: 'action', tool: 'act', label: 'Sprout', status: 'failed', summary: 'Something went wrong while doing that. Nothing else was changed.' }] }, { status: 200 });
  }
}
