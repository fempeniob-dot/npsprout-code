export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { DirectoryRequestError, setAssistedRequest } from '@/lib/listings/assisted-request';
import { submissionPacket, memberListingStage } from '@/lib/listings/submission-packet';
import { autoAssignNewRequest } from '@/lib/listings/auto-assign';
import { prisma } from '@/lib/db';
import { normalizePlan, accountModelFor } from '@/lib/listings/registry';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import {
  DIRECTORY_CHANNELS,
  CHANNEL_BY_SLUG,
  FREE_LISTING_CAP,
} from '@/lib/listings/directory-channels';
import { MEMBER_VISIBLE_EVENT_KINDS, markListingsSeen, type MemberHistoryRow } from '@/lib/listings/server';
import { notifyListingRequestOnce } from '@/lib/listings/request-notify';
import { recordEvent } from '@/lib/analytics/server';
import { ACTIVATION_EVENTS } from '@/lib/analytics/events';
import { completenessFor } from '@/lib/listings/completeness';
import { ensureListingAccount } from '@/lib/listings/mailbox';

// Directory Listings opt-in API.
// GET  -> channels + this user's visibility prefs + plan + free-listing usage.
// POST -> toggle a single channel { channelSlug, visible } with plan gating.

async function getContext() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, plan: true, email: true, role: true, firstName: true, lastName: true, name: true },
  });
  if (!user) return null;
  return { member: user, userId: user.id, email: user.email, plan: normalizePlan(user.plan), isAdmin: user.role === 'admin', preview: freeUserPreviewActive(session) };
}

export async function GET() {
  try {
    const ctx = await getContext();
    if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Admin "Preview as new free user": present a true zero state — every directory off,
    // no statuses, no designated address. Real rows are never touched.
    if (ctx.preview) {
      return NextResponse.json({
        plan: 'free', isAdmin: ctx.isAdmin, isPaid: false, freeCap: FREE_LISTING_CAP, freeEnabled: 0,
        channels: DIRECTORY_CHANNELS.map((c) => ({
          ...c, visible: false, status: null, profileUrl: null, markedLiveAt: null, lastAuditAt: null,
          requestedAt: null, teamUpdate: null, history: [], verifiedAt: null, verifiedBy: null, napScore: null,
          lastAuditFound: null, visits30d: 0, completeness: null,
          accountEmail: null, accountModel: accountModelFor(c.slug), handedOver: false, handedOverAt: null, handoverReadyAt: null,
        })),
      });
    }

    const prefs = await prisma.directoryListingPref.findMany({
      where: { userId: ctx.userId },
      select: { channelSlug: true, visible: true },
    });
    const prefMap: Record<string, boolean> = {};
    for (const p of prefs) prefMap[p.channelSlug] = p.visible;

    // Fulfilment status for each opted-in channel (Requested -> Submitted -> Live).
    const statuses = await prisma.listingStatus.findMany({
      where: { userId: ctx.userId },
      select: {
        platform: true,
        status: true,
        profileUrl: true,
        markedLiveAt: true,
        lastAuditAt: true,
        assistRequestedAt: true,
        npUpdate: true,
        lastAuditFound: true,
        verifiedAt: true,
        verifiedBy: true,
        napScore: true,
        accountEmail: true,
        handedOverAt: true,
        handoverReadyAt: true,
      },
    });
    const statusMap: Record<string, (typeof statuses)[number]> = {};
    for (const s of statuses) statusMap[s.platform] = s;

    // Member-visible timeline per channel (what our team did and when). Internal rep notes excluded.
    const eventRows = await prisma.listingEvent
      .findMany({
        where: { userId: ctx.userId, kind: { in: MEMBER_VISIBLE_EVENT_KINDS } },
        orderBy: { createdAt: 'desc' },
        take: 300,
        select: { id: true, publisher: true, kind: true, fromStatus: true, toStatus: true, actorType: true, note: true, createdAt: true },
      })
      .catch(() => [] as MemberHistoryRow[]);
    const historyMap: Record<string, MemberHistoryRow[]> = {};
    for (const e of eventRows) {
      const list = historyMap[e.publisher] || (historyMap[e.publisher] = []);
      if (list.length < 20) list.push(e);
    }

    // Visits each live listing sent to the member in the last 30 days (tracked outbound clicks).
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const clickRows = await prisma.listingClick
      .groupBy({ by: ['publisher'], where: { userId: ctx.userId, createdAt: { gte: since } }, _count: { _all: true } })
      .catch(() => [] as { publisher: string; _count: { _all: number } }[]);
    const clicksMap: Record<string, number> = {};
    for (const c of clickRows) clicksMap[c.publisher] = c._count._all;

    const profile = await prisma.practiceProfile
      .findUnique({
        where: { userId: ctx.userId },
        select: {
          practiceName: true, phone: true, streetAddress: true, zipCode: true, officeZip: true, npi: true, licenseNumber: true,
          licenseStates: true, states: true, bio: true, specialties: true, topSpecialties: true, insurances: true, insurancePanels: true,
          feeModel: true, feeModels: true, hasHeadshot: true, logoUrl: true, education: true, languages: true, ageGroups: true,
          deliveryModes: true, acceptingNewPatients: true, bookingLink: true, website: true, officeHours: true, credentials: true,
        },
      })
      .catch(() => null);

    // Member is looking at their requests now — stamp "seen" for the admin drawer (best-effort).
    void markListingsSeen(ctx.userId);

    const isPaid = ctx.plan !== 'free';
    const freeEnabled = DIRECTORY_CHANNELS.filter(
      (c) => c.tier === 'free' && prefMap[c.slug],
    ).length;

    return NextResponse.json({
      plan: ctx.plan,
      isAdmin: ctx.isAdmin,
      isPaid,
      freeCap: FREE_LISTING_CAP,
      freeEnabled,
      channels: DIRECTORY_CHANNELS.map((c) => {
        const s = statusMap[c.slug];
        return {
          ...c,
          visible: prefMap[c.slug] ?? false,
          status: s?.status ?? null,
          profileUrl: s?.profileUrl ?? null,
          markedLiveAt: s?.markedLiveAt ?? null,
          lastAuditAt: s?.lastAuditAt ?? null,
          requestedAt: s?.assistRequestedAt ?? null,
          teamUpdate: s?.npUpdate ?? null,
          history: historyMap[c.slug] ?? [],
          verifiedAt: s?.verifiedAt ?? null,
          verifiedBy: s?.verifiedBy ?? null,
          napScore: s?.napScore ?? null,
          lastAuditFound: s?.lastAuditFound ?? null,
          visits30d: clicksMap[c.slug] ?? 0,
          completeness: completenessFor(c.slug, profile),
          missingInformation: submissionPacket(ctx.member, profile, s?.accountEmail ?? null).missing,
          progressLabel: memberListingStage(s?.status, submissionPacket(ctx.member, profile, s?.accountEmail ?? null).missing),
          accountEmail: s?.accountEmail ?? null,
          accountModel: accountModelFor(c.slug),
          handedOver: !!s?.handedOverAt,
          handedOverAt: s?.handedOverAt ?? null,
          handoverReadyAt: s?.handoverReadyAt ?? null,
        };
      }),
    });
  } catch (err) {
    console.error('[directory][GET]', err);
    return NextResponse.json({ error: 'Failed to load directory' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getContext();
    if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    if (ctx.preview) return NextResponse.json({ error: 'Preview mode cannot create listing requests.' }, { status: 403 });
    const body = await req.json().catch(() => ({}));
    const channelSlug = String(body?.channelSlug ?? '');
    if (typeof body?.visible !== 'boolean') return NextResponse.json({ error: 'visible must be true or false' }, { status: 400 });
    const visible = body.visible;

    const channel = CHANNEL_BY_SLUG[channelSlug];
    if (!channel) {
      return NextResponse.json({ error: 'Unknown channel' }, { status: 400 });
    }

    const result = await setAssistedRequest({ userId: ctx.userId, email: ctx.email, channelSlug, visible, isPaid: ctx.plan !== 'free' });
    if (visible) {
      try { await ensureListingAccount(ctx.userId, channelSlug); }
      catch (e) { console.error('[directory] listings address failed', e); }
      await autoAssignNewRequest(ctx.userId, channelSlug).catch(e => console.error('[directory] assignment pending', e));
      if (result.newRequest) {
        await notifyListingRequestOnce({ userId: ctx.userId, platform: channelSlug, publisherName: channel.name, now: new Date() })
          .catch(e => console.error('[directory] request notification failed', e));
        await recordEvent(ctx.userId, ACTIVATION_EVENTS.LISTING_ASSIST_REQUESTED, { publisher: channelSlug })
          .catch(e => console.error('[directory] analytics failed', e));
      }
    }
    const [profile, account] = await Promise.all([
      prisma.practiceProfile.findUnique({ where: { userId: ctx.userId } }),
      prisma.listingStatus.findUnique({ where: { userId_platform: { userId: ctx.userId, platform: channelSlug } }, select: { accountEmail: true, npUpdate: true } }),
    ]);
    const packet = submissionPacket(ctx.member, profile, account?.accountEmail ?? null);
    return NextResponse.json({ ok: true, channelSlug, visible, freeEnabled: result.freeEnabled, status: result.status,
      requestedAt: result.requestedAt, accountEmail: packet.accountEmail, missingInformation: packet.missing,
      progressLabel: memberListingStage(result.status, packet.missing), teamUpdate: account?.npUpdate ?? null });
  } catch (err) {
    if (err instanceof DirectoryRequestError) return NextResponse.json({ error: err.code, message: err.message }, { status: err.status });
    console.error('[directory][POST]', err);
    return NextResponse.json({ error: 'Failed to update directory' }, { status: 500 });
  }
}
