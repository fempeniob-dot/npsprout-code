'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Rocket, ArrowRight, CheckCircle2, Users, Globe, Sparkles, Target,
  UserPlus, Wand2, X, ShieldCheck, Clock, Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { journeyCurrentStep } from '@/lib/journey';

interface GoalPlan {
  id: string;
  eyebrow: string;
  title: string;
  systemDoes: string;
  forecast: string;
  time: string;
  icon: any;
  accent: string;
  href: string;
  ctaLabel: string;
}

// Each goal routes to the ONE highest-impact "easy button" for that goal.
// #easy-start highlights the one-click card once the page loads.
const GOAL_PLANS: Record<string, GoalPlan> = {
  visibility: {
    id: 'visibility',
    eyebrow: 'Your fastest win',
    title: 'Optimize your Psychology Today profile',
    systemDoes: 'We’ll write your patient-focused bio, pick your best headline, choose your 3 strongest ZIP codes and top specialties — all in one click. You just approve and paste.',
    forecast: 'Profiles this complete typically see 2–3× more inquiries.',
    time: 'About 3 minutes',
    icon: Globe,
    accent: 'from-violet-500/15 to-violet-500/10',
    href: '/psych-today#easy-start',
    ctaLabel: 'Optimize my profile',
  },
  referrals: {
    id: 'referrals',
    eyebrow: 'Your fastest win',
    title: 'Build your referral network',
    systemDoes: 'Discover best-fit local therapists, PCPs and specialists near you, add them to your pipeline, then reach out by email or handwritten mail.',
    forecast: 'NPs who add a few referral partners early see referrals within 60 days.',
    time: 'About 4 minutes',
    icon: UserPlus,
    accent: 'from-violet-500/15 to-emerald-500/10',
    href: '/referrals?tab=discover',
    ctaLabel: 'Discover partners',
  },
  brand: {
    id: 'brand',
    eyebrow: 'Your fastest win',
    title: 'Make your practice website',
    systemDoes: 'Pick a look and answer a few short questions. Webster makes the first draft, and nothing goes live until you say so.',
    forecast: 'A live, findable site turns local searches into booked consultations.',
    time: 'About 5 minutes',
    icon: Wand2,
    accent: 'from-primary/15 to-violet-500/10',
    href: '/my-website',
    ctaLabel: 'Open My Website',
  },
  patients: {
    id: 'patients',
    eyebrow: 'Your fastest win',
    title: 'Start with today’s highest-impact move',
    systemDoes: 'We’ll show your results at a glance and hand you the single best marketing action for today — a small, proven step that fills your panel over time.',
    forecast: 'Consistent daily moves are the #1 driver of steady patient volume.',
    time: 'About 2 minutes',
    icon: Target,
    accent: 'from-primary/15 to-purple-500/10',
    href: '/dashboard',
    ctaLabel: 'Show my first move',
  },
};

export function FirstRunRouter() {
  const { data: session } = useSession() || {};
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [checking, setChecking] = useState(true);
  const [goal, setGoal] = useState('patients');
  const [firstName, setFirstName] = useState('');
  const [navigating, setNavigating] = useState(false);

  const { journey } = useFeatureAccess();
  const step = journey ? journeyCurrentStep(journey.stage) : null;
  const plan = step ? {
    ...GOAL_PLANS.patients, id: `setup-${step.stage}`, eyebrow: `Step ${step.stage} of 4`,
    title: step.title, systemDoes: step.detail, forecast: 'Complete this step to unlock the next tool in your setup path.',
    time: 'Go at your own pace', href: step.href, ctaLabel: step.cta,
  } : GOAL_PLANS[goal] || GOAL_PLANS.patients;

  const checkEligibility = useCallback(async () => {
    try {
      if (typeof window !== 'undefined' && localStorage.getItem('first_run_complete')) {
        setChecking(false);
        return;
      }
      const profileRes = await fetch('/api/profile');
      if (profileRes.ok) {
        const p = await profileRes.json();
        if (p?.preferredGoal) setGoal(p.preferredGoal);
        const nm = (p?.providerName || p?.practiceName || '').trim();
        if (nm) setFirstName(nm.split(' ')[0]);
      }
      const res = await fetch('/api/milestones');
      if (res.ok) {
        const data = await res.json();
        const milestones = data?.milestones || [];
        const hasOnboarding = milestones.find((x: any) => x.id === 'onboarding_complete' && x.achieved);
        const hasFirstRun = milestones.find((x: any) => x.id === 'first_session_guide_complete' && x.achieved);
        const localDismissed = typeof window !== 'undefined' && localStorage.getItem('first_session_dismissed');
        if (hasOnboarding && !hasFirstRun && !localDismissed) {
          setVisible(true);
        }
      }
    } catch {
      // fail silently — never block the dashboard
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (session) checkEligibility();
    else setChecking(false);
  }, [session, checkEligibility]);

  const markComplete = () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('first_run_complete', 'true');
      localStorage.setItem('first_session_dismissed', 'true');
    }
    fetch('/api/milestones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ milestone: 'first_session_guide_complete' }),
    }).catch(() => {});
  };

  const handleStart = () => {
    setNavigating(true);
    markComplete();
    router.push(plan.href);
  };

  const handleSkip = () => {
    markComplete();
    setVisible(false);
  };

  if (checking || !visible) return null;

  const PlanIcon = plan.icon;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[60] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 sm:p-6 overflow-y-auto"
        role="dialog"
        data-coach-blocker="first-run"
        aria-modal="true"
      >
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', damping: 22, stiffness: 240 }}
          className="relative w-full max-w-lg my-auto rounded-2xl border bg-card shadow-2xl overflow-hidden"
        >
          {/* Close / skip */}
          <button
            onClick={handleSkip}
            className="absolute top-3 right-3 z-10 p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-label="Skip for now"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header band */}
          <div className="px-6 pt-7 pb-5 text-center" style={{ background: 'linear-gradient(135deg, #23864f 0%, #1c6d41 100%)' }}>
            <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center mx-auto mb-3">
              <Rocket className="w-6 h-6 text-white" />
            </div>
            <h2 className="text-white text-xl sm:text-2xl font-bold leading-tight">
              {firstName ? `Welcome, ${firstName}!` : 'Welcome!'} Let’s get your first win.
            </h2>
            <p className="text-white/80 text-sm mt-1.5">
              One guided step, based on the goal you chose. The system does the heavy lifting.
            </p>
          </div>

          {/* Recommended action */}
          <div className="p-6">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary mb-2">{plan.eyebrow}</p>
            <div className={`rounded-xl bg-gradient-to-br ${plan.accent} border border-primary/10 p-4`}>
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-white dark:bg-card shadow-sm flex items-center justify-center flex-shrink-0">
                  <PlanIcon className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-base leading-snug">{plan.title}</h3>
                  <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">{plan.systemDoes}</p>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-primary/10 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                  <Target className="w-3.5 h-3.5" /> {plan.forecast}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="w-3.5 h-3.5" /> {plan.time}
                </span>
              </div>
            </div>

            {/* Primary CTA */}
            <Button
              onClick={handleStart}
              disabled={navigating}
              className="w-full mt-5 h-12 text-base gap-2 shadow-md"
            >
              {navigating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Get my first win
              {!navigating && <ArrowRight className="w-4 h-4" />}
            </Button>

            {/* Reassurance + skip */}
            <div className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <span>Every tool stays available in the sidebar — nothing is hidden. You can explore the rest whenever you like.</span>
            </div>
            <button
              onClick={handleSkip}
              className="w-full mt-3 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              I’ll explore on my own
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
