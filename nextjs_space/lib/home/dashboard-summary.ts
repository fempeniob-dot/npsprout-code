import { prisma } from '@/lib/db';
import { trackUserActivity } from '@/lib/track-activity';
import { agentChatOpen, getMvpMode } from '@/lib/feature-access';
import { REVIEW_BUTTON, REVIEW_CHAT_HREF } from '@/lib/task-links';

// Core of the Home summary. Shared by /api/dashboard-summary and the /api/home aggregate.

export async function computeDashboardSummary(userId: string, opts?: { empty?: boolean }) {
  // Admin "New Free User" preview: a brand-new member's zero-state dashboard,
  // built from GLOBAL content only (academy courses + release mode). No reads of
  // the admin's real data and NO database writes (score snapshot / activity).
  if (opts?.empty) {
    const courses = await prisma.course.findMany({ orderBy: { order: 'asc' }, include: { lessons: { orderBy: { order: 'asc' }, select: { id: true, title: true, slug: true } } } });
    let nextLesson: { title: string; courseSlug: string; lessonSlug: string } | null = null;
    let totalLessons = 0;
    for (const course of courses) {
      for (const lesson of course.lessons) {
        totalLessons++;
        if (!nextLesson) nextLesson = { title: lesson.title, courseSlug: course.slug, lessonSlug: lesson.slug };
      }
    }
    return {
      streak: 0,
      totalPoints: 0,
      nextLesson,
      academyProgress: { completed: 0, total: totalLessons },
      followUpsDue: 0,
      staleContacts: 0,
      todayMoves: { total: 0, completed: 0 },
      preferredGoal: null,
      goalInsight: null,
      streakFreezes: 0,
      canRepairStreak: false,
      transformationScore: 0,
      scoreDelta: 0,
      scorePhase: 'Foundation',
      isPersonalBest: false,
      wins: [] as { key: string; label: string; blurb: string }[],
      nextMilestoneLabel: 'Complete onboarding',
      nextMilestoneWeight: 8,
      ptStatus: { needsRefresh: false, daysSinceRefresh: null as number | null, hasProfile: false },
    };
  }
  // Track activity (non-blocking)
  trackUserActivity(userId).catch(() => {});

  // 1. Get streak info (reuse logic from daily-moves)
  const recentLogs = await prisma.actionLog.findMany({
    where: { userId, completed: true },
    orderBy: { completedAt: 'desc' },
    select: { completedAt: true },
    take: 100,
  });

  let streak = 0;
  if (recentLogs.length > 0) {
    const uniqueDays = new Set(
      recentLogs.map((log: any) => {
        const d = new Date(log.completedAt);
        return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      })
    );
    const sortedDays = Array.from(uniqueDays).sort().reverse();
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = `${yesterday.getFullYear()}-${yesterday.getMonth()}-${yesterday.getDate()}`;

    if (sortedDays[0] === todayStr || sortedDays[0] === yesterdayStr) {
      streak = 1;
      for (let i = 1; i < sortedDays.length; i++) {
        const prev = sortedDays[i - 1];
        const curr = sortedDays[i];
        const pDate = new Date(prev.replace(/(\d+)-(\d+)-(\d+)/, '$1/$2/$3'));
        const cDate = new Date(curr.replace(/(\d+)-(\d+)-(\d+)/, '$1/$2/$3'));
        const diff = (pDate.getTime() - cDate.getTime()) / (1000 * 60 * 60 * 24);
        if (Math.abs(diff - 1) < 0.5) {
          streak++;
        } else {
          break;
        }
      }
    }
  }

  // 2. Next academy lesson
  const courses = await prisma.course.findMany({
    orderBy: { order: 'asc' },
    include: {
      lessons: { orderBy: { order: 'asc' }, select: { id: true, title: true, slug: true } },
    },
  });

  const completedLessons = await prisma.userLessonProgress.findMany({
    where: { userId, completed: true },
    select: { lessonId: true },
  });
  const completedSet = new Set(completedLessons.map((l: any) => l.lessonId));

  let nextLesson: { title: string; courseSlug: string; lessonSlug: string } | null = null;
  let totalLessons = 0;
  let completedLessonCount = 0;

  for (const course of courses) {
    for (const lesson of course.lessons) {
      totalLessons++;
      if (completedSet.has(lesson.id)) {
        completedLessonCount++;
      } else if (!nextLesson) {
        nextLesson = {
          title: lesson.title,
          courseSlug: course.slug,
          lessonSlug: lesson.slug,
        };
      }
    }
  }

  // 3. Follow-up contacts due
  const now = new Date();
  const followUpsDue = await prisma.referralContact.count({
    where: {
      userId,
      OR: [
        { nextFollowUpAt: { lte: now } },
        {
          nextFollowUpAt: null,
          activities: { none: {} },
          createdAt: { lte: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000) },
        },
      ],
    },
  });

  // 4. Stale contacts (no activity in 14+ days)
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  const staleContacts = await prisma.referralContact.count({
    where: {
      userId,
      stage: { not: 'referring' },
      OR: [
        {
          activities: {
            every: { createdAt: { lt: fourteenDaysAgo } },
          },
          updatedAt: { lt: fourteenDaysAgo },
        },
        {
          activities: { none: {} },
          createdAt: { lt: fourteenDaysAgo },
        },
      ],
    },
  });

  // 5. Total points
  const points = await prisma.actionLog.aggregate({
    where: { userId, completed: true },
    _sum: { points: true },
  });

  // 6. Today's moves completion
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayMoves = await prisma.actionLog.count({
    where: { userId, createdAt: { gte: todayStart } },
  });
  const todayCompleted = await prisma.actionLog.count({
    where: { userId, createdAt: { gte: todayStart }, completed: true },
  });

  // 7. Fetch preferredGoal, streak freeze data, and goal-specific data
  const userGoalData = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      preferredGoal: true,
      streakFreezes: true,
      streakBrokenAt: true,
      streakFreezeUsedAt: true,
      practiceProfile: { select: { bio: true, ptProfileUrl: true, lastPtRefreshAt: true, topSpecialties: true } },
      websiteSettings: { select: { published: true } },
    },
  });
  const preferredGoal = userGoalData?.preferredGoal || null;

  // Determine if user can repair streak (broken within last 24h)
  const canRepairStreak = !!(
    streak === 0 &&
    userGoalData?.streakBrokenAt &&
    (Date.now() - new Date(userGoalData.streakBrokenAt).getTime()) < 24 * 60 * 60 * 1000
  );

  // Build goal-specific insight
  let goalInsight: { label: string; value: string; subtext: string; href: string; actionLabel: string } | null = null;
  if (preferredGoal === 'referrals') {
    const totalContacts = await prisma.referralContact.count({ where: { userId } });
    const referringCount = await prisma.referralContact.count({ where: { userId, stage: 'referring' } });
    goalInsight = {
      label: 'Referral Pipeline',
      value: totalContacts > 0 ? `${totalContacts} contact${totalContacts !== 1 ? 's' : ''}, ${referringCount} referring` : 'No contacts yet',
      subtext: totalContacts === 0 ? 'Add your first referral partner to get started' : referringCount > 0 ? 'Great progress — keep nurturing!' : 'Keep building those relationships',
      href: '/referrals',
      actionLabel: totalContacts === 0 ? 'Start' : 'View',
    };
  } else if (preferredGoal === 'visibility') {
    const hasBio = !!userGoalData?.practiceProfile?.bio;
    const hasPT = !!userGoalData?.practiceProfile?.ptProfileUrl;
    const score = (hasBio ? 1 : 0) + (hasPT ? 1 : 0);
    goalInsight = {
      label: 'Visibility Score',
      value: score === 2 ? 'Profile optimized!' : `${score}/2 key profiles done`,
      subtext: !hasBio ? 'Generate your professional bio first' : !hasPT ? 'Connect your Psychology Today profile' : 'Both profiles are set — keep them fresh',
      href: !hasBio ? '/bio-generator' : '/psych-today',
      actionLabel: score === 2 ? 'Review' : 'Optimize',
    };
  } else if (preferredGoal === 'patients') {
    const chat = await agentChatOpen(userId);
    const reviewLogs = await prisma.actionLog.count({ where: { userId, actionType: { in: ['review_request', 'review_respond'] }, completed: true } });
    goalInsight = {
      label: 'Patient Attraction',
      value: reviewLogs > 0 ? `${reviewLogs} review action${reviewLogs !== 1 ? 's' : ''} taken` : 'No review actions yet',
      subtext: reviewLogs === 0 ? 'Ask your patients for a review on Google' : 'Keep asking every patient the same way',
      href: chat ? REVIEW_CHAT_HREF : '/learning/getting-reviews',
      actionLabel: chat ? REVIEW_BUTTON : 'Open the course',
    };
  } else if (preferredGoal === 'brand') {
    const hasBio = !!userGoalData?.practiceProfile?.bio;
    const hasWebsite = !!userGoalData?.websiteSettings?.published;
    const score = (hasBio ? 1 : 0) + (hasWebsite ? 1 : 0);
    goalInsight = {
      label: 'Brand Health',
      value: score === 2 ? 'Brand foundations set!' : `${score}/2 brand assets ready`,
      subtext: !hasBio ? 'Start with your professional bio' : !hasWebsite ? 'Publish your practice website' : 'Both assets live — keep refining',
      href: !hasBio ? '/bio-generator' : '/my-website',
      actionLabel: score === 2 ? 'Review' : 'Build',
    };
  }

  // 8. PT Automation Status for Daily Moves
  const ptProfile = userGoalData?.practiceProfile;
  const ptDaysSinceRefresh = ptProfile?.ptProfileUrl && ptProfile?.lastPtRefreshAt
    ? Math.floor((Date.now() - new Date(ptProfile.lastPtRefreshAt).getTime()) / 86400000)
    : null;
  const ptNeedsRefresh = ptDaysSinceRefresh !== null && ptDaysSinceRefresh >= 25;
  const ptMonthStart = new Date();
  ptMonthStart.setDate(1);
  ptMonthStart.setHours(0, 0, 0, 0);

  // 9. Calculate Practice Growth Score (0-100)
  // Channel-aware: folds the 5 growth channels (Psychology Today, Google Business,
  // Referrals, Website, Reviews) into the score alongside foundation, momentum and
  // Academy mastery. A single number an NP can rally around.
  const [milestones, referringCount, gbp, reviewActionCount] = await Promise.all([
    prisma.userMilestone.findMany({ where: { userId }, select: { milestone: true } }),
    prisma.referralContact.count({ where: { userId, stage: 'referring' } }).catch(() => 0),
    prisma.gbpAutopilot.findUnique({ where: { userId }, select: { enabled: true } }).catch(() => null),
    prisma.actionLog.count({ where: { userId, actionType: { in: ['review_request', 'review_respond'] }, completed: true } }).catch(() => 0),
  ]);
  const milestoneSet = new Set(milestones.map((m: any) => m.milestone));
  const contactCount = await prisma.referralContact.count({ where: { userId, isSample: false } });
  const contentCount = await prisma.generatedContent.count({ where: { userId, isSample: false } });

  // Channel-active detection. The website counts once it was made; only `websiteLive` may say it is live.
  const profile = userGoalData?.practiceProfile;
  const ptActive = milestoneSet.has('pt_profile_optimized') || milestoneSet.has('first_bio_generated') || !!profile?.ptProfileUrl || (profile?.topSpecialties || []).length >= 3;
  const gbpActive = !!gbp?.enabled || milestoneSet.has('gbp_autopilot_enabled') || milestoneSet.has('first_gbp_post') || milestoneSet.has('gbp_post_approved');
  const referralActive = (referringCount || 0) > 0 || milestoneSet.has('first_referral_added');
  const websiteLive = !!userGoalData?.websiteSettings?.published;
  const websiteActive = websiteLive || milestoneSet.has('website_published') || milestoneSet.has('website_generated');
  const reviewsActive = milestoneSet.has('first_review_request') || milestoneSet.has('review_request') || milestoneSet.has('review_respond') || (reviewActionCount || 0) > 0;

  // Score components (total = 100)
  // Foundation (20) + 5 Growth Channels (30) + Momentum (25) + Academy mastery (25)
  const scoreComponents = [
    // Foundation
    { key: 'onboarding', weight: 8, earned: milestoneSet.has('onboarding_complete') },
    { key: 'first_bio', weight: 6, earned: milestoneSet.has('first_bio_generated') },
    { key: 'first_move', weight: 6, earned: milestoneSet.has('first_move_completed') },
    // 5 Growth Channels activated
    { key: 'channel_pt', weight: 6, earned: ptActive },
    { key: 'channel_google', weight: 6, earned: gbpActive },
    { key: 'channel_referrals', weight: 6, earned: referralActive },
    { key: 'channel_website', weight: 6, earned: websiteActive },
    { key: 'channel_reviews', weight: 6, earned: reviewsActive },
    // Momentum & depth
    { key: 'referrals_5', weight: 5, earned: milestoneSet.has('referrals_5') || contactCount >= 5 },
    { key: 'contacts_10', weight: 5, earned: contactCount >= 10 },
    { key: 'content_5', weight: 5, earned: contentCount >= 5 },
    { key: 'streak_3', weight: 4, earned: milestoneSet.has('streak_3') || streak >= 3 },
    { key: 'streak_7', weight: 6, earned: milestoneSet.has('streak_7') || streak >= 7 },
    // Academy mastery
    { key: 'academy_25', weight: 7, earned: totalLessons > 0 && completedLessonCount >= Math.ceil(totalLessons * 0.25) },
    { key: 'academy_50', weight: 8, earned: totalLessons > 0 && completedLessonCount >= Math.ceil(totalLessons * 0.5) },
    { key: 'academy_100', weight: 10, earned: completedLessonCount >= totalLessons && totalLessons > 0 },
  ];

  const transformationScore = scoreComponents.reduce((sum, c) => sum + (c.earned ? c.weight : 0), 0);
  // Focused release: the "next milestone" nudge must not point at a Coming-soon tool
  const mvpMode = await getMvpMode();
  const FOCUS_HIDDEN_MILESTONES = new Set(['channel_pt', 'channel_google', 'channel_reviews', 'first_bio', 'content_5']);
  const nextMilestone = scoreComponents.find(c => !c.earned && !(mvpMode === 'focused' && FOCUS_HIDDEN_MILESTONES.has(c.key)));

  const MILESTONE_LABELS: Record<string, string> = {
    onboarding: 'Complete onboarding',
    first_bio: 'Generate your first bio',
    first_move: 'Complete your first daily move',
    channel_pt: 'Activate your Psychology Today channel',
    channel_google: 'Activate your Google Business channel',
    channel_referrals: 'Activate your referral network',
    channel_website: 'Publish your practice website',
    channel_reviews: 'Activate your reviews channel',
    referrals_5: 'Grow to 5 referral contacts',
    contacts_10: 'Build a 10-contact pipeline',
    content_5: 'Generate 5 pieces of content',
    streak_3: 'Build a 3-day streak',
    streak_7: 'Build a 7-day streak',
    academy_25: 'Complete 25% of the Academy',
    academy_50: 'Complete 50% of the Academy',
    academy_100: 'Complete the entire Academy',
  };

  // ===== Momentum & Wins =====
  // Phase label mirrors TransformationProgress bands.
  const PHASE_BANDS = [
    { min: 0, max: 20, label: 'Foundation' },
    { min: 21, max: 45, label: 'Building' },
    { min: 46, max: 70, label: 'Growing' },
    { min: 71, max: 90, label: 'Thriving' },
    { min: 91, max: 100, label: 'Mastery' },
  ];
  const scorePhase = (PHASE_BANDS.find(b => transformationScore >= b.min && transformationScore <= b.max) || PHASE_BANDS[0]).label;

  // Week-over-week delta + personal-best detection via daily snapshots.
  let scoreDelta = 0;
  let isPersonalBest = false;
  try {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const weekAgo = new Date(today); weekAgo.setDate(weekAgo.getDate() - 7);
    const [priorSnap, maxAgg] = await Promise.all([
      prisma.growthScoreSnapshot.findFirst({ where: { userId, date: { lte: weekAgo } }, orderBy: { date: 'desc' }, select: { score: true } }),
      prisma.growthScoreSnapshot.aggregate({ where: { userId }, _max: { score: true } }),
    ]);
    let baseline: number | null | undefined = priorSnap?.score;
    if (baseline === undefined || baseline === null) {
      const earliest = await prisma.growthScoreSnapshot.findFirst({ where: { userId }, orderBy: { date: 'asc' }, select: { score: true } });
      baseline = earliest?.score;
    }
    if (baseline !== undefined && baseline !== null) scoreDelta = transformationScore - baseline;
    const priorMax = maxAgg._max.score ?? 0;
    isPersonalBest = transformationScore > 0 && transformationScore >= priorMax;
    await prisma.growthScoreSnapshot.upsert({
      where: { userId_date: { userId, date: today } },
      create: { userId, date: today, score: transformationScore, phase: scorePhase },
      update: { score: transformationScore, phase: scorePhase },
    });
  } catch (e) { /* non-blocking momentum */ }

  // Wins: the concrete achievements the user has already earned. The client
  // compares this set against what it has celebrated before to fire a
  // celebrate-and-share moment when a NEW win lands.
  const WIN_DEFS: Record<string, { label: string; blurb: string }> = {
    onboarding: { label: 'Practice foundation set', blurb: 'You set up your practice profile and mapped your growth plan.' },
    first_bio: { label: 'First professional bio created', blurb: 'You generated a polished, patient-ready bio.' },
    first_move: { label: 'First growth move completed', blurb: 'You took your first concrete marketing action.' },
    channel_pt: { label: 'Psychology Today channel activated', blurb: 'Your Psychology Today presence is working for you.' },
    channel_google: { label: 'Google Business channel activated', blurb: 'You are showing up where patients search on Google.' },
    channel_referrals: { label: 'Referral network activated', blurb: 'You started building referral relationships.' },
    channel_website: websiteLive
      ? { label: 'Practice website live', blurb: 'Your professional practice website is published.' }
      : { label: 'Practice website made', blurb: 'You made your practice website. It is not live right now.' },
    channel_reviews: { label: 'Reviews channel activated', blurb: 'You are actively growing your reputation.' },
    referrals_5: { label: '5 referral contacts', blurb: 'Your referral pipeline is taking shape.' },
    contacts_10: { label: '10-contact pipeline built', blurb: 'You built a real, working referral pipeline.' },
    content_5: { label: '5 pieces of content created', blurb: 'You are consistently putting your practice out there.' },
    streak_3: { label: '3-day streak', blurb: 'Three days of consistent momentum.' },
    streak_7: { label: '7-day streak', blurb: 'A full week of consistent growth. Habit forming!' },
    academy_25: { label: 'Academy 25% complete', blurb: 'You are a quarter of the way through the Academy.' },
    academy_50: { label: 'Academy halfway complete', blurb: 'Halfway through the entire Academy curriculum.' },
    academy_100: { label: 'Academy fully complete', blurb: 'You finished the entire NP Marketing Academy!' },
  };
  const wins = scoreComponents
    .filter(c => c.earned)
    .map(c => ({ key: c.key, label: WIN_DEFS[c.key]?.label || c.key, blurb: WIN_DEFS[c.key]?.blurb || '' }));

  return {
    streak,
    totalPoints: points._sum.points || 0,
    nextLesson,
    academyProgress: { completed: completedLessonCount, total: totalLessons },
    followUpsDue,
    staleContacts,
    todayMoves: { total: todayMoves, completed: todayCompleted },
    preferredGoal,
    goalInsight,
    streakFreezes: userGoalData?.streakFreezes || 0,
    canRepairStreak,
    transformationScore,
    scoreDelta,
    scorePhase,
    isPersonalBest,
    wins,
    nextMilestoneLabel: nextMilestone ? MILESTONE_LABELS[nextMilestone.key] || 'Keep going!' : 'All milestones complete!',
    nextMilestoneWeight: nextMilestone?.weight || 0,
    ptStatus: {
      needsRefresh: ptNeedsRefresh,
      daysSinceRefresh: ptDaysSinceRefresh,
      hasProfile: !!ptProfile?.ptProfileUrl,
    },
  };
}
