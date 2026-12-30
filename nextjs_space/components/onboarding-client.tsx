'use client';

import { useState, useEffect, useCallback, useRef, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PhoneInput } from '@/components/phone-input';
import { phoneValidationError } from '@/lib/phone-validation';
import { ProfileLocationFields, StateMultiSelect } from '@/components/address-cascade';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import {
  Brain, ArrowRight, ArrowLeft, Building2, MapPin, Stethoscope, Sparkles,
  CheckCircle2, Shield, Users, Target, Star, Globe, Zap, Info, Lightbulb,
  PartyPopper, Clock, Award, TrendingUp, FileText, Flame, BookOpen, GraduationCap,
  Loader2, Copy, RotateCw, Wand2, Mail, ListChecks, ChevronDown, ChevronUp
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { useFeatureAccess, refreshJourney } from '@/hooks/use-feature-access';
import { practiceInformationComplete } from '@/lib/journey';
import { markPreviewOnboarded } from '@/components/actor-preview';
import { BrandMark } from '@/components/brand-logo';
import { PrefilledAnswer } from '@/components/prefilled-answer';
import { InsuranceChoices } from '@/components/insurance-choices';
import { insuranceAnswered } from '@/lib/insurance-options';
import { AGE_GROUP_OPTIONS, POPULATION_OPTIONS, SPECIALTY_OPTIONS, optionsWithSaved, EMPTY_ONBOARDING, prefillOnboarding, deliveryFromModel, hasAnswer, sameAnswer, type OnboardingForm } from '@/lib/practice-answer-options';

// Shared with Practice Information and the Practice Interview Agent (lib/practice-answer-options.ts).
const SPECIALTIES = SPECIALTY_OPTIONS;

const CHALLENGES = [
  { id: 'referrals', label: 'Find referral sources in my area', icon: Users, desc: 'Build a network of therapists, PCPs, and specialists who send patients your way.', feature: 'Referral Builder' },
  { id: 'visibility', label: 'Increase my online visibility', icon: Globe, desc: 'Optimize Psychology Today, Google Business, and community groups.', feature: 'Get Found on Google' },
  { id: 'patients', label: 'Get more patients faster', icon: Target, desc: 'Fill your panel with proven, low-effort daily marketing actions.', feature: 'Daily Moves' },
  { id: 'brand', label: 'Establish my professional brand', icon: Star, desc: 'AI-generated bios, practice website, and polished outreach materials.', feature: 'AI Bio Generator' },
];

// Booking link for the done-for-you concierge build with a Client Success Manager.
// CONCIERGE_BOOKING_URL is the public short link (fallback "open in new tab" / copy).
// CONCIERGE_BOOKING_EMBED_URL is the iframe-embeddable appointment schedule (gv=true, no X-Frame-Options)
// so the user can book without leaving the app.
const CONCIERGE_BOOKING_URL = 'https://calendar.app.google/2C6CmSNMgJxqVCWVA';
const CONCIERGE_BOOKING_EMBED_URL = 'https://calendar.google.com/calendar/appointments/schedules/AcZssZ2dodl64Te2vV8jaxZPTL6W_CwoA9jZZ1cXVX6msedDBZm3uEQ69Fh8rV1gBqr4O4KRS8N3V94V?gv=true';

// Focused release: one build-it-yourself website track, plus a done-for-you option.
const FOCUSED_TRACKS = [
  { id: 'website', label: 'Build my practice website', icon: Globe, desc: 'Webster drafts it from these answers. You change it by telling Webster what you want, and you decide when it goes live.', feature: 'My Website' },
  { id: 'website-concierge', label: 'We build it for you — free', icon: Sparkles, desc: 'Book a quick call with our Client Success Manager and we’ll build your website for you, at no cost.', feature: 'Done-For-You Website' },
];

// Static claim checklist shown when the user doesn't have a Google Business Profile yet
const GBP_CLAIM_STEPS = [
  'Go to google.com/business and sign in with your practice email',
  'Search for your practice name — claim it if it appears, or click “Add your business”',
  'Choose “Mental health service” or “Psychiatric nurse practitioner” as your category',
  'Paste in the profile description we drafted above',
  'Verify by postcard, phone, or email — then your profile goes live on Google Maps',
];

// Educational tooltips - "Why We Ask" context
const WHY_WE_ASK = {
  practiceType: 'We tailor your daily moves based on your stage. \"Just Starting Out\" gets more foundational tasks like setting up profiles, while established practices focus on relationship-building.',
  zipCode: 'Your ZIP code powers our market intelligence—we analyze competitor density, demographics, and find nearby referral sources. This is the foundation of your personalized marketing plan.',
  states: 'Multi-state licensing affects your telehealth marketing strategy. We’ll help you optimize your Psychology Today presence across all states you serve.',
  insurances: 'Knowing your panels helps us match you with referral sources who need providers accepting those same plans. It’s one of the strongest referral alignment signals.',
  specialties: 'Your specialties drive everything—your AI-generated bio, your referral outreach messaging, and which community groups we recommend you join.',
  populations: 'Population focus affects how we craft your outreach. A PMHNP specializing in adolescents connects with different referral sources than one focusing on veterans.',
};

function WhyTooltip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={(e) => { e.preventDefault(); setOpen(!open); }}
        className="ml-1.5 text-muted-foreground hover:text-primary transition-colors"
        aria-label="Why we ask this"
      >
        <Info className="w-3.5 h-3.5" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }}
            className="absolute left-0 top-6 z-50 w-64 p-3 rounded-lg bg-white border border-gray-200 shadow-lg"
          >
            <p className="text-[11px] text-gray-700 leading-relaxed flex items-start gap-1.5">
              <Lightbulb className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
              {text}
            </p>
            <button onClick={() => setOpen(false)} className="text-[10px] text-primary mt-1.5 font-medium">Got it</button>
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
}

const ONBOARDING_STORAGE_KEY = 'onboarding_progress';

function loadSavedProgress(key: string) {
  if (typeof window === 'undefined') return null;
  try {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
  } catch {}
  return null;
}

export function OnboardingClient() {
  const router = useRouter();
  const { data: session, update: updateSession } = useSession() || {};
  const isAcademy = (session?.user as any)?.signupSource === 'academy';
  const isWebsite = (session?.user as any)?.signupSource === 'website';
  const isReferralIntent = (session?.user as any)?.signupSource === 'referrals';
  // Focused release mode (Website + Referral Network + Academy live): the goal step
  // becomes a two-track fork. Defaults to focused until the flag loads.
  const { access, journey } = useFeatureAccess();
  const focused = access ? access.mvpMode === 'focused' : true;
  const directBuild = focused && !isAcademy && ((session?.user as any)?.plan ?? 'free') === 'free';
  const goalOptions = focused ? (directBuild ? FOCUSED_TRACKS.filter(track => track.id === 'website') : FOCUSED_TRACKS) : CHALLENGES;

  const [step, setStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [form, setForm] = useState<OnboardingForm>(EMPTY_ONBOARDING);
  const [prefilled, setPrefilled] = useState<Partial<OnboardingForm>>({});
  const savedDeliveryModes = useRef<string[]>([]);
  const prefillLabel = (field: keyof OnboardingForm) => hasAnswer(prefilled[field]) && sameAnswer(prefilled[field], form[field]) ? (field === 'fullName' ? 'From your account' : 'Saved answer') : undefined;
  const progressKey = session?.user?.id ? `${ONBOARDING_STORAGE_KEY}:${session.user.id}:${(session.user as any).previewActor || 'self'}` : '';
  // Referral-network landing signups arrive with the referrals track pre-selected.
  useEffect(() => {
    if (isReferralIntent) setForm(f => (f.preferredGoal ? f : { ...f, preferredGoal: 'referrals' }));
  }, [isReferralIntent]);
  // Welcome / greeting name sourced from the original signup.
  const signupFullName = ((session?.user as any)?.name as string | undefined)?.trim() || '';
  const signupFirstName = (((session?.user as any)?.firstName as string | undefined)?.trim())
    || (signupFullName ? signupFullName.split(/\s+/)[0] : '');
  const [restored, setRestored] = useState(false);
  const restoredScope = useRef('');
  const finishCommitted = useRef(false);
  const [bookingBlocked, setBookingBlocked] = useState(false);

  // Embedded previews and strict browsers can block new tabs; keep the link reachable.
  const openConciergeBooking = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    setBookingBlocked(false);
    try {
      const bookingWindow = window.open(CONCIERGE_BOOKING_URL, '_blank');
      if (bookingWindow) {
        bookingWindow.opener = null;
        return;
      }
    } catch (error) {
      console.error('Booking link could not open in a new tab:', error);
    }
    console.error('Booking link was blocked from opening in a new tab.');
    setBookingBlocked(true);
  };

  const copyConciergeBookingUrl = async () => {
    try {
      await navigator.clipboard.writeText(CONCIERGE_BOOKING_URL);
      toast.success('Booking link copied');
    } catch (error) {
      console.error('Booking link could not be copied:', error);
      toast.error('Select the booking link above and copy it.');
    }
  };

  // Load saved answers before enabling the form, so a late response cannot
  // overwrite manual edits. Drafts are scoped to this member and preview mode.
  const [prefillError, setPrefillError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  useEffect(() => {
    if (!progressKey || restoredScope.current === progressKey) return;
    let active = true;
    setRestored(false);
    setPrefillError(false);
    (async () => {
      try {
        const res = await fetch('/api/practice-assets');
        if (!res.ok) throw new Error('Could not load saved answers');
        const data = await res.json();
        if (!active) return;
        const saved = loadSavedProgress(progressKey);
        const base = prefillOnboarding(data, signupFullName);
        const labels: Partial<OnboardingForm> = { ...base };
        if (!data.hasPracticeProfile || !data.practiceType) delete labels.practiceType;
        if (!data.deliveryModes?.length) delete labels.telehealth;
        setPrefilled(labels);
        savedDeliveryModes.current = data.deliveryModes || [];
        setForm(prev => ({ ...prefillOnboarding(data, signupFullName, saved?.form), preferredGoal: saved?.form?.preferredGoal || prev.preferredGoal }));
        setStep(saved?.step || 0);
        setCompletedSteps(saved?.completedSteps || []);
        restoredScope.current = progressKey;
        setRestored(true);
      } catch (error) {
        console.error('Onboarding prefill failed:', error);
        if (active) setPrefillError(true);
      }
    })();
    return () => { active = false; };
  }, [progressKey, signupFullName, loadAttempt]);
  const [instantWin, setInstantWin] = useState<string | null>(null);
  const [instantWinLoading, setInstantWinLoading] = useState(false);
  const [instantWinCopied, setInstantWinCopied] = useState(false);
  const [instantWinType, setInstantWinType] = useState('');
  // Adaptive Step 5 state — goal-specific first win
  const [prospects, setProspects] = useState<any[]>([]);
  const [prospectCount, setProspectCount] = useState(0);
  const [prospectsLoading, setProspectsLoading] = useState(false);
  const [previewMoves, setPreviewMoves] = useState<any[]>([]);
  const [movesLoading, setMovesLoading] = useState(false);
  const [hasGbp, setHasGbp] = useState<boolean | null>(null);
  const [showEmailDraft, setShowEmailDraft] = useState(false);
  // Guards the final submit: disables every finish button and shows a spinner so a
  // slow save never looks frozen and can't be double-submitted.
  const [finishing, setFinishing] = useState(false);

  // Persist progress to localStorage on every change (only after initial restore)
  useEffect(() => {
    if (typeof window === 'undefined' || !restored || finishCommitted.current || restoredScope.current !== progressKey) return;
    try {
      if (progressKey) localStorage.setItem(progressKey, JSON.stringify({ step, completedSteps, form }));
    } catch {}
  }, [step, completedSteps, form, restored, progressKey]);

  const steps = isAcademy ? [
    { title: 'What to Expect', icon: Brain },
    { title: 'Practice Info', icon: Building2 },
    { title: 'Your Specialties', icon: Stethoscope },
    { title: 'Your Learning Path', icon: Sparkles },
  ] : isWebsite ? [
    { title: 'What to Expect', icon: Brain },
    { title: 'Practice Info', icon: Building2 },
    { title: 'Your Specialties', icon: Stethoscope },
  ] : [
    { title: 'What to Expect', icon: Brain },
    { title: 'Practice Info', icon: Building2 },
    { title: 'Your Specialties', icon: Stethoscope },
    { title: 'Your Challenge', icon: Target },
    { title: 'Your Personalized Plan', icon: Sparkles },
  ];

  // Website-first order for direct signups in the focused release: intro → how the
  // site gets built (DIY or done-for-you) → practice info → specialties → build.
  // Internal step numbers stay the same; only the order and labels change.
  const websiteFirst = focused && !isAcademy && !isWebsite;
  useEffect(() => {
    if (!restored || !directBuild) return;
    setForm(current => current.preferredGoal === 'website' ? current : { ...current, preferredGoal: 'website' });
    if (step === 3 && !isWebsite) setStep(1);
  }, [restored, directBuild, step, isWebsite]);
  const displayOrder = websiteFirst ? (directBuild ? [0, 1, 2, 4] : [0, 3, 1, 2, 4]) : steps.map((_, i) => i);
  const displaySteps = websiteFirst ? [
    { title: 'What to Expect', icon: Brain },
    ...(!directBuild ? [{ title: 'Your Website', icon: Globe }] : []),
    { title: 'Practice Info', icon: Building2 },
    { title: 'Your Specialties', icon: Stethoscope },
    { title: 'Build Your Website', icon: Sparkles },
  ] : steps;
  const displayPos = Math.max(0, displayOrder.indexOf(step));
  const websiteTrackChosen = goalOptions.some(g => g.id === form.preferredGoal);

  const toggleArrayItem = (field: 'specialties' | 'ageGroups' | 'populations' | 'insurances', item: string) => {
    setForm(prev => {
      const arr = prev[field];
      return { ...prev, [field]: arr.includes(item) ? arr.filter(i => i !== item) : [...arr, item] };
    });
  };

  const advanceStep = (nextStep: number) => {
    if (step === 1 && phoneValidationError(form.phone)) {
      toast.error(phoneValidationError(form.phone));
      document.getElementById('onboarding-phone')?.focus();
      return;
    }
    if (!completedSteps.includes(step)) {
      setCompletedSteps(prev => [...prev, step]);
    }
    setStep(nextStep);
    // Auto-trigger the goal-specific first win when entering Step 4
    if (nextStep === 4 && !isAcademy) {
      const goal = form.preferredGoal;
      if (goal === 'referrals') {
        if (!instantWin && !instantWinLoading) generateInstantWin();
        if (prospects.length === 0 && !prospectsLoading) discoverProspects();
      } else if (goal === 'patients') {
        if (previewMoves.length === 0 && !movesLoading && !instantWin && !instantWinLoading) fetchPreviewMoves();
      } else if (goal === 'visibility') {
        // Wait for the Google Business Profile micro-question before generating
      } else if (goal === 'website' || goal === 'website-concierge') {
        // Website tracks: the builder drafts the site (or we build it for them), nothing to pre-generate
      } else if (!instantWin && !instantWinLoading) {
        generateInstantWin();
      }
    }
  };

  const GOAL_TO_TYPE: Record<string, string> = {
    referrals: 'Referral Introduction Email',
    visibility: 'Google Business Post',
    patients: 'Patient-Attracting Headlines',
    brand: 'Professional Bio',
  };

  const generateInstantWin = async (gbpAnswer?: boolean) => {
    setInstantWinLoading(true);
    setInstantWin(null);
    setInstantWinCopied(false);
    const effectiveGbp = typeof gbpAnswer === 'boolean' ? gbpAnswer : hasGbp;
    setInstantWinType(
      form.preferredGoal === 'visibility' && effectiveGbp === false
        ? 'Google Business Profile Description'
        : (GOAL_TO_TYPE[form.preferredGoal] || 'Your First Deliverable')
    );
    try {
      const res = await fetch('/api/ai-automate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'instant_win',
          goal: form.preferredGoal,
          practiceName: form.practiceName,
          specialties: form.specialties,
          hasGbp: typeof effectiveGbp === 'boolean' ? effectiveGbp : undefined,
        }),
      });
      if (!res.ok) throw new Error('Generation failed');
      const data = await res.json();
      setInstantWin(data.result || '');
      if (data.type) setInstantWinType(data.type);
    } catch {
      setInstantWin(null);
    } finally {
      setInstantWinLoading(false);
    }
  };

  // Live NPI prospect discovery during onboarding (referrals goal)
  const discoverProspects = async () => {
    const states = form.states?.split(',')?.map((s: string) => s?.trim())?.filter(Boolean) ?? [];
    if (!form.zipCode && states.length === 0) { setProspects([]); return; }
    setProspectsLoading(true);
    try {
      const res = await fetch('/api/referral-contacts/discover-npi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zipCode: form.zipCode, states }),
      });
      if (!res.ok) throw new Error('Discovery failed');
      const data = await res.json();
      const found = data?.providers || [];
      setProspectCount(found.length);
      setProspects(found.slice(0, 3));
    } catch {
      setProspects([]);
      setProspectCount(0);
    } finally {
      setProspectsLoading(false);
    }
  };

  // Preview the user's first 3 daily moves (patients goal)
  const fetchPreviewMoves = async () => {
    setMovesLoading(true);
    try {
      const res = await fetch('/api/daily-moves?goal=patients');
      if (!res.ok) throw new Error('Moves failed');
      const data = await res.json();
      const moves = (data?.moves || []).slice(0, 3);
      if (moves.length === 0) throw new Error('No moves');
      setPreviewMoves(moves);
    } catch {
      setPreviewMoves([]);
      // Fallback: generate patient-attracting headlines instead
      generateInstantWin();
    } finally {
      setMovesLoading(false);
    }
  };

  const copyInstantWin = () => {
    if (instantWin) {
      navigator.clipboard.writeText(instantWin);
      setInstantWinCopied(true);
      toast.success('Copied to clipboard!');
      setTimeout(() => setInstantWinCopied(false), 2000);
    }
  };

  const handleFinish = async () => {
    if (finishing) return;
    const phoneError = phoneValidationError(form.phone);
    if (phoneError) { toast.error(phoneError); setStep(1); return; }
    const routeMap: Record<string, string> = {
      referrals: '/referrals', visibility: '/get-found-on-google', patients: '/dashboard', brand: '/bio-generator', website: '/my-website', 'website-concierge': '/dashboard',
    };
    // Hand the drafted bio to the Bio Generator so the user can refine it there
    if (!isAcademy && !isWebsite && form.preferredGoal === 'brand' && instantWin && typeof window !== 'undefined') {
      try { localStorage.setItem('onboarding_bio_draft', instantWin); } catch {}
    }
    // The adaptive Step 5 already delivered the user's first win, so the
    // dashboard's "Let's get your first win" modal would be redundant. Mark it
    // done for the direct 5-step flow (Academy/Website flows keep their own guide).
    if (!isAcademy && !isWebsite && typeof window !== 'undefined') {
      try {
        localStorage.setItem('first_run_complete', 'true');
        localStorage.setItem('first_session_dismissed', 'true');
      } catch {}
      fetch('/api/milestones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ milestone: 'first_session_guide_complete' }),
      }).catch(() => {});
    }
    // Academy users go straight to the Academy; website-intent users land in the builder
    let destination = isAcademy ? '/learning' : isWebsite ? '/my-website' : (routeMap[form.preferredGoal] || '/dashboard');
    setFinishing(true);
    try {
      const profileResponse = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(form.fullName?.trim() ? { name: form.fullName.trim() } : {}),
          practiceName: form.practiceName, practiceType: form.practiceType,
          specialties: form.specialties,
          ageGroups: form.ageGroups, populations: form.populations,
          deliveryModes: deliveryFromModel(form.telehealth, savedDeliveryModes.current),
          source: 'onboarding',
          states: form.states?.split(',')?.map((s: string) => s?.trim())?.filter(Boolean) ?? [],
          zipCode: form.zipCode, phone: form.phone,
          // Saved insurance is reused without silently resubmitting a stale answer.
          ...(!sameAnswer(form.insurances, prefilled.insurances) || form.insuranceNotSure !== prefilled.insuranceNotSure
            ? { insurances: form.insurances, insuranceNotSure: form.insuranceNotSure } : {}),
          serviceCities: (form.serviceCities || '').split(',').map(s => s.trim()).filter(Boolean),
          preferredGoal: form.preferredGoal || null,
          onboardingStage: 'completed',
        }),
      });
      if (!profileResponse.ok) {
        const problem = await profileResponse.json().catch(() => null);
        throw new Error(problem?.error || 'Practice information could not be saved');
      }
      const savedProfile = await profileResponse.json();
      const informationComplete = practiceInformationComplete(savedProfile.profile);
      if (!isAcademy && journey) destination = informationComplete ? '/my-website' : '/practice-info';
      await refreshJourney(0, informationComplete ? 'profile' : undefined);
      // Also track the milestone
      await fetch('/api/milestones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ milestone: 'onboarding_complete' }),
      }).catch(() => {});
      // Seed starter content (fire-and-forget) so tools aren't empty
      fetch('/api/seed-starter-content', { method: 'POST' }).catch(() => {});
      // Keep the draft until the session confirms completion. A failed session
      // refresh must not erase the answers and send the member back to step 1.
      // Refresh the session token to pick up the new onboardingStage,
      // then navigate. We MUST pass the payload so the JWT callback
      // (trigger === 'update' && session) updates token.onboardingStage —
      // otherwise the middleware keeps redirecting back to /onboarding.
      // Admin "New Free User" preview: keep the simulated member onboarded.
      markPreviewOnboarded();
      const updated = await updateSession?.({ onboardingStage: 'completed', ...(form.fullName?.trim() ? { refreshName: true } : {}) });
      if ((updated?.user as any)?.onboardingStage !== 'completed') {
        throw new Error('Your answers are saved, but we couldn’t open the next step. Please click Next again; you don’t need to re-enter anything.');
      }
      finishCommitted.current = true;
      try { localStorage.removeItem(progressKey); } catch (error) { console.error('Completed onboarding draft cleanup failed:', error); }
      toast.success(isAcademy ? 'Welcome! Your learning path is ready.' : destination === '/practice-info' ? 'Answers saved. Complete only the missing practice details next.' : 'Answers saved. Let’s continue.');
      window.location.href = destination;
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : 'Failed to save. Please try again.');
      setFinishing(false);
    }
  };

  // One finish button for every step's final CTA: always gives feedback and blocks
  // a second press while the profile is saving and we redirect.
  const FinishButton = ({ children, size, className }: { children: React.ReactNode; size?: 'lg'; className?: string }) => (
    <Button size={size} className={className} disabled={finishing} onClick={handleFinish}>
      {finishing ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving…</> : children}
    </Button>
  );

  const progress = Math.round(((step + 1) / steps.length) * 100);
  const selectedChallenge = goalOptions.find(c => c.id === form.preferredGoal) ?? CHALLENGES.find(c => c.id === form.preferredGoal);
  const finishCta = journey ? 'Next' :
    form.preferredGoal === 'website' ? 'Build My Website'
    : form.preferredGoal === 'website-concierge' ? 'Go to My Dashboard'
    : form.preferredGoal === 'brand' ? 'Review & Refine My Bio'
    : form.preferredGoal === 'visibility' ? 'Open Get Found on Google'
    : form.preferredGoal === 'referrals' ? 'Open My Pipeline'
    : 'Start My First Move';

  if (!restored) return <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 text-muted-foreground" role="status">
    {prefillError ? <><p>We couldn’t load your saved answers. Please retry before continuing.</p><Button onClick={() => setLoadAttempt(n => n + 1)}>Try again</Button></> : <><Loader2 className="h-5 w-5 animate-spin" /><p>Loading your saved answers…</p></>}
  </div>;

  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <div className={`w-full transition-all duration-300 ${step === 0 ? 'max-w-3xl' : step === 4 && form.preferredGoal === 'website-concierge' ? 'max-w-2xl' : 'max-w-lg'}`}>
        {/* Step indicators */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            {displaySteps.map((s, i) => {
              const actual = displayOrder[i];
              return (
                <div key={i} className="flex items-center">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    actual === step ? 'bg-primary text-primary-foreground scale-110' :
                    completedSteps.includes(actual) ? 'bg-green-100 dark:bg-green-950 text-green-600' :
                    'bg-muted text-muted-foreground'
                  }`}>
                    {completedSteps.includes(actual) ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
                  </div>
                  {i < displaySteps.length - 1 && (
                    <div className={`w-8 sm:w-12 h-0.5 mx-1 ${
                      completedSteps.includes(actual) ? 'bg-green-300 dark:bg-green-800' : 'bg-border'
                    }`} />
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground text-center">{displaySteps[displayPos]?.title} • Step {displayPos + 1} of {displaySteps.length}</p>
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>

            {/* Step 0: What to Expect (not empty welcome) */}
            {step === 0 && (
              <Card>
                <CardContent className="pt-8 pb-8 sm:px-10">
                  <div className="text-center mb-6">
                    <BrandMark animated className="w-16 h-16 mx-auto mb-4" title="NP Sprout" />
                    <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">{isWebsite ? 'Let’s Build Your Website' : websiteFirst ? 'Start With Your Website' : 'Here’s What Happens Next'}</h2>
                    {signupFirstName && (
                      <p className="text-sm font-medium text-primary mt-2 flex items-center justify-center gap-1.5">
                        <PartyPopper className="w-4 h-4" /> Welcome, {signupFullName || signupFirstName}!
                      </p>
                    )}
                    <p className="text-sm sm:text-base text-muted-foreground mt-1">{isWebsite ? '2 quick questions, then you can start your practice website.' : isAcademy ? '3 quick questions, then your learning path is ready.' : websiteFirst ? 'Every directory and referral partner checks your website first, so it comes first. 3 quick questions, then we build it.' : '4 quick questions, then your personalized marketing plan is ready.'}</p>
                  </div>

                  {/* What you'll get - concrete value preview */}
                  <div className="grid sm:grid-cols-2 gap-3 mb-6">
                    {(isWebsite ? [
                      { icon: Globe, text: 'A clean, professional practice website', detail: 'Your services, bio, and booking link in one place' },
                      { icon: Zap, text: 'You decide when it goes live', detail: 'No design skills or developers needed' },
                      { icon: FileText, text: 'Auto-filled with your practice details', detail: 'We draft the first version from your answers' },
                      { icon: Sparkles, text: 'Change it any time', detail: 'Tell Webster what you want whenever your practice changes' },
                    ] : isAcademy ? [
                      { icon: Award, text: 'Curated course recommendations', detail: 'Courses matched to your specialty and practice stage' },
                      { icon: Target, text: 'Hands-on marketing skills', detail: 'Learn referral-building, reviews, branding, and more' },
                      { icon: Sparkles, text: 'Unlock platform tools as you learn', detail: 'Each course unlocks the corresponding marketing feature' },
                      { icon: FileText, text: 'Earn shareable certificates', detail: 'Show your marketing expertise to colleagues and partners' },
                    ] : focused ? [
                      { icon: FileText, text: 'Step 1: Practice information on Home', detail: 'Save your practice basics to unlock My Website' },
                      { icon: Globe, text: 'Step 2: Build and publish your website', detail: 'Publication unlocks Directory Listings' },
                      { icon: ListChecks, text: 'Step 3: Directory Listings', detail: 'Request your first listing to unlock My Referral Network' },
                      { icon: Users, text: 'Step 4: My Referral Network', detail: 'Add your first real referral contact' },
                      { icon: MapPin, text: 'Get Found on Google + Reviews', detail: 'Unlock at the same time, no extra steps' },
                      { icon: Award, text: 'Growth Academy, all 10 courses', detail: 'Learn the strategy behind every step, any time' },
                    ] : [
                      { icon: Target, text: 'Your first 3 daily marketing moves', detail: 'Personalized to your ZIP, specialties, and goals' },
                      { icon: Users, text: 'Referral source recommendations', detail: 'Therapists, PCPs, and specialists near your practice' },
                      { icon: Star, text: 'Psychology Today optimization tips', detail: 'Based on competitor density in your area' },
                      { icon: FileText, text: 'Ready-to-send outreach templates', detail: 'Auto-filled with your practice details' },
                    ]).map((item, i) => (
                      <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.1 }}>
                        <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/30 h-full">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <item.icon className="w-4 h-4 text-primary" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">{item.text}</p>
                            <p className="text-[11px] text-muted-foreground">{item.detail}</p>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>

                  <div className="flex flex-wrap justify-center gap-3 text-xs text-muted-foreground mb-4">
                    <span className="flex items-center gap-1"><Shield className="w-3.5 h-3.5 text-green-600" /> No PHI collected</span>
                    <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-primary" /> Takes 60 seconds</span>
                  </div>
                  <Button className="w-full sm:w-auto sm:min-w-[220px] sm:mx-auto sm:flex" onClick={() => advanceStep(websiteFirst && !directBuild ? 3 : 1)}>
                    Let’s Go <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Step 1: Practice Info with "Why We Ask" */}
            {step === 1 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Building2 className="w-5 h-5 text-primary" /> Practice Information</CardTitle>
                  <CardDescription>
                    {!websiteFirst ? 'This info powers your personalized marketing plan'
                      : form.preferredGoal === 'website-concierge' ? 'We use this to build your website for you'
                      : 'We use this to draft your website'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1">
                    <Label className="flex flex-wrap items-center gap-2">Your Full Name <PrefilledAnswer source={prefillLabel('fullName')} /></Label>
                    <Input placeholder="Jordan Miller, PMHNP" value={form.fullName} onChange={(e: any) => setForm({ ...form, fullName: e?.target?.value ?? '' })} />

                  </div>
                  <div className="space-y-1">
                    <Label className="flex flex-wrap items-center gap-2">Practice Name <PrefilledAnswer source={prefillLabel('practiceName')} /></Label>
                    <Input placeholder="Springfield Psychiatry" value={form.practiceName} onChange={(e: any) => setForm({ ...form, practiceName: e?.target?.value ?? '' })} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="flex flex-wrap items-center gap-1">Practice Type <WhyTooltip text={WHY_WE_ASK.practiceType} /><PrefilledAnswer source={prefillLabel('practiceType')} /></Label>
                      <Select value={form.practiceType} onValueChange={(v: string) => setForm({ ...form, practiceType: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="solo">Solo Practice</SelectItem>
                          <SelectItem value="group">Group Practice</SelectItem>
                          <SelectItem value="starting">Just Starting Out</SelectItem>
                          <SelectItem value="telehealth">Telehealth-only</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="flex flex-wrap items-center gap-2">Service Model <PrefilledAnswer source={prefillLabel('telehealth')} /></Label>
                      <Select value={form.telehealth} onValueChange={(v: string) => setForm({ ...form, telehealth: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="telehealth">Telehealth Only</SelectItem>
                          <SelectItem value="in-person">In-Person Only</SelectItem>
                          <SelectItem value="both">Both</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {(prefillLabel('serviceCities') || prefillLabel('zipCode')) && <p className="text-xs text-muted-foreground">Location <PrefilledAnswer source="Saved answer" /> · Edit only if it has changed.</p>}
                  <ProfileLocationFields states={form.states} cities={form.serviceCities || ''} zipCode={form.zipCode} onChange={v => setForm(f => ({ ...f, states: v.states, serviceCities: v.cities, zipCode: v.zipCode }))} />
                  <div className="space-y-1">
                    <Label className="flex flex-wrap items-center gap-2">States Licensed <WhyTooltip text={WHY_WE_ASK.states} /><PrefilledAnswer source={prefillLabel('states')} /></Label>
                    <StateMultiSelect value={form.states} onChange={states => setForm(f => ({ ...f, states }))} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="onboarding-phone" className="flex flex-wrap items-center gap-2">Contact Number <PrefilledAnswer source={prefillLabel('phone')} /></Label>
                    <PhoneInput id="onboarding-phone" label="Contact Number" value={form.phone} onValueChange={phone => setForm(prev => ({ ...prev, phone }))} />
                  </div>
                  <div className="space-y-2">
                    <Label className="flex flex-wrap items-center gap-2">Insurance & payment options <WhyTooltip text={WHY_WE_ASK.insurances} /><PrefilledAnswer source={prefillLabel('insurances')} /></Label>
                    <InsuranceChoices
                      key={progressKey}
                      value={form.insurances}
                      notSure={form.insuranceNotSure}
                      defaultCollapsed={insuranceAnswered(form.insurances, form.insuranceNotSure)}
                      disabled={finishing}
                      onChange={answer => setForm(previous => ({ ...previous, ...answer }))}
                    />
                  </div>
                  {websiteFirst && !directBuild && form.preferredGoal === 'website' && (
                    <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                      <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                        <Lightbulb className="w-4 h-4 text-primary flex-shrink-0" />
                        Building it yourself? We’ve got your back.
                      </p>
                      <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground list-disc pl-5">
                        <li>Put your booking link and the insurance you accept near the top. It is the first thing patients and referral partners look for.</li>
                        <li>Name your specialties and the people you serve in plain language, so the right referrals find you.</li>
                        <li>Use the exact same practice name, address and phone everywhere. Your directory listings will copy them from your site.</li>
                      </ul>
                      <p className="mt-3 text-xs text-foreground">
                        Want help getting it right? Book a free call and we’ll walk you through these best practices so your site sets your practice up to grow.
                      </p>
                      <p className="mt-2 text-xs text-foreground flex items-start gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
                        <span>New users who build it with us got <strong className="font-extrabold">1 new referral a week</strong> within the <strong className="font-extrabold">first 3 months.</strong></span>
                      </p>
                      <a
                        href={CONCIERGE_BOOKING_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={openConciergeBooking}
                        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        Book a free best-practices call <ArrowRight className="w-3 h-3" />
                      </a>
                      {bookingBlocked && (
                        <div role="alert" className="mt-3 rounded-lg border border-primary/30 bg-background p-3">
                          <p className="text-xs text-muted-foreground">This view blocked the new tab. Copy the link and open it in your browser.</p>
                          <div className="mt-2 flex gap-2">
                            <Input readOnly value={CONCIERGE_BOOKING_URL} aria-label="Booking link" onFocus={event => event.currentTarget.select()} className="h-9 min-w-0 text-xs" />
                            <Button type="button" size="sm" variant="outline" onClick={copyConciergeBookingUrl} className="shrink-0">
                              <Copy className="w-4 h-4 mr-1.5" /> Copy
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  {websiteFirst && form.preferredGoal === 'website-concierge' && (
                    <p className="rounded-lg bg-primary/5 border border-primary/20 p-3 text-xs text-muted-foreground flex items-start gap-1.5">
                      <Info className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
                      <span>These answers go straight to our Client Success Manager, so your build call stays short and your site reflects your practice.</span>
                    </p>
                  )}
                  <div className="flex justify-between pt-2">
                    <Button variant="ghost" onClick={() => setStep(websiteFirst && !directBuild ? 3 : 0)}><ArrowLeft className="w-4 h-4 mr-2" /> Back</Button>
                    <Button onClick={() => advanceStep(2)}>Next <ArrowRight className="w-4 h-4 ml-2" /></Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Step 2: Specialties & Populations with Education */}
            {step === 2 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Stethoscope className="w-5 h-5 text-primary" /> Specialties & Populations</CardTitle>
                  <CardDescription>Select all that apply—this personalizes your outreach and AI content</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label className="flex flex-wrap items-center gap-2">Clinical Specialties <WhyTooltip text={WHY_WE_ASK.specialties} /><PrefilledAnswer source={prefillLabel('specialties')} /></Label>
                    <div className="flex flex-wrap gap-1.5">
                      {optionsWithSaved(SPECIALTIES, form.specialties).map(spec => (
                        <Badge
                          key={spec}
                          variant={form.specialties.includes(spec) ? 'default' : 'outline'}
                          className="cursor-pointer text-xs"
                          onClick={() => toggleArrayItem('specialties', spec)}
                        >
                          {form.specialties.includes(spec) && <CheckCircle2 className="w-3 h-3 mr-1" />}
                          {spec}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="flex flex-wrap items-center gap-2">Age groups you treat <PrefilledAnswer source={prefillLabel('ageGroups')} /></Label>
                    <div className="flex flex-wrap gap-1.5">
                      {optionsWithSaved(AGE_GROUP_OPTIONS, form.ageGroups).map(age => <button key={age} type="button" aria-pressed={form.ageGroups.includes(age)} onClick={() => toggleArrayItem('ageGroups', age)} className={`min-h-9 rounded-full border px-3 py-1 text-xs font-medium ${form.ageGroups.includes(age) ? 'bg-primary text-primary-foreground border-primary' : 'bg-background text-foreground border-border'}`}>
                        {form.ageGroups.includes(age) && <CheckCircle2 className="mr-1 inline h-3 w-3" />}{age}
                      </button>)}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="flex flex-wrap items-center gap-2">Populations served (optional) <WhyTooltip text={WHY_WE_ASK.populations} /><PrefilledAnswer source={prefillLabel('populations')} /></Label>
                    <div className="flex flex-wrap gap-1.5">
                      {optionsWithSaved(POPULATION_OPTIONS, form.populations).map(pop => (
                        <Badge
                          key={pop}
                          variant={form.populations.includes(pop) ? 'default' : 'outline'}
                          className="cursor-pointer text-xs"
                          onClick={() => toggleArrayItem('populations', pop)}
                        >
                          {form.populations.includes(pop) && <CheckCircle2 className="w-3 h-3 mr-1" />}
                          {pop}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Micro-education */}
                  {form.specialties.length > 0 && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="p-3 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900">
                      <p className="text-[11px] text-green-800 dark:text-green-300 flex items-start gap-1.5">
                        <Lightbulb className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                        <span>Great choices! Specializing in <strong>{form.specialties.slice(0, 3).join(', ')}</strong> means we’ll focus your referral outreach on therapists and PCPs who frequently need to refer these conditions. This is the fastest path to a full panel.</span>
                      </p>
                    </motion.div>
                  )}

                  <div className="flex justify-between pt-2">
                    <Button variant="ghost" onClick={() => setStep(1)}><ArrowLeft className="w-4 h-4 mr-2" /> Back</Button>
                    {isWebsite ? (
                      <FinishButton>Build My Website <ArrowRight className="w-4 h-4 ml-2" /></FinishButton>
                    ) : (
                      <Button onClick={() => advanceStep(websiteFirst ? 4 : 3)}>Next <ArrowRight className="w-4 h-4 ml-2" /></Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Step 3: Academy users see Learning Path summary; Direct users see Biggest Challenge */}
            {step === 3 && isAcademy && (
              <Card>
                <CardContent className="pt-8 pb-8">
                  <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200 }}>
                    <div className="w-16 h-16 rounded-2xl bg-green-100 dark:bg-green-950/30 flex items-center justify-center mx-auto mb-4">
                      <GraduationCap className="w-8 h-8 text-green-600" />
                    </div>
                  </motion.div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-center">Your Learning Path is Ready!</h2>
                  <p className="text-muted-foreground mt-2 text-center max-w-sm mx-auto">
                    We have tailored your Academy experience based on your practice details.
                  </p>

                  <div className="mt-6 space-y-3">
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                      <div className="flex items-center gap-3 p-3 rounded-lg bg-violet-50 dark:bg-violet-950/20 border border-violet-200 dark:border-violet-900">
                        <BookOpen className="w-5 h-5 text-violet-600 flex-shrink-0" />
                        <div>
                          <p className="text-xs font-semibold text-violet-800 dark:text-violet-300">10 Courses Available</p>
                          <p className="text-[10px] text-violet-700 dark:text-violet-400">From referral-building to analytics, each course unlocks platform tools</p>
                        </div>
                      </div>
                    </motion.div>
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
                      <div className="flex items-center gap-3 p-3 rounded-lg bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900">
                        <Sparkles className="w-5 h-5 text-purple-600 flex-shrink-0" />
                        <div>
                          <p className="text-xs font-semibold text-purple-800 dark:text-purple-300">Personalized Recommendations</p>
                          <p className="text-[10px] text-purple-700 dark:text-purple-400">Courses ordered by relevance to {form.specialties.length > 0 ? form.specialties.slice(0, 2).join(' & ') : 'your practice'}</p>
                        </div>
                      </div>
                    </motion.div>
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
                      <div className="flex items-center gap-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900">
                        <Award className="w-5 h-5 text-amber-600 flex-shrink-0" />
                        <div>
                          <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">Shareable Certificates</p>
                          <p className="text-[10px] text-amber-700 dark:text-amber-400">Earn certificates for each completed course to share with colleagues</p>
                        </div>
                      </div>
                    </motion.div>
                  </div>

                  <div className="flex justify-center gap-3 mt-6">
                    <Button variant="ghost" onClick={() => setStep(2)}><ArrowLeft className="w-4 h-4 mr-2" /> Back</Button>
                    <FinishButton size="lg" className="shadow-md">Start Learning <ArrowRight className="w-4 h-4 ml-2" /></FinishButton>
                  </div>
                  <p className="text-[10px] text-center text-muted-foreground mt-3">We will take you to the Academy</p>
                </CardContent>
              </Card>
            )}
            {step === 3 && !isAcademy && !directBuild && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Target className="w-5 h-5 text-primary" /> {websiteFirst ? 'How do you want your website built?' : focused ? 'Where do you want to start?' : "What's Your Biggest Challenge?"}</CardTitle>
                  <CardDescription>{websiteFirst ? 'Start with practice information on Home. Publishing your website unlocks Directory Listings; requesting a listing then unlocks your Referral Network.' : focused ? 'Pick one to start with. You can do the other any time from Home.' : 'We will prioritize your first experience around this goal'}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {goalOptions.map(ch => (
                    <div
                      key={ch.id}
                      onClick={() => setForm({ ...form, preferredGoal: ch.id })}
                      className={`relative flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${ch.id === 'website-concierge' ? `border-primary bg-primary/10 shadow-md ${form.preferredGoal === ch.id ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : 'hover:bg-primary/15'}` : form.preferredGoal === ch.id ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/30'}`}
                    >
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${form.preferredGoal === ch.id || ch.id === 'website-concierge' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                        <ch.icon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        {ch.id === 'website-concierge' && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground mb-2">
                            <Star className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> Highly recommended
                          </span>
                        )}
                        <p className={ch.id === 'website-concierge' ? 'font-bold text-base text-foreground' : 'font-medium text-sm'}>{ch.label}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{ch.desc}</p>
                        {ch.id === 'website-concierge' && (
                          <p className="mt-3 border-t border-primary/25 pt-3 text-sm leading-relaxed text-foreground">
                            New users who build it with us got <strong className="font-extrabold">1 new referral a week</strong> within the <strong className="font-extrabold">first 3 months.</strong>
                          </p>
                        )}
                      </div>
                      {form.preferredGoal === ch.id && <CheckCircle2 className="w-5 h-5 text-primary ml-auto flex-shrink-0" />}
                    </div>
                  ))}
                  <div className="flex justify-between pt-2">
                    <Button variant="ghost" onClick={() => setStep(websiteFirst ? 0 : 2)}><ArrowLeft className="w-4 h-4 mr-2" /> Back</Button>
                    <Button onClick={() => advanceStep(websiteFirst ? 1 : 4)} disabled={websiteFirst ? !websiteTrackChosen : !form.preferredGoal}>Next <ArrowRight className="w-4 h-4 ml-2" /></Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Step 4: Adaptive First Win — goal-specific deliverable in motion */}
            {step === 4 && (
              <Card>
                <CardContent className="pt-8 pb-8">
                  {form.preferredGoal === 'visibility' && hasGbp === null && !instantWin && !instantWinLoading ? (
                    /* Visibility: Google Business Profile micro-question */
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-center">
                      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                        <Globe className="w-8 h-8 text-primary" />
                      </div>
                      <h2 className="font-display text-xl font-bold tracking-tight">One Quick Question</h2>
                      <p className="text-muted-foreground mt-2 text-sm max-w-sm mx-auto">
                        Do you have a Google Business Profile for your practice yet? It&apos;s the #1 way local patients find providers.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5 max-w-md mx-auto">
                        <button
                          onClick={() => { setHasGbp(true); generateInstantWin(true); }}
                          className="p-4 rounded-lg border-2 border-border hover:border-primary hover:bg-primary/5 transition-all text-left"
                        >
                          <p className="font-semibold text-sm">Yes, I have one</p>
                          <p className="text-xs text-muted-foreground mt-1">We&apos;ll draft your next Google post</p>
                        </button>
                        <button
                          onClick={() => { setHasGbp(false); generateInstantWin(false); }}
                          className="p-4 rounded-lg border-2 border-border hover:border-primary hover:bg-primary/5 transition-all text-left"
                        >
                          <p className="font-semibold text-sm">Not yet</p>
                          <p className="text-xs text-muted-foreground mt-1">We&apos;ll draft your profile description and show you how to claim it</p>
                        </button>
                      </div>
                      <div className="flex justify-start mt-6">
                        <Button variant="ghost" onClick={() => setStep(3)}><ArrowLeft className="w-4 h-4 mr-2" /> Back</Button>
                      </div>
                    </motion.div>
                  ) : (instantWinLoading || prospectsLoading || movesLoading) ? (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-8">
                      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                        <Wand2 className="w-8 h-8 text-primary animate-pulse" />
                      </div>
                      <h2 className="font-display text-xl font-bold tracking-tight">
                        {movesLoading
                          ? 'Lining Up Your First Moves...'
                          : form.preferredGoal === 'referrals'
                          ? 'Scanning Your Area for Referral Partners...'
                          : `Creating Your First ${instantWinType || 'Deliverable'}...`}
                      </h2>
                      <p className="text-muted-foreground mt-2 text-sm max-w-sm mx-auto">
                        {form.preferredGoal === 'referrals'
                          ? `Searching the national provider registry near ${form.zipCode || 'your area'} and drafting your intro email`
                          : `Our AI is personalizing this for ${form.practiceName || 'your practice'}`}
                      </p>
                      <div className="flex items-center justify-center gap-2 mt-4">
                        <Loader2 className="w-4 h-4 animate-spin text-primary" />
                        <span className="text-xs text-muted-foreground">Usually takes 5-10 seconds</span>
                      </div>
                    </motion.div>
                  ) : form.preferredGoal === 'patients' && previewMoves.length > 0 ? (
                    /* Patients: first 3 daily moves, move #1 highlighted */
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                      <div className="w-16 h-16 rounded-2xl bg-green-100 dark:bg-green-950/30 flex items-center justify-center mx-auto mb-4">
                        <Target className="w-8 h-8 text-green-600" />
                      </div>
                      <h2 className="font-display text-xl font-bold tracking-tight text-center">Your First 3 Moves Are Ready</h2>
                      <p className="text-muted-foreground mt-1 text-sm text-center">Small daily actions, proven to fill panels — here&apos;s exactly where to start</p>

                      <div className="mt-5 space-y-2.5">
                        {previewMoves.map((m: any, i: number) => (
                          <div
                            key={m.id || i}
                            className={`rounded-lg border p-3.5 ${i === 0 ? 'border-primary bg-primary/5 shadow-sm' : 'border-border bg-muted/30'}`}
                          >
                            <div className="flex items-start gap-3">
                              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5 ${i === 0 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                                {i + 1}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className={`font-medium text-sm ${i === 0 ? '' : 'text-muted-foreground'}`}>{m.title}</p>
                                  {i === 0 && <Badge className="text-[10px] px-1.5 py-0">Start here</Badge>}
                                </div>
                                {i === 0 && m.description && (
                                  <p className="text-xs text-muted-foreground mt-1">{m.description}</p>
                                )}
                                <div className="flex items-center gap-3 mt-1.5 text-[10px] text-muted-foreground">
                                  {m.duration && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{m.duration}</span>}
                                  {m.points ? <span className="flex items-center gap-1"><Zap className="w-3 h-3" />+{m.points} pts</span> : null}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex justify-between pt-2">
                        <Button variant="ghost" onClick={() => setStep(3)}><ArrowLeft className="w-4 h-4 mr-2" /> Back</Button>
                        <FinishButton>Start Move 1 Now <ArrowRight className="w-4 h-4 ml-2" /></FinishButton>
                      </div>
                      <p className="text-[10px] text-center text-muted-foreground mt-3">We&apos;ll take you to your Daily Moves dashboard</p>
                    </motion.div>
                  ) : form.preferredGoal === 'website' ? (
                    /* Website track (focused release): hand off straight to the builder */
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                      <div className="flex justify-center mb-4">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400 px-3 py-1 text-xs font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> {signupFirstName ? `Nice work, ${signupFirstName}!` : 'Nice work!'} Your practice owner information is complete.
                        </span>
                      </div>
                      <div className="w-16 h-16 rounded-2xl bg-[#23864f]/10 flex items-center justify-center mx-auto mb-4">
                        <Globe className="w-8 h-8 text-[#23864f]" />
                      </div>
                      <h2 className="font-display text-xl font-bold tracking-tight text-center">
                        Your Website Draft Is Ready to Build
                      </h2>
                      <p className="text-muted-foreground mt-1 text-sm text-center max-w-sm mx-auto">
                        We will use what you just told us to draft {form.practiceName ? <strong>{form.practiceName}</strong> : 'your practice'}&apos;s site. You review, tweak, and publish.
                      </p>
                      <div className="mt-5 space-y-2 max-w-sm mx-auto">
                        {[
                          { icon: FileText, text: 'Services, bio, and booking link pre-filled', sub: form.specialties.length ? `Built around ${form.specialties.slice(0, 2).join(' and ')}` : 'Built around your specialties' },
                          { icon: Shield, text: 'HIPAA-aware by default', sub: 'No PHI forms, no tracking pixels on patient pages' },
                          { icon: Zap, text: 'Publish in about 5 minutes', sub: 'Your own link to share with referral partners' },
                        ].map((row, i) => (
                          <div key={i} className="flex items-start gap-3 p-3 rounded-lg border bg-muted/30">
                            <row.icon className="w-4 h-4 text-[#23864f] flex-shrink-0 mt-0.5" />
                            <div>
                              <p className="text-sm font-medium">{row.text}</p>
                              <p className="text-[11px] text-muted-foreground">{row.sub}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="flex justify-between pt-2">
                        <Button variant="ghost" onClick={() => setStep(websiteFirst ? 2 : 3)}><ArrowLeft className="w-4 h-4 mr-2" /> Back</Button>
                        <FinishButton>{finishCta} <ArrowRight className="w-4 h-4 ml-2" /></FinishButton>
                      </div>
                      {!directBuild && <p className="text-[10px] text-center text-muted-foreground mt-3">
                        Prefer we build it for you?{' '}
                        <button type="button" onClick={() => setForm({ ...form, preferredGoal: 'website-concierge' })} className="underline hover:text-foreground">
                          Switch to the free done-for-you option.
                        </button>
                      </p>}
                    </motion.div>
                  ) : form.preferredGoal === 'website-concierge' ? (
                    /* Done-for-you website: book a call with the Client Success Manager */
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                      <div className="w-16 h-16 rounded-2xl bg-[#23864f]/10 flex items-center justify-center mx-auto mb-4">
                        <Sparkles className="w-8 h-8 text-[#23864f]" />
                      </div>
                      <h2 className="font-display text-xl font-bold tracking-tight text-center">
                        We’ll Build Your Website — Free
                      </h2>
                      <p className="text-muted-foreground mt-1 text-sm text-center max-w-sm mx-auto">
                        Book a quick call with our Client Success Manager. We’ll use what you just told us about {form.practiceName ? <strong>{form.practiceName}</strong> : 'your practice'} to build the site for you, at no cost.
                      </p>
                      <div className="mt-4 rounded-lg bg-primary/10 border border-primary/30 px-4 py-3 text-center">
                        <p className="text-sm font-semibold text-foreground">
                          New users who build it with us got <span className="font-extrabold text-primary">1 new referral a week</span> within the <span className="font-extrabold text-primary">first 3 months.</span>
                        </p>
                      </div>
                      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {[
                          { icon: Users, text: 'A real person builds it' },
                          { icon: Shield, text: 'HIPAA-aware by default' },
                          { icon: Zap, text: 'Zero cost, zero hassle' },
                        ].map((row, i) => (
                          <div key={i} className="flex items-center gap-2 p-2.5 rounded-lg border bg-muted/30">
                            <row.icon className="w-4 h-4 text-[#23864f] flex-shrink-0" />
                            <p className="text-xs font-medium">{row.text}</p>
                          </div>
                        ))}
                      </div>
                      <div className="mt-5">
                        <p className="text-sm font-semibold text-center mb-2">Pick a time for your free build call</p>
                        <div className="rounded-xl border bg-background overflow-hidden shadow-sm">
                          <iframe
                            src={CONCIERGE_BOOKING_EMBED_URL}
                            title="Book your free website build with our Client Success Manager"
                            className="w-full"
                            style={{ height: 660, border: 0 }}
                            loading="lazy"
                          />
                        </div>
                      </div>
                      {bookingBlocked && (
                        <div role="alert" className="mt-4 mx-auto w-full max-w-sm rounded-lg border border-primary/30 bg-primary/5 p-3 text-left">
                          <p className="text-sm font-semibold text-foreground">This view blocked the new tab.</p>
                          <p className="mt-1 text-xs text-muted-foreground">Copy the link and open it in your browser to book your call.</p>
                          <div className="mt-3 flex gap-2">
                            <Input readOnly value={CONCIERGE_BOOKING_URL} aria-label="Booking link" onFocus={event => event.currentTarget.select()} className="h-9 min-w-0 text-xs" />
                            <Button type="button" size="sm" variant="outline" onClick={copyConciergeBookingUrl} className="shrink-0">
                              <Copy className="w-4 h-4 mr-1.5" /> Copy
                            </Button>
                          </div>
                        </div>
                      )}
                      <div className="flex justify-between pt-2">
                        <Button variant="ghost" onClick={() => setStep(websiteFirst ? 2 : 3)}><ArrowLeft className="w-4 h-4 mr-2" /> Back</Button>
                        <FinishButton>{finishCta} <ArrowRight className="w-4 h-4 ml-2" /></FinishButton>
                      </div>
                      <p className="text-[10px] text-center text-muted-foreground mt-3">
                        Book right here — no need to leave this page.{' '}
                        <a href={CONCIERGE_BOOKING_URL} target="_blank" rel="noopener noreferrer" onClick={openConciergeBooking} className="underline hover:text-foreground">Trouble loading? Open the calendar in a new tab.</a>
                      </p>
                    </motion.div>
                  ) : form.preferredGoal === 'referrals' && prospects.length > 0 ? (
                    /* Referrals: live NPI prospects + drafted intro email */
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                      <div className="w-16 h-16 rounded-2xl bg-green-100 dark:bg-green-950/30 flex items-center justify-center mx-auto mb-4">
                        <Users className="w-8 h-8 text-green-600" />
                      </div>
                      <h2 className="font-display text-xl font-bold tracking-tight text-center">
                        We Found {prospectCount} Referral-Fit Provider{prospectCount === 1 ? '' : 's'} Near {form.zipCode || 'You'}
                      </h2>
                      <p className="text-muted-foreground mt-1 text-sm text-center">Real providers from the national registry who see the patients you treat</p>

                      <div className="mt-5 space-y-2">
                        {prospects.map((p: any, i: number) => (
                          <div key={p.npi || i} className="rounded-lg border bg-muted/30 p-3 flex items-start gap-3">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                              <Stethoscope className="w-4 h-4 text-primary" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-sm truncate">{p.name}</p>
                              <p className="text-xs text-muted-foreground truncate">{p.searchCategory || p.specialty}{p.city ? ` • ${p.city}${p.state ? `, ${p.state}` : ''}` : ''}</p>
                            </div>
                          </div>
                        ))}
                        {prospectCount > prospects.length && (
                          <p className="text-xs text-center text-muted-foreground pt-1">+{prospectCount - prospects.length} more waiting in your pipeline</p>
                        )}
                      </div>

                      {instantWin && (
                        <div className="mt-4 rounded-lg border">
                          <button
                            onClick={() => setShowEmailDraft(v => !v)}
                            className="w-full flex items-center justify-between p-3 text-left"
                          >
                            <span className="flex items-center gap-2 text-sm font-medium">
                              <Mail className="w-4 h-4 text-primary" /> Your intro email is drafted too
                            </span>
                            {showEmailDraft ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                          </button>
                          {showEmailDraft && (
                            <div className="px-3 pb-3">
                              <div className="rounded-md bg-muted/30 p-3 text-xs leading-relaxed whitespace-pre-wrap max-h-[180px] overflow-y-auto">
                                {instantWin}
                              </div>
                              <Button size="sm" variant="outline" onClick={copyInstantWin} className="gap-1.5 mt-2">
                                {instantWinCopied ? <CheckCircle2 className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                                {instantWinCopied ? 'Copied!' : 'Copy Email'}
                              </Button>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex justify-between pt-2">
                        <Button variant="ghost" onClick={() => setStep(3)}><ArrowLeft className="w-4 h-4 mr-2" /> Back</Button>
                        <FinishButton>Open My Pipeline <ArrowRight className="w-4 h-4 ml-2" /></FinishButton>
                      </div>
                      <p className="text-[10px] text-center text-muted-foreground mt-3">These providers will be waiting in your Referral Pipeline</p>
                    </motion.div>
                  ) : instantWin ? (
                    /* Generic AI deliverable (visibility, brand, or fallbacks) */
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                      <div className="w-16 h-16 rounded-2xl bg-green-100 dark:bg-green-950/30 flex items-center justify-center mx-auto mb-4">
                        <PartyPopper className="w-8 h-8 text-green-600" />
                      </div>
                      <h2 className="font-display text-xl font-bold tracking-tight text-center">
                        {form.preferredGoal === 'brand' ? 'Your First Bio Draft is Ready' : `Your ${instantWinType} is Ready!`}
                      </h2>
                      <p className="text-muted-foreground mt-1 text-sm text-center">
                        {form.preferredGoal === 'brand'
                          ? 'This is a first draft — we\u2019ll review and refine it together in the Bio Generator'
                          : form.preferredGoal === 'visibility' && hasGbp === false
                          ? 'A draft description for your new profile — plus the exact steps to claim it below'
                          : 'Here\u2019s your first deliverable — a draft you can review and use today'}
                      </p>

                      <div className="mt-5 relative">
                        <div className="rounded-lg border bg-muted/30 p-4 text-sm leading-relaxed whitespace-pre-wrap max-h-[240px] overflow-y-auto">
                          {instantWin}
                        </div>
                        <div className="flex items-center gap-2 mt-3">
                          <Button size="sm" variant="outline" onClick={copyInstantWin} className="gap-1.5">
                            {instantWinCopied ? <CheckCircle2 className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                            {instantWinCopied ? 'Copied!' : 'Copy'}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => generateInstantWin()} className="gap-1.5">
                            <RotateCw className="w-3.5 h-3.5" /> Regenerate
                          </Button>
                        </div>
                      </div>

                      {form.preferredGoal === 'visibility' && hasGbp === false ? (
                        /* 5-step claim checklist for new GBP */
                        <div className="mt-5 pt-4 border-t space-y-2">
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                            <ListChecks className="w-3.5 h-3.5" /> How to claim your profile (free, ~10 min)
                          </p>
                          <ol className="space-y-1.5">
                            {GBP_CLAIM_STEPS.map((s, i) => (
                              <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                                <span className="w-4 h-4 rounded-full bg-primary/10 text-primary text-[10px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
                                <span>{s}</span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      ) : (
                        <div className="mt-5 pt-4 border-t space-y-2">
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Also ready for you</p>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="flex items-center gap-2 p-2 rounded-md bg-violet-50 dark:bg-violet-950/20">
                              <Target className="w-4 h-4 text-violet-600 flex-shrink-0" />
                              <p className="text-[11px] font-medium text-violet-800 dark:text-violet-300">3 Daily Moves</p>
                            </div>
                            <div className="flex items-center gap-2 p-2 rounded-md bg-purple-50 dark:bg-purple-950/20">
                              <Users className="w-4 h-4 text-purple-600 flex-shrink-0" />
                              <p className="text-[11px] font-medium text-purple-800 dark:text-purple-300">Referral Map</p>
                            </div>
                            <div className="flex items-center gap-2 p-2 rounded-md bg-amber-50 dark:bg-amber-950/20">
                              <FileText className="w-4 h-4 text-amber-600 flex-shrink-0" />
                              <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">Templates</p>
                            </div>
                            <div className="flex items-center gap-2 p-2 rounded-md bg-green-50 dark:bg-green-950/20">
                              <Sparkles className="w-4 h-4 text-green-600 flex-shrink-0" />
                              <p className="text-[11px] font-medium text-green-800 dark:text-green-300">AI Tools</p>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex justify-between pt-2">
                        <Button variant="ghost" onClick={() => setStep(3)}><ArrowLeft className="w-4 h-4 mr-2" /> Back</Button>
                        <FinishButton>{finishCta} <ArrowRight className="w-4 h-4 ml-2" /></FinishButton>
                      </div>
                      <p className="text-[10px] text-center text-muted-foreground mt-3">We&apos;ll take you to {selectedChallenge?.feature || 'your dashboard'} first</p>
                    </motion.div>
                  ) : (
                    /* Fallback if generation fails — show original plan preview */
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      <div className="w-16 h-16 rounded-2xl bg-green-100 dark:bg-green-950/30 flex items-center justify-center mx-auto mb-4">
                        <PartyPopper className="w-8 h-8 text-green-600" />
                      </div>
                      <h2 className="font-display text-2xl font-bold tracking-tight text-center">Your Plan is Ready!</h2>
                      <p className="text-muted-foreground mt-2 text-center text-sm max-w-sm mx-auto">
                        Here&apos;s what we&apos;ve prepared based on your answers:
                      </p>
                      <div className="mt-6 space-y-3">
                        <div className="flex items-center gap-3 p-3 rounded-lg bg-violet-50 dark:bg-violet-950/20 border border-violet-200 dark:border-violet-900">
                          <Target className="w-5 h-5 text-violet-600 flex-shrink-0" />
                          <div>
                            <p className="text-xs font-semibold text-violet-800 dark:text-violet-300">3 Daily Moves Queued</p>
                            <p className="text-[10px] text-violet-700 dark:text-violet-400">Personalized for: <strong>{selectedChallenge?.label}</strong></p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 p-3 rounded-lg bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900">
                          <Users className="w-5 h-5 text-purple-600 flex-shrink-0" />
                          <div>
                            <p className="text-xs font-semibold text-purple-800 dark:text-purple-300">Referral Sources Mapped</p>
                            <p className="text-[10px] text-purple-700 dark:text-purple-400">We&apos;ll scan {form.zipCode || 'your area'} for partners</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900">
                          <FileText className="w-5 h-5 text-amber-600 flex-shrink-0" />
                          <div>
                            <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">Templates Pre-Loaded</p>
                            <p className="text-[10px] text-amber-700 dark:text-amber-400">Ready for {form.practiceName || 'your practice'}</p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-center gap-2 mt-3">
                        <Button size="sm" variant="outline" onClick={() => generateInstantWin()} className="gap-1.5">
                          <Wand2 className="w-3.5 h-3.5" /> Try AI Generation
                        </Button>
                      </div>
                      <div className="flex justify-between pt-2">
                        <Button variant="ghost" onClick={() => setStep(3)}><ArrowLeft className="w-4 h-4 mr-2" /> Back</Button>
                        <FinishButton>{finishCta} <ArrowRight className="w-4 h-4 ml-2" /></FinishButton>
                      </div>
                      <p className="text-[10px] text-center text-muted-foreground mt-3">We&apos;ll take you to {selectedChallenge?.feature || 'your dashboard'} first</p>
                    </motion.div>
                  )}
                </CardContent>
              </Card>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}