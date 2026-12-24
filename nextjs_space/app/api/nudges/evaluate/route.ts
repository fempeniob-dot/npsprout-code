export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { NUDGE_RULES, FEATURE_RULE_MAP } from '@/lib/nudge-rules';

/**
 * POST /api/nudges/evaluate
 * Evaluates all nudge rules for a user and creates applicable nudges.
 * Designed to be called periodically or on page load.
 * Flexible — rules reference abstract categories, not hardcoded IDs.
 */
export async function POST() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = session.user.id;

    // Gather user context in parallel
    const [user, recentEvents, referralCount, courseProgress, existingNudges, latestHealthScore] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true, onboardingStage: true, lastActiveAt: true } }),
      prisma.userEvent.findMany({
        where: { userId, createdAt: { gte: new Date(Date.now() - 30 * 86400000) } },
        select: { eventType: true, eventName: true, page: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
      prisma.referralContact.count({ where: { userId } }),
      prisma.userCourseProgress.findMany({
        where: { userId },
        select: { courseId: true, completedAt: true, startedAt: true },
      }),
      prisma.smartNudge.findMany({
        where: { userId },
        select: { triggerRule: true, status: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.userHealthScore.findFirst({
        where: { userId },
        orderBy: { calculatedAt: 'desc' },
        select: { overallScore: true, calculatedAt: true },
      }),
    ]);

    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const now = Date.now();
    const daysSinceSignup = (now - user.createdAt.getTime()) / 86400000;
    const daysSinceActive = user.lastActiveAt ? (now - user.lastActiveAt.getTime()) / 86400000 : daysSinceSignup;

    // Build feature usage map from events
    const usedFeatureUrls = new Set(recentEvents.map(e => e.page).filter(Boolean));
    const coreActionEvents = recentEvents.filter(e => e.eventType === 'core_action');
    const coreActionNames = new Set(coreActionEvents.map(e => e.eventName));

    // Check today's actions for streak
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const hasActionToday = recentEvents.some(e => e.createdAt >= todayStart && e.eventType !== 'page_view');

    // Previous health score for comparison
    const prevHealthScore = await prisma.userHealthScore.findFirst({
      where: { userId, calculatedAt: { lt: latestHealthScore?.calculatedAt || new Date() } },
      orderBy: { calculatedAt: 'desc' },
      select: { overallScore: true },
    });

    // PT-specific context
    const practiceProfile = await prisma.practiceProfile.findUnique({
      where: { userId },
      select: {
        lastPtRefreshAt: true,
        ptProfileUrl: true,
        lastListingAreaChangedAt: true,
        listingArea1Zip: true,
        listingArea2Zip: true,
      },
    });

    // Additional context for new evaluators
    const [lastGeneratedContent, userMilestones] = await Promise.all([
      prisma.generatedContent.findFirst({
        where: { userId, isSample: false },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
      prisma.userMilestone.findMany({
        where: { userId },
        select: { milestone: true },
      }),
    ]);

    // Recently completed courses (last 48h) for course_just_completed evaluator
    const recentlyCompletedCourses = courseProgress.filter(
      cp => cp.completedAt && (now - cp.completedAt.getTime()) < 48 * 3600000
    );

    // Days since last content generation
    const daysSinceLastContent = lastGeneratedContent
      ? (now - lastGeneratedContent.createdAt.getTime()) / 86400000
      : 999;

    // Days since last /referrals visit
    const lastReferralVisit = recentEvents.find(e => e.page && e.page.includes('/referral'));
    const daysSinceReferralVisit = lastReferralVisit
      ? (now - lastReferralVisit.createdAt.getTime()) / 86400000
      : 999;

    // Calculate milestone proximity (how many of 13 milestones are earned)
    const earnedMilestoneKeys = new Set(userMilestones.map(m => m.milestone));
    const allMilestoneKeys = [
      'onboarding_complete', 'first_bio', 'first_referral', 'first_daily_move',
      'referrals_5', 'streak_3', 'streak_7', 'academy_25', 'academy_50',
      'academy_100', 'contacts_10', 'content_5', 'website_claimed',
    ];
    const unearnedMilestones = allMilestoneKeys.filter(k => !earnedMilestoneKeys.has(k));

    // PT freshness calculations
    const ptDaysSinceRefresh = practiceProfile?.lastPtRefreshAt
      ? (now - new Date(practiceProfile.lastPtRefreshAt).getTime()) / 86400000
      : null;
    const ptDaysSinceZipRotation = practiceProfile?.lastListingAreaChangedAt
      ? (now - new Date(practiceProfile.lastListingAreaChangedAt).getTime()) / 86400000
      : null;
    const ptHasZips = !!(practiceProfile?.listingArea1Zip || practiceProfile?.listingArea2Zip);
    const ptHasUrl = !!practiceProfile?.ptProfileUrl;
    const ptCourseCompleted = courseProgress.some(cp => cp.courseId === 'psychology-today' && cp.completedAt);
    const ptToolUsed = Array.from(usedFeatureUrls).some(u => u && u.includes('/psych-today'));

    // Check if there's a seasonal refresh generated this month
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const hasSeasonalThisMonth = await prisma.generatedContent.findFirst({
      where: {
        userId,
        platform: 'psychology_today',
        contentType: 'seasonal_refresh',
        createdAt: { gte: monthStart },
      },
      select: { id: true },
    });

    // Evaluator context
    const ctx: EvalContext = {
      daysSinceSignup,
      daysSinceActive,
      usedFeatureUrls,
      coreActionNames,
      referralCount,
      courseProgress,
      hasActionToday,
      onboardingStage: user.onboardingStage,
      currentHealthScore: latestHealthScore?.overallScore ?? null,
      previousHealthScore: prevHealthScore?.overallScore ?? null,
      recentlyCompletedCourses: recentlyCompletedCourses.length,
      daysSinceLastContent,
      daysSinceReferralVisit,
      nearMilestone: unearnedMilestones.length > 0 && unearnedMilestones.length <= (allMilestoneKeys.length - 1),
      // PT-specific context
      ptDaysSinceRefresh,
      ptDaysSinceZipRotation,
      ptHasZips,
      ptHasUrl,
      ptCourseCompleted,
      ptToolUsed,
      ptHasSeasonalThisMonth: !!hasSeasonalThisMonth,
    };

    // Evaluate each rule
    const newNudges: Array<{ triggerRule: string; title: string; message: string; ctaLabel?: string; ctaUrl?: string; nudgeType: string; priority: number; channel: string; expiresAt?: Date }> = [];

    for (const rule of NUDGE_RULES) {
      if (!rule.enabled) continue;

      // Check cooldown
      const lastFired = existingNudges.find(n => n.triggerRule === rule.id);
      if (lastFired) {
        const hoursSince = (now - lastFired.createdAt.getTime()) / 3600000;
        if (hoursSince < rule.cooldownHours) continue;
      }

      // Check max per user
      if (rule.maxPerUser > 0) {
        const firedCount = existingNudges.filter(n => n.triggerRule === rule.id).length;
        if (firedCount >= rule.maxPerUser) continue;
      }

      // Check if already has an active nudge for this rule
      const hasActive = existingNudges.some(n => n.triggerRule === rule.id && n.status === 'active');
      if (hasActive) continue;

      // Run the evaluator
      const shouldFire = evaluateRule(rule, ctx);
      if (shouldFire) {
        newNudges.push({
          triggerRule: rule.id,
          title: rule.title,
          message: rule.message,
          ctaLabel: rule.ctaLabel,
          ctaUrl: rule.ctaUrl,
          nudgeType: rule.nudgeType,
          priority: rule.priority,
          channel: rule.channel,
          expiresAt: rule.ttlHours ? new Date(now + rule.ttlHours * 3600000) : undefined,
        });
      }
    }

    // Batch create nudges
    if (newNudges.length > 0) {
      await prisma.smartNudge.createMany({
        data: newNudges.map(n => ({ ...n, userId })),
      });
    }

    return NextResponse.json({
      evaluated: NUDGE_RULES.filter(r => r.enabled).length,
      created: newNudges.length,
      rules: newNudges.map(n => n.triggerRule),
    });
  } catch (error) {
    console.error('Nudge evaluation error:', error);
    return NextResponse.json({ error: 'Evaluation failed' }, { status: 500 });
  }
}

// ==========================================
// Rule evaluators
// ==========================================
interface EvalContext {
  daysSinceSignup: number;
  daysSinceActive: number;
  usedFeatureUrls: Set<string | null>;
  coreActionNames: Set<string>;
  referralCount: number;
  courseProgress: Array<{ courseId: string; completedAt: Date | null; startedAt: Date }>;
  hasActionToday: boolean;
  onboardingStage: string;
  currentHealthScore: number | null;
  previousHealthScore: number | null;
  recentlyCompletedCourses: number;
  daysSinceLastContent: number;
  daysSinceReferralVisit: number;
  nearMilestone: boolean;
  // PT automation context
  ptDaysSinceRefresh: number | null;
  ptDaysSinceZipRotation: number | null;
  ptHasZips: boolean;
  ptHasUrl: boolean;
  ptCourseCompleted: boolean;
  ptToolUsed: boolean;
  ptHasSeasonalThisMonth: boolean;
}

function evaluateRule(rule: typeof NUDGE_RULES[number], ctx: EvalContext): boolean {
  switch (rule.evaluator) {
    case 'no_core_action_since_signup':
      // Fire if user signed up 3+ days ago and hasn't done the target action
      if (ctx.daysSinceSignup < 3) return false;
      if (rule.id === 'no_bio_3d') return !ctx.coreActionNames.has('bio_generated');
      return ctx.coreActionNames.size === 0;

    case 'no_referral_contacts':
      return ctx.daysSinceSignup >= 5 && ctx.referralCount === 0;

    case 'onboarding_incomplete':
      return ctx.daysSinceSignup >= 2 && ctx.onboardingStage !== 'completed' && ctx.onboardingStage !== 'complete';

    case 'streak_at_risk':
      // Fire in the evening if no action today and user has been active before
      return !ctx.hasActionToday && ctx.daysSinceActive < 3 && ctx.daysSinceSignup > 1;

    case 'inactive_days':
      return ctx.daysSinceActive >= 3;

    case 'health_score_declining':
      if (ctx.currentHealthScore === null || ctx.previousHealthScore === null) return false;
      return ctx.currentHealthScore < ctx.previousHealthScore - 10;

    case 'never_used_feature': {
      const featureSlugs = FEATURE_RULE_MAP[rule.id] || [];
      if (featureSlugs.length === 0) return false;
      // Check if user has ever visited the feature URL
      const hasUsed = featureSlugs.some(slug => {
        for (const url of ctx.usedFeatureUrls) {
          if (url && url.includes(slug)) return true;
        }
        return false;
      });
      return !hasUsed && ctx.daysSinceSignup >= 7;
    }

    case 'no_courses_started':
      return ctx.courseProgress.length === 0 && ctx.daysSinceSignup >= 3;

    case 'course_stalled': {
      // Has started courses but none completed and no progress in 7+ days
      if (ctx.courseProgress.length === 0) return false;
      const hasIncomplete = ctx.courseProgress.some(cp => !cp.completedAt);
      if (!hasIncomplete) return false;
      const lastUpdate = Math.max(...ctx.courseProgress.map(cp => cp.startedAt.getTime()));
      const daysSinceProgress = (Date.now() - lastUpdate) / 86400000;
      return daysSinceProgress >= 7;
    }

    case 'course_just_completed':
      // Fire if user completed a course in last 48h
      return ctx.recentlyCompletedCourses > 0;

    case 'near_milestone':
      // Fire if user has earned milestones but still has more to earn
      return ctx.nearMilestone && ctx.daysSinceSignup >= 3;

    case 'feature_inactive_14d':
      // Fire only for genuinely lapsed users: the pipeline was visited before
      // (999 is our "never visited" sentinel, e.g. brand-new accounts whose
      // starter contacts were auto-seeded) and not in 14+ days. Also require the
      // account to be old enough that a 2-week gap is even possible.
      return (
        ctx.daysSinceSignup >= 16 &&
        ctx.daysSinceReferralVisit >= 14 &&
        ctx.daysSinceReferralVisit < 999 &&
        ctx.referralCount > 0
      );

    case 'content_stale_14d':
      // Fire if last content generation was 14+ days ago
      return ctx.daysSinceLastContent >= 14 && ctx.daysSinceLastContent < 999;

    // ── Psychology Today evaluators ──
    case 'pt_freshness_aging':
      // Profile is aging (25-55 days) — gentle reminder
      if (!ctx.ptHasUrl && ctx.ptDaysSinceRefresh === null) return false;
      return ctx.ptDaysSinceRefresh !== null && ctx.ptDaysSinceRefresh >= 25 && ctx.ptDaysSinceRefresh < 55;

    case 'pt_freshness_stale':
      // Profile is stale (55+ days) — urgent alert
      if (!ctx.ptHasUrl && ctx.ptDaysSinceRefresh === null) return false;
      return ctx.ptDaysSinceRefresh !== null && ctx.ptDaysSinceRefresh >= 55;

    case 'pt_seasonal_available':
      // New month started and no seasonal refresh generated yet this month
      if (!ctx.ptCourseCompleted && !ctx.ptToolUsed) return false;
      return !ctx.ptHasSeasonalThisMonth;

    case 'pt_zip_rotation_due':
      // 14+ days since last ZIP rotation (only if user has ZIPs set)
      if (!ctx.ptHasZips) return false;
      if (ctx.ptDaysSinceZipRotation === null) return ctx.daysSinceSignup >= 14;
      return ctx.ptDaysSinceZipRotation >= 14;

    case 'pt_course_complete_tool_unused':
      // Completed PT course but never visited /psych-today
      return ctx.ptCourseCompleted && !ctx.ptToolUsed;

    default:
      return false;
  }
}
