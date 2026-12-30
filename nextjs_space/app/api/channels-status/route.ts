export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { agentChatOpen } from '@/lib/feature-access';
import { REVIEW_BUTTON, REVIEW_CHAT_HREF, REVIEW_STEP_ACTIONS, REVIEW_TASKS } from '@/lib/task-links';

/**
 * GET /api/channels-status
 * Returns the activation status of the 6 core marketing "growth channels".
 * Used by the dashboard "Channels Activated" momentum card and the guided
 * first-run experience so an NP always knows where they are and what's next.
 * Computed defensively from data we already collect — no new tables.
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const profile = user.practiceProfile;

    // Pull the signals in parallel, each guarded so one failure can't sink the rest.
    const [milestoneRows, referringCount, website, gbp, liveListings, reviewTasksDone, chat] = await Promise.all([
      prisma.userMilestone.findMany({ where: { userId: user.id }, select: { milestone: true } }).catch(() => []),
      prisma.referralContact.count({ where: { userId: user.id } }).catch(() => 0),
      prisma.websiteSettings.findUnique({ where: { userId: user.id }, select: { published: true } }).catch(() => null),
      prisma.gbpAutopilot.findUnique({ where: { userId: user.id }, select: { enabled: true } }).catch(() => null),
      prisma.listingStatus.count({ where: { userId: user.id, status: 'live' } }).catch(() => 0),
      prisma.actionLog.count({ where: { userId: user.id, completed: true, actionType: { in: REVIEW_STEP_ACTIONS } } }).catch(() => 0),
      agentChatOpen(user.id).catch(() => false),
    ]);

    const m = new Set((milestoneRows as { milestone: string }[]).map((r) => r.milestone));

    const ptActive = m.has('pt_profile_optimized') || m.has('first_bio_generated') || !!profile?.ptProfileUrl || (profile?.topSpecialties || []).length >= 3;
    const gbpActive = !!gbp?.enabled || m.has('gbp_autopilot_enabled') || m.has('first_gbp_post') || m.has('gbp_post_approved');
    const referralActive = (referringCount || 0) > 0 || m.has('first_referral_added');
    const websiteActive = !!website?.published; // "Active" says the site is live, so only the saved setting counts
    const reviewsActive = m.has('first_review_request') || m.has('review_request') || m.has('review_respond') || reviewTasksDone > 0;
    const directoriesActive = (liveListings || 0) > 0 || m.has('first_listing_live');

    const channels = [
      {
        id: 'psych_today',
        label: 'Psychology Today',
        blurb: 'Your profile is optimized to show up in patient searches.',
        cta: 'Optimize my profile',
        href: '/psych-today#easy-start',
        active: ptActive,
      },
      {
        id: 'google',
        label: 'Google Business',
        blurb: 'Your Google profile stays active with monthly posts.',
        cta: 'Activate Google',
        href: '/community-groups#easy-start',
        active: gbpActive,
      },
      {
        id: 'referrals',
        label: 'Referral Network',
        blurb: 'Local providers who send patients your way.',
        cta: 'Discover partners',
        href: '/referrals?tab=discover',
        active: referralActive,
      },
      {
        id: 'website',
        label: 'Practice Website',
        blurb: 'A professional site patients can find and book from.',
        cta: 'Open My Website',
        href: '/my-website',
        active: websiteActive,
      },
      {
        id: 'reviews',
        label: 'Reviews',
        blurb: REVIEW_TASKS.review_request.text,
        cta: chat ? REVIEW_BUTTON : 'Open the course',
        href: chat ? REVIEW_CHAT_HREF : '/learning/getting-reviews',
        active: reviewsActive,
      },
      {
        id: 'directories',
        label: 'Directory Listings',
        blurb: 'Listed where patients search, with copy from your profile.',
        cta: 'Check my listings',
        href: '/listings',
        active: directoriesActive,
      },
    ];

    const activeCount = channels.filter((c) => c.active).length;

    return NextResponse.json({ channels, activeCount, total: channels.length });
  } catch (error) {
    console.error('channels-status error:', error);
    return NextResponse.json({ error: 'Failed to load channels' }, { status: 500 });
  }
}
