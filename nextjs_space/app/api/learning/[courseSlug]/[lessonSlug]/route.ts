export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { agentChatOpen } from '@/lib/feature-access';
import { currentTool, isReviewLink } from '@/lib/task-links';
import { prisma } from '@/lib/db';
import { ALL_COURSES } from '@/lib/learning-content';

export async function GET(_req: Request, { params }: { params: Promise<{ courseSlug: string; lessonSlug: string }> }) {
  const { courseSlug, lessonSlug } = await params;
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const course = await prisma.course.findUnique({ where: { slug: courseSlug } });
    if (!course) return NextResponse.json({ error: 'Course not found' }, { status: 404 });

    const lesson = await prisma.lesson.findFirst({
      where: { courseId: course.id, slug: lessonSlug },
      include: {
        quizQuestions: { orderBy: { order: 'asc' } },
      },
    });
    if (!lesson) return NextResponse.json({ error: 'Lesson not found' }, { status: 404 });

    const progress = await prisma.userLessonProgress.findUnique({
      where: { userId_lessonId: { userId: session.user.id, lessonId: lesson.id } },
    });

    // Get total lessons and next/prev
    const allLessons = await prisma.lesson.findMany({
      where: { courseId: course.id },
      orderBy: { order: 'asc' },
      select: { slug: true, order: true, title: true },
    });
    const currentIndex = allLessons.findIndex((l: any) => l.slug === lesson.slug);

    // Look up lastUpdated from static content data
    const staticCourse = ALL_COURSES.find((c: any) => c.slug === courseSlug);
    const staticLesson = staticCourse?.lessons.find((l: any) => l.slug === lessonSlug);

    return NextResponse.json({
      id: lesson.id,
      slug: lesson.slug,
      title: lesson.title,
      order: lesson.order,
      content: JSON.parse(lesson.content),
      lastUpdated: staticLesson?.lastUpdated || null,
      ...currentTool(lesson, isReviewLink(lesson.toolSpotlight) ? await agentChatOpen(session.user.id) : true),
      keyTakeaway: lesson.keyTakeaway,
      quizQuestions: lesson.quizQuestions.map((q: any) => ({
        id: q.id,
        question: q.question,
        options: JSON.parse(q.options),
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      })),
      completed: progress?.completed || false,
      quizScore: progress?.quizScore ?? null,
      quizAttempts: progress?.quizAttempts || 0,
      courseSlug: course.slug,
      courseTitle: course.title,
      totalLessons: allLessons.length,
      prevLesson: currentIndex > 0 ? allLessons[currentIndex - 1] : null,
      nextLesson: currentIndex < allLessons.length - 1 ? allLessons[currentIndex + 1] : null,
    });
  } catch (error) {
    console.error('Error fetching lesson:', error);
    return NextResponse.json({ error: 'Failed to fetch lesson' }, { status: 500 });
  }
}
