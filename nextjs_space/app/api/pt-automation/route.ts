export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

const SEASONAL_THEMES: Record<number, { theme: string; emoji: string; angle: string }> = {
  0: { theme: 'New Year Renewal', emoji: '🎯', angle: 'Fresh starts, goal-setting for mental wellness' },
  1: { theme: 'Heart & Relationships', emoji: '💙', angle: 'Relationship stress, self-love' },
  2: { theme: 'Spring Renewal', emoji: '🌱', angle: 'Spring transitions, renewed energy' },
  3: { theme: 'Stress Awareness', emoji: '🧘', angle: 'Stress Awareness Month' },
  4: { theme: 'Mental Health Awareness', emoji: '💚', angle: 'Breaking stigma, reaching out' },
  5: { theme: 'Summer Transitions', emoji: '☀️', angle: 'Schedule changes, PTSD Awareness' },
  6: { theme: 'Mid-Year Reset', emoji: '🔄', angle: 'Summer self-care, mid-year check-in' },
  7: { theme: 'Back-to-School', emoji: '📚', angle: 'Anxiety, ADHD assessment season' },
  8: { theme: 'Suicide Prevention', emoji: '🤝', angle: 'Suicide Prevention Month' },
  9: { theme: 'World Mental Health', emoji: '🌍', angle: 'World Mental Health Day, ADHD Awareness' },
  10: { theme: 'Holiday Prep', emoji: '🍂', angle: 'Seasonal depression, gratitude' },
  11: { theme: 'Holiday Season', emoji: '❄️', angle: 'Holiday stress, SAD, year-end reflection' },
};

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = session.user.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        practiceProfile: {
          select: {
            lastPtRefreshAt: true,
            ptProfileUrl: true,
            lastListingAreaChangedAt: true,
            listingArea1Zip: true,
            listingArea2Zip: true,
            officeZip: true,
            rotationCadenceDays: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const profile = user.practiceProfile;
    const now = Date.now();
    const month = new Date().getMonth();
    const seasonal = SEASONAL_THEMES[month];

    // Freshness calculation
    const lastRefreshAt = profile?.lastPtRefreshAt;
    const daysSinceRefresh = lastRefreshAt
      ? Math.floor((now - new Date(lastRefreshAt).getTime()) / 86400000)
      : null;

    let freshnessStatus: 'fresh' | 'aging' | 'stale' | 'unknown' = 'unknown';
    if (daysSinceRefresh === null) freshnessStatus = 'unknown';
    else if (daysSinceRefresh < 30) freshnessStatus = 'fresh';
    else if (daysSinceRefresh < 60) freshnessStatus = 'aging';
    else freshnessStatus = 'stale';

    // ZIP rotation status
    const lastZipRotation = profile?.lastListingAreaChangedAt;
    const daysSinceZipRotation = lastZipRotation
      ? Math.floor((now - new Date(lastZipRotation).getTime()) / 86400000)
      : null;
    const zipRotationDue = daysSinceZipRotation !== null
      ? daysSinceZipRotation >= (profile?.rotationCadenceDays || 14)
      : (profile?.listingArea1Zip || profile?.listingArea2Zip) ? true : false;

    // Monthly seasonal refresh check
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const seasonalRefresh = await prisma.generatedContent.findFirst({
      where: {
        userId,
        platform: 'psychology_today',
        contentType: 'seasonal_refresh',
        createdAt: { gte: monthStart },
      },
      select: { id: true, createdAt: true, content: true },
      orderBy: { createdAt: 'desc' },
    });

    // PT course progress
    const ptCourseProgress = await prisma.userCourseProgress.findFirst({
      where: { userId, courseId: 'psychology-today' },
      select: { completedAt: true, startedAt: true },
    });

    // Recent PT actions count (last 30 days)
    const thirtyDaysAgo = new Date(now - 30 * 86400000);
    const recentPtContent = await prisma.generatedContent.count({
      where: {
        userId,
        platform: 'psychology_today',
        createdAt: { gte: thirtyDaysAgo },
      },
    });

    // Calculate overall PT health score (0-100)
    let ptHealthScore = 0;
    // Freshness (40 points max)
    if (freshnessStatus === 'fresh') ptHealthScore += 40;
    else if (freshnessStatus === 'aging') ptHealthScore += 20;
    else if (freshnessStatus === 'stale') ptHealthScore += 0;
    else ptHealthScore += 10; // unknown — partial credit for having a profile
    // ZIP management (20 points)
    if (profile?.listingArea1Zip && profile?.listingArea2Zip) ptHealthScore += 10;
    else if (profile?.listingArea1Zip || profile?.listingArea2Zip) ptHealthScore += 5;
    if (!zipRotationDue) ptHealthScore += 10;
    // Course completion (20 points)
    if (ptCourseProgress?.completedAt) ptHealthScore += 20;
    else if (ptCourseProgress?.startedAt) ptHealthScore += 10;
    // Profile URL set (10 points)
    if (profile?.ptProfileUrl) ptHealthScore += 10;
    // Recent activity (10 points)
    if (recentPtContent >= 2) ptHealthScore += 10;
    else if (recentPtContent >= 1) ptHealthScore += 5;

    // Action items
    const actionItems: Array<{
      id: string;
      label: string;
      description: string;
      urgency: 'low' | 'medium' | 'high';
      ctaUrl: string;
      ctaLabel: string;
      completed: boolean;
    }> = [];

    // Freshness action
    if (freshnessStatus === 'stale') {
      actionItems.push({
        id: 'refresh_profile',
        label: 'Refresh your PT profile',
        description: `${daysSinceRefresh} days since last update — you're losing ranking`,
        urgency: 'high',
        ctaUrl: '/psych-today?tab=profile-refresh',
        ctaLabel: 'Refresh Now',
        completed: false,
      });
    } else if (freshnessStatus === 'aging') {
      actionItems.push({
        id: 'refresh_profile',
        label: 'Update your PT profile',
        description: `${daysSinceRefresh} days since last refresh — update soon to maintain ranking`,
        urgency: 'medium',
        ctaUrl: '/psych-today?tab=profile-refresh',
        ctaLabel: 'Refresh',
        completed: false,
      });
    } else if (freshnessStatus === 'fresh') {
      actionItems.push({
        id: 'refresh_profile',
        label: 'Profile freshness',
        description: `Updated ${daysSinceRefresh} days ago — looking great!`,
        urgency: 'low',
        ctaUrl: '/psych-today?tab=profile-refresh',
        ctaLabel: 'View',
        completed: true,
      });
    }

    // Seasonal refresh action
    if (!seasonalRefresh) {
      actionItems.push({
        id: 'seasonal_refresh',
        label: `${seasonal.emoji} ${seasonal.theme} bio ready`,
        description: `Generate a seasonally-relevant bio update for this month`,
        urgency: 'medium',
        ctaUrl: '/psych-today?tab=profile-refresh',
        ctaLabel: 'Generate',
        completed: false,
      });
    } else {
      actionItems.push({
        id: 'seasonal_refresh',
        label: `${seasonal.emoji} ${seasonal.theme} refresh generated`,
        description: `Seasonal bio ready — copy to Psychology Today`,
        urgency: 'low',
        ctaUrl: '/psych-today?tab=profile-refresh',
        ctaLabel: 'View Draft',
        completed: true,
      });
    }

    // ZIP rotation action
    if (zipRotationDue && (profile?.listingArea1Zip || profile?.listingArea2Zip)) {
      actionItems.push({
        id: 'zip_rotation',
        label: 'Rotate your ZIP codes',
        description: daysSinceZipRotation !== null
          ? `${daysSinceZipRotation} days since last rotation — time to expand reach`
          : 'Set up ZIP rotation to appear in more searches',
        urgency: daysSinceZipRotation && daysSinceZipRotation > 21 ? 'high' : 'medium',
        ctaUrl: '/psych-today?tab=zip-rotation',
        ctaLabel: 'Rotate',
        completed: false,
      });
    } else if (profile?.listingArea1Zip || profile?.listingArea2Zip) {
      actionItems.push({
        id: 'zip_rotation',
        label: 'ZIP codes up to date',
        description: `Rotated ${daysSinceZipRotation} days ago — on schedule`,
        urgency: 'low',
        ctaUrl: '/psych-today?tab=zip-rotation',
        ctaLabel: 'View',
        completed: true,
      });
    }

    return NextResponse.json({
      ptHealthScore,
      freshnessStatus,
      daysSinceRefresh,
      seasonal,
      hasSeasonalRefresh: !!seasonalRefresh,
      zipRotationDue,
      daysSinceZipRotation,
      zips: {
        slot1: profile?.listingArea1Zip || null,
        slot2: profile?.listingArea2Zip || null,
        office: profile?.officeZip || null,
      },
      ptProfileUrl: profile?.ptProfileUrl || null,
      courseCompleted: !!ptCourseProgress?.completedAt,
      courseStarted: !!ptCourseProgress?.startedAt,
      actionItems,
    });
  } catch (error) {
    console.error('PT automation API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
