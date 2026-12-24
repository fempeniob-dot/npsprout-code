'use client';

import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  CheckCircle2, Loader2, Sparkles, ShieldCheck, ChevronDown, ChevronUp, Info,
  ClipboardPaste, Pencil, X, Wand2, Zap,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { SavedInsuranceAnswer } from '@/components/insurance-choices';
import { insuranceNotSure } from '@/lib/insurance-options';

/**
 * Fired whenever the user's practice profile changes anywhere in the app.
 * ProfileGapCard + OneClickOptimize both listen for this and refetch so the
 * "what we know" view and remaining gaps always stay in sync.
 */
export const PROFILE_UPDATED_EVENT = 'profile-updated';
export function emitProfileUpdated() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
}

// Canonical multi-select fee/payment options (practices routinely combine several).
const FEE_OPTIONS = [
  'In-network with insurance',
  'Out-of-network',
  'Sliding scale available',
  'Self-pay / private pay',
  'Free initial consult',
];

/**
 * Tool-specific framing for the gap card. The underlying data model (practice
 * profile) is shared across every tool, so only the copy changes. Presets are
 * exported below so each tool mounts the same card with its own voice.
 */
export interface GapCardCopy {
  subtitleKnown: string;
  pastePrompt: string;
  pasteHelp: string;
  pastePlaceholder: string;
}

// Default = Psychology Today Optimizer (original behavior, unchanged).
const DEFAULT_COPY: GapCardCopy = {
  subtitleKnown: 'We use this to write and score your profile. Confirm it looks right — edit anything that’s off.',
  pastePrompt: 'Already on Psychology Today? Paste your profile and we’ll fill these in for you',
  pasteHelp:
    'Copy the text from your live Psychology Today listing and paste it below. We’ll read it and pre-fill the fields — nothing is saved until you confirm. We never change anything on Psychology Today.',
  pastePlaceholder: 'Paste your Psychology Today profile text here...',
};

export const BIO_GAP_COPY: GapCardCopy = {
  subtitleKnown: 'Your bio is written straight from this. Confirm it looks right — edit anything that’s off.',
  pastePrompt: 'Have a bio or profile already? Paste it and we’ll pull in the details',
  pasteHelp:
    'Paste an existing bio or directory profile below. We’ll read it and pre-fill these fields — nothing is saved until you confirm.',
  pastePlaceholder: 'Paste an existing bio or profile here...',
};

export const REFERRAL_GAP_COPY: GapCardCopy = {
  subtitleKnown: 'Your referral outreach is tailored with this. Confirm it looks right — edit anything that’s off.',
  pastePrompt: 'Have a profile or bio handy? Paste it and we’ll pull in the details',
  pasteHelp:
    'Paste an existing profile or bio below. We’ll read it and pre-fill these fields — nothing is saved until you confirm.',
  pastePlaceholder: 'Paste an existing profile or bio here...',
};

export const COMMUNITY_GAP_COPY: GapCardCopy = {
  subtitleKnown: 'Your posts are personalized from this. Confirm it looks right — edit anything that’s off.',
  pastePrompt: 'Have a profile or bio handy? Paste it and we’ll pull in the details',
  pasteHelp:
    'Paste an existing profile or bio below. We’ll read it and pre-fill these fields — nothing is saved until you confirm.',
  pastePlaceholder: 'Paste an existing profile or bio here...',
};

type QKind = 'chips' | 'multiselect' | 'number' | 'text';
interface GapQuestion {
  key: string;
  label: string;
  hint?: string;
  kind: QKind;
  placeholder?: string;
  options?: string[];
  impact: 'high' | 'medium';
}
interface KnownField {
  key: string;
  label: string;
  kind: 'array' | 'string' | 'number' | 'multiselect';
  editable?: boolean;
  options?: string[];
}

// PT Optimizer configuration. Structured so other tools can pass their own
// config later without touching the component internals.
const PT_KNOWN: KnownField[] = [
  { key: 'specialties', label: 'Specialties', kind: 'array', editable: true },
  { key: 'states', label: 'State(s) licensed', kind: 'array', editable: true },
  { key: 'zipCode', label: 'Office ZIP', kind: 'string', editable: true },
  { key: 'practiceName', label: 'Practice', kind: 'string', editable: true },
  { key: 'feeModels', label: 'Fees & payment', kind: 'multiselect', editable: true, options: FEE_OPTIONS },
  { key: 'yearsExperience', label: 'Years in practice', kind: 'number', editable: true },
];

const PT_QUESTIONS: GapQuestion[] = [
  {
    key: 'feeModels',
    label: 'How do fees work in your practice?',
    hint: 'Select all that apply — most practices combine a few.',
    kind: 'multiselect',
    options: FEE_OPTIONS,
    impact: 'high',
  },
  {
    key: 'yearsExperience',
    label: 'How many years have you been in practice?',
    kind: 'number',
    placeholder: 'e.g. 8',
    impact: 'medium',
  },
];

// Read a profile value, honoring the legacy single feeModel string as a fallback.
function rawValue(profile: any, key: string): any {
  if (key === 'feeModels') {
    const arr = profile?.feeModels;
    if (Array.isArray(arr) && arr.length) return arr;
    if (profile?.feeModel) return [profile.feeModel];
    return [];
  }
  return profile?.[key];
}

function hasValueKind(profile: any, key: string, kind: string): boolean {
  const v = rawValue(profile, key);
  if (kind === 'array' || kind === 'multiselect') return Array.isArray(v) && v.length > 0;
  if (kind === 'number') return typeof v === 'number' && v > 0;
  return !!v && String(v).trim().length > 0;
}

function displayValue(profile: any, f: KnownField): string {
  const v = rawValue(profile, f.key);
  if (f.kind === 'array' || f.kind === 'multiselect') return (v || []).join(', ');
  return String(v ?? '');
}

export function ProfileGapCard({
  className = '',
  onSaved,
  copy,
  variant = 'card',
}: {
  className?: string;
  onSaved?: () => void;
  copy?: GapCardCopy;
  /** 'banner' renders a slim one-line prompt that expands on tap, and hides entirely when the profile is complete. */
  variant?: 'card' | 'banner';
}) {
  const c = copy ?? DEFAULT_COPY;
  const [bannerOpen, setBannerOpen] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(true);

  // Progressive gap answers. Arrays (chips/multiselect) are stored as string[]; others as string.
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [autoFilled, setAutoFilled] = useState<Set<string>>(new Set());
  // Extra facts extracted from a paste that aren't gap questions (education, certifications, languages).
  const [extras, setExtras] = useState<Record<string, any>>({});

  // Paste-to-auto-fill.
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [extracting, setExtracting] = useState(false);

  // Inline edit of known fields.
  const [editing, setEditing] = useState(false);
  const [editValues, setEditValues] = useState<Record<string, any>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  const load = useCallback(() => {
    fetch('/api/profile')
      .then((r) => r.json())
      .then((d) => {
        setProfile(d?.practiceProfile || null);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  useEffect(() => {
    load();
    const handler = () => load();
    window.addEventListener(PROFILE_UPDATED_EVENT, handler);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, handler);
  }, [load]);

  if (!loaded) return null;

  const known = PT_KNOWN.filter((f) => hasValueKind(profile, f.key, f.kind));
  const missingQuestions = PT_QUESTIONS.filter((q) => {
    const kind = q.kind === 'chips' ? 'array' : q.kind === 'multiselect' ? 'multiselect' : q.kind === 'number' ? 'number' : 'string';
    return !hasValueKind(profile, q.key, kind);
  });
  const dataRich = known.length >= 3;
  const complete = missingQuestions.length === 0;

  // Banner variant: invisible when complete, slim one-liner until tapped.
  if (variant === 'banner') {
    if (complete) return null;
    if (!bannerOpen) {
      return (
        <button
          onClick={() => setBannerOpen(true)}
          className={`w-full flex items-center gap-2.5 rounded-xl border border-primary/25 bg-primary/[0.04] px-3.5 py-2.5 text-left hover:bg-primary/[0.08] transition-colors ${className}`}
        >
          <Zap className="w-4 h-4 text-primary flex-shrink-0" />
          <span className="text-[12.5px] font-medium text-foreground/90 leading-snug flex-1 min-w-0 truncate">
            {missingQuestions.length} quick answer{missingQuestions.length === 1 ? '' : 's'} make{missingQuestions.length === 1 ? 's' : ''} your outreach sharper
          </span>
          <span className="text-[12px] font-semibold text-primary flex-shrink-0 hidden sm:inline">Complete profile</span>
          <ChevronDown className="w-4 h-4 text-primary flex-shrink-0" />
        </button>
      );
    }
  }

  const extraLabels: Record<string, string> = {
    education: 'Education',
    certifications: 'Credentials',
    languages: 'Languages',
  };
  const extraKeys = Object.keys(extras).filter((k) => {
    const v = extras[k];
    return Array.isArray(v) ? v.length > 0 : !!v;
  });

  const setAnswer = (key: string, val: any) => setAnswers((a) => ({ ...a, [key]: val }));
  const toggleMulti = (key: string, opt: string, source: 'answer' | 'edit') => {
    const setter = source === 'answer' ? setAnswers : setEditValues;
    setter((a: any) => {
      const cur: string[] = Array.isArray(a[key]) ? a[key] : [];
      const next = cur.includes(opt) ? cur.filter((x) => x !== opt) : [...cur, opt];
      return { ...a, [key]: next };
    });
  };

  const answeredCount = missingQuestions.filter((q) => {
    const v = answers[q.key];
    return Array.isArray(v) ? v.length > 0 : !!(v && String(v).trim());
  }).length + extraKeys.length;

  // ---- Paste extraction ----
  const runExtract = async () => {
    const text = pasteText.trim();
    if (text.length < 30) {
      toast.error('Paste a bit more of your profile so we can read it.');
      return;
    }
    setExtracting(true);
    try {
      const res = await fetch('/api/pt-optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'extract', pastedProfile: { whatIHelp: text } }),
      });
      const data = await res.json();
      const ex = data?.extractedProfile;
      if (!ex || Object.keys(ex).length === 0) {
        toast('We read your profile but didn\u2019t find new details to add. You can still answer below.', { icon: 'ℹ️' });
        setShowPaste(false);
        return;
      }
      const filled = new Set(autoFilled);
      const nextAnswers: Record<string, any> = { ...answers };
      const nextExtras: Record<string, any> = { ...extras };
      if (ex.feeModels?.length) { nextAnswers.feeModels = ex.feeModels; filled.add('feeModels'); }
      if (typeof ex.yearsExperience === 'number') { nextAnswers.yearsExperience = String(ex.yearsExperience); filled.add('yearsExperience'); }
      if (ex.education) nextExtras.education = ex.education;
      if (ex.certifications?.length) nextExtras.certifications = ex.certifications;
      if (ex.languages?.length) nextExtras.languages = ex.languages;
      setAnswers(nextAnswers);
      setExtras(nextExtras);
      setAutoFilled(filled);
      setShowPaste(false);
      setExpanded(true);
      toast.success('We filled in what we found — review it and save.');
    } catch {
      toast.error('Could not read that right now. Please try again.');
    } finally {
      setExtracting(false);
    }
  };

  // ---- Save progressive answers (+ any paste extras) ----
  const save = async () => {
    const payload: Record<string, any> = {};
    for (const q of missingQuestions) {
      const v = answers[q.key];
      if (q.kind === 'chips') {
        const arr = String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
        if (arr.length) payload[q.key] = arr;
      } else if (q.kind === 'multiselect') {
        if (Array.isArray(v) && v.length) payload[q.key] = v;
      } else if (q.kind === 'number') {
        const n = parseInt(String(v || ''), 10);
        if (!Number.isNaN(n)) payload[q.key] = n;
      } else if (v && String(v).trim()) {
        payload[q.key] = String(v).trim();
      }
    }
    // Include paste-extracted extras (languages is informational only — no column).
    if (extras.education) payload.education = extras.education;
    if (extras.certifications?.length) payload.certifications = extras.certifications;

    if (Object.keys(payload).length === 0) {
      toast.error('Add at least one answer to save.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('failed');
      toast.success('Saved to your profile — every tool just got smarter');
      setAnswers({});
      setExtras({});
      setAutoFilled(new Set());
      emitProfileUpdated();
      onSaved?.();
    } catch {
      toast.error('Could not save right now. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // ---- Inline edit of known fields ----
  const startEdit = () => {
    const seed: Record<string, any> = {};
    for (const f of known.filter((k) => k.editable)) {
      const v = rawValue(profile, f.key);
      if (f.kind === 'array') seed[f.key] = (v || []).join(', ');
      else if (f.kind === 'multiselect') seed[f.key] = Array.isArray(v) ? [...v] : [];
      else seed[f.key] = v == null ? '' : String(v);
    }
    setEditValues(seed);
    setEditing(true);
  };

  const saveEdit = async () => {
    const payload: Record<string, any> = {};
    for (const f of known.filter((k) => k.editable)) {
      const v = editValues[f.key];
      if (f.kind === 'array') {
        payload[f.key] = String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
      } else if (f.kind === 'multiselect') {
        payload[f.key] = Array.isArray(v) ? v : [];
      } else if (f.kind === 'number') {
        const n = parseInt(String(v || ''), 10);
        payload[f.key] = Number.isNaN(n) ? null : n;
      } else {
        payload[f.key] = String(v || '').trim() || null;
      }
    }
    setSavingEdit(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('failed');
      toast.success('Profile updated');
      setEditing(false);
      emitProfileUpdated();
      onSaved?.();
    } catch {
      toast.error('Could not save your changes. Please try again.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <Card className={`border-primary/20 bg-card ${className}`}>
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/12 flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="w-5 h-5 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-[15px] leading-tight">
                {known.length > 0 ? "Here's what we already know about you" : "Let's set up a few essentials"}
              </h3>
              <button
                onClick={() => (variant === 'banner' ? setBannerOpen(false) : setExpanded((v) => !v))}
                className="text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
                aria-label={variant === 'banner' ? 'Collapse' : expanded ? 'Collapse' : 'Expand'}
              >
                {(variant === 'banner' || expanded) ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              {known.length > 0
                ? c.subtitleKnown
                : 'A couple of quick answers and every tool can tailor itself to your practice.'}
            </p>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              {/* Paste-to-auto-fill entry point */}
              {!complete && (
                <div className="mt-3.5">
                  {!showPaste ? (
                    <button
                      onClick={() => setShowPaste(true)}
                      className="w-full flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/[0.04] px-3 py-2.5 text-left hover:bg-primary/[0.07] transition-colors"
                    >
                      <ClipboardPaste className="w-4 h-4 text-primary flex-shrink-0" />
                      <span className="text-[12.5px] font-medium text-foreground/90 leading-snug">
                        {c.pastePrompt}
                      </span>
                    </button>
                  ) : (
                    <div className="rounded-xl border border-primary/30 bg-primary/[0.03] p-3">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[12px] font-semibold flex items-center gap-1.5">
                          <ClipboardPaste className="w-3.5 h-3.5 text-primary" /> Paste your profile
                        </span>
                        <button onClick={() => setShowPaste(false)} className="text-muted-foreground hover:text-foreground">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[10.5px] text-muted-foreground leading-relaxed mb-2">
                        {c.pasteHelp}
                      </p>
                      <Textarea
                        value={pasteText}
                        onChange={(e) => setPasteText(e.target.value)}
                        placeholder={c.pastePlaceholder}
                        className="text-sm min-h-[110px]"
                      />
                      <Button onClick={runExtract} disabled={extracting} className="w-full h-9 text-sm font-semibold mt-2">
                        {extracting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Wand2 className="w-4 h-4 mr-2" />}
                        {extracting ? 'Reading your profile…' : 'Fill in my details'}
                      </Button>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-3.5"><SavedInsuranceAnswer value={profile?.insurances ?? []} notSure={insuranceNotSure(profile?.onboardingAnswers)} /></div>

              {/* Known chips (with inline edit) */}
              {known.length > 0 && !editing && (
                <div className="mt-3.5">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">On file</span>
                    <button
                      onClick={startEdit}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {known.map((f) => (
                      <span
                        key={f.key}
                        className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/[0.05] px-2.5 py-1 text-[11.5px]"
                      >
                        <CheckCircle2 className="w-3 h-3 text-primary flex-shrink-0" />
                        <span className="text-muted-foreground">{f.label}:</span>
                        <span className="font-medium text-foreground/90 truncate max-w-[220px]">{displayValue(profile, f)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Inline edit form for known fields */}
              {editing && (
                <div className="mt-3.5 rounded-xl border bg-muted/30 p-3.5 space-y-3">
                  <div className="flex items-center gap-1.5">
                    <Pencil className="w-3.5 h-3.5 text-primary" />
                    <span className="text-xs font-semibold">Edit your details</span>
                  </div>
                  {known.filter((k) => k.editable).map((f) => (
                    <div key={f.key}>
                      <label className="text-[12px] font-medium">{f.label}</label>
                      <div className="mt-1.5">
                        {f.kind === 'multiselect' ? (
                          <div className="flex flex-wrap gap-1.5">
                            {f.options!.map((opt) => {
                              const sel = Array.isArray(editValues[f.key]) && editValues[f.key].includes(opt);
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => toggleMulti(f.key, opt, 'edit')}
                                  className={`rounded-full border px-2.5 py-1 text-[11.5px] transition-colors ${sel ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background hover:bg-muted'}`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <Input
                            value={editValues[f.key] ?? ''}
                            onChange={(e) => setEditValues((a) => ({ ...a, [f.key]: e.target.value }))}
                            placeholder={f.kind === 'array' ? 'Separate with commas' : ''}
                            inputMode={f.kind === 'number' ? 'numeric' : 'text'}
                            className="h-9 text-sm"
                          />
                        )}
                      </div>
                    </div>
                  ))}
                  <div className="flex gap-2 pt-1">
                    <Button onClick={saveEdit} disabled={savingEdit} className="h-9 text-sm font-semibold flex-1">
                      {savingEdit ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                      {savingEdit ? 'Saving…' : 'Save changes'}
                    </Button>
                    <Button variant="ghost" className="h-9 text-sm" onClick={() => setEditing(false)} disabled={savingEdit}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {/* Progressive gap questions */}
              {!complete && !editing && (
                <div className="mt-4 rounded-xl border bg-muted/30 p-3.5">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <Sparkles className="w-3.5 h-3.5 text-primary" />
                    <span className="text-xs font-semibold">
                      {dataRich ? 'Fill a couple of gaps' : 'Add the essentials'}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed mb-3">
                    We only ask for what we don&apos;t already have. Answer what you can — nothing is required.
                  </p>

                  <div className="space-y-3">
                    {missingQuestions.map((q) => {
                      const isAuto = autoFilled.has(q.key);
                      return (
                        <div key={q.key}>
                          <label className="text-[12px] font-medium flex items-center gap-1.5 flex-wrap">
                            {q.label}
                            {q.impact === 'high' && (
                              <span className="text-[9px] font-bold text-primary uppercase tracking-wide">High impact</span>
                            )}
                            {isAuto && (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-green-700 dark:text-green-400 uppercase tracking-wide">
                                <Wand2 className="w-2.5 h-2.5" /> From your profile
                              </span>
                            )}
                          </label>
                          {q.hint && (
                            <p className="text-[10.5px] text-muted-foreground flex items-start gap-1 mt-0.5">
                              <Info className="w-3 h-3 mt-[1px] flex-shrink-0" /> {q.hint}
                            </p>
                          )}
                          <div className="mt-1.5">
                            {q.kind === 'multiselect' ? (
                              <div className={`flex flex-wrap gap-1.5 ${isAuto ? 'rounded-lg ring-1 ring-green-500/40 p-1' : ''}`}>
                                {q.options!.map((opt) => {
                                  const sel = Array.isArray(answers[q.key]) && answers[q.key].includes(opt);
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() => toggleMulti(q.key, opt, 'answer')}
                                      className={`rounded-full border px-2.5 py-1 text-[11.5px] transition-colors ${sel ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background hover:bg-muted'}`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <Input
                                value={answers[q.key] ?? ''}
                                onChange={(e) => setAnswer(q.key, e.target.value)}
                                placeholder={q.placeholder}
                                inputMode={q.kind === 'number' ? 'numeric' : 'text'}
                                className={`h-9 text-sm ${isAuto ? 'ring-1 ring-green-500/40' : ''}`}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Extra facts picked up from a paste (not gap questions) */}
                  {extraKeys.length > 0 && (
                    <div className="mt-3 rounded-lg border border-green-500/30 bg-green-500/[0.04] p-2.5">
                      <p className="text-[10.5px] font-semibold text-green-700 dark:text-green-400 flex items-center gap-1 mb-1.5">
                        <Wand2 className="w-3 h-3" /> Also found on your profile — saved when you confirm
                      </p>
                      <div className="space-y-1">
                        {extraKeys.map((k) => (
                          <div key={k} className="text-[11.5px] flex gap-1.5">
                            <span className="text-muted-foreground flex-shrink-0">{extraLabels[k] || k}:</span>
                            <span className="font-medium text-foreground/90">
                              {Array.isArray(extras[k]) ? extras[k].join(', ') : String(extras[k])}
                              {k === 'languages' && <span className="text-muted-foreground"> (shown for reference)</span>}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <Button
                    onClick={save}
                    disabled={saving || answeredCount === 0}
                    className="w-full h-10 text-sm font-semibold mt-3.5"
                  >
                    {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                    {saving ? 'Saving…' : answeredCount > 0 ? `Save ${answeredCount} to my profile` : 'Save to my profile'}
                  </Button>
                </div>
              )}

              {complete && known.length > 0 && !editing && (
                <div className="mt-3.5 flex items-center gap-2 text-[12px] text-green-700 dark:text-green-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Your profile is looking complete — nice work. Everything below is tailored to it.</span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}