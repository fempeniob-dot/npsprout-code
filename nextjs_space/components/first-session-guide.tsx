'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  Target, Users, FileText, Sparkles, ArrowRight, CheckCircle2,
  Rocket, Globe, Star, UserPlus, X, PartyPopper, Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import Link from 'next/link';

interface GoalAction {
  id: string;
  title: string;
  description: string;
  icon: any;
  color: string;
  bg: string;
  href: string;
  ctaLabel: string;
  benefit: string;
}

const GOAL_ACTIONS: Record<string, GoalAction> = {
  referrals: {
    id: 'referrals',
    title: 'Add Your First Referral Contact',
    description: 'Start building your referral pipeline by adding a therapist, PCP, or specialist you\'d like to connect with.',
    icon: UserPlus,
    color: 'text-blue-600',
    bg: 'from-blue-500/10 to-cyan-500/10',
    href: '/referrals',
    ctaLabel: 'Open Referral Builder',
    benefit: 'PMHNPs who add 3 contacts in their first week see referrals within 60 days',
  },
  visibility: {
    id: 'visibility',
    title: 'Generate Your First Google Post',
    description: 'Create a Google Business Profile post that puts your practice in front of local patients searching for help.',
    icon: Globe,
    color: 'text-green-600',
    bg: 'from-green-500/10 to-emerald-500/10',
    href: '/gbp-posts',
    ctaLabel: 'Create GBP Post',
    benefit: 'Practices that post weekly see 3x more profile views',
  },
  patients: {
    id: 'patients',
    title: 'Optimize Your Psychology Today Headline',
    description: 'Your PT headline is what patients see first. Leading with conditions you treat dramatically improves click-through.',
    icon: Star,
    color: 'text-amber-600',
    bg: 'from-amber-500/10 to-orange-500/10',
    href: '/psych-today',
    ctaLabel: 'Open PT Optimizer',
    benefit: 'Condition-first headlines get 2.4x more clicks than credential-first ones',
  },
  brand: {
    id: 'brand',
    title: 'Generate Your Professional Bio',
    description: 'Create a compelling bio that speaks to patients, not credentials committees. Your practice info is already loaded.',
    icon: Sparkles,
    color: 'text-purple-600',
    bg: 'from-purple-500/10 to-violet-500/10',
    href: '/bio-generator',
    ctaLabel: 'Generate Bio',
    benefit: 'AI-generated bios convert 40% better than self-written ones',
  },
};

export function FirstSessionGuide() {
  const { data: session } = useSession() || {};
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [step, setStep] = useState(0); // 0 = welcome, 1 = action, 2 = celebration
  const [checking, setChecking] = useState(true);
  const [preferredGoal, setPreferredGoal] = useState('referrals');

  const action = GOAL_ACTIONS[preferredGoal] || GOAL_ACTIONS.referrals;

  // Check if user should see the first-session guide
  const checkEligibility = useCallback(async () => {
    try {
      // Fetch preferredGoal from profile API (not in session token)
      const profileRes = await fetch('/api/profile');
      if (profileRes.ok) {
        const profileData = await profileRes.json();
        if (profileData?.preferredGoal) {
          setPreferredGoal(profileData.preferredGoal);
        }
      }

      const res = await fetch('/api/milestones');
      if (!res.ok) return;
      const data = await res.json();
      const milestones = data?.milestones || [];
      const hasOnboarding = milestones.find((m: any) => m.id === 'onboarding_complete' && m.achieved);
      const hasFirstSession = milestones.find((m: any) => m.id === 'first_session_guide_complete' && m.achieved);
      // Show guide if onboarding is done but first session guide hasn't been completed
      if (hasOnboarding && !hasFirstSession) {
        // Also check localStorage as a quick dismiss mechanism
        const localDismissed = typeof window !== 'undefined' && localStorage.getItem('first_session_dismissed');
        if (!localDismissed) {
          setVisible(true);
        }
      }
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

  const handleDismiss = () => {
    setDismissed(true);
    setVisible(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('first_session_dismissed', 'true');
    }
  };

  const handleStartAction = async () => {
    // Record milestone and navigate
    try {
      await fetch('/api/milestones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ milestone: 'first_session_guide_complete' }),
      }).catch(() => {});
    } catch {}
    if (typeof window !== 'undefined') {
      localStorage.setItem('first_session_dismissed', 'true');
    }
    setStep(2);
  };

  const handleSkip = () => {
    handleDismiss();
    toast('No worries! You can always explore from the sidebar.', { icon: '👋' });
  };

  if (checking || !visible || dismissed) return null;

  const ActionIcon = action.icon;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className="mb-6"
      >
        <Card className="overflow-hidden border-2 border-primary/20 shadow-lg">
          <div className={`bg-gradient-to-r ${action.bg} p-1`} />
          <CardContent className="pt-5 pb-5">
            <AnimatePresence mode="wait">
              {step === 0 && (
                <motion.div key="welcome" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                        <Rocket className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-bold text-base">Your First 5 Minutes</h3>
                        <p className="text-xs text-muted-foreground">One guided action based on your goal — takes under 2 minutes</p>
                      </div>
                    </div>
                    <button onClick={handleSkip} className="text-muted-foreground hover:text-foreground transition-colors p-1">
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className={`flex items-start gap-3 p-4 rounded-xl bg-gradient-to-r ${action.bg} border border-primary/10 mt-2`}>
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-white dark:bg-card shadow-sm flex-shrink-0`}>
                      <ActionIcon className={`w-5 h-5 ${action.color}`} />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-sm">{action.title}</p>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{action.description}</p>
                      <p className="text-[11px] text-primary font-medium mt-2 flex items-center gap-1">
                        <Target className="w-3 h-3" /> {action.benefit}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-4">
                    <button onClick={handleSkip} className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                      I'll explore on my own
                    </button>
                    <Button onClick={() => setStep(1)} className="gap-1.5 shadow-md">
                      Let's Do It <ArrowRight className="w-4 h-4" />
                    </Button>
                  </div>
                </motion.div>
              )}

              {step === 1 && (
                <motion.div key="action" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="flex items-center gap-1.5">
                      <div className="w-6 h-6 rounded-full bg-green-100 dark:bg-green-950/30 flex items-center justify-center">
                        <CheckCircle2 className="w-4 h-4 text-green-600" />
                      </div>
                      <span className="text-xs text-green-700 dark:text-green-400 font-medium">Goal confirmed</span>
                    </div>
                    <div className="h-px flex-1 bg-border" />
                    <div className="flex items-center gap-1.5">
                      <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center">
                        <ActionIcon className="w-3.5 h-3.5 text-primary" />
                      </div>
                      <span className="text-xs font-medium text-primary">Take action</span>
                    </div>
                    <div className="h-px flex-1 bg-border" />
                    <div className="flex items-center gap-1.5 opacity-40">
                      <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center">
                        <PartyPopper className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-xs">Celebrate</span>
                    </div>
                  </div>

                  <div className={`p-4 rounded-xl bg-gradient-to-r ${action.bg} border border-primary/10`}>
                    <p className="font-semibold text-sm mb-1">{action.title}</p>
                    <p className="text-xs text-muted-foreground">{action.description}</p>
                  </div>

                  <div className="flex items-center justify-between mt-4">
                    <Button variant="ghost" size="sm" onClick={() => setStep(0)}>Back</Button>
                    <Link href={action.href} onClick={handleStartAction}>
                      <Button className="gap-1.5 shadow-md">
                        {action.ctaLabel} <ArrowRight className="w-4 h-4" />
                      </Button>
                    </Link>
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div key="celebrate" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                  <div className="text-center py-2">
                    <div className="w-14 h-14 rounded-2xl bg-green-100 dark:bg-green-950/30 flex items-center justify-center mx-auto mb-3">
                      <PartyPopper className="w-7 h-7 text-green-600" />
                    </div>
                    <h3 className="font-bold text-lg">You're on your way! 🎉</h3>
                    <p className="text-sm text-muted-foreground mt-1">You're headed to {action.ctaLabel.replace('Open ', '').replace('Generate ', '').replace('Create ', '')}. We'll be here when you get back.</p>
                    <p className="text-xs text-muted-foreground mt-3">The guide will close automatically.</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </CardContent>
        </Card>
      </motion.div>
    </AnimatePresence>
  );
}
