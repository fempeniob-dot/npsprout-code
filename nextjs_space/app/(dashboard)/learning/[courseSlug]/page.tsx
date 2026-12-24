'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Circle, Lock, Clock, Award, Download, Share2, ArrowRight, Loader2, Copy, Check, ExternalLink, PartyPopper, BookOpen, Users, Sparkles } from 'lucide-react';
import { COURSE_THEMES, COURSE_RECOMMENDATIONS, ALL_COURSES } from '@/lib/learning-content';
import CaseStudies from '@/components/learning/case-studies';
import ActionWorksheets from '@/components/learning/action-worksheets';

interface LessonItem {
  id: string;
  slug: string;
  title: string;
  order: number;
  quizQuestionCount: number;
  completed: boolean;
  quizScore: number | null;
  quizAttempts: number;
}

interface CourseDetail {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  icon: string;
  estimatedMinutes: number;
  certificateTitle: string;
  lessons: LessonItem[];
  completed: boolean;
  certificate: { shareToken: string; certificateNumber: string } | null;
}

export default function CoursePage() {
  const router = useRouter();
  const params = useParams();
  const courseSlug = params.courseSlug as string;
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingCert, setGeneratingCert] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [justEarned, setJustEarned] = useState(false);
  const [copied, setCopied] = useState(false);

  const fetchCourse = useCallback(async () => {
    try {
      const res = await fetch(`/api/learning/${courseSlug}`);
      if (res.ok) setCourse(await res.json());
    } catch (e) {
      console.error('Failed to fetch course:', e);
    } finally {
      setLoading(false);
    }
  }, [courseSlug]);

  useEffect(() => { fetchCourse(); }, [fetchCourse]);

  const handleGenerateCert = async () => {
    setGeneratingCert(true);
    try {
      const res = await fetch(`/api/learning/${courseSlug}/certificate`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setCourse(prev => prev ? { ...prev, certificate: data.certificate, completed: true } : prev);
        setJustEarned(true);
        // If a program was completed, store it for celebration on learning hub
        if (data.completedProgramIds && data.completedProgramIds.length > 0) {
          localStorage.setItem('npmh_celebrate_program', data.completedProgramIds[0]);
        }
      }
    } catch (e) {
      console.error('Failed to generate certificate:', e);
    } finally {
      setGeneratingCert(false);
    }
  };

  const handleDownloadPDF = async () => {
    setDownloading(true);
    try {
      const res = await fetch(`/api/learning/${courseSlug}/certificate`);
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `NP-Marketing-Academy-Certificate.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      console.error('Failed to download:', e);
    } finally {
      setDownloading(false);
    }
  };

  const certUrl = course?.certificate ? `${typeof window !== 'undefined' ? window.location.origin : ''}/certificate/${course.certificate.shareToken}` : '';

  const trackShare = async (platform: string) => {
    try {
      await fetch('/api/share-events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'certificate_share',
          platform,
          entityId: course?.certificate?.certificateNumber,
          entityTitle: course?.title,
          metadata: { shareToken: course?.certificate?.shareToken, courseSlug },
        }),
      });
    } catch (e) { /* non-critical */ }
  };

  const handleSharePlatform = (platform: 'facebook' | 'linkedin' | 'twitter' | 'clipboard') => {
    if (!course?.certificate) return;
    const fbText = `Just completed "${course.title}" through NP Marketing Academy — a free marketing course built specifically for PMHNPs \uD83C\uDF93 If you're in private practice, check it out \u2192`;
    const liText = `I've earned a certificate in ${course.certificateTitle} from NP Marketing Academy — essential marketing strategies for psychiatric nurse practitioners.`;
    const twText = `Just earned my ${course.title} certificate from NP Marketing Academy \uD83C\uDF93 Free courses for PMHNPs. #PMHNP #PracticeGrowth`;

    switch (platform) {
      case 'facebook':
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(certUrl)}&quote=${encodeURIComponent(fbText)}`, '_blank', 'width=600,height=400');
        break;
      case 'linkedin':
        window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(certUrl)}`, '_blank', 'width=600,height=400');
        break;
      case 'twitter':
        window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(twText)}&url=${encodeURIComponent(certUrl)}`, '_blank', 'width=600,height=400');
        break;
      case 'clipboard':
        navigator.clipboard.writeText(certUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        break;
    }
    trackShare(platform);
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-5 w-32 bg-gray-200 rounded" />
          <div className="rounded-xl border border-gray-100 p-6 space-y-3">
            <div className="h-3 w-24 bg-gray-200 rounded" />
            <div className="h-7 w-3/4 bg-gray-200 rounded" />
            <div className="h-4 w-full bg-gray-100 rounded" />
            <div className="h-2 bg-gray-100 rounded-full w-full mt-3" />
          </div>
          <div className="space-y-2">
            {[1,2,3,4].map(i => (
              <div key={i} className="h-16 bg-gray-200 rounded-xl" style={{ animationDelay: `${i * 80}ms` }} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="max-w-4xl mx-auto text-center py-20">
        <p className="text-gray-500">Course not found.</p>
        <button onClick={() => router.push('/learning')} className="mt-4 text-[#23864f] hover:underline">Back to Academy</button>
      </div>
    );
  }

  const completedCount = course.lessons.filter(l => l.completed).length;
  const allDone = completedCount === course.lessons.length;
  const progress = Math.round((completedCount / course.lessons.length) * 100);
  const nextLesson = course.lessons.find(l => !l.completed);
  const theme = COURSE_THEMES[courseSlug];
  const recommendations = COURSE_RECOMMENDATIONS[courseSlug] || [];
  const courseContent = ALL_COURSES.find(c => c.slug === courseSlug);
  const objectives = courseContent?.learningObjectives;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <button onClick={() => router.push('/learning')} className="flex items-center gap-2 text-sm text-gray-500 hover:text-[#23864f] transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Academy
      </button>

      {/* Course Header with theme */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="bg-white border border-gray-200 rounded-xl overflow-hidden"
      >
        {/* Themed gradient strip */}
        {theme && <div className={`h-1.5 bg-gradient-to-r ${theme.gradient}`} />}
        <div className="p-6">
          <div className="flex items-center gap-3 mb-3">
            {theme && (
              <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${theme.gradient} flex items-center justify-center shadow-sm`}>
                <span className="text-base">{theme.emoji}</span>
              </div>
            )}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{course.category}</span>
              <span className="text-xs text-gray-400 flex items-center gap-1"><Clock className="w-3 h-3" />{course.estimatedMinutes} min</span>
              <span className="text-xs text-gray-400 flex items-center gap-1"><BookOpen className="w-3 h-3" />{course.lessons.length} lessons</span>
            </div>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2 break-words">{course.title}</h1>
          <p className="text-gray-600 mb-4">{course.description}</p>
          <div className="flex items-center gap-3">
            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                className={`h-full rounded-full ${allDone ? 'bg-green-500' : theme ? `bg-gradient-to-r ${theme.gradient}` : 'bg-[#23864f]'}`}
              />
            </div>
            <span className="text-sm font-medium text-gray-600">{completedCount}/{course.lessons.length} lessons</span>
          </div>

          {nextLesson && !allDone && (
            <button
              onClick={() => router.push(`/learning/${courseSlug}/${nextLesson.slug}`)}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#23864f] text-white rounded-lg text-sm font-medium hover:bg-[#23864f]/90 transition-colors"
            >
              {completedCount === 0 ? 'Start Course' : 'Continue Learning'}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </motion.div>

      {/* Learning Objectives — ANCC-style above-the-fold overview */}
      {objectives && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-gradient-to-br from-slate-50 to-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <div className="px-6 pt-5 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2 mb-1">
              <BookOpen className="w-4 h-4 text-[#23864f]" />
              <h2 className="text-sm font-bold text-[#23864f] uppercase tracking-wider">Learning Objectives</h2>
            </div>
            <p className="text-xs text-slate-500">
              <span className="font-medium">Who this is for:</span> {objectives.targetAudience}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs font-medium text-slate-600 mb-3">Upon completion of this course, you will be able to:</p>
            <ol className="space-y-2">
              {objectives.objectives.map((obj, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-slate-700">
                  <span className="flex-shrink-0 w-5 h-5 rounded-full bg-[#23864f]/10 text-[#23864f] flex items-center justify-center text-[10px] font-bold mt-0.5">{i + 1}</span>
                  <span>{obj}</span>
                </li>
              ))}
            </ol>
            <div className="mt-4 flex items-center gap-4 text-[11px] text-slate-400 pt-3 border-t border-slate-100">
              <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{course.estimatedMinutes} minutes</span>
              <span className="flex items-center gap-1"><BookOpen className="w-3 h-3" />{course.lessons.length} lessons</span>
              <span className="flex items-center gap-1"><Award className="w-3 h-3" />Certificate upon completion</span>
            </div>
          </div>
        </motion.div>
      )}

      {/* Certificate Section */}
      {allDone && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className={`border rounded-xl p-6 ${justEarned ? 'bg-gradient-to-br from-amber-50 via-yellow-50 to-amber-100 border-amber-300 shadow-lg' : 'bg-gradient-to-r from-amber-50 to-amber-100/50 border-amber-200'}`}
        >
          {justEarned && (
            <div className="text-center mb-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-200/60 rounded-full text-amber-800 text-xs font-semibold mb-3">
                <PartyPopper className="w-3.5 h-3.5" /> Congratulations!
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-1">You Earned Your Certificate! 🎓</h3>
              <p className="text-sm text-gray-600">Share your achievement with colleagues — it only takes one click</p>
            </div>
          )}
          {!justEarned && (
            <div className="flex items-center gap-3 mb-3">
              <Award className="w-6 h-6 text-amber-600" />
              <h3 className="font-semibold text-gray-900">Course Complete!</h3>
            </div>
          )}
          {course.certificate ? (
            <div>
              <p className="text-sm text-gray-600 mb-4">Certificate #{course.certificate.certificateNumber}</p>
              <div className="mb-4">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">Share Your Achievement</p>
                <div className="flex flex-wrap gap-2 w-full">
                  <button onClick={() => handleSharePlatform('facebook')} className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 bg-[#1877F2] text-white rounded-lg text-xs sm:text-sm font-medium hover:bg-[#166FE5] transition-colors min-h-[44px] touch-manipulation">
                    <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                    <span className="hidden sm:inline">Share on </span>Facebook
                  </button>
                  <button onClick={() => handleSharePlatform('linkedin')} className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 bg-[#0A66C2] text-white rounded-lg text-xs sm:text-sm font-medium hover:bg-[#004182] transition-colors min-h-[44px] touch-manipulation">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
                    LinkedIn
                  </button>
                  <button onClick={() => handleSharePlatform('twitter')} className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors min-h-[44px] touch-manipulation">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                    X
                  </button>
                  <button onClick={() => handleSharePlatform('clipboard')} className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors min-h-[44px] touch-manipulation">
                    {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'Copied!' : 'Copy Link'}
                  </button>
                </div>
                <p className="text-xs text-violet-700 mt-2 bg-violet-50 rounded-md px-3 py-1.5 border border-violet-100">
                  💡 Share in your PMHNP Facebook Groups — posts with certificates get great engagement from fellow practitioners.
                </p>
              </div>
              <div className="flex items-center gap-3 pt-3 border-t border-amber-200/60">
                <button onClick={handleDownloadPDF} disabled={downloading} className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors disabled:opacity-50 min-h-[44px] touch-manipulation">
                  {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  {downloading ? 'Generating PDF...' : 'Download PDF'}
                </button>
                <a href={`/certificate/${course.certificate.shareToken}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2 text-[#23864f] text-sm font-medium hover:underline">
                  <ExternalLink className="w-4 h-4" /> View Public Page
                </a>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-sm text-gray-600 mb-3">You've completed all lessons. Claim your certificate!</p>
              <button onClick={handleGenerateCert} disabled={generatingCert} className="inline-flex items-center gap-2 px-4 py-2 bg-[#23864f] text-white rounded-lg text-sm font-medium hover:bg-[#23864f]/90 transition-colors disabled:opacity-50 min-h-[44px] touch-manipulation">
                {generatingCert ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />}
                {generatingCert ? 'Generating...' : 'Claim Certificate'}
              </button>
            </div>
          )}
        </motion.div>
      )}

      {/* Smart Course Recommendations */}
      {allDone && recommendations.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-gradient-to-br from-[#23864f]/5 to-violet-50 border border-[#23864f]/10 rounded-xl p-5"
        >
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-[#23864f]" />
            <h3 className="font-semibold text-gray-900 text-sm">What to Learn Next</h3>
          </div>
          <div className="space-y-2">
            {recommendations.map((rec) => {
              const recTheme = COURSE_THEMES[rec.next];
              return (
                <button
                  key={rec.next}
                  onClick={() => router.push(`/learning/${rec.next}`)}
                  className="w-full flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-100 hover:border-[#23864f]/20 hover:shadow-sm transition-all text-left group"
                >
                  {recTheme && (
                    <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${recTheme.gradient} flex items-center justify-center flex-shrink-0`}>
                      <span className="text-sm">{recTheme.emoji}</span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 group-hover:text-[#23864f] transition-colors">
                      {rec.next.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                    </p>
                    <p className="text-xs text-gray-500 line-clamp-1">{rec.reason}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-[#23864f] transition-colors flex-shrink-0" />
                </button>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Lesson List */}
      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-gray-900 mb-3">Lessons</h2>
        {course.lessons.map((lesson, i) => {
          const isAccessible = i === 0 || course.lessons[i - 1]?.completed;
          return (
            <motion.button
              key={lesson.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.25, delay: i * 0.04 }}
              onClick={() => isAccessible && router.push(`/learning/${courseSlug}/${lesson.slug}`)}
              disabled={!isAccessible}
              className={`w-full flex items-center gap-3 sm:gap-4 p-3 sm:p-4 rounded-xl border transition-all text-left min-h-[56px] touch-manipulation ${
                lesson.completed
                  ? 'bg-green-50/50 border-green-200 hover:border-green-300'
                  : isAccessible
                  ? 'bg-white border-gray-200 hover:border-[#23864f]/30 hover:shadow-sm'
                  : 'bg-gray-50 border-gray-100 opacity-60 cursor-not-allowed'
              }`}
            >
              <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0">
                {lesson.completed ? (
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                ) : isAccessible ? (
                  <Circle className="w-5 h-5 text-[#23864f]" />
                ) : (
                  <Lock className="w-4 h-4 text-gray-400" />
                )}
              </div>
              <div className="flex-1 min-w-0 overflow-hidden">
                <p className={`font-medium break-words ${lesson.completed ? 'text-green-800' : isAccessible ? 'text-gray-900' : 'text-gray-400'}`}>
                  {lesson.order}. {lesson.title}
                </p>
                <div className="flex items-center gap-3 mt-0.5">
                  <span className="text-xs text-gray-400">{lesson.quizQuestionCount} quiz questions</span>
                  {lesson.quizScore !== null && (
                    <span className={`text-xs font-medium ${lesson.quizScore >= 80 ? 'text-green-600' : 'text-amber-600'}`}>
                      Best: {lesson.quizScore}%
                    </span>
                  )}
                </div>
              </div>
              {isAccessible && !lesson.completed && (
                <ArrowRight className="w-4 h-4 text-gray-300 flex-shrink-0" />
              )}
            </motion.button>
          );
        })}
      </div>
      {/* Action Worksheet */}
      <ActionWorksheets courseSlug={courseSlug} />

      {/* Case Studies */}
      <CaseStudies courseSlug={courseSlug} />
    </div>
  );
}
