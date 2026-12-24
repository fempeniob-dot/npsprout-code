'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Circle, Lock, ArrowRight, ArrowDown, Star, Trophy, Zap, Clock, Target, Sparkles, ChevronDown, ChevronUp, MapPin, Flag, Rocket } from 'lucide-react';
import { COURSE_THEMES } from '@/lib/learning-content';
import { useRouter } from 'next/navigation';

interface CourseNode {
  slug: string;
  title: string;
  completed: boolean;
  started: boolean;
  order: number;
  lessonCount: number;
  completedLessons: number;
  estimatedMinutes?: number;
}

interface JourneyMapProps {
  courses: CourseNode[];
  preferredGoal?: string | null;
}

// Practice-stage paths with recommended course ordering
const PRACTICE_PATHS: {
  id: string;
  label: string;
  description: string;
  emoji: string;
  courses: string[];
}[] = [
  {
    id: 'starting',
    label: 'Just Starting Out',
    description: 'Building your first patient pipeline from scratch',
    emoji: '🌱',
    courses: ['building-your-brand', 'practice-website', 'psychology-today', 'getting-reviews', 'referral-relationships', 'community-groups', 'insurance-credentialing', 'telehealth-marketing', 'analytics-for-clinicians', 'patient-experience'],
  },
  {
    id: 'growing',
    label: 'Growing My Practice',
    description: 'Already seeing patients, ready to scale referrals and reputation',
    emoji: '🌿',
    courses: ['referral-relationships', 'getting-reviews', 'community-groups', 'psychology-today', 'building-your-brand', 'practice-website', 'analytics-for-clinicians', 'telehealth-marketing', 'insurance-credentialing', 'patient-experience'],
  },
  {
    id: 'scaling',
    label: 'Scaling & Delegating',
    description: 'Established practice, optimizing systems and growth channels',
    emoji: '🌳',
    courses: ['analytics-for-clinicians', 'telehealth-marketing', 'insurance-credentialing', 'patient-experience', 'referral-relationships', 'getting-reviews', 'community-groups', 'psychology-today', 'building-your-brand', 'practice-website'],
  },
];

// Default tier-based journey (no path selected)
const JOURNEY_TIERS = [
  { label: 'Foundation', sublabel: 'Build your base', courses: ['referral-relationships', 'getting-reviews', 'psychology-today'], icon: Star, emoji: '⭐' },
  { label: 'Growth', sublabel: 'Expand your reach', courses: ['community-groups', 'building-your-brand', 'practice-website'], icon: Zap, emoji: '⚡' },
  { label: 'Mastery', sublabel: 'Optimize & scale', courses: ['analytics-for-clinicians', 'telehealth-marketing', 'insurance-credentialing', 'patient-experience'], icon: Trophy, emoji: '🏆' },
];

const GOAL_PATH_MAP: Record<string, string> = {
  referrals: 'growing',
  visibility: 'starting',
  patients: 'growing',
  brand: 'starting',
};

export default function JourneyMap({ courses, preferredGoal }: JourneyMapProps) {
  const router = useRouter();
  const courseMap = new Map(courses.map(c => [c.slug, c]));
  
  const defaultPath = preferredGoal ? GOAL_PATH_MAP[preferredGoal] || null : null;
  const [selectedPath, setSelectedPath] = useState<string | null>(defaultPath);
  const [showPaths, setShowPaths] = useState(!defaultPath);

  const completedCount = courses.filter(c => c.completed).length;
  const totalCourses = courses.length;

  // Calculate estimated minutes remaining to next badge
  const getMinutesToNextBadge = () => {
    const incompleteCourses = courses.filter(c => !c.completed);
    if (incompleteCourses.length === 0) return null;
    // Find course closest to completion
    let closest = incompleteCourses[0];
    let closestRemaining = Infinity;
    for (const c of incompleteCourses) {
      const remaining = c.lessonCount - c.completedLessons;
      if (remaining < closestRemaining) {
        closestRemaining = remaining;
        closest = c;
      }
    }
    const avgMinPerLesson = (closest.estimatedMinutes || 15) / Math.max(closest.lessonCount, 1);
    return {
      course: closest,
      minutes: Math.round(closestRemaining * avgMinPerLesson),
      lessonsLeft: closestRemaining,
    };
  };

  const nextBadgeInfo = getMinutesToNextBadge();

  // Get ordered courses based on selected path
  const getOrderedCourses = () => {
    const path = PRACTICE_PATHS.find(p => p.id === selectedPath);
    if (!path) return null;
    return path.courses.map(slug => courseMap.get(slug)).filter(Boolean) as CourseNode[];
  };

  const orderedCourses = getOrderedCourses();

  // Find "You are here" position
  const getYouAreHere = (ordered: CourseNode[]) => {
    const inProgress = ordered.findIndex(c => c.started && !c.completed);
    if (inProgress >= 0) return inProgress;
    const firstNotStarted = ordered.findIndex(c => !c.started && !c.completed);
    return firstNotStarted >= 0 ? firstNotStarted : -1;
  };

  return (
    <div className="space-y-5">
      {/* Journey Header with Progress */}
      <div className="bg-gradient-to-r from-[#23864f] to-[#1c6d41] rounded-xl p-5 text-white">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <MapPin className="w-4 h-4" /> Your Learning Journey
            </h3>
            <p className="text-white/60 text-xs mt-0.5">{completedCount} of {totalCourses} courses mastered</p>
          </div>
          <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center">
            <span className="text-2xl font-bold">{Math.round((completedCount / totalCourses) * 100)}%</span>
          </div>
        </div>
        <div className="h-2 bg-white/10 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${(completedCount / totalCourses) * 100}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="h-full bg-gradient-to-r from-green-400 to-emerald-300 rounded-full"
          />
        </div>
        {/* Next milestone callout */}
        {nextBadgeInfo && (
          <div className="mt-3 flex items-center gap-2 text-xs text-white/80 bg-white/10 rounded-lg px-3 py-2">
            <Target className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
            <span>
              <strong className="text-white">{nextBadgeInfo.lessonsLeft} lesson{nextBadgeInfo.lessonsLeft !== 1 ? 's' : ''}</strong> to your next badge
              {nextBadgeInfo.minutes > 0 && <> (~{nextBadgeInfo.minutes} min)</>}
              {' — '}
              <span className="text-amber-200">{nextBadgeInfo.course.title}</span>
            </span>
          </div>
        )}
      </div>

      {/* Practice Path Selector */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <button
          onClick={() => setShowPaths(!showPaths)}
          className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Rocket className="w-4 h-4 text-[#23864f]" />
            <span className="text-sm font-semibold text-gray-900">
              {selectedPath
                ? `Path: ${PRACTICE_PATHS.find(p => p.id === selectedPath)?.label}`
                : 'Choose Your Practice Path'
              }
            </span>
            {selectedPath && (
              <span className="text-[10px] px-2 py-0.5 bg-[#23864f]/10 text-[#23864f] rounded-full">Active</span>
            )}
          </div>
          {showPaths ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </button>

        <AnimatePresence>
          {showPaths && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
                {PRACTICE_PATHS.map((path) => {
                  const isSelected = selectedPath === path.id;
                  return (
                    <button
                      key={path.id}
                      onClick={() => {
                        setSelectedPath(isSelected ? null : path.id);
                        setShowPaths(false);
                      }}
                      className={`text-left rounded-lg border-2 p-3 transition-all ${
                        isSelected
                          ? 'border-[#23864f] bg-[#23864f]/5 shadow-sm'
                          : 'border-gray-200 hover:border-[#23864f]/30 hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-lg">{path.emoji}</span>
                        <span className="text-sm font-semibold text-gray-900">{path.label}</span>
                      </div>
                      <p className="text-[11px] text-gray-500">{path.description}</p>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Path-Based Sequential View */}
      {orderedCourses && selectedPath && (
        <div className="space-y-1">
          {(() => {
            const youAreHere = getYouAreHere(orderedCourses);
            return orderedCourses.map((course, idx) => {
              const theme = COURSE_THEMES[course.slug];
              const progress = course.lessonCount > 0 ? Math.round((course.completedLessons / course.lessonCount) * 100) : 0;
              const isHere = idx === youAreHere;
              const isPast = course.completed;
              const isFuture = !course.completed && !course.started && idx > youAreHere;
              const remainingLessons = course.lessonCount - course.completedLessons;
              const avgMin = (course.estimatedMinutes || 15) / Math.max(course.lessonCount, 1);
              const remainingMin = Math.round(remainingLessons * avgMin);

              return (
                <div key={course.slug}>
                  {/* You Are Here indicator */}
                  {isHere && (
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-center gap-2 mb-2 ml-4"
                    >
                      <MapPin className="w-4 h-4 text-[#23864f]" />
                      <span className="text-xs font-bold text-[#23864f] uppercase tracking-wider">You are here</span>
                      <div className="flex-1 h-px bg-[#23864f]/20" />
                    </motion.div>
                  )}

                  <motion.button
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.03 }}
                    onClick={() => router.push(`/learning/${course.slug}`)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all hover:shadow-md group ${
                      isPast
                        ? 'bg-green-50/50 border-green-200'
                        : isHere
                          ? 'bg-white border-[#23864f]/30 shadow-md ring-1 ring-[#23864f]/10'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {/* Step number / status */}
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold ${
                      isPast
                        ? 'bg-green-500 text-white'
                        : isHere
                          ? 'bg-[#23864f] text-white'
                          : 'bg-gray-100 text-gray-400'
                    }`}>
                      {isPast ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                    </div>

                    {/* Course info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {theme && <span className="text-sm">{theme.emoji}</span>}
                        <span className={`text-sm font-semibold truncate ${
                          isPast ? 'text-green-800' : isHere ? 'text-[#23864f]' : 'text-gray-900'
                        }`}>
                          {course.title}
                        </span>
                        {isHere && (
                          <span className="text-[10px] px-2 py-0.5 bg-[#23864f] text-white rounded-full font-semibold flex items-center gap-0.5">
                            <Sparkles className="w-2.5 h-2.5" /> Next Up
                          </span>
                        )}
                      </div>
                      {/* Progress or status */}
                      <div className="flex items-center gap-2 mt-1">
                        {isPast && (
                          <span className="text-[11px] text-green-600 font-medium">Completed ✓</span>
                        )}
                        {course.started && !isPast && (
                          <>
                            <div className="w-16 h-1.5 bg-gray-200 rounded-full">
                              <div
                                className={`h-full rounded-full bg-gradient-to-r ${theme?.gradient || 'from-[#23864f] to-[#1c6d41]'}`}
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                            <span className="text-[11px] text-gray-500">{progress}% · {remainingMin}min left</span>
                          </>
                        )}
                        {!course.started && !isPast && (
                          <span className="text-[11px] text-gray-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {course.estimatedMinutes || 15} min
                          </span>
                        )}
                      </div>
                    </div>

                    <ArrowRight className={`w-4 h-4 flex-shrink-0 ${
                      isPast ? 'text-green-400' : isHere ? 'text-[#23864f]' : 'text-gray-300'
                    } group-hover:translate-x-0.5 transition-transform`} />
                  </motion.button>

                  {/* Connector line */}
                  {idx < orderedCourses.length - 1 && (
                    <div className="flex items-center ml-[30px] h-4">
                      <div className={`w-0.5 h-full ${
                        isPast && orderedCourses[idx + 1]?.completed
                          ? 'bg-green-300'
                          : isPast
                            ? 'bg-gradient-to-b from-green-300 to-gray-200'
                            : 'bg-gray-200'
                      }`} />
                    </div>
                  )}
                </div>
              );
            });
          })()}
        </div>
      )}

      {/* Default Tier-Based View (no path selected) */}
      {!selectedPath && (
        <div className="space-y-6">
          {JOURNEY_TIERS.map((tier, tierIdx) => {
            const TierIcon = tier.icon;
            const tierCourses = tier.courses.map(slug => courseMap.get(slug)).filter(Boolean) as CourseNode[];
            const tierComplete = tierCourses.every(c => c.completed);
            const tierStarted = tierCourses.some(c => c.started || c.completed);

            return (
              <div key={tier.label}>
                {/* Tier Header */}
                <div className="flex items-center gap-3 mb-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    tierComplete ? 'bg-green-100' : tierStarted ? 'bg-[#23864f]/10' : 'bg-gray-100'
                  }`}>
                    <TierIcon className={`w-4 h-4 ${
                      tierComplete ? 'text-green-600' : tierStarted ? 'text-[#23864f]' : 'text-gray-400'
                    }`} />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-gray-900">{tier.label}</h4>
                    <p className="text-[11px] text-gray-400">
                      {tier.sublabel} · {tierCourses.filter(c => c.completed).length}/{tierCourses.length} complete
                    </p>
                  </div>
                  {tierComplete && (
                    <span className="text-[10px] px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-semibold ml-auto">
                      Tier Complete!
                    </span>
                  )}
                </div>

                {/* Course Nodes */}
                <div className="flex flex-wrap gap-3">
                  {tierCourses.map((course, idx) => {
                    const theme = COURSE_THEMES[course.slug];
                    const progress = course.lessonCount > 0 ? Math.round((course.completedLessons / course.lessonCount) * 100) : 0;

                    return (
                      <motion.button
                        key={course.slug}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: tierIdx * 0.1 + idx * 0.05 }}
                        onClick={() => router.push(`/learning/${course.slug}`)}
                        className={`relative flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left transition-all hover:shadow-md group ${
                          course.completed
                            ? 'bg-green-50 border-green-200'
                            : course.started
                              ? 'bg-white border-[#23864f]/20 shadow-sm'
                              : 'bg-gray-50 border-gray-200'
                        }`}
                        style={{ minWidth: '180px' }}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                          course.completed
                            ? 'bg-green-500'
                            : theme
                              ? `bg-gradient-to-br ${theme.gradient}`
                              : 'bg-gray-200'
                        }`}>
                          {course.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-white" />
                          ) : theme ? (
                            <span className="text-sm">{theme.emoji}</span>
                          ) : (
                            <Circle className="w-4 h-4 text-gray-400" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs font-semibold truncate ${
                            course.completed ? 'text-green-800' : 'text-gray-900'
                          }`}>{course.title}</p>
                          <div className="flex items-center gap-1 mt-0.5">
                            {progress > 0 && progress < 100 && (
                              <>
                                <div className="w-12 h-1 bg-gray-200 rounded-full">
                                  <div
                                    className={`h-full rounded-full ${theme ? `bg-gradient-to-r ${theme.gradient}` : 'bg-[#23864f]'}`}
                                    style={{ width: `${progress}%` }}
                                  />
                                </div>
                                <span className="text-[10px] text-gray-400">{progress}%</span>
                              </>
                            )}
                            {course.completed && (
                              <span className="text-[10px] text-green-600 font-medium">Mastered</span>
                            )}
                            {!course.started && !course.completed && (
                              <span className="text-[10px] text-gray-400">Not started</span>
                            )}
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                {/* Connector between tiers */}
                {tierIdx < JOURNEY_TIERS.length - 1 && (
                  <div className="flex items-center gap-2 ml-4 my-2">
                    <div className="w-0.5 h-6 bg-gray-200" />
                    <ArrowRight className="w-3 h-3 text-gray-300 -ml-1" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Master Badge milestone */}
      {completedCount >= 8 && completedCount < totalCourses && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
            <Trophy className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-amber-900">
              {totalCourses - completedCount} course{totalCourses - completedCount !== 1 ? 's' : ''} away from NP Marketing Specialist
            </p>
            <p className="text-xs text-amber-700">Complete all {totalCourses} courses to earn the master credential</p>
          </div>
        </motion.div>
      )}
    </div>
  );
}
