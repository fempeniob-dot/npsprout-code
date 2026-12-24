export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getMvpMode } from '@/lib/feature-access';

// While the app is in focused-release mode (Website + Referral Network + Academy live),
// only serve moves that a member can actually complete with the tools that are live.
const FOCUSED_MOVE_TYPES = new Set([
  'referral_research', 'intro_email', 'follow_up', 'drop_by', 'thank_you_note', 'lunch_invite',
  'linkedin_engage', 'blog_post', 'site_speed', 'nap_check',
]);

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true, plan: true, preferredGoal: true } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const todayKey = today.toISOString().slice(0, 10);
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Goal → category priority mapping for personalized ordering
    const GOAL_CATEGORY_MAP: Record<string, { primary: string[]; secondary: string[] }> = {
      referrals: {
        primary: ['Referral Building', 'Networking & Relationship'],
        secondary: ['Community Engagement'],
      },
      visibility: {
        primary: ['Content & Visibility', 'Bio & Profile Updates'],
        secondary: ['Website & Digital Presence'],
      },
      patients: {
        primary: ['Reviews & Reputation', 'Community Engagement'],
        secondary: ['Content & Visibility'],
      },
      brand: {
        primary: ['Bio & Profile Updates', 'Website & Digital Presence'],
        secondary: ['Content & Visibility'],
      },
      website: {
        primary: ['Website & Digital Presence'],
        secondary: ['Referral Building', 'Networking & Relationship'],
      },
    };

    // Get move templates (fetch more than 6 so we can prioritize)
    const [mvpMode, fetchedTemplates] = await Promise.all([
      getMvpMode(),
      prisma.moveTemplate.findMany({
        where: { isActive: true, OR: [{ proOnly: false }, { proOnly: user.plan === 'pro' }] },
        orderBy: { sortOrder: 'asc' },
      }),
    ]);
    const allTemplatesRaw = mvpMode === 'focused'
      ? fetchedTemplates.filter((t) => FOCUSED_MOVE_TYPES.has(t.actionType))
      : fetchedTemplates;

    // Snooze/dismiss filtering: a move snoozed with "Later" hides for the rest of today;
    // a move marked "Not relevant" hides for 30 days so we don't keep re-suggesting it.
    const recentInteractions = await prisma.moveInteraction.findMany({
      where: {
        userId: user.id,
        event: { in: ['later', 'not_relevant'] },
        createdAt: { gte: thirtyDaysAgo },
      },
      select: { actionType: true, event: true, moveDate: true },
    });
    const suppressed = new Set<string>();
    for (const i of recentInteractions) {
      if (i.event === 'not_relevant') suppressed.add(i.actionType);
      else if (i.event === 'later' && i.moveDate === todayKey) suppressed.add(i.actionType);
    }
    const allTemplates = allTemplatesRaw.filter((t) => !suppressed.has(t.actionType));

    // Sort by goal alignment, falling back to default sortOrder.
    // An explicit ?goal= query param overrides the stored preference (used by
    // onboarding to preview a goal before the profile has been persisted).
    const goalOverride = new URL(request.url).searchParams.get('goal');
    const effectiveGoal = goalOverride && GOAL_CATEGORY_MAP[goalOverride] ? goalOverride : user.preferredGoal;
    const goalMap = effectiveGoal ? GOAL_CATEGORY_MAP[effectiveGoal] : null;
    const templates = goalMap
      ? allTemplates.sort((a, b) => {
          const aScore = goalMap.primary.includes(a.category) ? 0 : goalMap.secondary.includes(a.category) ? 1 : 2;
          const bScore = goalMap.primary.includes(b.category) ? 0 : goalMap.secondary.includes(b.category) ? 1 : 2;
          return aScore !== bScore ? aScore - bScore : a.sortOrder - b.sortOrder;
        }).slice(0, 3)
      : allTemplates.slice(0, 3);

    // Sensible "why this appears" fallback when a template has none stored.
    const whyFallback = (category: string) =>
      `A small next step aligned with your ${effectiveGoal ? 'goals' : 'practice'}${category ? ` (${category})` : ''}.`;

    // Get today's completions
    const completions = await prisma.actionLog.findMany({
      where: {
        userId: user.id,
        createdAt: { gte: today, lt: tomorrow },
      },
    });

    const completedTypes = new Set((completions ?? []).map((c: any) => c?.actionType));

    const moves = (templates ?? []).map((t: any) => ({
      id: t?.id ?? '',
      category: t?.category ?? 'Other',
      title: t?.title ?? '',
      description: t?.description ?? '',
      actionType: t?.actionType ?? '',
      points: t?.points ?? 10,
      difficulty: t?.difficulty ?? 'easy',
      duration: t?.duration ?? '5 min',
      whyItAppears: t?.whyItAppears || whyFallback(t?.category ?? ''),
      completed: completedTypes.has(t?.actionType),
      completedAt: completions?.find((c: any) => c?.actionType === t?.actionType)?.completedAt?.toISOString() ?? null,
    }));

    // Record a "shown" interaction once per move per day for the analytics pipeline.
    try {
      const shownToday = await prisma.moveInteraction.findMany({
        where: { userId: user.id, event: 'shown', moveDate: todayKey },
        select: { actionType: true },
      });
      const alreadyShown = new Set(shownToday.map((s) => s.actionType));
      const toRecord = moves.filter((m: any) => !m.completed && !alreadyShown.has(m.actionType));
      if (toRecord.length > 0) {
        await prisma.moveInteraction.createMany({
          data: toRecord.map((m: any) => ({
            userId: user.id,
            templateId: m.id || null,
            actionType: m.actionType,
            event: 'shown',
            moveDate: todayKey,
          })),
        });
      }
    } catch (e) {
      console.error('Failed to record shown interactions:', e);
    }

    // Calculate streak
    let streak = 0;
    const checkDate = new Date(today);
    checkDate.setDate(checkDate.getDate() - 1);
    for (let i = 0; i < 30; i++) {
      const nextDay = new Date(checkDate);
      nextDay.setDate(nextDay.getDate() + 1);
      const count = await prisma.actionLog.count({
        where: {
          userId: user.id,
          completed: true,
          createdAt: { gte: checkDate, lt: nextDay },
        },
      });
      if (count > 0) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else break;
    }
    // Include today if any completed
    if ((completions ?? []).some((c: any) => c?.completed)) streak++;

    const totalPoints = await prisma.actionLog.aggregate({
      where: { userId: user.id, completed: true },
      _sum: { points: true },
    });

    return NextResponse.json({
      moves,
      streak,
      totalPoints: totalPoints?._sum?.points ?? 0,
    });
  } catch (error) {
    console.error('Daily moves error:', error);
    return NextResponse.json({ error: 'Failed to load daily moves' }, { status: 500 });
  }
}
