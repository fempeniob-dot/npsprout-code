'use client';
import { AddressCascade } from '@/components/address-cascade';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Wand2, Loader2, CheckCircle2, ExternalLink, Sparkles,
  Globe, FileText, Search, Palette, Rocket, ArrowRight, ArrowLeft, X, MapPin, Users, Star, Target, Check,
  Smartphone, Monitor, Pencil, Send, Stethoscope, MessageSquarePlus,
  Camera, Building2, Upload, User, Trash2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import Link from 'next/link';

interface ServiceItem { name: string; description: string; }
interface ExpectStep { title: string; description: string; }

interface GeneratedSite {
  heroTitle: string;
  heroSubtitle: string;
  aboutContent: string;
  servicesList: ServiceItem[];
  whatToExpect: ExpectStep[];
  faqItems: { question: string; answer: string }[];
  theme: string;
  tone: string;
  primaryColor: string;
  heroImageUrl: string;
  providerPhotoUrl: string;
  ctaLabel: string;
  metaTitle: string;
  metaDescription: string;
  enabledSections: string[];
  servicePages: { title: string; slug: string; heroHeadline: string; content: string }[];
  city: string;
}

interface Props {
  onPublished?: () => void;
  alreadyPublished?: boolean;
}

const LOADING_STEPS = [
  { icon: FileText, label: 'Writing your homepage...' },
  { icon: Globe, label: 'Building your service pages...' },
  { icon: Search, label: 'Optimizing for local search...' },
  { icon: Palette, label: 'Designing your look & feel...' },
];

const SPECIALTY_OPTIONS = [
  'Anxiety', 'Depression', 'ADHD', 'Bipolar Disorder', 'PTSD & Trauma',
  'Medication Management', 'Insomnia', 'OCD', 'Postpartum', 'Substance Use', 'Stress & Burnout',
];
const AGE_OPTIONS = ['Adults', 'Teens / Adolescents', 'Children', 'Seniors', 'Couples & Families'];
const CARE_OPTIONS = ['Telehealth', 'In-person', 'Both'];
const GOAL_OPTIONS = ['Get patients to book', 'Build trust & credibility', 'Attract more referrals', 'Showcase my specialties'];

// Map the goal captured at onboarding (User.preferredGoal) to the wizard's goal wording,
// so we confirm what we already know instead of re-asking it.
const GOAL_FROM_PREFERRED: Record<string, string> = {
  patients: 'Get patients to book',
  brand: 'Build trust & credibility',
  referrals: 'Attract more referrals',
  visibility: 'Showcase my specialties',
};
const TONE_OPTIONS = [
  { key: 'warm', label: 'Warm & caring' },
  { key: 'professional', label: 'Clinical & professional' },
  { key: 'approachable', label: 'Friendly & approachable' },
];
const THEME_OPTIONS = [
  { key: 'professional', label: 'Professional', color: '#4254e4' },
  { key: 'calming', label: 'Calming', color: '#4254e4' },
  { key: 'warm', label: 'Warm', color: '#b45309' },
  { key: 'modern', label: 'Modern', color: '#4f46e5' },
  { key: 'nature', label: 'Nature', color: '#047857' },
];

const REFINE_SUGGESTIONS = [
  'Make it warmer',
  'More concise',
  'Sound more professional',
  'Emphasize telehealth',
  'Stronger call-to-action',
];

// Tap-to-add idea chips — help providers who aren't sure what to type.
const IDEAL_PATIENT_IDEAS = [
  'Working adults with anxiety & burnout',
  'Women navigating life transitions',
  'Teens & young adults',
  'Adults with ADHD',
  'Professionals seeking medication management',
  'Those managing depression',
];
const DIFFERENTIATOR_IDEAS = [
  'Same-week appointments',
  'Evening & weekend telehealth',
  'Medication + therapy in one place',
  'Collaborative, judgment-free care',
  'Personalized treatment plans',
  'Compassionate, unhurried visits',
];

const TOTAL_STEPS = 5;

// Goal-tailored "what's next" hand-off after publishing. Always leads with Google
// readiness, then two tools matched to the provider's stated goal. Connects the
// website builder to the rest of the growth system.
type NextStep = { title: string; desc: string; href: string; icon: any };
const GOOGLE_STEP: NextStep = {
  title: 'Get found on Google',
  desc: 'Claim and optimize your Google Business Profile so nearby patients find you first.',
  href: '/get-found-on-google',
  icon: Search,
};
const GOAL_NEXT_STEPS: Record<string, NextStep[]> = {
  'Get patients to book': [
    GOOGLE_STEP,
    { title: 'Turn on Review Booster', desc: 'More 5-star reviews lift your ranking and win more bookings.', href: '/reviews', icon: Star },
    { title: 'Polish your Psychology Today profile', desc: 'The directory most patients use to find and book psychiatric care.', href: '/psych-today', icon: Stethoscope },
  ],
  'Build trust & credibility': [
    GOOGLE_STEP,
    { title: 'Collect patient reviews', desc: 'Real reviews are the strongest trust signal a practice can show.', href: '/reviews', icon: Star },
    { title: 'Strengthen your provider bio', desc: 'A warm, credible bio turns visitors into confident first calls.', href: '/bio-generator', icon: User },
  ],
  'Attract more referrals': [
    { title: 'Build your referral network', desc: 'Organize and nurture the clinicians who send you patients.', href: '/referrals', icon: Users },
    GOOGLE_STEP,
    { title: 'Polish your Psychology Today profile', desc: 'Referrers and patients both check your directory listing.', href: '/psych-today', icon: Stethoscope },
  ],
  'Showcase my specialties': [
    GOOGLE_STEP,
    { title: 'Publish authority content', desc: 'Show your expertise in your specialties and get found in search.', href: '/content', icon: FileText },
    { title: 'Polish your Psychology Today profile', desc: 'Highlight your specialties where patients are searching.', href: '/psych-today', icon: Stethoscope },
  ],
};
const DEFAULT_NEXT_STEPS = GOAL_NEXT_STEPS['Get patients to book'];

export function OneClickWebsite({ onPublished, alreadyPublished }: Props) {
  const [open, setOpen] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [step, setStep] = useState(1);
  const [generating, setGenerating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [generated, setGenerated] = useState<GeneratedSite | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);

  // Basics (persisted to profile)
  const [practiceName, setPracticeName] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [zip, setZip] = useState('');
  const [phone, setPhone] = useState('');
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [bookingLink, setBookingLink] = useState('');

  // Known facts already on file (from onboarding + profile) — surfaced to confirm, not re-collect.
  const [providerName, setProviderName] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [profileInsurances, setProfileInsurances] = useState<string[]>([]);
  const [profileYearsExp, setProfileYearsExp] = useState<number | null>(null);
  const [goalPrefilled, setGoalPrefilled] = useState(false);

  // Guided answers
  const [idealPatient, setIdealPatient] = useState('');
  const [ages, setAges] = useState<string[]>([]);
  const [differentiator, setDifferentiator] = useState('');
  const [careModel, setCareModel] = useState('');
  const [primaryGoal, setPrimaryGoal] = useState('');
  const [theme, setTheme] = useState('professional');
  const [tone, setTone] = useState('warm');
  const [includeReferring, setIncludeReferring] = useState(false);

  // Optional photos (public marketing images on the site)
  const [providerPhotoUrl, setProviderPhotoUrl] = useState('');
  const [officePhotoUrl, setOfficePhotoUrl] = useState('');
  const [uploadingProvider, setUploadingProvider] = useState(false);
  const [uploadingOffice, setUploadingOffice] = useState(false);

  // Preview interactions (Phase 3 + 4)
  const [viewMode, setViewMode] = useState<'mobile' | 'desktop'>('mobile');
  const [editing, setEditing] = useState(false);
  const [refineText, setRefineText] = useState('');
  const [refining, setRefining] = useState(false);

  // Conversational quick-start (describe practice in a sentence -> auto-fill wizard)
  const [quickDesc, setQuickDesc] = useState('');
  const [autofilling, setAutofilling] = useState(false);
  const [quickStartUsed, setQuickStartUsed] = useState(false);

  // AI per-field suggestions (practice-specific starter phrases)
  const [aiIdealIdeas, setAiIdealIdeas] = useState<string[]>([]);
  const [aiDiffIdeas, setAiDiffIdeas] = useState<string[]>([]);
  const [suggesting, setSuggesting] = useState<'idealPatient' | 'differentiator' | null>(null);

  const loadProfile = useCallback(async () => {
    setLoadingProfile(true);
    try {
      const res = await fetch('/api/website-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'validate' }),
      });
      const data = await res.json();
      const pr = data?.profile || {};
      setPracticeName(pr.practiceName || '');
      setCity(pr.city || '');
      setStateVal(pr.state || '');
      setZip(pr.zip || '');
      setPhone(pr.phone || '');
      setSpecialties(Array.isArray(pr.specialties) ? pr.specialties : []);
      setBookingLink(pr.bookingLink || '');
      // Known facts we already hold — keep them to confirm (not re-ask).
      setProviderName(pr.providerName || '');
      setProfileBio(pr.bio || '');
      setProfileInsurances(Array.isArray(pr.insurances) ? pr.insurances : []);
      setProfileYearsExp(typeof pr.yearsExperience === 'number' ? pr.yearsExperience : null);
      // Pre-select the site goal from the goal they chose at onboarding — only if they haven't picked one yet.
      const mappedGoal = GOAL_FROM_PREFERRED[pr.preferredGoal];
      if (mappedGoal) {
        setPrimaryGoal((prev) => prev || mappedGoal);
        setGoalPrefilled(true);
      }
    } catch {
      /* soft fail — user can still fill in */
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setStep(1);
      loadProfile();
    }
  }, [open, loadProfile]);

  const toggleFrom = (list: string[], val: string, setter: (v: string[]) => void) => {
    setter(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  };

  // Tap an idea chip to add/remove it from a free-text field (comma-separated).
  const togglePhrase = (current: string, phrase: string, setter: (v: string) => void) => {
    const parts = current.split(',').map((s) => s.trim()).filter(Boolean);
    const exists = parts.some((p) => p.toLowerCase() === phrase.toLowerCase());
    const next = exists
      ? parts.filter((p) => p.toLowerCase() !== phrase.toLowerCase())
      : [...parts, phrase];
    setter(next.join(', '));
  };
  const phraseActive = (current: string, phrase: string) =>
    current.split(',').map((s) => s.trim().toLowerCase()).includes(phrase.toLowerCase());

  // Upload an optional photo (provider headshot or office) to public storage.
  const uploadPhoto = async (
    file: File,
    setUrl: (v: string) => void,
    setBusy: (v: boolean) => void,
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file (JPG, PNG or WEBP).');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.error('Please choose an image under 15MB.');
      return;
    }
    setBusy(true);
    try {
      const presign = await fetch('/api/website-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'presign', fileName: file.name, contentType: file.type }),
      });
      const pdata = await presign.json();
      if (!presign.ok) throw new Error(pdata?.error || 'Upload failed');

      const put = await fetch(pdata.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      });
      if (!put.ok) throw new Error('Upload failed');

      const complete = await fetch('/api/website-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'complete', cloud_storage_path: pdata.cloud_storage_path, contentType: file.type }),
      });
      const cdata = await complete.json();
      if (!complete.ok) throw new Error(cdata?.error || 'Upload failed');

      setUrl(cdata.url);
      // Keep any live preview in sync.
      setGenerated((g) => (g ? { ...g } : g));
      toast.success('Photo uploaded!');
    } catch (e: any) {
      toast.error(e?.message || 'Could not upload your photo. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const step1Valid = practiceName.trim().length >= 2 && city.trim().length >= 2 && specialties.length > 0;

  // Conversational quick-start: turn one sentence into pre-filled wizard answers.
  const runAutofill = async () => {
    const text = quickDesc.trim();
    if (text.length < 8 || autofilling) return;
    setAutofilling(true);
    try {
      const res = await fetch('/api/website-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'autofill', description: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not read that. Try rephrasing.');
      const f = data?.fields || {};
      if (f.idealPatient) setIdealPatient(f.idealPatient);
      if (f.differentiator) setDifferentiator(f.differentiator);
      if (Array.isArray(f.agesServed) && f.agesServed.length) setAges(f.agesServed);
      if (f.careModel) setCareModel(f.careModel);
      if (f.primaryGoal) setPrimaryGoal(f.primaryGoal);
      if (f.theme) setTheme(f.theme);
      if (f.tone) setTone(f.tone);
      if (Array.isArray(f.specialties) && f.specialties.length) {
        setSpecialties((prev) => Array.from(new Set([...prev, ...f.specialties])));
      }
      setQuickStartUsed(true);
      toast.success('Filled in from your description! Review each step, then generate.');
      // Jump to the first content step so the provider can review the AI's answers.
      setStep(step1Valid ? 2 : 1);
    } catch (e: any) {
      toast.error(e?.message || 'Could not read that. Please try rephrasing.');
    } finally {
      setAutofilling(false);
    }
  };

  // AI per-field suggestions — beats the blank-page problem with practice-specific ideas.
  const runSuggest = async (field: 'idealPatient' | 'differentiator') => {
    if (suggesting) return;
    setSuggesting(field);
    try {
      const res = await fetch('/api/website-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'suggest',
          field,
          context: { agesServed: ages, careModel },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not fetch suggestions.');
      const list: string[] = Array.isArray(data?.suggestions) ? data.suggestions : [];
      if (!list.length) throw new Error('No suggestions came back. Try again.');
      if (field === 'idealPatient') setAiIdealIdeas(list);
      else setAiDiffIdeas(list);
    } catch (e: any) {
      toast.error(e?.message || 'Could not fetch suggestions. Please try again.');
    } finally {
      setSuggesting(null);
    }
  };

  const saveProfile = async () => {
    const res = await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        practiceName: practiceName.trim(),
        specialties,
        serviceCities: city.trim() ? [city.trim()] : [],
        states: stateVal.trim() ? [stateVal.trim()] : [],
        zipCode: zip.trim() || null,
        phone: phone.trim() || null,
        bookingLink: bookingLink.trim() || null,
      }),
    });
    if (!res.ok) throw new Error('Could not save your details. Please try again.');
  };

  const runGenerate = async () => {
    setGenerating(true);
    setGenerated(null);
    setPublishedUrl(null);
    setStepIndex(0);

    const stepTimer = setInterval(() => {
      setStepIndex((i) => (i < LOADING_STEPS.length - 1 ? i + 1 : i));
    }, 1800);

    try {
      // Persist the essentials first so "garbage in" is impossible.
      await saveProfile();

      const res = await fetch('/api/website-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'generate',
          quickAnswers: {
            idealPatient: idealPatient.trim() || undefined,
            differentiator: differentiator.trim() || undefined,
            primaryGoal: primaryGoal.trim() || undefined,
            agesServed: ages.length ? ages.join(', ') : undefined,
            careModel: careModel || undefined,
            includeReferringProviders: includeReferring || undefined,
            theme,
            tone,
          },
        }),
      });
      const data = await res.json();
      if (res.status === 422 && data?.error === 'incomplete_profile') {
        clearInterval(stepTimer);
        setGenerating(false);
        setStep(1);
        toast.error(data?.message || 'Please complete your practice basics first.');
        return;
      }
      if (!res.ok) throw new Error(data?.error || 'Generation failed');
      setGenerated({
        ...data.generated,
        providerPhotoUrl: providerPhotoUrl || data.generated.providerPhotoUrl || '',
        heroImageUrl: officePhotoUrl || data.generated.heroImageUrl || '',
      });
      toast.success('Your website is ready to preview!');
    } catch (e: any) {
      toast.error(e?.message || 'Could not generate your website. Please try again.');
    } finally {
      clearInterval(stepTimer);
      setGenerating(false);
    }
  };

  const runPublish = async () => {
    if (!generated) return;
    setPublishing(true);
    try {
      const res = await fetch('/api/website-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'publish',
          generated: {
            ...generated,
            providerPhotoUrl: providerPhotoUrl || generated.providerPhotoUrl || '',
            heroImageUrl: officePhotoUrl || generated.heroImageUrl || '',
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Publish failed');
      setPublishedUrl(data.url);
      toast.success('Your website is live!');
      onPublished?.();
    } catch (e: any) {
      toast.error(e?.message || 'Could not publish. Please try again.');
    } finally {
      setPublishing(false);
    }
  };

  const runRefine = async (instruction: string) => {
    const text = (instruction || '').trim();
    if (!text || !generated || refining) return;
    setRefining(true);
    try {
      const res = await fetch('/api/website-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'refine', generated, instruction: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not apply that change.');
      setGenerated(data.generated);
      setRefineText('');
      toast.success('Updated! Review your changes in the preview.');
    } catch (e: any) {
      toast.error(e?.message || 'Could not apply that change. Please try rephrasing.');
    } finally {
      setRefining(false);
    }
  };

  // Inline-edit helpers (Phase 4)
  const patchGenerated = (patch: Partial<GeneratedSite>) =>
    setGenerated((g) => (g ? { ...g, ...patch } : g));
  const patchService = (i: number, patch: Partial<ServiceItem>) =>
    setGenerated((g) => {
      if (!g) return g;
      const arr = [...g.servicesList];
      arr[i] = { ...arr[i], ...patch };
      return { ...g, servicesList: arr };
    });
  const patchExpect = (i: number, patch: Partial<ExpectStep>) =>
    setGenerated((g) => {
      if (!g) return g;
      const arr = [...g.whatToExpect];
      arr[i] = { ...arr[i], ...patch };
      return { ...g, whatToExpect: arr };
    });

  const reset = () => {
    setGenerated(null);
    setPublishedUrl(null);
    setStep(1);
    setEditing(false);
    setRefineText('');
    setOpen(false);
  };

  // Collapsed entry card
  if (!open) {
    return (
      <Card id="easy-start" className="scroll-mt-24 border-0 shadow-lg overflow-hidden" style={{ background: 'linear-gradient(135deg, #23864f 0%, #1c6d41 100%)' }}>
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
                <Wand2 className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-white font-bold text-lg leading-tight">Generate my whole website</h3>
                <p className="text-white/80 text-sm mt-1 max-w-md">
                  Answer a few quick questions and we build your homepage, service pages, FAQs, and local SEO — then you publish. No writing required.
                </p>
              </div>
            </div>
            <Button
              size="lg"
              onClick={() => setOpen(true)}
              className="bg-white text-[#23864f] hover:bg-white/90 font-semibold w-full sm:w-auto flex-shrink-0"
            >
              <Sparkles className="w-4 h-4 mr-2" />
              {alreadyPublished ? 'Regenerate my website' : 'Generate my website'}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const pct = Math.round((step / TOTAL_STEPS) * 100);

  return (
    <Card id="easy-start" className="scroll-mt-24 border-2 shadow-lg" style={{ borderColor: '#23864f' }}>
      <CardContent className="p-4 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Wand2 className="w-5 h-5" style={{ color: '#23864f' }} />
            <h3 className="font-bold text-lg">Generate my whole website</h3>
          </div>
          <Button variant="ghost" size="icon" onClick={reset} className="h-8 w-8">
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Success state */}
        {publishedUrl ? (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="py-2">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-9 h-9 text-green-600" />
              </div>
              <h4 className="font-bold text-xl mb-1">Your website is live! 🎉</h4>
              <p className="text-muted-foreground text-sm mb-5">Patients can now find and book you online.</p>
              <div className="flex flex-col sm:flex-row gap-2 justify-center">
                <a href={publishedUrl!} target="_blank" rel="noopener noreferrer">
                  <Button size="lg" className="w-full sm:w-auto" style={{ backgroundColor: '#23864f' }}>
                    <ExternalLink className="w-4 h-4 mr-2" /> View my live website
                  </Button>
                </a>
                <Button size="lg" variant="outline" onClick={reset} className="w-full sm:w-auto">
                  I'll explore later
                </Button>
              </div>
            </div>

            {/* Goal-tailored "what's next" hand-off into the rest of the growth system */}
            {(() => {
              const steps = GOAL_NEXT_STEPS[primaryGoal] || DEFAULT_NEXT_STEPS;
              return (
                <div className="mt-7 pt-6 border-t">
                  <div className="flex items-center gap-2 mb-1">
                    <Rocket className="w-4 h-4" style={{ color: '#23864f' }} />
                    <h5 className="font-bold text-sm">A website alone won't fill your schedule — here's what's next</h5>
                  </div>
                  <p className="text-xs text-muted-foreground mb-4">
                    {primaryGoal ? <>Based on your goal to <span className="font-medium">“{primaryGoal.toLowerCase()}”</span>, these are your highest-impact next moves.</> : 'These are your highest-impact next moves to start getting found.'}
                  </p>
                  <div className="space-y-2">
                    {steps.map((s, i) => {
                      const Icon = s.icon;
                      return (
                        <Link key={s.href} href={s.href} onClick={() => setOpen(false)}
                          className="group flex items-center gap-3 rounded-xl border p-3 transition-all hover:shadow-sm"
                          style={{ borderColor: i === 0 ? '#23864f' : undefined, background: i === 0 ? '#6f5fb508' : undefined }}>
                          <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: '#6f5fb512' }}>
                            <Icon className="w-5 h-5" style={{ color: '#23864f' }} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-sm">{s.title}</span>
                              {i === 0 && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full text-white" style={{ backgroundColor: '#23864f' }}>Start here</span>}
                            </div>
                            <p className="text-[11px] text-muted-foreground leading-snug">{s.desc}</p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
                        </Link>
                      );
                    })}
                  </div>
                  <Link href="/dashboard" onClick={() => setOpen(false)}
                    className="mt-3 flex items-center justify-center gap-1.5 text-xs font-medium hover:underline" style={{ color: '#23864f' }}>
                    See all 5 growth channels on your dashboard <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              );
            })()}

            <p className="text-xs text-muted-foreground mt-5 text-center">
              You can fine-tune any text, colors, or sections of your site anytime.
            </p>
          </motion.div>
        ) : generating ? (
          /* Loading state */
          <div className="py-8">
            <div className="max-w-sm mx-auto space-y-3">
              {LOADING_STEPS.map((s, i) => {
                const Icon = s.icon;
                const active = i === stepIndex;
                const done = i < stepIndex;
                return (
                  <div key={i} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors ${active ? 'bg-violet-50 dark:bg-violet-950/30' : ''}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${done ? 'bg-green-100' : active ? 'bg-violet-100' : 'bg-gray-100 dark:bg-gray-800'}`}>
                      {done ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : active ? <Loader2 className="w-4 h-4 text-violet-600 animate-spin" /> : <Icon className="w-4 h-4 text-gray-400" />}
                    </div>
                    <span className={`text-sm ${active ? 'font-medium' : done ? 'text-muted-foreground' : 'text-gray-400'}`}>{s.label}</span>
                  </div>
                );
              })}
            </div>
            <p className="text-center text-xs text-muted-foreground mt-6">This usually takes 20–40 seconds...</p>
          </div>
        ) : generated ? (
          /* ================= PREVIEW + REFINE + INLINE EDIT ================= */
          <div>
            {/* Toolbar: device toggle + edit toggle */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="inline-flex rounded-lg border p-0.5 bg-muted/40">
                {([['mobile', Smartphone, 'Mobile'], ['desktop', Monitor, 'Desktop']] as const).map(([mode, Icon, label]) => {
                  const on = viewMode === mode;
                  return (
                    <button key={mode} type="button" onClick={() => setViewMode(mode)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${on ? 'text-white' : 'text-muted-foreground hover:text-foreground'}`}
                      style={on ? { backgroundColor: '#23864f' } : undefined}>
                      <Icon className="w-3.5 h-3.5" /> {label}
                    </button>
                  );
                })}
              </div>
              <Button variant={editing ? 'default' : 'outline'} size="sm" onClick={() => setEditing((e) => !e)}
                className="h-8" style={editing ? { backgroundColor: '#23864f' } : undefined}>
                <Pencil className="w-3.5 h-3.5 mr-1.5" /> {editing ? 'Done editing' : 'Edit text'}
              </Button>
            </div>

            <div className={`transition-all mx-auto ${viewMode === 'mobile' ? 'max-w-[390px]' : 'max-w-full'}`}>
              <div className="relative rounded-xl border overflow-hidden bg-white dark:bg-gray-900">
                {/* Refining overlay */}
                {refining && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70 dark:bg-black/60 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-2 text-center px-4">
                      <Loader2 className="w-6 h-6 animate-spin" style={{ color: '#23864f' }} />
                      <span className="text-sm font-medium">Applying your change...</span>
                    </div>
                  </div>
                )}

                {/* Hero preview with image */}
                <div className="relative h-40 flex items-end">
                  {generated.heroImageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={generated.heroImageUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
                  )}
                  <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${generated.primaryColor}22 0%, ${generated.primaryColor}dd 100%)` }} />
                  <div className="relative p-5 text-white w-full">
                    <div className="text-[10px] uppercase tracking-wider opacity-80 mb-1">Homepage</div>
                    {editing ? (
                      <div className="space-y-1.5">
                        <input value={generated.heroTitle} onChange={(e) => patchGenerated({ heroTitle: e.target.value })}
                          className="w-full bg-white/95 text-gray-900 rounded-md px-2 py-1 text-sm font-bold" placeholder="Headline" />
                        <input value={generated.heroSubtitle} onChange={(e) => patchGenerated({ heroSubtitle: e.target.value })}
                          className="w-full bg-white/95 text-gray-900 rounded-md px-2 py-1 text-xs" placeholder="Subtitle" />
                        <input value={generated.ctaLabel} onChange={(e) => patchGenerated({ ctaLabel: e.target.value })}
                          className="w-full bg-white/95 text-gray-900 rounded-md px-2 py-1 text-xs" placeholder="Button label" />
                      </div>
                    ) : (
                      <>
                        <h4 className="font-bold text-lg leading-tight">{generated.heroTitle}</h4>
                        <p className="text-sm opacity-90 mt-1">{generated.heroSubtitle}</p>
                        {generated.ctaLabel && (
                          <span className="inline-block mt-2 text-xs font-semibold bg-white/90 text-gray-900 rounded-full px-3 py-1">{generated.ctaLabel}</span>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="p-4 space-y-4 max-h-[420px] overflow-y-auto">
                  {/* About */}
                  {(generated.aboutContent || editing) && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">About</div>
                      {editing ? (
                        <Textarea rows={4} value={generated.aboutContent} onChange={(e) => patchGenerated({ aboutContent: e.target.value })}
                          className="text-sm" placeholder="About your practice..." />
                      ) : (
                        <p className="text-sm text-foreground/80 whitespace-pre-line line-clamp-4">{generated.aboutContent}</p>
                      )}
                    </div>
                  )}

                  {/* Services */}
                  {generated.servicesList?.length > 0 && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Services ({generated.servicesList.length})</div>
                      {editing ? (
                        <div className="space-y-1.5">
                          {generated.servicesList.map((s, i) => (
                            <input key={i} value={s.name} onChange={(e) => patchService(i, { name: e.target.value })}
                              className="w-full rounded-md border bg-background px-2 py-1 text-xs" />
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {generated.servicesList.map((s, i) => (
                            <span key={i} className="text-xs px-2 py-1 rounded-md bg-muted font-medium">{s.name}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* What to expect */}
                  {generated.whatToExpect?.length > 0 && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">What to expect</div>
                      {editing ? (
                        <div className="space-y-1.5">
                          {generated.whatToExpect.map((s, i) => (
                            <input key={i} value={s.title} onChange={(e) => patchExpect(i, { title: e.target.value })}
                              className="w-full rounded-md border bg-background px-2 py-1 text-xs" />
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {generated.whatToExpect.map((s, i) => (
                            <span key={i} className="text-xs px-2 py-1 rounded-md bg-muted font-medium">{i + 1}. {s.title}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Meta row */}
                  <div className="flex flex-wrap gap-4 pt-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><FileText className="w-3.5 h-3.5" /> {generated.faqItems?.length || 0} FAQs</span>
                    <span className="flex items-center gap-1"><Globe className="w-3.5 h-3.5" /> {generated.servicePages?.length || 0} service pages</span>
                    <span className="flex items-center gap-1">
                      <span className="w-3.5 h-3.5 rounded-full border" style={{ backgroundColor: generated.primaryColor }} />
                      {generated.theme} theme
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Refine by conversation */}
            <div className="mt-4 rounded-xl border p-3 bg-muted/30">
              <div className="flex items-center gap-1.5 mb-1">
                <MessageSquarePlus className="w-4 h-4" style={{ color: '#23864f' }} />
                <span className="text-sm font-semibold">Refine with a request</span>
              </div>
              <p className="text-xs text-muted-foreground mb-2.5">Tell us what to change in plain English and we'll rewrite it.</p>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {REFINE_SUGGESTIONS.map((sug) => (
                  <button key={sug} type="button" onClick={() => runRefine(sug)} disabled={refining}
                    className="text-xs px-2.5 py-1 rounded-full border bg-background hover:bg-muted transition-colors disabled:opacity-50">
                    {sug}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input value={refineText} onChange={(e) => setRefineText(e.target.value)} disabled={refining}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); runRefine(refineText); } }}
                  placeholder="e.g. Add a note about evening telehealth hours" className="h-10" />
                <Button onClick={() => runRefine(refineText)} disabled={refining || !refineText.trim()}
                  className="h-10 px-3 text-white flex-shrink-0" style={{ backgroundColor: '#23864f' }}>
                  {refining ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </Button>
              </div>
            </div>

            {/* Sticky publish action */}
            <div className="sticky bottom-0 pt-4 mt-4 bg-gradient-to-t from-background via-background to-transparent">
              <Button
                size="lg"
                onClick={runPublish}
                disabled={publishing || refining}
                className="w-full font-semibold h-12 text-white"
                style={{ backgroundColor: '#23864f' }}
              >
                {publishing ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Rocket className="w-5 h-5 mr-2" />}
                Publish my website
              </Button>
              <button onClick={runGenerate} disabled={refining || publishing} className="w-full text-center text-xs text-muted-foreground mt-2 hover:text-foreground transition-colors disabled:opacity-50">
                Start over & regenerate
              </button>
            </div>
          </div>
        ) : (
          /* ===================== GUIDED WIZARD ===================== */
          <div>
            {/* Progress */}
            <div className="mb-5">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-muted-foreground">Step {step} of {TOTAL_STEPS}</span>
                <span className="text-xs font-medium" style={{ color: '#23864f' }}>{pct}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <motion.div className="h-full rounded-full" style={{ backgroundColor: '#23864f' }} animate={{ width: `${pct}%` }} transition={{ duration: 0.3 }} />
              </div>
            </div>

            {loadingProfile ? (
              <div className="py-10 flex items-center justify-center text-muted-foreground text-sm">
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Loading your profile...
              </div>
            ) : (
              <AnimatePresence mode="wait">
                {/* STEP 1 — Practice basics */}
                {step === 1 && (
                  <motion.div key="s1" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }}>
                    {/* Conversational quick-start — describe the practice once, we fill the rest */}
                    <div className="mb-5 rounded-xl border p-4" style={{ background: 'linear-gradient(135deg,#f0f7fb,#eef2ff)', borderColor: '#6f5fb522' }}>
                      <div className="flex items-center gap-2 mb-1">
                        <MessageSquarePlus className="w-4 h-4" style={{ color: '#23864f' }} />
                        <h4 className="font-semibold text-sm">Quick start <span className="text-[11px] font-normal text-muted-foreground">(optional)</span></h4>
                      </div>
                      <p className="text-xs text-muted-foreground mb-2">Describe your practice in a sentence or two and we'll fill in the whole wizard for you. You can review and tweak every step after.</p>
                      <Textarea
                        rows={2}
                        placeholder="e.g. I'm a PMHNP in Boston offering telehealth for working adults with anxiety, ADHD, and depression, with same-week appointments."
                        value={quickDesc}
                        onChange={(e) => setQuickDesc(e.target.value)}
                        className="bg-white/70"
                      />
                      <div className="flex items-center justify-between mt-2 gap-2">
                        {quickStartUsed ? (
                          <span className="text-[11px] text-emerald-700 flex items-center gap-1"><Check className="w-3 h-3" /> Answers pre-filled — review the steps</span>
                        ) : <span />}
                        <Button
                          size="sm"
                          onClick={runAutofill}
                          disabled={autofilling || quickDesc.trim().length < 8}
                          className="font-semibold text-white flex-shrink-0"
                          style={{ backgroundColor: '#23864f' }}
                        >
                          {autofilling ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Reading...</> : <><Sparkles className="w-4 h-4 mr-1.5" /> Draft my answers</>}
                        </Button>
                      </div>
                    </div>

                    {/* Confirm, don't collect — surface what we already know from onboarding + profile. */}
                    {(providerName || profileBio || profileInsurances.length > 0 || profileYearsExp || goalPrefilled) && (
                      <div className="mb-5 rounded-xl border p-4 bg-emerald-50/60 dark:bg-emerald-950/20" style={{ borderColor: '#05966922' }}>
                        <div className="flex items-center gap-2 mb-1">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <h4 className="font-semibold text-sm">Here's what we already know about your practice</h4>
                        </div>
                        <p className="text-xs text-muted-foreground mb-3">We pulled this from your profile so you don't have to re-enter it. We'll use it automatically — update anything that's off in <Link href="/settings" className="underline font-medium" style={{ color: '#23864f' }}>Settings</Link>.</p>
                        <div className="space-y-1.5">
                          {providerName && (
                            <div className="flex items-start gap-2 text-xs"><Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" /><span><span className="text-muted-foreground">Provider:</span> <span className="font-medium">{providerName}, PMHNP</span></span></div>
                          )}
                          {profileYearsExp ? (
                            <div className="flex items-start gap-2 text-xs"><Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" /><span><span className="text-muted-foreground">Experience:</span> <span className="font-medium">{profileYearsExp} {profileYearsExp === 1 ? 'year' : 'years'}</span> — we'll weave this into your credentials</span></div>
                          ) : null}
                          {profileInsurances.length > 0 && (
                            <div className="flex items-start gap-2 text-xs"><Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" /><span><span className="text-muted-foreground">Insurance:</span> <span className="font-medium">{profileInsurances.slice(0, 4).join(', ')}{profileInsurances.length > 4 ? ` +${profileInsurances.length - 4} more` : ''}</span> — shown on your site</span></div>
                          )}
                          {profileBio && (
                            <div className="flex items-start gap-2 text-xs"><Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" /><span><span className="font-medium">Your bio is on file</span> — we'll draft your About section from it</span></div>
                          )}
                          {goalPrefilled && (
                            <div className="flex items-start gap-2 text-xs"><Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" /><span><span className="text-muted-foreground">Your goal:</span> <span className="font-medium">{primaryGoal}</span> — pre-selected in the last step</span></div>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2 mb-1">
                      <MapPin className="w-4 h-4" style={{ color: '#23864f' }} />
                      <h4 className="font-semibold">Your practice</h4>
                    </div>
                    <p className="text-sm text-muted-foreground mb-4">These appear across your site, so let's get them right.</p>
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Practice name <span className="text-red-500">*</span></Label>
                        <Input placeholder="e.g. Bright Path Psychiatry" value={practiceName} onChange={(e) => setPracticeName(e.target.value)} />
                      </div>
                      <AddressCascade value={{ state: stateVal, city, zip }} onChange={p => { if (p.state !== undefined) setStateVal(p.state); if (p.city !== undefined) setCity(p.city); if (p.zip !== undefined) setZip(p.zip); }} />
                      <div className="grid grid-cols-2 gap-3">
                        
                        <div className="space-y-1">
                          <Label className="text-xs">Phone</Label>
                          <Input placeholder="e.g. (617) 555-0100" value={phone} onChange={(e) => setPhone(e.target.value)} />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">What do you treat? <span className="text-red-500">*</span></Label>
                        <div className="flex flex-wrap gap-1.5">
                          {Array.from(new Set([...SPECIALTY_OPTIONS, ...specialties])).map((opt) => {
                            const on = specialties.includes(opt);
                            return (
                              <button key={opt} type="button" onClick={() => toggleFrom(specialties, opt, setSpecialties)}
                                className={`text-xs px-2.5 py-1.5 rounded-full border transition-colors ${on ? 'text-white border-transparent' : 'bg-background hover:bg-muted'}`}
                                style={on ? { backgroundColor: '#23864f' } : undefined}>
                                {on && <Check className="w-3 h-3 mr-1 inline" />}{opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* STEP 2 — Who you help */}
                {step === 2 && (
                  <motion.div key="s2" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }}>
                    <div className="flex items-center gap-2 mb-1">
                      <Users className="w-4 h-4" style={{ color: '#23864f' }} />
                      <h4 className="font-semibold">Who you help</h4>
                    </div>
                    <p className="text-sm text-muted-foreground mb-4">This helps us speak directly to the patients you want.</p>
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <Label className="text-xs">Describe your ideal patient</Label>
                        <Textarea rows={2} placeholder="e.g. Working adults dealing with anxiety, burnout, and life transitions" value={idealPatient} onChange={(e) => setIdealPatient(e.target.value)} />
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <p className="text-[11px] text-muted-foreground">Not sure what to write? Tap a few to start — then edit freely.</p>
                          <button type="button" onClick={() => runSuggest('idealPatient')} disabled={suggesting === 'idealPatient'}
                            className="text-[11px] font-medium flex items-center gap-1 flex-shrink-0 hover:underline disabled:opacity-60" style={{ color: '#23864f' }}>
                            {suggesting === 'idealPatient' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                            {aiIdealIdeas.length ? 'More ideas' : 'Suggest ideas'}
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {Array.from(new Set([...IDEAL_PATIENT_IDEAS, ...aiIdealIdeas])).map((idea) => {
                            const on = phraseActive(idealPatient, idea);
                            return (
                              <button key={idea} type="button" onClick={() => togglePhrase(idealPatient, idea, setIdealPatient)}
                                className={`text-[11px] px-2.5 py-1 rounded-full border transition-colors ${on ? 'text-white border-transparent' : 'bg-background hover:bg-muted'}`}
                                style={on ? { backgroundColor: '#23864f' } : undefined}>
                                {on ? <Check className="w-3 h-3 mr-1 inline" /> : <span className="mr-0.5">+</span>}{idea}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Ages you serve</Label>
                        <div className="flex flex-wrap gap-1.5">
                          {AGE_OPTIONS.map((opt) => {
                            const on = ages.includes(opt);
                            return (
                              <button key={opt} type="button" onClick={() => toggleFrom(ages, opt, setAges)}
                                className={`text-xs px-2.5 py-1.5 rounded-full border transition-colors ${on ? 'text-white border-transparent' : 'bg-background hover:bg-muted'}`}
                                style={on ? { backgroundColor: '#23864f' } : undefined}>
                                {on && <Check className="w-3 h-3 mr-1 inline" />}{opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* STEP 3 — What's different */}
                {step === 3 && (
                  <motion.div key="s3" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }}>
                    <div className="flex items-center gap-2 mb-1">
                      <Star className="w-4 h-4" style={{ color: '#23864f' }} />
                      <h4 className="font-semibold">What makes you different</h4>
                    </div>
                    <p className="text-sm text-muted-foreground mb-4">Your edge becomes the reason patients choose you.</p>
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <Label className="text-xs">What sets your practice apart?</Label>
                        <Textarea rows={2} placeholder="e.g. Same-week appointments, medication + therapy, evening telehealth hours" value={differentiator} onChange={(e) => setDifferentiator(e.target.value)} />
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <p className="text-[11px] text-muted-foreground">Not sure what to write? Tap a few to start — then edit freely.</p>
                          <button type="button" onClick={() => runSuggest('differentiator')} disabled={suggesting === 'differentiator'}
                            className="text-[11px] font-medium flex items-center gap-1 flex-shrink-0 hover:underline disabled:opacity-60" style={{ color: '#23864f' }}>
                            {suggesting === 'differentiator' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                            {aiDiffIdeas.length ? 'More ideas' : 'Suggest ideas'}
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {Array.from(new Set([...DIFFERENTIATOR_IDEAS, ...aiDiffIdeas])).map((idea) => {
                            const on = phraseActive(differentiator, idea);
                            return (
                              <button key={idea} type="button" onClick={() => togglePhrase(differentiator, idea, setDifferentiator)}
                                className={`text-[11px] px-2.5 py-1 rounded-full border transition-colors ${on ? 'text-white border-transparent' : 'bg-background hover:bg-muted'}`}
                                style={on ? { backgroundColor: '#23864f' } : undefined}>
                                {on ? <Check className="w-3 h-3 mr-1 inline" /> : <span className="mr-0.5">+</span>}{idea}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">How do you see patients?</Label>
                        <div className="flex flex-wrap gap-2">
                          {CARE_OPTIONS.map((opt) => {
                            const on = careModel === opt;
                            return (
                              <button key={opt} type="button" onClick={() => setCareModel(on ? '' : opt)}
                                className={`text-sm px-4 py-2 rounded-lg border transition-colors ${on ? 'text-white border-transparent' : 'bg-background hover:bg-muted'}`}
                                style={on ? { backgroundColor: '#23864f' } : undefined}>
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* STEP 4 — Goal + booking */}
                {step === 4 && (
                  <motion.div key="s4" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }}>
                    <div className="flex items-center gap-2 mb-1">
                      <Target className="w-4 h-4" style={{ color: '#23864f' }} />
                      <h4 className="font-semibold">Your main goal</h4>
                    </div>
                    <p className="text-sm text-muted-foreground mb-4">We'll shape the calls-to-action around this.</p>
                    {goalPrefilled && (
                      <div className="mb-3 flex items-center gap-1.5 text-[11px] text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Pre-selected from the goal you set during onboarding — change it if you'd like.
                      </div>
                    )}
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {GOAL_OPTIONS.map((opt) => {
                          const on = primaryGoal === opt;
                          return (
                            <button key={opt} type="button" onClick={() => setPrimaryGoal(on ? '' : opt)}
                              className={`text-sm px-3 py-2.5 rounded-lg border text-left transition-colors ${on ? 'text-white border-transparent' : 'bg-background hover:bg-muted'}`}
                              style={on ? { backgroundColor: '#23864f' } : undefined}>
                              {on && <Check className="w-3.5 h-3.5 mr-1.5 inline" />}{opt}
                            </button>
                          );
                        })}
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Online booking link (optional)</Label>
                        <Input placeholder="https://your-scheduling-link.com" value={bookingLink} onChange={(e) => setBookingLink(e.target.value)} />
                        <p className="text-[11px] text-muted-foreground">Add this and we'll wire your "Book" buttons straight to it.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIncludeReferring((v) => !v)}
                        className={`w-full flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${includeReferring ? 'border-transparent' : 'bg-background hover:bg-muted'}`}
                        style={includeReferring ? { backgroundColor: '#6f5fb510', borderColor: '#23864f' } : undefined}
                      >
                        <span className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 border ${includeReferring ? 'text-white border-transparent' : 'border-muted-foreground/40'}`} style={includeReferring ? { backgroundColor: '#23864f' } : undefined}>
                          {includeReferring && <Check className="w-3.5 h-3.5" />}
                        </span>
                        <span>
                          <span className="flex items-center gap-1.5 text-sm font-medium">
                            <Stethoscope className="w-4 h-4" style={{ color: '#23864f' }} /> Add a "For Referring Providers" page
                          </span>
                          <span className="block text-[11px] text-muted-foreground mt-0.5">A dedicated page for other clinicians explaining how to refer patients to you — great for building your referral network.</span>
                        </span>
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* STEP 5 — Look & feel */}
                {step === 5 && (
                  <motion.div key="s5" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }}>
                    <div className="flex items-center gap-2 mb-1">
                      <Palette className="w-4 h-4" style={{ color: '#23864f' }} />
                      <h4 className="font-semibold">Your look & feel</h4>
                    </div>
                    <p className="text-sm text-muted-foreground mb-4">Pick a style — you can always change it later.</p>
                    <div className="space-y-4">
                      {/* Optional photos */}
                      <div className="space-y-1.5">
                        <Label className="text-xs">Your photos <span className="text-muted-foreground font-normal">(optional)</span></Label>
                        <p className="text-[11px] text-muted-foreground">A real photo of you and your space builds instant trust. Skip it and we'll use a tasteful stock image.</p>
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          {/* Provider headshot */}
                          <div>
                            {providerPhotoUrl ? (
                              <div className="relative rounded-lg overflow-hidden border aspect-[4/5] bg-muted">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={providerPhotoUrl} alt="Your headshot" className="w-full h-full object-cover" />
                                <button type="button" onClick={() => setProviderPhotoUrl('')}
                                  className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 hover:bg-black/80">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <label className={`flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed aspect-[4/5] cursor-pointer transition-colors hover:bg-muted ${uploadingProvider ? 'opacity-60 pointer-events-none' : ''}`}>
                                {uploadingProvider ? <Loader2 className="w-5 h-5 animate-spin" style={{ color: '#23864f' }} /> : <User className="w-5 h-5" style={{ color: '#23864f' }} />}
                                <span className="text-[11px] font-medium">{uploadingProvider ? 'Uploading...' : 'Your photo'}</span>
                                <span className="text-[10px] text-muted-foreground">Headshot</span>
                                <input type="file" accept="image/*" className="hidden" disabled={uploadingProvider}
                                  onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadPhoto(f, setProviderPhotoUrl, setUploadingProvider); e.currentTarget.value = ''; }} />
                              </label>
                            )}
                          </div>
                          {/* Office photo */}
                          <div>
                            {officePhotoUrl ? (
                              <div className="relative rounded-lg overflow-hidden border aspect-[4/5] bg-muted">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={officePhotoUrl} alt="Your office" className="w-full h-full object-cover" />
                                <button type="button" onClick={() => setOfficePhotoUrl('')}
                                  className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 hover:bg-black/80">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <label className={`flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed aspect-[4/5] cursor-pointer transition-colors hover:bg-muted ${uploadingOffice ? 'opacity-60 pointer-events-none' : ''}`}>
                                {uploadingOffice ? <Loader2 className="w-5 h-5 animate-spin" style={{ color: '#23864f' }} /> : <Building2 className="w-5 h-5" style={{ color: '#23864f' }} />}
                                <span className="text-[11px] font-medium">{uploadingOffice ? 'Uploading...' : 'Your space'}</span>
                                <span className="text-[10px] text-muted-foreground">Office (optional)</span>
                                <input type="file" accept="image/*" className="hidden" disabled={uploadingOffice}
                                  onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadPhoto(f, setOfficePhotoUrl, setUploadingOffice); e.currentTarget.value = ''; }} />
                              </label>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Color theme</Label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {THEME_OPTIONS.map((t) => {
                            const on = theme === t.key;
                            return (
                              <button key={t.key} type="button" onClick={() => setTheme(t.key)}
                                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border transition-all ${on ? 'ring-2 ring-offset-1' : 'hover:bg-muted'}`}
                                style={on ? { borderColor: t.color, boxShadow: `0 0 0 1px ${t.color}` } : undefined}>
                                <span className="w-5 h-5 rounded-full flex-shrink-0" style={{ backgroundColor: t.color }} />
                                <span className="text-sm font-medium">{t.label}</span>
                                {on && <Check className="w-4 h-4 ml-auto" style={{ color: t.color }} />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Writing tone</Label>
                        <div className="flex flex-wrap gap-2">
                          {TONE_OPTIONS.map((t) => {
                            const on = tone === t.key;
                            return (
                              <button key={t.key} type="button" onClick={() => setTone(t.key)}
                                className={`text-sm px-4 py-2 rounded-lg border transition-colors ${on ? 'text-white border-transparent' : 'bg-background hover:bg-muted'}`}
                                style={on ? { backgroundColor: '#23864f' } : undefined}>
                                {t.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            )}

            {/* Nav buttons */}
            {!loadingProfile && (
              <div className="flex items-center gap-2 mt-6">
                {step > 1 && (
                  <Button variant="outline" onClick={() => setStep((s) => s - 1)} className="flex-shrink-0">
                    <ArrowLeft className="w-4 h-4 mr-1" /> Back
                  </Button>
                )}
                {step < TOTAL_STEPS ? (
                  <Button
                    onClick={() => {
                      if (step === 1 && !step1Valid) {
                        toast.error('Please add your practice name, city, and at least one specialty.');
                        return;
                      }
                      setStep((s) => s + 1);
                    }}
                    className="flex-1 font-semibold text-white"
                    style={{ backgroundColor: '#23864f' }}
                  >
                    Continue <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                ) : (
                  <Button onClick={runGenerate} className="flex-1 font-semibold h-11 text-white" style={{ backgroundColor: '#23864f' }}>
                    <Sparkles className="w-5 h-5 mr-2" /> Generate my website
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
