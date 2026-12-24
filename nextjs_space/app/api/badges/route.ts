export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { COURSE_BADGES, MASTER_BADGE } from '@/lib/badge-data';

/**
 * Get the current user's badge progress.
 * Returns which course badges are earned and master badge status.
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get completed courses (courses with completedAt set)
    const completedCourses = await prisma.userCourseProgress.findMany({
      where: {
        userId: session.user.id,
        completedAt: { not: null },
      },
      include: {
        course: { select: { slug: true } },
      },
    });

    const earnedSlugs = completedCourses.map(cp => cp.course.slug);
    const totalCourses = COURSE_BADGES.length;
    const hasMasterBadge = earnedSlugs.length >= MASTER_BADGE.coursesRequired;

    // Track master badge milestone if just achieved
    if (hasMasterBadge) {
      await prisma.userMilestone.upsert({
        where: {
          userId_milestone: {
            userId: session.user.id,
            milestone: 'np_marketing_specialist',
          },
        },
        update: {},
        create: {
          userId: session.user.id,
          milestone: 'np_marketing_specialist',
          metadata: { coursesCompleted: earnedSlugs.length },
        },
      });
    }

    return NextResponse.json({
      earnedBadges: earnedSlugs,
      totalCourses,
      completedCourses: earnedSlugs.length,
      hasMasterBadge,
      userName: session.user.name || 'PMHNP',
    });
  } catch (error) {
    console.error('Badge API error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
