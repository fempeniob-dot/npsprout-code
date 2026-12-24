export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { addNote, deleteNote, getThread } from '@/lib/messaging/conversations';

// POST /api/messaging/threads/:id/notes { body } — add an internal note (IN-05).
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { body?: string };
  const r = await addNote(userId, id, { body: String(body.body ?? ''), authorName: session.user?.name ?? null });
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  const thread = await getThread(userId, id);
  return NextResponse.json({ ok: true, thread });
}

// DELETE /api/messaging/threads/:id/notes { noteId }
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { noteId?: string };
  if (!body.noteId) return NextResponse.json({ error: 'Missing note.' }, { status: 400 });
  const r = await deleteNote(userId, body.noteId);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  const thread = await getThread(userId, id);
  return NextResponse.json({ ok: true, thread });
}
