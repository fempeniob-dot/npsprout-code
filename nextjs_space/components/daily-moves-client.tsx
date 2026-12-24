'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  PartyPopper, ArrowRight, CheckCircle2, Circle, Clock, Sparkles, Info, Check,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { FirstRunRouter } from '@/components/first-run-router';
import { WinsCelebration } from '@/components/wins-celebration';
import { StreakMilestoneCelebration, showStreakFreezeEarned } from '@/components/streak-system';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { JOURNEY_DONE_STAGE } from '@/lib/journey';

interface DailyMove {
  id: string;
  category: string;
  title: string;
  description: string;
  actionType: string;
  points: number;
  difficulty: string;
  duration: string;
  whyItAppears?: string;
  completed: boolean;
  completedAt: string | null;
}

// Streak milestones for celebrations
const STREAK_MILESTONES = [3, 7, 14, 21, 30, 60, 90];

// Where “Do now” sends the member. Keyed first by the move’s actionType, with a
// category fallback so admin-created moves still route somewhere sensible.
const ACTION_ROUTES: Record<string, string> = {
  referral_research: '/referrals',
  intro_email: '/follow-up-sequences',
  follow_up: '/follow-up-sequences',
  drop_by: '/referrals',
  lunch_invite: '/referrals',
  pt_zip_rotate: '/psych-today',
  pt_refresh: '/psych-today',
  group_post: '/community-groups',
  join_group: '/community-groups',
  gbp_update: '/get-found-on-google',
  keyword_update: '/get-found-on-google',
  bio_update: '/bio-generator',
  review_request: '/reviews',
  review_respond: '/reviews',
  review_signature: '/reviews',
  thank_you_note: '/card-orders',
  linkedin_engage: '/social-content',
  awareness_post: '/social-content',
  blog_post: '/content',
  site_speed: '/website-builder',
  nap_check: '/listings',
};
const CATEGORY_ROUTES: Record<string, string> = {
  'Referral Building': '/referrals',
  'Networking & Relationship': '/referrals',
  'Community Engagement': '/community-groups',
  'Content & Visibility': '/content',
  'Bio & Profile Updates': '/bio-generator',
  'Website & Digital Presence': '/website-builder',
  'Reviews & Reputation': '/reviews',
};
const routeForMove = (m: DailyMove) =>
  ACTION_ROUTES[m.actionType] || CATEGORY_ROUTES[m.category] || '/dashboard';

import { confirmedDailyMove, DAILY_MOVE_BANTER_EVENT } from '@/lib/ai-team/banter';

export function DailyMovesClient() {
  const router = useRouter();
  const [moves, setMoves] = useState<DailyMove[]>([]);
  const [loading, setLoading] = useState(true);
  const [streak, setStreak] = useState(0);
  const [totalPoints, setTotalPoints] = useState(0);
  const [showConfetti, setShowConfetti] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Intro gate: members see a short "what & why" banner first, and the Today's
  // Moves list only appears once they click Begin (persisted so it shows once).
  const [introSeen, setIntroSeen] = useState(false);
  const [introHydrated, setIntroHydrated] = useState(false);

  // Streak system
  const [canRepairStreak, setCanRepairStreak] = useState(false);
  const [celebrateMilestone, setCelebrateMilestone] = useState<number | null>(null);

  // Daily Moves stay hidden through onboarding and appear only once the checklist is
  // fully complete (stage === JOURNEY_DONE_STAGE), the same moment the Growth Score is revealed.
  // Members outside the setup path (no journey) keep seeing them as before.
  const { journey, loading: accessLoading } = useFeatureAccess();
  const movesUnlocked = !accessLoading && (!journey || journey.stage >= JOURNEY_DONE_STAGE);

  const fetchMoves = useCallback(async () => {
    try {
      const res = await fetch('/api/daily-moves');
      if (res.ok) {
        const data = await res.json();
        setMoves(data?.moves ?? []);
        setStreak(data?.streak ?? 0);
        setTotalPoints(data?.totalPoints ?? 0);
      }
    } catch (err) {
      console.error('Failed to load moves:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchMoves(); }, [fetchMoves]);

  // Check streak status on mount
  useEffect(() => {
    fetch('/api/streak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'check_break' }),
    })
      .then(r => r.json())
      .then(data => {
        if (data.status === 'repairable') setCanRepairStreak(true);
        if (data.status === 'freeze_used') {
          toast.info('🛡️ Streak Freeze activated! Your streak is safe.', { duration: 5000 });
        }
      })
      .catch(() => {});
  }, []);

  // Read the one-time intro flag on the client (SSR-safe).
  useEffect(() => {
    const seen = typeof window !== 'undefined' && localStorage.getItem('daily_moves_intro_seen_v1') === '1';
    setIntroSeen(seen);
    setIntroHydrated(true);
  }, []);

  const beginMoves = () => {
    if (typeof window !== 'undefined') localStorage.setItem('daily_moves_intro_seen_v1', '1');
    setIntroSeen(true);
  };

  // Record a lightweight interaction (do_now / later / not_relevant) for analytics.
  const recordInteraction = useCallback((move: DailyMove, event: 'do_now' | 'later' | 'not_relevant') => {
    return fetch('/api/daily-moves/interact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ moveId: move.id, actionType: move.actionType, event }),
    }).catch(() => {});
  }, []);

  const handleDoNow = (move: DailyMove) => {
    recordInteraction(move, 'do_now');
    router.push(routeForMove(move));
  };

  const handleLater = async (move: DailyMove) => {
    setBusyId(move.id);
    await recordInteraction(move, 'later');
    setMoves((prev) => prev.filter((m) => m.id !== move.id));
    setBusyId(null);
    toast('Snoozed for today — it’ll be back tomorrow.');
  };

  const handleNotRelevant = async (move: DailyMove) => {
    setBusyId(move.id);
    await recordInteraction(move, 'not_relevant');
    setMoves((prev) => prev.filter((m) => m.id !== move.id));
    setBusyId(null);
    toast('Got it — we won’t suggest this one for a while.');
  };

  const completeMove = async (moveId: string) => {
    try {
      const res = await fetch('/api/daily-moves/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moveId }),
      });
      if (res.ok) {
        const data = await res.json();

        if (confirmedDailyMove(data)) window.dispatchEvent(new Event(DAILY_MOVE_BANTER_EVENT));

        // Track first move milestone
        if (moves.filter(m => m.completed).length === 0) {
          fetch('/api/milestones', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ milestone: 'first_move_completed' }),
          }).catch(() => {});
        }

        // Show reward feedback with multiplier and surprise bonus info
        const rewards = data.rewards;
        const newCompletedCount = moves.filter(m => m.completed || m.id === moveId).length;
        if (newCompletedCount === moves.length) {
          setShowConfetti(true);
          toast.success('All moves completed! Amazing work today! 🎉');
          setTimeout(() => setShowConfetti(false), 3000);

          // Check streak milestones
          const newStreak = rewards?.streak || (streak + 1);
          const STREAK_CELEBRATION_MILESTONES = [7, 14, 30, 60, 90, 180, 365];
          if (STREAK_CELEBRATION_MILESTONES.includes(newStreak)) {
            fetch('/api/milestones', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ milestone: `streak_${newStreak}` }),
            }).catch(() => {});
            // Show milestone celebration
            setTimeout(() => setCelebrateMilestone(newStreak), 500);
          }
          // Check if freeze was awarded
          if (data.freezeAwarded) {
            setTimeout(() => showStreakFreezeEarned(), 1500);
          }
        } else if (rewards?.surprise) {
          // Surprise reward
          toast.success(rewards.surprise.message, { duration: 4000 });
        } else if (rewards?.multiplier > 1) {
          // Streak multiplier active
          toast.success(`Move completed! +${rewards.totalPoints} points (${rewards.multiplierLabel}) ✨`, { duration: 3000 });
        } else {
          toast.success('Move completed! +' + (rewards?.totalPoints || moves.find(m => m.id === moveId)?.points || 10) + ' points ✨');
        }
        fetchMoves();
      }
    } catch {
      toast.error('Failed to complete move');
    }
  };

  const openMoves = moves.filter((m) => !m.completed);
  const completedToday = moves.filter((m) => m.completed);
  const allDone = movesUnlocked && !loading && openMoves.length === 0 && moves.length > 0;
  const noMoves = movesUnlocked && !loading && moves.length === 0;

  // Members who already have momentum skip the intro automatically.
  const hasActivity = totalPoints > 0 || streak > 0;
  const showIntro = movesUnlocked && !loading && introHydrated && !introSeen && !hasActivity;
  const showMoves = movesUnlocked && !loading && introHydrated && !showIntro;

  return (
    <div className="space-y-6">
      {/* Celebrate + share: fires a Facebook-first moment when a new win lands */}
      <WinsCelebration />

      {/* Guided first run (full-screen, post-onboarding, shown once) */}
      <FirstRunRouter />

      {/* Streak Milestone Celebration */}
      <AnimatePresence>
        {celebrateMilestone && (
          <StreakMilestoneCelebration
            milestone={celebrateMilestone}
            onDismiss={() => setCelebrateMilestone(null)}
          />
        )}
      </AnimatePresence>

      {/* Confetti Overlay */}
      <AnimatePresence>
        {showConfetti && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center"
          >
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.5, opacity: 0 }}
              className="bg-white dark:bg-card shadow-2xl rounded-2xl p-8 text-center pointer-events-auto"
            >
              <PartyPopper className="w-16 h-16 text-primary mx-auto mb-3" />
              <h2 className="font-display text-2xl font-bold">All Moves Complete!</h2>
              <p className="text-muted-foreground mt-1">You’re building real momentum. See you tomorrow!</p>
              <div className="flex items-center justify-center gap-4 mt-4">
                <div className="text-center">
                  <p className="text-2xl font-bold text-primary">{streak}</p>
                  <p className="text-xs text-muted-foreground">Day Streak</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-green-600">{totalPoints}</p>
                  <p className="text-xs text-muted-foreground">Total Points</p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lets the Home tour skip its Daily Moves step while they are still hidden */}
      {!movesUnlocked && <span hidden data-coach="home-daily-moves-locked" />}

      {/* Intro banner — shown first; the Today's Moves list unlocks on Begin */}
      {showIntro ? (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="bg-gradient-to-r from-primary/5 to-purple-500/5 border-primary/20">
            <CardContent className="pt-5 pb-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-5 h-5 text-primary" aria-hidden />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold">Daily Moves</h2>
                  <p className="text-sm text-muted-foreground mt-1 leading-relaxed max-w-2xl">
                    <span className="font-medium text-foreground">What it is:</span> a short, hand-picked set of
                    high-impact marketing tasks for your practice each day — most take just a few minutes.
                  </p>
                  <p className="text-sm text-muted-foreground mt-2 leading-relaxed max-w-2xl">
                    <span className="font-medium text-foreground">Why it matters:</span> steady small actions are
                    what actually fill a panel. We surface the moves real PMHNPs report working best, so you always
                    know the next right step to grow.
                  </p>
                </div>
              </div>
              <Button className="mt-4 bg-[#23864f] hover:bg-[#1c6d41] text-white" onClick={beginMoves}>
                Begin <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      ) : null}

      {/* Move cards */}
      {showMoves && (
        <div className="space-y-3">
          <div>
            <h2 className="font-display text-lg font-bold">Daily Moves</h2>
            <p className="text-sm text-muted-foreground mt-0.5">A few quick, high-impact tasks picked for your practice each day — small steps that steadily grow your patient panel.</p>
          </div>

          {(openMoves.length > 0 || completedToday.length > 0) && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                <h3 className="font-display text-base font-bold">Today’s Moves</h3>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><span className="font-semibold text-primary">{streak}</span> day streak</span>
                <span className="flex items-center gap-1"><span className="font-semibold text-green-600">{totalPoints}</span> pts</span>
              </div>
            </div>
          )}

          <AnimatePresence initial={false}>
            {openMoves.map((move) => (
              <motion.div
                key={move.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0, marginTop: 0, overflow: 'hidden' }}
                transition={{ duration: 0.2 }}
              >
                <Card className="border-border/70 hover:border-primary/40 transition-colors">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => completeMove(move.id)}
                        className="mt-0.5 flex-shrink-0 text-muted-foreground hover:text-primary transition-colors"
                        aria-label="Mark done"
                        title="Mark done"
                      >
                        <Circle className="w-6 h-6" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-semibold text-sm leading-snug">{move.title}</h4>
                          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                            <Clock className="w-3 h-3" /> {move.duration}
                          </span>
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">+{move.points} pts</span>
                        </div>
                        {move.description && (
                          <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{move.description}</p>
                        )}
                        {move.whyItAppears && (
                          <p className="mt-1.5 flex items-start gap-1.5 text-xs text-muted-foreground/90">
                            <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-primary/70" />
                            <span><span className="font-medium">Why this appears:</span> {move.whyItAppears}</span>
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <Button size="sm" className="h-8" onClick={() => handleDoNow(move)}>
                            Do now <ArrowRight className="w-3.5 h-3.5 ml-1" />
                          </Button>
                          <Button size="sm" variant="ghost" className="h-8 text-muted-foreground" disabled={busyId === move.id} onClick={() => handleLater(move)}>
                            Later
                          </Button>
                          <Button size="sm" variant="ghost" className="h-8 text-muted-foreground" disabled={busyId === move.id} onClick={() => handleNotRelevant(move)}>
                            Not relevant
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Completed today */}
          {completedToday.map((move) => (
            <Card key={move.id} className="border-green-200 bg-green-50/50 dark:bg-green-950/10 dark:border-green-900/40">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 flex-shrink-0 text-green-600" />
                  <div className="min-w-0 flex-1">
                    <h4 className="font-semibold text-sm leading-snug text-muted-foreground line-through">{move.title}</h4>
                  </div>
                  <span className="flex items-center gap-1 text-xs font-medium text-green-600"><Check className="w-3.5 h-3.5" /> Done</span>
                </div>
              </CardContent>
            </Card>
          ))}

          {/* Caught-up / all-done state (honest: only when there is genuinely nothing left) */}
          {(allDone || noMoves) && (
            <Card className="border-dashed border-[#46b486]/40 bg-[#eef8f3]">
              <CardContent className="p-6 text-center">
                <CheckCircle2 className="w-10 h-10 mx-auto text-[#2c7d5b]" />
                <h3 className="font-display text-base font-bold mt-2 text-[#0f2f22]">You’re all set for today</h3>
                <p className="text-sm text-[#24684c] mt-1">
                  {allDone
                    ? 'Every move for today is done. Nice momentum — come back tomorrow for the next few.'
                    : 'No moves to show right now. Check back tomorrow for your next few suggestions.'}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
