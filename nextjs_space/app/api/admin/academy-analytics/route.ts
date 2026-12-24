export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { isInternalEmail } from '@/lib/internal-access';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true, email: true } });
    if ((user?.role !== 'admin' || !isInternalEmail(user?.email))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    // 1. Course completion funnel
    const totalUsers = await prisma.user.count();
    const usersWithCourseStart = await prisma.userCourseProgress.groupBy({
      by: ['userId'],
    });
    const usersWithCompletion = await prisma.userCourseProgress.groupBy({
      by: ['userId'],
      where: { completedAt: { not: null } },
    });
    const totalCertificates = await prisma.certificate.count();

    // Per-course breakdown
    const courses = await prisma.course.findMany({
      include: {
        userProgress: true,
        certificates: true,
        _count: { select: { lessons: true } },
      },
      orderBy: { order: 'asc' },
    });

    const courseBreakdown = courses.map(c => ({
      slug: c.slug,
      title: c.title,
      lessonCount: c._count.lessons,
      started: c.userProgress.length,
      completed: c.userProgress.filter((p: any) => p.completedAt).length,
      certificates: c.certificates.length,
    }));

    // 2. Share analytics
    const shareEvents = await prisma.shareEvent.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    const totalShares = shareEvents.length;
    const sharesByPlatform: Record<string, number> = {};
    const sharesByType: Record<string, number> = {};
    const sharesByDay: Record<string, number> = {};

    shareEvents.forEach(e => {
      sharesByPlatform[e.platform] = (sharesByPlatform[e.platform] || 0) + 1;
      sharesByType[e.type] = (sharesByType[e.type] || 0) + 1;
      const day = e.createdAt.toISOString().split('T')[0];
      sharesByDay[day] = (sharesByDay[day] || 0) + 1;
    });

    // 3. Referral tracking
    const referrals = await prisma.academyReferral.findMany({
      include: {
        referrer: { select: { name: true, email: true } },
        referredUser: {
          select: {
            name: true,
            email: true,
            createdAt: true,
            certificates: { select: { id: true } },
            courseProgress: { where: { completedAt: { not: null } }, select: { id: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const totalReferrals = referrals.length;
    const convertedReferrals = referrals.filter(r => r.converted).length;
    const referralsBySource: Record<string, number> = {};
    referrals.forEach(r => {
      referralsBySource[r.source] = (referralsBySource[r.source] || 0) + 1;
    });

    // Top referrers
    const referrerMap: Record<string, { name: string; email: string; count: number; converted: number }> = {};
    referrals.forEach(r => {
      if (!referrerMap[r.referrerId]) {
        referrerMap[r.referrerId] = {
          name: r.referrer.name || 'Unknown',
          email: r.referrer.email,
          count: 0,
          converted: 0,
        };
      }
      referrerMap[r.referrerId].count++;
      if (r.converted) referrerMap[r.referrerId].converted++;
    });
    const topReferrers = Object.values(referrerMap)
      .sort((a, b) => b.converted - a.converted)
      .slice(0, 10);

    // 4. Recent activity timeline
    const recentShares = shareEvents.slice(0, 20).map(e => ({
      type: 'share' as const,
      platform: e.platform,
      entityTitle: e.entityTitle,
      shareType: e.type,
      createdAt: e.createdAt,
    }));

    const recentReferrals = referrals.slice(0, 20).map(r => ({
      type: 'referral' as const,
      referrerName: r.referrer.name,
      referredName: r.referredUser?.name || r.referredEmail || 'Unknown',
      source: r.source,
      converted: r.converted,
      createdAt: r.createdAt,
    }));

    return NextResponse.json({
      funnel: {
        totalUsers,
        usersStartedCourse: usersWithCourseStart.length,
        usersCompletedCourse: usersWithCompletion.length,
        totalCertificates,
      },
      courseBreakdown,
      shares: {
        total: totalShares,
        byPlatform: sharesByPlatform,
        byType: sharesByType,
        byDay: sharesByDay,
      },
      referrals: {
        total: totalReferrals,
        converted: convertedReferrals,
        bySource: referralsBySource,
        topReferrers,
      },
      recentActivity: [...recentShares, ...recentReferrals]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 30),
    });
  } catch (error) {
    console.error('Error fetching academy analytics:', error);
    return NextResponse.json({ error: 'Failed to fetch analytics' }, { status: 500 });
  }
}
