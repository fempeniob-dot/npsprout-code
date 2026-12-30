export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { agentChatOpen } from '@/lib/feature-access';
import { REVIEW_CHAT_HREF } from '@/lib/task-links';
import { prisma } from '@/lib/db';

/**
 * GET /api/recommendations — Fetch active learning recommendations
 * POST /api/recommendations — Generate new recommendations (rule-based + AI)
 * PATCH /api/recommendations — Dismiss or complete a recommendation
 *
 * Flexible: References courseSlug / featureSlug generically.
 * When courses change format (e.g., mobile-first cards), the recommendation
 * engine adapts because it references slugs and page URLs, not lesson counts.
 */

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ recommendations: [] });

    const recs = await prisma.learningRecommendation.findMany({
      where: { userId: session.user.id, status: 'active' },
      orderBy: [{ score: 'desc' }, { createdAt: 'desc' }],
      take: 8,
    });
    const chat = recs.some((rec) => rec.targetId === 'reviews') ? await agentChatOpen(session.user.id) : true;
    return NextResponse.json({ recommendations: recs.map((rec) => currentRecommendation(rec, chat)) });
  } catch {
    return NextResponse.json({ recommendations: [] });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = session.user.id;
    const body = await request.json().catch(() => ({}));
    const forUserId = body.userId || userId;

    // Admin check for generating for other users
    if (forUserId !== userId) {
      const admin = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
      if (admin?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Gather context
    const [user, courseProgress, recentEvents, healthScore, existingRecs, referralCount] = await Promise.all([
      prisma.user.findUnique({
        where: { id: forUserId },
        select: { onboardingStage: true, plan: true, preferredGoal: true, createdAt: true, lastActiveAt: true },
      }),
      prisma.userCourseProgress.findMany({
        where: { userId: forUserId },
        include: { course: { select: { slug: true, title: true } } },
      }),
      prisma.userEvent.findMany({
        where: { userId: forUserId, createdAt: { gte: new Date(Date.now() - 30 * 86400000) } },
        select: { eventType: true, eventName: true, page: true },
      }),
      prisma.userHealthScore.findFirst({
        where: { userId: forUserId },
        orderBy: { calculatedAt: 'desc' },
      }),
      prisma.learningRecommendation.findMany({
        where: { userId: forUserId, status: 'active' },
      }),
      prisma.referralContact.count({ where: { userId: forUserId } }),
    ]);

    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    // Expire old active recs (older than 14 days)
    await prisma.learningRecommendation.updateMany({
      where: {
        userId: forUserId,
        status: 'active',
        createdAt: { lt: new Date(Date.now() - 14 * 86400000) },
      },
      data: { status: 'expired' },
    });

    // Clear existing active recs to regenerate fresh ones
    if (existingRecs.length > 0) {
      await prisma.learningRecommendation.updateMany({
        where: { userId: forUserId, status: 'active' },
        data: { status: 'expired' },
      });
    }

    // Build recommendations
    const recs = generateRecommendations({
      userId: forUserId,
      user,
      courseProgress,
      recentEvents,
      healthScore,
      referralCount,
    });

    // Save them
    if (recs.length > 0) {
      await prisma.learningRecommendation.createMany({ data: recs });
    }

    return NextResponse.json({ generated: recs.length, recommendations: recs });
  } catch (error) {
    console.error('Recommendation generation error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { recId, action } = await request.json();
    if (!recId || !['dismiss', 'complete'].includes(action)) {
      return NextResponse.json({ error: 'Invalid' }, { status: 400 });
    }

    const rec = await prisma.learningRecommendation.findFirst({
      where: { id: recId, userId: session.user.id },
    });
    if (!rec) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    await prisma.learningRecommendation.update({
      where: { id: recId },
      data: {
        status: action === 'dismiss' ? 'dismissed' : 'completed',
        ...(action === 'dismiss' ? { dismissedAt: new Date() } : { completedAt: new Date() }),
      },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

// ==========================================
// Recommendation Generator
// ==========================================

interface RecContext {
  userId: string;
  user: { onboardingStage: string; plan: string; preferredGoal: string | null; createdAt: Date; lastActiveAt: Date | null };
  courseProgress: Array<{ courseId: string; completedAt: Date | null; course: { slug: string; title: string } }>;
  recentEvents: Array<{ eventType: string; eventName: string; page: string | null }>;
  healthScore: { overallScore: number; recencyScore: number; frequencyScore: number; breadthScore: number; depthScore: number; streakScore: number; segment: string } | null;
  referralCount: number;
}

/** All available features the user can be pointed to.
 *  goalAlignment values match onboarding preferredGoal: referrals, visibility, patients, brand */
/** A tip saved with an older address, as it should open today. Without the agents' chat a review tip opens the course. Nothing saved changes. */
function currentRecommendation<T extends { targetId: string | null; targetLabel: string; reason: string; metadata: string | null }>(rec: T, chat: boolean): T {
  const feature = FEATURE_MAP.find((f) => f.slug === rec.targetId && ['reviews', 'website-builder'].includes(f.slug));
  if (!feature) return rec;
  return { ...rec, targetLabel: feature.label, reason: rec.reason.split(rec.targetLabel).join(feature.label), metadata: JSON.stringify({ url: feature.slug === 'reviews' && !chat ? '/learning/getting-reviews' : feature.url }) };
}

const FEATURE_MAP: Array<{ slug: string; label: string; url: string; goalAlignment: string[] }> = [
  { slug: 'bio-generator', label: 'AI Bio Generator', url: '/bio-generator', goalAlignment: ['visibility', 'brand'] },
  { slug: 'referrals', label: 'Referral Builder', url: '/referrals', goalAlignment: ['referrals'] },
  { slug: 'social-content', label: 'Content Studio', url: '/social-content', goalAlignment: ['visibility', 'brand'] },
  { slug: 'reviews', label: 'Google reviews with Sprout', url: REVIEW_CHAT_HREF, goalAlignment: ['patients', 'visibility'] },
  { slug: 'card-creator', label: 'Handwritten Cards', url: '/tools/card-creator', goalAlignment: ['referrals'] },
  { slug: 'website-builder', label: 'My Website', url: '/my-website', goalAlignment: ['visibility', 'brand', 'patients'] },
  { slug: 'market-intelligence', label: 'Market Intel', url: '/market-intelligence', goalAlignment: ['referrals', 'patients'] },
  { slug: 'psych-today', label: 'PT Optimizer', url: '/psych-today', goalAlignment: ['visibility', 'patients'] },
  { slug: 'community-groups', label: 'Community Groups', url: '/community-groups', goalAlignment: ['referrals', 'patients', 'visibility'] },
];

function generateRecommendations(ctx: RecContext) {
  const recs: Array<{
    userId: string; recType: string; targetId: string; targetLabel: string;
    reason: string; score: number; source: string; metadata?: string;
    expiresAt: Date;
  }> = [];

  const daysSinceSignup = (Date.now() - ctx.user.createdAt.getTime()) / 86400000;
  const visitedUrls = new Set(ctx.recentEvents.filter(e => e.page).map(e => e.page));
  const coreActions = new Set(ctx.recentEvents.filter(e => e.eventType === 'core_action').map(e => e.eventName));
  const expires = new Date(Date.now() + 14 * 86400000);

  // 1. Course recommendations based on progress
  const startedSlugs = new Set(ctx.courseProgress.map(cp => cp.course.slug));
  const incompleteCourses = ctx.courseProgress.filter(cp => !cp.completedAt);

  // Recommend continuing incomplete courses (highest priority)
  for (const cp of incompleteCourses.slice(0, 2)) {
    recs.push({
      userId: ctx.userId,
      recType: 'course',
      targetId: cp.course.slug,
      targetLabel: cp.course.title,
      reason: `You started this course but haven't finished yet. Pick up where you left off!`,
      score: 0.9,
      source: 'rule',
      expiresAt: expires,
    });
  }

  // 2. Feature recommendations based on usage gaps + health score
  const unusedFeatures = FEATURE_MAP.filter(f => {
    const hasVisited = Array.from(visitedUrls).some(u => u && (u.includes(f.slug) || (f.slug === 'website-builder' && u.includes(f.url))));
    return !hasVisited;
  });

  // Score by goal alignment (exact match against onboarding preferredGoal)
  const userGoal = (ctx.user.preferredGoal || '').toLowerCase();
  for (const feature of unusedFeatures.slice(0, 3)) {
    const goalMatch = userGoal ? feature.goalAlignment.includes(userGoal) : false;
    recs.push({
      userId: ctx.userId,
      recType: 'feature',
      targetId: feature.slug,
      targetLabel: feature.label,
      reason: goalMatch
        ? `This aligns with your growth goal. Try ${feature.label} to accelerate progress.`
        : `You haven't explored ${feature.label} yet — it can help grow your practice.`,
      score: goalMatch ? 0.85 : 0.6,
      source: 'rule',
      metadata: JSON.stringify({ url: feature.url }),
      expiresAt: expires,
    });
  }

  // 3. Health score-driven recommendations
  if (ctx.healthScore) {
    const hs = ctx.healthScore;

    // Weak dimension → targeted recommendation
    if (hs.breadthScore < 40) {
      recs.push({
        userId: ctx.userId,
        recType: 'action',
        targetId: 'breadth_boost',
        targetLabel: 'Explore New Features',
        reason: 'Your feature breadth score is low. Try using 2 tools you haven\'t explored yet this week.',
        score: 0.8,
        source: 'health_score',
        metadata: JSON.stringify({ dimension: 'breadth', score: hs.breadthScore }),
        expiresAt: expires,
      });
    }
    if (hs.streakScore < 40) {
      recs.push({
        userId: ctx.userId,
        recType: 'action',
        targetId: 'streak_build',
        targetLabel: 'Build Your Daily Streak',
        reason: 'Consistency is key! Complete at least one daily move each day to build your streak.',
        score: 0.75,
        source: 'health_score',
        metadata: JSON.stringify({ dimension: 'streak', score: hs.streakScore }),
        expiresAt: expires,
      });
    }
    if (hs.depthScore < 40 && !coreActions.has('bio_generated')) {
      recs.push({
        userId: ctx.userId,
        recType: 'action',
        targetId: 'depth_bio',
        targetLabel: 'Generate Your Professional Bio',
        reason: 'Completing core actions like bio generation significantly boosts your depth score.',
        score: 0.8,
        source: 'health_score',
        metadata: JSON.stringify({ dimension: 'depth', score: hs.depthScore, url: '/bio-generator' }),
        expiresAt: expires,
      });
    }

    // Re-engagement for red segment
    if (hs.segment === 'red') {
      recs.push({
        userId: ctx.userId,
        recType: 'reengagement',
        targetId: 'reengagement_red',
        targetLabel: 'Get Back on Track',
        reason: 'Your engagement has dropped. Start with one small action today — every step counts.',
        score: 0.95,
        source: 'health_score',
        metadata: JSON.stringify({ segment: 'red', overallScore: hs.overallScore }),
        expiresAt: expires,
      });
    }
  }

  // 4. New user quick wins
  if (daysSinceSignup < 14 && ctx.courseProgress.length === 0) {
    recs.push({
      userId: ctx.userId,
      recType: 'quick_win',
      targetId: 'first_course',
      targetLabel: 'Start Your First Course',
      reason: 'The Growth Academy has bite-sized lessons designed for busy providers. Start with a 5-min lesson.',
      score: 0.7,
      source: 'rule',
      metadata: JSON.stringify({ url: '/learning' }),
      expiresAt: expires,
    });
  }

  if (daysSinceSignup < 7 && ctx.referralCount === 0) {
    recs.push({
      userId: ctx.userId,
      recType: 'quick_win',
      targetId: 'first_referral',
      targetLabel: 'Add Your First Referral Contact',
      reason: 'Building your referral network starts with one contact. Add someone you already know!',
      score: 0.7,
      source: 'rule',
      metadata: JSON.stringify({ url: '/referrals' }),
      expiresAt: expires,
    });
  }

  // Sort by score and limit
  return recs.sort((a, b) => b.score - a.score).slice(0, 8);
}
