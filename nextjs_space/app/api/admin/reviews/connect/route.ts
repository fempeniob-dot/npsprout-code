export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { searchPlaces, syncReviews } from '@/lib/reviews/server';

export async function GET(req: NextRequest) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const q = (req.nextUrl.searchParams.get('q') || '').slice(0, 160);
  if (!process.env.GOOGLE_PLACES_API_KEY) return NextResponse.json({ error: 'Google key not configured.' }, { status: 503 });
  try {
    return NextResponse.json({ places: await searchPlaces(q) });
  } catch {
    return NextResponse.json({ error: 'Could not reach Google.' }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const body = await req.json().catch(() => ({}));
  const placeId = String(body?.placeId || '').trim();
  if (!placeId) return NextResponse.json({ error: 'Pick a listing first.' }, { status: 400 });
  const userId = gate.admin.id;
  const result = await syncReviews(userId, placeId);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });
  await prisma.practiceProfile.upsert({
    where: { userId },
    create: { userId, googlePlaceId: placeId, practiceName: result.place.name || undefined },
    update: { googlePlaceId: placeId },
  });
  return NextResponse.json({ ok: true, added: result.added, place: result.place.name });
}

export async function DELETE() {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  await prisma.practiceProfile.updateMany({ where: { userId: gate.admin.id }, data: { googlePlaceId: null } });
  return NextResponse.json({ ok: true });
}
