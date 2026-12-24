export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { isInternalEmail } from '@/lib/internal-access';
import { computeHealthScore } from '@/lib/health-score';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!admin || (admin.role !== 'admin' || !isInternalEmail(admin.email))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const userId = (await params).id;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true, email: true, name: true, firstName: true, lastName: true,
        role: true, plan: true, signupSource: true, onboardingStage: true,
        lastActiveAt: true, createdAt: true, updatedAt: true, preferredGoal: true,
        practiceProfile: true,
        _count: {
          select: {
            referralContacts: true, actionLogs: true, generatedContent: true,
            courseProgress: true, communityGroups: true, leads: true,
            mailCampaigns: true, certificates: true, milestones: true,
            reengagementEmails: true, marketAlerts: true,
          },
        },
      },
    });

    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    // Activity timeline (last 60 actions)
    const timeline = await prisma.actionLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 60,
      select: { id: true, actionType: true, category: true, title: true, completed: true, points: true, createdAt: true },
    });

    // Course progress
    const courses = await prisma.userCourseProgress.findMany({
      where: { userId },
      include: { course: { select: { title: true, slug: true } } },
      orderBy: { startedAt: 'desc' },
    });

    // Milestones
    const milestones = await prisma.userMilestone.findMany({
      where: { userId },
      orderBy: { achievedAt: 'desc' },
    });

    // Engagement snapshots (last 12 weeks)
    const snapshots = await prisma.engagementSnapshot.findMany({
      where: { userId },
      orderBy: { weekStartDate: 'desc' },
      take: 12,
    });

    // Re-engagement emails
    const reengagementEmails = await prisma.reengagementEmail.findMany({
      where: { userId },
      orderBy: { sentAt: 'desc' },
      take: 10,
    });

    // Referral stages
    const referralPipeline = await prisma.referralContact.groupBy({
      by: ['stage'],
      where: { userId },
      _count: true,
    });

    // Generated content by platform
    const contentByPlatform = await prisma.generatedContent.groupBy({
      by: ['platform'],
      where: { userId },
      _count: true,
    });

    // Health score
    const totalCourses = await prisma.course.count();
    const completedCourses = courses.filter(c => c.completedAt).length;
    const contactActivities = await prisma.contactActivity.count({ where: { contact: { userId } } });
    const distinctCategories = await prisma.actionLog.findMany({
      where: { userId },
      select: { category: true },
      distinct: ['category'],
    });

    const pp = user.practiceProfile;
    const profileFields = pp ? [
      pp.practiceName, pp.zipCode, pp.bio, pp.phone, pp.website,
      pp.bookingLink, pp.npi,
      (pp.specialties?.length || 0) > 0 ? 'yes' : null,
      (pp.states?.length || 0) > 0 ? 'yes' : null,
    ].filter(Boolean).length : 0;

    // Streak
    let streakDays = 0;
    const streakActions = timeline.filter(a => a.completed);
    if (streakActions.length > 0) {
      const dates = [...new Set(streakActions.map(a => a.createdAt.toISOString().split('T')[0]))];
      const today = new Date().toISOString().split('T')[0];
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      if (dates[0] === today || dates[0] === yesterday) {
        streakDays = 1;
        for (let i = 1; i < dates.length; i++) {
          const d1 = new Date(dates[i - 1]).getTime();
          const d2 = new Date(dates[i]).getTime();
          if (d1 - d2 <= 86400000 * 1.5) streakDays++;
          else break;
        }
      }
    }

    const health = computeHealthScore({
      lastActiveAt: user.lastActiveAt,
      createdAt: user.createdAt,
      streakDays,
      coursesCompleted: completedCourses,
      totalCourses,
      referralContacts: user._count.referralContacts,
      contactActivities,
      distinctFeatures: distinctCategories.length,
      contentGenerated: user._count.generatedContent,
      profileFields,
      totalProfileFields: 9,
    });

    // Daily activity (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const dailyActions = await prisma.actionLog.groupBy({
      by: ['createdAt'],
      where: { userId, createdAt: { gte: thirtyDaysAgo } },
      _count: true,
    });
    const activityByDay: Record<string, number> = {};
    dailyActions.forEach(d => {
      const day = d.createdAt.toISOString().split('T')[0];
      activityByDay[day] = (activityByDay[day] || 0) + d._count;
    });

    return NextResponse.json({
      user: {
        id: user.id, email: user.email,
        name: user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim(),
        role: user.role, plan: user.plan, signupSource: user.signupSource,
        onboardingStage: user.onboardingStage, preferredGoal: user.preferredGoal,
        lastActiveAt: user.lastActiveAt, createdAt: user.createdAt,
        practiceProfile: user.practiceProfile ? {
          practiceName: user.practiceProfile.practiceName,
          zipCode: user.practiceProfile.zipCode,
          specialties: user.practiceProfile.specialties,
          states: user.practiceProfile.states,
          phone: user.practiceProfile.phone,
          website: user.practiceProfile.website,
        } : null,
      },
      health,
      counts: user._count,
      timeline,
      courses,
      milestones,
      snapshots,
      reengagementEmails,
      referralPipeline,
      contentByPlatform,
      activityByDay,
    });
  } catch (error) {
    console.error('Admin user detail error:', error);
    return NextResponse.json({ error: 'Failed to fetch user' }, { status: 500 });
  }
}
