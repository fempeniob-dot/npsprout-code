'use client';

// Practice Interview Agent — the conversational way to fill Practice Information.
// One question at a time, in the order of the form's sections. Every confirmed
// answer is saved immediately through /api/practice-interview/answer, which
// writes the same canonical PracticeProfile the form edits.

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowRight, Check, ChevronDown, ChevronUp, Loader2, Pencil, SkipForward, Sparkles, Undo2, LayoutList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SafeDate } from '@/components/safe-format';
import { refreshJourney } from '@/hooks/use-feature-access';
import { emitCoachEvent } from '@/components/coach-tour';
import type { InterviewStatus, FieldStatus } from '@/lib/practice-interview/engine';
import { QuestionInput, useAnswerDraft } from './question-input';

type Transcript = { key: string; question: string; answer: string; skipped?: boolean };
type Proposal = { key: string; label: string; value: unknown; summary: string; accepted: boolean };
type Draft = { id: string; style: string; label: string; content: string };

const card = 'rounded-[20px] border border-black/5 bg-white p-5 shadow-sm sm:p-6';

function emptyFor(field: FieldStatus): unknown {
  switch (field.type) {
    case 'chips': case 'tags': return [];
    case 'address': return { state: '', city: '', zipCode: '' };
    case 'insurance': return { insurances: [], insuranceNotSure: false };
    case 'yesno': case 'consent': return null;
    default: return '';
  }
}

function draftSummary(field: FieldStatus, value: unknown): string {
  if (value == null) return '';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'boolean') return field.type === 'consent' ? 'Authorized' : value ? 'Yes, accepting' : 'Waitlist / not right now';
  if (typeof value === 'object') {
    const v = value as Record<string, unknown>;
    if ('city' in v) return [v.city, v.state, v.zipCode].filter(Boolean).join(', ');
    if ('insurances' in v) return v.insuranceNotSure ? 'Not sure yet' : (v.insurances as string[]).join(', ');
  }
  if (field.type === 'hours') return 'Hours saved';
  if (field.sensitive) return '•••• saved';
  return String(value);
}

export function PracticeInterview({ onSwitchToForm, embedded = false, onFinished }: { onSwitchToForm: () => void; embedded?: boolean; onFinished?: () => void }) {
  const router = useRouter();
  const [status, setStatus] = useState<InterviewStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<Transcript[]>([]);
  const [saving, setSaving] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [zipInvalid, setZipInvalid] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [freeText, setFreeText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [proposals, setProposals] = useState<Proposal[] | null>(null);
  const [extractNote, setExtractNote] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [generating, setGenerating] = useState(false);
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(null);
  const wasCompleteRef = useRef<boolean | null>(null);
  const questionRef = useRef<HTMLDivElement | null>(null);

  const currentField: FieldStatus | null = status ? status.current : null;
  const field: FieldStatus | null = !status
    ? null
    : editingKey
      ? (status.fields.find(f => f.key === editingKey) ?? currentField)
      : currentField;

  const [draft, setDraft] = useAnswerDraft(field, field ? (field.hasValue ? field.value : emptyFor(field)) : '');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/practice-interview/state', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load the interview.');
      setStatus(data);
      if (wasCompleteRef.current === null) wasCompleteRef.current = !!data.informationComplete;
    } catch (error) {
      console.error('Practice interview load failed:', error);
      setLoadError(error instanceof Error ? error.message : 'Could not load the interview.');
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  // Reset per-question helpers when the question changes.
  useEffect(() => {
    setAnswerError(null);
    setProposals(null);
    setExtractNote(null);
    setDrafts(null);
    setSelectedDraftId(null);
    setZipInvalid(false);
    setFreeText('');
  }, [field?.key]);

  const applyStatus = useCallback(async (next: InterviewStatus) => {
    setStatus(next);
    if (next.informationComplete && wasCompleteRef.current === false) {
      wasCompleteRef.current = true;
      emitCoachEvent('practice-information-saved');
      toast.success('The five basics are complete — My Website is unlocked.');
      await refreshJourney(0, 'profile');
    }
  }, []);

  const postAnswer = useCallback(async (key: string, value: unknown, extra: Record<string, unknown> = {}) => {
    const res = await fetch('/api/practice-interview/answer', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, value, ...extra }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not save that answer.');
    return data as InterviewStatus;
  }, []);

  const saveCurrent = async () => {
    if (!field || saving) return;
    if (field.type === 'address' && zipInvalid) { setAnswerError('Choose a ZIP code within your selected state.'); return; }
    setSaving(true);
    setAnswerError(null);
    try {
      const next = await postAnswer(field.key, draft, selectedDraftId ? { draftId: selectedDraftId } : {});
      setTranscript(t => [...t, { key: field.key, question: field.question, answer: draftSummary(field, draft) }]);
      setEditingKey(null);
      await applyStatus(next);
    } catch (error) {
      setAnswerError(error instanceof Error ? error.message : 'Could not save that answer.');
    } finally {
      setSaving(false);
    }
  };

  const skipCurrent = async () => {
    if (!field || saving) return;
    setSaving(true);
    try {
      const res = await fetch('/api/practice-interview/skip', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: field.key }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not skip.');
      setTranscript(t => [...t, { key: field.key, question: field.question, answer: 'Skipped for now', skipped: true }]);
      setEditingKey(null);
      await applyStatus(data);
    } catch (error) {
      setAnswerError(error instanceof Error ? error.message : 'Could not skip.');
    } finally {
      setSaving(false);
    }
  };

  const confirmSaved = async (key: string) => {
    try {
      await applyStatus(await postAnswer(key, undefined, { confirm: true }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not confirm.');
    }
  };

  const startEditing = (key: string) => {
    setEditingKey(key);
    setSavedOpen(false);
    requestAnimationFrame(() => questionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const extract = async () => {
    const text = freeText.trim();
    if (!text || extracting) return;
    setExtracting(true);
    setExtractNote(null);
    try {
      const res = await fetch('/api/practice-interview/extract', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, currentKey: field?.key ?? null }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not read that.');
      const found: Proposal[] = (data.proposals ?? []).map((p: Omit<Proposal, 'accepted'>) => ({ ...p, accepted: true }));
      if (!found.length) {
        setExtractNote(data.note || "I couldn't pick out an answer from that. Use the choices above, or say it another way.");
        setProposals(null);
      } else {
        setProposals(found);
        if (data.note) setExtractNote(data.note);
        // Pre-fill the current question when it is among the proposals.
        const mine = found.find(p => p.key === field?.key);
        if (mine) setDraft(mine.value);
      }
    } catch (error) {
      setExtractNote(error instanceof Error ? error.message : 'Could not read that.');
    } finally {
      setExtracting(false);
    }
  };

  const confirmProposals = async () => {
    if (!proposals || saving) return;
    const accepted = proposals.filter(p => p.accepted);
    if (!accepted.length) { setProposals(null); return; }
    setSaving(true);
    const failures: string[] = [];
    let next: InterviewStatus | null = null;
    for (const p of accepted) {
      try {
        next = await postAnswer(p.key, p.value);
        setTranscript(t => [...t, { key: p.key, question: p.label, answer: p.summary }]);
      } catch (error) {
        failures.push(`${p.label}: ${error instanceof Error ? error.message : 'not saved'}`);
      }
    }
    setSaving(false);
    setProposals(null);
    setFreeText('');
    if (next) { setEditingKey(null); await applyStatus(next); }
    if (failures.length) setAnswerError(`Some answers were not saved — ${failures.join('; ')}`);
  };

  const generate = async () => {
    if (!field || generating) return;
    setGenerating(true);
    setAnswerError(null);
    try {
      const res = await fetch('/api/practice-interview/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: field.key }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate drafts right now.');
      setDrafts(data.drafts ?? []);
      if (data.note) setExtractNote(data.note);
    } catch (error) {
      setAnswerError(error instanceof Error ? error.message : 'Could not generate drafts right now.');
    } finally {
      setGenerating(false);
    }
  };

  const switchToForm = async () => {
    try { await fetch('/api/practice-interview/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'dismiss' }) }); } catch (error) { console.error('Interview dismiss failed:', error); }
    onSwitchToForm();
  };

  const reopen = async (key: string) => {
    try {
      const res = await fetch('/api/practice-interview/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reopen', keys: [key] }) });
      if (res.ok) setStatus(await res.json());
    } catch (error) { console.error('Interview reopen failed:', error); }
    startEditing(key);
  };

  if (loadError) {
    return (
      <div className={card}>
        <p className="text-sm text-amber-900">{loadError}</p>
        <div className="mt-3 flex gap-2">
          <Button variant="outline" className="rounded-full" onClick={() => { setLoadError(null); void load(); }}>Try again</Button>
          {!embedded && <Button variant="ghost" className="rounded-full" onClick={onSwitchToForm}>Use the form instead</Button>}
        </div>
      </div>
    );
  }
  if (!status) {
    return <div className={`${card} flex items-center gap-2 text-sm text-muted-foreground`}><Loader2 className="h-4 w-4 animate-spin" /> Loading your practice information…</div>;
  }

  const section = field ? status.sections.find(s => s.id === field.section) : null;
  const skipped = status.fields.filter(f => f.skipped);
  const canSave = field ? (field.type === 'consent' ? draft === true : field.type === 'yesno' ? typeof draft === 'boolean' : true) : false;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4" data-testid="practice-interview">
      {/* Header + progress */}
      <div className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">Practice Information</p>
            <h1 className="mt-1 text-xl font-bold text-[#0b102e] sm:text-2xl">{embedded ? 'Tell me about your practice' : "Let's set up your practice profile"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">Answer once — your website, referral emails and directory listings all read from here. Skip anything you&apos;re not sure about.</p>
          </div>
          {!embedded && (
            <button type="button" onClick={() => void switchToForm()} className="inline-flex items-center gap-1.5 rounded-full border border-[#23864f]/30 px-3 py-1.5 text-xs font-semibold text-[#1c6d41] hover:bg-[#e3f4ea]">
              <LayoutList className="h-3.5 w-3.5" /> Switch to form
            </button>
          )}
        </div>
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{status.answeredCount} of {status.total} answered</span>
            <span className="font-semibold text-[#1c6d41]">{status.percent}%</span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#e3f4ea]" role="progressbar" aria-valuenow={status.percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-[#23864f] transition-all" style={{ width: `${status.percent}%` }} />
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {status.sections.map(s => (
              <span key={s.id} className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${s.done === s.total ? 'bg-[#23864f] text-white' : field?.section === s.id ? 'bg-[#e3f4ea] text-[#1c6d41] ring-1 ring-[#23864f]/40' : 'bg-black/5 text-muted-foreground'}`}>
                {s.title} · {s.done}/{s.total}
              </span>
            ))}
          </div>
          {status.lastSavedAt && <p className="mt-2 text-[11px] text-muted-foreground">Last saved <SafeDate date={status.lastSavedAt} options={{ dateStyle: 'medium', timeStyle: 'short' }} /></p>}
        </div>
      </div>

      {/* Saved facts — shown for confirmation, never re-asked */}
      {status.saved.length > 0 && (
        <div className={card}>
          <button type="button" onClick={() => setSavedOpen(o => !o)} className="flex w-full items-center justify-between text-left" aria-expanded={savedOpen}>
            <span className="text-sm font-semibold text-[#0b102e]">What we already know ({status.saved.length})</span>
            {savedOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <p className="mt-1 text-xs text-muted-foreground">We won&apos;t ask these again. Edit anything that changed.</p>
          {savedOpen && (
            <ul className="mt-3 divide-y divide-black/5">
              {status.saved.map(f => (
                <li key={f.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">{f.label} {f.source && <span className="ml-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-[#047857]">{f.source}</span>}</p>
                    <p className="truncate text-sm font-medium text-[#0b102e]">{f.summary}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    {!f.confirmed && f.type !== 'consent' && (
                      <button type="button" onClick={() => void confirmSaved(f.key)} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[#1c6d41] hover:bg-[#e3f4ea]"><Check className="h-3.5 w-3.5" /> Looks right</button>
                    )}
                    <button type="button" onClick={() => startEditing(f.key)} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-black/5"><Pencil className="h-3.5 w-3.5" /> Edit</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* This session's transcript */}
      {transcript.length > 0 && (
        <ol className="space-y-2" aria-label="Answers this session">
          {transcript.slice(-6).map((t, i) => (
            <li key={`${t.key}-${i}`} className="space-y-1">
              <p className="max-w-[85%] rounded-2xl rounded-bl-md bg-white px-4 py-2 text-sm text-[#0b102e] shadow-sm">{t.question}</p>
              <p className={`ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md px-4 py-2 text-sm ${t.skipped ? 'bg-black/5 text-muted-foreground' : 'bg-[#23864f] text-white'}`}>{t.answer}</p>
            </li>
          ))}
        </ol>
      )}

      {/* Current question */}
      {field ? (
        <div ref={questionRef} className={`${card} scroll-mt-24`} data-testid="interview-question" data-field={field.key}>
          {section && <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">{section.title}</p>}
          <h2 className="mt-1 text-lg font-semibold text-[#0b102e]">{field.question}{field.required && <span className="ml-1 text-[#23864f]" aria-hidden>*</span>}</h2>
          {field.help && <p className="mt-1 text-sm text-muted-foreground">{field.help}</p>}
          {editingKey && field.hasValue && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-[#047857]">Currently saved: {field.summary}</p>
          )}

          <div className="mt-4">
            <QuestionInput field={field} value={draft} onChange={setDraft} onZipValidity={ok => setZipInvalid(!ok)} />
          </div>

          {/* Generate with AI — descriptive fields only */}
          {field.descriptive && (
            <div className="mt-4 rounded-2xl border border-dashed border-[#23864f]/40 bg-[#f6fbf7] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-[#0b102e]">Generate with AI</p>
                  <p className="text-xs text-muted-foreground">Three drafts written only from the facts you&apos;ve confirmed. Edit anything before you approve it.</p>
                </div>
                <Button type="button" size="sm" onClick={() => void generate()} disabled={generating} className="rounded-full bg-[#23864f] text-white hover:bg-[#1c6d41]">
                  {generating ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1.5 h-4 w-4" />}
                  {drafts ? 'Regenerate' : 'Draft it for me'}
                </Button>
              </div>
              {drafts && (
                <div className="mt-3 grid gap-2">
                  {drafts.map(d => (
                    <div key={d.id} className={`rounded-xl border bg-white p-3 ${selectedDraftId === d.id ? 'border-[#23864f] ring-2 ring-[#23864f]/20' : 'border-black/10'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#e3f4ea] px-2 py-0.5 text-[11px] font-semibold text-[#1c6d41]">{d.label}</span>
                        <button type="button" onClick={() => { setDraft(d.content); setSelectedDraftId(d.id); }} className="text-xs font-semibold text-[#1c6d41] hover:underline">Use this draft</button>
                      </div>
                      <p className="mt-2 whitespace-pre-line text-sm text-[#0b102e]">{d.content}</p>
                    </div>
                  ))}
                  <p className="text-[11px] text-muted-foreground">Drafts are suggestions. Nothing is saved until you approve it with Save &amp; next.</p>
                </div>
              )}
            </div>
          )}

          {status?.preview && (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800" data-testid="interview-preview-note">
              You&apos;re previewing as a new member — answers you save here go to your own practice record.
            </p>
          )}

          {/* Free-text: extraction proposes, the member confirms */}
          {field.type !== 'consent' && (
            <div className="mt-4">
              <label htmlFor="interview-free-text" className="text-xs font-medium text-muted-foreground">Or just tell me in your own words — I&apos;ll pick out the answers for you to confirm.</label>
              <div className="mt-1.5 flex gap-2">
                <Input id="interview-free-text" value={freeText} maxLength={800} placeholder="e.g. I'm a PMHNP-BC licensed in TX and OK, telehealth only, English and Spanish" onChange={e => setFreeText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void extract(); } }} className="h-11 rounded-full" />
                <Button type="button" variant="outline" onClick={() => void extract()} disabled={extracting || !freeText.trim()} className="h-11 rounded-full border-[#23864f]/40 text-[#1c6d41]">
                  {extracting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send'}
                </Button>
              </div>
              {extractNote && <p className="mt-2 text-xs text-muted-foreground">{extractNote}</p>}
              {proposals && (
                <div className="mt-3 rounded-2xl bg-[#f6fbf7] p-3" data-testid="interview-proposals">
                  <p className="text-sm font-semibold text-[#0b102e]">Here&apos;s what I picked out — untick anything that&apos;s wrong.</p>
                  <ul className="mt-2 space-y-1.5">
                    {proposals.map(p => (
                      <li key={p.key}>
                        <label className="flex cursor-pointer items-start gap-2 text-sm">
                          <input type="checkbox" checked={p.accepted} onChange={e => setProposals(list => list?.map(x => x.key === p.key ? { ...x, accepted: e.target.checked } : x) ?? null)} className="mt-1 h-4 w-4 rounded border-input accent-[#23864f]" />
                          <span><span className="font-medium text-[#0b102e]">{p.label}:</span> <span className="text-muted-foreground">{p.summary}</span></span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 flex gap-2">
                    <Button type="button" size="sm" onClick={() => void confirmProposals()} disabled={saving} className="rounded-full bg-[#23864f] text-white hover:bg-[#1c6d41]">{saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Check className="mr-1.5 h-4 w-4" />} Save the ticked answers</Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setProposals(null)} className="rounded-full">Not now</Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {answerError && <p role="alert" className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{answerError}</p>}

          {/* Footer actions */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-4">
            <div className="flex gap-1">
              {editingKey ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditingKey(null)} className="rounded-full text-muted-foreground"><Undo2 className="mr-1.5 h-4 w-4" /> Back to the next question</Button>
              ) : (
                <Button type="button" variant="ghost" size="sm" onClick={() => void skipCurrent()} disabled={saving} className="rounded-full text-muted-foreground">
                  <SkipForward className="mr-1.5 h-4 w-4" /> {field.required ? 'Come back later' : 'Skip'}
                </Button>
              )}
            </div>
            <Button type="button" onClick={() => void saveCurrent()} disabled={saving || !canSave} className="min-h-11 rounded-full bg-[#23864f] px-5 text-white hover:bg-[#1c6d41]" data-testid="interview-save">
              {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Check className="mr-1.5 h-4 w-4" />}
              {editingKey ? 'Save change' : 'Save & next'}
            </Button>
          </div>
        </div>
      ) : (
        <div className={card} data-testid="interview-complete">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">All done</p>
          <h2 className="mt-1 text-lg font-semibold text-[#0b102e]">
            {status.informationComplete ? 'Your practice profile is ready.' : 'Nothing left to ask right now.'}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {status.informationComplete
              ? 'Every tool — website, referral outreach, listings — now reads from this one record. Change anything later from the form.'
              : `Still needed before My Website: ${status.missingInformation.join(', ')}.`}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {embedded ? (
              <Button type="button" onClick={() => onFinished?.()} className="rounded-full bg-[#23864f] text-white hover:bg-[#1c6d41]" data-testid="interview-embedded-continue">{status.informationComplete ? 'Continue to your website' : 'Continue anyway'} <ArrowRight className="ml-1.5 h-4 w-4" /></Button>
            ) : status.informationComplete && (
              <Button type="button" onClick={() => router.push('/my-website')} className="rounded-full bg-[#23864f] text-white hover:bg-[#1c6d41]">Continue to My Website <ArrowRight className="ml-1.5 h-4 w-4" /></Button>
            )}
            {!embedded && <Button type="button" variant="outline" onClick={() => void switchToForm()} className="rounded-full border-[#23864f]/40 text-[#1c6d41]">Review in the form</Button>}
          </div>
        </div>
      )}

      {/* Skipped questions — add later */}
      {skipped.length > 0 && (
        <div className={card}>
          <p className="text-sm font-semibold text-[#0b102e]">Add later</p>
          <p className="mt-1 text-xs text-muted-foreground">You skipped these. Skipping never counts as a &quot;no&quot; — add them whenever you like.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {skipped.map(f => (
              <button key={f.key} type="button" onClick={() => void reopen(f.key)} className="rounded-full border border-dashed border-[#23864f]/40 px-3 py-1.5 text-xs font-medium text-[#1c6d41] hover:bg-[#e3f4ea]">+ {f.label}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
