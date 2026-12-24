export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function GET(_req: Request, { params }: { params: Promise<{ courseSlug: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const course = await prisma.course.findUnique({
      where: { slug: (await params).courseSlug },
      include: {
        lessons: {
          orderBy: { order: 'asc' },
          include: {
            _count: { select: { quizQuestions: true } },
          },
        },
      },
    });

    if (!course) return NextResponse.json({ error: 'Course not found' }, { status: 404 });

    const lessonProgress = await prisma.userLessonProgress.findMany({
      where: { userId: session.user.id, lessonId: { in: course.lessons.map((l: any) => l.id) } },
    });
    const progressMap = new Map(lessonProgress.map(p => [p.lessonId, p]));

    const courseProgress = await prisma.userCourseProgress.findFirst({
      where: { userId: session.user.id, courseId: course.id },
    });

    const cert = await prisma.certificate.findFirst({
      where: { userId: session.user.id, courseId: course.id },
    });

    // Ensure course progress record exists
    if (!courseProgress) {
      await prisma.userCourseProgress.create({
        data: { userId: session.user.id, courseId: course.id },
      });
    }

    const lessons = course.lessons.map((lesson: any) => {
      const prog: any = progressMap.get(lesson.id);
      return {
        id: lesson.id,
        slug: lesson.slug,
        title: lesson.title,
        order: lesson.order,
        quizQuestionCount: lesson._count.quizQuestions,
        completed: prog?.completed || false,
        quizScore: prog?.quizScore ?? null,
        quizAttempts: prog?.quizAttempts || 0,
      };
    });

    return NextResponse.json({
      id: course.id,
      slug: course.slug,
      title: course.title,
      description: course.description,
      category: course.category,
      icon: course.icon,
      estimatedMinutes: course.estimatedMinutes,
      certificateTitle: course.certificateTitle,
      lessons,
      completed: !!courseProgress?.completedAt,
      certificate: cert ? { shareToken: cert.shareToken, certificateNumber: cert.certificateNumber } : null,
    });
  } catch (error) {
    console.error('Error fetching course:', error);
    return NextResponse.json({ error: 'Failed to fetch course' }, { status: 500 });
  }
}
