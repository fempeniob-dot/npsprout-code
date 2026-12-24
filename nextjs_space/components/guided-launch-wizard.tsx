'use client';
import { AddressCascade, StateMultiSelect, replacePrimaryLocation } from '@/components/address-cascade';
import { SavedInsuranceAnswer } from '@/components/insurance-choices';
import { insuranceNotSure } from '@/lib/insurance-options';

import { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  ArrowRight, ArrowLeft, Check, Loader2,
  Users, Baby, HeartHandshake, Video, MapPin, Wand2,
  Sparkles, RefreshCw, X, Monitor, Smartphone, ChevronDown, ShieldCheck,
  CalendarCheck, Phone, MessageSquare, Pencil, Save, Clock, Leaf, CircleDashed, AlertCircle, Send,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { GALLERY_TEMPLATES, getGalleryTemplate, type GalleryTemplate } from '@/lib/website-template-gallery';
import { TemplatePreviewFrame } from '@/components/template-preview-frame';
import { TemplatePreviewModal } from '@/components/template-preview-modal';
import { useMobileScreen } from '@/hooks/use-mobile-screen';
import type { PreviewPersonalization } from '@/lib/template-preview-settings';
import { proposeDesign, DESIGN_VIBES, type ProposedDesign } from '@/lib/website-design-proposer';
import { useActor } from '@/components/actor-preview';
import { personaProfile } from '@/lib/preview/persona-profile';
import { SproutGuideMediaStep } from '@/components/sprout-guide-media-step';
import { emitGuideEvent } from '@/lib/guide-events';
import { SavedAnswerField, useSavedFacts } from '@/components/saved-answer-field';
import { PhoneInput } from '@/components/phone-input';
import { PracticeInterview } from '@/components/practice-interview/practice-interview';

/** localStorage key holding the theme of an in-progress website journey (resumed on return). */
export const WEBSITE_JOURNEY_KEY = 'website_journey_template';

function slugify(s: string): string {
  return (s || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

const CONDITION_OPTIONS = [
  'Depression', 'Anxiety', 'Bipolar', 'ADHD', 'PTSD', 'OCD',
  'Panic', 'Insomnia', 'Trauma', 'Stress', 'Recovery', 'Grief',
];

const AUDIENCE_OPTIONS = [
  { id: 'adults', label: 'Adults (18+)', icon: Users },
  { id: 'kids-teens', label: 'Children & teens', icon: Baby },
  { id: 'families', label: 'Families', icon: HeartHandshake },
  { id: 'telehealth', label: 'Mostly telehealth', icon: Video },
  { id: 'in-person', label: 'Mostly in-person', icon: MapPin },
];

// One linear journey: 3 guided steps, then the success screen (index 3).
const STEPS = [
  { label: 'Focus', hint: 'What you treat & who you see' },
  { label: 'Details', hint: 'Your practice essentials' },
  { label: 'Design', hint: 'Pick a look, then build' },
];
const SUCCESS_STEP = STEPS.length;

/* ---------- Sprout Guide (one-question-at-a-time rail) ---------- */
/** localStorage key holding a half-finished guided build (Save & exit → resume). */
export const GUIDE_ANSWERS_KEY = 'website_guide_answers_v1';
const AI_LOGO_CAP = 3;

const Q_INTRO = 0, Q_BASICS = 1, Q_PRACTICE = 2, Q_GOAL = 3, Q_FOCUS = 4, Q_LOGO = 5, Q_PHOTO = 6, Q_LOOK = 7, Q_CONFIRM = 8, Q_BUILD = 9;
const GUIDE_LAST_QUESTION = Q_CONFIRM; // questions are 1..8; 9 is the build screen
// 'practice' is the conversational Practice Interview (one question at a time, chips or
// typed answers the AI reads). It saves straight into the practice record — the same
// record the Home form, listings and outreach read — so nothing is asked twice.
const GUIDE_IDS = ['intro', 'basics', 'practice', 'goal', 'focus', 'logo', 'photo', 'look', 'confirm', 'build'] as const;

const GOAL_OPTIONS = [
  { id: 'book', label: 'Book online', hint: 'A Book button on every page', icon: CalendarCheck, cta: 'Book an appointment' },
  { id: 'call', label: 'Call me', hint: 'Your number front and centre', icon: Phone, cta: 'Call the practice' },
  { id: 'message', label: 'Send a message', hint: 'A short contact form', icon: MessageSquare, cta: 'Send a message' },
] as const;
type GoalChoice = (typeof GOAL_OPTIONS)[number]['id'];
type GoalId = GoalChoice | 'decide' | '';
const GOAL_CHOICES: GoalChoice[] = ['book', 'call', 'message'];
// Questions that accept a typed (chat) answer; the server maps the text onto the question's fields.
const CHAT_QUESTIONS = new Set(['basics', 'goal', 'focus', 'logo', 'photo', 'look', 'confirm']);

// What "Decide for me" fills in when the profile has nothing yet. Always shown as
// "picked for you" so it is reviewed, never silently kept.
const DECIDE_CONDITIONS = ['Depression', 'Anxiety', 'ADHD'];

const BUILD_LINES = [
  'Reading your answers',
  'Writing your pages in plain language',
  'Placing your logo and photo',
  'Applying your look and colours',
  'Running final checks',
];

interface SavedGuideAnswers {
  v: 1;
  guideStep: number;
  furthest: number;
  practiceName: string; providerName: string; credentials: string; city: string; statesText: string; bookingUrl: string;
  slug: string; slugEdited: boolean;
  conditions: string[]; audience: string; primaryGoal: GoalId; goals?: GoalChoice[]; phone?: string;
  decidedFocus: boolean; decidedDesign: boolean;
  selectedTemplateId: string; vibe: string;
  logoUrl: string; photoUrl: string; aiLogoUsed: number;
}

interface WizardProps {
  onComplete: (source?: 'ai' | 'instant') => void;
  onSkip: () => void;
  /** Close the wizard and return to the start screen / gallery (keeps nothing). */
  onExit?: () => void;
  canUseAi?: boolean;
  /** Theme picked on the start screen; it stays selected for the whole journey. */
  initialTemplateId?: string;
}

export function GuidedLaunchWizard({ onComplete, onSkip, onExit, initialTemplateId, canUseAi = false }: WizardProps) {
  const isMobile = useMobileScreen();
  const { actor } = useActor();
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState(0);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [draftSource, setDraftSource] = useState<'ai' | 'instant'>('instant');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [showThemeGrid, setShowThemeGrid] = useState(false);

  const [conditions, setConditions] = useState<string[]>([]);
  const [audience, setAudience] = useState<string>('adults');
  const [vibe, setVibe] = useState<string>('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(initialTemplateId || 'calm-clinical');
  const [previewTemplate, setPreviewTemplate] = useState<GalleryTemplate | null>(null);
  // A "propose a design for me" result: a template plus slight font/layout/color tweaks.
  const [proposal, setProposal] = useState<ProposedDesign | null>(null);
  const [providerName, setProviderName] = useState('');
  const [providerEmail, setProviderEmail] = useState('');

  const [practiceName, setPracticeName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [credentials, setCredentials] = useState('');
  const [city, setCity] = useState('');
  const [statesText, setStatesText] = useState('');
  const [bookingUrl, setBookingUrl] = useState('');
  const [insuranceText, setInsuranceText] = useState('');
  const [insuranceUncertain, setInsuranceUncertain] = useState(false);

  // Sprout Guide state. 'guide' is the default first-build experience; 'classic' is the
  // original 3-step wizard, kept reachable from the intro for people who prefer a form.
  const [mode, setMode] = useState<'guide' | 'classic'>('guide');
  const [guideStep, setGuideStep] = useState(Q_INTRO);
  const [furthest, setFurthest] = useState(Q_INTRO);
  const [primaryGoal, setPrimaryGoal] = useState<GoalId>('');
  // Several ways to get in touch can be chosen at once; the first one picked drives the main button.
  const [goals, setGoals] = useState<GoalChoice[]>([]);
  const [phone, setPhone] = useState('');
  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const [chatText, setChatText] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatReply, setChatReply] = useState('');
  const [decidedFocus, setDecidedFocus] = useState(false);
  const [decidedDesign, setDecidedDesign] = useState(false);
  const [logoUrl, setLogoUrl] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [aiLogoUsed, setAiLogoUsed] = useState(0);
  const [officeHours, setOfficeHours] = useState('');
  const [brandColor, setBrandColor] = useState('');
  const [showAddress, setShowAddress] = useState(false);
  const [exitPrompt, setExitPrompt] = useState(false);
  const [buildLine, setBuildLine] = useState(0);
  const [buildError, setBuildError] = useState(false);
  const restoredRef = useRef(false);
  const buildStartedRef = useRef(false);

  useEffect(() => setMounted(true), []);


  const [profileReloads, setProfileReloads] = useState(0);
  useEffect(() => {
    let active = true;
    // While an admin previews a non-self persona, read that persona's sandboxed
    // fixture instead of the real account, so no real profile data bleeds in.
    const persona = personaProfile(actor);
    (async () => {
      try {
        const u = persona ?? (await (async () => {
          const res = await fetch('/api/profile');
          return res.ok ? await res.json() : null;
        })());
        if (u && active) {
          const p = u?.practiceProfile ?? {};
          const specs: string[] = Array.isArray(p.specialties) ? p.specialties : [];
          // Match profile specialties to our known condition options (case-insensitive contains)
          const matched = CONDITION_OPTIONS.filter(c =>
            specs.some(s => (s || '').toLowerCase().includes(c.toLowerCase()) || c.toLowerCase().includes((s || '').toLowerCase()))
          );
          setConditions(matched.length > 0 ? matched : specs.slice(0, 4));
          setProviderName(u?.name || '');
          setProviderEmail(u?.email || '');
          const pn = p.practiceName || u?.name || '';
          setPracticeName(pn);
          setSlug(slugify(pn) || slugify(u?.name || 'my-practice'));
          const certs: string[] = Array.isArray(p.certifications) ? p.certifications : [];
          setCredentials(certs.join(', ') || (p.education || ''));
          const cities: string[] = Array.isArray(p.serviceCities) ? p.serviceCities : [];
          setCity(cities[0] || '');
          const states: string[] = Array.isArray(p.states) ? p.states : [];
          setStatesText(states.join(', '));
          setBookingUrl(p.bookingLink || '');
          const ins: string[] = Array.isArray(p.insurances) ? p.insurances : [];
          setInsuranceText(ins.join(', '));
          setInsuranceUncertain(!ins.length && insuranceNotSure(p.onboardingAnswers));
        }
      } catch {
        // non-fatal; wizard still works with manual entry
      } finally {
        if (active) setLoadingProfile(false);
      }
    })();
    return () => { active = false; };
  }, [actor, profileReloads]);

  // Logo, headshot, office hours and brand colour live in Practice Information / Brand Kit.
  // (Skipped while previewing a persona so no real media bleeds into the sandbox.)
  useEffect(() => {
    if (personaProfile(actor)) { setAssetsLoaded(true); return; }
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/practice-assets');
        if (!res.ok) return;
        const a = await res.json();
        if (!active) return;
        if (typeof a?.logoUrl === 'string') setLogoUrl(prev => prev || a.logoUrl);
        if (typeof a?.providerPhotoUrl === 'string') setPhotoUrl(prev => prev || a.providerPhotoUrl);
        if (typeof a?.officeHours === 'string') setOfficeHours(a.officeHours);
        if (typeof a?.brandColor === 'string') setBrandColor(a.brandColor);
        if (typeof a?.phone === 'string') setPhone(prev => prev || a.phone);
        if (typeof a?.bookingLink === 'string' && a.bookingLink) setBookingUrl(prev => prev || a.bookingLink);
      } catch { /* non-fatal */ }
      finally { if (active) setAssetsLoaded(true); }
    })();
    return () => { active = false; };
  }, [actor, profileReloads]);

  // Ask once: facts already answered in Practice Information are shown collapsed
  // ("Saved answer · Change") instead of being asked again. Snapshotted once on load.
  const savedFacts = useSavedFacts(!loadingProfile && assetsLoaded, { credentials, city, states: statesText, bookingUrl, phone });

  // Resume a saved guided build (Save & exit). Runs once, after the profile prefill,
  // so the member's own typed answers win over the profile defaults.
  useEffect(() => {
    if (loadingProfile || restoredRef.current) return;
    restoredRef.current = true;
    try {
      const raw = localStorage.getItem(GUIDE_ANSWERS_KEY);
      if (!raw) { emitGuideEvent('guide_started'); return; }
      const s = JSON.parse(raw) as SavedGuideAnswers;
      if (!s || s.v !== 1) return;
      if (s.practiceName) setPracticeName(s.practiceName);
      if (s.providerName) setProviderName(s.providerName);
      if (s.credentials) setCredentials(s.credentials);
      if (s.city) setCity(s.city);
      if (s.statesText) setStatesText(s.statesText);
      if (s.bookingUrl) setBookingUrl(s.bookingUrl);
      if (s.slug) { setSlug(s.slug); setSlugEdited(!!s.slugEdited); }
      if (Array.isArray(s.conditions) && s.conditions.length) setConditions(s.conditions);
      if (s.audience) setAudience(s.audience);
      setPrimaryGoal(s.primaryGoal || '');
      if (Array.isArray(s.goals)) setGoals(s.goals.filter((g): g is GoalChoice => GOAL_CHOICES.includes(g)));
      else if (s.primaryGoal && s.primaryGoal !== 'decide') setGoals([s.primaryGoal]);
      if (s.phone) setPhone(s.phone);
      setDecidedFocus(!!s.decidedFocus);
      setDecidedDesign(!!s.decidedDesign);
      if (s.selectedTemplateId) setSelectedTemplateId(s.selectedTemplateId);
      if (s.vibe) { setVibe(s.vibe); setProposal(proposeDesign({ vibe: s.vibe, canPremium: canUseAi })); }
      if (s.logoUrl) setLogoUrl(s.logoUrl);
      if (s.photoUrl) setPhotoUrl(s.photoUrl);
      setAiLogoUsed(Math.min(AI_LOGO_CAP, Math.max(0, Number(s.aiLogoUsed) || 0)));
      const f = Math.min(GUIDE_LAST_QUESTION, Math.max(Q_BASICS, Number(s.furthest) || Q_BASICS));
      setFurthest(f);
      setGuideStep(Math.min(f, Math.max(Q_BASICS, Number(s.guideStep) || f)));
      emitGuideEvent('resumed', { question: GUIDE_IDS[f] });
      toast.success('Welcome back — we kept your answers.');
    } catch { /* ignore a corrupt save */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingProfile]);

  useEffect(() => {
    if (mode !== 'guide' || guideStep !== Q_BUILD || !generating) return;
    setBuildLine(0);
    const t = setInterval(() => setBuildLine(l => Math.min(l + 1, BUILD_LINES.length - 1)), 900);
    return () => clearInterval(t);
  }, [mode, guideStep, generating]);

  // Remember the journey's theme so returning members resume here instead of re-picking.
  useEffect(() => {
    if (step === SUCCESS_STEP) return;
    try { localStorage.setItem(WEBSITE_JOURNEY_KEY, selectedTemplateId); } catch { /* ignore */ }
  }, [selectedTemplateId, step]);

  const selectedTemplate = useMemo(
    () => getGalleryTemplate(selectedTemplateId) ?? GALLERY_TEMPLATES[0],
    [selectedTemplateId],
  );
  const themeLocked = !!selectedTemplate.premium && !canUseAi;

  const templatePool = useMemo(
    () => GALLERY_TEMPLATES.filter(t => canUseAi || !t.premium),
    [canUseAi],
  );

  // The design we actually build/preview: the chosen template, with any proposed
  // tweaks (font, section layouts, color accent) merged on top. Content is untouched.
  const designTemplate = useMemo(
    () => (proposal ? { ...selectedTemplate, ...proposal.patch } : selectedTemplate),
    [proposal, selectedTemplate],
  );

  const proposeForMe = () => {
    const p = proposeDesign({ vibe: vibe || undefined, canPremium: canUseAi, excludeTemplateId: proposal?.templateId });
    setProposal(p);
    setSelectedTemplateId(p.templateId);
    toast.success('Here’s a fresh design idea — try another or build it.');
  };

  // Picking a feeling re-derives a proposed look; clear any manually tapped theme.
  const chooseVibe = (id: string, on: boolean) => {
    const nextVibe = on ? '' : id;
    setVibe(nextVibe);
    if (nextVibe) {
      const p = proposeDesign({ vibe: nextVibe, canPremium: canUseAi });
      setProposal(p);
      setSelectedTemplateId(p.templateId);
    }
  };

  // Live personalization overlay so previews read like the provider's real site.
  const personalize: PreviewPersonalization = useMemo(() => ({
    providerName: providerName || null,
    practiceName: practiceName || null,
    specialties: conditions.length ? conditions : null,
    insurances: insuranceText.split(',').map(s => s.trim()).filter(Boolean),
    states: statesText.split(',').map(s => s.trim()).filter(Boolean),
    city: city || null,
    credentials: credentials || null,
    bookingUrl: bookingUrl || null,
    email: providerEmail || null,
    logoUrl: logoUrl || null,
    providerPhotoUrl: photoUrl || null,
  }), [providerName, practiceName, conditions, insuranceText, statesText, city, credentials, bookingUrl, providerEmail, logoUrl, photoUrl]);

  const toggleCondition = (c: string) => {
    setConditions(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);
  };

  const switchTheme = (t: GalleryTemplate) => {
    if (t.premium && !canUseAi) { setPreviewTemplate(t); return; }
    setPreviewTemplate(null);
    setProposal(null);
    setVibe('');
    if (t.id === selectedTemplateId) return;
    setSelectedTemplateId(t.id);
  };

  const startBlank = () => {
    try { localStorage.removeItem(WEBSITE_JOURNEY_KEY); } catch { /* ignore */ }
    onSkip();
  };
  const exit = () => { onExit ? onExit() : onSkip(); };

  const canNext = useMemo(() => {
    if (step === 0) return !loadingProfile && conditions.length > 0;
    if (step === 1) return practiceName.trim().length > 0 && slug.trim().length > 0;
    if (step === 2) return practiceName.trim().length > 0 && slug.trim().length > 0 && !themeLocked;
    return true;
  }, [step, loadingProfile, conditions, practiceName, slug, themeLocked]);

  const next = () => setStep(s => Math.min(s + 1, STEPS.length - 1));
  const back = () => setStep(s => Math.max(s - 1, 0));

  /* ---------- Sprout Guide helpers ---------- */
  const goalCta = primaryGoal && primaryGoal !== 'decide' ? GOAL_OPTIONS.find(g => g.id === primaryGoal)?.cta : undefined;

  const snapshotAnswers = (): SavedGuideAnswers => ({
    v: 1, guideStep, furthest,
    practiceName, providerName, credentials, city, statesText, bookingUrl, slug, slugEdited,
    conditions, audience, primaryGoal, goals, phone, decidedFocus, decidedDesign, selectedTemplateId, vibe,
    logoUrl, photoUrl, aiLogoUsed,
  });

  const saveAndExit = () => {
    try { localStorage.setItem(GUIDE_ANSWERS_KEY, JSON.stringify(snapshotAnswers())); } catch { /* ignore */ }
    emitGuideEvent('save_exit', { question: GUIDE_IDS[guideStep] });
    setExitPrompt(false);
    toast.success('Saved. Pick up where you left off any time.');
    exit();
  };
  const leaveWithoutSaving = () => {
    try { localStorage.removeItem(GUIDE_ANSWERS_KEY); } catch { /* ignore */ }
    setExitPrompt(false);
    exit();
  };
  const requestExit = () => {
    if (mode !== 'guide' || guideStep === Q_INTRO || step === SUCCESS_STEP) { exit(); return; }
    if (guideStep === Q_BUILD) return; // never interrupt a running build
    setExitPrompt(true);
  };

  const goTo = (q: number) => {
    setGuideStep(q);
    setFurthest(f => Math.max(f, q));
    emitGuideEvent('question_shown', { question: GUIDE_IDS[q] });
  };
  /** Continue: from a re-opened question jump back to the furthest one reached. */
  const guideContinue = (skipped = false) => {
    emitGuideEvent(skipped ? 'question_skipped' : 'question_answered', { question: GUIDE_IDS[guideStep] });
    const nextQ = guideStep < furthest ? furthest : guideStep + 1;
    goTo(Math.min(nextQ, Q_BUILD));
  };
  const guideBack = () => { if (guideStep > Q_INTRO) setGuideStep(guideStep - 1); };

  const decideFocusForMe = () => {
    if (conditions.length === 0) { setConditions(DECIDE_CONDITIONS); setDecidedFocus(true); }
    emitGuideEvent('decide_for_me', { question: 'focus' });
    guideContinue();
  };
  const decideLookForMe = () => {
    proposeForMe();
    setDecidedDesign(true);
    emitGuideEvent('decide_for_me', { question: 'look' });
    guideContinue();
  };
  const chooseGoal = (id: GoalId) => {
    setPrimaryGoal(id);
    if (id === 'decide') { setGoals([]); emitGuideEvent('decide_for_me', { question: 'goal' }); }
  };
  /** Multi-select: the first choice picked becomes the main button; the others still appear on the site. */
  const toggleGoal = (id: GoalChoice) => {
    const nextGoals = goals.includes(id) ? goals.filter(g => g !== id) : [...goals, id];
    setGoals(nextGoals);
    setPrimaryGoal(nextGoals[0] ?? '');
  };
  const setGoalList = (list: GoalChoice[]) => {
    const nextGoals = GOAL_CHOICES.filter(g => list.includes(g));
    setGoals(nextGoals);
    setPrimaryGoal(nextGoals[0] ?? '');
  };

  /** Typed answers: the server maps the text onto this question's fields; nothing else changes. */
  const sendChat = async () => {
    const text = chatText.trim();
    const question = GUIDE_IDS[guideStep];
    if (!text || chatBusy || !CHAT_QUESTIONS.has(question)) return;
    setChatBusy(true);
    setChatReply('');
    try {
      const res = await fetch('/api/website-guide/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question, text,
          context: { practiceName, providerName, credentials, city, states: statesText.split(',').map(s => s.trim()).filter(Boolean), goals, bookingUrl, phone, conditions, audience, vibe },
          options: { conditions: CONDITION_OPTIONS, audiences: AUDIENCE_OPTIONS.map(a => ({ id: a.id, label: a.label })), vibes: DESIGN_VIBES.map(v => ({ id: v.id, label: v.label })), goals: GOAL_OPTIONS.map(g => ({ id: g.id, label: g.label })) },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setChatReply(data?.error || "I couldn't read that — try the buttons, or say it another way."); return; }
      const u = data?.updates || {};
      if (typeof u.practiceName === 'string' && u.practiceName.trim()) { setPracticeName(u.practiceName.trim()); if (!slugEdited) setSlug(slugify(u.practiceName)); }
      if (typeof u.providerName === 'string' && u.providerName.trim()) setProviderName(u.providerName.trim());
      if (typeof u.credentials === 'string' && u.credentials.trim()) setCredentials(u.credentials.trim());
      if (typeof u.city === 'string' && u.city.trim()) setCity(u.city.trim());
      if (Array.isArray(u.states) && u.states.length) setStatesText(u.states.map((s: unknown) => String(s).trim()).filter(Boolean).join(', '));
      if (Array.isArray(u.goals) && u.goals.length) setGoalList(u.goals.filter((g: unknown): g is GoalChoice => GOAL_CHOICES.includes(g as GoalChoice)));
      if (typeof u.bookingUrl === 'string' && u.bookingUrl.trim()) setBookingUrl(u.bookingUrl.trim());
      if (typeof u.phone === 'string' && u.phone.trim()) setPhone(u.phone.trim());
      if (Array.isArray(u.conditions) && u.conditions.length) { setConditions(u.conditions.map((c: unknown) => String(c).trim()).filter(Boolean)); setDecidedFocus(false); }
      if (typeof u.audience === 'string' && AUDIENCE_OPTIONS.some(a => a.id === u.audience)) setAudience(u.audience);
      if (typeof u.vibe === 'string' && DESIGN_VIBES.some(v => v.id === u.vibe)) { setVibe(u.vibe); setProposal(proposeDesign({ vibe: u.vibe, canPremium: canUseAi })); setDecidedDesign(false); }
      setChatReply(typeof data?.reply === 'string' ? data.reply : 'Got it.');
      setChatText('');
      emitGuideEvent('question_answered', { question, via: 'chat' });
      if (u.decideForMe) {
        if (guideStep === Q_GOAL) chooseGoal('decide');
        else if (guideStep === Q_FOCUS) { decideFocusForMe(); return; }
        else if (guideStep === Q_LOOK) { decideLookForMe(); return; }
      }
      if (u.skip && (guideStep === Q_LOGO || guideStep === Q_PHOTO)) { guideContinue(true); return; }
      if (u.continue && !u.decideForMe) guideContinue();
    } catch {
      setChatReply("I couldn't reach the guide just now — the buttons still work.");
    } finally {
      setChatBusy(false);
    }
  };

  // The logo belongs to Practice Information, so it is saved as soon as it is chosen
  // (best effort; the build still works if this write is refused, e.g. in a persona preview).
  const changeLogo = (url: string) => {
    setLogoUrl(url);
    void fetch('/api/practice-assets', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ logoUrl: url }),
    }).catch(() => null);
  };

  const useClassic = () => { setMode('classic'); emitGuideEvent('classic_fallback'); };

  const guideCanContinue = useMemo(() => {
    if (guideStep === Q_BASICS) return !loadingProfile && practiceName.trim().length > 0 && slug.trim().length > 0;
    if (guideStep === Q_GOAL) return goals.length > 0 || primaryGoal === 'decide';
    if (guideStep === Q_FOCUS) return conditions.length > 0;
    if (guideStep === Q_LOOK) return !themeLocked;
    return true;
  }, [guideStep, loadingProfile, practiceName, slug, primaryGoal, goals, conditions, themeLocked]);

  const generate = async () => {
    if (themeLocked) return;
    setGenerating(true);
    setBuildError(false);
    const startedAt = Date.now();
    if (mode === 'guide') emitGuideEvent('build_started', { logo: !!logoUrl, photo: !!photoUrl, decidedFocus, decidedDesign, goal: primaryGoal, goals });
    try {
      const stateList = statesText.split(',').map(s => s.trim()).filter(Boolean);

      // Ask once: a phone number or booking link changed here is written back to Practice
      // Information so no other screen asks for it again (best effort; unchanged values are not resent).
      if (!personaProfile(actor)) {
        const writeBack: Record<string, string> = {};
        if (phone.trim() && phone.trim() !== (savedFacts.value('phone') || '').trim()) writeBack.phone = phone.trim();
        if (bookingUrl.trim() && bookingUrl.trim() !== (savedFacts.value('bookingUrl') || '').trim()) writeBack.bookingLink = bookingUrl.trim();
        if (Object.keys(writeBack).length) {
          await fetch('/api/practice-assets', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(writeBack) }).catch(() => null);
        }
      }

      const res = await fetch('/api/website-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'wizard',
          practiceName: practiceName.trim(),
          providerName: providerName.trim() || undefined,
          credentials: credentials.trim() || undefined,
          conditions,
          audience,
          city: city.trim() || undefined,
          states: stateList,
          // The server reads the saved insurance answer; do not resend a stale copy.
          bookingUrl: bookingUrl.trim() || undefined,
          phone: phone.trim() || undefined,
          slug: slug.trim(),
          template: {
            theme: designTemplate.theme,
            tone: designTemplate.tone,
            primaryColor: designTemplate.primaryColor,
            fontPairing: designTemplate.fontPairing,
            designStyle: designTemplate.designStyle,
            sectionVariants: designTemplate.sectionVariants,
            enabledSections: designTemplate.enabledSections,
            ctaLabel: designTemplate.ctaLabel,
          },
          ...(mode === 'guide' && goalCta ? { ctaLabel: goalCta } : {}),
          ...(mode === 'guide' && photoUrl ? { providerPhotoUrl: photoUrl } : {}),
          useAi: false,
        }),
      });
      if (!res.ok) throw new Error('save failed');
      const data = await res.json().catch(() => ({}));
      const source: 'ai' | 'instant' = data?.source === 'ai' ? 'ai' : 'instant';
      setDraftSource(source);

      // Continuity: the editor should never treat this user as a first-timer again
      try {
        localStorage.setItem('website_builder_visited', '1');
        localStorage.setItem('website_wizard_completed', '1');
        localStorage.removeItem(WEBSITE_JOURNEY_KEY);
        localStorage.removeItem(GUIDE_ANSWERS_KEY);
      } catch { /* ignore */ }

      // Let the visible checklist finish so the build feels like real work, not a flash.
      if (mode === 'guide') {
        await new Promise(r => setTimeout(r, Math.max(0, 3200 - (Date.now() - startedAt))));
        setBuildLine(BUILD_LINES.length);
        emitGuideEvent('build_succeeded', { source });
      }
      setStep(SUCCESS_STEP);
      toast.success(source === 'ai' ? 'Your first draft is written!' : 'Your website is ready!');
    } catch {
      if (mode === 'guide') { setBuildError(true); emitGuideEvent('build_failed'); }
      toast.error('Something went wrong building your website. Please try again.');
    } finally {
      setGenerating(false);
    }
  };
  const retryBuild = () => { buildStartedRef.current = true; setBuildError(false); void generate(); };

  // Lock the page behind the overlay + close on Escape.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || step >= SUCCESS_STEP) return;
      // In the guide, Escape never throws answers away: it opens the Save & exit prompt.
      if (mode === 'guide') { if (guideStep !== Q_BUILD) setExitPrompt(true); return; }
      exit();
    };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, mode, guideStep]);

  // Build screen: start the build once and tick the visible checklist while it runs.
  useEffect(() => {
    if (mode !== 'guide' || guideStep !== Q_BUILD || buildStartedRef.current) return;
    buildStartedRef.current = true;
    void generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, guideStep]);

  const audienceLabel = AUDIENCE_OPTIONS.find(a => a.id === audience)?.label ?? 'Adults (18+)';
  const effectiveDevice: 'desktop' | 'mobile' = isMobile ? 'mobile' : device;
  const previewingCurrent = previewTemplate?.id === selectedTemplate.id;

  if (!mounted) return null;

    /* ---------- design picker (shared by the classic Design step and the guide's "look" question) ---------- */
  const designPicker = (
    <>
          {/* The dummy / guided path: one tap and we choose a coordinated look. */}
          <div className="rounded-xl border-2 border-dashed p-3" style={{ borderColor: '#23864f33', backgroundColor: '#23864f08' }}>
            <div className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: '#23864f' }}>
                <Sparkles className="h-4 w-4 text-white" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#14362a]">Design it for me</p>
                <p className="text-xs text-muted-foreground">We’ll choose a look and adjust fonts, layout &amp; colour. Your answers stay the same.</p>
              </div>
            </div>
            <Button type="button" onClick={proposeForMe} className="mt-3 w-full gap-1.5" style={{ backgroundColor: '#23864f' }}>
              {proposal ? <><RefreshCw className="h-4 w-4" /> Try another look</> : <><Sparkles className="h-4 w-4" /> Propose a design for me</>}
            </Button>
            {proposal && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {proposal.notes.map((n, i) => (
                  <span key={i} className="inline-flex items-center rounded-full border bg-white px-2.5 py-1 text-xs font-medium text-[#14362a]">{n}</span>
                ))}
              </div>
            )}
          </div>

          {/* Smart steer: a feeling. */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Or steer by feeling</h4>
            <div className="mt-2 grid gap-2">
              {DESIGN_VIBES.map(v => {
                const on = vibe === v.id;
                return (
                  <button key={v.id} type="button" onClick={() => chooseVibe(v.id, on)}
                    className={`flex items-center gap-3 rounded-xl border-2 p-2.5 text-left transition ${on ? 'shadow-sm' : 'hover:bg-muted'}`}
                    style={on ? { borderColor: '#23864f', backgroundColor: '#23864f08' } : { borderColor: 'rgba(0,0,0,0.08)' }}>
                    <span className="text-lg" aria-hidden>{v.emoji}</span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-[#14362a]">{v.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{v.blurb}</span>
                    </span>
                    {on && <Check className="ml-auto h-4 w-4" style={{ color: '#23864f' }} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Full customize: tap a specific theme. */}
          <div>
            <button type="button" onClick={() => setShowThemeGrid(v => !v)} aria-expanded={showThemeGrid}
              className="flex w-full items-center gap-1.5 rounded-lg px-1 py-1.5 text-sm font-medium text-[#23864f] transition hover:bg-[#23864f08]">
              <span>Look for more themes</span>
              <ChevronDown className={`h-4 w-4 transition-transform ${showThemeGrid ? 'rotate-180' : ''}`} />
            </button>
            {showThemeGrid && (
              <div className="mt-1.5 rounded-xl border bg-muted/20 p-2">
                <p className="px-1 pb-1.5 text-xs text-muted-foreground">Tap a theme to preview it on your site.</p>
                <div className="max-h-[320px] space-y-1 overflow-y-auto pr-0.5">
                  {templatePool.map(t => {
                    const on = !proposal && !vibe && selectedTemplateId === t.id;
                    return (
                      <button key={t.id} type="button" onClick={() => switchTheme(t)}
                        className={`flex w-full items-center gap-2.5 rounded-lg border p-2 text-left transition ${on ? 'border-[#23864f] bg-[#23864f08]' : 'border-transparent hover:bg-white'}`}>
                        <span className="relative h-9 w-9 shrink-0 rounded-lg" style={{ background: `linear-gradient(135deg, ${t.primaryColor}, ${t.primaryColor}22)` }}>
                          {t.premium && <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#23864f] text-[8px] font-bold text-white" title="Premium">P</span>}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-[#14362a]">{t.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">{t.tagline}</span>
                        </span>
                        {on && <Check className="h-4 w-4 shrink-0" style={{ color: '#23864f' }} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Compact summary of what will be built. */}
          <div className="rounded-xl border bg-white p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">You’re building</p>
            <p className="mt-1 text-sm font-semibold text-[#14362a]">{practiceName || 'Your practice'} · {selectedTemplate.name}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{[audienceLabel, conditions.slice(0, 3).join(', ')].filter(Boolean).join(' · ')}</p>
          </div>

          <p className="flex items-center gap-2 rounded-lg bg-[#23864f0d] px-3 py-2 text-xs text-[#14362a]">
            <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: '#047857' }} />
            You can change colours, copy and layout anytime after.
          </p>
          {themeLocked && (
            <p className="text-xs text-amber-700">{selectedTemplate.name} is a premium theme. Pick an included theme above, or start blank.</p>
          )}
    </>
  );

  /* ---------- left-rail step controls ---------- */
  const controls = (
    <AnimatePresence mode="wait">
      <motion.div
        key={step}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.2 }}
        className="space-y-5"
      >
        {/* STEP 1 — Focus */}
        {step === 0 && (
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-[#14362a]">What do you treat?</h3>
              <p className="mt-1 text-xs text-muted-foreground">We pre-selected these from your profile — adjust only if needed.</p>
            </div>
            {loadingProfile ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading your details…</div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {Array.from(new Set([...CONDITION_OPTIONS, ...conditions])).map(c => {
                  const on = conditions.includes(c);
                  return (
                    <button key={c} type="button" onClick={() => toggleCondition(c)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${on ? 'text-white' : 'bg-card text-foreground hover:bg-muted'}`}
                      style={on ? { backgroundColor: '#23864f', borderColor: '#23864f' } : {}}>
                      {on && <Check className="mr-1 inline h-3 w-3" />}{c}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="border-t pt-4">
              <h3 className="text-sm font-semibold text-[#14362a]">Who do you mostly see?</h3>
              <div className="mt-2.5 grid gap-2">
                {AUDIENCE_OPTIONS.map(a => {
                  const on = audience === a.id;
                  return (
                    <button key={a.id} type="button" onClick={() => setAudience(a.id)}
                      className={`flex items-center gap-2.5 rounded-xl border-2 p-2.5 text-left transition ${on ? 'shadow-sm' : 'hover:bg-muted'}`}
                      style={on ? { borderColor: '#23864f', backgroundColor: '#23864f08' } : { borderColor: 'rgba(0,0,0,0.08)' }}>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: on ? '#23864f' : '#23864f12' }}>
                        <a.icon className="h-4 w-4" style={{ color: on ? '#fff' : '#23864f' }} />
                      </span>
                      <span className="text-sm font-semibold">{a.label}</span>
                      {on && <Check className="ml-auto h-4 w-4" style={{ color: '#23864f' }} />}
                    </button>
                  );
                })}
              </div>
            </div>
            <button type="button" onClick={startBlank} className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-[#23864f]">
              Prefer the advanced editor? Start blank
            </button>
          </div>
        )}

        {/* STEP 2 — Details */}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#14362a]">Confirm the essentials</h3>
              <p className="mt-1 text-xs text-muted-foreground">We pulled these from your profile. Just double-check.</p>
            </div>
            <div className="space-y-3">
              <div>
                <Label htmlFor="pn" className="text-xs">Practice name</Label>
                <Input id="pn" value={practiceName} onChange={e => {
                  setPracticeName(e.target.value);
                  if (!slugEdited) setSlug(slugify(e.target.value));
                }} placeholder="e.g. Riverside Psychiatry" />
              </div>
              <div>
                <Label htmlFor="slug" className="text-xs">Website address</Label>
                <div className="flex items-center gap-1.5">
                  <span className="whitespace-nowrap text-xs text-muted-foreground">/practice/</span>
                  <Input id="slug" value={slug} onChange={e => { setSlug(slugify(e.target.value)); setSlugEdited(true); }} placeholder="riverside-psychiatry" />
                </div>
              </div>
              <SavedAnswerField label="Credentials" saved={savedFacts.has('credentials')} summary={credentials} source="From Practice Information">
                <Label htmlFor="cred" className="text-xs">Credentials</Label>
                <Input id="cred" value={credentials} onChange={e => setCredentials(e.target.value)} placeholder="PMHNP-BC" />
              </SavedAnswerField>
              <SavedAnswerField label="Location & states you serve" saved={savedFacts.any('city', 'states')} summary={[city, statesText].filter(Boolean).join(' · ')} source="From Practice Information" className="space-y-3">
                <AddressCascade fields={["state", "city"]} value={{ state: statesText.split(",")[0]?.trim(), city }} onChange={p => { if (p.state !== undefined) setStatesText(replacePrimaryLocation(statesText, p.state)); if (p.city !== undefined) setCity(p.city); }} />
                <div>
                  <Label htmlFor="states" className="text-xs">States you serve</Label>
                  <StateMultiSelect value={statesText} onChange={setStatesText} />
                </div>
              </SavedAnswerField>
              <div>
                <p className="text-xs font-medium mb-1.5">Saved insurance & payment options</p>
                <SavedInsuranceAnswer value={insuranceText} notSure={insuranceUncertain} />
              </div>
              <SavedAnswerField label="Booking link" saved={savedFacts.has('bookingUrl')} summary={bookingUrl} source="From Practice Information">
                <Label htmlFor="book" className="text-xs">Booking link (optional)</Label>
                <Input id="book" value={bookingUrl} onChange={e => setBookingUrl(e.target.value)} placeholder="https://calendly.com/your-practice" />
              </SavedAnswerField>
            </div>
          </div>
        )}

        {/* STEP 3 — Design */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-[#14362a]">Pick a look</h3>
              <p className="mt-1 text-xs text-muted-foreground">Not sure? Let us design it for you — or steer it with a feeling.</p>
            </div>
            {designPicker}
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );

  /* ---------- Sprout Guide rail: answered questions as bubbles, one open question ---------- */
  const firstName = (providerName || '').trim().split(/\s+/).find(w => !/^(dr|mr|mrs|ms|mx|prof)\.?$/i.test(w)) || '';
  const stateList = statesText.split(',').map(s => s.trim()).filter(Boolean);
  const hasInsurance = insuranceText.split(',').map(s => s.trim()).filter(Boolean).length > 0;

  const answerSummary = (q: number): string => {
    switch (q) {
      case Q_BASICS: return [practiceName || 'Your practice', credentials, city || stateList[0]].filter(Boolean).join(' · ');
      case Q_PRACTICE: return [conditions.length ? conditions.slice(0, 3).join(', ') : '', hasInsurance ? 'insurance saved' : insuranceUncertain ? 'insurance: not sure yet' : '', stateList.length ? `licensed ${stateList.slice(0, 3).join(', ')}` : ''].filter(Boolean).join(' · ') || 'Saved to your practice record';
      case Q_GOAL: return primaryGoal === 'decide' ? 'You decide (picked for me)' : (goals.map(id => GOAL_OPTIONS.find(g => g.id === id)?.label).filter(Boolean).join(' + ') || 'Not chosen');
      case Q_FOCUS: {
        const more = conditions.length > 3 ? ` +${conditions.length - 3}` : '';
        return `${conditions.slice(0, 3).join(', ')}${more} · ${audienceLabel}${decidedFocus ? ' (picked for you)' : ''}`;
      }
      case Q_LOGO: return logoUrl ? 'Logo added' : 'Skipped — clean text header for now';
      case Q_PHOTO: return photoUrl ? 'Photo added' : 'Skipped for now';
      case Q_LOOK: return `${selectedTemplate.name}${proposal ? ' · ' + proposal.notes.slice(0, 2).join(', ') : ''}${decidedDesign ? ' (chosen for you)' : ''}`;
      case Q_CONFIRM: return 'Hours, insurance & booking confirmed';
      default: return '';
    }
  };
  const questionTitle = (q: number): string => {
    switch (q) {
      case Q_BASICS: return 'The basics';
      case Q_PRACTICE: return 'Your practice';
      case Q_GOAL: return 'What visitors should do first';
      case Q_FOCUS: return 'Who you help';
      case Q_LOGO: return 'Logo';
      case Q_PHOTO: return 'Your photo';
      case Q_LOOK: return 'Look & feel';
      case Q_CONFIRM: return 'Hours & insurance';
      default: return '';
    }
  };

  const guideBubble = (text: string) => (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: '#23864f' }}>
        <Leaf className="h-3.5 w-3.5 text-white" />
      </span>
      <p className="rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#14362a] shadow-sm">{text}</p>
    </div>
  );

  const answeredBubbles = (
    <div className="space-y-2">
      {Array.from({ length: Math.max(0, Math.min(guideStep, GUIDE_LAST_QUESTION + 1) - Q_BASICS) }, (_, i) => Q_BASICS + i).map(q => (
        <button key={q} type="button" onClick={() => goTo(q)} disabled={guideStep === Q_BUILD}
          className="group flex w-full items-center gap-2.5 rounded-xl border bg-white px-3 py-2 text-left transition hover:border-[#23864f66] disabled:opacity-70"
          aria-label={`Change ${questionTitle(q)}`}>
          <Check className="h-4 w-4 shrink-0" style={{ color: '#23864f' }} />
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{questionTitle(q)}</span>
            <span className="block truncate text-sm text-[#14362a]">{answerSummary(q)}</span>
          </span>
          {guideStep !== Q_BUILD && <span className="inline-flex items-center gap-1 text-xs font-medium text-[#23864f] opacity-70 group-hover:opacity-100"><Pencil className="h-3 w-3" /> Change</span>}
        </button>
      ))}
    </div>
  );

  const decideChip = (label: string, onClick: () => void) => (
    <button type="button" onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold text-[#23864f] transition hover:bg-[#23864f0d]" style={{ borderColor: '#23864f55' }}>
      <Sparkles className="h-3.5 w-3.5" /> {label}
    </button>
  );

  const guideQuestion = (
    <AnimatePresence mode="wait">
      <motion.div key={guideStep} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }} className="space-y-4">
        {guideStep === Q_INTRO && (
          <div className="space-y-4">
            {guideBubble(`Hi${firstName ? ' ' + firstName : ''}! I'm Sprout Guide. I'll ask a few quick questions, then build your website for you. Nothing is permanent — you can change anything afterwards.`)}
            {guideBubble('Most people finish in about five minutes. If you are unsure about a question, tap “Decide for me” and we’ll pick something sensible you can review later.')}
            {loadingProfile ? (
              <div className="flex items-center gap-2 pl-9 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading your details…</div>
            ) : (
              <div className="pl-9">
                <Button type="button" className="w-full gap-1.5 text-white" style={{ backgroundColor: '#23864f' }} onClick={() => goTo(Q_BASICS)} data-testid="guide-start">
                  Let’s go <ArrowRight className="h-4 w-4" />
                </Button>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                  <button type="button" onClick={useClassic} className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-[#23864f]">Prefer a short form? Use the classic 3-step wizard</button>
                  <button type="button" onClick={startBlank} className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-[#23864f]">Start blank</button>
                </div>
              </div>
            )}
          </div>
        )}

        {guideStep === Q_BASICS && (
          <div className="space-y-4">
            {guideBubble('First, the basics. I pulled these from your Practice Information — just check they look right.')}
            <div className="space-y-3 rounded-xl border bg-white p-3">
              <div>
                <Label htmlFor="g-pn" className="text-xs">Practice name</Label>
                <Input id="g-pn" value={practiceName} onChange={e => { setPracticeName(e.target.value); if (!slugEdited) setSlug(slugify(e.target.value)); }} placeholder="e.g. Riverside Psychiatry" />
              </div>
              <div>
                <Label htmlFor="g-name" className="text-xs">Your name</Label>
                <Input id="g-name" value={providerName} onChange={e => setProviderName(e.target.value)} placeholder="e.g. Jordan Lee" />
              </div>
              <SavedAnswerField label="Credentials" saved={savedFacts.has('credentials')} summary={credentials} source="From Practice Information">
                <Label htmlFor="g-cred" className="text-xs">Credentials</Label>
                <Input id="g-cred" value={credentials} onChange={e => setCredentials(e.target.value)} placeholder="PMHNP-BC" />
              </SavedAnswerField>
              <SavedAnswerField label="Location & states you see patients in" saved={savedFacts.any('city', 'states')} summary={[city, statesText].filter(Boolean).join(' · ')} source="From Practice Information" hint="Answered once in Practice Information — change only if something is different." className="space-y-3">
                <AddressCascade fields={["state", "city"]} value={{ state: stateList[0], city }} onChange={p => { if (p.state !== undefined) setStatesText(replacePrimaryLocation(statesText, p.state)); if (p.city !== undefined) setCity(p.city); }} />
                <div>
                  <Label className="text-xs">States you see patients in</Label>
                  <StateMultiSelect value={statesText} onChange={setStatesText} />
                </div>
              </SavedAnswerField>
              <div className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                Your web address will be <span className="font-semibold text-[#14362a]">/practice/{slug || '…'}</span>{' '}
                <button type="button" onClick={() => setShowAddress(v => !v)} className="font-medium text-[#23864f] underline underline-offset-2">{showAddress ? 'Done' : 'Change'}</button>
                {showAddress && (
                  <div className="mt-2 flex items-center gap-1.5">
                    <span className="whitespace-nowrap">/practice/</span>
                    <Input value={slug} onChange={e => { setSlug(slugify(e.target.value)); setSlugEdited(true); }} placeholder="riverside-psychiatry" className="h-8" />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {guideStep === Q_PRACTICE && (
          <div className="space-y-4">
            {guideBubble('Now a few questions about your practice — one at a time. Tap an answer, or type it in your own words and I\'ll read it. Anything you already saved is shown, not asked again, and it all goes into one practice record your website fills in from.')}
            <PracticeInterview embedded onSwitchToForm={() => guideContinue()} onFinished={() => { setProfileReloads(n => n + 1); guideContinue(); }} />
          </div>
        )}

        {guideStep === Q_GOAL && (
          <div className="space-y-4">
            {guideBubble('How should patients get in touch? Pick everything you want on the site — the first one you tap becomes the main button on every page.')}
            <div className="grid gap-2">
              {GOAL_OPTIONS.map(g => {
                const on = goals.includes(g.id);
                const order = goals.indexOf(g.id);
                return (
                  <button key={g.id} type="button" onClick={() => toggleGoal(g.id)} aria-pressed={on}
                    className={`flex items-center gap-2.5 rounded-xl border-2 bg-white p-2.5 text-left transition ${on ? 'shadow-sm' : 'hover:bg-muted'}`}
                    style={on ? { borderColor: '#23864f', backgroundColor: '#23864f08' } : { borderColor: 'rgba(0,0,0,0.08)' }}>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: on ? '#23864f' : '#23864f12' }}>
                      <g.icon className="h-4 w-4" style={{ color: on ? '#fff' : '#23864f' }} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-[#14362a]">
                        {g.label}
                        {order === 0 && goals.length > 1 ? <span className="ml-1.5 rounded-full bg-[#23864f] px-1.5 py-0.5 text-[10px] font-semibold text-white">Main button</span> : null}
                      </span>
                      <span className="block text-xs text-muted-foreground">{g.hint}</span>
                    </span>
                    {on && <Check className="ml-auto h-4 w-4" style={{ color: '#23864f' }} />}
                  </button>
                );
              })}
            </div>
            {goals.includes('book') && (
              <SavedAnswerField label="Booking link" saved={savedFacts.has('bookingUrl')} summary={bookingUrl} source="From Practice Information" hint="Already on file — the Book button uses this link." className="rounded-xl border bg-white p-3">
                <Label htmlFor="g-book" className="text-xs">Your booking link (optional — add it later if you don’t have one yet)</Label>
                <Input id="g-book" value={bookingUrl} onChange={e => setBookingUrl(e.target.value)} placeholder="https://calendly.com/your-practice" />
              </SavedAnswerField>
            )}
            {goals.includes('call') && (
              <SavedAnswerField label="Phone number" saved={savedFacts.has('phone')} summary={phone} source="From Practice Information" hint="Already on file — the Call button uses this number." className="rounded-xl border bg-white p-3">
                <Label htmlFor="g-phone" className="text-xs">Phone number patients should call</Label>
                <PhoneInput id="g-phone" value={phone} onValueChange={setPhone} />
              </SavedAnswerField>
            )}
            {decideChip(primaryGoal === 'decide' ? 'You’ll decide for me ✓' : 'Decide for me', () => chooseGoal('decide'))}
          </div>
        )}

        {guideStep === Q_FOCUS && (
          <div className="space-y-4">
            {guideBubble(conditions.length ? 'Who do you help? I pre-selected these from your profile — tap to adjust.' : 'Who do you help? Tap everything you treat. Not sure yet? I can pick a sensible starting set for you to review later.')}
            <div className="flex flex-wrap gap-2">
              {Array.from(new Set([...CONDITION_OPTIONS, ...conditions])).map(c => {
                const on = conditions.includes(c);
                return (
                  <button key={c} type="button" onClick={() => { toggleCondition(c); setDecidedFocus(false); }}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${on ? 'text-white' : 'bg-white text-foreground hover:bg-muted'}`}
                    style={on ? { backgroundColor: '#23864f', borderColor: '#23864f' } : {}}>
                    {on && <Check className="mr-1 inline h-3 w-3" />}{c}
                  </button>
                );
              })}
            </div>
            <div>
              <p className="text-xs font-semibold text-[#14362a]">Mostly…</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {AUDIENCE_OPTIONS.map(a => {
                  const on = audience === a.id;
                  return (
                    <button key={a.id} type="button" onClick={() => setAudience(a.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${on ? 'text-white' : 'bg-white text-foreground hover:bg-muted'}`}
                      style={on ? { backgroundColor: '#23864f', borderColor: '#23864f' } : {}}>
                      <a.icon className="h-3.5 w-3.5" /> {a.label}
                    </button>
                  );
                })}
              </div>
            </div>
            {decidedFocus && <p className="flex items-start gap-1.5 text-xs text-amber-700"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> These were picked for you — you’ll be reminded to confirm them before publishing.</p>}
            {decideChip('Decide for me', decideFocusForMe)}
          </div>
        )}

        {guideStep === Q_LOGO && (
          <div className="space-y-4">
            {guideBubble(logoUrl ? 'I found your logo in Practice Information. Keep it, swap it, or let me draw a fresh one.' : 'Do you have a logo? Upload it and I’ll place it in your header. No logo? I can make one around your practice name — or skip and use a clean text header.')}
            <SproutGuideMediaStep kind="logo" value={logoUrl} onChange={changeLogo} practiceName={practiceName} specialty={conditions.slice(0, 3).join(', ')} brandColor={brandColor || designTemplate.primaryColor}
              aiRemaining={Math.max(0, AI_LOGO_CAP - aiLogoUsed)} onAiUsed={() => setAiLogoUsed(n => n + 1)} />
          </div>
        )}

        {guideStep === Q_PHOTO && (
          <div className="space-y-4">
            {guideBubble(photoUrl ? 'Here’s the photo of you we have on file. Keep it or choose another.' : 'A photo of you goes a long way — patients want to see who they’ll be talking to. A phone photo in good light is perfect. You can skip this and add one later.')}
            <SproutGuideMediaStep kind="photo" value={photoUrl} onChange={url => { setPhotoUrl(url); }} practiceName={practiceName} />
          </div>
        )}

        {guideStep === Q_LOOK && (
          <div className="space-y-4">
            {guideBubble('Now the look. Tap “Decide for me” and I’ll choose a coordinated design, steer it by feeling, or browse every look. The preview updates as you go.')}
            {decideChip('Decide for me', decideLookForMe)}
            <div className="space-y-5">{designPicker}</div>
          </div>
        )}

        {guideStep === Q_CONFIRM && (
          <div className="space-y-4">
            {guideBubble('Last one. These come from your Practice Information — if anything is off, you can fix it there any time and your site updates.')}
            <div className="space-y-3 rounded-xl border bg-white p-3">
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#14362a]">Office hours</p>
                  <p className="text-sm text-[#14362a]">{officeHours || <span className="text-muted-foreground">Not added yet — your site will say “contact us for availability”.</span>}</p>
                </div>
              </div>
              <div className="border-t pt-3">
                <p className="mb-1.5 text-xs font-semibold text-[#14362a]">Insurance &amp; payment</p>
                <SavedInsuranceAnswer value={insuranceText} notSure={insuranceUncertain} />
              </div>
              <div className="border-t pt-3">
                <SavedAnswerField label="Booking link" saved={savedFacts.has('bookingUrl')} summary={bookingUrl} source="From Practice Information" compact>
                  <Label htmlFor="g-book2" className="text-xs">Booking link (optional)</Label>
                  <Input id="g-book2" value={bookingUrl} onChange={e => setBookingUrl(e.target.value)} placeholder="https://calendly.com/your-practice" />
                </SavedAnswerField>
              </div>
              <div className="border-t pt-3">
                <SavedAnswerField label="Phone number" saved={savedFacts.has('phone')} summary={phone} source="From Practice Information" compact>
                  <Label htmlFor="g-phone2" className="text-xs">Phone number (optional)</Label>
                  <PhoneInput id="g-phone2" value={phone} onValueChange={setPhone} />
                </SavedAnswerField>
              </div>
              <Link href="/practice-info" className="inline-flex items-center gap-1 text-xs font-medium text-[#23864f] underline underline-offset-4">Edit in Practice Information</Link>
            </div>
            <p className="flex items-center gap-2 rounded-lg bg-[#23864f0d] px-3 py-2 text-xs text-[#14362a]">
              <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: '#047857' }} />
              Street address and ZIP stay private unless you choose to show them later.
            </p>
          </div>
        )}

        {guideStep === Q_BUILD && (
          <div className="space-y-4">
            {guideBubble(buildError ? 'Hmm, that didn’t go through. Your answers are safe — try again.' : 'Building your website now. This takes a moment — here’s what I’m doing.')}
            <ul className="space-y-2 rounded-xl border bg-white p-3">
              {BUILD_LINES.map((line, i) => {
                const done = buildLine > i || (!generating && !buildError);
                const active = generating && buildLine === i;
                return (
                  <li key={line} className="flex items-center gap-2.5 text-sm">
                    {done ? <Check className="h-4 w-4 shrink-0" style={{ color: '#23864f' }} /> : active ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" style={{ color: '#23864f' }} /> : <CircleDashed className="h-4 w-4 shrink-0 text-muted-foreground/60" />}
                    <span className={done || active ? 'text-[#14362a]' : 'text-muted-foreground'}>{line}</span>
                  </li>
                );
              })}
            </ul>
            {buildError && (
              <Button type="button" className="w-full gap-1.5 text-white" style={{ backgroundColor: '#23864f' }} onClick={retryBuild}><RefreshCw className="h-4 w-4" /> Try again</Button>
            )}
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );

  const guideControls = (
    <div className="space-y-4">
      {guideStep > Q_INTRO && answeredBubbles}
      {guideQuestion}
    </div>
  );

  const chatComposer = CHAT_QUESTIONS.has(GUIDE_IDS[guideStep]) ? (
    <div className="border-t bg-[#f6faf7] px-3 pb-2 pt-2">
      {chatReply && (
        <p className="mb-1.5 flex items-start gap-1.5 text-xs text-[#14362a]" aria-live="polite">
          <Leaf className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: '#23864f' }} /> <span>{chatReply}</span>
        </p>
      )}
      <form className="flex items-center gap-2" onSubmit={e => { e.preventDefault(); void sendChat(); }}>
        <Input value={chatText} onChange={e => setChatText(e.target.value)} disabled={chatBusy}
          placeholder={guideStep === Q_GOAL ? 'Or just tell me, e.g. "book online and call me"' : guideStep === Q_FOCUS ? 'Or type it, e.g. "anxiety and ADHD, adults, mostly telehealth"' : 'Or type your answer here…'}
          aria-label="Type your answer to the guide" className="h-9 bg-white text-sm" data-testid="guide-chat-input" />
        <Button type="submit" size="sm" variant="outline" disabled={chatBusy || !chatText.trim()} className="h-9 gap-1 border-[#23864f55] text-[#23864f]" aria-label="Send">
          {chatBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </form>
    </div>
  ) : null;

  const guideFooter = guideStep === Q_INTRO || guideStep === Q_BUILD ? null : (
    <div className="bg-white">
    {chatComposer}
    <div className="flex items-center justify-between gap-2 border-t bg-white p-3">
      <Button variant="ghost" onClick={guideBack} className="gap-1.5"><ArrowLeft className="h-4 w-4" /> Back</Button>
      <div className="flex items-center gap-2">
        {(guideStep === Q_LOGO || guideStep === Q_PHOTO) && (
          <Button variant="ghost" onClick={() => guideContinue(true)} data-testid="guide-skip">Skip for now</Button>
        )}
        {guideStep === Q_PRACTICE ? (
          <Button variant="ghost" onClick={() => guideContinue(true)} data-testid="guide-practice-later">Finish the rest later</Button>
        ) : guideStep === Q_CONFIRM ? (
          <Button className="gap-2 text-white" style={{ backgroundColor: '#23864f' }} onClick={() => guideContinue()} disabled={!guideCanContinue} data-testid="wizard-generate">
            <Wand2 className="h-4 w-4" /> Build my website
          </Button>
        ) : (
          <Button className="gap-1.5 text-white" style={{ backgroundColor: '#23864f' }} onClick={() => guideContinue()} disabled={!guideCanContinue} data-testid="wizard-continue">
            {guideStep < furthest ? 'Save change' : 'Continue'} <ArrowRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
    </div>
  );

  const guideProgress = guideStep >= Q_BASICS && guideStep <= Q_CONFIRM ? `Question ${guideStep} of ${GUIDE_LAST_QUESTION}` : guideStep === Q_BUILD ? 'Building…' : '';

  const exitPromptModal = exitPrompt && (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/30 p-4" role="dialog" aria-modal="true" aria-label="Leave the guide?">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <h3 className="text-base font-semibold text-[#14362a]">Leave for now?</h3>
        <p className="mt-1 text-sm text-muted-foreground">I can keep your answers so you pick up right here next time.</p>
        <div className="mt-4 grid gap-2">
          <Button type="button" className="gap-1.5 text-white" style={{ backgroundColor: '#23864f' }} onClick={saveAndExit}><Save className="h-4 w-4" /> Save &amp; exit</Button>
          <Button type="button" variant="outline" onClick={() => setExitPrompt(false)}>Keep building</Button>
          <button type="button" onClick={leaveWithoutSaving} className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-red-600">Leave without saving</button>
        </div>
      </div>
    </div>
  );

  // Soft landing: the three most useful things to look at, from this build's own answers.
  const thingsToCheck = (() => {
    const items: string[] = [];
    if (decidedFocus) items.push(`Confirm the concerns we picked for you (${DECIDE_CONDITIONS.join(', ')}) — keep only what you treat.`);
    if (goals.includes('book') && !bookingUrl.trim()) items.push('Add your booking link so the Book button works.');
    if (goals.includes('call') && !phone.trim()) items.push('Add your phone number in Practice Information so the Call button works.');
    if (!photoUrl) items.push('Add a photo of you — sites with a face get more enquiries.');
    if (!logoUrl) items.push('Add a logo, or keep the clean text header.');
    if (!hasInsurance) items.push('Confirm your insurance and payment options in Practice Information.');
    if (!officeHours) items.push('Add your office hours in Practice Information.');
    items.push('Read your About section out loud — it is written from your facts; make it sound like you.');
    return items.slice(0, 3);
  })();

  /* ---------- big live preview panel ---------- */
  const preview = (
    effectiveDevice === 'mobile' ? (
      <div className="mx-auto w-[390px] max-w-full overflow-hidden rounded-[2rem] border-4 border-slate-800 bg-white shadow-xl">
        <TemplatePreviewFrame template={designTemplate} mode="mobile" personalize={personalize} />
      </div>
    ) : (
      <div className="mx-auto max-w-[1100px] overflow-hidden rounded-xl border bg-white shadow-sm">
        <TemplatePreviewFrame template={designTemplate} mode="desktop" personalize={personalize} />
      </div>
    )
  );

  /* ---------- header ---------- */
  const dotLabels = ['Focus', 'Details', 'Design'];
  const header = (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-white px-3 sm:px-5">
      <button type="button" onClick={requestExit} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
        <X className="h-5 w-5" />
      </button>
      {mode === 'guide' ? (
        <p className="flex min-w-0 items-center gap-1.5 truncate text-sm font-semibold text-[#14362a]">
          <Leaf className="h-4 w-4" style={{ color: '#23864f' }} /> Sprout Guide
        </p>
      ) : (
        <p className="flex min-w-0 items-center gap-1.5 truncate text-sm font-semibold text-[#14362a]">
          <Wand2 className="h-4 w-4" style={{ color: '#23864f' }} /> Build your website
        </p>
      )}
      <div className="ml-auto flex items-center gap-1.5">
        {mode === 'guide' && step !== SUCCESS_STEP && guideProgress && (
          <span className="text-xs font-semibold text-muted-foreground" aria-live="polite">{guideProgress}</span>
        )}
        {mode === 'classic' && dotLabels.map((label, i) => {
          const active = i === step; const done = i < step || step === SUCCESS_STEP;
          return (
            <span key={label} className="flex items-center gap-1.5">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${done || active ? 'text-white' : 'text-muted-foreground'}`}
                style={{ backgroundColor: done || active ? '#23864f' : 'rgba(0,0,0,0.06)' }}>
                {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className={`hidden text-xs font-semibold sm:inline ${active ? 'text-[#14362a]' : 'text-muted-foreground'}`}>{label}</span>
              {i < dotLabels.length - 1 && <span className="h-px w-4 bg-muted" />}
            </span>
          );
        })}
      </div>
    </header>
  );

  /* ---------- footer ---------- */
  const footer = (
    <div className="flex items-center justify-between gap-2 border-t bg-white p-3">
      {step === 0 ? (
        <Button variant="ghost" onClick={exit}>Cancel</Button>
      ) : (
        <Button variant="ghost" onClick={back} className="gap-1.5"><ArrowLeft className="h-4 w-4" /> Back</Button>
      )}
      {step < STEPS.length - 1 ? (
        <Button className="gap-1.5" style={{ backgroundColor: '#23864f' }} onClick={next} disabled={!canNext} data-testid="wizard-continue">
          Next <ArrowRight className="h-4 w-4" />
        </Button>
      ) : (
        <Button className="gap-2" style={{ backgroundColor: '#23864f' }} onClick={generate} disabled={!canNext || generating} data-testid="wizard-generate">
          {generating ? <><Loader2 className="h-4 w-4 animate-spin" /> Building…</> : <><Wand2 className="h-4 w-4" /> Build my website</>}
        </Button>
      )}
    </div>
  );

  /* ---------- device toggle ---------- */
  const deviceToggle = !isMobile && (
    <div className="mb-4 flex items-center justify-center gap-1 rounded-lg border bg-white p-1 shadow-sm" style={{ width: 'fit-content', marginInline: 'auto' }}>
      <button type="button" onClick={() => setDevice('desktop')}
        className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${device === 'desktop' ? 'bg-[#23864f] text-white' : 'text-muted-foreground hover:bg-muted'}`}>
        <Monitor className="h-4 w-4" /> Desktop
      </button>
      <button type="button" onClick={() => setDevice('mobile')}
        className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${device === 'mobile' ? 'bg-[#23864f] text-white' : 'text-muted-foreground hover:bg-muted'}`}>
        <Smartphone className="h-4 w-4" /> Mobile
      </button>
    </div>
  );

  /* ---------- success ---------- */
  const successView = mode === 'guide' ? (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-6">
      <div className="w-full max-w-md rounded-2xl border-2 bg-white p-8 shadow-sm" style={{ borderColor: '#23864f22' }}>
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 15 }}
          className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full"
          style={{ backgroundColor: '#23864f15' }}
        >
          <Check className="h-8 w-8" style={{ color: '#23864f' }} />
        </motion.div>
        <h2 className="text-center font-display text-2xl font-bold text-[#14362a]">Your website is ready! 🎉</h2>
        <p className="mx-auto mt-2 max-w-md text-center text-sm text-muted-foreground">
          {firstName ? `Nice work, ${firstName}. ` : ''}Nothing is public yet — you decide when to publish.
        </p>
        <div className="mt-5 rounded-xl border bg-[#f6f7fb] p-4 text-left">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{thingsToCheck.length} things to check</p>
          <ol className="mt-2 space-y-2">
            {thingsToCheck.map((item, i) => (
              <li key={item} className="flex gap-2 text-sm text-[#14362a]">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ backgroundColor: '#23864f' }}>{i + 1}</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-6 flex flex-col items-center gap-2">
          <Button size="lg" className="gap-2 text-white" style={{ backgroundColor: '#23864f' }} onClick={() => { emitGuideEvent('review_opened'); onComplete(draftSource); }} data-testid="guide-review">
            Review my website <ArrowRight className="h-4 w-4" />
          </Button>
          <p className="text-xs text-muted-foreground">You can change any section, or open the full editor, from the review page.</p>
        </div>
      </div>
    </div>
  ) : (
    <div className="flex min-h-0 flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border-2 bg-white p-8 text-center shadow-sm" style={{ borderColor: '#23864f22' }}>
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 15 }}
          className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full"
          style={{ backgroundColor: '#23864f15' }}
        >
          <Check className="h-8 w-8" style={{ color: '#23864f' }} />
        </motion.div>
        <h2 className="font-display text-2xl font-bold">Your website draft is ready! 🎉</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          {draftSource === 'ai'
            ? <>We wrote your first draft from your answers — your name, your focus areas, your area. Review it, tweak anything, then publish.</>
            : <>We built <span className="font-semibold">{selectedTemplate.name}</span> with your details. In the review you can have AI write it in your voice with one click.</>}
        </p>
        <div className="mt-6">
          <Button size="lg" className="gap-2" style={{ backgroundColor: '#23864f' }} onClick={() => onComplete(draftSource)}>
            Review my website <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  const railControls = mode === 'guide' ? guideControls : controls;
  const railFooter = mode === 'guide' ? guideFooter : footer;

  const overlay = (
    <div className="fixed inset-0 z-[70] flex flex-col bg-[#f6f7fb]" role="dialog" aria-modal="true" aria-label={mode === 'guide' ? 'Sprout Guide' : 'Build your website'}>
      {header}

      {step === SUCCESS_STEP ? successView : isMobile ? (
        /* Mobile: preview on top, controls below, footer. */
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 overflow-hidden border-b bg-slate-100 p-3" style={{ height: '40vh' }}>
            <div className="h-full overflow-y-auto">{preview}</div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">{railControls}</div>
          {railFooter}
        </div>
      ) : (
        /* Desktop: slim control rail + large live preview filling the page. */
        <div className="flex min-h-0 flex-1">
          <aside className="flex w-[400px] shrink-0 flex-col border-r bg-white">
            <div className="min-h-0 flex-1 overflow-y-auto p-5">{railControls}</div>
            {railFooter}
          </aside>
          <main className="min-h-0 flex-1 overflow-y-auto bg-slate-100 p-6">
            {deviceToggle}{preview}
          </main>
        </div>
      )}

      <TemplatePreviewModal
        canUsePremium={canUseAi}
        template={previewTemplate}
        open={!!previewTemplate}
        onOpenChange={(o) => { if (!o) setPreviewTemplate(null); }}
        onSelect={switchTheme}
        selectLabel={previewingCurrent ? 'Keep this theme' : 'Use this theme'}
        personalize={personalize}
      />
      {exitPromptModal}
    </div>
  );

  return createPortal(overlay as any, document.body) as unknown as JSX.Element;
}
