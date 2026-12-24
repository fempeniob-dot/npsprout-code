export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getThread } from '@/lib/messaging/conversations';
import { mergeCandidates, mergeThreads } from '@/lib/messaging/merge';

// GET /api/messaging/threads/:id/merge?q= — threads this one can be merged with.
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await ctx.params;
  const q = req.nextUrl.searchParams.get('q') || '';
  return NextResponse.json({ candidates: await mergeCandidates(userId, id, q) });
}

// POST /api/messaging/threads/:id/merge { otherId } — folds `otherId` into this thread.
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { otherId?: string };
  if (!body.otherId) return NextResponse.json({ error: 'otherId is required' }, { status: 400 });
  const r = await mergeThreads(userId, id, String(body.otherId));
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  const thread = await getThread(userId, id);
  return NextResponse.json({ ok: true, thread });
}
