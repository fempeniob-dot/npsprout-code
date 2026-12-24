export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { addSavedReply, listSavedReplies, removeSavedReply, updateSavedReply } from '@/lib/messaging/conversations';

// Saved replies for the signed-in practice (IN-05).
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ savedReplies: await listSavedReplies(userId) });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { title?: string; body?: string };
  const r = await addSavedReply(userId, { title: String(body.title ?? ''), body: String(body.body ?? '') });
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  return NextResponse.json({ ok: true, id: r.id, savedReplies: await listSavedReplies(userId) });
}

export async function PATCH(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { id?: string; title?: string; body?: string };
  if (!body.id) return NextResponse.json({ error: 'Missing saved reply.' }, { status: 400 });
  const r = await updateSavedReply(userId, body.id, { title: body.title, body: body.body });
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  return NextResponse.json({ ok: true, savedReplies: await listSavedReplies(userId) });
}

export async function DELETE(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { id?: string };
  if (!body.id) return NextResponse.json({ error: 'Missing saved reply.' }, { status: 400 });
  const r = await removeSavedReply(userId, body.id);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  return NextResponse.json({ ok: true, savedReplies: await listSavedReplies(userId) });
}
