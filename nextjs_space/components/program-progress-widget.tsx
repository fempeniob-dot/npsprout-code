'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Award, ArrowRight, Sparkles } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { trackEvent } from '@/lib/track-event';
import { calculateAllProgramProgress, getRecommendedProgramId, TIER_CONFIG } from '@/lib/program-utils';

/**
 * Compact program progress widget for the dashboard.
 * Shows the user's recommended program and progress toward it.
 * Fetches course data from /api/learning.
 */
export function ProgramProgressWidget() {
  const router = useRouter();
  const [data, setData] = useState<{ courses: any[]; preferredGoal: string | null } | null>(null);

  useEffect(() => {
    fetch('/api/learning')
      .then(r => r.ok ? r.json() : null)
      .then(d => d && setData({ courses: d.courses || [], preferredGoal: d.preferredGoal || null }))
      .catch(() => {});
  }, []);

  if (!data || data.courses.length === 0) return null;

  const completedSlugs = new Set(
    data.courses.filter((c: any) => c.completed).map((c: any) => c.slug)
  );
  const allProgress = calculateAllProgramProgress(completedSlugs);
  const recommendedId = getRecommendedProgramId(data.preferredGoal);

  // Find the best program to show: recommended (if not complete), or first active, or first available
  const recommended = allProgress.find(p => p.program.id === recommendedId && !p.isComplete);
  const firstActive = allProgress.find(p => p.isStarted && !p.isComplete);
  const target = recommended || firstActive;

  if (!target) {
    // Check for any completed programs to celebrate
    const completed = allProgress.filter(p => p.isComplete);
    if (completed.length === 0) return null;
    
    const best = completed.reduce((a, b) => {
      const tierOrder = { mastery: 3, specialist: 2, foundation: 1 };
      return tierOrder[a.program.badgeTier] >= tierOrder[b.program.badgeTier] ? a : b;
    });
    const tier = TIER_CONFIG[best.program.badgeTier];
    return (
      <Card className={`${tier.border} border`}>
        <CardContent className="py-3 px-4">
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg ${tier.bg} flex items-center justify-center flex-shrink-0`}>
              <Award className={`w-4 h-4 ${tier.color}`} />
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-xs font-semibold ${tier.color}`}>{best.program.certificateTitle}</p>
              <p className="text-[10px] text-gray-400">Program complete · {completed.length} earned</p>
            </div>
            <button
              onClick={() => { trackEvent('program', 'widget_view_all'); router.push('/learning'); }}
              className="text-[10px] text-gray-400 hover:text-gray-600 whitespace-nowrap"
            >
              View all →
            </button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const tier = TIER_CONFIG[target.program.badgeTier];
  const isRecommended = target === recommended;

  return (
    <Card className={`${tier.border} border hover:shadow-md transition-shadow cursor-pointer`}
      onClick={() => { trackEvent('program', 'widget_clicked', { programId: target.program.id }); router.push('/learning'); }}
    >
      <CardContent className="py-3 px-4">
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg ${tier.bg} flex items-center justify-center flex-shrink-0`}>
            <span className="text-sm">{tier.emoji}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-semibold text-gray-900 truncate">{target.program.name}</p>
              {isRecommended && <Sparkles className="w-3 h-3 text-amber-500 flex-shrink-0" />}
            </div>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${tier.gradient}`}
                  style={{ width: `${target.progressPercent}%` }}
                />
              </div>
              <span className="text-[10px] font-medium text-gray-500 tabular-nums">
                {target.completedCount}/{target.totalCourses}
              </span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-gray-300 flex-shrink-0" />
        </div>
      </CardContent>
    </Card>
  );
}
