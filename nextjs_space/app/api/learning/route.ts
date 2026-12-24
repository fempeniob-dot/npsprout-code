export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const courses = await prisma.course.findMany({
      orderBy: { order: 'asc' },
      include: {
        lessons: { select: { id: true }, orderBy: { order: 'asc' } },
        _count: { select: { lessons: true } },
      },
    });

    const userProgress = await prisma.userLessonProgress.findMany({
      where: { userId: session.user.id, completed: true },
      select: { lessonId: true },
    });
    const completedLessonIds = new Set(userProgress.map((p: { lessonId: string }) => p.lessonId));

    const courseProgress = await prisma.userCourseProgress.findMany({
      where: { userId: session.user.id },
      select: { courseId: true, completedAt: true },
    });
    const courseProgressMap = new Map(courseProgress.map((p: { courseId: string; completedAt: Date | null }) => [p.courseId, p]));

    const certificates = await prisma.certificate.findMany({
      where: { userId: session.user.id },
      select: { courseId: true, shareToken: true, certificateNumber: true },
    });
    const certMap = new Map(certificates.map((c: { courseId: string; shareToken: string; certificateNumber: string }) => [c.courseId, c]));

    const totalPoints = await prisma.actionLog.aggregate({
      where: { userId: session.user.id, completed: true },
      _sum: { points: true },
    });

    const data = courses.map((course: any) => {
      const lessonIds = course.lessons.map((l: { id: string }) => l.id);
      const completedCount = lessonIds.filter((id: string) => completedLessonIds.has(id)).length;
      const cp = courseProgressMap.get(course.id);
      const cert = certMap.get(course.id);
      return {
        id: course.id,
        slug: course.slug,
        title: course.title,
        description: course.description,
        category: course.category,
        icon: course.icon,
        order: course.order,
        estimatedMinutes: course.estimatedMinutes,
        lessonCount: course._count.lessons,
        completedLessons: completedCount,
        started: !!cp,
        completed: !!cp?.completedAt,
        certificate: cert || null,
      };
    });

    // Fetch user's preferred goal for personalization
    const userGoal = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { preferredGoal: true },
    });

    return NextResponse.json({ courses: data, totalPoints: totalPoints._sum.points || 0, preferredGoal: userGoal?.preferredGoal || null });
  } catch (error) {
    console.error('Error fetching courses:', error);
    return NextResponse.json({ error: 'Failed to fetch courses' }, { status: 500 });
  }
}
