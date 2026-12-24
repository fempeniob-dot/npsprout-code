'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Award, Lock, Share2, Trophy, Sparkles, ChevronDown, ChevronUp, ExternalLink, Copy, Check, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { COURSE_BADGES, MASTER_BADGE, type CourseBadge } from '@/lib/badge-data';
import { toast } from 'sonner';

interface BadgeProgress {
  earnedBadges: string[]; // course slugs
  totalCourses: number;
  completedCourses: number;
  hasMasterBadge: boolean;
  userName: string;
}

export function BadgeWall() {
  const [progress, setProgress] = useState<BadgeProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [copiedBadge, setCopiedBadge] = useState<string | null>(null);
  const [shareMenuBadge, setShareMenuBadge] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/badges')
      .then(res => res.json())
      .then(setProgress)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="animate-pulse space-y-3">
        <div className="h-6 bg-gray-200 rounded w-40" />
        <div className="flex gap-3">
          {[1,2,3].map(i => <div key={i} className="w-20 h-20 bg-gray-200 rounded-xl" />)}
        </div>
      </div>
    );
  }

  if (!progress) return null;

  const { earnedBadges, totalCourses, completedCourses, hasMasterBadge } = progress;
  const earnedSet = new Set(earnedBadges);
  const displayBadges = showAll ? COURSE_BADGES : COURSE_BADGES.slice(0, 5);

  const shareBadge = (badge: CourseBadge, platform: 'facebook' | 'linkedin' | 'twitter' | 'clipboard') => {
    const url = typeof window !== 'undefined' ? `${window.location.origin}/academy/${badge.courseSlug}` : '';
    const userName = progress?.userName || 'A PMHNP';
    const shareText = `Just earned my "${badge.name}" badge from NP Marketing Academy \ud83c\udf96\ufe0f Free marketing courses built for PMHNPs in private practice.`;
    const fbText = `Just earned my "${badge.name}" badge from NP Marketing Academy \ud83c\udf96\ufe0f If you're in private practice, these free courses are genuinely helpful \u2192`;

    switch (platform) {
      case 'facebook':
        window.open(
          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(fbText)}`,
          '_blank', 'width=600,height=400'
        );
        toast.success('Opening Facebook share...');
        break;
      case 'linkedin':
        window.open(
          `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
          '_blank', 'width=600,height=400'
        );
        toast.success('Opening LinkedIn share...');
        break;
      case 'twitter':
        window.open(
          `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(url)}`,
          '_blank', 'width=600,height=400'
        );
        toast.success('Opening X share...');
        break;
      case 'clipboard':
        navigator.clipboard.writeText(url);
        setCopiedBadge(badge.courseSlug);
        setTimeout(() => setCopiedBadge(null), 2000);
        toast.success('Badge link copied!');
        break;
    }
    setShareMenuBadge(null);
  };

  return (
    <div className="space-y-4">
      {/* Header with progress */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-500" />
          <h3 className="font-bold text-gray-900">Your Badges</h3>
          <Badge variant="outline" className="text-xs">
            {completedCourses} / {totalCourses}
          </Badge>
        </div>
        {completedCourses > 0 && completedCourses < totalCourses && (
          <span className="text-xs text-gray-500">
            {totalCourses - completedCourses} more for NP Marketing Specialist
          </span>
        )}
      </div>

      {/* Master Badge (if earned) */}
      {hasMasterBadge && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-50 border-2 border-amber-200 rounded-xl p-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center shadow-lg">
              <Award className="w-7 h-7 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-amber-900">{MASTER_BADGE.name}</h4>
                <Sparkles className="w-4 h-4 text-amber-500" />
              </div>
              <p className="text-sm text-amber-700">{MASTER_BADGE.description.split('.')[0]}.</p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Progress bar toward master badge */}
      {!hasMasterBadge && completedCourses > 0 && (
        <div className="bg-gray-50 rounded-lg p-3">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-gray-600">Progress to NP Marketing Specialist</span>
            <span className="text-xs text-gray-500">{Math.round((completedCourses / totalCourses) * 100)}%</span>
          </div>
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-amber-400 to-yellow-500 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${(completedCourses / totalCourses) * 100}%` }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
            />
          </div>
        </div>
      )}

      {/* Badge Grid */}
      <div className="grid grid-cols-5 sm:grid-cols-5 gap-2">
        {displayBadges.map((badge) => {
          const earned = earnedSet.has(badge.courseSlug);
          return (
            <motion.div
              key={badge.courseSlug}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="group relative"
            >
              <div
                className={`relative w-full aspect-square rounded-xl flex flex-col items-center justify-center p-1.5 transition-all ${
                  earned
                    ? 'bg-gradient-to-br shadow-sm hover:shadow-md cursor-pointer'
                    : 'bg-gray-100 border border-gray-200'
                }`}
                style={
                  earned
                    ? { backgroundImage: `linear-gradient(135deg, ${badge.color}15, ${badge.color}25)`, border: `1.5px solid ${badge.color}40` }
                    : {}
                }
                onClick={() => earned && setShareMenuBadge(shareMenuBadge === badge.courseSlug ? null : badge.courseSlug)}
                title={earned ? `${badge.name} — Click to share` : `${badge.name} — Complete the course to earn`}
              >
                <span className={`text-xl mb-0.5 ${!earned && 'grayscale opacity-40'}`}>
                  {badge.emoji}
                </span>
                <span className={`text-[10px] font-medium text-center leading-tight ${
                  earned ? 'text-gray-700' : 'text-gray-400'
                }`}>
                  {badge.shortName}
                </span>
                {!earned && (
                  <Lock className="w-3 h-3 text-gray-300 absolute top-1 right-1" />
                )}
                {earned && copiedBadge === badge.courseSlug && (
                  <div className="absolute inset-0 bg-white/90 rounded-xl flex items-center justify-center">
                    <Check className="w-5 h-5 text-green-500" />
                  </div>
                )}
              </div>
              {/* Share dropdown */}
              <AnimatePresence>
                {earned && shareMenuBadge === badge.courseSlug && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: -5 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: -5 }}
                    className="absolute z-20 top-full left-1/2 -translate-x-1/2 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg p-1.5 min-w-[120px]"
                  >
                    <button onClick={() => shareBadge(badge, 'facebook')} className="w-full flex items-center gap-2 px-2 py-1.5 text-[11px] text-gray-700 hover:bg-blue-50 rounded transition-colors">
                      <span className="text-sm">📘</span> Facebook
                    </button>
                    <button onClick={() => shareBadge(badge, 'linkedin')} className="w-full flex items-center gap-2 px-2 py-1.5 text-[11px] text-gray-700 hover:bg-blue-50 rounded transition-colors">
                      <span className="text-sm">💼</span> LinkedIn
                    </button>
                    <button onClick={() => shareBadge(badge, 'twitter')} className="w-full flex items-center gap-2 px-2 py-1.5 text-[11px] text-gray-700 hover:bg-blue-50 rounded transition-colors">
                      <span className="text-sm">𝕏</span> X / Twitter
                    </button>
                    <div className="border-t border-gray-100 my-1" />
                    <button onClick={() => shareBadge(badge, 'clipboard')} className="w-full flex items-center gap-2 px-2 py-1.5 text-[11px] text-gray-700 hover:bg-gray-50 rounded transition-colors">
                      <Copy className="w-3 h-3" /> Copy Link
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      {/* Show more/less */}
      {COURSE_BADGES.length > 5 && (
        <button
          onClick={() => setShowAll(!showAll)}
          className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 mx-auto"
        >
          {showAll ? (
            <><ChevronUp className="w-3 h-3" /> Show fewer badges</>
          ) : (
            <><ChevronDown className="w-3 h-3" /> Show all {COURSE_BADGES.length} badges</>
          )}
        </button>
      )}
    </div>
  );
}
