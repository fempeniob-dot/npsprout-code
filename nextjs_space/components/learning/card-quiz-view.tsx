'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { fireConfetti, fireConfettiBurst } from '@/lib/confetti';
import { motion, AnimatePresence, type PanInfo } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, CheckCircle2, AlertTriangle, RotateCcw,
  Award, Loader2, Zap, Sparkles, BookOpen
} from 'lucide-react';

interface QuizQ {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface QuizResult {
  questionId: string;
  correct: boolean;
  correctIndex: number;
  userAnswer: number;
  explanation: string;
}

interface QuizResultData {
  score: number;
  passed: boolean;
  results: QuizResult[];
  pointsAwarded: number;
  courseJustCompleted?: boolean;
  toolQuickUnlocked?: boolean;
  unlockedFeature?: { feature: string; label: string; href: string } | null;
  milestoneUnlock?: { feature: string; label: string; href: string } | null;
}

interface CardQuizViewProps {
  quizQuestions: QuizQ[];
  lessonTitle: string;
  onSubmit: (answers: number[]) => Promise<QuizResultData | null>;
  onRetry: () => void;
  onReviewLesson: () => void;
  onNextLesson?: () => void;
  onBackToCourse?: () => void;
  onUnlockedFeature?: (href: string) => void;
  onMilestoneClick?: (href: string) => void;
  hasNextLesson: boolean;
}

const SWIPE_THRESHOLD = 50;
const SWIPE_VELOCITY = 0.3;

// Confetti helper — fires celebration directly from quiz view
async function fireQuizConfetti(isCourseComplete: boolean) {
  if (isCourseComplete) {
    // Full fireworks for course completion
    fireConfettiBurst(2000, 180, () => ({ particleCount: 50, spread: 90, origin: { x: Math.random(), y: Math.random() * 0.4 }, colors: ['#23864f', '#1c6d41', '#fbbf24', '#34d399', '#4bb27a'] }));
  } else {
    // Burst for quiz pass
    void fireConfetti({ particleCount: 80, spread: 80, origin: { y: 0.65 }, colors: ['#23864f', '#1c6d41', '#60a5fa', '#34d399'] });
    setTimeout(() => {
      void fireConfetti({ particleCount: 40, spread: 60, origin: { y: 0.7, x: 0.3 }, colors: ['#fbbf24', '#34d399', '#23864f'] });
    }, 250);
  }
}

export default function CardQuizView({
  quizQuestions,
  lessonTitle,
  onSubmit,
  onRetry,
  onReviewLesson,
  onNextLesson,
  onBackToCourse,
  onUnlockedFeature,
  onMilestoneClick,
  hasNextLesson,
}: CardQuizViewProps) {
  const [currentQ, setCurrentQ] = useState(0);
  const [direction, setDirection] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState<QuizResultData | null>(null);

  // Total: questions + (grading/results page if submitting or submitted)
  const totalCards = (results || submitting) ? quizQuestions.length + 1 : quizQuestions.length;

  const goNext = useCallback(() => {
    if (currentQ < totalCards - 1) {
      setDirection(1);
      setCurrentQ(c => c + 1);
    }
  }, [currentQ, totalCards]);

  const goPrev = useCallback(() => {
    if (currentQ > 0) {
      setDirection(-1);
      setCurrentQ(c => c - 1);
    }
  }, [currentQ]);

  // Keyboard
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); goNext(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goPrev(); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [goNext, goPrev]);

  const handleDragEnd = (_: any, info: PanInfo) => {
    const { offset, velocity } = info;
    if (offset.x < -SWIPE_THRESHOLD || velocity.x < -SWIPE_VELOCITY) goNext();
    else if (offset.x > SWIPE_THRESHOLD || velocity.x > SWIPE_VELOCITY) goPrev();
  };

  const confettiFired = useRef(false);

  const handleSubmit = async () => {
    setSubmitting(true);
    confettiFired.current = false;
    // Navigate to grading card immediately for perceived speed
    setDirection(1);
    setCurrentQ(quizQuestions.length);
    const orderedAnswers = quizQuestions.map((_, i) => answers[i] ?? -1);
    const data = await onSubmit(orderedAnswers);
    if (data) {
      setResults(data);
      // Fire confetti from within CardQuizView for reliable celebration
      if (data.passed && !confettiFired.current) {
        confettiFired.current = true;
        fireQuizConfetti(!!data.courseJustCompleted);
      }
    }
    setSubmitting(false);
  };

  const handleRetry = () => {
    setAnswers({});
    setResults(null);
    setCurrentQ(0);
    setDirection(-1);
    onRetry();
  };

  const allAnswered = Object.keys(answers).length === quizQuestions.length;
  const progressPct = totalCards > 1 ? ((currentQ + 1) / totalCards) * 100 : 100;

  const variants = {
    enter: (dir: number) => ({ x: dir >= 0 ? 80 : -80, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (dir: number) => ({ x: dir >= 0 ? -80 : 80, opacity: 0 }),
  };

  const renderCard = () => {
    // Grading animation card
    if (submitting && currentQ === quizQuestions.length) {
      return (
        <div className="flex flex-col items-center justify-center py-10 space-y-4">
          <div className="relative">
            <div className="w-16 h-16 rounded-full border-4 border-gray-200 border-t-[#23864f] animate-spin" />
          </div>
          <p className="text-lg font-semibold text-gray-800">Grading your quiz...</p>
          <p className="text-sm text-gray-500">Checking answers and updating your progress</p>
        </div>
      );
    }

    // Results card
    if (results && currentQ === quizQuestions.length) {
      return <ResultsCard results={results} questions={quizQuestions} onRetry={handleRetry} onReviewLesson={onReviewLesson} onNextLesson={onNextLesson} onBackToCourse={onBackToCourse} onUnlockedFeature={onUnlockedFeature} onMilestoneClick={onMilestoneClick} hasNextLesson={hasNextLesson} />;
    }

    // Question card
    const q = quizQuestions[currentQ];
    if (!q) return null;

    // If results exist and we're reviewing a question
    const result = results?.results[currentQ];

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-medium text-[#23864f] bg-[#23864f]/10 px-2 py-0.5 rounded">Question {currentQ + 1} of {quizQuestions.length}</span>
          {result && (
            <span className={`text-xs font-medium px-2 py-0.5 rounded ${result.correct ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
              {result.correct ? '✓ Correct' : '✗ Incorrect'}
            </span>
          )}
        </div>
        <p className="text-base font-medium text-gray-900">{q.question}</p>
        <div className="space-y-2">
          {q.options.map((opt, oi) => {
            const isSelected = answers[currentQ] === oi;
            const isCorrectAnswer = result && oi === q.correctIndex;
            const isWrongSelection = result && isSelected && !result.correct;

            let style = 'border-gray-200 hover:border-gray-300 bg-white';
            if (result) {
              if (isCorrectAnswer) style = 'border-green-400 bg-green-50';
              else if (isWrongSelection) style = 'border-red-400 bg-red-50 line-through';
              else style = 'border-gray-200 bg-gray-50 opacity-60';
            } else if (isSelected) {
              style = 'border-[#23864f] bg-violet-50';
            }

            return (
              <button
                key={oi}
                onClick={() => { if (!results) setAnswers(prev => ({ ...prev, [currentQ]: oi })); }}
                disabled={!!results}
                className={`w-full text-left px-4 py-3 min-h-[48px] rounded-xl border transition-all text-sm touch-manipulation ${style}`}
              >
                <div className="flex items-center gap-3">
                  {!results && (
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                      isSelected ? 'border-[#23864f] bg-[#23864f]' : 'border-gray-300'
                    }`}>
                      {isSelected && <div className="w-2 h-2 bg-white rounded-full" />}
                    </div>
                  )}
                  {result && isCorrectAnswer && <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />}
                  {result && isWrongSelection && <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" />}
                  <span className="text-gray-700">{String.fromCharCode(65 + oi)}. {opt}</span>
                </div>
              </button>
            );
          })}
        </div>
        {result && (
          <p className="text-xs text-gray-500 italic bg-gray-50 rounded-lg p-3">{result.explanation}</p>
        )}
      </div>
    );
  };

  const isLastQuestion = currentQ === quizQuestions.length - 1;
  const isOnResults = results && currentQ === quizQuestions.length;

  return (
    <div className="flex flex-col">
      {/* Progress */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs text-gray-400 font-medium">
            {isOnResults ? 'Results' : `Question ${currentQ + 1} of ${quizQuestions.length}`}
          </span>
          <span className="text-xs text-gray-400 bg-violet-50 px-2 py-0.5 rounded">80% to pass</span>
        </div>
        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-[#23864f] rounded-full"
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          />
        </div>
      </div>

      {/* Card area */}
      <div className="relative overflow-hidden">
        <AnimatePresence initial={false} custom={direction} mode="wait">
          <motion.div
            key={currentQ}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.15}
            onDragEnd={handleDragEnd}
            className="w-full touch-pan-y"
          >
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 sm:p-6">
              {renderCard()}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between mt-4 gap-3">
        <button
          onClick={goPrev}
          disabled={currentQ === 0}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-all touch-manipulation disabled:opacity-30 disabled:cursor-not-allowed bg-gray-100 hover:bg-gray-200 text-gray-700"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>

        {/* Center info */}
        <div className="flex items-center gap-1">
          {!isOnResults && quizQuestions.map((_, i) => (
            <button
              key={i}
              onClick={() => { setDirection(i > currentQ ? 1 : -1); setCurrentQ(i); }}
              className={`w-2 h-2 rounded-full transition-all ${
                i === currentQ ? 'bg-[#23864f] w-3' : answers[i] !== undefined ? 'bg-[#23864f]/40' : 'bg-gray-200'
              }`}
              aria-label={`Go to question ${i + 1}`}
            />
          ))}
        </div>

        {/* Right button */}
        {isOnResults ? (
          <div className="w-[88px]" /> // spacer
        ) : isLastQuestion && !results ? (
          <button
            onClick={handleSubmit}
            disabled={!allAnswered || submitting}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-all touch-manipulation disabled:opacity-50 disabled:cursor-not-allowed bg-[#23864f] hover:bg-[#23864f]/90 text-white"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            {submitting ? 'Grading...' : 'Submit'}
          </button>
        ) : (
          <button
            onClick={goNext}
            disabled={currentQ >= totalCards - 1}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-all touch-manipulation disabled:opacity-30 disabled:cursor-not-allowed bg-[#23864f] hover:bg-[#23864f]/90 text-white"
          >
            Next <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Results Card ──────────────────────────────────────────────────
function ResultsCard({
  results, questions, onRetry, onReviewLesson, onNextLesson, onBackToCourse,
  onUnlockedFeature, onMilestoneClick, hasNextLesson,
}: {
  results: QuizResultData;
  questions: QuizQ[];
  onRetry: () => void;
  onReviewLesson: () => void;
  onNextLesson?: () => void;
  onBackToCourse?: () => void;
  onUnlockedFeature?: (href: string) => void;
  onMilestoneClick?: (href: string) => void;
  hasNextLesson: boolean;
}) {
  const correctCount = results.results.filter(r => r.correct).length;

  return (
    <div className="space-y-4">
      {/* Score banner */}
      <div className={`p-4 rounded-xl border ${results.passed ? 'bg-green-50 border-green-200' : 'bg-amber-50 border-amber-200'}`}>
        <div className="flex items-center gap-3">
          {results.passed ? <CheckCircle2 className="w-8 h-8 text-green-600" /> : <AlertTriangle className="w-8 h-8 text-amber-600" />}
          <div>
            <p className="font-bold text-2xl">{results.score}%</p>
            <p className="text-sm text-gray-600">
              {results.passed ? `You passed! +${results.pointsAwarded} points earned.` : 'Not quite \u2014 review and try again.'}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">{correctCount}/{questions.length} correct</p>
          </div>
        </div>
      </div>

      {/* Question-by-question breakdown */}
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Question Breakdown</p>
        {results.results.map((r, i) => (
          <div key={i} className={`flex items-start gap-2.5 p-2.5 rounded-lg border ${
            r.correct ? 'bg-green-50/50 border-green-100' : 'bg-red-50/50 border-red-100'
          }`}>
            <div className="flex-shrink-0 mt-0.5">
              {r.correct
                ? <CheckCircle2 className="w-4 h-4 text-green-600" />
                : <AlertTriangle className="w-4 h-4 text-red-500" />
              }
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-gray-800 leading-snug">Q{i + 1}: {questions[i]?.question}</p>
              {!r.correct && (
                <div className="mt-1 space-y-0.5">
                  <p className="text-[11px] text-red-600">
                    Your answer: {String.fromCharCode(65 + r.userAnswer)}. {questions[i]?.options[r.userAnswer]}
                  </p>
                  <p className="text-[11px] text-green-700">
                    \u2713 Correct: {String.fromCharCode(65 + r.correctIndex)}. {questions[i]?.options[r.correctIndex]}
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Tool unlocked — fires on the FIRST completed lesson (quick unlock) or at course completion */}
      {(results.courseJustCompleted || results.toolQuickUnlocked) && results.unlockedFeature && (
        <div className="p-4 rounded-xl border-2 border-[#23864f]/30 bg-gradient-to-br from-[#23864f]/5 to-purple-500/5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[#23864f]/10 flex items-center justify-center flex-shrink-0">
              <Zap className="w-5 h-5 text-[#23864f]" />
            </div>
            <div>
              <p className="font-bold text-[#23864f]">{results.courseJustCompleted ? 'Course Complete!' : 'Tool Unlocked!'}</p>
              <p className="text-sm text-gray-600">
                {results.courseJustCompleted
                  ? 'You just unlocked a new tool'
                  : 'One lesson down — this tool is now yours to use'}
              </p>
            </div>
          </div>
          <button
            onClick={() => onUnlockedFeature?.(results.unlockedFeature!.href)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#23864f] text-white rounded-lg text-sm font-medium hover:bg-[#23864f]/90 transition-colors min-h-[44px] touch-manipulation"
          >
            <Sparkles className="w-4 h-4" /> Try {results.unlockedFeature.label} Now <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Milestone unlock */}
      {results.milestoneUnlock && (
        <div className="p-4 rounded-xl border-2 border-amber-300/50 bg-gradient-to-br from-amber-50 to-orange-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center flex-shrink-0">
              <Award className="w-5 h-5 text-amber-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-amber-700">Milestone Reached!</p>
              <p className="text-sm text-gray-600">{results.milestoneUnlock.label} unlocked.</p>
            </div>
            <button
              onClick={() => onMilestoneClick?.(results.milestoneUnlock!.href)}
              className="px-3 py-1.5 bg-amber-100 text-amber-700 rounded-lg text-sm font-medium hover:bg-amber-200 transition-colors flex-shrink-0"
            >
              Try It <ArrowRight className="w-3 h-3 inline" />
            </button>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col gap-2 pt-1">
        {!results.passed && (
          <button onClick={onRetry} className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#23864f] text-white rounded-xl text-sm font-medium hover:bg-[#23864f]/90">
            <RotateCcw className="w-4 h-4" /> Try Again
          </button>
        )}
        {results.passed && hasNextLesson && onNextLesson && (
          <button onClick={onNextLesson} className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#23864f] text-white rounded-xl text-sm font-medium hover:bg-[#23864f]/90">
            Next Lesson <ArrowRight className="w-4 h-4" />
          </button>
        )}
        {results.passed && !hasNextLesson && onBackToCourse && (
          <button onClick={onBackToCourse} className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#23864f] text-white rounded-xl text-sm font-medium hover:bg-[#23864f]/90">
            <Award className="w-4 h-4" /> Back to Course
          </button>
        )}
        <button onClick={onReviewLesson} className="text-sm text-gray-500 hover:text-gray-700 py-1">Review Lesson</button>
      </div>
    </div>
  );
}