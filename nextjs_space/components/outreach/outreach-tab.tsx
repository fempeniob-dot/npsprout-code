'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MergeFieldEditor } from './merge-field-editor';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Mail, Send, ListOrdered, BarChart3, Settings2, Loader2, Pause, Play, Square, XCircle, Plus, Trash2, Pencil, Lock, AlertTriangle, Info, FlaskConical, RefreshCw, Search, Inbox, Copy, CheckCircle2,
} from 'lucide-react';
import type { ComposerContact } from './email-composer';
import { InboxPanel } from './inbox-panel';
import { REVIEW } from '@/components/ai-team/followups/words';
import { agentAbout } from '@/lib/browser-vision/send-actions';
import { MailboxPanel } from './mailbox-panel';
import { CoachTour, GuideMeButton } from '@/components/coach-tour';
import type { ReplyRequest } from './inbox-types';

interface EmailRow {
  id: string; contactId: string; subject: string; format: string; layout: string | null; status: string; recipientEmail: string; requestedFormat: string | null; downgradeReason: string | null;
  scheduledFor: string | null; sentAt: string | null; openedAt: string | null; openCount: number; firstClickAt: string | null; clickCount: number; repliedAt: string | null; unsubscribedAt: string | null; bouncedAt: string | null; bounceReason: string | null;
  isTest: boolean; sequenceRunId: string | null; stepIndex: number | null; createdAt: string;
  contact: { name: string; practiceName: string | null; stage: string } | null;
  replies?: { id: string }[];
}

interface Step { dayOffset: number; channel: 'email' | 'handwritten'; name: string; subject: string; body: string; format?: string; enabled: boolean }
interface Sequence { id: string; name: string; description: string | null; steps: Step[]; isSystem: boolean; isDefault: boolean; editable: boolean }
interface Run {
  id: string; sequenceId: string; sequenceName: string; status: string; currentStep: number; totalSteps: number; nextSendAt: string | null; lastSentAt: string | null; completedAt: string | null; stoppedReason: string | null; pausedAt: string | null; pausedReason?: string | null; createdAt: string;
  contact: { id: string; name: string; practiceName: string | null; email: string | null; stage: string } | null;
}
interface SeqLimits { activeEnrollments: number; activeNow: number; customSequences: number; customUsed: number; handwrittenSteps: boolean }

interface Analytics {
  days: number;
  totals: { sent: number; delivered: number; opened: number; clicked: number; replied: number; bounced: number; unsubscribed: number; skipped: number; failed: number; scheduled: number; tests: number };
  rates: { open: number; click: number; reply: number; bounce: number; unsubscribe: number };
  byFormat: Array<{ format: string; sent: number; reply: number; click: number; open: number }>;
  byStep: Array<{ stepIndex: number | null; label: string; sent: number; reply: number; click: number }>;
  skipReasons: Record<string, number>;
  contactsReached: number;
  caveats: { opens: string; sample: string };
}

interface Prefs {
  preference: { defaultFormat: string; defaultLayout: string; replyToEmail: string | null; sendWindowStart: number; sendWindowEnd: number; skipRecentDays: number };
  entitlements: { brandedEmail: boolean; emailsPerDay: number; plan: string };
  identity: { senderName: string; practiceName: string | null; postalAddress: string | null; missing: string[]; replyTo: string };
  sandbox: boolean;
  inbox?: { address: string; forwardCopy: boolean; live: boolean };
}

const STATUS_STYLE: Record<string, string> = {
  sent: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100',
  delivered: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100',
  opened: 'bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100',
  clicked: 'bg-violet-100 text-violet-900 dark:bg-violet-900/40 dark:text-violet-100',
  replied: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100',
  scheduled: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100',
  bounced: 'bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-100',
  failed: 'bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-100',
  unsubscribed: 'bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-100',
  cancelled: 'bg-muted text-muted-foreground',
  test: 'bg-sky-50 text-sky-800 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-100 dark:border-sky-900',
};

function when(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function OutreachTab({
  contacts, onCompose, refreshKey = 0, focusReplyId, onFocusHandled, onReply, onOpenContact, inboxUnread = 0, onInboxUnreadChange,
}: {
  contacts: ComposerContact[];
  onCompose: (contactIds?: string[]) => void;
  refreshKey?: number;
  focusReplyId?: string | null;
  onFocusHandled?: () => void;
  onReply: (r: ReplyRequest) => void;
  onOpenContact?: (contactId: string) => void;
  inboxUnread?: number;
  onInboxUnreadChange?: (unread: number) => void;
}) {
  const [sub, setSub] = useState('inbox');
  const [focus, setFocus] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const sectionParam = searchParams?.get('section');

  useEffect(() => {
    if (sectionParam && ['inbox', 'emails', 'sequences', 'analytics', 'settings'].includes(sectionParam)) setSub(sectionParam);
  }, [sectionParam]);

  useEffect(() => {
    if (!focusReplyId) return;
    // '__inbox__' = just open the Inbox list (e.g. the "New replies" tile), no specific reply.
    if (focusReplyId !== '__inbox__') setFocus(focusReplyId);
    setSub('inbox');
    onFocusHandled?.();
  }, [focusReplyId, onFocusHandled]);

  const openReply = useCallback((id: string) => { setFocus(id); setSub('inbox'); }, []);
  const clearFocus = useCallback(() => setFocus(null), []);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2"><Send className="w-5 h-5 text-violet-600" /> Electronic mail</h2>
          <p className="text-sm text-muted-foreground">Introductions by email, with gentle follow-ups that stop the moment a practice replies.</p>
        </div>
        <Button data-coach="ot-new-email" onClick={() => onCompose()} className="gap-1.5"><Mail className="w-4 h-4" /> New email</Button>
      </div>
      <div data-coach="email-feature-guide" className="flex flex-wrap gap-2">
        <GuideMeButton tourId={`referrals-email-${sub}`} label="Guide me: this feature" />
        <CoachTour key={sub} tourId={`referrals-email-${sub}`} />
      </div>
      <Tabs value={sub} onValueChange={setSub}>
        <TabsList data-coach="email-tools" className="h-auto flex-wrap gap-1 p-1">
          <TabsTrigger value="inbox" className="text-xs gap-1">
            <Inbox className="w-3.5 h-3.5" /> Inbox
            {inboxUnread > 0 && <span className="ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-violet-600 text-white text-[10px] leading-[18px] font-semibold" aria-label={`${inboxUnread} unread`}>{inboxUnread > 99 ? '99+' : inboxUnread}</span>}
          </TabsTrigger>
          <TabsTrigger value="emails" className="text-xs gap-1"><Mail className="w-3.5 h-3.5" /> Emails</TabsTrigger>
          <TabsTrigger value="sequences" className="text-xs gap-1"><ListOrdered className="w-3.5 h-3.5" /> Templates & sequences</TabsTrigger>
          <TabsTrigger value="analytics" className="text-xs gap-1"><BarChart3 className="w-3.5 h-3.5" /> Analytics</TabsTrigger>
          <TabsTrigger value="settings" className="text-xs gap-1"><Settings2 className="w-3.5 h-3.5" /> Settings</TabsTrigger>
        </TabsList>
        <TabsContent value="inbox" data-coach="email-inbox-panel" className="mt-4">
          <InboxPanel
            contacts={contacts}
            focusReplyId={focus}
            onFocusHandled={clearFocus}
            onReply={onReply}
            onCompose={onCompose}
            onOpenContact={onOpenContact}
            refreshKey={refreshKey}
            onUnreadChange={onInboxUnreadChange}
          />
        </TabsContent>
        <TabsContent value="emails" data-coach="email-emails-panel" className="mt-4"><EmailsPanel contacts={contacts} onCompose={onCompose} refreshKey={refreshKey} onOpenReply={openReply} /></TabsContent>
        <TabsContent value="sequences" data-coach="email-sequences-panel" className="mt-4"><SequencesPanel refreshKey={refreshKey} /></TabsContent>
        <TabsContent value="analytics" data-coach="email-analytics-panel" className="mt-4"><AnalyticsPanel refreshKey={refreshKey} /></TabsContent>
        <TabsContent value="settings" data-coach="email-settings-panel" className="mt-4"><SettingsPanel /></TabsContent>
      </Tabs>
    </div>
  );
}

/* ------------------------------------------------------------------ Emails */
function EmailsPanel({ contacts, onCompose, refreshKey, onOpenReply }: { contacts: ComposerContact[]; onCompose: (ids?: string[]) => void; refreshKey: number; onOpenReply: (replyId: string) => void }) {
  const [rows, setRows] = useState<EmailRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [cancelling, setCancelling] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ limit: '100' });
      if (status !== 'all') p.set('status', status);
      if (q.trim()) p.set('q', q.trim());
      const r = await fetch(`/api/outreach/emails?${p}`);
      if (r.ok) setRows((await r.json()).emails ?? []);
    } finally { setLoading(false); }
  }, [status, q]);

  useEffect(() => { const t = setTimeout(load, q ? 300 : 0); return () => clearTimeout(t); }, [load, refreshKey]);

  const cancel = async (id: string) => {
    setCancelling(id);
    try {
      const r = await fetch(`/api/outreach/emails?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { toast.error(d?.error || 'Could not cancel.'); return; }
      toast.success('Scheduled email cancelled.');
      load();
    } finally { setCancelling(null); }
  };

  const displayStatus = (r: EmailRow) => (r.isTest && r.status !== 'scheduled' ? 'test' : r.status);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
          <div>
            <CardTitle className="text-base">Emails</CardTitle>
            <CardDescription>Every introduction and follow-up, with what happened next.</CardDescription>
          </div>
          <div className="flex gap-2">
            <div className="relative"><Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="h-8 pl-8 text-sm w-40" /></div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-8 text-sm w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                {['all', 'scheduled', 'sent', 'opened', 'clicked', 'replied', 'bounced', 'unsubscribed', 'failed', 'cancelled'].map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={load} aria-label="Refresh"><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /></Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading && rows.length === 0 ? (
          <p className="text-sm text-muted-foreground flex items-center gap-2 py-6"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</p>
        ) : rows.length === 0 ? (
          <div className="text-center py-10">
            <Mail className="w-8 h-8 mx-auto text-muted-foreground/60 mb-2" />
            <p className="text-sm font-medium">No emails yet</p>
            <p className="text-xs text-muted-foreground mb-3">Start with one introduction to a practice you already know.</p>
            <Button size="sm" onClick={() => onCompose()} className="gap-1.5"><Mail className="w-3.5 h-3.5" /> Write an introduction</Button>
          </div>
        ) : (
          <ul className="divide-y">
            {rows.map((r) => {
              const st = displayStatus(r);
              return (
                <li key={r.id} className="py-3 flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate flex items-center gap-2">
                      {r.contact?.name ?? r.recipientEmail}
                      <Badge className={`text-[10px] capitalize hover:bg-inherit ${STATUS_STYLE[st] ?? 'bg-muted'}`}>{st}</Badge>
                      {r.sequenceRunId && <Badge variant="outline" className="text-[10px]">Step {(r.stepIndex ?? 0) + 1}</Badge>}
                      <Badge variant="outline" className="text-[10px] capitalize">{r.format}</Badge>
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{r.subject}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {r.status === 'scheduled' ? `Scheduled for ${when(r.scheduledFor)}` : `Sent ${when(r.sentAt ?? r.createdAt)}`}
                      {r.openedAt ? ` · opened${r.openCount > 1 ? ` ×${r.openCount}` : ''}` : ''}
                      {r.firstClickAt ? ` · clicked${r.clickCount > 1 ? ` ×${r.clickCount}` : ''}` : ''}
                      {r.replies?.[0] ? (
                        <> · <button type="button" onClick={() => onOpenReply(r.replies![0].id)} title="Read the reply in your Inbox" className="font-medium text-violet-700 dark:text-violet-300 underline underline-offset-2 decoration-violet-300 hover:decoration-violet-700">replied{r.repliedAt ? ` ${when(r.repliedAt)}` : ''}</button></>
                      ) : r.repliedAt ? ` · replied ${when(r.repliedAt)}` : ''}
                      {r.bounceReason ? ` · ${r.bounceReason}` : ''}
                      {r.downgradeReason ? ` · ${r.downgradeReason}` : ''}
                    </p>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    {r.status === 'scheduled' && (
                      <Button size="sm" variant="outline" className="h-7 text-xs gap-1" disabled={cancelling === r.id} onClick={() => cancel(r.id)}>
                        {cancelling === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <XCircle className="w-3 h-3" />} Cancel
                      </Button>
                    )}
                    {contacts.some((c) => c.id === r.contactId) && (
                      <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={() => onCompose([r.contactId])}><Mail className="w-3 h-3" /> Email again</Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------- Sequences */
const NEW_STEP = (): Step => ({ dayOffset: 5, channel: 'email', name: 'Follow-up', subject: 'Re: Introduction from {{my_name}}', body: 'Hi {{salutation|there}},\n\nJust following up on my note from last week in case it got buried. Happy to send a one-page referral sheet if that helps.\n\nWarm regards,', enabled: true });

/** No answer, or one we can't read: the change may or may not be saved. */
const UNSURE = 'We could not tell if this worked. Emails may still go out. Reload the page to check.';

function SequencesPanel({ refreshKey }: { refreshKey: number }) {
  const [sequences, setSequences] = useState<Sequence[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [limits, setLimits] = useState<SeqLimits | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ open: boolean; id: string | null; name: string; description: string; steps: Step[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState<Sequence | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/outreach/sequences');
      if (r.ok) { const d = await r.json(); setSequences(d.sequences ?? []); setRuns(d.runs ?? []); setLimits(d.limits ?? null); }
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load, refreshKey]);

  /** Runs the server refused to resume, and why. They stay on hold until the member stops them. */
  const [held, setHeld] = useState<Record<string, string>>({});
  const runAction = async (id: string, action: 'pause' | 'resume' | 'stop') => {
    setBusy(id);
    try {
      const r = await fetch(`/api/outreach/sequences/runs/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) });
      const d = await r.json().catch(() => null);
      if (r.ok && d?.run) toast.success(action === 'stop' ? 'Sequence stopped.' : action === 'pause' ? 'Paused.' : 'Resumed.');
      else {
        toast.error(typeof d?.error === 'string' && d.error ? d.error : UNSURE);
        if (r.status === 409 && REVIEW.held[d?.code]) setHeld((old) => ({ ...old, [id]: d.code }));
      }
      // Also after a refusal: it usually means the list on screen is old.
      load();
    } catch {
      toast.error(UNSURE);
    } finally { setBusy(null); }
  };

  const archive = async (id: string) => {
    if (!confirm('Archive this sequence? Runs already in progress keep going.')) return;
    setBusy(id);
    try {
      const r = await fetch(`/api/outreach/sequences?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!r.ok) { const d = await r.json().catch(() => ({})); toast.error(d?.error || 'Could not archive.'); return; }
      toast.success('Sequence archived.');
      load();
    } finally { setBusy(null); }
  };

  const openNew = () => {
    const def = sequences.find((s) => s.isDefault);
    setEditor({ open: true, id: null, name: 'My introduction sequence', description: '', steps: def ? def.steps.map((s) => ({ ...s })) : [NEW_STEP()] });
  };
  const openEdit = (s: Sequence) => setEditor({ open: true, id: s.id, name: s.name, description: s.description ?? '', steps: s.steps.map((x) => ({ ...x })) });

  const saveEditor = async () => {
    if (!editor) return;
    setSaving(true);
    try {
      const payload = { id: editor.id ?? undefined, name: editor.name, description: editor.description, steps: editor.steps };
      const r = await fetch('/api/outreach/sequences', { method: editor.id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { toast.error(d?.error || 'Could not save.'); return; }
      toast.success(editor.id ? 'Sequence updated.' : 'Sequence created.');
      setEditor(null);
      load();
    } finally { setSaving(false); }
  };

  const activeRuns = runs.filter((r) => r.status === 'active' || r.status === 'paused');
  const pastRuns = runs.filter((r) => r.status !== 'active' && r.status !== 'paused');
  const holdOf = (r: Run) => (r.status !== 'paused' ? null : held[r.id] ?? (r.pausedReason && REVIEW.held[r.pausedReason] ? r.pausedReason : null));
  const canCreate = limits ? limits.customSequences === -1 || limits.customUsed < limits.customSequences : false;

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div><CardTitle className="text-base">Sequences</CardTitle><CardDescription>The default is ready to use. Custom sequences depend on your plan.</CardDescription></div>
            <Button size="sm" variant="outline" className="gap-1" onClick={openNew} disabled={!canCreate} title={canCreate ? '' : 'Your plan’s custom-sequence limit is reached.'}>
              {canCreate ? <Plus className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />} New
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {loading && sequences.length === 0 && <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</p>}
          {sequences.map((s) => (
            <div key={s.id} className="rounded-lg border p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium flex items-center gap-2">{s.name} {s.isDefault && <Badge variant="outline" className="text-[10px]">Default</Badge>}{s.isSystem && <Badge variant="outline" className="text-[10px]">Read-only</Badge>}</p>
                  {s.description && <p className="text-xs text-muted-foreground">{s.description}</p>}
                  <p className="text-[11px] text-muted-foreground mt-1">{s.steps.filter((x) => x.enabled).map((x) => `Day ${x.dayOffset}${x.channel === 'handwritten' ? ' ✉' : ''}`).join(' → ')}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setViewing(s)}>View</Button>
                  {s.editable && <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(s)} aria-label="Edit"><Pencil className="w-3.5 h-3.5" /></Button>}
                  {s.editable && <Button size="icon" variant="ghost" className="h-7 w-7" disabled={busy === s.id} onClick={() => archive(s.id)} aria-label="Archive"><Trash2 className="w-3.5 h-3.5" /></Button>}
                </div>
              </div>
            </div>
          ))}
          {limits && <p className="text-[11px] text-muted-foreground">Custom sequences: {limits.customUsed}/{limits.customSequences === -1 ? '∞' : limits.customSequences} · Active enrollments: {limits.activeNow}/{limits.activeEnrollments === -1 ? '∞' : limits.activeEnrollments}{!limits.handwrittenSteps ? ' · Handwritten steps need Pro' : ''}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Active enrollments</CardTitle><CardDescription>Follow-ups stop on their own when a practice replies, clicks, opts out or moves stage.</CardDescription></CardHeader>
        <CardContent className="space-y-2">
          {!loading && activeRuns.length === 0 && <p className="text-sm text-muted-foreground py-4 text-center">Nobody is in a sequence right now. Choose Enroll Contacts in Follow-Ups to review one partner at a time.</p>}
          {activeRuns.map((r) => (
            <div key={r.id} className="rounded-lg border p-3 flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate flex items-center gap-2">{r.contact?.name ?? 'Contact removed'} <Badge className={`text-[10px] capitalize hover:bg-inherit ${r.status === 'paused' ? STATUS_STYLE.scheduled : STATUS_STYLE.opened}`}>{r.status}</Badge></p>
                <p className="text-xs text-muted-foreground">{r.sequenceName} · step {Math.min(r.currentStep + 1, r.totalSteps)} of {r.totalSteps}{r.status === 'active' && r.nextSendAt && !holdOf(r) ? ` · next ${when(r.nextSendAt)}` : ''}</p>
                {holdOf(r) && <p className="text-xs mt-1">{REVIEW.held[holdOf(r)!]} {REVIEW.heldHelp}</p>}
              </div>
              <div className="flex gap-1 shrink-0">
                {holdOf(r) ? null : r.status === 'active' ? (
                  <Button size="sm" variant="outline" className="h-7 text-xs gap-1" disabled={busy === r.id} onClick={() => runAction(r.id, 'pause')}><Pause className="w-3 h-3" /> Pause</Button>
                ) : (
                  <Button size="sm" variant="outline" className="h-7 text-xs gap-1" disabled={busy === r.id} data-agent-send onClick={() => runAction(r.id, 'resume')} {...agentAbout(r.contact ? `Follow-ups to ${r.contact.name} (${r.contact.email ?? 'no email address'})` : '', [r.id, r.contact, r.sequenceName, r.currentStep, r.totalSteps, r.nextSendAt])}><Play className="w-3 h-3" /> Resume</Button>
                )}
                <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 text-red-700 dark:text-red-300" disabled={busy === r.id} onClick={() => runAction(r.id, 'stop')}><Square className="w-3 h-3" /> Stop</Button>
              </div>
            </div>
          ))}
          {pastRuns.length > 0 && (
            <details className="pt-2">
              <summary className="text-xs text-muted-foreground cursor-pointer">Finished ({pastRuns.length})</summary>
              <ul className="mt-2 space-y-1">
                {pastRuns.slice(0, 25).map((r) => (
                  <li key={r.id} className="text-xs text-muted-foreground flex justify-between gap-2"><span className="truncate">{r.contact?.name ?? 'Contact removed'} · {r.sequenceName}</span><span className="shrink-0 capitalize">{r.status === 'cancelled' ? 'canceled' : r.status}{r.stoppedReason ? ` (${r.stoppedReason.replace(/_/g, ' ')})` : ''}</span></li>
                ))}
              </ul>
            </details>
          )}
        </CardContent>
      </Card>

      {/* View dialog */}
      <Dialog open={!!viewing} onOpenChange={(o) => { if (!o) setViewing(null); }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{viewing?.name}</DialogTitle><DialogDescription>{viewing?.description}</DialogDescription></DialogHeader>
          <ol className="space-y-3">
            {viewing?.steps.map((s, i) => (
              <li key={i} className={`rounded-lg border p-3 ${s.enabled ? '' : 'opacity-50'}`}>
                <p className="text-sm font-medium flex items-center gap-2"><Badge variant="outline" className="text-[10px]">Day {s.dayOffset}</Badge> {s.name} <Badge variant="outline" className="text-[10px] capitalize">{s.channel}</Badge>{!s.enabled && <span className="text-xs text-muted-foreground">(off)</span>}</p>
                {s.channel === 'email' && <p className="text-xs mt-1"><span className="text-muted-foreground">Subject:</span> {s.subject}</p>}
                <pre className="text-xs whitespace-pre-wrap font-sans mt-1 text-muted-foreground">{s.body}</pre>
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>

      {/* Editor dialog */}
      <Dialog open={!!editor?.open} onOpenChange={(o) => { if (!o && !saving) setEditor(null); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editor?.id ? 'Edit sequence' : 'New sequence'}</DialogTitle><DialogDescription>Step one is always your composed introduction. Later steps use the copy below, with merge fields filled per recipient.</DialogDescription></DialogHeader>
          {editor && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div><Label>Name</Label><Input value={editor.name} maxLength={80} onChange={(e) => setEditor({ ...editor, name: e.target.value })} /></div>
                <div><Label>Description</Label><Input value={editor.description} maxLength={300} onChange={(e) => setEditor({ ...editor, description: e.target.value })} /></div>
              </div>
              <ol className="space-y-3">
                {editor.steps.map((s, i) => (
                  <li key={i} className="rounded-lg border p-3 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Checkbox checked={s.enabled} onCheckedChange={(v) => setEditor({ ...editor, steps: editor.steps.map((x, j) => (j === i ? { ...x, enabled: v === true } : x)) })} />
                      <Input value={s.name} maxLength={60} onChange={(e) => setEditor({ ...editor, steps: editor.steps.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} className="h-8 text-sm w-44" placeholder="Step name" />
                      <div className="flex items-center gap-1 text-xs">Day <Input type="number" min={0} max={60} value={s.dayOffset} onChange={(e) => setEditor({ ...editor, steps: editor.steps.map((x, j) => (j === i ? { ...x, dayOffset: Math.max(0, Number(e.target.value) || 0) } : x)) })} className="h-8 text-sm w-16" /></div>
                      <Select value={s.channel} onValueChange={(v) => setEditor({ ...editor, steps: editor.steps.map((x, j) => (j === i ? { ...x, channel: v as Step['channel'] } : x)) })}>
                        <SelectTrigger className="h-8 text-xs w-40"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="email">Email</SelectItem><SelectItem value="handwritten" disabled={limits ? !limits.handwrittenSteps : true}>Handwritten card {limits && !limits.handwrittenSteps ? '(Pro)' : ''}</SelectItem></SelectContent>
                      </Select>
                      {editor.steps.length > 1 && <Button size="icon" variant="ghost" className="h-8 w-8 ml-auto" onClick={() => setEditor({ ...editor, steps: editor.steps.filter((_, j) => j !== i) })} aria-label="Remove step"><Trash2 className="w-3.5 h-3.5" /></Button>}
                    </div>
                    {s.channel === 'email' && (
                      <div className="space-y-1">
                        <Label className="text-[11px] text-muted-foreground">Subject</Label>
                        <MergeFieldEditor
                          singleLine
                          hidePalette
                          value={s.subject}
                          maxLength={120}
                          placeholder="Subject"
                          aria-label="Email subject"
                          onChange={(v) => setEditor({ ...editor, steps: editor.steps.map((x, j) => (j === i ? { ...x, subject: v } : x)) })}
                        />
                      </div>
                    )}
                    <MergeFieldEditor
                      value={s.body}
                      maxLength={6000}
                      minHeight={110}
                      placeholder={s.channel === 'handwritten' ? 'Short card text (about forty words)' : 'Message'}
                      aria-label="Message body"
                      onChange={(v) => setEditor({ ...editor, steps: editor.steps.map((x, j) => (j === i ? { ...x, body: v } : x)) })}
                    />
                  </li>
                ))}
              </ol>
              {editor.steps.length < 8 && <Button size="sm" variant="outline" className="gap-1" onClick={() => setEditor({ ...editor, steps: [...editor.steps, { ...NEW_STEP(), dayOffset: (editor.steps[editor.steps.length - 1]?.dayOffset ?? 0) + 5 }] })}><Plus className="w-3.5 h-3.5" /> Add step</Button>}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditor(null)} disabled={saving}>Cancel</Button>
            <Button onClick={saveEditor} disabled={saving || !editor?.name.trim()} className="gap-1.5">{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* -------------------------------------------------------------- Analytics */
function AnalyticsPanel({ refreshKey }: { refreshKey: number }) {
  const [days, setDays] = useState('30');
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/outreach/analytics?days=${days}`).then(async (r) => { if (r.ok && !cancelled) setData(await r.json()); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [days, refreshKey]);

  const t = data?.totals;
  const rates = data?.rates;
  const tiles = useMemo(() => t && rates ? [
    { label: 'Sent', value: String(t.sent), sub: `${data?.contactsReached ?? 0} practices` },
    { label: 'Reply rate', value: `${rates.reply}%`, sub: `${t.replied} replied` },
    { label: 'Click rate', value: `${rates.click}%`, sub: `${t.clicked} clicked` },
    { label: 'Open rate', value: `${rates.open}%`, sub: 'directional only' },
    { label: 'Bounced', value: String(t.bounced), sub: `${rates.bounce}%` },
    { label: 'Opted out', value: String(t.unsubscribed), sub: `${rates.unsubscribe}%` },
  ] : [], [t, rates, data]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Replies and clicks are the signals that matter. Opens are blocked by many mail apps, so treat them as a hint.</p>
        <Select value={days} onValueChange={setDays}>
          <SelectTrigger className="h-8 text-sm w-36"><SelectValue /></SelectTrigger>
          <SelectContent>{['7', '30', '90', '365'].map((d) => <SelectItem key={d} value={d}>Last {d} days</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {loading && !data ? <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</p> : data && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {tiles.map((x) => (
              <div key={x.label} className="rounded-lg border p-3"><p className="text-[11px] text-muted-foreground">{x.label}</p><p className="text-xl font-semibold">{x.value}</p><p className="text-[11px] text-muted-foreground">{x.sub}</p></div>
            ))}
          </div>
          {data.totals.sent < 20 && <p className="text-xs text-muted-foreground flex gap-1.5"><Info className="w-3.5 h-3.5 shrink-0 mt-px" /> {data.caveats.sample}</p>}
          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Plain vs Branded</CardTitle></CardHeader>
              <CardContent>
                <table className="w-full text-xs">
                  <thead><tr className="text-muted-foreground text-left"><th className="py-1">Format</th><th>Sent</th><th>Reply</th><th>Click</th><th>Open</th></tr></thead>
                  <tbody>{data.byFormat.map((f) => <tr key={f.format} className="border-t"><td className="py-1.5 capitalize font-medium">{f.format}</td><td>{f.sent}</td><td>{f.reply}%</td><td>{f.click}%</td><td>{f.open}%</td></tr>)}</tbody>
                </table>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">By sequence step</CardTitle></CardHeader>
              <CardContent>
                {data.byStep.length === 0 ? <p className="text-xs text-muted-foreground">No sends yet.</p> : (
                  <table className="w-full text-xs">
                    <thead><tr className="text-muted-foreground text-left"><th className="py-1">Step</th><th>Sent</th><th>Reply</th><th>Click</th></tr></thead>
                    <tbody>{data.byStep.map((s) => <tr key={s.label} className="border-t"><td className="py-1.5 font-medium">{s.label}</td><td>{s.sent}</td><td>{s.reply}%</td><td>{s.click}%</td></tr>)}</tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </div>
          {Object.keys(data.skipReasons).length > 0 && (
            <p className="text-xs text-muted-foreground">Skipped: {Object.entries(data.skipReasons).map(([k, v]) => `${k.replace(/_/g, ' ')} ×${v}`).join(' · ')}{data.totals.tests ? ` · ${data.totals.tests} sandbox/test emails excluded` : ''}</p>
          )}
        </>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- Settings */
function SettingsPanel() {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [form, setForm] = useState<Prefs['preference'] | null>(null);
  const [saving, setSaving] = useState(false);
  const [forwardCopy, setForwardCopy] = useState(true);
  const [forwardSaving, setForwardSaving] = useState(false);
  useEffect(() => {
    fetch('/api/outreach/preferences').then(async (r) => { if (r.ok) { const d = await r.json(); setPrefs(d); setForm({ ...d.preference, replyToEmail: d.preference.replyToEmail ?? '' }); setForwardCopy(d.inbox?.forwardCopy ?? true); } });
  }, []);

  const toggleForward = async (v: boolean) => {
    setForwardCopy(v);
    setForwardSaving(true);
    try {
      const r = await fetch('/api/outreach/inbox', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ forwardCopy: v }) });
      if (!r.ok) throw new Error();
      toast.success(v ? 'Copies of replies will also go to your email.' : 'Replies will only show in your Inbox.');
    } catch {
      setForwardCopy(!v);
      toast.error('Could not save. Try again.');
    } finally { setForwardSaving(false); }
  };

  const save = async () => {
    if (!form) return;
    setSaving(true);
    try {
      const r = await fetch('/api/outreach/preferences', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, sendWindowStart: Number(form.sendWindowStart), sendWindowEnd: Number(form.sendWindowEnd), skipRecentDays: Number(form.skipRecentDays) }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { toast.error(d?.error || 'Could not save.'); return; }
      toast.success('Preferences saved.');
    } finally { setSaving(false); }
  };

  if (!prefs || !form) return <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</p>;
  const canBrand = prefs.entitlements.brandedEmail;
  const inbox = prefs.inbox;
  const live = !!inbox?.live;
  const ownEmail = prefs.identity.replyTo;

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      {inbox && (
        <div className="lg:col-span-2">
          <MailboxPanel sproutAddress={inbox.address} live={live} copiesTo={ownEmail} forwardCopy={forwardCopy} forwardSaving={forwardSaving} onToggleForward={toggleForward} />
        </div>
      )}
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Defaults</CardTitle><CardDescription>How new emails start out. You can change each one while composing.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start justify-between gap-3 rounded-lg border p-3">
            <div>
              <div className="text-sm font-medium flex items-center gap-1.5">Branded HTML by default {!canBrand && <Lock className="w-3.5 h-3.5 text-muted-foreground" />} <Badge className="text-[10px] bg-violet-600 hover:bg-violet-600">Pro</Badge></div>
              <p className="text-xs text-muted-foreground">{canBrand ? 'Plain is recommended for first contact; branded suits follow-ups and announcements.' : <>Available on Pro — <Link href="/pricing" className="underline">see plans</Link>. Your emails send as Plain.</>}</p>
            </div>
            <Switch checked={form.defaultFormat === 'branded'} disabled={!canBrand} onCheckedChange={(v) => setForm({ ...form, defaultFormat: v ? 'branded' : 'plain' })} />
          </div>
          {form.defaultFormat === 'branded' && (
            <div><Label>Branded layout</Label>
              <Select value={form.defaultLayout} onValueChange={(v) => setForm({ ...form, defaultLayout: v })}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="letter">Letter (light)</SelectItem><SelectItem value="card">Card (bold header)</SelectItem></SelectContent>
              </Select>
            </div>
          )}
          <div>
            <Label htmlFor="os-reply">{live ? 'Also CC replies to' : 'Reply-to address'}</Label>
            <Input id="os-reply" type="email" value={form.replyToEmail ?? ''} placeholder={prefs.identity.replyTo} onChange={(e) => setForm({ ...form, replyToEmail: e.target.value })} />
            <p className="text-[11px] text-muted-foreground mt-1">
              {live
                ? 'Your app reply address is the reply-to now. Copies of replies go to this email (Gmail, Outlook or any other) while "Send replies to my own email too" is on. Leave blank to use your account email.'
                : 'Until incoming mail is switched on, replies go straight to this email (Gmail, Outlook or any other). After that, it receives copies. Leave blank to use your account email.'}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div><Label>Window start</Label><Input type="number" min={0} max={23} value={form.sendWindowStart} onChange={(e) => setForm({ ...form, sendWindowStart: Number(e.target.value) })} /></div>
            <div><Label>Window end</Label><Input type="number" min={1} max={24} value={form.sendWindowEnd} onChange={(e) => setForm({ ...form, sendWindowEnd: Number(e.target.value) })} /></div>
            <div><Label>Skip if emailed within</Label><Input type="number" min={0} max={90} value={form.skipRecentDays} onChange={(e) => setForm({ ...form, skipRecentDays: Number(e.target.value) })} /></div>
          </div>
          <p className="text-[11px] text-muted-foreground">Business-hours window is Mon–Fri in each recipient&apos;s time zone (hours, 24h clock). Skip window is in days.</p>
          <Button onClick={save} disabled={saving} className="gap-1.5">{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Save preferences</Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Sending identity</CardTitle><CardDescription>What recipients see, and what the law requires us to include.</CardDescription></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <dl className="space-y-2">
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">From name</dt><dd className="font-medium text-right">{prefs.identity.senderName}{prefs.identity.practiceName ? ` · ${prefs.identity.practiceName}` : ''}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Replies go to</dt><dd className="font-medium text-right break-all">{live && inbox ? <>Your Inbox{forwardCopy ? <span className="text-muted-foreground font-normal"> + copy to {prefs.identity.replyTo}</span> : null}</> : prefs.identity.replyTo}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Postal address in footer</dt><dd className="font-medium text-right">{prefs.identity.postalAddress ?? <span className="text-amber-700 dark:text-amber-300">Missing</span>}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Daily allowance</dt><dd className="font-medium">{prefs.entitlements.emailsPerDay === -1 ? 'Unlimited' : `${prefs.entitlements.emailsPerDay} / day`} <span className="text-muted-foreground capitalize">({prefs.entitlements.plan})</span></dd></div>
          </dl>
          {prefs.identity.missing.length > 0 && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-100 flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /> Add your {prefs.identity.missing.join(', ')} in <Link href="/settings" className="underline">Settings</Link> so every email carries a complete signature and compliant footer.</p>
          )}
          {prefs.sandbox && (
            <p className="rounded-lg border border-sky-300 bg-sky-50 dark:bg-sky-950/30 dark:border-sky-800 p-3 text-xs text-sky-900 dark:text-sky-100 flex gap-2"><FlaskConical className="w-4 h-4 shrink-0" /> Sandbox mode is on for everyone: emails are delivered to your own inbox only, so you can test freely.</p>
          )}
          <p className="text-xs text-muted-foreground">{live
            ? 'Emails are sent through the platform with your name as sender. Replies come back to your Inbox here, with a copy to your own email if you keep that on. Sending from your own Gmail account is planned for a later phase.'
            : 'Emails are sent through the platform with your name as sender and your reply-to address, so replies arrive in your usual inbox for now. Sending from your own Gmail account is planned for a later phase.'}</p>
        </CardContent>
      </Card>
    </div>
  );
}
