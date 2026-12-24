export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { suggestReply } from '@/lib/messaging/suggest';

// POST /api/messaging/threads/:id/suggest — one suggested reply for the composer (IN-05).
export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await ctx.params;
  const r = await suggestReply(userId, id, session.user?.name ?? null);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 404 });
  return NextResponse.json({ suggestion: r.suggestion, source: r.source });
}
