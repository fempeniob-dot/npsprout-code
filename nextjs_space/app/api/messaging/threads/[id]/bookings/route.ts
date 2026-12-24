export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { addBooking, getThread, updateBooking } from '@/lib/messaging/conversations';

// POST /api/messaging/threads/:id/bookings { startsAt, note? } — add a visit for this contact (IN-04).
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { startsAt?: string; note?: string | null };
  if (!body.startsAt) return NextResponse.json({ error: 'Pick a date and time for the visit.' }, { status: 400 });
  const r = await addBooking(userId, id, { startsAt: body.startsAt, note: body.note ?? null, createdBy: session.user?.name ?? null });
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  const thread = await getThread(userId, id);
  return NextResponse.json({ ok: true, thread });
}

// PATCH /api/messaging/threads/:id/bookings { bookingId, status?, startsAt? }
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { bookingId?: string; status?: string; startsAt?: string };
  if (!body.bookingId) return NextResponse.json({ error: 'Missing booking.' }, { status: 400 });
  const status = ['scheduled', 'completed', 'cancelled', 'no_show'].includes(body.status ?? '') ? (body.status as 'scheduled' | 'completed' | 'cancelled' | 'no_show') : undefined;
  const r = await updateBooking(userId, body.bookingId, { status, startsAt: body.startsAt });
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  const thread = await getThread(userId, id);
  return NextResponse.json({ ok: true, thread });
}
