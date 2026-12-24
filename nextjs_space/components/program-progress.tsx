'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Award, ArrowRight, CheckCircle2, Sparkles, Trophy, ChevronDown, ChevronUp, BookOpen, Clock, Target, X, Download, ExternalLink, Share2, Loader2, Layers, Shield, Star, PartyPopper, Copy, Check } from 'lucide-react';
import { trackEvent } from '@/lib/track-event';
import {
  type ProgramProgress,
  calculateAllProgramProgress,
  getRecommendedProgram,
  getPersonaForGoal,
  TIER_CONFIG,
} from '@/lib/program-utils';
import { CERTIFICATE_PROGRAMS, type CertificateProgram } from '@/lib/certificate-program-data';

interface CourseBasic {
  slug: string;
  title: string;
  completed: boolean;
  estimatedMinutes: number;
}

interface ProgramCert {
  id: string;
  programId: string;
  programName: string;
  certificateTitle: string;
  badgeTier: string;
  certificateNumber: string;
  shareToken: string;
  coursesCompleted: number;
  totalMinutes: number;
  issuedAt: string;
  expiresAt: string | null;
  renewedAt: string | null;
}

interface ProgramProgressSectionProps {
  courses: CourseBasic[];
  preferredGoal: string | null;
}

// Cross-program upgrade paths
const NEXT_PROGRAM_MAP: Record<string, string[]> = {
  'practice-launch-accelerator': ['referral-network-architect', 'digital-presence-builder'],
  'digital-presence-builder': ['visibility-maximizer', 'content-authority-builder'],
  'patient-growth-engine': ['content-authority-builder', 'referral-network-architect'],
  'referral-network-architect': ['master-np-marketing-strategist'],
  'visibility-maximizer': ['master-np-marketing-strategist'],
  'content-authority-builder': ['master-np-marketing-strategist'],
};

export default function ProgramProgressSection({ courses, preferredGoal }: ProgramProgressSectionProps) {
  const router = useRouter();
  const [expandedProgram, setExpandedProgram] = useState<string | null>(null);
  const [dismissedRec, setDismissedRec] = useState(false);
  const [showTeaser, setShowTeaser] = useState(false);
  const [programCerts, setProgramCerts] = useState<ProgramCert[]>([]);
  const [celebratingProgram, setCelebratingProgram] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const completedSlugs = new Set(courses.filter(c => c.completed).map(c => c.slug));
  const allProgress = calculateAllProgramProgress(completedSlugs);

  const activePrograms = allProgress.filter(p => p.isStarted && !p.isComplete);
  const completedPrograms = allProgress.filter(p => p.isComplete);
  const recommendedProg = getRecommendedProgram(preferredGoal);
  const recommendedProgress = recommendedProg
    ? allProgress.find(p => p.program.id === recommendedProg.id)
    : undefined;

  const showRecommendation = !dismissedRec && recommendedProg && recommendedProgress && !recommendedProgress.isComplete;

  // Fetch existing program certificates
  useEffect(() => {
    fetch('/api/program-certificate')
      .then(r => r.ok ? r.json() : { programCertificates: [] })
      .then(d => setProgramCerts(d.programCertificates || []))
      .catch(() => {});
  }, []);

  // Teaser micro-certificate
  useEffect(() => {
    const key = 'npmh_teaser_cert_shown';
    if (typeof window !== 'undefined' && !localStorage.getItem(key)) {
      const timer = setTimeout(() => {
        setShowTeaser(true);
        localStorage.setItem(key, 'true');
        trackEvent('program', 'teaser_cert_shown');
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  // Check for newly completed programs that should celebrate
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const key = 'npmh_celebrate_program';
    const pending = localStorage.getItem(key);
    if (pending) {
      setCelebratingProgram(pending);
      localStorage.removeItem(key);
    }
  }, []);

  const dismissTeaser = () => {
    setShowTeaser(false);
    trackEvent('program', 'teaser_cert_dismissed');
  };

  const handleProgramClick = (programId: string, firstCourseSlug: string) => {
    trackEvent('program', 'program_card_clicked', { programId });
    router.push(`/learning/${firstCourseSlug}`);
  };

  const getCourseTitle = (slug: string) => {
    return courses.find(c => c.slug === slug)?.title || slug.replace(/-/g, ' ');
  };

  const getCertForProgram = (programId: string) => {
    return programCerts.find(c => c.programId === programId);
  };

  const handleDownloadPDF = async (shareToken: string, certNumber: string) => {
    setDownloading(shareToken);
    trackEvent('program', 'certificate_downloaded', { certNumber });
    try {
      const res = await fetch(`/api/program-certificate/${shareToken}/pdf`);
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `NP-Marketing-Academy-${certNumber}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      console.error('PDF download failed:', e);
    } finally {
      setDownloading(null);
    }
  };

  const handleSharePlatform = (platform: 'facebook' | 'linkedin' | 'clipboard', cert: ProgramCert) => {
    const certUrl = `${window.location.origin}/certificate/program/${cert.shareToken}`;
    const program = CERTIFICATE_PROGRAMS.find(p => p.id === cert.programId);
    const fbText = program?.shareableStatement || `Just earned my ${cert.certificateTitle} from NP Marketing Academy \uD83C\uDF93 ${cert.coursesCompleted} courses completed \u2014 free marketing education built for PMHNPs in private practice.`;
    const liText = `I'm pleased to share that I've earned the ${cert.certificateTitle} credential from NP Marketing Academy. This ${cert.programName} program covers ${cert.coursesCompleted} courses of essential marketing strategies for psychiatric nurse practitioners.`;

    trackEvent('program', 'certificate_shared', { platform, programId: cert.programId, certNumber: cert.certificateNumber });

    switch (platform) {
      case 'facebook':
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(certUrl)}&quote=${encodeURIComponent(fbText)}`, '_blank', 'width=600,height=400');
        break;
      case 'linkedin':
        window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(certUrl)}`, '_blank', 'width=600,height=400');
        break;
      case 'clipboard':
        navigator.clipboard.writeText(certUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        break;
    }
  };

  // Get cross-program recommendations for completed programs
  const getNextRecommendations = (): CertificateProgram[] => {
    const completedIds = new Set(completedPrograms.map(p => p.program.id));
    const recs: CertificateProgram[] = [];
    for (const prog of completedPrograms) {
      const nextIds = NEXT_PROGRAM_MAP[prog.program.id] || [];
      for (const nextId of nextIds) {
        if (!completedIds.has(nextId) && !recs.find(r => r.id === nextId)) {
          const p = CERTIFICATE_PROGRAMS.find(cp => cp.id === nextId);
          if (p) recs.push(p);
        }
      }
    }
    return recs.slice(0, 2);
  };

  const crossRecs = getNextRecommendations();

  if (!showRecommendation && activePrograms.length === 0 && completedPrograms.length === 0 && !showTeaser && crossRecs.length === 0) {
    return null;
  }

  const celebratingCert = celebratingProgram ? getCertForProgram(celebratingProgram) : null;
  const celebratingProgramData = celebratingProgram ? CERTIFICATE_PROGRAMS.find(p => p.id === celebratingProgram) : null;

  return (
    <div className="space-y-4">
      {/* Program Completion Celebration Modal */}
      <AnimatePresence>
        {celebratingProgram && celebratingCert && celebratingProgramData && (
          <ProgramCelebration
            cert={celebratingCert}
            program={celebratingProgramData}
            onClose={() => setCelebratingProgram(null)}
            onShare={(platform) => handleSharePlatform(platform, celebratingCert)}
            onDownload={() => handleDownloadPDF(celebratingCert.shareToken, celebratingCert.certificateNumber)}
            downloading={downloading === celebratingCert.shareToken}
            copied={copied}
          />
        )}
      </AnimatePresence>

      {/* Teaser Micro-Certificate */}
      <AnimatePresence>
        {showTeaser && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className="relative bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-50 border border-amber-200 rounded-xl p-4 md:p-5"
          >
            <button onClick={dismissTeaser} className="absolute top-3 right-3 text-amber-400 hover:text-amber-600 transition-colors">
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                <Award className="w-5 h-5 text-amber-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-amber-900">Welcome Credential Earned! 🎉</p>
                <p className="text-xs text-amber-700 mt-0.5">
                  You&apos;ve joined NP Marketing Academy. Your first micro-credential is unlocked &mdash; now start a certificate program to earn more.
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full font-semibold">🏅 Academy Member</span>
                  <span className="text-[10px] text-amber-500">→ {CERTIFICATE_PROGRAMS.filter(p => p.badgeTier !== 'mastery').length} programs available</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Persona-Based Recommendation */}
      {showRecommendation && recommendedProgress && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-[#23864f]/5 via-[#23864f]/[0.03] to-transparent border border-[#23864f]/15 rounded-xl p-4 md:p-5"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#23864f]/10 flex items-center justify-center flex-shrink-0">
              <Target className="w-5 h-5 text-[#23864f]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-semibold text-gray-900">Recommended for You</p>
                <span className="text-[10px] bg-[#23864f]/10 text-[#23864f] px-2 py-0.5 rounded-full font-medium flex items-center gap-0.5">
                  <Sparkles className="w-2.5 h-2.5" /> Based on your goal
                </span>
              </div>
              <p className="text-sm font-medium text-[#23864f] mt-1">{recommendedProg!.name}</p>
              <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{recommendedProg!.subtitle}</p>

              <div className="mt-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] text-gray-500">
                    {recommendedProgress.completedCount}/{recommendedProgress.totalCourses} courses complete
                  </span>
                  <span className="text-[11px] font-medium text-[#23864f]">{recommendedProgress.progressPercent}%</span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${recommendedProgress.progressPercent}%` }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                    className="h-full bg-gradient-to-r from-[#23864f] to-[#1c6d41] rounded-full"
                  />
                </div>
              </div>

              {recommendedProgress.nextCourseSlugs.length > 0 && (
                <button
                  onClick={() => {
                    trackEvent('program', 'recommendation_cta_clicked', { programId: recommendedProg!.id, nextCourse: recommendedProgress.nextCourseSlugs[0] });
                    router.push(`/learning/${recommendedProgress.nextCourseSlugs[0]}`);
                  }}
                  className="inline-flex items-center gap-1.5 mt-3 text-xs font-medium text-[#23864f] hover:text-[#23864f]/80 transition-colors"
                >
                  {recommendedProgress.isStarted ? 'Continue' : 'Start'}: {getCourseTitle(recommendedProgress.nextCourseSlugs[0])}
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
            <button
              onClick={() => { setDismissedRec(true); trackEvent('program', 'recommendation_dismissed'); }}
              className="text-gray-300 hover:text-gray-500 transition-colors flex-shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}

      {/* Active Program Progress Cards */}
      {activePrograms.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-700">Your Certificate Progress</h3>
            <span className="text-[10px] text-gray-400">{activePrograms.length} in progress</span>
          </div>
          <div className="grid grid-cols-1 gap-3">
            {activePrograms.map((prog) => (
              <ProgramCard
                key={prog.program.id}
                progress={prog}
                expanded={expandedProgram === prog.program.id}
                onToggle={() => setExpandedProgram(expandedProgram === prog.program.id ? null : prog.program.id)}
                getCourseTitle={getCourseTitle}
                onNavigate={(slug) => handleProgramClick(prog.program.id, slug)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Earned Program Certificates */}
      {completedPrograms.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-gray-700">Earned Program Certificates</h3>
          <div className="grid grid-cols-1 gap-3">
            {completedPrograms.map((prog) => {
              const tier = TIER_CONFIG[prog.program.badgeTier];
              const cert = getCertForProgram(prog.program.id);
              return (
                <div key={prog.program.id} className={`${tier.bg} ${tier.border} border rounded-xl p-4`}>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-white/80 flex items-center justify-center flex-shrink-0">
                      <Trophy className={`w-5 h-5 ${tier.color}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold ${tier.color}`}>{prog.program.certificateTitle}</p>
                      <p className="text-[11px] text-gray-500">{tier.label} Tier · {prog.totalCourses} courses · {prog.program.totalMinutes} min</p>
                    </div>
                    <CheckCircle2 className={`w-5 h-5 ${tier.color} flex-shrink-0`} />
                  </div>

                  {cert && (
                    <div className="space-y-2">
                      <p className="text-[10px] text-gray-500">Certificate #{cert.certificateNumber}</p>
                      {/* Share buttons - Facebook first (mobile-friendly stacking) */}
                      <div className="flex flex-col gap-2">
                        <button
                          onClick={() => handleSharePlatform('facebook', cert)}
                          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-[#1877F2] text-white rounded-lg text-xs font-medium hover:bg-[#166FE5] transition-colors min-h-[44px] touch-manipulation"
                        >
                          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                          Share on Facebook
                        </button>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleSharePlatform('linkedin', cert)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#0A66C2] text-white rounded-lg text-xs font-medium hover:bg-[#004182] transition-colors min-h-[40px] touch-manipulation"
                          >
                            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
                            LinkedIn
                          </button>
                          <button
                            onClick={() => handleSharePlatform('clipboard', cert)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-50 transition-colors min-h-[40px] touch-manipulation"
                          >
                            {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                            {copied ? 'Copied!' : 'Copy Link'}
                          </button>
                          <button
                            onClick={() => handleDownloadPDF(cert.shareToken, cert.certificateNumber)}
                            disabled={downloading === cert.shareToken}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-50 transition-colors min-h-[40px] touch-manipulation disabled:opacity-50"
                          >
                            {downloading === cert.shareToken ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                            PDF
                          </button>
                        </div>
                      </div>

                      {/* Public page link */}
                      <a
                        href={`/certificate/program/${cert.shareToken}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[10px] text-gray-400 hover:text-gray-600 transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" /> View public certificate page
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Cross-Program Recommendations */}
      {crossRecs.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-gray-700">What&apos;s Next?</h3>
          <div className="grid grid-cols-1 gap-3">
            {crossRecs.map(prog => {
              const tier = TIER_CONFIG[prog.badgeTier];
              const progress = allProgress.find(p => p.program.id === prog.id);
              return (
                <motion.div
                  key={prog.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`bg-white border ${tier.border} rounded-xl p-4 hover:shadow-md transition-shadow`}
                >
                  <div className="h-1 -mt-4 -mx-4 mb-3 rounded-t-xl bg-gradient-to-r ${tier.gradient}" />
                  <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-lg ${tier.bg} flex items-center justify-center flex-shrink-0`}>
                      <span className="text-base">{tier.emoji}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-gray-900">{prog.name}</p>
                        <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${tier.bg} ${tier.color} uppercase tracking-wider`}>
                          {tier.label}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{prog.subtitle}</p>

                      {progress && progress.isStarted && (
                        <div className="mt-2">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full bg-gradient-to-r ${tier.gradient}`} style={{ width: `${progress.progressPercent}%` }} />
                            </div>
                            <span className="text-[10px] text-gray-500">{progress.completedCount}/{progress.totalCourses}</span>
                          </div>
                        </div>
                      )}

                      <button
                        onClick={() => {
                          const nextSlug = progress?.nextCourseSlugs[0] || prog.courses[0];
                          trackEvent('program', 'cross_recommendation_clicked', { programId: prog.id, fromCompleted: true });
                          router.push(`/learning/${nextSlug}`);
                        }}
                        className={`inline-flex items-center gap-1.5 mt-2 text-xs font-medium ${tier.color} hover:opacity-80 transition-opacity`}
                      >
                        {progress?.isStarted ? 'Continue' : 'Start'} this program
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Mastery tease */}
          {completedPrograms.length >= 2 && !completedPrograms.find(p => p.program.badgeTier === 'mastery') && (
            <div className="bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-200 rounded-xl p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                  <span className="text-lg">👑</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-amber-900">Master NP Marketing Strategist</p>
                  <p className="text-xs text-amber-700">
                    You&apos;re {allProgress.find(p => p.program.id === 'master-np-marketing-strategist')?.completedCount || 0}/10 courses toward the highest credential. Fewer than 5% of users will earn this.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* \u2500\u2500 Program Celebration Modal \u2500\u2500 */
function ProgramCelebration({
  cert,
  program,
  onClose,
  onShare,
  onDownload,
  downloading,
  copied,
}: {
  cert: ProgramCert;
  program: CertificateProgram;
  onClose: () => void;
  onShare: (platform: 'facebook' | 'linkedin' | 'clipboard') => void;
  onDownload: () => void;
  downloading: boolean;
  copied: boolean;
}) {
  const tier = TIER_CONFIG[program.badgeTier];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className={`bg-gradient-to-r ${tier.gradient} px-6 py-6 text-center relative`}>
          <button onClick={onClose} className="absolute top-3 right-3 text-white/60 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-semibold mb-3">
            <PartyPopper className="w-3.5 h-3.5" /> Congratulations!
          </div>
          <h2 className="text-xl font-bold text-white mb-1">Program Certificate Earned! 🎓</h2>
          <p className="text-sm text-white/80">You&apos;ve completed the entire {program.name} program</p>
        </div>

        {/* Certificate preview */}
        <div className="px-6 py-5">
          <div className={`${tier.bg} ${tier.border} border rounded-xl p-4 text-center mb-4`}>
            <Award className={`w-10 h-10 ${tier.color} mx-auto mb-2`} />
            <p className={`text-base font-bold ${tier.color}`}>{cert.certificateTitle}</p>
            <p className="text-xs text-gray-500 mt-1">{program.courses.length} courses · {program.totalMinutes} min · {tier.label} Tier</p>
            <p className="text-[10px] text-gray-400 mt-2">Certificate #{cert.certificateNumber}</p>
          </div>

          {/* Share buttons */}
          <p className="text-sm font-semibold text-gray-900 mb-3 text-center">Share Your Credential</p>

          <div className="space-y-2">
            <button
              onClick={() => onShare('facebook')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#1877F2] text-white rounded-lg text-sm font-medium hover:bg-[#166FE5] transition-colors min-h-[48px] touch-manipulation"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
              Share on Facebook
            </button>

            <div className="flex gap-2">
              <button
                onClick={() => onShare('linkedin')}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0A66C2] text-white rounded-lg text-sm font-medium hover:bg-[#004182] transition-colors min-h-[44px] touch-manipulation"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
                LinkedIn
              </button>
              <button
                onClick={() => onShare('clipboard')}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors min-h-[44px] touch-manipulation"
              >
                {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
          </div>

          <div className="mt-3 bg-violet-50 border border-violet-100 rounded-lg p-2.5">
            <p className="text-[11px] text-violet-800">
              <strong>Tip:</strong> Program credentials get significantly more engagement than individual course certificates in your PMHNP Facebook Groups.
            </p>
          </div>

          <div className="flex items-center gap-3 mt-4 pt-3 border-t border-gray-100">
            <button
              onClick={onDownload}
              disabled={downloading}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors min-h-[44px] touch-manipulation disabled:opacity-50"
            >
              {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {downloading ? 'Generating...' : 'Download PDF'}
            </button>
            <a
              href={`/certificate/program/${cert.shareToken}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-[#23864f] hover:underline font-medium"
            >
              <ExternalLink className="w-4 h-4" /> Public Page
            </a>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* \u2500\u2500 Individual Program Card \u2500\u2500 */
function ProgramCard({
  progress,
  expanded,
  onToggle,
  getCourseTitle,
  onNavigate,
}: {
  progress: ProgramProgress;
  expanded: boolean;
  onToggle: () => void;
  getCourseTitle: (slug: string) => string;
  onNavigate: (slug: string) => void;
}) {
  const { program, completedCount, totalCourses, progressPercent, nextCourseSlugs, completedCourses } = progress;
  const tier = TIER_CONFIG[program.badgeTier];

  return (
    <div className={`bg-white border ${tier.border} rounded-xl overflow-hidden hover:shadow-md transition-shadow`}>
      <div className={`h-1 bg-gradient-to-r ${tier.gradient}`} />

      <button onClick={onToggle} className="w-full text-left p-4 focus:outline-none">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-lg ${tier.bg} flex items-center justify-center flex-shrink-0`}>
            <span className="text-base">{tier.emoji}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-semibold text-gray-900 truncate">{program.name}</p>
              <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${tier.bg} ${tier.color} uppercase tracking-wider`}>
                {tier.label}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1.5">
              <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${tier.gradient} transition-all duration-500`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-[11px] font-medium text-gray-500 tabular-nums whitespace-nowrap">
                {completedCount}/{totalCourses}
              </span>
            </div>
          </div>
          <div className="flex-shrink-0">
            {expanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
          </div>
        </div>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 border-t border-gray-100 pt-3 space-y-3">
              <p className="text-xs text-gray-500">{program.subtitle}</p>

              <div className="space-y-1.5">
                {program.courses.map((slug) => {
                  const isDone = completedCourses.includes(slug);
                  return (
                    <button
                      key={slug}
                      onClick={() => onNavigate(slug)}
                      className="w-full flex items-center gap-2 text-left py-1.5 px-2 rounded-lg hover:bg-gray-50 transition-colors group"
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
                      ) : (
                        <div className="w-4 h-4 rounded-full border-2 border-gray-300 flex-shrink-0 group-hover:border-[#23864f]" />
                      )}
                      <span className={`text-xs ${isDone ? 'text-gray-400 line-through' : 'text-gray-700 group-hover:text-[#23864f]'}`}>
                        {getCourseTitle(slug)}
                      </span>
                      {!isDone && <ArrowRight className="w-3 h-3 text-gray-300 ml-auto group-hover:text-[#23864f]" />}
                    </button>
                  );
                })}
              </div>

              <div className={`${tier.bg} rounded-lg p-3 flex items-center gap-2`}>
                <Award className={`w-4 h-4 ${tier.color} flex-shrink-0`} />
                <div className="min-w-0">
                  <p className={`text-[11px] font-medium ${tier.color}`}>Earn: {program.certificateTitle}</p>
                  <p className="text-[10px] text-gray-500">{totalCourses - completedCount} course{totalCourses - completedCount !== 1 ? 's' : ''} remaining</p>
                </div>
              </div>

              {nextCourseSlugs.length > 0 && (
                <button
                  onClick={() => onNavigate(nextCourseSlugs[0])}
                  className={`w-full py-2.5 rounded-lg text-sm font-medium text-white bg-gradient-to-r ${tier.gradient} hover:opacity-90 transition-opacity flex items-center justify-center gap-1.5`}
                >
                  Continue: {getCourseTitle(nextCourseSlugs[0])}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
