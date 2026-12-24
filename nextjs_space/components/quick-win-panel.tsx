'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  Zap, CheckCircle2, Clock, ArrowRight, Trophy, Star,
  FileText, Search, Target, X, PartyPopper, Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import Link from 'next/link';

interface QuickWin {
  id: string;
  title: string;
  description: string;
  timeEstimate: string;
  icon: any;
  iconColor: string;
  iconBg: string;
  href: string;
  ctaLabel: string;
  points: number;
}

const QUICK_WINS: QuickWin[] = [
  {
    id: 'generate_headline',
    title: 'Generate a Bio Headline',
    description: 'Get 3 AI-optimized headlines for your practice profile in seconds.',
    timeEstimate: '30 sec',
    icon: FileText,
    iconColor: 'text-purple-600',
    iconBg: 'bg-purple-100 dark:bg-purple-900/30',
    href: '/bio-generator',
    ctaLabel: 'Generate Headline',
    points: 15,
  },
  {
    id: 'discover_partners',
    title: 'Discover Nearby Partners',
    description: 'Find therapists and specialists near your practice who could send referrals.',
    timeEstimate: '45 sec',
    icon: Search,
    iconColor: 'text-blue-600',
    iconBg: 'bg-blue-100 dark:bg-blue-900/30',
    href: '/referrals',
    ctaLabel: 'Find Partners',
    points: 20,
  },
  {
    id: 'first_daily_move',
    title: 'Complete a Daily Move',
    description: 'Check off any daily marketing task to start your streak and earn points.',
    timeEstimate: '60 sec',
    icon: Target,
    iconColor: 'text-emerald-600',
    iconBg: 'bg-emerald-100 dark:bg-emerald-900/30',
    href: '#daily-moves',
    ctaLabel: 'See Today\'s Moves',
    points: 15,
  },
];

export function QuickWinPanel() {
  const { data: session } = useSession() || {};
  const [visible, setVisible] = useState(false);
  const [checking, setChecking] = useState(true);
  const [completedWins, setCompletedWins] = useState<string[]>([]);
  const [allComplete, setAllComplete] = useState(false);
  const [celebrating, setCelebrating] = useState(false);

  const checkEligibility = useCallback(async () => {
    try {
      // Check if user has completed onboarding and is in first 7 days
      const profileRes = await fetch('/api/profile');
      if (!profileRes.ok) return;
      const profile = await profileRes.json();

      const createdAt = new Date(profile.createdAt);
      const now = new Date();
      const daysSinceSignup = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));

      // Only show quick wins in the first 7 days
      if (daysSinceSignup > 7) return;

      // Check milestones
      const milestonesRes = await fetch('/api/milestones');
      if (!milestonesRes.ok) return;
      const milestonesData = await milestonesRes.json();
      const milestones = milestonesData?.milestones || [];

      const hasOnboarding = milestones.find((m: any) => m.id === 'onboarding_complete' && m.achieved);
      const hasQuickWins = milestones.find((m: any) => m.id === 'quick_wins_complete' && m.achieved);

      if (!hasOnboarding || hasQuickWins) return;

      // Check localStorage for dismissed state
      const dismissed = typeof window !== 'undefined' && localStorage.getItem('quick_wins_dismissed');
      if (dismissed) return;

      // Check which individual wins are completed
      const completed: string[] = [];
      if (milestones.find((m: any) => m.id === 'first_bio_generated' && m.achieved)) {
        completed.push('generate_headline');
      }
      if (milestones.find((m: any) => m.id === 'first_referral_added' && m.achieved)) {
        completed.push('discover_partners');
      }
      if (milestones.find((m: any) => m.id === 'first_move_completed' && m.achieved)) {
        completed.push('first_daily_move');
      }

      // Also check localStorage for partial completions
      QUICK_WINS.forEach(qw => {
        const localComplete = typeof window !== 'undefined' && localStorage.getItem(`quick_win_${qw.id}`);
        if (localComplete && !completed.includes(qw.id)) {
          completed.push(qw.id);
        }
      });

      setCompletedWins(completed);

      if (completed.length >= QUICK_WINS.length) {
        // All complete — record milestone
        setAllComplete(true);
        setCelebrating(true);
        try {
          await fetch('/api/milestones', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ milestone: 'quick_wins_complete' }),
          });
        } catch {}
        // Auto-dismiss after celebration
        setTimeout(() => {
          setVisible(false);
          if (typeof window !== 'undefined') {
            localStorage.setItem('quick_wins_dismissed', 'true');
          }
        }, 5000);
      }

      setVisible(true);
    } catch {
      // fail silently
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (session) checkEligibility();
    else setChecking(false);
  }, [session, checkEligibility]);

  // Listen for milestone completions to update quick wins in real time
  useEffect(() => {
    if (!visible) return;
    const interval = setInterval(() => {
      const updated: string[] = [...completedWins];
      QUICK_WINS.forEach(qw => {
        const localComplete = typeof window !== 'undefined' && localStorage.getItem(`quick_win_${qw.id}`);
        if (localComplete && !updated.includes(qw.id)) {
          updated.push(qw.id);
        }
      });
      if (updated.length !== completedWins.length) {
        setCompletedWins(updated);
        if (updated.length >= QUICK_WINS.length && !allComplete) {
          setAllComplete(true);
          setCelebrating(true);
          toast.success('All Quick Wins complete! +50 bonus points 🎉');
          fetch('/api/milestones', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ milestone: 'quick_wins_complete' }),
          }).catch(() => {});
        }
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [visible, completedWins, allComplete]);

  const handleDismiss = () => {
    setVisible(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('quick_wins_dismissed', 'true');
    }
  };

  const handleQuickWinClick = (qw: QuickWin) => {
    // Mark as started in localStorage so we can track partial completion
    if (typeof window !== 'undefined') {
      localStorage.setItem(`quick_win_${qw.id}_started`, 'true');
    }
  };

  if (checking || !visible) return null;

  const completedCount = completedWins.length;
  const totalWins = QUICK_WINS.length;
  const progressPercent = Math.round((completedCount / totalWins) * 100);
  const totalPoints = QUICK_WINS.reduce((sum, qw) => sum + qw.points, 0) + 50; // +50 bonus

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10, height: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card className="relative overflow-hidden border-primary/20 shadow-sm">
            <button
              onClick={handleDismiss}
              className="absolute top-3 right-3 p-1 rounded-full hover:bg-muted/80 transition-colors z-10"
              aria-label="Dismiss quick wins"
            >
              <X className="w-4 h-4 text-muted-foreground" />
            </button>

            <CardContent className="pt-4 pb-4">
              {/* Header */}
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center">
                  <Zap className="w-4 h-4 text-white" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold">Quick Wins</h3>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 font-medium">
                      {completedCount}/{totalWins}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">Complete all 3 for +50 bonus points ({totalPoints} total)</p>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mb-3">
                <Progress value={progressPercent} className="h-1.5" />
              </div>

              {/* Celebration State */}
              {celebrating ? (
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="text-center py-4"
                >
                  <motion.div
                    animate={{ rotate: [0, -10, 10, -10, 0] }}
                    transition={{ duration: 0.5, repeat: 2 }}
                    className="inline-block mb-2"
                  >
                    <PartyPopper className="w-10 h-10 text-amber-500" />
                  </motion.div>
                  <h4 className="font-semibold text-sm">All Quick Wins Complete!</h4>
                  <p className="text-xs text-muted-foreground mt-1">You earned +50 bonus points. You're off to a great start!</p>
                </motion.div>
              ) : (
                /* Quick Win Cards */
                <div className="space-y-2">
                  {QUICK_WINS.map((qw, i) => {
                    const isCompleted = completedWins.includes(qw.id);
                    const Icon = qw.icon;
                    return (
                      <motion.div
                        key={qw.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.1 }}
                      >
                        <div className={`flex items-center gap-3 p-2.5 rounded-lg border transition-all ${
                          isCompleted
                            ? 'bg-green-50/50 dark:bg-green-900/10 border-green-200/50 dark:border-green-800/30'
                            : 'bg-muted/30 border-transparent hover:border-primary/20 hover:bg-muted/50'
                        }`}>
                          {/* Icon/Check */}
                          <div className="flex-shrink-0">
                            {isCompleted ? (
                              <motion.div
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                transition={{ type: 'spring', stiffness: 300 }}
                              >
                                <CheckCircle2 className="w-8 h-8 text-green-500" />
                              </motion.div>
                            ) : (
                              <div className={`w-8 h-8 rounded-lg ${qw.iconBg} flex items-center justify-center`}>
                                <Icon className={`w-4 h-4 ${qw.iconColor}`} />
                              </div>
                            )}
                          </div>

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs font-medium ${isCompleted ? 'line-through text-muted-foreground' : ''}`}>
                              {qw.title}
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate">{qw.description}</p>
                          </div>

                          {/* Right side */}
                          <div className="flex-shrink-0 flex items-center gap-2">
                            {isCompleted ? (
                              <span className="text-[10px] text-green-600 font-medium">+{qw.points} pts</span>
                            ) : (
                              <>
                                <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                                  <Clock className="w-3 h-3" /> {qw.timeEstimate}
                                </span>
                                <Link href={qw.href} onClick={() => handleQuickWinClick(qw)}>
                                  <Button variant="outline" size="sm" className="h-6 px-2 text-[10px]">
                                    {qw.ctaLabel} <ArrowRight className="w-3 h-3 ml-1" />
                                  </Button>
                                </Link>
                              </>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
