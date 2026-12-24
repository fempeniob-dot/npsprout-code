'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { X, Sparkles, ArrowRight, Target, BookOpen, Lightbulb, Users, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';

interface Nudge {
  id: string;
  nudgeType: string;
  title: string;
  message: string;
  ctaLabel?: string;
  ctaUrl?: string;
  priority: number;
}

const NUDGE_ICONS: Record<string, React.ElementType> = {
  activation: Sparkles,
  engagement: Target,
  retention: Zap,
  learning: BookOpen,
  feature_discovery: Lightbulb,
};

const NUDGE_COLORS: Record<string, string> = {
  activation: 'from-blue-500/10 to-indigo-500/10 border-blue-200',
  engagement: 'from-amber-500/10 to-orange-500/10 border-amber-200',
  retention: 'from-red-500/10 to-pink-500/10 border-red-200',
  learning: 'from-green-500/10 to-emerald-500/10 border-green-200',
  feature_discovery: 'from-purple-500/10 to-violet-500/10 border-purple-200',
};

const NUDGE_ICON_COLORS: Record<string, string> = {
  activation: 'text-blue-600',
  engagement: 'text-amber-600',
  retention: 'text-red-600',
  learning: 'text-green-600',
  feature_discovery: 'text-purple-600',
};

export function NudgeBanner() {
  const [nudges, setNudges] = useState<Nudge[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const router = useRouter();

  const fetchNudges = useCallback(async () => {
    try {
      const res = await fetch('/api/nudges');
      if (res.ok) {
        const data = await res.json();
        setNudges(data.nudges || []);
      }
    } catch { /* silent */ }
  }, []);

  // Evaluate nudges on mount, then fetch
  useEffect(() => {
    const evaluate = async () => {
      try {
        await fetch('/api/nudges/evaluate', { method: 'POST' });
      } catch { /* silent */ }
      fetchNudges();
    };
    evaluate();
  }, [fetchNudges]);

  const handleDismiss = async (nudgeId: string) => {
    setNudges(prev => prev.filter(n => n.id !== nudgeId));
    try {
      await fetch('/api/nudges', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nudgeId, action: 'dismiss' }),
      });
    } catch { /* silent */ }
  };

  const handleClick = async (nudge: Nudge) => {
    try {
      await fetch('/api/nudges', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nudgeId: nudge.id, action: 'click' }),
      });
    } catch { /* silent */ }
    if (nudge.ctaUrl) router.push(nudge.ctaUrl);
    setNudges(prev => prev.filter(n => n.id !== nudge.id));
  };

  if (nudges.length === 0) return null;

  const nudge = nudges[currentIndex % nudges.length];
  if (!nudge) return null;

  const Icon = NUDGE_ICONS[nudge.nudgeType] || Sparkles;
  const colorClass = NUDGE_COLORS[nudge.nudgeType] || NUDGE_COLORS.activation;
  const iconColor = NUDGE_ICON_COLORS[nudge.nudgeType] || 'text-blue-600';

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={nudge.id}
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.3 }}
        className={`relative bg-gradient-to-r ${colorClass} border rounded-xl p-3 sm:p-4 mb-4`}
      >
        <div className="flex items-start gap-3">
          <div className={`flex-shrink-0 mt-0.5 ${iconColor}`}>
            <Icon className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-foreground">{nudge.title}</p>
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{nudge.message}</p>
            {nudge.ctaLabel && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleClick(nudge)}
                className="mt-2 h-7 px-3 text-xs font-medium hover:bg-white/50"
              >
                {nudge.ctaLabel} <ArrowRight className="w-3 h-3 ml-1" />
              </Button>
            )}
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {nudges.length > 1 && (
              <button
                onClick={() => setCurrentIndex(i => (i + 1) % nudges.length)}
                className="text-xs text-muted-foreground hover:text-foreground px-1"
              >
                {currentIndex + 1}/{nudges.length}
              </button>
            )}
            <button
              onClick={() => handleDismiss(nudge.id)}
              className="text-muted-foreground hover:text-foreground p-1 rounded-md hover:bg-white/30"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
