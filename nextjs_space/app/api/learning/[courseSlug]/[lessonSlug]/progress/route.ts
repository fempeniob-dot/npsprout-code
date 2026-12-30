export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { recordEvent } from '@/lib/analytics/server';
import { ACTIVATION_EVENTS } from '@/lib/analytics/events';
import { agentChatOpen, COURSE_FEATURE_MAP, MILESTONE_FEATURES } from '@/lib/feature-access';
import { isReviewLink } from '@/lib/task-links';
import { issueQualifiedProgramCertificates } from '@/lib/issue-program-certificates';

export async function POST(req: Request, { params }: { params: Promise<{ courseSlug: string; lessonSlug: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { action, answers } = body; // action: 'complete_lesson' | 'submit_quiz'

    const course = await prisma.course.findUnique({ where: { slug: (await params).courseSlug } });
    if (!course) return NextResponse.json({ error: 'Course not found' }, { status: 404 });

    const lesson = await prisma.lesson.findFirst({
      where: { courseId: course.id, slug: (await params).lessonSlug },
      include: { quizQuestions: { orderBy: { order: 'asc' } } },
    });
    if (!lesson) return NextResponse.json({ error: 'Lesson not found' }, { status: 404 });

    if (action === 'submit_quiz') {
      if (!answers || !Array.isArray(answers)) {
        return NextResponse.json({ error: 'Answers required' }, { status: 400 });
      }

      // Grade quiz
      let correct = 0;
      const results = lesson.quizQuestions.map((q: any, i: number) => {
        const userAnswer = answers[i] ?? -1;
        const isCorrect = userAnswer === q.correctIndex;
        if (isCorrect) correct++;
        return {
          questionId: q.id,
          correct: isCorrect,
          correctIndex: q.correctIndex,
          userAnswer,
          explanation: q.explanation,
        };
      });

      const score = Math.round((correct / lesson.quizQuestions.length) * 100);
      const passed = score >= 80;

      // Update progress
      const existing = await prisma.userLessonProgress.findUnique({
        where: { userId_lessonId: { userId: session.user.id, lessonId: lesson.id } },
      });

      const progressData = {
        quizScore: existing?.quizScore ? Math.max(existing.quizScore, score) : score,
        quizAttempts: (existing?.quizAttempts || 0) + 1,
        ...(passed && !existing?.completed ? { completed: true, completedAt: new Date() } : {}),
      };

      await prisma.userLessonProgress.upsert({
        where: { userId_lessonId: { userId: session.user.id, lessonId: lesson.id } },
        update: progressData,
        create: {
          userId: session.user.id,
          lessonId: lesson.id,
          ...progressData,
        },
      });

      // Award points if passed and first time completing
      let pointsAwarded = 0;
      let courseJustCompleted = false;
      let toolQuickUnlocked = false;
      let unlockedFeature: { feature: string; label: string; href: string } | null = null;
      let milestoneUnlock: { feature: string; label: string; href: string } | null = null;
      let programCompleted: { programId: string; certificateTitle: string; badgeTier: string } | null = null;

      if (passed && !existing?.completed) {
        // +15 for lesson completion, +25 for quiz pass
        pointsAwarded = 40;
        await recordEvent(session.user.id, ACTIVATION_EVENTS.LESSON_COMPLETED, { courseSlug: course.slug, lessonSlug: lesson.slug });

        // Run action logs and course-completion check in parallel
        const [, , allLessons] = await Promise.all([
          prisma.actionLog.create({
            data: {
              userId: session.user.id,
              actionType: 'lesson_complete',
              category: 'Learning',
              title: `Completed: ${lesson.title}`,
              description: `Passed quiz with ${score}% in course "${course.title}"`,
              metadata: { courseSlug: course.slug, lessonSlug: lesson.slug, score },
              completed: true,
              completedAt: new Date(),
              points: 15,
            },
          }),
          prisma.actionLog.create({
            data: {
              userId: session.user.id,
              actionType: 'quiz_pass',
              category: 'Learning',
              title: `Quiz Passed: ${lesson.title}`,
              description: `Score: ${score}%`,
              metadata: { courseSlug: course.slug, lessonSlug: lesson.slug, score },
              completed: true,
              completedAt: new Date(),
              points: 25,
            },
          }),
          prisma.lesson.findMany({
            where: { courseId: course.id },
            select: { id: true },
          }),
        ]);

        // Check if course is now complete
        const completedLessons = await prisma.userLessonProgress.count({
          where: {
            userId: session.user.id,
            lessonId: { in: allLessons.map((l: any) => l.id) },
            completed: true,
          },
        });

        // Education cross-sell loop: the FIRST completed lesson quick-unlocks the
        // mapped tool. Surface that win immediately (not only at course completion).
        // A button to the agents' chat only for a member who can open that chat (asked again after the course is saved,
        // because finishing it can open the chat).
        const toolForCourse = async () => {
          const tool = COURSE_FEATURE_MAP[course.slug];
          return tool && (!isReviewLink(tool.href) || await agentChatOpen(session.user.id)) ? tool : undefined;
        };
        const featureForCourse = await toolForCourse();
        if (featureForCourse && completedLessons === 1 && completedLessons < allLessons.length) {
          toolQuickUnlocked = true;
          unlockedFeature = { feature: featureForCourse.feature, label: featureForCourse.label, href: featureForCourse.href };
        }

        if (completedLessons === allLessons.length) {
          await prisma.userCourseProgress.update({
            where: { userId_courseId: { userId: session.user.id, courseId: course.id } },
            data: { completedAt: new Date() },
          });
          courseJustCompleted = true;

          // Check what feature was unlocked
          const featureInfo = await toolForCourse();
          if (featureInfo) {
            unlockedFeature = { feature: featureInfo.feature, label: featureInfo.label, href: featureInfo.href };
          }

          // Check milestone unlocks (Daily Moves after 2 courses)
          const totalCompleted = await prisma.userCourseProgress.count({
            where: { userId: session.user.id, completedAt: { not: null } },
          });
          for (const [feat, info] of Object.entries(MILESTONE_FEATURES)) {
            if (totalCompleted === info.coursesRequired) {
              milestoneUnlock = { feature: feat, label: info.label, href: info.href };
            }
          }

          // Stackable Certificate System: auto-issue any program certificate the
          // user newly qualified for now that this course is complete.
          try {
            const completedCourseRows = await prisma.userCourseProgress.findMany({
              where: { userId: session.user.id, completedAt: { not: null } },
              select: { course: { select: { slug: true } } },
            });
            const completedSlugs = new Set(completedCourseRows.map((r: any) => r.course.slug));
            const issued = await issueQualifiedProgramCertificates(session.user.id, completedSlugs);
            if (issued.length > 0) {
              // Surface the highest-tier freshly-earned credential for celebration.
              const tierRank: Record<string, number> = { foundation: 1, specialist: 2, mastery: 3 };
              const top = issued.sort((a, b) => (tierRank[b.badgeTier] || 0) - (tierRank[a.badgeTier] || 0))[0];
              programCompleted = {
                programId: top.programId,
                certificateTitle: top.certificateTitle,
                badgeTier: top.badgeTier,
              };
            }
          } catch (e) {
            console.error('Auto-issue program certificate failed:', e);
          }
        }
      }

      return NextResponse.json({
        score,
        passed,
        correct,
        total: lesson.quizQuestions.length,
        results,
        pointsAwarded,
        courseJustCompleted: courseJustCompleted || false,
        toolQuickUnlocked: toolQuickUnlocked || false,
        unlockedFeature: unlockedFeature || null,
        milestoneUnlock: milestoneUnlock || null,
        programCompleted: programCompleted || null,
      });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Error updating progress:', error);
    return NextResponse.json({ error: 'Failed to update progress' }, { status: 500 });
  }
}