export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { isInternalEmail } from '@/lib/internal-access';
import { logAdminAction } from '@/lib/admin/audit';
import { computeHealthScore } from '@/lib/health-score';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!admin || (admin.role !== 'admin' || !isInternalEmail(admin.email))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const url = new URL(req.url);
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '25'), 50);
    const search = url.searchParams.get('search') || '';
    const lifecycle = url.searchParams.get('lifecycle') || '';
    const plan = url.searchParams.get('plan') || '';
    const sort = url.searchParams.get('sort') || 'health';
    const skip = (page - 1) * limit;

    const where: any = {};
    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { practiceProfile: { is: { practiceName: { contains: search, mode: 'insensitive' } } } },
      ];
    }
    if (plan) where.plan = plan;

    const totalCount = await prisma.user.count({ where });

    const users = await prisma.user.findMany({
      where,
      // Lifecycle is computed from health data, so a lifecycle filter has to be applied
      // before paging: load every matching user (capped), then page the filtered set below.
      skip: lifecycle ? 0 : skip,
      take: lifecycle ? 500 : limit,
      // "Recently active": nulls (never active) must sort last, otherwise they float to the top.
      orderBy: sort === 'newest' ? { createdAt: 'desc' } : sort === 'active' ? { lastActiveAt: { sort: 'desc', nulls: 'last' } } : { createdAt: 'desc' },
      select: {
        id: true, email: true, name: true, firstName: true, lastName: true,
        role: true, plan: true, signupSource: true, onboardingStage: true,
        lastActiveAt: true, createdAt: true,
        practiceProfile: { select: { practiceName: true, zipCode: true, specialties: true, bio: true, phone: true, website: true, bookingLink: true, states: true, npi: true } },
        _count: {
          select: {
            referralContacts: true,
            actionLogs: true,
            generatedContent: true,
            courseProgress: true,
            communityGroups: true,
          },
        },
      },
    });

    // Batch compute health scores
    const totalCourses = await prisma.course.count();
    const enriched = await Promise.all(
      users.map(async (user) => {
        // Streak calculation
        const recentActions = await prisma.actionLog.findMany({
          where: { userId: user.id, completed: true },
          orderBy: { createdAt: 'desc' },
          take: 60,
          select: { createdAt: true },
        });
        let streakDays = 0;
        if (recentActions.length > 0) {
          const dates = [...new Set(recentActions.map(a => a.createdAt.toISOString().split('T')[0]))];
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

        const completedCourses = await prisma.userCourseProgress.count({
          where: { userId: user.id, completedAt: { not: null } },
        });

        const contactActivities = await prisma.contactActivity.count({
          where: { contact: { userId: user.id } },
        });

        // Feature breadth: distinct action categories
        const distinctCategories = await prisma.actionLog.findMany({
          where: { userId: user.id },
          select: { category: true },
          distinct: ['category'],
        });

        // Profile completeness
        const pp = user.practiceProfile;
        const profileFields = pp ? [
          pp.practiceName, pp.zipCode, pp.bio, pp.phone, pp.website,
          pp.bookingLink, pp.npi,
          (pp.specialties?.length || 0) > 0 ? 'yes' : null,
          (pp.states?.length || 0) > 0 ? 'yes' : null,
        ].filter(Boolean).length : 0;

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

        return {
          id: user.id,
          email: user.email,
          name: user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Unknown',
          role: user.role,
          plan: user.plan,
          signupSource: user.signupSource,
          onboardingStage: user.onboardingStage,
          lastActiveAt: user.lastActiveAt,
          createdAt: user.createdAt,
          practiceName: pp?.practiceName,
          zipCode: pp?.zipCode,
          health,
          counts: {
            referrals: user._count.referralContacts,
            actions: user._count.actionLogs,
            content: user._count.generatedContent,
            courses: completedCourses,
            groups: user._count.communityGroups,
            streak: streakDays,
          },
        };
      })
    );

    // Sort by health if requested
    if (sort === 'health') {
      enriched.sort((a, b) => b.health.total - a.health.total);
    }

    // Filter by lifecycle if requested
    const filtered = lifecycle
      ? enriched.filter((u) => u.health.lifecycle === lifecycle)
      : enriched;
    const total = lifecycle ? filtered.length : totalCount;
    const pageRows = lifecycle ? filtered.slice(skip, skip + limit) : filtered;

    return NextResponse.json({
      users: pageRows,
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    console.error('Admin users error:', error);
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!admin || (admin.role !== 'admin' || !isInternalEmail(admin.email))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { userId, role, plan } = await req.json();
    if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 });

    const data: any = {};
    if (role && ['user', 'admin'].includes(role)) data.role = role;
    if (plan && ['free', 'pro'].includes(plan)) data.plan = plan;

    const before = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, plan: true, email: true, name: true } });
    if (!before) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    const updated = await prisma.user.update({ where: { id: userId }, data });
    const who = before.name || before.email;
    const auditor = { id: admin.id, email: admin.email, name: admin.name };
    if (data.role && data.role !== before.role) {
      await logAdminAction(auditor, { action: 'user.role', targetType: 'user', targetId: userId, summary: `Changed ${who} role ${before.role} → ${data.role}`, meta: { from: before.role, to: data.role } });
    }
    if (data.plan && data.plan !== before.plan) {
      await logAdminAction(auditor, { action: 'user.plan', targetType: 'user', targetId: userId, summary: `Changed ${who} plan ${before.plan} → ${data.plan}`, meta: { from: before.plan, to: data.plan } });
    }
    return NextResponse.json({ success: true, user: { id: updated.id, role: updated.role, plan: updated.plan } });
  } catch (error) {
    console.error('Admin update user error:', error);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}
