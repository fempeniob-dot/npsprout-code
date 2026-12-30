'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PhoneInput } from '@/components/phone-input';
import { phoneValidationError } from '@/lib/phone-validation';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Upload, Sparkles, Trash2, Check, Loader2, Building2, Lightbulb, ArrowRight,
  Image as ImageIcon, Palette, ShieldCheck,
  ClipboardList, Clock, MapPin, Stethoscope, BadgeCheck, CreditCard, Users, Globe2, SkipForward, Lock,
} from 'lucide-react';
import { useSession } from 'next-auth/react';
import { WelcomeSetupDialog } from '@/components/welcome-setup-dialog';
import { AddressCascade, StateMultiSelect } from '@/components/address-cascade';
import { useFeatureAccess, refreshJourney } from '@/hooks/use-feature-access';
import { primeUnlockCelebration } from '@/components/unlock-celebration';
import { practiceInformationChecks } from '@/lib/journey';
import { practiceChanges, makePracticeDraft, restorePracticeDraft } from '@/lib/practice-form-draft';
import { CoachTour, GuideMeButton, emitCoachEvent } from '@/components/coach-tour';
import { PrefilledAnswer } from '@/components/prefilled-answer';
import { InsuranceChoices } from '@/components/insurance-choices';
import { OfficeHoursEditor } from '@/components/office-hours-editor';
import { insuranceList, insuranceAnswered } from '@/lib/insurance-options';
import { AGE_GROUP_OPTIONS, POPULATION_OPTIONS, DELIVERY_OPTIONS, CREDENTIAL_OPTIONS, LANGUAGE_OPTIONS, PRACTICE_TYPE_OPTIONS, optionsWithSaved, hasAnswer, sameAnswer, PREFILL_FIELDS } from '@/lib/practice-answer-options';

interface Assets {
  practiceName: string;
  specialties: string[];
  city: string;
  state: string;
  zipCode: string;
  contactEmail: string;
  phone: string;
  website: string;
  bookingLink: string;
  tagline: string;
  brandColor: string;
  logoUrl: string;
  providerPhotoUrl?: string;
  accountEmail?: string;
  // Practice intake (used to write, claim and verify your directory listings)
  npi: string;
  licensedStates: string;
  insurances: string;
  insuranceNotSure: boolean;
  fees: string;
  yearsExperience: string;
  bio: string;
  intakeNote: string;
  authorized: boolean;
  // Practice Information (one source of truth for website + referrals + listings)
  practiceType: string;
  streetAddress: string;
  suite: string;
  licenseNumber: string;
  credentials: string[];
  education: string;
  certifications: string;
  languages: string[];
  ageGroups: string[];
  populations: string[];
  deliveryModes: string[];
  acceptingNewPatients: boolean | null;
  officeHours: string;
  // first-run state
  welcomeSeen: boolean;
  practiceInfoSkipped: boolean;
  // Published NP Sprout website (replaces the "Website (optional)" link once live)
  internalSitePublished: boolean;
  internalSiteSlug: string;
}

const EMPTY: Assets = {
  practiceName: '', specialties: [], city: '', state: '', zipCode: '',
  contactEmail: '', phone: '', website: '', bookingLink: '', tagline: '',
  brandColor: '#23864f', logoUrl: '',
  npi: '', licensedStates: '', insurances: '', insuranceNotSure: false, fees: '', yearsExperience: '',
  bio: '', intakeNote: '', authorized: false,
  practiceType: 'solo', streetAddress: '', suite: '', licenseNumber: '', credentials: [],
  education: '', certifications: '', languages: [], ageGroups: [], populations: [], deliveryModes: [],
  acceptingNewPatients: null, officeHours: '', welcomeSeen: true, practiceInfoSkipped: false,
  internalSitePublished: false, internalSiteSlug: '',
};

// Quick-pick options keep the Practice Information section under ~3 minutes.
// Shared with the Practice Interview Agent (lib/practice-answer-options.ts) so both views offer the same choices.
const PRACTICE_TYPES = PRACTICE_TYPE_OPTIONS;

// Contextual nudges shown under a field only when it is still empty.
const SUGGESTIONS: Record<string, string> = {
  phone: 'No dedicated practice line? A free Google Voice number keeps personal and practice calls separate and looks polished on referrals and your website.',
  contactEmail: 'Use a practice-branded address (e.g. hello@yourpractice.com) rather than a personal Gmail — it reads far more credible to referral partners and patients.',
  website: 'No site yet? You can make one in My Website — even a one-page site helps patients and referral partners find you.',
  tagline: 'A short line like “Compassionate psychiatric care, close to home” helps patients instantly understand who you help.',
  specialties: 'List 2–4 focus areas (e.g. Anxiety, Depression, ADHD). These power your branded emails, listings and website copy.',
  logo: 'No logo? Generate one instantly with AI from your practice name and brand color, or upload your own.',
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'RX';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// mode 'home': compact Practice Information card listing only what is missing.
// mode 'website': compact Brand Kit card under the My Website banner, listing only what is missing.
// mode 'editor': the one full-page Practice Information editor (/practice-info).
// mode 'brand-kit': the one full-page Brand Kit editor (/practice-brand-kit).
export function PracticeAssetsHub({ mode = 'home', embedded = false }: { mode?: 'home' | 'website' | 'editor' | 'brand-kit'; embedded?: boolean } = {}) {
  const editor = mode === 'editor';
  const router = useRouter();
  const { journey, isUnlocked } = useFeatureAccess();
  // My Website (setup step 2) unlocks once Practice Information is saved.
  const websiteUnlocked = journey ? journey.stage >= 2 : isUnlocked('website-builder');
  const [assets, setAssets] = useState<Assets>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftStorageError, setDraftStorageError] = useState(false);
  const [loadedScope, setLoadedScope] = useState('');
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const [zipInvalid, setZipInvalid] = useState(false);
  const [bioTouched, setBioTouched] = useState(false);
  // Snapshot of the last-saved (or last-loaded) form, used to detect unsaved edits
  // in the full-page editor: Save is only active while there are pending changes.
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const [loadedAnswers, setLoadedAnswers] = useState<Partial<Assets>>({});
  const [onboardingSource, setOnboardingSource] = useState<Record<string, unknown>>({});
  const prefillLabel = (field: keyof Assets) => {
    if (!hasAnswer(loadedAnswers[field]) || !sameAnswer(loadedAnswers[field], assets[field])) return undefined;
    return sameAnswer(onboardingSource[field], assets[field]) ? 'From onboarding' : 'Saved answer';
  };
  const hasPrefilledAnswers = PREFILL_FIELDS.some(field => !!prefillLabel(field));
  const dirty = editor && savedSnapshot !== null && JSON.stringify(assets) !== savedSnapshot;
  const bioError = editor && bioTouched && !assets.bio.trim();
  const consentRef = useRef<HTMLLabelElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { data: session } = useSession() || {};
  const memberScope = session?.user?.id ? `${session.user.id}:${(session.user as any).previewActor || 'self'}` : '';
  const draftKey = editor && memberScope ? `practice_information_draft_v1:${memberScope}` : '';
  const firstName =
    (session?.user as any)?.firstName ||
    (session?.user?.name || '')
      .split(/\s+/)
      .filter((t) => t && !/^(dr|mr|mrs|ms|mx|prof)\.?$/i.test(t))[0] ||
    '';

  const set = <K extends keyof Assets>(k: K, v: Assets[K]) =>
    setAssets((a) => ({ ...a, [k]: v }));

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!memberScope) return;
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch('/api/practice-assets', { cache: 'no-store', signal });
      if (!res.ok) throw new Error('Could not load your saved practice information.');
      const data = await res.json();
      if (signal?.aborted) return;
      const { onboardingAnswers, ...values } = data;
      const merged: Assets = { ...EMPTY, ...values, brandColor: data.brandColor || '#23864f' };
      let restored = merged;
      if (draftKey) {
        try { restored = restorePracticeDraft(merged, JSON.parse(localStorage.getItem(draftKey) || 'null')); }
        catch (error) { console.error('Practice draft could not be restored:', error); }
      }
      setDraftRestored(JSON.stringify(restored) !== JSON.stringify(merged));
      setOnboardingSource(onboardingAnswers || {});
      setLoadedAnswers({ ...merged, practiceType: data.hasPracticeProfile ? merged.practiceType : undefined });
      setAssets(restored);
      setSavedSnapshot(JSON.stringify(merged));
      setLoadedScope(memberScope);
      if (!merged.welcomeSeen) {
        // The welcome questionnaire is retired: the Home "Start building your website"
        // card and the Sprout Guide ask everything, once. Mark it seen without showing it.
        void markFlags({ welcomeSeen: true });
      }
    } catch (error) {
      if (signal?.aborted) return;
      console.error('Practice information load failed:', error);
      setLoadError(true);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [mode, memberScope, draftKey]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    if (!draftKey || loading || loadError || !savedSnapshot || loadedScope !== memberScope) return;
    try {
      const draft = makePracticeDraft(assets, JSON.parse(savedSnapshot));
      if (Object.keys(draft).length) localStorage.setItem(draftKey, JSON.stringify(draft));
      else localStorage.removeItem(draftKey);
      setDraftStorageError(false);
    } catch (error) {
      console.error('Practice draft could not be kept in this browser:', error);
      setDraftStorageError(true);
    }
  }, [assets, savedSnapshot, draftKey, loading, loadError, loadedScope, memberScope]);

  // Old /dashboard#brand-kit and #practice-info links go to the one editor for each.
  useEffect(() => {
    if (mode !== 'home') return;
    const redirectIfHash = () => {
      const { hash, search } = window.location;
      if (hash === '#brand-kit') router.replace(`/practice-brand-kit${search}`);
      if (hash === '#practice-info') router.replace(`/practice-info${search}`);
    };
    redirectIfHash();
    window.addEventListener('hashchange', redirectIfHash);
    return () => window.removeEventListener('hashchange', redirectIfHash);
  }, [mode, router]);

  const save = async (continueToWebsite = false) => {
    if (savingRef.current || loading || loadError || !savedSnapshot) return;
    setSaveError('');
    const phoneError = phoneValidationError(assets.phone);
    if (phoneError) { toast.error(phoneError); document.getElementById(editor ? 'practice-info-phone' : 'brand-kit-phone')?.focus(); return; }
    if (editor) {
      setBioTouched(true);
      if (zipInvalid) {
        toast.error('Choose a ZIP code within your selected state before saving.');
        return;
      }
      if (!assets.authorized) {
        // Hard gate: the authorization is required before the team can act on this information.
        setConsentError(true);
        toast.error('Please check the authorization box to save your practice information.');
        consentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
    // First-time setup (step 1) hands off straight to My Website instead of a confirmation dialog.
    const firstTimeSetup = editor && journey?.stage === 1;
    if (!firstTimeSetup) primeUnlockCelebration(journey?.stage);
    savingRef.current = true;
    setSaving(true);
    try {
      const res = await fetch('/api/practice-assets', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        // Do not resend stale, unchanged values from this tab over newer saved work.
        body: JSON.stringify(practiceChanges(assets, JSON.parse(savedSnapshot))),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save. Please try again.');
      // The form is now in sync with the server — clears the unsaved-changes state.
      setSavedSnapshot(JSON.stringify(assets));
      setDraftRestored(false);
      if (draftKey) {
        try { localStorage.removeItem(draftKey); } catch (error) { console.error('Saved practice draft cleanup failed:', error); }
      }
      if (mode === 'brand-kit') {
        toast.success('Brand kit saved. My Website, branded emails and listings now use it.');
      } else if (data.informationComplete) {
        emitCoachEvent('practice-information-saved');
        if (firstTimeSetup || continueToWebsite) {
          toast.success('Practice information saved. Next: My Website.');
          const refreshed = await refreshJourney(0, 'profile');
          if (!refreshed) {
            setSaveError('Your entries are saved, but we couldn’t load the next step. Click Continue to My Website again—no need to re-enter anything.');
            return;
          }
          router.push('/my-website');
          return;
        }
        toast.success('Practice information saved.');
      } else {
        if (editor && !assets.bio.trim()) document.getElementById('practice-bio')?.focus();
        const message = `Your entries are saved. Before continuing to My Website, complete: ${(data.missingInformation ?? []).join(', ')}.`;
        setSaveError(message);
        toast.warning(message, { duration: 8000 });
      }
      await refreshJourney(0, data.informationComplete ? 'profile' : undefined);
    } catch (error) {
      console.error('Practice information save failed:', error);
      const message = error instanceof Error ? error.message : 'Could not save. Please try again.';
      setSaveError(`${message} Your entries are still here; please try Save & continue again.`);
      toast.error(message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const markFlags = async (flags: { welcomeSeen?: boolean; practiceInfoSkipped?: boolean }) => {
    try {
      await fetch('/api/practice-assets', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(flags),
      });
    } catch { /* non-blocking */ }
  };

  const handleWelcomeSetup = async () => {
    setShowWelcome(false);
    setAssets((a) => ({ ...a, welcomeSeen: true }));
    await markFlags({ welcomeSeen: true });
    router.push('/practice-info');
  };

  const handleWelcomeSkip = () => {
    setShowWelcome(false);
    setAssets((a) => ({ ...a, welcomeSeen: true, practiceInfoSkipped: true }));
    markFlags({ welcomeSeen: true, practiceInfoSkipped: true });
    toast('No problem — you can finish your Practice Information anytime from Home.');
  };

  const skipPracticeInfo = async () => {
    setAssets((a) => ({ ...a, practiceInfoSkipped: true }));
    await markFlags({ practiceInfoSkipped: true });
    toast(journey?.stage === 1 ? 'Saved for later. Complete the five practice basics in Practice Information to unlock My Website.' : 'Skipped for now. You can finish your practice information anytime from Home.');
    router.push('/dashboard');
  };

  const toggleIn = (k: 'credentials' | 'languages' | 'ageGroups' | 'populations' | 'deliveryModes', v: string) =>
    setAssets((a) => ({
      ...a,
      [k]: a[k].includes(v) ? a[k].filter((x) => x !== v) : [...a[k], v],
    }));

  const handleUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error('Please keep the logo under 8MB.');
      return;
    }
    setUploading(true);
    try {
      const presign = await fetch('/api/practice-assets/logo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'presign', fileName: file.name, contentType: file.type }),
      }).then((r) => r.json());
      if (!presign?.uploadUrl) throw new Error(presign?.error || 'presign failed');

      const put = await fetch(presign.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      });
      if (!put.ok) throw new Error('upload failed');

      const done = await fetch('/api/practice-assets/logo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'complete', cloud_storage_path: presign.cloud_storage_path, contentType: file.type }),
      }).then((r) => r.json());
      if (!done?.url) throw new Error(done?.error || 'finalize failed');

      set('logoUrl', done.url);
      toast.success('Logo uploaded. Remember to Save.');
    } catch (e: any) {
      toast.error(e?.message === 'upload failed' ? 'Upload failed. Please try again.' : 'Could not upload the logo.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleGenerate = async () => {
    if (!assets.practiceName.trim()) {
      toast.error('Add your practice name in Practice Information first — the logo is built around it.');
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch('/api/practice-assets/logo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate',
          practiceName: assets.practiceName,
          specialty: assets.specialties.join(', '),
          brandColor: assets.brandColor,
          style: 'modern',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.url) throw new Error(data?.error || 'generation failed');
      set('logoUrl', data.url);
      toast.success('Logo generated. Tweak your brand color and regenerate anytime — then Save.');
    } catch (e: any) {
      toast.error(e?.message || 'Logo generation failed. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  // --- Brand Kit completeness (practice name + specialties live in Practice Information) ---
  const checks: { key: string; label: string; done: boolean }[] = [
    { key: 'logo', label: 'Logo', done: !!assets.logoUrl },
    { key: 'brand', label: 'Brand color', done: !!assets.brandColor },
    { key: 'email', label: 'Contact email', done: !!assets.contactEmail.trim() },
    { key: 'phone', label: 'Phone number', done: !!assets.phone.trim() },
    { key: 'tagline', label: 'Tagline', done: !!assets.tagline.trim() },
  ];
  const doneCount = checks.filter((c) => c.done).length;
  const pct = Math.round((doneCount / checks.length) * 100);
  const brandMissing = checks.filter((c) => !c.done);
  const brandOptionalMissing = [
    { label: 'Website', done: assets.internalSitePublished || !!assets.website.trim() },
    { label: 'Booking link', done: !!assets.bookingLink.trim() },
  ].filter((c) => !c.done);

  const infoChecks = practiceInformationChecks({
    ...assets,
    licenseStates: assets.licensedStates.split(/[;,\n]+/).map(value => value.trim()).filter(Boolean),
    states: assets.state ? [assets.state] : [],
  });
  const missingInformation = infoChecks.filter(check => !check.done);
  const infoDone = infoChecks.filter((c) => c.done).length;
  const infoPct = Math.round((infoDone / infoChecks.length) * 100);
  // Optional editor fields still empty (shown on Home next to the missing basics).
  const telehealthOnly = assets.deliveryModes.includes('Telehealth') && !assets.deliveryModes.some((m) => m === 'In-person' || m === 'Hybrid');
  const optionalMissing = [
    { label: 'Credentials', done: assets.credentials.length > 0 },
    { label: 'NPI number', done: !!assets.npi.trim() },
    { label: 'License number', done: !!assets.licenseNumber.trim() },
    { label: 'Years in practice', done: !!assets.yearsExperience.trim() },
    { label: 'Education', done: !!assets.education.trim() },
    { label: 'Board certifications', done: !!assets.certifications.trim() },
    { label: 'Street address', done: telehealthOnly || !!assets.streetAddress.trim() },
    { label: 'Office hours', done: !!assets.officeHours.trim() },
    { label: 'How you see patients', done: assets.deliveryModes.length > 0 },
    { label: 'Age groups', done: assets.ageGroups.length > 0 },
    { label: 'Languages', done: assets.languages.length > 0 },
    { label: 'Accepting new patients', done: assets.acceptingNewPatients !== null },
    { label: 'Insurance & payment options', done: insuranceAnswered(assets.insurances, assets.insuranceNotSure) },
    { label: 'Fees / payment options', done: !!assets.fees.trim() },
  ].filter((c) => !c.done);

  if (loadError) {
    return <Card><CardContent className="p-6 space-y-3">
      <p role="alert">We couldn’t load your saved practice information. Your saved answers and browser draft have not been changed.</p>
      <Button onClick={() => void load()}>Try loading again</Button>
    </CardContent></Card>;
  }

  if (loading || !memberScope || loadedScope !== memberScope) {
    if (embedded) {
      return <p className="flex items-center text-xs text-muted-foreground"><Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> Loading your brand kit…</p>;
    }
    return (
      <Card className="border-white/70">
        <CardContent className="py-10 flex items-center justify-center text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> {editor ? 'Loading your practice information…' : mode === 'brand-kit' || mode === 'website' ? 'Loading your brand kit…' : 'Loading your practice assets…'}
        </CardContent>
      </Card>
    );
  }

  return (
    <>
    {mode === 'home' && (
    <WelcomeSetupDialog
      open={showWelcome}
      firstName={firstName}
      onSetup={handleWelcomeSetup}
      onSkip={handleWelcomeSkip}
    />
    )}

    <div className="space-y-4">
    {/* ================= Start building your website ================= */}
    {/* Zero state: no questions on Home. One card sends the member to the conversational
        Sprout Guide (Practice Information step 1 of the ladder), which fills the one
        practice record the website renders from. Hidden once the basics are saved. */}
    {mode === 'home' && missingInformation.length > 0 && (
      <Card className="overflow-hidden border-2 border-[#23864f]/40" data-testid="home-start-website-card">
        <CardContent className="flex flex-col gap-4 bg-gradient-to-br from-[#eef7f1] to-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-[#23864f] text-white"><Sparkles className="h-5 w-5" /></div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">Your website</p>
              <h2 className="font-display text-xl font-bold tracking-tight">Start building your website</h2>
              <p className="mt-1 max-w-xl text-sm text-muted-foreground">Answer a few quick questions in a chat — tap an answer or just type it. Your website, listings and referral emails all fill in from those same answers. About five minutes.</p>
            </div>
          </div>
          <Button asChild className="min-h-11 flex-shrink-0 bg-[#23864f] text-white hover:bg-[#1c6d41]">
            <Link href="/practice-info?view=interview" data-testid="home-start-website">Start building <ArrowRight className="ml-1.5 h-4 w-4" /></Link>
          </Button>
        </CardContent>
      </Card>
    )}

    {/* ================= Practice Information ================= */}
    {/* Home shows only what is still missing; the full form is the one editor at /practice-info. */}
    {mode === 'home' && (
    <div id="practice-info" className="scroll-mt-24" data-coach="home-practice-info">
    <Card className="overflow-hidden">
      <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-purple-500/5 px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center flex-shrink-0">
              <ClipboardList className="w-5 h-5 text-primary" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold tracking-tight">Practice Information</h2>
                {missingInformation.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                    <Clock className="w-3 h-3" /> ~3 min
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground mt-0.5 max-w-2xl">
                {missingInformation.length > 0
                  ? journey?.stage === 1
                    ? 'Step 1 · Add the missing basics below to unlock My Website.'
                    : 'Add the missing basics below. Your website, referral emails and listings all read from here.'
                  : optionalMissing.length > 0
                    ? 'Your basics are saved. These optional details still help tailor your tools.'
                    : 'Nothing is missing. Your website, referral emails and listings all read from here.'}
              </p>
            </div>
          </div>
          <div className="flex flex-col items-start gap-1.5 flex-shrink-0 self-start">
          <Button asChild data-coach="home-practice-toggle" className="min-h-11 flex-shrink-0 self-start bg-[#23864f] hover:bg-[#1c6d41] text-white sm:min-h-9">
            <Link href="/practice-info">
              {missingInformation.length + optionalMissing.length > 0 ? 'Complete missing information' : 'Edit practice information'}
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Link>
          </Button>
          {missingInformation.length + optionalMissing.length > 0 && (
            <Link href="/practice-info?view=interview" data-testid="home-practice-interview-continue" className="text-xs font-semibold text-[#23864f] hover:underline">
              {missingInformation.length > 0 ? 'Continue the guided interview' : 'Add the rest as a conversation'} →
            </Link>
          )}
          </div>
        </div>
        {missingInformation.length > 0 && (
          <div className="mt-3 flex items-center gap-3">
            <Progress value={infoPct} className="h-2 flex-1" />
            <span className="text-xs font-semibold text-primary whitespace-nowrap">{infoDone}/{infoChecks.length} required basics</span>
          </div>
        )}
      </div>
      {(missingInformation.length > 0 || optionalMissing.length > 0) && (
        <CardContent className="p-5 space-y-4">
          {missingInformation.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-800 dark:text-amber-200">Required · {missingInformation.length} missing</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {missingInformation.map((c) => (
                  <li key={c.key} className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-100 dark:ring-amber-500/30">{c.label}</li>
                ))}
              </ul>
            </div>
          )}
          {optionalMissing.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Optional details · {optionalMissing.length} missing</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {optionalMissing.map((c) => (
                  <li key={c.label} className="rounded-full bg-white/70 px-3 py-1 text-xs font-medium text-foreground ring-1 ring-[#23864f]/15 dark:bg-white/5">{c.label}</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      )}
    </Card>
    </div>
    )}
    {/* ================= Practice Brand Kit ================= */}
    {/* Shown on My Website as ONE compact row: only the missing Brand Kit inputs; the full form is the one editor at /practice-brand-kit. */}
    {mode === 'website' && (() => {
      const missingCount = brandMissing.length + brandOptionalMissing.length;
      const row = (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" data-testid="website-brand-kit">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10">
              <Building2 className="h-4 w-4 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                Practice Brand Kit{' '}
                <span className={brandMissing.length ? 'font-medium text-amber-800 dark:text-amber-200' : 'font-medium text-emerald-700 dark:text-emerald-300'}>
                  · {brandMissing.length ? `${doneCount}/${checks.length} essentials` : 'essentials complete'}
                </span>
              </p>
              <BrandKitWebsiteRow websiteUnlocked={websiteUnlocked} showLink={false} className="mt-0.5" />
              {missingCount > 0 && (
                <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Missing Brand Kit details">
                  {brandMissing.map((c) => (
                    <li key={c.key} className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-100 dark:ring-amber-500/30">{c.label}</li>
                  ))}
                  {brandOptionalMissing.map((c) => (
                    <li key={c.label} className="rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-medium text-foreground ring-1 ring-[#23864f]/15 dark:bg-white/5">{c.label} <span className="font-normal text-muted-foreground">optional</span></li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <Button asChild variant="outline" size="sm" data-testid="brand-kit-edit-link" className="min-h-11 flex-shrink-0 self-start border-[#23864f]/30 text-[#23864f] hover:bg-[#23864f]/[0.06] hover:text-[#1c6d41] sm:min-h-9 sm:self-center">
            <Link href="/practice-brand-kit">
              {missingCount > 0 ? `Add ${missingCount === 1 ? 'missing detail' : 'missing details'}` : 'Edit brand kit'}
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Link>
          </Button>
        </div>
      );
      return embedded ? row : <Card className="overflow-hidden"><CardContent className="p-4">{row}</CardContent></Card>;
    })()}

    {/* The one Brand Kit editor (full page at /practice-brand-kit). */}
    {mode === 'brand-kit' && (
    <div id="brand-kit-editor" className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Your Practice Brand Kit</h1>
        <p className="text-muted-foreground mt-1 max-w-2xl">
          Your design guide for My Website. Set your logo, brand color and contact details once — your website, branded emails and listings all use them.
        </p>
      </div>
      <Card className="overflow-hidden">
        <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-purple-500/5 px-5 py-4">
          <div className="flex items-center gap-3">
            <Progress value={pct} className="h-2 flex-1" />
            <span className="text-xs font-semibold text-primary whitespace-nowrap">{doneCount}/{checks.length} complete</span>
          </div>
          <BrandKitWebsiteRow websiteUnlocked={websiteUnlocked} />
        </div>
        <CardContent className="p-5 space-y-6">
          {/* ---------- Logo ---------- */}
          <div className="flex flex-col sm:flex-row gap-5">
            <div className="flex-shrink-0">
              <div
                className="w-28 h-28 rounded-2xl border-2 border-dashed border-muted-foreground/20 bg-muted/40 flex items-center justify-center overflow-hidden relative"
                style={assets.logoUrl ? { borderStyle: 'solid', borderColor: assets.brandColor } : undefined}
              >
                {assets.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={assets.logoUrl} alt="Practice logo" className="w-full h-full object-contain" />
                ) : (
                  <div
                    className="w-full h-full flex flex-col items-center justify-center text-white"
                    style={{ background: `linear-gradient(135deg, ${assets.brandColor}, ${assets.brandColor}cc)` }}
                  >
                    <span className="font-display text-2xl font-bold">{initials(assets.practiceName)}</span>
                    <span className="text-xs opacity-80 mt-0.5">preview</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <Label className="flex items-center gap-1.5 text-sm font-semibold">
                <ImageIcon className="w-4 h-4 text-primary" /> Practice logo
                {assets.logoUrl && <Check className="w-3.5 h-3.5 text-green-600" />}
              </Label>
              <p className="text-xs text-muted-foreground mt-1">
                Upload your existing logo, or generate one instantly with AI from your practice name and brand color.
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUpload(f); }}
                />
                <Button size="sm" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
                  {uploading ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Upload className="w-4 h-4 mr-1.5" />}
                  Upload
                </Button>
                <Button
                  size="sm"
                  disabled={generating}
                  onClick={handleGenerate}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground"
                >
                  {generating ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1.5" />}
                  {generating ? 'Generating…' : 'Generate with AI'}
                </Button>
                {assets.logoUrl && (
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => set('logoUrl', '')}>
                    <Trash2 className="w-4 h-4 mr-1.5" /> Remove
                  </Button>
                )}
              </div>
              {!assets.logoUrl && <Hint>{SUGGESTIONS.logo}</Hint>}
            </div>
          </div>

          {/* Practice name + specialties are edited only in Practice Information. */}
          <div className="rounded-xl glass-soft p-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between" data-testid="brand-kit-practice-facts">
            <div className="min-w-0 space-y-1 text-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">From Practice Information</p>
              <p><span className="font-semibold">Practice name:</span> {assets.practiceName.trim() || <span className="text-muted-foreground">Not set yet</span>}</p>
              <p><span className="font-semibold">Specialties:</span> {assets.specialties.filter(Boolean).length > 0 ? assets.specialties.filter(Boolean).join(', ') : <span className="text-muted-foreground">Not set yet</span>}</p>
            </div>
            <Button asChild variant="outline" size="sm" className="min-h-11 flex-shrink-0 self-start sm:min-h-9">
              <Link href="/practice-info">Edit in Practice Information</Link>
            </Button>
          </div>

          <div className="sm:max-w-sm">
            <Field label="Brand color" done={!!assets.brandColor}>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(assets.brandColor) ? assets.brandColor : '#23864f'}
                  onChange={(e) => set('brandColor', e.target.value)}
                  className="h-9 w-12 rounded-md border border-input bg-background cursor-pointer p-1"
                  aria-label="Brand color"
                />
                <Input value={assets.brandColor} onChange={(e) => set('brandColor', e.target.value)} placeholder="#23864f" className="font-mono" />
                <Palette className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              </div>
            </Field>
          </div>

          {/* Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Contact email" done={!!assets.contactEmail.trim()}>
              <Input type="email" value={assets.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} placeholder="hello@yourpractice.com" />
              {!assets.contactEmail.trim() && <Hint>{SUGGESTIONS.contactEmail}</Hint>}
            </Field>
            <Field label="Phone number" done={!!assets.phone.trim()}>
              <PhoneInput id="brand-kit-phone" value={assets.phone} onValueChange={phone => set('phone', phone)} />
              {!assets.phone.trim() && <Hint>{SUGGESTIONS.phone}</Hint>}
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {assets.internalSitePublished ? (
              <Field label="Website (optional)" done>
                <Input value={`/practice/${assets.internalSiteSlug}`} disabled readOnly aria-describedby="brand-kit-website-locked" data-testid="brand-kit-website-locked" />
                <p id="brand-kit-website-locked" className="text-xs text-muted-foreground mt-1.5">
                  Your NP Sprout website is live, so it is now your practice website.{' '}
                  <Link href="/my-website" className="font-semibold text-primary hover:underline">Manage it in My Website</Link>
                </p>
              </Field>
            ) : (
              <Field label="Website (optional)" done={!!assets.website.trim()}>
                <Input value={assets.website} onChange={(e) => set('website', e.target.value)} placeholder="https://yourpractice.com" />
                {!assets.website.trim() && <Hint>{SUGGESTIONS.website}</Hint>}
              </Field>
            )}
            <Field label="Booking link (optional)" done={!!assets.bookingLink.trim()}>
              <Input value={assets.bookingLink} onChange={(e) => set('bookingLink', e.target.value)} placeholder="https://yourpractice.com/book" />
            </Field>
          </div>

          {/* Tagline */}
          <Field label="Tagline" done={!!assets.tagline.trim()}>
            <Textarea value={assets.tagline} onChange={(e) => set('tagline', e.target.value)} placeholder="Compassionate psychiatric care, close to home." rows={2} />
            {!assets.tagline.trim() && <Hint>{SUGGESTIONS.tagline}</Hint>}
          </Field>

          {/* Save */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-green-600" />
              Saved once, reused everywhere — emails, website and listings stay in sync.
            </p>
            <Button data-testid="brand-kit-save" onClick={() => void save()} disabled={saving} className="min-h-11 self-start bg-[#23864f] hover:bg-[#1c6d41] text-white sm:self-auto">
              {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Check className="w-4 h-4 mr-1.5" />}
              Save brand kit
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
    )}

    {/* The one Practice Information editor (full page at /practice-info). */}
    {editor && (
    <div id="practice-info" className="space-y-4" data-coach="home-practice-info">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl font-bold tracking-tight">Practice Information</h1>
          {infoDone < infoChecks.length && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
              <Clock className="w-3 h-3" /> ~3 min
            </span>
          )}
        </div>
        <p className="text-muted-foreground mt-1 max-w-2xl">
          Everything we need to build your practice website, write referral outreach and claim your directory listings. Fill it once — every tool in the app reads from here.
        </p>
      </div>
      {journey?.stage !== 1 && <GuideMeButton tourId="home-practice-info" className="self-start" />}
    </div>
    <CoachTour tourId="home-practice-info" />
    <Card className="overflow-hidden">
      <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-purple-500/5 px-5 py-4">
        <p className="text-sm text-muted-foreground">{journey?.stage === 1 ? 'Step 1 · Save your practice basics to unlock My Website.' : 'Your practice information · saved once, reused across your tools.'}</p>
        <div className="mt-3 flex items-center gap-3">
          <Progress value={infoPct} className="h-2 flex-1" />
          <span className="text-xs font-semibold text-primary whitespace-nowrap">{infoDone}/{infoChecks.length} required basics</span>
        </div>
      </div>
            <CardContent className="p-5">
            <fieldset disabled={saving} className="min-w-0 space-y-7">
              {draftRestored && <p role="status" data-testid="practice-draft-restored" className="text-sm text-primary">Your unfinished edits were restored. Continue where you left off, then Save & continue.</p>}
              {draftStorageError && <p role="alert" className="text-sm text-destructive">This browser cannot keep an unfinished draft. Use Save before leaving this page.</p>}
              {hasPrefilledAnswers && <div data-testid="practice-prefill-summary" className="rounded-xl bg-emerald-50 p-3 text-sm text-[#047857] dark:bg-emerald-950 dark:text-emerald-200">
                Your saved answers are already filled in. Review them if needed, edit anything that changed, and complete only what’s missing. No need to re-enter them.
              </div>}
              <div data-coach="home-practice-basics" className="rounded-xl bg-primary/5 p-4 space-y-3">
                {missingInformation.length > 0 && (
                  <>
                    <p className="text-sm font-semibold">Five basics to start: practice name, specialties, licensed states, ZIP code and bio.</p>
                    <p className="text-xs text-muted-foreground">Complete these here, then Save practice information. The other details help us tailor your tools but do not block the next step.</p>
                    <p data-testid="practice-basics-status" role="status" className="text-sm font-medium text-amber-800 dark:text-amber-200">
                      Still needed: {missingInformation.map(check => check.label).join(', ')}.
                    </p>
                  </>
                )}
                <Field label="Practice name" required done={!!assets.practiceName.trim()} prefilled={prefillLabel('practiceName')}>
                  <Input value={assets.practiceName} onChange={e => set('practiceName', e.target.value)} />
                </Field>
                <Field label="Specialties (comma-separated)" required done={assets.specialties.length > 0} prefilled={prefillLabel('specialties')}>
                  <Input value={assets.specialties.join(', ')} onChange={e => set('specialties', e.target.value.split(',').map(s => s.trim()))} />
                </Field>
              </div>

              {/* 1. Credentials & licensing */}
              <Section icon={<BadgeCheck className="w-4 h-4 text-primary" />} title="1 · Credentials & licensing" hint="Used on your website's About page, referral emails and every directory profile.">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Practice type" done={!!assets.practiceType} prefilled={prefillLabel('practiceType')}>
                    <select
                      value={assets.practiceType}
                      onChange={(e) => set('practiceType', e.target.value)}
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                      {PRACTICE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </Field>
                  <Field label="Years in practice" done={!!assets.yearsExperience.trim()}>
                    <Input value={assets.yearsExperience} onChange={(e) => set('yearsExperience', e.target.value)} placeholder="e.g. 8" inputMode="numeric" />
                  </Field>
                </div>

                <Field label="Credentials" done={assets.credentials.length > 0}>
                  <ChipGroup options={CREDENTIAL_OPTIONS} selected={assets.credentials} onToggle={(v) => toggleIn('credentials', v)} />
                  <Hint>Tap all that apply — these appear after your name everywhere (e.g. Jane Doe, PMHNP-BC).</Hint>
                </Field>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="NPI number" done={!!assets.npi.trim()}>
                    <Input value={assets.npi} onChange={(e) => set('npi', e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit NPI" inputMode="numeric" />
                    {assets.npi && assets.npi.length !== 10 && <Hint>An NPI is exactly 10 digits.</Hint>}
                  </Field>
                  <Field label="License number" done={!!assets.licenseNumber.trim()}>
                    <Input value={assets.licenseNumber} onChange={(e) => set('licenseNumber', e.target.value)} placeholder="Primary state APRN license #" />
                  </Field>
                </div>

                <Field label="Licensed states" done={!!assets.licensedStates.trim()} prefilled={prefillLabel('licensedStates')}>
                  <StateMultiSelect value={assets.licensedStates} onChange={v => set("licensedStates", v)} />
                  <Hint>Comma-separated. Directories and your website show you to patients in these states.</Hint>
                </Field>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Education" done={!!assets.education.trim()}>
                    <Input value={assets.education} onChange={(e) => set('education', e.target.value)} placeholder="e.g. MSN, Johns Hopkins University" />
                  </Field>
                  <Field label="Board certifications / training" done={!!assets.certifications.trim()}>
                    <Input value={assets.certifications} onChange={(e) => set('certifications', e.target.value)} placeholder="e.g. ANCC PMHNP-BC, EMDR trained" />
                  </Field>
                </div>
              </Section>

              {/* 2. Practice address & hours */}
              <Section icon={<MapPin className="w-4 h-4 text-primary" />} title="2 · Practice address & hours" hint="Powers your website contact page, Google visibility and the map on directory listings.">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <Field label="Street address" done={!!assets.streetAddress.trim()}>
                      <Input value={assets.streetAddress} onChange={(e) => set('streetAddress', e.target.value)} placeholder="123 Main Street" />
                    </Field>
                  </div>
                  <Field label="Suite / unit" done={!!assets.suite.trim()}>
                    <Input value={assets.suite} onChange={(e) => set('suite', e.target.value)} placeholder="Suite 200" />
                  </Field>
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  {prefillLabel('city') && <span>City <PrefilledAnswer source={prefillLabel('city')} /></span>}
                  {prefillLabel('zipCode') && <span>ZIP code <PrefilledAnswer source={prefillLabel('zipCode')} /></span>}
                </div>
                <AddressCascade
                  value={{ state: assets.state, city: assets.city, zip: assets.zipCode }}
                  onChange={(p) => {
                    if (p.state !== undefined) set('state', p.state);
                    if (p.city !== undefined) set('city', p.city);
                    if (p.zip !== undefined) set('zipCode', p.zip);
                  }}
                  onZipValidity={(ok) => setZipInvalid(!ok)}
                />
                {assets.zipCode && !/^\d{5}$/.test(assets.zipCode.trim()) && <p role="alert" className="text-sm text-amber-800 dark:text-amber-200">This ZIP is not a five-digit US ZIP code. Choose your US practice location above; a four-digit postal code cannot unlock My Website.</p>}
                <Field label="Contact number" done={!!assets.phone.trim()} prefilled={prefillLabel('phone')}>
                  <PhoneInput id="practice-info-phone" label="Contact number" value={assets.phone} onValueChange={value => set('phone', value)} />
                </Field>
                <Field label="Office hours" done={!!assets.officeHours.trim()}>
                  <OfficeHoursEditor value={assets.officeHours} onChange={(v) => set('officeHours', v)} />
                </Field>
                {assets.deliveryModes.includes('Telehealth') && !assets.streetAddress.trim() && (
                  <Hint>Telehealth-only? You can leave the street address blank — city, state and ZIP are enough for listings.</Hint>
                )}
              </Section>

              {/* 3. Who you see & how */}
              <Section icon={<Stethoscope className="w-4 h-4 text-primary" />} title="3 · Who you see & how" hint="Drives your website services page, referral targeting and directory filters.">
                <Field label="How do you see patients?" done={assets.deliveryModes.length > 0} prefilled={prefillLabel('deliveryModes')}>
                  <ChipGroup options={optionsWithSaved(DELIVERY_OPTIONS, assets.deliveryModes)} selected={assets.deliveryModes} onToggle={(v) => toggleIn('deliveryModes', v)} />
                </Field>
                <Field label="Age groups you treat" done={assets.ageGroups.length > 0} prefilled={prefillLabel('ageGroups')}>
                  <ChipGroup options={optionsWithSaved(AGE_GROUP_OPTIONS, assets.ageGroups)} selected={assets.ageGroups} onToggle={(v) => toggleIn('ageGroups', v)} />
                </Field>
                <Field label="Populations served (optional)" done={assets.populations.length > 0} prefilled={prefillLabel('populations')}>
                  <ChipGroup options={optionsWithSaved(POPULATION_OPTIONS, assets.populations)} selected={assets.populations} onToggle={(v) => toggleIn('populations', v)} />
                </Field>
                <Field label="Languages spoken" done={assets.languages.length > 0}>
                  <ChipGroup options={LANGUAGE_OPTIONS} selected={assets.languages} onToggle={(v) => toggleIn('languages', v)} />
                </Field>
                <Field label="Are you accepting new patients?" done={assets.acceptingNewPatients !== null}>
                  <div className="flex gap-2">
                    {[{ v: true, l: 'Yes, accepting' }, { v: false, l: 'Waitlist / not right now' }].map((o) => (
                      <button
                        key={o.l}
                        type="button"
                        onClick={() => set('acceptingNewPatients', o.v)}
                        className={`min-h-[44px] rounded-lg border px-3 py-1.5 text-xs sm:min-h-[36px] font-medium transition-colors ${
                          assets.acceptingNewPatients === o.v
                            ? 'bg-[#23864f] border-[#23864f] text-white'
                            : 'bg-white/70 border-[#23864f]/20 text-foreground hover:border-[#23864f]/60 hover:bg-[#e3f4ea]/70'
                        }`}
                      >
                        {o.l}
                      </button>
                    ))}
                  </div>
                </Field>
              </Section>

              {/* 4. Insurance & fees */}
              <Section icon={<CreditCard className="w-4 h-4 text-primary" />} title="4 · Insurance & fees" hint="The #1 thing patients and referring providers check before reaching out.">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div id="insurance" className="sm:col-span-2 scroll-mt-24">
                    <Field label="Insurance & payment options" done={insuranceAnswered(assets.insurances, assets.insuranceNotSure)} prefilled={prefillLabel('insurances')}>
                      <InsuranceChoices
                        key={memberScope}
                        value={insuranceList(assets.insurances)}
                        notSure={assets.insuranceNotSure}
                        defaultCollapsed={insuranceAnswered(assets.insurances, assets.insuranceNotSure)}
                        onChange={answer => setAssets(previous => ({ ...previous, insurances: answer.insurances.join(', '), insuranceNotSure: answer.insuranceNotSure }))}
                      />
                    </Field>
                  </div>
                  <Field label="Fees / payment options" done={!!assets.fees.trim()}>
                    <Input value={assets.fees} onChange={(e) => set('fees', e.target.value)} placeholder="e.g. $250 intake, $150 follow-up, Sliding scale" />
                  </Field>
                </div>
              </Section>

              {/* 5. About you */}
              <Section icon={<Users className="w-4 h-4 text-primary" />} title="5 · About your practice" hint="We turn this into your website bio, referral intro paragraph and directory “About” copy.">
                <Field label="About your practice" required done={!!assets.bio.trim()}>
                  <Textarea id="practice-bio" aria-label="About your practice" aria-required="true" aria-invalid={bioError} aria-describedby={bioError ? 'practice-bio-error' : undefined} variant={bioError ? 'error' : 'default'} value={assets.bio} onChange={(e) => set('bio', e.target.value)} onBlur={() => setBioTouched(true)} placeholder="Who you help, your approach, and what makes your practice different. 3–5 sentences is plenty." rows={4} />
                  {bioError && <p id="practice-bio-error" role="alert" className="text-xs font-medium text-destructive">About your practice is required before continuing to My Website. You can still save an incomplete draft.</p>}
                </Field>
                <Field label="Anything our team should know?" done={!!assets.intakeNote.trim()}>
                  <Textarea value={assets.intakeNote} onChange={(e) => set('intakeNote', e.target.value)} placeholder="Optional — e.g. “Don't list my home office address”, preferred directory names, etc." rows={2} />
                </Field>
                <label ref={consentRef} className={`flex items-start gap-2.5 cursor-pointer rounded-lg border bg-white p-3 scroll-mt-28 ${consentError && !assets.authorized ? 'border-red-500 ring-2 ring-red-500/20' : 'border-primary/20'}`}>
                  <input
                    type="checkbox"
                    checked={assets.authorized}
                    aria-invalid={consentError && !assets.authorized}
                    aria-describedby="consent-required"
                    onChange={(e) => { set('authorized', e.target.checked); if (e.target.checked) setConsentError(false); }}
                    className="mt-0.5 h-4 w-4 rounded border-input accent-[#23864f]"
                  />
                  <span className="text-xs text-muted-foreground">
                    I authorize the team to use the details above to build my website, write referral
                    outreach, and create, claim and manage directory listings on my behalf. <span className="font-semibold text-foreground">(Required)</span>
                  </span>
                </label>
                {consentError && !assets.authorized && (
                  <p id="consent-required" role="alert" className="text-xs font-medium text-red-600">Please check this box to save your practice information.</p>
                )}
              </Section>

              {/* Actions */}
              {saveError && <p role="alert" data-testid="practice-save-error" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">{saveError}</p>}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1 border-t border-border/60">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5 pt-3 sm:pt-0">
                  <Globe2 className="w-3.5 h-3.5 text-[#23864f]" />
                  Saved once, reused everywhere — website, referrals and listings stay in sync.
                </p>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={skipPracticeInfo} className="text-muted-foreground">
                    <SkipForward className="w-4 h-4 mr-1.5" /> Skip for now
                  </Button>
                  <Button data-coach="home-practice-save" onClick={() => void save()} disabled={saving || !dirty} className="min-h-11 bg-[#23864f] hover:bg-[#1c6d41] text-white">
                    {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Check className="w-4 h-4 mr-1.5" />}
                    Save
                  </Button>
                  <Button data-testid="practice-continue" onClick={() => void save(true)} disabled={saving} className="min-h-11 bg-[#23864f] hover:bg-[#1c6d41] text-white">
                    {saving ? 'Saving…' : dirty ? 'Save & continue' : 'Continue to My Website'} <ArrowRight className="w-4 h-4 ml-1.5" />
                  </Button>
                </div>
              </div>
            </fieldset>
            </CardContent>
    </Card>
    </div>
    )}
    </div>
    </>
  );
}

function Section({ icon, title, hint, children }: { icon: React.ReactNode; title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl glass-soft p-4 space-y-4">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex-shrink-0">{icon}</span>
        <div>
          <h3 className="text-sm font-bold tracking-tight">{title}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function ChipGroup({ options, selected, onToggle }: { options: string[]; selected: string[]; onToggle: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = selected.includes(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(o)}
            className={`min-h-[44px] rounded-lg border px-3 py-1.5 text-xs sm:min-h-[36px] font-medium transition-colors ${
              on ? 'bg-[#23864f] border-[#23864f] text-white' : 'bg-white/70 border-[#23864f]/20 text-foreground hover:border-[#23864f]/60 hover:bg-[#e3f4ea]/70'
            }`}
          >
            {on && <Check className="w-3 h-3 inline mr-1 -mt-0.5" />}
            {o}
          </button>
        );
      })}
    </div>
  );
}

function Field({ label, required, done, prefilled, children }: { label: string; required?: boolean; done?: boolean; prefilled?: string; children: React.ReactNode }) {
  return (
    <div>
      <Label className="text-sm font-semibold flex flex-wrap items-center gap-1.5">
        {label}
        {required && <span className="text-destructive">*</span>}
        {done && <Check className="w-3.5 h-3.5 text-green-600" />}
        <PrefilledAnswer source={prefilled} />
      </Label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs text-muted-foreground/90 mt-1.5 flex items-start gap-1.5">
      <Lightbulb className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
      {children}
    </p>
  );
}

// Shows that the Brand Kit feeds My Website, with a link once the website step is unlocked.
function BrandKitWebsiteRow({ websiteUnlocked, showLink = true, className = 'mt-3' }: { websiteUnlocked: boolean; showLink?: boolean; className?: string }) {
  return (
    <div className={`${className} flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground`} data-testid="brand-kit-website-link">
      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
        <Globe2 className="w-3.5 h-3.5 text-primary" /> Applies to My Website
      </span>
      <span>Logo · brand color · contact details · booking link</span>
      {!showLink ? null : websiteUnlocked ? (
        <Link href="/my-website" className="inline-flex min-h-[32px] items-center gap-1 font-semibold text-primary hover:underline">
          Open My Website <ArrowRight className="w-3 h-3" />
        </Link>
      ) : (
        <span className="inline-flex items-center gap-1">
          <Lock className="w-3 h-3" /> My Website unlocks after Step 1
        </span>
      )}
    </div>
  );
}
