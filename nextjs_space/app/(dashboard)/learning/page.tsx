'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { GraduationCap, Users, Star, Globe, MessageSquare, BarChart3, Palette, Clock, CheckCircle2, Award, BookOpen, ArrowRight, Trophy, Flame, Target, Sparkles, TrendingUp, Shield, Heart, Zap, Map, Brain } from 'lucide-react';
import { COURSE_THEMES } from '@/lib/learning-content';
import QuickWins from '@/components/learning/quick-wins';
import JourneyMap from '@/components/learning/journey-map';
import SpacedRepetition from '@/components/learning/spaced-repetition';
import { LearningRecommendations } from '@/components/learning-recommendations';
import { BadgeWall } from '@/components/learning/badge-wall';
import ProgramProgressSection from '@/components/program-progress';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { CoachTour, GuideMeButton } from '@/components/coach-tour';

const ICON_MAP: Record<string, React.ComponentType<any>> = {
  Users, Star, Globe, MessageSquare, BarChart3, Palette, BookOpen, Shield, Heart,
};

// Social proof — will be replaced with real enrollment counts from DB in future
// For now, empty to avoid fabricated numbers
const SOCIAL_PROOF: Record<string, number> = {};

interface CourseItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  icon: string;
  order: number;
  estimatedMinutes: number;
  lessonCount: number;
  completedLessons: number;
  started: boolean;
  completed: boolean;
  certificate: { shareToken: string; certificateNumber: string } | null;
}

type TabId = 'courses' | 'quick-wins' | 'journey' | 'review';

// Map onboarding goals to recommended course slugs (ordered by priority)
const GOAL_COURSE_MAP: Record<string, string[]> = {
  referrals: ['referral-relationships', 'community-groups', 'getting-reviews'],
  visibility: ['psychology-today', 'building-your-brand', 'practice-website'],
  patients: ['getting-reviews', 'psychology-today', 'community-groups'],
  brand: ['building-your-brand', 'practice-website', 'analytics-for-clinicians'],
  website: ['practice-website', 'building-your-brand', 'referral-relationships'],
};

// Focused release: which course pairs with a tool that is live today, and when the
// others' tools arrive. Every course stays open; this only reorders + labels.
const LIVE_TOOL_COURSES = ['referral-relationships', 'practice-website'];
const COURSE_TOOL_ARRIVAL: Record<string, string> = {
  'psychology-today': 'Psychology Today Optimizer arrives next',
  'getting-reviews': 'Review Booster arrives soon',
  'community-groups': 'Community Groups arrives soon',
  'building-your-brand': 'AI Bio Generator arrives soon',
  'analytics-for-clinicians': 'Analytics arrives later',
  'telehealth-marketing': 'Pairs with your website today',
  'insurance-credentialing': 'Pairs with your website today',
  'patient-experience': 'Pairs with your referral network today',
};

export default function LearningPage() {
  const router = useRouter();
  const { access } = useFeatureAccess();
  const focused = access ? access.mvpMode === 'focused' : true;
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [totalPoints, setTotalPoints] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('courses');
  const [preferredGoal, setPreferredGoal] = useState<string | null>(null);

  const focusedRef = useRef(focused);
  useEffect(() => { focusedRef.current = focused; }, [focused]);

  const fetchCourses = useCallback(async () => {
    try {
      const res = await fetch('/api/learning');
      if (res.ok) {
        const data = await res.json();
        const goal = data.preferredGoal || null;
        setPreferredGoal(goal);
        // Sort courses: recommended for goal first (among not-completed), then by original order
        const goalSlugs = goal ? GOAL_COURSE_MAP[goal] || [] : [];
        const sortedCourses = [...(data.courses || [])].sort((a: CourseItem, b: CourseItem) => {
          // Focused release: the two "tool available now" courses lead (unless finished)
          if (focusedRef.current) {
            const aLive = LIVE_TOOL_COURSES.includes(a.slug) && !a.completed ? LIVE_TOOL_COURSES.indexOf(a.slug) : 99;
            const bLive = LIVE_TOOL_COURSES.includes(b.slug) && !b.completed ? LIVE_TOOL_COURSES.indexOf(b.slug) : 99;
            if (aLive !== bLive) return aLive - bLive;
          }
          if (goalSlugs.length === 0) return a.order - b.order;
          const aIdx = goalSlugs.indexOf(a.slug);
          const bIdx = goalSlugs.indexOf(b.slug);
          // Both recommended — order by priority within goal
          if (aIdx >= 0 && bIdx >= 0) return aIdx - bIdx;
          // Only a is recommended
          if (aIdx >= 0 && !a.completed) return -1;
          // Only b is recommended
          if (bIdx >= 0 && !b.completed) return 1;
          // Neither — keep original order
          return a.order - b.order;
        });
        setCourses(sortedCourses);
        setTotalPoints(data.totalPoints || 0);
      }
    } catch (e) {
      console.error('Failed to fetch courses:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchCourses(); }, [fetchCourses]);
  // Re-sort once the release-mode flag resolves (it loads independently of the course list)
  useEffect(() => {
    if (!access) return;
    setCourses(prev => {
      if (!focused) return prev;
      return [...prev].sort((a, b) => {
        const aLive = LIVE_TOOL_COURSES.includes(a.slug) && !a.completed ? LIVE_TOOL_COURSES.indexOf(a.slug) : 99;
        const bLive = LIVE_TOOL_COURSES.includes(b.slug) && !b.completed ? LIVE_TOOL_COURSES.indexOf(b.slug) : 99;
        return aLive - bLive;
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [access]);

  const completedCourses = courses.filter(c => c.completed).length;
  const totalLessonsCompleted = courses.reduce((sum, c) => sum + c.completedLessons, 0);
  const totalLessons = courses.reduce((sum, c) => sum + c.lessonCount, 0);
  const overallProgress = totalLessons > 0 ? Math.round((totalLessonsCompleted / totalLessons) * 100) : 0;
  const nextCourse = courses.find(c => c.started && !c.completed) || courses.find(c => !c.started);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-36 bg-gradient-to-r from-gray-200 to-gray-100 rounded-2xl" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[1,2,3,4].map(i => (
              <div key={i} className="h-20 bg-gray-200 rounded-xl" style={{ animationDelay: `${i * 100}ms` }} />
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1,2,3,4,5,6,7].map(i => (
              <div key={i} className="rounded-xl border border-gray-100 p-5 space-y-3" style={{ animationDelay: `${i * 80}ms` }}>
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-gray-200 rounded-xl flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 bg-gray-200 rounded w-20" />
                    <div className="h-5 bg-gray-200 rounded w-3/4" />
                    <div className="h-3 bg-gray-100 rounded w-full" />
                    <div className="h-1.5 bg-gray-100 rounded-full w-full mt-2" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <CoachTour tourId="academy-first-course" />
      {/* Welcome Banner */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative bg-gradient-to-br from-[#23864f] to-[#1c6d41] rounded-2xl p-6 md:p-8 overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-xl md:text-2xl font-bold text-white">Growth Academy</h1>
            </div>
            <p className="text-white/70 text-sm max-w-md">Real marketing skills for psychiatric providers. No fluff, no theory dumps — just things you can do this week to grow your practice.</p>
            {/* Social proof */}
            <div className="flex items-center gap-2 mt-3">
              <div className="flex -space-x-1.5">
                {['bg-violet-400', 'bg-emerald-400', 'bg-amber-400', 'bg-rose-400'].map((bg, i) => (
                  <div key={i} className={`w-6 h-6 rounded-full ${bg} border-2 border-[#23864f] flex items-center justify-center text-[8px] font-bold text-white`}>
                    {['SJ', 'MK', 'AL', 'DR'][i]}
                  </div>
                ))}
              </div>
              <p className="text-white/60 text-xs">Free courses designed specifically for psychiatric nurse practitioners</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
            <GuideMeButton tourId="academy-first-course" className="border-white/60 hover:bg-white/90 shadow-lg" />
            {nextCourse && (
              <button
                onClick={() => router.push(`/learning/${nextCourse.slug}`)}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-white text-[#23864f] rounded-xl text-sm font-semibold hover:bg-white/90 transition-colors flex-shrink-0 shadow-lg"
              >
                {nextCourse.started ? 'Continue Learning' : 'Start Your First Course'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </motion.div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: BookOpen, bg: 'bg-violet-50', color: 'text-[#23864f]', value: `${totalLessonsCompleted}`, sub: `/${totalLessons}`, label: 'Lessons' },
          { icon: Award, bg: 'bg-green-50', color: 'text-green-600', value: `${completedCourses}`, sub: `/${courses.length}`, label: 'Certificates' },
          { icon: Trophy, bg: 'bg-amber-50', color: 'text-amber-600', value: totalPoints.toLocaleString(), sub: '', label: 'Points' },
          { icon: Target, bg: 'bg-purple-50', color: 'text-purple-600', value: `${overallProgress}%`, sub: '', label: 'Complete' },
        ].map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: i * 0.05 }}
            className="bg-white border border-gray-200 rounded-xl p-4"
          >
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-lg ${stat.bg} flex items-center justify-center`}>
                <stat.icon className={`w-4 h-4 ${stat.color}`} />
              </div>
              <div>
                <p className="text-xl font-bold text-gray-900">{stat.value}<span className="text-sm font-normal text-gray-400">{stat.sub}</span></p>
                <p className="text-[11px] text-gray-500">{stat.label}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Overall Progress Bar */}
      {overallProgress > 0 && overallProgress < 100 && (
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-gray-700">Overall Progress</p>
            <p className="text-xs text-gray-400">{totalLessonsCompleted} of {totalLessons} lessons complete</p>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${overallProgress}%` }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
              className="h-full bg-gradient-to-r from-[#23864f] to-[#1c6d41] rounded-full"
            />
          </div>
        </div>
      )}

      {/* Program Progress & Recommendations */}
      <ProgramProgressSection
        courses={courses.map(c => ({ slug: c.slug, title: c.title, completed: c.completed, estimatedMinutes: c.estimatedMinutes }))}
        preferredGoal={preferredGoal}
      />

      {/* Badge Wall */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <BadgeWall />
      </div>

      {/* Personalized Recommendations */}
      <LearningRecommendations compact />

      {/* Tab Navigation */}
      <div className="bg-white border border-gray-200 rounded-xl p-1 flex gap-1 overflow-x-auto" data-coach="ac-tabs">
        {[
          { id: 'courses' as TabId, label: 'Courses', icon: BookOpen, count: courses.length },
          { id: 'quick-wins' as TabId, label: 'Quick Wins', icon: Zap, count: null },
          { id: 'journey' as TabId, label: 'Journey Map', icon: Map, count: null },
          { id: 'review' as TabId, label: 'Review', icon: Brain, count: completedCourses > 0 ? totalLessonsCompleted : null },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              data-coach={`ac-tab-${tab.id}`}
              className={`flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-[#23864f] text-white shadow-sm'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              {tab.count !== null && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/20' : 'bg-gray-200'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {/* Quick Wins Tab */}
          {activeTab === 'quick-wins' && <QuickWins />}

          {/* Journey Map Tab */}
          {activeTab === 'journey' && (
            <JourneyMap
              preferredGoal={preferredGoal}
              courses={courses.map(c => ({
                slug: c.slug,
                title: c.title,
                completed: c.completed,
                started: c.started,
                order: c.order,
                lessonCount: c.lessonCount,
                completedLessons: c.completedLessons,
                estimatedMinutes: c.estimatedMinutes,
              }))}
            />
          )}

          {/* Review Tab */}
          {activeTab === 'review' && (
            <SpacedRepetition
              completedLessons={courses
                .filter(c => c.completedLessons > 0)
                .map(c => ({
                  slug: c.slug,
                  title: c.title,
                  courseSlug: c.slug,
                  courseTitle: c.title,
                }))
              }
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Course Grid - only show on courses tab */}
      {activeTab === 'courses' && <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">All Courses</h2>
          <p className="text-xs text-gray-400">{courses.length} courses · {totalLessons} lessons</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {courses.map((course, i) => {
            const IconComp = ICON_MAP[course.icon] || BookOpen;
            const progress = course.lessonCount > 0 ? Math.round((course.completedLessons / course.lessonCount) * 100) : 0;
            const theme = COURSE_THEMES[course.slug];
            const socialCount = SOCIAL_PROOF[course.slug] || 0;
            return (
              <motion.button
                key={course.id}
                initial={{ opacity: 1, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: i * 0.04 }}
                data-coach={i === 0 ? 'ac-first-course' : undefined}
                onClick={() => router.push(`/learning/${course.slug}`)}
                className="bg-white border border-gray-200 rounded-xl text-left hover:border-[#23864f]/30 hover:shadow-lg transition-all group relative overflow-hidden"
              >
                {/* Themed gradient accent strip */}
                {theme && (
                  <div className={`h-1 bg-gradient-to-r ${theme.gradient}`} />
                )}
                {/* Completion glow */}
                {course.completed && (
                  <div className="absolute top-0 right-0 w-20 h-20 bg-green-500/5 rounded-bl-[60px]" />
                )}
                <div className="p-5">
                  <div className="flex items-start gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${
                      course.completed
                        ? 'bg-green-100 group-hover:bg-green-200'
                        : theme
                          ? `bg-gradient-to-br ${theme.gradient} shadow-sm`
                          : course.started ? 'bg-[#23864f]/10 group-hover:bg-[#23864f]/20' : 'bg-gray-100 group-hover:bg-[#23864f]/10'
                    }`}>
                      {course.completed
                        ? <CheckCircle2 className="w-5 h-5 text-green-600" />
                        : theme
                          ? <span className="text-lg">{theme.emoji}</span>
                          : <IconComp className={`w-5 h-5 ${course.started ? 'text-[#23864f]' : 'text-gray-400 group-hover:text-[#23864f]'} transition-colors`} />
                      }
                    </div>
                    <div className="flex-1 min-w-0 overflow-hidden">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 uppercase tracking-wider">{course.category}</span>
                        <span className="text-[11px] text-gray-500 flex items-center gap-1"><Clock className="w-3 h-3" />{course.estimatedMinutes} min</span>
                        {course.completed && <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-700">Complete</span>}
                        {!course.completed && preferredGoal && (GOAL_COURSE_MAP[preferredGoal] || []).includes(course.slug) && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#23864f]/10 text-[#23864f] flex items-center gap-0.5">
                            <Sparkles className="w-2.5 h-2.5" /> For You
                          </span>
                        )}
                      </div>
                      {focused && LIVE_TOOL_COURSES.includes(course.slug) && (
                        <p className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1 mb-1">
                          <Zap className="w-3 h-3" /> Start here: the tool is available now
                        </p>
                      )}
                      {focused && !LIVE_TOOL_COURSES.includes(course.slug) && COURSE_TOOL_ARRIVAL[course.slug] && (
                        <p className="text-[11px] text-gray-500 flex items-center gap-1 mb-1">
                          <Clock className="w-3 h-3 text-amber-500" /> {COURSE_TOOL_ARRIVAL[course.slug]} · learn it now, you will be first to use it
                        </p>
                      )}
                      <h3 className="font-semibold text-gray-900 mb-1 group-hover:text-[#23864f] transition-colors break-words">{course.title}</h3>
                      <p className="text-sm text-gray-500 line-clamp-2 mb-3 break-words">{course.description}</p>
                      {/* Social proof */}
                      {socialCount > 0 && (
                        <div className="flex items-center gap-1.5 mb-2">
                          <Users className="w-3 h-3 text-gray-400" />
                          <span className="text-[11px] text-gray-500">{socialCount.toLocaleString()} PMHNPs completed</span>
                        </div>
                      )}
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              course.completed ? 'bg-green-500' : progress > 0 && theme ? `bg-gradient-to-r ${theme.gradient}` : progress > 0 ? 'bg-[#23864f]' : 'bg-gray-200'
                            }`}
                            style={{ width: `${Math.max(progress, 0)}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium text-gray-600 tabular-nums">{course.completedLessons}/{course.lessonCount}</span>
                        {course.certificate && (
                          <Award className="w-4 h-4 text-amber-500 flex-shrink-0" />
                        )}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-[#23864f] transition-colors mt-1 flex-shrink-0" />
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>}

      {/* Motivational note when some progress */}
      {activeTab === 'courses' && overallProgress > 0 && overallProgress < 100 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4"
        >
          <Flame className="w-5 h-5 text-amber-500 flex-shrink-0" />
          <p className="text-sm text-amber-800">
            You&apos;re {overallProgress}% through the Academy. Keep going — every lesson is one step closer to a full caseload.
          </p>
        </motion.div>
      )}

      {/* All done */}
      {activeTab === 'courses' && overallProgress === 100 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center py-6 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-2xl p-8"
        >
          <Award className="w-12 h-12 text-amber-500 mx-auto mb-3" />
          <h3 className="text-xl font-bold text-gray-900 mb-2">Academy Complete!</h3>
          <p className="text-sm text-gray-600 max-w-md mx-auto">You&apos;ve completed every course in the Growth Academy. You now have a real foundation for marketing your practice.</p>
        </motion.div>
      )}
    </div>
  );
}