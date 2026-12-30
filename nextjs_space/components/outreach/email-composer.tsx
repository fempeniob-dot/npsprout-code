'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { MergeFieldEditor } from './merge-field-editor';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Loader2, Lock, Mail, Monitor, Search, Send, Smartphone, Sparkles, Users, Clock, CalendarClock, ListOrdered, FlaskConical, Info, Copy, Check, MapPin,
} from 'lucide-react';
import { trackEvent } from '@/lib/track-event';
import { useNow } from '@/hooks/use-now';
import { emitCoachEvent } from '@/components/coach-tour';
import { EmailStatusChip, EmailOptionPicker, TierChip, tierForAddress, emailedWithinDays, type HandoffFields } from './contact-handoff';

export interface ComposerContact extends HandoffFields {
  id: string;
  name: string;
  email: string | null;
  practiceName: string | null;
  specialty?: string | null;
  city?: string | null;
  state?: string | null;
  stage: string;
  isSample?: boolean;
  lastContactedAt?: string | null;
}

export interface EmailComposerProps {
  open: boolean;
  onClose: () => void;
  contacts: ComposerContact[];
  initialContactIds?: string[];
  initialSubject?: string;
  initialBody?: string;
  /** When true, the local-demand sentence is inserted into the body automatically once on open. */
  autoInsertLocalDemand?: boolean;
  /** Called after any successful send / schedule / enrollment so the parent can refresh. */
  onSent?: () => void;
  /** Answering an Inbox reply: one locked recipient, sent right away to the address they wrote from. */
  replyContext?: { replyId: string; contactId: string; toEmail: string; name: string } | null;
}

type Format = 'plain' | 'branded';
type Layout = 'letter' | 'card';
type Mode = 'now' | 'schedule' | 'sequence';

const STEPS = ['Recipients', 'Message', 'Format & preview', 'Delivery', 'Review & send'] as const;

// Client-safe fallback if the sequence library cannot be loaded.
const FALLBACK_SUBJECT = 'Introduction from {{my_name}} — {{my_specialty|psychiatric care}} nearby';
const FALLBACK_BODY = [
  'Hi {{salutation|there}},',
  '',
  "I'm {{my_name}}, {{my_credential|PMHNP}} at {{my_practice|my practice}}. I work with adults and adolescents who need {{my_specialty|psychiatric medication management and therapy}}, and I often partner with {{specialty|primary care}} practices like {{practice|yours}} when a patient needs timely psychiatric support.",
  '',
  'New patients are usually seen within one to two weeks, I send a brief summary back to the referring clinician after the first visit, and I keep you in the loop on medication changes.',
  '',
  "If it would be useful, I'd be glad to send a one-page referral sheet or set up a short call. Either way, thank you for the work you do for our shared community.",
  '',
  'Warm regards,',
].join('\n');

interface Prefs {
  preference: { defaultFormat: Format; defaultLayout: Layout; replyToEmail: string | null; sendWindowStart: number; sendWindowEnd: number; skipRecentDays: number };
  entitlements: { brandedEmail: boolean; emailsPerDay: number; plan: string; branded?: { limit: number; used: number; remaining: number | null; resetsAt: string } };
  identity: { senderName: string; practiceName: string | null; postalAddress: string | null; missing: string[]; replyTo: string };
  sandbox: boolean;
}

interface SequenceSummary { id: string; name: string; description: string | null; steps: Array<{ dayOffset: number; channel: string; name: string; subject: string; body: string; enabled: boolean }>; isDefault: boolean }

interface PreviewResult {
  subject: string; html: string; text: string; format: Format; layout: Layout; willSendAs: Format; downgraded: boolean; reason: string | null;
  unresolved: string[]; lint: { errors: string[]; warnings: string[] }; remaining: number; dailyCap: number; sandbox: boolean;
  identity: { missing: string[]; replyTo: string; postalAddress: string | null };
}

interface SendResult {
  sent: Array<{ contactId: string; status: string; sandboxTarget?: string }>;
  skipped: Array<{ contactId: string; reason: string; label: string; detail?: string }>;
  failed: Array<{ contactId: string; error: string }>;
  scheduled: Array<{ contactId: string; scheduledFor: string }>;
  enrolled: Array<{ contactId: string; nextSendAt: string | null }>;
  sandbox: boolean; remaining: number; downgraded: boolean; downgradeReason: string | null;
  sequence?: { name: string; steps: number };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function fmtWhen(iso: string) {
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function defaultScheduleValue() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function EmailComposer({ open, onClose, contacts, initialContactIds, initialSubject, initialBody, autoInsertLocalDemand, onSent, replyContext }: EmailComposerProps) {
  const isReply = !!replyContext;
  const flow = isReply ? [1, 2, 4] : [0, 1, 2, 3, 4];
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [emailDrafts, setEmailDrafts] = useState<Record<string, string>>({});
  const [savingEmail, setSavingEmail] = useState<string | null>(null);
  const [hideEmailed, setHideEmailed] = useState(false);
  /** Local hand-off patches (address changed from the Change picker) until the parent refreshes. */
  const [handoffPatches, setHandoffPatches] = useState<Record<string, HandoffFields>>({});

  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [drafting, setDrafting] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  const [format, setFormat] = useState<Format>('plain');
  const [layout, setLayout] = useState<Layout>('letter');
  const [previewContactId, setPreviewContactId] = useState<string>('');
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [device, setDevice] = useState<'desktop' | 'phone'>('desktop');
  const [testing, setTesting] = useState(false);

  const [mode, setMode] = useState<Mode>('now');
  const [scheduleFor, setScheduleFor] = useState(defaultScheduleValue());
  const [respectWindow, setRespectWindow] = useState(true);
  const [sequences, setSequences] = useState<SequenceSummary[]>([]);
  const [sequenceId, setSequenceId] = useState('');
  const [overrideRecent, setOverrideRecent] = useState(false);

  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);
  const requestIdRef = useRef<string>('');
  const now = useNow();
  const [localDemand, setLocalDemand] = useState<{ email: string; note: string; web: string; area: string } | null>(null);
  const [autoInserted, setAutoInserted] = useState(false);

  const canBrand = prefs?.entitlements.brandedEmail ?? false;
  const canInsertStat = true;

  // Reset on open.
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setLocalDemand(null);
    setAutoInserted(false);
    setSelected((initialContactIds ?? []).filter((id) => contacts.some((c) => c.id === id)));
    setSearch('');
    setEmails(Object.fromEntries(contacts.map((c) => [c.id, c.email ?? ''])));
    setEmailDrafts({});
    setHideEmailed(false);
    setHandoffPatches({});
    setPreview(null);
    setResult(null);
    setConfirmed(false);
    setMode('now');
    setOverrideRecent(false);
    setScheduleFor(defaultScheduleValue());
    if (replyContext) {
      setStep(1);
      setSelected([replyContext.contactId]);
      setEmails((m) => ({ ...m, [replyContext.contactId]: replyContext.toEmail }));
      setOverrideRecent(true);
    }
    requestIdRef.current = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    let cancelled = false;
    (async () => {
      try {
        const [p, s, pool] = await Promise.all([
          fetch('/api/outreach/preferences').then((r) => (r.ok ? r.json() : null)),
          fetch('/api/outreach/sequences').then((r) => (r.ok ? r.json() : null)),
          fetch('/api/market-intelligence/referral-pool').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        ]);
        if (cancelled) return;
        if (pool?.ok && pool?.pool?.demandSentences) {
          const city = pool.city && pool.state ? `${pool.city}, ${pool.state}` : (pool.zip ? `ZIP ${pool.zip}` : 'your area');
          setLocalDemand({
            email: pool.pool.demandSentences.email ?? '',
            note: pool.pool.demandSentences.note ?? '',
            web: pool.pool.demandSentences.web ?? '',
            area: city,
          });
        }
        if (p) {
          setPrefs(p);
          setFormat(p.entitlements?.brandedEmail && p.preference?.defaultFormat === 'branded' ? 'branded' : 'plain');
          setLayout(p.preference?.defaultLayout === 'card' ? 'card' : 'letter');
        }
        const list: SequenceSummary[] = s?.sequences ?? [];
        setSequences(list);
        const def = list.find((x) => x.isDefault) ?? list[0];
        if (def) setSequenceId(def.id);
        const intro = def?.steps?.find((st) => st.channel === 'email' && st.enabled);
        setSubject(initialSubject ?? intro?.subject ?? FALLBACK_SUBJECT);
        setBody(initialBody ?? intro?.body ?? FALLBACK_BODY);
      } catch {
        if (cancelled) return;
        setSubject(initialSubject ?? FALLBACK_SUBJECT);
        setBody(initialBody ?? FALLBACK_BODY);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const eligible = useMemo(() => contacts.filter((c) => !c.isSample), [contacts]);
  const skipDays = prefs?.preference.skipRecentDays ?? 14;
  const handoff = useCallback((c: ComposerContact): HandoffFields => ({ ...c, ...(handoffPatches[c.id] ?? {}) }), [handoffPatches]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = eligible;
    if (hideEmailed) list = list.filter((c) => !emailedWithinDays(handoff(c).lastEmailedAt, skipDays, now));
    if (!q) return list;
    return list.filter((c) => [c.name, c.practiceName, c.specialty, c.city, emails[c.id]].some((v) => (v ?? '').toLowerCase().includes(q)));
  }, [eligible, search, emails, hideEmailed, handoff, skipDays, now]);
  const emailedCount = useMemo(() => eligible.filter((c) => emailedWithinDays(handoff(c).lastEmailedAt, skipDays, now)).length, [eligible, handoff, skipDays, now]);

  const selectedContacts = useMemo(() => selected.map((id) => contacts.find((c) => c.id === id)).filter((c): c is ComposerContact => Boolean(c)), [selected, contacts]);
  const missingEmail = selectedContacts.filter((c) => !EMAIL_RE.test(emails[c.id] ?? ''));
  const recentlyEmailed = selectedContacts.filter((c) => emailedWithinDays(handoff(c).lastEmailedAt, skipDays, now) || (c.lastContactedAt && now - new Date(c.lastContactedAt).getTime() < skipDays * 86_400_000));

  useEffect(() => {
    if (!selected.length) { setPreviewContactId(''); return; }
    if (!selected.includes(previewContactId)) setPreviewContactId(selected[0]);
  }, [selected, previewContactId]);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const saveEmail = async (id: string) => {
    const value = (emailDrafts[id] ?? '').trim().toLowerCase();
    if (!EMAIL_RE.test(value)) { toast.error('Enter a valid email address.'); return; }
    setSavingEmail(id);
    try {
      const res = await fetch(`/api/referral-contacts/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: value }) });
      if (!res.ok) { const e = await res.json().catch(() => ({})); toast.error(e?.error || 'Could not save the address.'); return; }
      setEmails((m) => ({ ...m, [id]: value }));
      setEmailDrafts((m) => { const n = { ...m }; delete n[id]; return n; });
      toast.success('Email address saved. Nothing was sent.');
      onSent?.();
    } catch { toast.error('Network error while saving.'); }
    finally { setSavingEmail(null); }
  };

  const [findingEmail, setFindingEmail] = useState<string | null>(null);
  /** Runs the per-contact detail search, then reloads the stored addresses. Never sends. */
  const findEmail = async (id: string) => {
    setFindingEmail(id);
    try {
      const res = await fetch(`/api/referral-contacts/${id}/enrich`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      if (!res.ok) { const e = await res.json().catch(() => ({})); toast.error(e?.error || 'Could not search for an address right now.'); return; }
      const fresh = await fetch(`/api/referral-contacts/${id}/emails`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (!fresh) return;
      setHandoffPatches((m) => ({ ...m, [id]: { emailOptions: fresh.emailOptions ?? [], phoneOptions: fresh.phoneOptions ?? [], lastEmailedAt: fresh.lastEmailedAt ?? null, lastEmailStatus: fresh.lastEmailStatus ?? null, emailCount: fresh.emailCount ?? 0 } }));
      if (typeof fresh.email === 'string' && EMAIL_RE.test(fresh.email)) setEmails((m) => ({ ...m, [id]: fresh.email }));
      const n = (fresh.emailOptions ?? []).length;
      if (n) toast.success(n === 1 ? 'Found 1 address — pick it to continue.' : `Found ${n} addresses — pick one to continue.`);
      else toast.info('No public email address turned up. You can type one if you have it.');
      onSent?.();
    } catch { toast.error('Network error while searching.'); }
    finally { setFindingEmail(null); }
  };

  const insertText = (text: string) => {
    const el = bodyRef.current;
    if (!el) { setBody((b) => (b ? `${b} ${text}` : text)); return; }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + text + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start + text.length, start + text.length); });
  };

  const [insertingStat, setInsertingStat] = useState(false);
  const [statCopied, setStatCopied] = useState(false);
  const statInBody = !!localDemand?.email && (body.includes(localDemand.email) || body.includes('{{local_demand_stat}}'));

  const insertOrReplaceStat = () => {
    if (!localDemand?.email) return;
    if (statInBody && body.includes(localDemand.email)) {
      // already literal in body — treat as replace = no-op duplicate guard
      toast.info('That stat is already in your message.');
      return;
    }
    insertText(localDemand.email);
    trackEvent('feature_use', 'local_demand_inserted', { surface: 'composer_block' });
    toast.success('Local demand stat inserted — sourced from public health data.');
  };

  const copyStat = async () => {
    if (!localDemand?.email) return;
    try { await navigator.clipboard.writeText(localDemand.email); setStatCopied(true); setTimeout(() => setStatCopied(false), 1500); toast.success('Copied.'); } catch { toast.error('Could not copy.'); }
  };

  // Auto-insert once when requested (e.g. opened from "Use this stat in an email").
  useEffect(() => {
    if (!open || !autoInsertLocalDemand || autoInserted) return;
    if (!canInsertStat || !localDemand?.email) return;
    setStep(1);
    if (!body.includes(localDemand.email)) {
      setBody((b) => (b ? `${localDemand.email}\n\n${b}` : localDemand.email));
      trackEvent('feature_use', 'local_demand_inserted', { surface: 'composer_autoinsert' });
    }
    setAutoInserted(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, autoInsertLocalDemand, autoInserted, canInsertStat, localDemand]);

  const insertLocalDemand = async () => {
    setInsertingStat(true);
    try {
      const res = await fetch('/api/market-intelligence/referral-pool');
      const d = await res.json().catch(() => ({}));
      if (d?.error === 'no_zip') { toast.info('Add your ZIP in Settings → Practice Profile to use local demand stats.'); return; }
      const sentence: string | null = d?.pool?.demandSentences?.email ?? null;
      if (!res.ok || !sentence) { toast.info('No local demand data available for your area yet.'); return; }
      insertText(sentence);
      toast.success('Local demand stat inserted — sourced from public health data.');
    } catch { toast.error('Could not load local demand data.'); }
    finally { setInsertingStat(false); }
  };

  const draftWithAI = async () => {
    if (selected.length !== 1) { toast.info('Pick a single recipient to draft a personal introduction with AI. For several recipients, use merge fields instead.'); return; }
    setDrafting(true);
    try {
      const res = await fetch(`/api/referral-contacts/${selected[0]}/intro-draft`, { method: 'POST' });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(d?.message || d?.error || 'Could not draft right now.'); return; }
      if (d.subject) setSubject(d.subject);
      if (d.message) setBody(d.message);
      toast.success('Draft ready — review it before sending.');
    } catch { toast.error('Could not draft right now.'); }
    finally { setDrafting(false); }
  };

  const loadPreview = useCallback(async () => {
    setPreviewing(true);
    try {
      const res = await fetch('/api/outreach/emails/preview', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactId: previewContactId || selected[0] || null, subject, body, format, layout }),
      });
      if (!res.ok) { toast.error('Could not render the preview.'); return; }
      setPreview(await res.json());
    } catch { toast.error('Could not render the preview.'); }
    finally { setPreviewing(false); }
  }, [previewContactId, selected, subject, body, format, layout]);

  useEffect(() => {
    if (open && step === 2) void loadPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, step, format, layout, previewContactId]);

  const sendTest = async () => {
    setTesting(true);
    try {
      const res = await fetch('/api/outreach/emails/send', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'test', contactIds: previewContactId ? [previewContactId] : [], subject, body, format, layout }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(d?.error || 'Test send failed.'); return; }
      toast.success(`Test sent to ${d.to} as ${d.format === 'branded' ? 'Branded HTML' : 'Plain'}${d.downgraded ? ' (Branded is a Pro feature, so the test used Plain)' : ''}.`);
    } catch { toast.error('Test send failed.'); }
    finally { setTesting(false); }
  };

  const doSend = async () => {
    if (sending) return;
    setSending(true);
    try {
      const payload: Record<string, unknown> = { mode: replyContext ? 'now' : mode, contactIds: selected, subject, body, format, layout, requestId: requestIdRef.current, overrideRecent };
      if (replyContext) payload.inReplyToReplyId = replyContext.replyId;
      if (mode === 'schedule') { payload.scheduleFor = new Date(scheduleFor).toISOString(); payload.respectWindow = respectWindow; }
      if (mode === 'sequence') payload.sequenceId = sequenceId;
      const res = await fetch('/api/outreach/emails/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(d?.error || 'Send failed.'); return; }
      setResult(d as SendResult);
      onSent?.();
      const n = (d.sent?.length ?? 0) + (d.scheduled?.length ?? 0) + (d.enrolled?.length ?? 0);
      if (n > 0) emitCoachEvent('email-sent');
      if (n > 0) toast.success(d.sandbox ? `Sandbox: ${n} email${n === 1 ? '' : 's'} routed to your own inbox.` : `${n} email${n === 1 ? '' : 's'} ${mode === 'now' ? 'sent' : mode === 'schedule' ? 'scheduled' : 'enrolled'}.`);
      else toast.warning('Nothing was sent — see the reasons below.');
    } catch { toast.error('Network error — nothing was sent twice; check the Emails tab.'); }
    finally { setSending(false); }
  };

  const nameOf = (id: string) => contacts.find((c) => c.id === id)?.name ?? 'Contact';
  const chosenSequence = sequences.find((s) => s.id === sequenceId);
  const lintErrors = preview?.lint.errors ?? [];
  const canNext = (() => {
    if (step === 0) return selected.length > 0 && missingEmail.length === 0;
    if (step === 1) return subject.trim().length > 0 && body.trim().length > 0;
    if (step === 2) return !!preview && lintErrors.length === 0;
    if (step === 3) return mode !== 'schedule' || (!!scheduleFor && new Date(scheduleFor).getTime() > now);
    return true;
  })();

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !sending) onClose(); }}>
      <DialogContent
        data-coach="ec-dialog"
        className="max-w-4xl w-[96vw] max-h-[92vh] overflow-hidden flex flex-col p-0"
        onInteractOutside={(e) => { if ((e.target as Element | null)?.closest?.('[data-coach-tour-root]')) e.preventDefault(); }}
      >
        <DialogHeader className="px-6 pt-6 pb-3 border-b">
          <DialogTitle className="flex items-center gap-2"><Mail className="w-5 h-5" /> {replyContext ? `Reply to ${replyContext.name}` : 'Email introduction'}</DialogTitle>
          <DialogDescription>{replyContext ? `Goes to ${replyContext.toEmail} as soon as you press Send on the last step.` : 'One introduction, sent the way you choose. Nothing goes out until you press Send on the last step.'}</DialogDescription>
          <ol className="flex flex-wrap gap-1.5 pt-2" aria-label="Steps">
            {flow.map((i, n) => (
              <li key={STEPS[i]}>
                <button
                  type="button"
                  onClick={() => { if (i < step && !result) setStep(i); }}
                  disabled={i > step || !!result}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${i === step ? 'bg-violet-600 text-white border-violet-600' : i < step ? 'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/40 dark:text-violet-200 dark:border-violet-900' : 'bg-muted text-muted-foreground border-transparent'}`}
                >
                  {n + 1}. {STEPS[i]}
                </button>
              </li>
            ))}
          </ol>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {/* ---------------- Step 0: Recipients ---------------- */}
          {step === 0 && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, practice, specialty…" className="pl-8" />
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Users className="w-3.5 h-3.5" /> {selected.length} selected
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setSelected(filtered.filter((c) => EMAIL_RE.test(emails[c.id] ?? '') && !(hideEmailed && emailedWithinDays(handoff(c).lastEmailedAt, skipDays, now))).map((c) => c.id))}>Select all with email</Button>
                  {emailedCount > 0 && (
                    <label className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                      <Checkbox checked={hideEmailed} onCheckedChange={(v) => setHideEmailed(v === true)} className="h-3.5 w-3.5" /> Hide already emailed ({emailedCount})
                    </label>
                  )}
                  {selected.length > 0 && <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setSelected([])}>Clear</Button>}
                </div>
              </div>
              {eligible.length === 0 && (
                <p className="text-sm text-muted-foreground rounded-lg border p-4">Add real providers to your pipeline first — sample contacts cannot receive email.</p>
              )}
              <ul data-coach="ec-recipients" className="divide-y rounded-lg border">
                {filtered.map((c) => {
                  const has = EMAIL_RE.test(emails[c.id] ?? '');
                  const isSel = selected.includes(c.id);
                  const h = handoff(c);
                  const options = (h.emailOptions ?? []).filter((o) => !o.bounced);
                  const tier = tierForAddress(h.emailOptions, emails[c.id]);
                  const emailedRecently = emailedWithinDays(h.lastEmailedAt, skipDays, now);
                  return (
                    <li key={c.id} className="p-3 flex flex-col gap-2">
                      <label className="flex items-start gap-3 cursor-pointer">
                        <Checkbox checked={isSel} onCheckedChange={() => toggle(c.id)} className="mt-0.5" />
                        <span className="flex-1 min-w-0">
                          <span className="text-sm font-medium flex items-center gap-2 flex-wrap">
                            {c.name}
                            <Badge variant="outline" className="text-[10px] capitalize">{c.stage.replace(/_/g, ' ')}</Badge>
                            {!has && options.length === 0 && <Badge className="text-[10px] bg-amber-100 text-amber-900 hover:bg-amber-100 dark:bg-amber-900/40 dark:text-amber-100">No email</Badge>}
                            {!has && options.length > 0 && <Badge className="text-[10px] bg-gray-100 text-gray-800 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-200">{options.length === 1 ? '1 address found' : `${options.length} addresses found`} · pick one</Badge>}
                            <EmailStatusChip lastEmailedAt={h.lastEmailedAt} lastEmailStatus={h.lastEmailStatus} />
                          </span>
                          <span className="block text-xs text-muted-foreground truncate">
                            {[c.practiceName, c.specialty, c.city && c.state ? `${c.city}, ${c.state}` : c.city].filter(Boolean).join(' · ')}
                          </span>
                          {!has && options.length > 0 && (
                            <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="truncate text-muted-foreground">{options[0].email}</span>
                              <TierChip tier={options[0].tier} />
                              {options.length > 1 && <span className="text-[11px] text-muted-foreground">+{options.length - 1} more</span>}
                              <EmailOptionPicker
                                contactId={c.id}
                                options={h.emailOptions ?? []}
                                current=""
                                label="Pick an address"
                                onChanged={(patch) => { setEmails((m) => ({ ...m, [c.id]: patch.email })); setHandoffPatches((m) => ({ ...m, [c.id]: patch })); onSent?.(); }}
                              />
                              <span className="text-[11px] text-muted-foreground">Not confident enough to use automatically.</span>
                            </span>
                          )}
                          {has && (
                            <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="truncate">{emails[c.id]}</span>
                              <TierChip tier={tier} />
                              {(options.length > 1 || (options.length === 1 && options[0].email.toLowerCase() !== (emails[c.id] ?? '').toLowerCase())) && (
                                <EmailOptionPicker
                                  contactId={c.id}
                                  options={h.emailOptions ?? []}
                                  current={emails[c.id] ?? ''}
                                  onChanged={(patch) => { setEmails((m) => ({ ...m, [c.id]: patch.email })); setHandoffPatches((m) => ({ ...m, [c.id]: patch })); onSent?.(); }}
                                />
                              )}
                              {isSel && emailedRecently && !overrideRecent && <span className="text-[11px] text-amber-700 dark:text-amber-300">Will be skipped — emailed in the last {skipDays} days</span>}
                            </span>
                          )}
                        </span>
                      </label>
                      {isSel && !has && (
                        <div className="ml-7 flex flex-col sm:flex-row gap-2">
                          <Input
                            type="email"
                            placeholder="provider@practice.com"
                            value={emailDrafts[c.id] ?? ''}
                            onChange={(e) => setEmailDrafts((m) => ({ ...m, [c.id]: e.target.value }))}
                            className="h-8 text-sm sm:max-w-xs"
                          />
                          <Button size="sm" variant="outline" className="h-8" disabled={savingEmail === c.id} onClick={() => saveEmail(c.id)}>
                            {savingEmail === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Save address'}
                          </Button>
                          {!c.isSample && options.length === 0 && (
                            <Button size="sm" variant="outline" className="h-8 gap-1" disabled={findingEmail === c.id} onClick={() => findEmail(c.id)}>
                              {findingEmail === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />} Find email
                            </Button>
                          )}
                          <span className="text-[11px] text-muted-foreground self-center">Saving only stores the address — it never sends.</span>
                        </div>
                      )}
                    </li>
                  );
                })}
                {filtered.length === 0 && eligible.length > 0 && <li className="p-4 text-sm text-muted-foreground">No contacts match your search.</li>}
              </ul>
              {missingEmail.length > 0 && (
                <p className="text-xs text-amber-700 dark:text-amber-300 flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" /> Add an email address for {missingEmail.map((c) => c.name).join(', ')} to continue, or unselect them.</p>
              )}
              {recentlyEmailed.length > 0 && (
                <label className="flex items-start gap-2 text-xs text-muted-foreground cursor-pointer">
                  <Checkbox checked={overrideRecent} onCheckedChange={(v) => setOverrideRecent(v === true)} className="mt-0.5" />
                  <span>{recentlyEmailed.length} selected recipient{recentlyEmailed.length === 1 ? ' was' : 's were'} emailed in the last {skipDays} days and will be skipped. Tick to send anyway.</span>
                </label>
              )}
            </div>
          )}

          {/* ---------------- Step 1: Message ---------------- */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">{replyContext ? <>Your answer to {replyContext.name}. Their message is quoted below your note.</> : <>Introduction to {selected.length === 1 ? nameOf(selected[0]) : `${selected.length} providers`}. Merge fields fill in per recipient; unresolved fields block the send.</>}</p>
                {!replyContext && (
                  <Button data-coach="ec-ai" size="sm" variant="outline" className="gap-1.5" onClick={draftWithAI} disabled={drafting}>
                    {drafting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-violet-600" />} Write with AI
                  </Button>
                )}
              </div>
              <div>
                <Label htmlFor="oc-subject">Subject</Label>
                <MergeFieldEditor
                  singleLine
                  hidePalette
                  value={subject}
                  maxLength={120}
                  placeholder="Subject"
                  aria-label="Email subject"
                  onChange={setSubject}
                />
                <p className="text-[11px] text-muted-foreground mt-1 text-right">{subject.length}/120</p>
              </div>
              <div data-coach="ec-message">
                <Label htmlFor="oc-body">Message</Label>
                <MergeFieldEditor
                  value={body}
                  maxLength={6000}
                  minHeight={240}
                  placeholder="Write your message. Drag a field block in, or click one to drop it where your cursor is."
                  aria-label="Message body"
                  onChange={setBody}
                />

                {/* Local demand smart-insert block (preview-then-insert) */}
                {localDemand?.email && !replyContext && (
                  <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/20 dark:border-emerald-900 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> Local demand stat</span>
                      <span className="text-[10px] text-emerald-700/70 dark:text-emerald-400/70">For {localDemand.area} · CDC PLACES, Census ACS</span>
                    </div>
                    {canInsertStat ? (
                      <>
                        <p className="text-sm text-slate-700 dark:text-slate-200 mt-1.5 leading-relaxed">{localDemand.email}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <Button type="button" size="sm" className="h-7 gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700" onClick={insertOrReplaceStat}>
                            <Sparkles className="w-3 h-3" /> {statInBody ? 'Replace' : 'Insert at cursor'}
                          </Button>
                          <Button type="button" size="sm" variant="outline" className="h-7 gap-1.5 text-xs" onClick={copyStat}>
                            {statCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} Copy
                          </Button>
                          {statInBody && <span className="text-[11px] text-emerald-700 dark:text-emerald-400">Already in your message</span>}
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-sm text-slate-700 dark:text-slate-200 mt-1.5 leading-relaxed">
                          {localDemand.email.split(' ').slice(0, 6).join(' ')}{' '}
                          <span className="select-none blur-[3px]" aria-hidden>{localDemand.email.split(' ').slice(6).join(' ')}</span>
                        </p>
                        <Link href="/pricing" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:underline">
                          <Lock className="w-3 h-3" /> Insert real local demand stats on Starter and Pro → See plans
                        </Link>
                      </>
                    )}
                  </div>
                )}

                <div className={`flex flex-wrap gap-1.5 mt-2 ${replyContext ? 'hidden' : ''}`}>
                  {(prefs?.entitlements.plan ?? 'free') !== 'free' ? (
                    <button type="button" onClick={insertLocalDemand} disabled={insertingStat} className="text-[11px] px-2 py-0.5 rounded-full border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 transition-colors inline-flex items-center gap-1 disabled:opacity-60" title="Insert a real local mental-health demand stat">
                      {insertingStat ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />} Local demand stat
                    </button>
                  ) : (
                    <span className="text-[11px] px-2 py-0.5 rounded-full border bg-muted/30 text-muted-foreground inline-flex items-center gap-1" title="Available on Starter and Pro">
                      <Lock className="w-3 h-3" /> Local demand stat
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground mt-2 flex items-start gap-1.5"><Info className="w-3.5 h-3.5 mt-px shrink-0" /> Your signature, practice address and an opt-out link are added automatically. Please do not include any patient information.</p>
              </div>
            </div>
          )}

          {/* ---------------- Step 2: Format & preview ---------------- */}
          {step === 2 && (
            <div data-coach="ec-preview" className="grid lg:grid-cols-[280px_1fr] gap-5">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Format</Label>
                  <button type="button" onClick={() => setFormat('plain')} className={`w-full text-left rounded-lg border p-3 transition-colors ${format === 'plain' ? 'border-violet-500 bg-violet-50/60 dark:bg-violet-950/30' : 'hover:bg-muted/40'}`}>
                    <span className="text-sm font-medium">Plain <Badge variant="outline" className="ml-1 text-[10px]">Default</Badge></span>
                    <span className="block text-xs text-muted-foreground mt-0.5">Reads like a personal note from you. Highest reply rates for first contact.</span>
                  </button>
                  <button type="button" onClick={() => setFormat('branded')} className={`w-full text-left rounded-lg border p-3 transition-colors ${format === 'branded' ? 'border-violet-500 bg-violet-50/60 dark:bg-violet-950/30' : 'hover:bg-muted/40'}`}>
                    <span className="text-sm font-medium flex items-center gap-1.5">Branded HTML {!canBrand && <Lock className="w-3.5 h-3.5 text-muted-foreground" />} <Badge className="text-[10px] bg-violet-600 hover:bg-violet-600">Pro format</Badge></span>
                    <span className="block text-xs text-muted-foreground mt-0.5">Your practice name, colour, photo and details in a polished layout.</span>
                    {prefs?.entitlements.branded && prefs.entitlements.branded.limit >= 0 && <span className="block text-xs text-muted-foreground mt-1">{prefs.entitlements.branded.remaining} of {prefs.entitlements.branded.limit} branded sends left this month. One credit per recipient; resets on the first at 00:00 UTC.</span>}
                    {!canBrand && <span className="block text-xs text-amber-700 dark:text-amber-300 mt-1">You can preview it here. Sending it needs Pro — <Link href="/pricing" className="underline">see plans</Link>. Otherwise this email goes out as Plain.</span>}
                  </button>
                </div>
                {format === 'branded' && (
                  <div className="space-y-1.5">
                    <Label>Layout</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['letter', 'card'] as Layout[]).map((l) => (
                        <button key={l} type="button" onClick={() => setLayout(l)} className={`rounded-md border p-2 text-xs capitalize ${layout === l ? 'border-violet-500 bg-violet-50/60 dark:bg-violet-950/30' : 'hover:bg-muted/40'}`}>
                          {l === 'letter' ? 'Letter (light)' : 'Card (bold header)'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {selected.length > 1 && (
                  <div className="space-y-1.5">
                    <Label>Preview as</Label>
                    <Select value={previewContactId} onValueChange={setPreviewContactId}>
                      <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>{selectedContacts.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                )}
                {preview && (
                  <div className="space-y-2 text-xs">
                    {preview.lint.errors.map((e) => <p key={e} className="flex gap-1.5 text-red-700 dark:text-red-300"><AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" /> {e}</p>)}
                    {preview.lint.warnings.map((w) => <p key={w} className="flex gap-1.5 text-amber-700 dark:text-amber-300"><Info className="w-3.5 h-3.5 shrink-0 mt-px" /> {w}</p>)}
                    {preview.identity.missing.length > 0 && <p className="flex gap-1.5 text-amber-700 dark:text-amber-300"><Info className="w-3.5 h-3.5 shrink-0 mt-px" /> Add {preview.identity.missing.join(', ')} in Settings to complete your signature.</p>}
                    {preview.lint.errors.length === 0 && <p className="flex gap-1.5 text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-px" /> Compliance checks passed. Replies go to {preview.identity.replyTo}.</p>}
                  </div>
                )}
                <Button variant="outline" size="sm" className="w-full gap-1.5" data-agent-send onClick={sendTest} disabled={testing || !subject || !body}>
                  {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FlaskConical className="w-3.5 h-3.5" />} Send a test to me
                </Button>
              </div>
              <div className="min-w-0">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs text-muted-foreground truncate">Subject: <span className="text-foreground font-medium">{preview?.subject ?? subject}</span></p>
                  <div className="flex gap-1">
                    <Button size="icon" variant={device === 'desktop' ? 'secondary' : 'ghost'} className="h-7 w-7" onClick={() => setDevice('desktop')} aria-label="Desktop preview"><Monitor className="w-3.5 h-3.5" /></Button>
                    <Button size="icon" variant={device === 'phone' ? 'secondary' : 'ghost'} className="h-7 w-7" onClick={() => setDevice('phone')} aria-label="Phone preview"><Smartphone className="w-3.5 h-3.5" /></Button>
                  </div>
                </div>
                <div className="rounded-lg border bg-slate-100 dark:bg-slate-900 p-3 flex justify-center min-h-[420px]">
                  {previewing && !preview ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Rendering…</div>
                  ) : preview ? (
                    <iframe title="Email preview" sandbox="" srcDoc={preview.html} className="bg-white rounded shadow-sm border-0 h-[480px]" style={{ width: device === 'phone' ? 375 : '100%', maxWidth: '100%' }} />
                  ) : null}
                </div>
              </div>
            </div>
          )}

          {/* ---------------- Step 3: Delivery ---------------- */}
          {step === 3 && (
            <div className="space-y-4 max-w-2xl">
              <div data-coach="ec-delivery" className="grid sm:grid-cols-3 gap-2">
                {([
                  { v: 'now', icon: Send, title: 'Send now', desc: 'Goes out immediately.' },
                  { v: 'schedule', icon: CalendarClock, title: 'Schedule', desc: 'Pick a date and time.' },
                  { v: 'sequence', icon: ListOrdered, title: 'Start a sequence', desc: 'Intro plus gentle follow-ups; stops on reply.' },
                ] as Array<{ v: Mode; icon: typeof Send; title: string; desc: string }>).map((o) => (
                  <button key={o.v} type="button" data-agent-send="choice-only" onClick={() => setMode(o.v)} className={`text-left rounded-lg border p-3 transition-colors ${mode === o.v ? 'border-violet-500 bg-violet-50/60 dark:bg-violet-950/30' : 'hover:bg-muted/40'}`}>
                    <span className="text-sm font-medium flex items-center gap-1.5"><o.icon className="w-4 h-4" /> {o.title}</span>
                    <span className="block text-xs text-muted-foreground mt-0.5">{o.desc}</span>
                  </button>
                ))}
              </div>
              {mode === 'schedule' && (
                <div className="space-y-2 rounded-lg border p-3">
                  <Label htmlFor="oc-when">Send on</Label>
                  <Input id="oc-when" type="datetime-local" value={scheduleFor} onChange={(e) => setScheduleFor(e.target.value)} className="max-w-xs" />
                  <label className="flex items-start gap-2 text-xs cursor-pointer">
                    <Checkbox checked={respectWindow} onCheckedChange={(v) => setRespectWindow(v === true)} className="mt-0.5" />
                    <span>Keep it inside business hours (Mon–Fri, {prefs?.preference.sendWindowStart ?? 8}:00–{prefs?.preference.sendWindowEnd ?? 17}:00 in the recipient&apos;s time zone). If your time falls outside, it moves to the next window.</span>
                  </label>
                </div>
              )}
              {mode === 'sequence' && (
                <div className="space-y-2 rounded-lg border p-3">
                  <Label>Sequence</Label>
                  <Select value={sequenceId} onValueChange={setSequenceId}>
                    <SelectTrigger className="h-9 text-sm max-w-md"><SelectValue placeholder="Choose a sequence" /></SelectTrigger>
                    <SelectContent>{sequences.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}{s.isDefault ? ' (default)' : ''}</SelectItem>)}</SelectContent>
                  </Select>
                  {chosenSequence && (
                    <ol className="text-xs space-y-1 mt-2">
                      {chosenSequence.steps.filter((s) => s.enabled).map((s, i) => (
                        <li key={i} className="flex gap-2"><Badge variant="outline" className="text-[10px] shrink-0">Day {s.dayOffset}</Badge> <span>{i === 0 ? 'Your message above' : s.name}{s.channel === 'handwritten' ? ' · handwritten card' : ''}</span></li>
                      ))}
                    </ol>
                  )}
                  <p className="text-[11px] text-muted-foreground">Follow-ups stop automatically when they reply, click your link, opt out, or move stages.</p>
                </div>
              )}
              <div className="rounded-lg bg-muted/40 p-3 text-xs space-y-1.5">
                <p className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Daily allowance: <strong>{preview ? `${preview.remaining} of ${preview.dailyCap} left today` : '—'}</strong> (shared by single emails and sequence steps).</p>
                {recentlyEmailed.length > 0 && (
                  <label className="flex items-start gap-2 cursor-pointer">
                    <Checkbox checked={overrideRecent} onCheckedChange={(v) => setOverrideRecent(v === true)} className="mt-0.5" />
                    <span>{recentlyEmailed.length} recipient{recentlyEmailed.length === 1 ? ' was' : 's were'} contacted in the last {prefs?.preference.skipRecentDays ?? 14} days and will be skipped. Tick to email them anyway.</span>
                  </label>
                )}
              </div>
            </div>
          )}

          {/* ---------------- Step 4: Review & send ---------------- */}
          {step === 4 && !result && (
            <div className="space-y-4 max-w-2xl">
              <dl className="grid sm:grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border p-3"><dt className="text-xs text-muted-foreground">Recipients</dt><dd className="font-medium break-all">{replyContext ? `${replyContext.name} · ${replyContext.toEmail}` : <>{selected.length} · {selectedContacts.slice(0, 3).map((c) => c.name).join(', ')}{selected.length > 3 ? ` +${selected.length - 3}` : ''}</>}</dd></div>
                <div className="rounded-lg border p-3"><dt className="text-xs text-muted-foreground">Delivery</dt><dd className="font-medium">{replyContext || mode === 'now' ? 'Send now' : mode === 'schedule' ? `Scheduled · ${fmtWhen(new Date(scheduleFor).toISOString())}${respectWindow ? ' (business hours)' : ''}` : `Sequence · ${chosenSequence?.name ?? ''}`}</dd></div>
                <div className="rounded-lg border p-3"><dt className="text-xs text-muted-foreground">Format</dt><dd className="font-medium">{format === 'branded' ? `Branded HTML · ${layout}` : 'Plain'}</dd></div>
                <div className="rounded-lg border p-3"><dt className="text-xs text-muted-foreground">Subject</dt><dd className="font-medium truncate" title={preview?.subject ?? subject}>{preview?.subject ?? subject}</dd></div>
              </dl>
              {format === 'branded' && !canBrand && (
                <p className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-100 flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /> Branded HTML is a Pro feature. This email will be sent as <strong>Plain</strong>. <Link href="/pricing" className="underline">Upgrade</Link> to send branded.</p>
              )}
              {(preview?.sandbox ?? prefs?.sandbox) && (
                <p className="rounded-lg border border-sky-300 bg-sky-50 dark:bg-sky-950/30 dark:border-sky-800 p-3 text-xs text-sky-900 dark:text-sky-100 flex gap-2"><FlaskConical className="w-4 h-4 shrink-0" /> Sandbox mode is on: every email is delivered to <strong>your own inbox</strong> with the intended recipient in the subject. No provider receives anything.</p>
              )}
              <label data-coach="ec-confirm" data-checked={confirmed ? 'true' : undefined} className="flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer text-sm">
                <Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(v === true)} className="mt-0.5" />
                <span>I reviewed the message and recipients. It contains no patient information.</span>
              </label>
            </div>
          )}

          {step === 4 && result && (
            <div className="space-y-3 max-w-2xl">
              {result.sent.length > 0 && <ResultGroup tone="ok" title={`${result.sent.length} sent${result.sandbox ? ' (sandbox → your inbox)' : ''}`} rows={result.sent.map((r) => `${nameOf(r.contactId)}${r.sandboxTarget ? ` — intended for ${r.sandboxTarget}` : ''}`)} />}
              {result.scheduled.length > 0 && <ResultGroup tone="ok" title={`${result.scheduled.length} scheduled`} rows={result.scheduled.map((r) => `${nameOf(r.contactId)} — ${fmtWhen(r.scheduledFor)}`)} />}
              {result.enrolled.length > 0 && <ResultGroup tone="ok" title={`${result.enrolled.length} enrolled in ${result.sequence?.name ?? 'sequence'}`} rows={result.enrolled.map((r) => `${nameOf(r.contactId)}${r.nextSendAt ? ` — next ${fmtWhen(r.nextSendAt)}` : ''}`)} />}
              {result.skipped.length > 0 && <ResultGroup tone="warn" title={`${result.skipped.length} skipped`} rows={result.skipped.map((r) => `${nameOf(r.contactId)} — ${r.label}${r.detail ? ` (${r.detail})` : ''}`)} />}
              {result.failed.length > 0 && <ResultGroup tone="err" title={`${result.failed.length} failed`} rows={result.failed.map((r) => `${nameOf(r.contactId)} — ${r.error}`)} />}
              {result.downgraded && <p className="text-xs text-amber-800 dark:text-amber-200">Sent as Plain: {result.downgradeReason}</p>}
              <p className="text-xs text-muted-foreground">{result.remaining} of your daily allowance left. Track opens, clicks and replies in the Emails tab.</p>
            </div>
          )}
        </div>

        <div className="px-6 py-3 border-t flex items-center justify-between gap-2 bg-background" data-coach-keepclear="">
          <div className="text-xs text-muted-foreground hidden sm:block">
            {step === 0 && `${selected.length} recipient${selected.length === 1 ? '' : 's'}`}
            {step === 2 && preview && `Will send as ${preview.willSendAs === 'branded' ? 'Branded HTML' : 'Plain'}`}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            {result ? (
              <Button onClick={onClose}>Done</Button>
            ) : (
              <>
                <Button variant="ghost" onClick={onClose} disabled={sending}>Cancel</Button>
                {flow.indexOf(step) > 0 && <Button variant="outline" onClick={() => setStep((s) => flow[Math.max(0, flow.indexOf(s) - 1)])} disabled={sending} className="gap-1"><ChevronLeft className="w-4 h-4" /> Back</Button>}
                {step < 4 ? (
                  <Button data-coach="ec-next" onClick={() => setStep((s) => flow[Math.min(flow.length - 1, flow.indexOf(s) + 1)])} disabled={!canNext} className="gap-1">Next <ChevronRight className="w-4 h-4" /></Button>
                ) : (
                  <Button data-coach="ec-send" data-agent-send onClick={doSend} disabled={!confirmed || sending} className="gap-1.5">
                    {sending ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending…</> : <><Send className="w-4 h-4" /> {replyContext ? 'Send reply' : mode === 'now' ? 'Send' : mode === 'schedule' ? 'Schedule' : 'Start sequence'}</>}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ResultGroup({ tone, title, rows }: { tone: 'ok' | 'warn' | 'err'; title: string; rows: string[] }) {
  const cls = tone === 'ok'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100'
    : tone === 'warn'
      ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100'
      : 'border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-100';
  return (
    <div className={`rounded-lg border p-3 text-sm ${cls}`}>
      <p className="font-medium flex items-center gap-1.5">{tone === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />} {title}</p>
      <ul className="mt-1.5 space-y-0.5 text-xs list-disc pl-5">{rows.map((r, i) => <li key={i}>{r}</li>)}</ul>
    </div>
  );
}
