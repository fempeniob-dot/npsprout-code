export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { fetchPlaceSnapshot, median, reviewLinkFor, syncReviews, REMINDER_AFTER_DAYS } from '@/lib/reviews/server';

const SYNC_EVERY_MS = 15 * 60 * 1000;
const lastSync = new Map<string, number>();

export async function GET(req: NextRequest) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const userId = gate.admin.id;
  const force = req.nextUrl.searchParams.get('sync') === '1';

  const profile = await prisma.practiceProfile.findUnique({
    where: { userId },
    select: { googlePlaceId: true, practiceName: true, phone: true },
  });
  const placeId = profile?.googlePlaceId || null;

  let place: { name: string; rating: number | null; count: number; mapsUrl: string | null } | null = null;
  let syncError: string | null = null;
  if (placeId) {
    const stale = Date.now() - (lastSync.get(userId) || 0) > SYNC_EVERY_MS;
    if (force || stale) {
      const r = await syncReviews(userId, placeId);
      if (r.ok) {
        lastSync.set(userId, Date.now());
        place = { name: r.place.name, rating: r.place.rating, count: r.place.count, mapsUrl: r.place.mapsUrl };
      } else syncError = r.error;
    }
    if (!place) {
      const snap = await fetchPlaceSnapshot(placeId);
      if (snap.ok) place = { name: snap.place.name, rating: snap.place.rating, count: snap.place.count, mapsUrl: snap.place.mapsUrl };
    }
  }

  const [reviews, requests] = await Promise.all([
    prisma.practiceReview.findMany({ where: { userId }, orderBy: { publishedAt: 'desc' }, take: 100 }),
    prisma.reviewRequest.findMany({ where: { userId }, orderBy: { sentAt: 'desc' }, take: 100 }),
  ]);

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const replyHours = reviews
    .filter((r) => r.repliedAt)
    .map((r) => (r.repliedAt!.getTime() - r.publishedAt.getTime()) / 36e5)
    .filter((h) => h >= 0);
  const reviewed = requests.filter((r) => r.status === 'reviewed').length;
  const avgLocal = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null;

  return NextResponse.json({
    connected: Boolean(placeId),
    placeId,
    place,
    syncError,
    practiceName: profile?.practiceName || place?.name || '',
    reviewLink: placeId ? reviewLinkFor(placeId) : null,
    reminderAfterDays: REMINDER_AFTER_DAYS,
    metrics: {
      avgRating: place?.rating ?? avgLocal,
      total: place?.count ?? reviews.length,
      newThisMonth: reviews.filter((r) => r.publishedAt >= monthStart).length,
      requestsSent: requests.length,
      requestsReviewedPct: requests.length ? Math.round((reviewed / requests.length) * 100) : null,
      medianReplyHours: median(replyHours),
      needsReply: reviews.filter((r) => r.replyStatus === 'needs_reply' || r.replyStatus === 'drafted').length,
    },
    reviews,
    requests,
  });
}
