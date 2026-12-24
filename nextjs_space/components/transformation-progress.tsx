'use client';

import { motion } from 'framer-motion';
import { TrendingUp, ArrowRight, Sparkles, ArrowUp, Trophy } from 'lucide-react';

interface TransformationProgressProps {
  score: number; // 0-100
  nextMilestoneLabel: string;
  nextMilestoneWeight: number;
  scoreDelta?: number; // week-over-week change
  isPersonalBest?: boolean;
}

const PHASE_LABELS = [
  { min: 0, max: 20, label: 'Foundation', color: 'text-slate-600' },
  { min: 21, max: 45, label: 'Building', color: 'text-violet-600' },
  { min: 46, max: 70, label: 'Growing', color: 'text-emerald-600' },
  { min: 71, max: 90, label: 'Thriving', color: 'text-purple-600' },
  { min: 91, max: 100, label: 'Mastery', color: 'text-amber-600' },
];

function getPhase(score: number) {
  return PHASE_LABELS.find(p => score >= p.min && score <= p.max) || PHASE_LABELS[0];
}

export function TransformationProgress({ score, nextMilestoneLabel, nextMilestoneWeight, scoreDelta = 0, isPersonalBest = false }: TransformationProgressProps) {
  const phase = getPhase(score);
  const circumference = 2 * Math.PI * 38;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="flex items-center gap-4 p-3 sm:p-4 rounded-xl bg-gradient-to-r from-[#23864f]/[0.04] to-[#23864f]/[0.02] border border-[#23864f]/10">
      {/* Progress Ring */}
      <div className="relative w-[72px] h-[72px] sm:w-20 sm:h-20 flex-shrink-0">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 88 88">
          {/* Background track */}
          <circle
            cx="44" cy="44" r="38"
            fill="none"
            stroke="currentColor"
            className="text-muted/20"
            strokeWidth="5"
          />
          {/* Progress arc */}
          <motion.circle
            cx="44" cy="44" r="38"
            fill="none"
            stroke="url(#progressGrad)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
          />
          <defs>
            <linearGradient id="progressGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#23864f" />
              <stop offset="100%" stopColor="#0a8a5c" />
            </linearGradient>
          </defs>
        </svg>
        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span
            className="text-lg sm:text-xl font-bold text-[#23864f]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
          >
            {score}%
          </motion.span>
        </div>
      </div>

      {/* Text content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
          <TrendingUp className="w-3.5 h-3.5 text-[#23864f]" />
          <span className="text-xs sm:text-sm font-semibold text-foreground">Practice Growth Score</span>
          {scoreDelta > 0 && (
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 1, type: 'spring', stiffness: 300 }}
              className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold text-emerald-700"
            >
              <ArrowUp className="w-2.5 h-2.5" />+{scoreDelta} this week
            </motion.span>
          )}
          {isPersonalBest && score > 0 && (
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 1.1, type: 'spring', stiffness: 300 }}
              className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold text-amber-700"
            >
              <Trophy className="w-2.5 h-2.5" />Personal best
            </motion.span>
          )}
        </div>
        <div className="flex items-center gap-2 mb-1.5">
          <span className={`text-[10px] sm:text-xs font-medium ${phase.color}`}>
            Phase: {phase.label}
          </span>
          {score >= 15 && (
            <span className="text-[9px] sm:text-[10px] text-muted-foreground">
              — ahead of most PMHNPs
            </span>
          )}
        </div>
        {nextMilestoneWeight > 0 ? (
          <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-muted-foreground">
            <ArrowRight className="w-3 h-3 flex-shrink-0" />
            <span className="truncate">Next: {nextMilestoneLabel}</span>
            <span className="text-[#23864f] font-medium whitespace-nowrap">+{nextMilestoneWeight}%</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-emerald-600">
            <Sparkles className="w-3 h-3" />
            <span>All milestones achieved!</span>
          </div>
        )}
      </div>
    </div>
  );
}
