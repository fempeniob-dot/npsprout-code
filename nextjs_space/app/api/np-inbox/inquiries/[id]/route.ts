export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { asStage, getInquiry } from '@/lib/np-inbox/inquiries';

// GET /api/np-inbox/inquiries/:id — one inquiry (detail drawer).
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const item = await getInquiry(userId, id);
  if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ item });
}

// PATCH /api/np-inbox/inquiries/:id { stage?, notes? } — move the card / save a note.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;

  const existing = await prisma.lead.findFirst({ where: { id, userId, source: 'website' }, select: { id: true } });
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const data: Record<string, unknown> = {};
  if (body.stage != null) data.stage = asStage(body.stage);
  if (typeof body.notes === 'string') data.notes = body.notes.slice(0, 4000);
  if (!Object.keys(data).length) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });

  await prisma.lead.update({ where: { id }, data });
  const item = await getInquiry(userId, id);
  return NextResponse.json({ item });
}
