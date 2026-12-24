'use client';
import { ZipSelect } from '@/components/address-cascade';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Sparkles, Loader2, Copy, CheckCircle2, Star, MapPin, ChevronDown,
  Wand2, TrendingUp, ListChecks, Circle, Pencil, RefreshCw, ClipboardPaste,
  ArrowRight, PenLine, PlusCircle, X, ShieldCheck,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { emitProfileUpdated } from './profile-gap-card';

interface SpecRec { specialty: string; why: string }
interface ExtractedProfile {
  insurances?: string[];
  feeModels?: string[];
  yearsExperience?: number;
  education?: string;
  certifications?: string[];
  languages?: string[];
}
interface ChecklistItem { item: string; done: boolean; impact: 'high' | 'medium' | 'low' }
interface ZipPlan { officeZip: string; listingZips: string[]; rationale: string }
interface GapItem { section: string; before: string; whatChanged: string; why: string }
interface OptimizeResult {
  headline: string;
  headlineAlternates: string[];
  whatIHelp: string;
  myApproach: string;
  aboutMe: string;
  searchPreview: string;
  recommendedSpecialtiesToStar: SpecRec[];
  gapAnalysis?: GapItem[];
  extractedProfile?: ExtractedProfile | null;
  zipPlan: ZipPlan;
  checklist: ChecklistItem[];
  profileStrengthBefore: number;
  profileStrengthAfter: number;
}

type SectionKey = 'headline' | 'whatIHelp' | 'myApproach' | 'aboutMe';

const LOADING_STEPS = [
  'Reading your practice profile…',
  'Writing your search-optimized narrative boxes…',
  'Picking your 3 highest-converting specialties…',
  'Building your ZIP visibility plan…',
];

function StrengthRing({ value, label }: { value: number; label: string }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const offset = c - (value / 100) * c;
  const color = value >= 75 ? '#16a34a' : value >= 45 ? '#23864f' : '#d97706';
  return (
    <div className="flex flex-col items-center">
      <div className="relative w-[78px] h-[78px]">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 78 78">
          <circle cx="39" cy="39" r={r} fill="none" stroke="currentColor" strokeWidth="7" className="text-muted/40" />
          <motion.circle
            cx="39" cy="39" r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round"
            strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-xl font-bold" style={{ color }}>{value}</span>
        </div>
      </div>
      <span className="text-[11px] text-muted-foreground mt-1">{label}</span>
    </div>
  );
}

/**
 * A single result section that can be copied, inline-edited, and regenerated
 * with a short feedback note (e.g. "make it warmer", "emphasize trauma work").
 */
function EditableBox({
  label, sectionKey, text, max, onChange, onRegenerated,
}: {
  label: string;
  sectionKey: SectionKey;
  text: string;
  max: number;
  onChange: (v: string) => void;
  onRegenerated?: (alternates: string[]) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [regenerating, setRegenerating] = useState(false);
  const over = text.length > max;

  useEffect(() => { setDraft(text); }, [text]);

  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success(`${label} copied`);
    setTimeout(() => setCopied(false), 1800);
  };

  const saveEdit = () => {
    onChange(draft.slice(0, max));
    setEditing(false);
    toast.success(`${label} updated`);
  };

  const regenerate = async () => {
    setRegenerating(true);
    try {
      const res = await fetch('/api/pt-optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'regenerate', section: sectionKey, feedback, current: text }),
      });
      const data = await res.json();
      if (!res.ok || data?.error) throw new Error(data?.error || 'failed');
      onChange(String(data.text || ''));
      if (onRegenerated && Array.isArray(data.alternates)) onRegenerated(data.alternates);
      setShowFeedback(false);
      setFeedback('');
      toast.success(`${label} regenerated`);
    } catch {
      toast.error('Could not regenerate. Please try again.');
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="rounded-xl border bg-card p-3.5">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs font-semibold">{label}</span>
        <span className={`text-[10px] font-medium ${over ? 'text-red-500' : 'text-muted-foreground'}`}>
          {text.length} / {max}
        </span>
      </div>

      {editing ? (
        <div className="space-y-2">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="text-[13px] leading-relaxed min-h-[90px]"
            maxLength={max + 40}
          />
          <div className="flex items-center gap-2">
            <Button size="sm" className="h-8 text-xs" onClick={saveEdit}>Save</Button>
            <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => { setDraft(text); setEditing(false); }}>Cancel</Button>
            <span className={`text-[10px] ml-auto ${draft.length > max ? 'text-red-500' : 'text-muted-foreground'}`}>{draft.length} / {max}</span>
          </div>
        </div>
      ) : (
        <p className="text-[13px] leading-relaxed text-foreground/85 whitespace-pre-wrap">{text}</p>
      )}

      {!editing && (
        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={copy}>
            {copied ? <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-green-600" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setEditing(true)}>
            <Pencil className="w-3.5 h-3.5 mr-1" /> Edit
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setShowFeedback((v) => !v)}>
            <RefreshCw className="w-3.5 h-3.5 mr-1" /> Redo
          </Button>
        </div>
      )}

      <AnimatePresence>
        {showFeedback && !editing && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-2 overflow-hidden">
            <Input
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="How should we change it? e.g. make it warmer, emphasize trauma work"
              className="h-9 text-xs"
              onKeyDown={(e) => { if (e.key === 'Enter' && !regenerating) regenerate(); }}
            />
            <Button size="sm" className="h-8 text-xs w-full mt-2" onClick={regenerate} disabled={regenerating}>
              {regenerating ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 mr-1" />}
              {regenerating ? 'Regenerating…' : 'Regenerate this section'}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function OneClickOptimize({ onEditManually }: { onEditManually?: () => void }) {
  const [loading, setLoading] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [applied, setApplied] = useState(false);
  const [applying, setApplying] = useState(false);
  const [zipOffice, setZipOffice] = useState('');
  const [zip1, setZip1] = useState('');
  const [zip2, setZip2] = useState('');

  // Paste-to-profile enrichment (fields we learned from the pasted profile).
  const [enrichSaved, setEnrichSaved] = useState(false);
  const [enrichSaving, setEnrichSaving] = useState(false);
  const [enrichDismissed, setEnrichDismissed] = useState(false);

  // Readiness — decides whether we lead with the easy button or nudge setup first.
  const [ready, setReady] = useState<boolean | null>(null);

  // Optional "paste your current profile" baseline (compliant: user-paste only, never scraped).
  const [showPaste, setShowPaste] = useState(false);
  const [pHeadline, setPHeadline] = useState('');
  const [pWhatIHelp, setPWhatIHelp] = useState('');
  const [pApproach, setPApproach] = useState('');
  const [pAbout, setPAbout] = useState('');

  useEffect(() => {
    let active = true;
    const check = () => {
      fetch('/api/profile')
        .then((r) => r.json())
        .then((d) => {
          if (!active) return;
          const p = d?.practiceProfile;
          const hasSpecialties = (p?.specialties || []).length > 0;
          const hasLocation = !!(p?.zipCode || p?.officeZip) || (p?.states || []).length > 0;
          setReady(Boolean(hasSpecialties && hasLocation));
        })
        .catch(() => { if (active) setReady(true); });
    };
    check();
    window.addEventListener('profile-updated', check);
    return () => { active = false; window.removeEventListener('profile-updated', check); };
  }, []);

  const hasPasted = [pHeadline, pWhatIHelp, pApproach, pAbout].some((v) => v.trim());

  const run = async () => {
    setLoading(true);
    setResult(null);
    setApplied(false);
    setEnrichSaved(false);
    setEnrichDismissed(false);
    setStepIdx(0);
    const ticker = setInterval(() => setStepIdx((i) => Math.min(i + 1, LOADING_STEPS.length - 1)), 1600);
    try {
      const res = await fetch('/api/pt-optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'generate',
          ...(hasPasted ? { pastedProfile: { headline: pHeadline, whatIHelp: pWhatIHelp, myApproach: pApproach, aboutMe: pAbout } } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || data?.error) throw new Error(data?.error || 'failed');
      setResult(data);
      setZipOffice(data?.zipPlan?.officeZip || '');
      setZip1(data?.zipPlan?.listingZips?.[0] || '');
      setZip2(data?.zipPlan?.listingZips?.[1] || '');
      toast.success(hasPasted ? 'Your before → after analysis is ready' : 'Your optimized profile is ready');
    } catch {
      toast.error('Could not optimize right now. Please try again.');
    } finally {
      clearInterval(ticker);
      setLoading(false);
    }
  };

  const setField = (key: SectionKey, v: string) => {
    setResult((prev) => (prev ? { ...prev, [key]: v } : prev));
  };

  const applyPlan = async () => {
    if (!result) return;
    setApplying(true);
    try {
      const res = await fetch('/api/pt-optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'apply',
          officeZip: zipOffice,
          listingArea1Zip: zip1,
          listingArea2Zip: zip2,
          topSpecialties: (result.recommendedSpecialtiesToStar || []).map((s) => s.specialty),
        }),
      });
      const data = await res.json();
      if (!res.ok || data?.error) throw new Error(data?.error || 'failed');
      setApplied(true);
      toast.success('ZIP plan & featured specialties saved to your profile');
    } catch {
      toast.error('Could not save. Please try again.');
    } finally {
      setApplying(false);
    }
  };

  const gapFor = (key: SectionKey) => (result?.gapAnalysis || []).find((g) => g.section === key);

  // Build a friendly, human list of what we extracted from the pasted profile.
  const enrichItems: { label: string; value: string; saved: boolean }[] = (() => {
    const ex = result?.extractedProfile;
    if (!ex) return [];
    const items: { label: string; value: string; saved: boolean }[] = [];
    if (ex.insurances?.length) items.push({ label: 'Insurance accepted', value: ex.insurances.join(', '), saved: true });
    if (ex.feeModels?.length) items.push({ label: 'Fees & payment', value: ex.feeModels.join(', '), saved: true });
    if (typeof ex.yearsExperience === 'number') items.push({ label: 'Years in practice', value: String(ex.yearsExperience), saved: true });
    if (ex.education) items.push({ label: 'Education', value: ex.education, saved: true });
    if (ex.certifications?.length) items.push({ label: 'Credentials', value: ex.certifications.join(', '), saved: true });
    if (ex.languages?.length) items.push({ label: 'Languages', value: ex.languages.join(', '), saved: false });
    return items;
  })();
  const hasSavableEnrichment = enrichItems.some((i) => i.saved);

  const saveEnrichment = async () => {
    const ex = result?.extractedProfile;
    if (!ex) return;
    const payload: Record<string, any> = {};
    if (ex.insurances?.length) payload.insurances = ex.insurances;
    if (ex.feeModels?.length) payload.feeModels = ex.feeModels;
    if (typeof ex.yearsExperience === 'number') payload.yearsExperience = ex.yearsExperience;
    if (ex.education) payload.education = ex.education;
    if (ex.certifications?.length) payload.certifications = ex.certifications;
    if (Object.keys(payload).length === 0) { setEnrichDismissed(true); return; }
    setEnrichSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('failed');
      setEnrichSaved(true);
      emitProfileUpdated();
      toast.success('Saved to your profile — your tools just got smarter');
    } catch {
      toast.error('Could not save right now. Please try again.');
    } finally {
      setEnrichSaving(false);
    }
  };

  return (
    <Card id="easy-start" className="scroll-mt-24 border-primary/25 bg-gradient-to-br from-primary/[0.06] to-purple-500/[0.05] overflow-hidden">
      <CardContent className="p-4 sm:p-5">
        {/* Hero */}
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-primary/15 flex items-center justify-center flex-shrink-0">
            <Wand2 className="w-5 h-5 text-primary" />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-[15px] leading-tight">Optimize my whole profile</h3>
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              One tap rewrites all 3 narrative boxes, picks your best specialties, and builds your ZIP plan —
              within Psychology Today’s exact limits. Review everything before anything is saved.
            </p>
          </div>
        </div>

        {/* Gentle setup nudge if the profile is too sparse for a great result */}
        {!result && ready === false && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/20 p-3 text-[12px] text-amber-800 dark:text-amber-300 leading-relaxed">
            Add your <strong>specialties</strong> and <strong>location</strong> first for the sharpest result — or
            tap below and we’ll start from smart PMHNP defaults you can refine.
          </div>
        )}

        {!result && (
          <>
            <Button
              onClick={run}
              disabled={loading}
              className="w-full mt-4 h-12 text-[15px] font-semibold"
            >
              {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Sparkles className="w-5 h-5 mr-2" />}
              {loading ? 'Optimizing…' : hasPasted ? 'Analyze & optimize my profile' : 'Optimize my profile'}
            </Button>

            {/* Optional compliant paste-baseline */}
            {!loading && (
              <div className="mt-3">
                <button
                  onClick={() => setShowPaste((v) => !v)}
                  className="w-full flex items-center justify-center gap-1.5 text-xs font-medium text-primary"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  Already on Psychology Today? Paste your profile — get a before → after &amp; auto-fill your details
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showPaste ? 'rotate-180' : ''}`} />
                </button>
                <AnimatePresence>
                  {showPaste && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                      <div className="mt-3 space-y-2.5 rounded-xl border bg-card/60 p-3">
                        <p className="text-[11px] text-muted-foreground leading-relaxed">
                          Copy the text straight from your live Psychology Today listing and paste it here. We’ll compare
                          it to the optimized version <strong>and</strong> quietly pull in details like insurance, fees, and
                          credentials to fill your profile — so every tool gets smarter. Leave any box blank if you don’t have it yet.
                        </p>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Current headline</label>
                          <Input value={pHeadline} onChange={(e) => setPHeadline(e.target.value)} className="h-9 text-sm" placeholder="Your current PT headline" />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Current “What can I help you with?”</label>
                          <Textarea value={pWhatIHelp} onChange={(e) => setPWhatIHelp(e.target.value)} className="text-sm min-h-[70px]" placeholder="Paste this box from your profile" />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Current “What’s my approach?”</label>
                          <Textarea value={pApproach} onChange={(e) => setPApproach(e.target.value)} className="text-sm min-h-[60px]" placeholder="Paste this box from your profile" />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Current “About me”</label>
                          <Textarea value={pAbout} onChange={(e) => setPAbout(e.target.value)} className="text-sm min-h-[60px]" placeholder="Paste this box from your profile" />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Calm, always-present manual path — never hidden */}
            {!loading && onEditManually && (
              <button
                onClick={onEditManually}
                className="w-full mt-3 flex items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                <PenLine className="w-3.5 h-3.5" />
                Prefer to review and edit each section yourself? Use the guided builder
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </>
        )}

        {/* Loading steps */}
        {loading && (
          <div className="mt-3 space-y-1.5">
            {LOADING_STEPS.map((s, i) => (
              <div key={i} className={`flex items-center gap-2 text-xs transition-opacity ${i <= stepIdx ? 'opacity-100' : 'opacity-40'}`}>
                {i < stepIdx ? <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                  : i === stepIdx ? <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                  : <Circle className="w-3.5 h-3.5 text-muted-foreground" />}
                <span>{s}</span>
              </div>
            ))}
          </div>
        )}

        {/* Results */}
        <AnimatePresence>
          {result && (
            <motion.div
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className="mt-4 space-y-4"
            >
              {/* Strength before/after */}
              <div className="rounded-xl bg-card border p-4">
                <div className="flex items-center justify-center gap-6">
                  <StrengthRing value={result.profileStrengthBefore} label="Before" />
                  <div className="flex flex-col items-center text-primary">
                    <TrendingUp className="w-6 h-6" />
                    <span className="text-[11px] font-semibold mt-0.5">
                      +{Math.max(0, result.profileStrengthAfter - result.profileStrengthBefore)}
                    </span>
                  </div>
                  <StrengthRing value={result.profileStrengthAfter} label="After applying" />
                </div>
                <p className="text-[11.5px] text-center text-muted-foreground mt-3">
                  Profiles this complete typically see 2–3× more inquiries.
                </p>
              </div>

              {/* Gap analysis summary (only when the user pasted their current profile) */}
              {(result.gapAnalysis?.length ?? 0) > 0 && (
                <div className="rounded-xl border border-primary/20 bg-primary/[0.04] p-3.5">
                  <span className="text-[11px] font-semibold text-primary uppercase tracking-wide">Your before → after coaching</span>
                  <div className="mt-2 space-y-2.5">
                    {result.gapAnalysis!.map((g, i) => (
                      <div key={i} className="text-[12px] leading-relaxed">
                        <span className="font-semibold">
                          {g.section === 'headline' ? 'Headline'
                            : g.section === 'whatIHelp' ? 'What can I help you with?'
                            : g.section === 'myApproach' ? 'What’s my approach?'
                            : 'About me'}
                        </span>
                        <span className="text-foreground/80"> — {g.whatChanged}</span>
                        {g.why && <span className="text-muted-foreground"> {g.why}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Paste-to-profile enrichment — fields we learned from the pasted text
                  that we didn't already have. One tap fills the profile everywhere. */}
              {enrichItems.length > 0 && !enrichDismissed && (
                <div className="rounded-xl border border-primary/25 bg-primary/[0.05] p-3.5">
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="text-[13px] font-semibold">We picked up a few details from your profile</span>
                      <p className="text-[11px] text-muted-foreground leading-relaxed mt-0.5">
                        {enrichSaved
                          ? 'Saved to your profile — every tool now uses these.'
                          : 'These aren’t in your profile yet. Save them so every tool (bios, website, referrals) can use them too.'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 space-y-1.5">
                    {enrichItems.map((it, i) => (
                      <div key={i} className="flex items-baseline gap-2 text-[12px]">
                        <CheckCircle2 className={`w-3.5 h-3.5 flex-shrink-0 translate-y-0.5 ${enrichSaved ? 'text-green-600' : 'text-primary'}`} />
                        <span className="text-muted-foreground flex-shrink-0">{it.label}:</span>
                        <span className="font-medium text-foreground/90">{it.value}</span>
                      </div>
                    ))}
                  </div>

                  {!enrichSaved && hasSavableEnrichment && (
                    <div className="mt-3 flex items-center gap-2">
                      <Button size="sm" className="h-9 text-xs font-semibold flex-1" onClick={saveEnrichment} disabled={enrichSaving}>
                        {enrichSaving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <PlusCircle className="w-3.5 h-3.5 mr-1.5" />}
                        {enrichSaving ? 'Saving…' : 'Save these to my profile'}
                      </Button>
                      <Button size="sm" variant="ghost" className="h-9 text-xs" onClick={() => setEnrichDismissed(true)}>
                        <X className="w-3.5 h-3.5 mr-1" /> Not now
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Search preview */}
              <div className="rounded-xl border border-primary/20 bg-primary/[0.04] p-3.5">
                <span className="text-[11px] font-semibold text-primary uppercase tracking-wide">How you’ll appear in search</span>
                <p className="text-[13px] leading-relaxed mt-1.5 text-foreground/85">{result.searchPreview}</p>
              </div>

              {/* Headline */}
              <EditableBox
                label="Headline" sectionKey="headline" text={result.headline} max={100}
                onChange={(v) => setField('headline', v)}
                onRegenerated={(alts) => setResult((prev) => (prev ? { ...prev, headlineAlternates: alts } : prev))}
              />
              {result.headlineAlternates?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {result.headlineAlternates.map((h, i) => (
                    <button
                      key={i}
                      onClick={() => setField('headline', h)}
                      className="text-[11px] rounded-full bg-muted px-2.5 py-1 text-muted-foreground hover:bg-muted/70 transition-colors"
                      title="Use this headline"
                    >
                      Alt: {h}
                    </button>
                  ))}
                </div>
              )}

              {/* Narrative boxes */}
              <EditableBox label="What can I help you with?" sectionKey="whatIHelp" text={result.whatIHelp} max={640} onChange={(v) => setField('whatIHelp', v)} />
              <EditableBox label="What's my approach?" sectionKey="myApproach" text={result.myApproach} max={360} onChange={(v) => setField('myApproach', v)} />
              <EditableBox label="About me" sectionKey="aboutMe" text={result.aboutMe} max={360} onChange={(v) => setField('aboutMe', v)} />

              {/* Recommended specialties */}
              {result.recommendedSpecialtiesToStar?.length > 0 && (
                <div className="rounded-xl border bg-card p-3.5">
                  <div className="flex items-center gap-1.5 mb-2">
                    <Star className="w-4 h-4 text-amber-500" />
                    <span className="text-xs font-semibold">Star these 3 specialties on PT</span>
                  </div>
                  <div className="space-y-2">
                    {result.recommendedSpecialtiesToStar.map((s, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <span className="text-[11px] font-bold text-amber-600 mt-0.5">{i + 1}.</span>
                        <div>
                          <span className="text-[13px] font-medium">{s.specialty}</span>
                          <p className="text-[11px] text-muted-foreground">{s.why}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ZIP plan */}
              <div className="rounded-xl border bg-card p-3.5">
                <div className="flex items-center gap-1.5 mb-1">
                  <MapPin className="w-4 h-4 text-primary" />
                  <span className="text-xs font-semibold">Your ZIP visibility plan</span>
                </div>
                {result.zipPlan?.rationale && (
                  <p className="text-[11px] text-muted-foreground mb-2.5">{result.zipPlan.rationale}</p>
                )}
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-muted-foreground">Office ZIP</label>
                    <ZipSelect value={zipOffice} onChange={setZipOffice} />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground">Listing ZIP 1</label>
                    <ZipSelect value={zip1} onChange={setZip1} />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground">Listing ZIP 2</label>
                    <ZipSelect value={zip2} onChange={setZip2} />
                  </div>
                </div>
              </div>

              {/* Checklist */}
              {result.checklist?.length > 0 && (
                <div className="rounded-xl border bg-card p-3.5">
                  <div className="flex items-center gap-1.5 mb-2">
                    <ListChecks className="w-4 h-4 text-primary" />
                    <span className="text-xs font-semibold">Finish your profile</span>
                  </div>
                  <div className="space-y-1.5">
                    {result.checklist.map((c, i) => (
                      <div key={i} className="flex items-center gap-2 text-[12.5px]">
                        {c.done ? <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
                          : <Circle className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
                        <span className={c.done ? 'text-muted-foreground line-through' : ''}>{c.item}</span>
                        {!c.done && c.impact === 'high' && (
                          <span className="text-[9px] font-bold text-red-500 uppercase ml-auto">High impact</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Apply ZIP plan + specialties (review-then-apply — nothing saved until here) */}
              <Button onClick={applyPlan} disabled={applying || applied} className="w-full h-11 font-semibold">
                {applying ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                {applied ? 'Saved to your profile' : 'Apply ZIP plan & featured specialties'}
              </Button>
              <p className="text-[11px] text-center text-muted-foreground -mt-2">
                Copy each box into your Psychology Today profile, then save. Editing a box here only changes your copy — nothing on PT changes until you paste it in.
              </p>

              {onEditManually && (
                <button
                  onClick={onEditManually}
                  className="w-full flex items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  <PenLine className="w-3.5 h-3.5" /> Prefer step-by-step control? Use the guided builder
                </button>
              )}

              <Button variant="ghost" size="sm" onClick={run} disabled={loading} className="w-full text-xs h-8">
                <Sparkles className="w-3.5 h-3.5 mr-1" /> Start over
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
