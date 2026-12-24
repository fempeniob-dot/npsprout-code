'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Flame, Shield, Zap, Trophy, Star, Clock, X, Sparkles, ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

// ============================================
// STREAK VISUAL TIERS
// ============================================
const STREAK_TIERS = [
  { min: 90, label: 'Legendary', color: 'text-violet-500', bg: 'bg-gradient-to-br from-violet-500/20 to-purple-500/20', ring: 'ring-violet-400/50', flame: '🔮', glow: 'shadow-violet-500/20' },
  { min: 60, label: 'Blazing', color: 'text-blue-400', bg: 'bg-gradient-to-br from-blue-400/20 to-cyan-400/20', ring: 'ring-blue-400/50', flame: '💎', glow: 'shadow-blue-400/20' },
  { min: 30, label: 'On Fire', color: 'text-orange-500', bg: 'bg-gradient-to-br from-orange-500/20 to-red-500/20', ring: 'ring-orange-400/50', flame: '🔥', glow: 'shadow-orange-500/20' },
  { min: 14, label: 'Hot', color: 'text-amber-500', bg: 'bg-gradient-to-br from-amber-500/20 to-orange-400/20', ring: 'ring-amber-400/50', flame: '🔥', glow: 'shadow-amber-500/20' },
  { min: 7, label: 'Rising', color: 'text-yellow-500', bg: 'bg-gradient-to-br from-yellow-400/20 to-amber-400/20', ring: 'ring-yellow-400/50', flame: '⚡', glow: 'shadow-yellow-400/20' },
  { min: 3, label: 'Warm', color: 'text-orange-400', bg: 'bg-gradient-to-br from-orange-300/15 to-amber-300/15', ring: 'ring-orange-300/40', flame: '✨', glow: '' },
  { min: 0, label: '', color: 'text-muted-foreground', bg: 'bg-muted/50', ring: '', flame: '', glow: '' },
];

const STREAK_MILESTONES = [7, 14, 30, 60, 90, 180, 365];

function getStreakTier(streak: number) {
  return STREAK_TIERS.find(t => streak >= t.min) || STREAK_TIERS[STREAK_TIERS.length - 1];
}

function getNextMilestone(streak: number) {
  return STREAK_MILESTONES.find(m => m > streak) || null;
}

// ============================================
// STREAK DISPLAY (replaces plain streak counter)
// ============================================
export function StreakDisplay({ streak, freezes }: { streak: number; freezes: number }) {
  const tier = getStreakTier(streak);
  const nextMilestone = getNextMilestone(streak);
  const progress = nextMilestone ? Math.round((streak / nextMilestone) * 100) : 100;

  return (
    <div className={`flex items-center gap-3 p-3 rounded-xl ${tier.bg} ring-1 ${tier.ring || 'ring-border'} ${tier.glow ? `shadow-lg ${tier.glow}` : ''}`}>
      <div className="flex flex-col items-center">
        <span className="text-2xl">{tier.flame || '📊'}</span>
        <span className={`text-lg font-bold tabular-nums ${tier.color}`}>{streak}</span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold">{streak === 0 ? 'No streak' : `${streak}-day streak`}</span>
          {tier.label && <Badge variant="secondary" className="text-[9px] px-1.5 py-0">{tier.label}</Badge>}
        </div>
        {nextMilestone && streak > 0 && (
          <div className="mt-1.5">
            <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-0.5">
              <span>{nextMilestone - streak} days to {nextMilestone}-day milestone</span>
              <span>{progress}%</span>
            </div>
            <div className="h-1.5 bg-background/60 rounded-full overflow-hidden">
              <motion.div
                className={`h-full rounded-full ${streak >= 30 ? 'bg-orange-500' : streak >= 7 ? 'bg-yellow-500' : 'bg-primary'}`}
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
              />
            </div>
          </div>
        )}
        {freezes > 0 && (
          <div className="flex items-center gap-1 mt-1">
            <Shield className="w-3 h-3 text-blue-500" />
            <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">{freezes} freeze{freezes !== 1 ? 's' : ''} banked</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================
// STREAK REPAIR BANNER
// ============================================
export function StreakRepairBanner({ onRepair }: { onRepair: () => void }) {
  const [dismissed, setDismissed] = useState(false);
  const [repairing, setRepairing] = useState(false);

  if (dismissed) return null;

  const handleRepair = async () => {
    setRepairing(true);
    try {
      onRepair();
    } finally {
      setRepairing(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
    >
      <Card className="border-amber-300 dark:border-amber-700 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 shadow-lg shadow-amber-100 dark:shadow-amber-950/20">
        <CardContent className="pt-4 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center flex-shrink-0">
              <Flame className="w-5 h-5 text-amber-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">Your streak is at risk!</p>
              <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                Complete any Daily Move within 24 hours to repair it. Don&apos;t let your progress slip away.
              </p>
              <Button
                size="sm"
                onClick={handleRepair}
                disabled={repairing}
                className="mt-2 h-7 text-xs bg-amber-600 hover:bg-amber-700 text-white"
              >
                <Zap className="w-3 h-3 mr-1" /> Repair My Streak
              </Button>
            </div>
            <button onClick={() => setDismissed(true)} className="text-amber-400 hover:text-amber-600 p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// ============================================
// STREAK MILESTONE CELEBRATION
// ============================================
export function StreakMilestoneCelebration({ milestone, onDismiss }: { milestone: number; onDismiss: () => void }) {
  const messages: Record<number, { title: string; desc: string; emoji: string }> = {
    7: { title: '1 Week Streak!', desc: 'You\'re building a real habit. Most users don\'t make it this far.', emoji: '🌟' },
    14: { title: '2 Week Streak!', desc: 'You\'re in the top 15% of practitioners. Consistency is your superpower.', emoji: '🔥' },
    30: { title: '30-Day Streak!', desc: 'One month of daily marketing moves. Your practice growth is compounding.', emoji: '🏆' },
    60: { title: '60-Day Streak!', desc: 'Two months strong. You\'re in elite territory — less than 5% reach this.', emoji: '💎' },
    90: { title: '90-Day Legend!', desc: 'Three months of unwavering dedication. You are a marketing machine.', emoji: '🔮' },
    180: { title: 'Half-Year Hero!', desc: '180 days. Your competitors can\'t even imagine this level of consistency.', emoji: '👑' },
    365: { title: '365-Day Immortal!', desc: 'A full year of daily marketing moves. You are truly legendary.', emoji: '🏅' },
  };
  const msg = messages[milestone] || { title: `${milestone}-Day Streak!`, desc: 'Incredible consistency!', emoji: '⭐' };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      onClick={onDismiss}
    >
      <motion.div
        initial={{ y: 30 }}
        animate={{ y: 0 }}
        className="bg-background rounded-2xl p-8 max-w-sm w-full shadow-2xl text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <motion.div
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ duration: 0.6, repeat: 2 }}
          className="text-6xl mb-4"
        >
          {msg.emoji}
        </motion.div>
        <h2 className="text-2xl font-bold">{msg.title}</h2>
        <p className="text-muted-foreground mt-2 text-sm">{msg.desc}</p>
        <div className="mt-4 flex items-center justify-center gap-2">
          <Badge className="bg-primary/10 text-primary border-primary/20">
            <Trophy className="w-3 h-3 mr-1" /> +{milestone >= 30 ? 100 : 50} bonus points
          </Badge>
        </div>
        <Button onClick={onDismiss} className="mt-6 w-full">
          Keep Going! <ArrowRight className="w-4 h-4 ml-2" />
        </Button>
      </motion.div>
    </motion.div>
  );
}

// ============================================
// STREAK FREEZE EARNED TOAST (call from client)
// ============================================
export function showStreakFreezeEarned() {
  toast.success('🛡️ Streak Freeze Earned!', {
    description: 'You earned a streak freeze for reaching a 7-day milestone. If you miss a day, it will auto-activate.',
    duration: 5000,
  });
}
