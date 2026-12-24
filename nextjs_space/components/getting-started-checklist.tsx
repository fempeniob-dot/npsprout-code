'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
  CheckCircle2, Circle, ChevronDown, ChevronUp, Sparkles, Trophy, Flame, ArrowRight,
  Lightbulb, X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

interface Milestone {
  id: string;
  title: string;
  description: string;
  points: number;
  achieved: boolean;
  achievedAt: string | null;
  order: number;
}

interface MilestoneData {
  milestones: Milestone[];
  newMilestones: Milestone[];
}

// Getting Started items map to features users should explore
// Endowed progress: "Account Created" is pre-completed so users start at 1/7 (14%)
// Research shows starting with progress already made doubles completion rates
const GETTING_STARTED_ITEMS = [
  { milestone: '_account_created', href: '#', actionLabel: 'Account Created', timeEstimate: '', preCompleted: true },
  { milestone: 'onboarding_complete', href: '/settings', actionLabel: 'Complete Profile', timeEstimate: '~2 min' },
  { milestone: 'first_move_completed', href: '/dashboard', actionLabel: 'Do a Daily Move', timeEstimate: '~1 min' },
  { milestone: 'first_referral_added', href: '/referrals', actionLabel: 'Add a Contact', timeEstimate: '~2 min' },
  { milestone: 'first_template_used', href: '/templates', actionLabel: 'Browse Templates', timeEstimate: '~1 min' },
  { milestone: 'first_bio_generated', href: '/bio-generator', actionLabel: 'Generate Bio', timeEstimate: '~3 min' },
  { milestone: 'first_group_joined', href: '/community-groups', actionLabel: 'Find Groups', timeEstimate: '~1 min' },
];

// Educational tips that rotate
const TIPS = [
  { text: 'The "Seven Touches" Rule: It takes ~7 interactions with a provider before they start sending referrals consistently.', category: 'Referral Strategy' },
  { text: 'ZIP Rotation: Changing your Psychology Today ZIP code every 2-3 weeks helps you appear in more local searches.', category: 'PT Optimization' },
  { text: 'In-person drop-bys with treats (donuts, coffee) to therapist offices are the #1 reported referral-generating tactic.', category: 'Referral Building' },
  { text: 'Most PMHNPs fill their panel within 90 days of consistent marketing. The key is doing a little every day.', category: 'Motivation' },
  { text: 'Therapists are your best referral source. They can\'t prescribe and frequently need medication management partners.', category: 'Referral Strategy' },
  { text: 'Your Psychology Today headline matters more than anything else on your profile. Lead with what patients are searching for.', category: 'PT Optimization' },
];

export function GettingStartedChecklist() {
  const [data, setData] = useState<MilestoneData | null>(null);
  const [expanded, setExpanded] = useState(true);
  const [celebration, setCelebration] = useState<Milestone | null>(null);
  const [tipIdx, setTipIdx] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Randomize initial tip
    setTipIdx(Math.floor(Math.random() * TIPS.length));
  }, []);

  useEffect(() => {
    fetch('/api/milestones').then(r => r.json()).then(d => {
      setData(d);
      // Show celebration for first undismissed milestone
      if (d?.newMilestones?.length > 0) {
        const toShow = d.newMilestones.find((m: any) => !m.dismissed && m.id !== 'onboarding_complete');
        if (toShow) setCelebration(toShow);
      }
    }).catch(() => {});
  }, []);

  const dismissCelebration = async () => {
    if (celebration) {
      await fetch('/api/milestones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ milestone: celebration.id, dismiss: true }),
      }).catch(() => {});
      setCelebration(null);
    }
  };

  if (!data || dismissed) return null;

  const items = GETTING_STARTED_ITEMS.map(item => {
    // Pre-completed items (endowed progress) are always achieved
    if ((item as any).preCompleted) {
      return { ...item, achieved: true, title: item.actionLabel, description: 'You\'re already on your way!' };
    }
    const milestone = data.milestones.find(m => m.id === item.milestone);
    return { ...item, ...milestone };
  });

  const completedCount = items.filter(i => i?.achieved).length;
  const allDone = completedCount === items.length;
  const progress = Math.round((completedCount / items.length) * 100);
  const remainingTime = items.filter(i => !i?.achieved).reduce((sum, i) => {
    const mins = parseInt((i as any).timeEstimate?.replace(/[^0-9]/g, '') || '0');
    return sum + mins;
  }, 0);

  // Once all items done, auto-collapse and show completion
  if (allDone && expanded) {
    // Don't collapse immediately, let user see it
  }

  const tip = TIPS[tipIdx % TIPS.length];

  return (
    <>
      {/* Milestone Celebration Modal */}
      <AnimatePresence>
        {celebration && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40"
            onClick={dismissCelebration}
          >
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.7, opacity: 0 }}
              className="bg-white dark:bg-card rounded-2xl shadow-2xl p-8 max-w-sm mx-4 text-center"
              onClick={e => e.stopPropagation()}
            >
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Trophy className="w-8 h-8 text-primary" />
              </div>
              <h3 className="font-display text-xl font-bold">Milestone Unlocked!</h3>
              <p className="text-lg font-semibold text-primary mt-1">{celebration.title}</p>
              <p className="text-sm text-muted-foreground mt-1">{celebration.description}</p>
              <div className="inline-flex items-center gap-1 mt-3 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 text-sm font-medium">
                <Sparkles className="w-4 h-4" /> +{celebration.points} points
              </div>
              <Button className="w-full mt-5" onClick={dismissCelebration}>Continue</Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Checklist Card */}
      <div className="space-y-3">
        <Card className={`border-primary/20 ${allDone ? 'bg-green-50/50 dark:bg-green-950/10' : ''}`}>
          <CardContent className="pt-3 pb-3">
            <button
              onClick={() => setExpanded(!expanded)}
              className="w-full flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                {allDone ? (
                  <Trophy className="w-4 h-4 text-green-600" />
                ) : (
                  <Sparkles className="w-4 h-4 text-primary" />
                )}
                <span className="text-sm font-semibold">
                  {allDone ? 'All Set! You’re a Power User' : 'Getting Started'}
                </span>
                <span className="text-xs text-muted-foreground">{completedCount}/{items.length}</span>
                {!allDone && remainingTime > 0 && (
                  <span className="text-[10px] text-primary/70">~{remainingTime} min left</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {!allDone && (
                  <Progress value={progress} className="w-16 h-1.5" />
                )}
                {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
              </div>
            </button>

            <AnimatePresence>
              {expanded && (
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: 'auto' }}
                  exit={{ height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-3 space-y-1">
                    {items.map((item, i) => (
                      <Link key={i} href={item.href}>
                        <div className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs transition-colors ${
                          item?.achieved
                            ? 'text-muted-foreground'
                            : 'hover:bg-primary/5 text-foreground'
                        }`}>
                          {item?.achieved ? (
                            <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-muted-foreground/40 flex-shrink-0" />
                          )}
                          <span className={item?.achieved ? 'line-through' : 'font-medium'}>{item?.title}</span>
                          {!item?.achieved && (item as any).timeEstimate && (
                            <span className="text-[10px] text-muted-foreground/60 ml-auto mr-1">{(item as any).timeEstimate}</span>
                          )}
                          {!item?.achieved && (
                            <ArrowRight className="w-3 h-3 text-primary flex-shrink-0" />
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                  {allDone && (
                    <div className="mt-2 pt-2 border-t border-border/50">
                      <button
                        onClick={(e) => { e.stopPropagation(); setDismissed(true); }}
                        className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                      >
                        Hide this checklist
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </CardContent>
        </Card>

        {/* Daily Tip */}
        <Card className="border-dashed">
          <CardContent className="pt-3 pb-3">
            <div className="flex items-start gap-2">
              <Lightbulb className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-medium text-amber-700 dark:text-amber-400 uppercase tracking-wider mb-0.5">{tip.category}</p>
                <p className="text-[11px] text-foreground/80 leading-relaxed">{tip.text}</p>
              </div>
              <button
                onClick={() => setTipIdx(prev => prev + 1)}
                className="text-[9px] text-muted-foreground hover:text-primary transition-colors flex-shrink-0 mt-0.5"
              >
                Next tip
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
