export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { discoverPartnersCached } from '@/lib/lead-pool/service';
import { countPhone75, coverageMeta, DISCOVER_EVENT } from '@/lib/lead-pool/discover-stats';
import { atLimit, getPlanLimits } from '@/lib/plan-limits';
import { hideRejectedForUser } from '@/lib/coref/feedback';
import { freeUserPreviewActive } from '@/lib/preview-actor';

/**
 * Real-partner discovery (Referral pillar §4.1).
 * Orchestrates the NPI registry + Google Places, dedupes, drops contacts
 * already in the member's CRM and ranks by fit. Every row returned has a
 * real identifier (NPI or Google place id) — nothing here is generated.
 *
 * Body (all optional, falls back to the practice profile):
 *   { zipCode, states: string[], limit }
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const profile = user.practiceProfile;
    const body = await request.json().catch(() => ({} as any));
    const zipCode = (typeof body?.zipCode === 'string' && body.zipCode.trim()) || profile?.zipCode || '';
    const states = (Array.isArray(body?.states) && body.states.length > 0 ? body.states : profile?.states) || [];

    if (!zipCode) {
      return NextResponse.json({
        error: 'no_zip',
        message: 'Add your ZIP code in Settings → Practice Profile so we can find real providers near you.',
      }, { status: 400 });
    }

    // Daily search quota (plan-limits.ts) — counted from today's UserEvent rows.
    const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
    const searchesToday = await prisma.userEvent.count({
      where: { userId: user.id, eventType: 'core_action', eventName: 'referral_discovery_search', createdAt: { gte: dayStart } },
    }).catch(() => 0);
    if (atLimit(user.plan, 'dailySearches', searchesToday)) {
      return NextResponse.json({
        error: 'limit_reached',
        message: `You've used today's ${getPlanLimits(user.plan).dailySearches} partner searches on the ${user.plan} plan. Try again tomorrow or upgrade.`,
      }, { status: 403 });
    }

    const existingContacts = await prisma.referralContact.findMany({
      where: { userId: user.id },
      select: { name: true, phone: true, placeId: true, npi: true },
    });

    // Combined, cache-first engine: reads the shared Lead Pool first, calls the
    // live NPI + Google sources only for gaps, and writes everything back so the
    // next member (and admin) reuse it without paying the third parties again.
    const result = await discoverPartnersCached({
      zipCode,
      state: states[0] || undefined,
      specialties: profile?.specialties ?? [],
      existing: {
        names: existingContacts.map((c) => c.name).filter(Boolean),
        phones: existingContacts.map((c) => c.phone || '').filter(Boolean),
        placeIds: existingContacts.map((c) => c.placeId || '').filter(Boolean),
        npis: existingContacts.map((c) => c.npi || '').filter(Boolean),
      },
      // 'serper' = Google Maps area sweep (metered against the monthly search cap).
      sources: ['npi', 'google', 'serper'],
      limit: Math.min(Number(body?.limit) || 100, 100),
      googleApiKey: process.env.GOOGLE_PLACES_API_KEY || null,
    });
    // Details this member rejected earlier stay hidden for them. The New Free User preview
    // starts from zero, so no saved rejections apply there.
    if (!freeUserPreviewActive(session)) await hideRejectedForUser(user.id, result.providers);

    await prisma.userEvent.create({
      data: {
        userId: user.id,
        eventType: 'core_action',
        eventName: DISCOVER_EVENT,
        // Coverage fields feed the admin Discover baseline (lib/lead-pool/discover-stats.ts).
        metadata: JSON.stringify({ zipCode, sources: result.stats.sourcesUsed, cacheHits: result.stats.cacheHits, ...coverageMeta({ ...result.stats, providersWithPhone75: countPhone75(result.providers) }, result.providers.length) }),
      },
    }).catch(() => undefined);

    return NextResponse.json({
      providers: result.providers,
      stats: result.stats,
      zipCode,
      source: result.stats.servedFromCache ? 'lead-pool-cache' : 'lead-pool-combined',
    });
  } catch (error) {
    console.error('Partner discovery error:', error);
    return NextResponse.json({ error: 'Discovery failed' }, { status: 500 });
  }
}
