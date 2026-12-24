'use client';

import { useEffect, useState, useCallback } from 'react';
import { fireConfetti as fireSafeConfetti, fireConfettiBurst } from '@/lib/confetti';
import { useRouter, useParams } from 'next/navigation';
import { Clock, CheckCircle2, ArrowLeft, ArrowRight } from 'lucide-react';
// Reading time calculated inline from lesson content
import { getToolByAppRoute } from '@/lib/tool-marketing-data';
import ActionWorksheets from '@/components/learning/action-worksheets';
import CardLessonView from '@/components/learning/card-lesson-view';
import CardQuizView from '@/components/learning/card-quiz-view';
import type { ContentSection } from '@/components/learning/card-lesson-view';

interface QuizQ {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface LessonDetail {
  id: string;
  slug: string;
  title: string;
  order: number;
  content: ContentSection[];
  toolSpotlight?: string;
  toolName?: string;
  keyTakeaway?: string;
  quizQuestions: QuizQ[];
  completed: boolean;
  quizScore: number | null;
  quizAttempts: number;
  courseSlug: string;
  courseTitle: string;
  totalLessons: number;
  prevLesson: { slug: string; title: string } | null;
  nextLesson: { slug: string; title: string } | null;
  lastUpdated?: string;
}

// Confetti helper
async function fireConfetti(intensity: 'lesson' | 'course') {
  if (intensity === 'course') {
    fireConfettiBurst(1500, 200, () => ({ particleCount: 40, spread: 80, origin: { x: Math.random(), y: Math.random() * 0.4 }, colors: ['#23864f', '#1c6d41', '#fbbf24', '#34d399'] }));
  } else {
    void fireSafeConfetti({ particleCount: 60, spread: 70, origin: { y: 0.7 }, colors: ['#23864f', '#1c6d41', '#60a5fa', '#34d399'] });
  }
}

export default function LessonPage() {
  const router = useRouter();
  const params = useParams();
  const courseSlug = params.courseSlug as string;
  const lessonSlug = params.lessonSlug as string;

  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [showQuiz, setShowQuiz] = useState(false);

  // Calculate reading time
  const readingTime = lesson ? (() => {
    const WORDS_PER_MINUTE = 200;
    let wordCount = 0;
    for (const s of lesson.content) {
      if (s.content) wordCount += s.content.split(/\s+/).length;
      if (s.items) s.items.forEach(item => { wordCount += item.split(/\s+/).length; });
      if (s.stepItems) s.stepItems.forEach(si => { wordCount += si.step.split(/\s+/).length + si.detail.split(/\s+/).length; });
      if (s.options) s.options.forEach(o => { wordCount += o.label.split(/\s+/).length + o.feedback.split(/\s+/).length; });
    }
    wordCount += lesson.quizQuestions.reduce((acc, q) => acc + q.question.split(/\s+/).length + q.options.join(' ').split(/\s+/).length, 0);
    return Math.max(2, Math.ceil(wordCount / WORDS_PER_MINUTE));
  })() : 0;

  const fetchLesson = useCallback(async () => {
    setLoading(true);
    setShowQuiz(false);
    try {
      const res = await fetch(`/api/learning/${courseSlug}/${lessonSlug}`);
      if (res.ok) setLesson(await res.json());
    } catch (e) {
      console.error('Failed to fetch lesson:', e);
    } finally {
      setLoading(false);
    }
  }, [courseSlug, lessonSlug]);

  useEffect(() => { fetchLesson(); }, [fetchLesson]);

  // Quiz submission handler
  const handleQuizSubmit = async (orderedAnswers: number[]) => {
    if (!lesson) return null;
    try {
      const res = await fetch(`/api/learning/${courseSlug}/${lessonSlug}/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'submit_quiz', answers: orderedAnswers }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.passed) {
          setLesson(prev => prev ? { ...prev, completed: true, quizScore: data.score } : prev);
          // Confetti now fires from CardQuizView directly for reliable celebration
          // Stackable Certificate System: if a program was just earned, flag it so
          // the Academy shows the celebration + credential when the user returns.
          if (data.programCompleted?.programId && typeof window !== 'undefined') {
            try { localStorage.setItem('npmh_celebrate_program', data.programCompleted.programId); } catch {}
          }
        }
        return data;
      }
    } catch (e) {
      console.error('Failed to submit quiz:', e);
    }
    return null;
  };

  const handleToolClick = () => {
    if (!lesson?.toolSpotlight) return;
    const tool = getToolByAppRoute(lesson.toolSpotlight);
    if (tool) {
      const returnTo = `/learning/${courseSlug}/${lessonSlug}`;
      router.push(`/tools/${tool.slug}?returnTo=${encodeURIComponent(returnTo)}`);
    } else {
      router.push(lesson.toolSpotlight);
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-5 w-32 bg-gray-200 rounded" />
          <div className="h-8 w-3/4 bg-gray-200 rounded" />
          <div className="h-3 w-20 bg-gray-200 rounded" />
          <div className="h-[400px] bg-gray-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="max-w-2xl mx-auto text-center py-20">
        <p className="text-gray-500">Lesson not found.</p>
        <button onClick={() => router.push(`/learning/${courseSlug}`)} className="mt-4 text-[#23864f] hover:underline">Back to course</button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto pb-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm flex-wrap mb-4">
        <button onClick={() => router.push('/learning')} className="text-gray-400 hover:text-[#23864f]">Academy</button>
        <span className="text-gray-300">/</span>
        <button onClick={() => router.push(`/learning/${courseSlug}`)} className="text-gray-400 hover:text-[#23864f]">{lesson.courseTitle}</button>
        <span className="text-gray-300">/</span>
        <span className="text-gray-700 font-medium">Lesson {lesson.order}</span>
      </div>

      {/* Lesson Header */}
      <div className="border-b border-gray-200 pb-4 mb-5">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <span className="text-xs text-gray-400">Lesson {lesson.order} of {lesson.totalLessons}</span>
          <span className="text-xs text-gray-300">·</span>
          <span className="text-xs text-gray-400 flex items-center gap-1"><Clock className="w-3 h-3" /> {readingTime} min read</span>
          {lesson.completed && (
            <span className="text-xs font-medium text-green-600 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Completed</span>
          )}
          {lesson.lastUpdated && (
            <span className="text-xs text-gray-300 hidden sm:inline">· Updated {new Date(lesson.lastUpdated).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
          )}
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">{lesson.title}</h1>
      </div>

      {/* Card-based content or quiz */}
      {!showQuiz ? (
        <>
          <CardLessonView
            content={lesson.content}
            onRequestQuiz={() => setShowQuiz(true)}
            lessonCompleted={lesson.completed}
            toolSpotlight={lesson.toolSpotlight}
            toolName={lesson.toolName}
            keyTakeaway={lesson.keyTakeaway}
            onToolClick={handleToolClick}
          />

          {/* Action Worksheets below card view */}
          <div className="mt-6">
            <ActionWorksheets courseSlug={courseSlug} lessonSlug={lesson.slug} />
          </div>

          {/* Lesson navigation */}
          <div className="flex items-center justify-between pt-4 mt-4 border-t border-gray-200">
            {lesson.prevLesson ? (
              <button onClick={() => router.push(`/learning/${courseSlug}/${lesson.prevLesson!.slug}`)} className="flex items-center gap-2 text-sm text-gray-500 hover:text-[#23864f] max-w-[45%] text-left">
                <ArrowLeft className="w-4 h-4 flex-shrink-0" /> <span className="truncate">{lesson.prevLesson.title}</span>
              </button>
            ) : <div />}
            {lesson.nextLesson ? (
              <button onClick={() => router.push(`/learning/${courseSlug}/${lesson.nextLesson!.slug}`)} className="flex items-center gap-2 text-sm text-gray-500 hover:text-[#23864f] max-w-[45%] text-right">
                <span className="truncate">{lesson.nextLesson.title}</span> <ArrowRight className="w-4 h-4 flex-shrink-0" />
              </button>
            ) : <div />}
          </div>
        </>
      ) : (
        <CardQuizView
          quizQuestions={lesson.quizQuestions}
          lessonTitle={lesson.title}
          onSubmit={handleQuizSubmit}
          onRetry={() => {}}
          onReviewLesson={() => setShowQuiz(false)}
          onNextLesson={lesson.nextLesson ? () => router.push(`/learning/${courseSlug}/${lesson.nextLesson!.slug}`) : undefined}
          onBackToCourse={() => router.push(`/learning/${courseSlug}`)}
          onUnlockedFeature={(href) => router.push(href)}
          onMilestoneClick={(href) => router.push(href)}
          hasNextLesson={!!lesson.nextLesson}
        />
      )}
    </div>
  );
}
