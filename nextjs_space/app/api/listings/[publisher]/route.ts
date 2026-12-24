export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { getPublisher, canSelfServe, canRequestAssist, normalizePlan } from '@/lib/listings/registry';
import { logListingEvent } from '@/lib/listings/events';

function isHttpUrl(s: string) {
  try { const u = new URL(s); return u.protocol === 'http:' || u.protocol === 'https:'; } catch { return false; }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ publisher: string }> }) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = session.user.id;
    const pub = getPublisher((await params).publisher);
    if (!pub) return NextResponse.json({ error: 'Unknown directory' }, { status: 404 });

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { plan: true } });
    const plan = normalizePlan(user?.plan);
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '');
    const where = { userId_platform: { userId, platform: pub.slug } };
    const existing = await prisma.listingStatus.findUnique({ where });
    const actor = session.user.email || userId;
    const ev = (kind: 'requested' | 'cancelled' | 'self_live' | 'self_start' | 'reset', toStatus: string, note?: string | null) =>
      logListingEvent({ userId, publisher: pub.slug, kind, actor, actorType: 'np', fromStatus: existing?.status || 'not_started', toStatus, note: note || null });

    if (existing?.lane === 'assisted' && ['start', 'reset'].includes(action)) return NextResponse.json({ error: 'Manage this assisted request from Directory Listings or ask the team to reset it.' }, { status: 409 });

    if (action === 'start') {
      if (!canSelfServe(plan, pub)) return NextResponse.json({ error: `Self-serve for ${pub.name} is on the ${pub.minPlan === 'pro' ? 'Pro' : 'Starter'} plan.`, upgrade: pub.minPlan }, { status: 403 });
      const row = await prisma.listingStatus.upsert({
        where,
        update: { status: existing?.status === 'live' ? 'live' : 'in_progress', lane: 'self' },
        create: { userId, platform: pub.slug, status: 'in_progress', lane: 'self' },
      });
      if (existing?.status !== 'live' && existing?.status !== 'in_progress') await ev('self_start', 'in_progress');
      return NextResponse.json({ ok: true, row });
    }

    if (action === 'mark-live') {
      if (existing?.lane === 'assisted') return NextResponse.json({ error: 'The team must confirm the live profile URL for an assisted request.' }, { status: 403 });
      const profileUrl = String(body?.profileUrl || '').trim();
      if (pub.acceptsLink === false && !profileUrl) {
        // Some directories have no public profile URL — allow marking live without one.
      } else if (profileUrl && !isHttpUrl(profileUrl)) {
        return NextResponse.json({ error: 'Paste the full https:// link to your live profile.' }, { status: 400 });
      } else if (!profileUrl) {
        return NextResponse.json({ error: 'Paste the link to your live profile so we can track it.' }, { status: 400 });
      }
      const row = await prisma.listingStatus.upsert({
        where,
        update: { status: 'live', profileUrl: profileUrl || null, markedLiveAt: new Date() },
        create: { userId, platform: pub.slug, status: 'live', lane: 'self', profileUrl: profileUrl || null, markedLiveAt: new Date() },
      });
      await ev('self_live', 'live', profileUrl || null);
      const liveCount = await prisma.listingStatus.count({ where: { userId, status: 'live' } });
      if (liveCount === 1) {
        await prisma.userMilestone.create({ data: { userId, milestone: 'first_listing_live', metadata: { publisher: pub.slug } } }).catch(() => null);
      }
      return NextResponse.json({ ok: true, row });
    }

    if (action === 'request-assist') {
      if (!canRequestAssist(plan, pub)) return NextResponse.json({ error: `"Have us do it" for ${pub.name} is part of the Pro plan.`, upgrade: 'pro' }, { status: 403 });
      if (existing && ['assist_requested', 'assist_in_progress', 'needs_np_action', 'submitted', 'live'].includes(existing.status)) return NextResponse.json({ ok: true, row: existing });
      const npNote = String(body?.npNote || '').slice(0, 1000);
      const row = await prisma.listingStatus.upsert({
        where,
        update: { status: 'assist_requested', lane: 'assisted', assistRequestedAt: new Date(), npNote: npNote || null },
        create: { userId, platform: pub.slug, status: 'assist_requested', lane: 'assisted', assistRequestedAt: new Date(), npNote: npNote || null },
      });
      await ev('requested', 'assist_requested', npNote || null);
      return NextResponse.json({ ok: true, row });
    }

    if (action === 'cancel-assist') {
      if (!existing || existing.lane !== 'assisted') return NextResponse.json({ error: 'No open request' }, { status: 400 });
      if (['assist_in_progress', 'submitted', 'live'].includes(existing.status)) return NextResponse.json({ error: 'A team member is already working on this — message us to cancel.' }, { status: 409 });
      const row = await prisma.listingStatus.update({ where, data: { status: 'not_started', lane: 'self', assistRequestedAt: null, npNote: null } });
      await ev('cancelled', 'not_started');
      return NextResponse.json({ ok: true, row });
    }

    if (action === 'reset') {
      if (existing) {
        await prisma.listingStatus.update({ where, data: { status: 'not_started', lane: 'self', profileUrl: null, markedLiveAt: null } });
        await ev('reset', 'not_started');
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e: any) {
    console.error('[listings publisher POST]', e);
    return NextResponse.json({ error: e?.message || 'Request failed' }, { status: 500 });
  }
}
