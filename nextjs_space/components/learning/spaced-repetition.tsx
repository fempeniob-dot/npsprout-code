'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain, RefreshCw, CheckCircle2, Clock, ChevronRight, Sparkles, ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface CompletedLesson {
  slug: string;
  title: string;
  courseSlug: string;
  courseTitle: string;
  keyTakeaway?: string;
}

interface SpacedRepetitionProps {
  completedLessons: CompletedLesson[];
}

// Simple spaced repetition: show review prompts for recently completed lessons
const REVIEW_PROMPTS = [
  'Did you implement the key strategy from this lesson this week?',
  'Can you explain the main concept to a colleague?',
  'Have you seen results from applying this technique?',
  'What was the most surprising insight from this lesson?',
  'Rate your confidence in applying this skill: Beginner → Intermediate → Expert',
];

export default function SpacedRepetition({ completedLessons }: SpacedRepetitionProps) {
  const router = useRouter();
  const [reviewedIds, setReviewedIds] = useState<Set<string>>(new Set());
  const [activeReview, setActiveReview] = useState<string | null>(null);

  // Show up to 3 lessons for review
  const lessonsToReview = completedLessons.slice(0, 5).filter(l => !reviewedIds.has(l.slug));

  const markReviewed = (slug: string) => {
    setReviewedIds(prev => new Set([...prev, slug]));
    setActiveReview(null);
  };

  if (completedLessons.length === 0) {
    return (
      <div className="text-center py-8">
        <Brain className="w-10 h-10 text-gray-300 mx-auto mb-3" />
        <h4 className="text-sm font-semibold text-gray-500 mb-1">No Review Prompts Yet</h4>
        <p className="text-xs text-gray-400 max-w-xs mx-auto">
          Complete some lessons first. Review prompts will appear here to help you retain what you&apos;ve learned.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center">
          <Brain className="w-4 h-4 text-violet-600" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-gray-900">Review & Retain</h3>
          <p className="text-xs text-gray-500">Quick check-ins on lessons you&apos;ve completed</p>
        </div>
        {lessonsToReview.length === 0 && completedLessons.length > 0 && (
          <span className="ml-auto text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-semibold">
            All reviewed!
          </span>
        )}
      </div>

      {/* All reviewed state */}
      {lessonsToReview.length === 0 && completedLessons.length > 0 && (
        <div className="text-center py-6 bg-green-50 border border-green-200 rounded-xl">
          <CheckCircle2 className="w-8 h-8 text-green-500 mx-auto mb-2" />
          <p className="text-sm text-green-700 font-medium">Great job! You&apos;ve reviewed all your recent lessons.</p>
          <p className="text-xs text-green-600 mt-1">Come back later for more review prompts.</p>
        </div>
      )}

      {/* Review Cards */}
      <div className="space-y-2">
        {lessonsToReview.map((lesson, idx) => {
          const isActive = activeReview === lesson.slug;
          const promptIdx = idx % REVIEW_PROMPTS.length;

          return (
            <div key={lesson.slug} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <button
                onClick={() => setActiveReview(isActive ? null : lesson.slug)}
                className="w-full text-left p-3.5 flex items-center gap-3"
              >
                <div className="w-8 h-8 rounded-lg bg-violet-50 flex items-center justify-center flex-shrink-0">
                  <RefreshCw className="w-4 h-4 text-violet-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{lesson.title}</p>
                  <p className="text-[11px] text-gray-400">{lesson.courseTitle}</p>
                </div>
                <ChevronRight className={`w-4 h-4 text-gray-400 transition-transform ${isActive ? 'rotate-90' : ''}`} />
              </button>

              <AnimatePresence>
                {isActive && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="px-3.5 pb-3.5 border-t border-gray-100 pt-3 space-y-3">
                      {/* Review prompt */}
                      <div className="bg-violet-50 rounded-lg p-3">
                        <div className="flex items-start gap-2">
                          <Sparkles className="w-4 h-4 text-violet-500 mt-0.5 flex-shrink-0" />
                          <p className="text-sm text-violet-800 font-medium">{REVIEW_PROMPTS[promptIdx]}</p>
                        </div>
                      </div>

                      {/* Key takeaway reminder */}
                      {lesson.keyTakeaway && (
                        <div className="bg-gray-50 rounded-lg p-3">
                          <p className="text-[10px] text-gray-500 uppercase tracking-wider font-semibold mb-1">Key Takeaway</p>
                          <p className="text-sm text-gray-700">{lesson.keyTakeaway}</p>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => markReviewed(lesson.slug)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 text-green-700 rounded-lg text-xs font-medium hover:bg-green-100 transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Yes, I applied this
                        </button>
                        <button
                          onClick={() => router.push(`/learning/${lesson.courseSlug}/${lesson.slug}`)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-200 transition-colors"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                          Review lesson
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
