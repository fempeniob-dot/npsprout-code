'use client';

// Content Studio — UI + client logic preview. Sample drafts only: state lives
// in localStorage, nothing is written by an AI model, posted to a social
// network, published to a blog or emailed. The real plumbing (API routes,
// LLM drafting, blog pages, reminders) replaces the store calls later.
//
// Rule this screen enforces: AI-written public words never go out without the
// clinician's approval. Blockers can't be dismissed, warnings need a reason,
// approval needs an attestation, and anything unapproved on its date is Missed.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  PenSquare,
  Facebook,
  Instagram,
  Linkedin,
  MapPin,
  Newspaper,
  Globe,
  Brain,
  Check,
  CheckCheck,
  CheckCircle2,
  Copy,
  Send,
  Loader2,
  ShieldAlert,
  AlertTriangle,
  Clock,
  CalendarDays,
  Download,
  Pause,
  FastForward,
  Phone,
  Pencil,
  Inbox,
  Ban,
  MessageSquareText,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ToolHeader } from '@/components/tool-header';
import { CoachTour, GuideMeButton, emitCoachEvent } from '@/components/coach-tour';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { downloadCsv } from '@/lib/admin/csv';
import { ContentPlanner } from '@/components/advanced/content-planner';
import {
  Chip,
  DemoButton,
  DemoControls,
  LockedPreview,
  PreviewBanner,
  SectionCard,
  Segmented,
  loadFacts,
  resetAllPreviews,
  saveFacts,
  useViewAs,
} from '@/components/advanced/preview-kit';
import {
  BACKLOG_CAP,
  CHANNEL_META,
  STATUS_META,
  approve,
  backlogState,
  bulkEligible,
  canApprove,
  checkContent,
  dismissWarning,
  editBody,
  markPosted,
  mockRewrite,
  openFlags,
  publishNow,
  pullBackForFactChange,
  reject,
  requestChanges,
  sweepMissed,
  type ContentChannel,
  type ContentItem,
  type ContentStatus,
  type Flag,
} from '@/lib/advanced/content';
import { absorbPendingFixes, extraDrafts, loadContentStore, saveContentStore, seedContent } from '@/lib/advanced/content-store';
import { SAMPLE_PRACTICE, addDays, reviewerLine, shortDate, shortDateTime, weekdayShort, type PracticeFacts } from '@/lib/advanced/mock-data';
import { STORE_KEYS, loadJson, saveJson } from '@/lib/advanced/store';

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

type Tab = 'queue' | 'planner' | 'calendar' | 'published' | 'setup' | 'history';
type Voice = 'calm' | 'warm' | 'professional' | 'approachable' | 'clinical';
type ReviewDay = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri';

interface ContentSettings {
  channels: ContentChannel[];
  postsPerWeek: number;
  articlesPerMonth: number;
  voice: Voice;
  reviewDay: ReviewDay;
}

const DEFAULT_SETTINGS: ContentSettings = {
  channels: ['facebook', 'instagram', 'linkedin', 'gbp'],
  postsPerWeek: 3,
  articlesPerMonth: 2,
  voice: 'warm',
  reviewDay: 'Mon',
};

const SOCIAL_CHANNELS: { value: ContentChannel; label: string }[] = [
  { value: 'facebook', label: 'Facebook' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'gbp', label: 'Google profile' },
];

const VOICES: { value: Voice; label: string; sample: string }[] = [
  { value: 'calm', label: 'Calm', sample: 'Slow, steady sentences. Reassuring without being chirpy.' },
  { value: 'warm', label: 'Warm', sample: 'Friendly and personal. Sounds like you talking to one person.' },
  { value: 'professional', label: 'Professional', sample: 'Clear and credible. Fewer feelings, more facts.' },
  { value: 'approachable', label: 'Approachable', sample: 'Plain words, short lines, a little lighter.' },
  { value: 'clinical', label: 'Clinical', sample: 'Precise terms and evidence first. Best for referral partners.' },
];

const REVIEW_DAYS: ReviewDay[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

const CHANNEL_ICON: Record<ContentChannel, LucideIcon> = {
  facebook: Facebook,
  instagram: Instagram,
  linkedin: Linkedin,
  gbp: MapPin,
  blog: Newspaper,
  website: Globe,
  psychology_today: Brain,
};

const APPROVED: ContentStatus[] = ['ready_to_post', 'scheduled', 'applied', 'posted', 'published'];
const RECENT_FOR_SIMILARITY: ContentStatus[] = ['ready_to_post', 'scheduled', 'posted', 'published'];

function statusLabel(i: ContentItem): string {
  if (i.status === 'applied' && i.channel === 'gbp') return 'Answer posted';
  return STATUS_META[i.status].label;
}

function noun(i: ContentItem): string {
  if (i.kind === 'article') return 'article';
  if (i.kind === 'launch_fix') return i.channel === 'gbp' ? 'Google answer' : 'website change';
  if (i.kind === 'gbp') return 'Google update';
  return 'post';
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function dayKey(iso: string): string {
  return new Date(iso).toLocaleDateString('en-CA');
}

function nextWeekday(fromIso: string, day: ReviewDay): string {
  for (let k = 1; k <= 7; k += 1) {
    const d = addDays(fromIso, k);
    if (weekdayShort(d) === day) return d;
  }
  return addDays(fromIso, 7);
}

function iso() {
  return new Date().toISOString();
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

export function ContentStudioClient() {
  const [viewAs, setViewAs] = useViewAs();
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState('');
  const [facts, setFacts] = useState<PracticeFacts>(SAMPLE_PRACTICE);
  const [items, setItems] = useState<ContentItem[]>([]);
  const [settings, setSettings] = useState<ContentSettings>(DEFAULT_SETTINGS);
  const [draftSettings, setDraftSettings] = useState<ContentSettings>(DEFAULT_SETTINGS);
  const [tab, setTab] = useState<Tab>('queue');
  const [openId, setOpenId] = useState<string | null>(null);
  const [bulkAttested, setBulkAttested] = useState(false);
  const [historyAll, setHistoryAll] = useState(false);
  const itemsRef = useRef<ContentItem[]>([]);
  const timers = useRef<number[]>([]);

  const persist = useCallback((next: ContentItem[]) => {
    itemsRef.current = next;
    setItems(next);
    saveContentStore({ items: next });
  }, []);

  const reload = useCallback(() => {
    const at = iso();
    const f = loadFacts();
    const stored = loadContentStore();
    let list = stored?.items ?? seedContent(at, f);
    const absorbed = absorbPendingFixes(list);
    list = absorbed.items;
    // A reload means any rewrite that was in flight has finished.
    list = list.map((i) => (i.status === 'changes_requested' ? mockRewrite(i, f, at) : i));
    list = sweepMissed(list, at);
    const s = { ...DEFAULT_SETTINGS, ...(loadJson<ContentSettings>(STORE_KEYS.contentSettings) ?? {}) };
    setNow(at);
    setFacts(f);
    setSettings(s);
    setDraftSettings(s);
    persist(list);
    setReady(true);
    if (absorbed.added) {
      toast.success(`${absorbed.added} new ${absorbed.added === 1 ? 'draft' : 'drafts'} from Go Live`, {
        description: 'Copy fixes wait here. Nothing changes on your website or Google profile until you approve.',
      });
    }
  }, [persist]);

  useEffect(() => {
    reload();
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith('adv_preview_')) reload();
    };
    const onFocus = () => reload();
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);
    const pending = timers.current;
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
      pending.forEach((t) => window.clearTimeout(t));
    };
  }, [reload]);

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const mutate = useCallback(
    (id: string, fn: (i: ContentItem) => ContentItem) => {
      persist(itemsRef.current.map((i) => (i.id === id ? fn(i) : i)));
    },
    [persist],
  );

  // ---- Derived ------------------------------------------------------------
  const flagsById = useMemo(() => {
    const recent = items.filter((i) => RECENT_FOR_SIMILARITY.includes(i.status));
    const out: Record<string, Flag[]> = {};
    for (const i of items) out[i.id] = checkContent(i, facts, recent);
    return out;
  }, [items, facts]);

  const byDate = (a: ContentItem, b: ContentItem) => a.scheduledFor.localeCompare(b.scheduledFor);
  const waiting = items.filter((i) => i.status === 'needs_review').sort(byDate);
  const rewriting = items.filter((i) => i.status === 'changes_requested');
  const readyToPost = items.filter((i) => i.status === 'ready_to_post').sort(byDate);
  const scheduled = items.filter((i) => i.status === 'scheduled').sort(byDate);
  const missed = items.filter((i) => i.status === 'missed').sort(byDate);
  const publicDone = items
    .filter((i) => i.status === 'posted' || i.status === 'published' || i.status === 'applied')
    .sort((a, b) => (b.postedAt ?? b.approval?.at ?? '').localeCompare(a.postedAt ?? a.approval?.at ?? ''));
  const backlog = backlogState(items);
  const eligible = waiting.filter((i) => bulkEligible(i, flagsById[i.id] ?? []));
  // "Guide me" points at the first clean draft so the walkthrough can end in a real approval.
  const guideRowId = (waiting.find((i) => (flagsById[i.id] ?? []).length === 0) ?? waiting[0])?.id;
  const nextBatch = now ? nextWeekday(now, settings.reviewDay) : '';
  const openItem = openId ? items.find((i) => i.id === openId) ?? null : null;

  // ---- Actions -------------------------------------------------------------
  const doApprove = (id: string) => {
    const item = itemsRef.current.find((i) => i.id === id);
    if (!item) return;
    const at = iso();
    mutate(id, (i) => approve(i, facts, at));
    emitCoachEvent('content-approved');
    const msg =
      item.kind === 'article'
        ? { t: `Scheduled for ${shortDate(item.scheduledFor)}`, d: `It publishes on your blog with "Reviewed by ${reviewerLine(facts)}".` }
        : item.kind === 'launch_fix'
          ? item.channel === 'gbp'
            ? { t: 'Answers approved', d: 'In the live version they post to your Google profile now. Preview only.' }
            : { t: 'Applied to your website', d: 'Preview only. Go Live marks this check done.' }
          : { t: 'Ready to post', d: `Copy it on ${weekdayShort(item.scheduledFor)} and mark it posted. We will remind you that morning.` };
    toast.success(msg.t, { description: msg.d });
  };

  const doRequestChanges = (id: string, note: string) => {
    const at = iso();
    mutate(id, (i) => requestChanges(i, facts, note, at));
    toast.success('Sent back for a rewrite', { description: 'The new version lands in your queue in a moment.' });
    later(1600, () => {
      const cur = itemsRef.current.find((i) => i.id === id);
      if (!cur || cur.status !== 'changes_requested') return;
      mutate(id, (i) => mockRewrite(i, facts, iso()));
      toast.success(`Rewrite ready: ${cur.title}`, { description: `Version ${cur.version + 1} is waiting for your review.` });
    });
  };

  const doReject = (id: string, reason: string) => {
    const at = iso();
    mutate(id, (i) => reject(i, facts, reason, at));
    setOpenId(null);
    toast.success('Rejected. It will never be posted.', { description: 'Your reason shapes the next batch.' });
  };

  const doDismiss = (id: string, f: Flag, reason: string) => {
    const at = iso();
    mutate(id, (i) => dismissWarning(i, facts, f.rule, f.title, reason, at));
  };

  const doEdit = (id: string, body: string) => {
    const before = itemsRef.current.find((i) => i.id === id);
    if (!before || before.body === body) return;
    const at = iso();
    mutate(id, (i) => editBody(i, facts, body, at));
    if (before && APPROVED.includes(before.status)) {
      toast.message('Back to review', { description: 'You edited an approved item, so it needs a fresh approval.' });
    }
  };

  const doCopy = async (item: ContentItem) => {
    try {
      await navigator.clipboard.writeText(item.body);
      toast.success('Copied', { description: `Paste it into ${CHANNEL_META[item.channel].label}, then press Mark posted.` });
    } catch {
      toast.error('Could not copy', { description: 'Your browser blocked the clipboard. Select the text and copy it manually.' });
    }
  };

  const doMarkPosted = (id: string) => {
    const at = iso();
    mutate(id, (i) => markPosted(i, facts, at));
    toast.success('Marked posted');
  };

  const doPublish = (id: string) => {
    const at = iso();
    mutate(id, (i) => publishNow(i, at));
    toast.success('Published on your blog (preview)', { description: `It shows "Reviewed by ${reviewerLine(facts)}" under the headline.` });
  };

  const bulkApprove = () => {
    if (!bulkAttested || !eligible.length) return;
    const ids = new Set(eligible.map((i) => i.id));
    const at = iso();
    persist(itemsRef.current.map((i) => (ids.has(i.id) ? approve(i, facts, at) : i)));
    setBulkAttested(false);
    emitCoachEvent('content-approved');
    toast.success(`Approved ${ids.size} clean ${ids.size === 1 ? 'draft' : 'drafts'}`, {
      description: 'Anything with a flag still needs your eyes one by one.',
    });
  };

  // ---- Preview controls ---------------------------------------------------
  const addDrafts = () => {
    const start = itemsRef.current.filter((i) => i.id.startsWith('extra-')).length;
    const next = [...itemsRef.current, ...extraDrafts(now || iso(), 10, start)];
    persist(next);
    const b = backlogState(next);
    toast.success('10 sample drafts added', {
      description: b.paused ? `${b.waiting} waiting is over the cap of ${b.cap}, so new drafts are now paused.` : `${b.waiting} waiting.`,
    });
  };

  const changePhone = () => {
    const at = iso();
    const oldPhone = facts.phone;
    const newPhone = oldPhone === SAMPLE_PRACTICE.phone ? '(619) 555-0142' : SAMPLE_PRACTICE.phone;
    const next = pullBackForFactChange(itemsRef.current, oldPhone, 'Phone', at);
    const pulled = next.filter((i, idx) => i.status !== itemsRef.current[idx].status).length;
    persist(next);
    const f = { ...facts, phone: newPhone };
    saveFacts(f);
    setFacts(f);
    toast.success(`Phone changed to ${newPhone}`, {
      description: pulled
        ? `${pulled} approved ${pulled === 1 ? 'item mentions' : 'items mention'} the old number and went back to review.`
        : 'No approved items mention the old number.',
    });
  };

  const skipAhead = () => {
    const future = addDays(now || iso(), 3);
    const next = sweepMissed(itemsRef.current, future);
    const n = next.filter((i, idx) => i.status === 'missed' && itemsRef.current[idx].status !== 'missed').length;
    persist(next);
    toast.success('Three days later', {
      description: n
        ? `${n} ${n === 1 ? 'draft was' : 'drafts were'} not approved in time. ${n === 1 ? 'It was' : 'They were'} never posted.`
        : 'Nothing was overdue.',
    });
  };

  const reset = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    resetAllPreviews();
    setOpenId(null);
    setTab('queue');
    reload();
    toast.success('Sample reset');
  };

  const saveSettings = () => {
    if (!draftSettings.channels.length) return;
    saveJson(STORE_KEYS.contentSettings, draftSettings);
    setSettings(draftSettings);
    toast.success('Saved', { description: `Your next batch arrives ${nextBatch ? `${weekdayShort(nextWeekday(now, draftSettings.reviewDay))}, ${shortDate(nextWeekday(now, draftSettings.reviewDay))}` : 'on your review day'}.` });
  };

  // ---- Render --------------------------------------------------------------
  const tabs: { value: Tab; label: ReactNode; coach?: string }[] = [
    {
      value: 'queue',
      coach: 'cs-tab-queue',
      label: (
        <>
          Review queue
          {backlog.waiting > 0 && (
            <span className="rounded-md bg-[#23864f] px-1.5 py-0.5 text-xs font-bold text-white">{backlog.waiting}</span>
          )}
        </>
      ),
    },
    { value: 'planner', label: 'Planner', coach: 'cs-tab-planner' },
    { value: 'calendar', label: 'Calendar' },
    { value: 'published', label: 'Published' },
    { value: 'setup', label: 'Setup' },
    { value: 'history', label: 'History' },
  ];

  const stats = [
    { label: 'Waiting for you', n: backlog.waiting, icon: Inbox, tone: 'text-[#23864f] bg-[#e3f4ea]' },
    { label: 'Ready to post', n: readyToPost.length, icon: Send, tone: 'text-sky-700 bg-sky-50' },
    { label: 'Scheduled articles', n: scheduled.length, icon: CalendarDays, tone: 'text-sky-700 bg-sky-50' },
    { label: 'Missed, never posted', n: missed.length, icon: Ban, tone: 'text-red-700 bg-red-50' },
  ];

  const queue = (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
            <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', s.tone)}>
              <s.icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-2xl font-bold leading-none text-[#181e25]">{s.n}</p>
              <p className="mt-1 text-xs text-[#181e25]/65">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {backlog.paused ? (
        <div role="status" className="flex items-start gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
          <Pause className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-amber-900">New drafts are paused</p>
            <p className="mt-0.5 text-sm text-amber-900/80">
              You have {backlog.waiting} drafts waiting, more than {BACKLOG_CAP}. We stop writing new ones so nothing piles up or goes out unchecked.
              Approve or reject a few and your weekly batch starts again.
            </p>
          </div>
        </div>
      ) : (
        ready && (
          <p className="flex items-center gap-2 text-sm text-[#181e25]/70">
            <Clock className="h-4 w-4 text-[#23864f]" aria-hidden="true" />
            Next batch arrives {nextBatch ? `${weekdayShort(nextBatch)}, ${shortDate(nextBatch)}` : ''} · about 10 minutes to review
          </p>
        )
      )}

      <SectionCard
        eyebrow="Needs you"
        title={`Waiting for your review · ${waiting.length}`}
        action={<GuideMeButton tourId="content-review-guide" />}
      >
        {eligible.length > 1 && (
          <div className="mb-4 flex flex-col gap-3 rounded-xl bg-[#e3f4ea]/70 p-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex min-h-[44px] items-start gap-2.5 text-sm text-[#181e25]">
              <Checkbox checked={bulkAttested} onCheckedChange={(v) => setBulkAttested(v === true)} className="mt-0.5" aria-label="I read these clean drafts" />
              <span>
                <span className="font-semibold">{eligible.length} drafts passed every check.</span> I read them and they are accurate, in my scope and
                free of patient details.
              </span>
            </label>
            <button
              type="button"
              onClick={bulkApprove}
              disabled={!bulkAttested}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#23864f] px-4 text-sm font-semibold text-white hover:bg-[#1c6d41] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              Approve {eligible.length} clean drafts
            </button>
          </div>
        )}

        {waiting.length === 0 && rewriting.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl bg-slate-50 px-4 py-8 text-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-600" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#181e25]">All caught up</p>
            <p className="max-w-sm text-sm text-[#181e25]/65">
              Nothing goes public without you, and nothing is waiting. Your next batch arrives{' '}
              {nextBatch ? `${weekdayShort(nextBatch)}, ${shortDate(nextBatch)}` : 'on your review day'}.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {rewriting.map((i) => (
              <li key={i.id} className="flex items-center gap-3 rounded-xl bg-amber-50/70 p-3">
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-amber-700" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#181e25]">{i.title}</p>
                  <p className="text-xs text-[#181e25]/65">Rewriting with your note: &ldquo;{i.changeNote}&rdquo;</p>
                </div>
              </li>
            ))}
            {waiting.map((i) => (
              <QueueRow key={i.id} item={i} flags={flagsById[i.id] ?? []} onOpen={() => setOpenId(i.id)} coach={i.id === guideRowId ? 'cs-row-open' : undefined} />
            ))}
          </ul>
        )}
      </SectionCard>

      {readyToPost.length > 0 && (
        <SectionCard eyebrow="Approved" title={`Ready to post · ${readyToPost.length}`}>
          <div className="-mt-1 mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[#181e25]/65">
              Facebook and Instagram posts can be scheduled in the Planner. For other channels, copy the text on its day, post it, then mark it posted so
              your calendar stays true.
            </p>
            <button type="button" onClick={() => setTab('planner')} className={cn(secondaryBtn, 'shrink-0')}>
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Open in Planner
            </button>
          </div>
          <ul className="space-y-2">
            {readyToPost.map((i) => (
              <ApprovedRow key={i.id} item={i} onOpen={() => setOpenId(i.id)}>
                <button type="button" onClick={() => doCopy(i)} className={secondaryBtn}>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy
                </button>
                <button type="button" onClick={() => doMarkPosted(i.id)} className={primaryBtn}>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Mark posted
                </button>
              </ApprovedRow>
            ))}
          </ul>
        </SectionCard>
      )}

      {scheduled.length > 0 && (
        <SectionCard eyebrow="Approved" title={`Scheduled articles · ${scheduled.length}`}>
          <ul className="space-y-2">
            {scheduled.map((i) => (
              <ApprovedRow key={i.id} item={i} onOpen={() => setOpenId(i.id)} dateLabel={`Publishes ${weekdayShort(i.scheduledFor)}, ${shortDate(i.scheduledFor)}`}>
                <button type="button" onClick={() => doPublish(i.id)} className={secondaryBtn}>
                  <Newspaper className="h-4 w-4" aria-hidden="true" />
                  Publish now
                </button>
              </ApprovedRow>
            ))}
          </ul>
        </SectionCard>
      )}

      {missed.length > 0 && (
        <SectionCard eyebrow="Fail closed" title={`Missed · ${missed.length}`}>
          <p className="-mt-1 mb-3 text-sm text-[#181e25]/65">
            These were not approved before their date, so they were never posted. Nothing unapproved ever goes out on its own.
          </p>
          <ul className="space-y-2">
            {missed.map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(i.id)}
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-xl bg-red-50/60 p-3 text-left hover:bg-red-50"
                >
                  <ChannelTile channel={i.channel} className="bg-white text-red-700" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#181e25]">{i.title}</span>
                    <span className="block text-xs text-red-800">
                      Was due {weekdayShort(i.scheduledFor)}, {shortDate(i.scheduledFor)} · never posted
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      <DemoControls>
        <DemoButton onClick={addDrafts}>
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          Add 10 drafts (test the backlog cap)
        </DemoButton>
        <DemoButton onClick={changePhone}>
          <Phone className="h-4 w-4" aria-hidden="true" />
          Change phone in Practice Info
        </DemoButton>
        <DemoButton onClick={skipAhead}>
          <FastForward className="h-4 w-4" aria-hidden="true" />
          Skip ahead 3 days
        </DemoButton>
      </DemoControls>
    </div>
  );

  // Calendar: every non-rejected item grouped by its date.
  const calendarDays = useMemo(() => {
    const groups = new Map<string, ContentItem[]>();
    for (const i of [...items].filter((x) => x.status !== 'rejected').sort(byDate)) {
      const k = dayKey(i.scheduledFor);
      groups.set(k, [...(groups.get(k) ?? []), i]);
    }
    return Array.from(groups.entries());
  }, [items]);

  const calendar = (
    <SectionCard eyebrow="Calendar" title="What goes out, and when">
      <div className="mb-4 flex flex-wrap gap-2 text-xs">
        <Chip tone="purple">Needs review</Chip>
        <Chip tone="blue">Approved</Chip>
        <Chip tone="green">Posted or published</Chip>
        <Chip tone="red">Missed · never posted</Chip>
      </div>
      {calendarDays.length === 0 ? (
        <p className="text-sm text-[#181e25]/65">Nothing scheduled yet.</p>
      ) : (
        <ol className="space-y-4">
          {calendarDays.map(([key, list]) => {
            const d = list[0].scheduledFor;
            const isToday = now && dayKey(now) === key;
            return (
              <li key={key} className="grid gap-2 sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
                <div className="flex items-center gap-2 sm:block">
                  <p className="text-sm font-bold text-[#181e25]">
                    {weekdayShort(d)} · {shortDate(d)}
                  </p>
                  {isToday && <Chip tone="purple" className="sm:mt-1">Today</Chip>}
                </div>
                <ul className="space-y-1.5">
                  {list.map((i) => {
                    const tone = STATUS_META[i.status].tone;
                    return (
                      <li key={i.id}>
                        <button
                          type="button"
                          onClick={() => setOpenId(i.id)}
                          className={cn(
                            'flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left ring-1 transition-colors',
                            tone === 'red'
                              ? 'bg-red-50/70 ring-red-100 hover:bg-red-50'
                              : tone === 'green'
                                ? 'bg-emerald-50/50 ring-emerald-100 hover:bg-emerald-50'
                                : tone === 'blue'
                                  ? 'bg-sky-50/50 ring-sky-100 hover:bg-sky-50'
                                  : 'bg-[#e3f4ea]/50 ring-[#23864f]/15 hover:bg-[#e3f4ea]',
                          )}
                        >
                          <ChannelTile channel={i.channel} className="h-8 w-8 bg-white" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-[#181e25]">{i.title}</span>
                            <span className="block text-xs text-[#181e25]/60">{CHANNEL_META[i.channel].label}</span>
                          </span>
                          <Chip tone={tone} className="shrink-0">
                            {statusLabel(i)}
                          </Chip>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ol>
      )}
    </SectionCard>
  );

  const articles = publicDone.filter((i) => i.kind === 'article');
  const others = publicDone.filter((i) => i.kind !== 'article');
  const blogPath = `/practice/${slugify(facts.practiceName)}/blog`;

  const published = (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <SectionCard eyebrow="Your blog" title="Articles on your practice website">
        <p className="-mt-1 mb-3 break-words text-sm text-[#181e25]/65">
          Published at <span className="font-mono text-xs text-[#181e25]">{blogPath}</span>. The blog page itself is part of the next build step, so
          this is how it will look.
        </p>
        {articles.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-sm text-[#181e25]/65">No articles published yet.</p>
        ) : (
          <ul className="space-y-3">
            {articles.map((i) => (
              <li key={i.id} className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">{i.postedAt ? shortDate(i.postedAt) : ''}</p>
                <h3 className="mt-1 text-base font-bold text-[#181e25]">{i.title}</h3>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-emerald-800">
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  Reviewed by {i.approval?.by ?? reviewerLine(facts)}
                </p>
                <p className="mt-2 line-clamp-3 text-sm text-[#181e25]/75">{i.body}</p>
                <button type="button" onClick={() => setOpenId(i.id)} className="mt-2 inline-flex min-h-[44px] items-center text-sm font-semibold text-[#23864f] hover:text-[#1c6d41]">
                  Open
                </button>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
      <SectionCard eyebrow="Posted" title="Posts, Google updates and website changes">
        {others.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-sm text-[#181e25]/65">Nothing posted yet.</p>
        ) : (
          <ul className="space-y-2">
            {others.map((i) => (
              <li key={i.id}>
                <button type="button" onClick={() => setOpenId(i.id)} className="flex min-h-[44px] w-full items-center gap-3 rounded-xl p-2.5 text-left hover:bg-slate-50">
                  <ChannelTile channel={i.channel} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#181e25]">{i.title}</span>
                    <span className="block text-xs text-[#181e25]/60">
                      {statusLabel(i)} {i.postedAt ? `· ${shortDate(i.postedAt)}` : i.approval ? `· ${shortDate(i.approval.at)}` : ''}
                    </span>
                  </span>
                  <Chip tone="green" className="shrink-0">
                    v{i.approval?.version ?? i.version}
                  </Chip>
                </button>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );

  const settingsDirty = JSON.stringify(settings) !== JSON.stringify(draftSettings);
  const estMinutes = draftSettings.postsPerWeek * 2 + Math.round((draftSettings.articlesPerMonth * 8) / 4);

  const setup = (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <SectionCard eyebrow="Setup" title="What we write for you">
        <div className="space-y-6">
          <fieldset>
            <legend className="text-sm font-semibold text-[#181e25]">Where you post</legend>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SOCIAL_CHANNELS.map((c) => {
                const on = draftSettings.channels.includes(c.value);
                const Icon = CHANNEL_ICON[c.value];
                return (
                  <button
                    key={c.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setDraftSettings((s) => ({
                        ...s,
                        channels: on ? s.channels.filter((x) => x !== c.value) : [...s.channels, c.value],
                      }))
                    }
                    className={cn(
                      'flex min-h-[48px] items-center gap-2 rounded-xl px-3 text-sm font-semibold ring-1 transition-colors',
                      on ? 'bg-[#e3f4ea] text-[#14362a] ring-[#23864f]/40' : 'bg-white text-[#181e25]/60 ring-black/10 hover:bg-slate-50',
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {c.label}
                    {on && <Check className="ml-auto h-4 w-4 text-[#23864f]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
            {!draftSettings.channels.length && <p className="mt-2 text-xs text-red-700">Pick at least one place you post.</p>}
          </fieldset>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-sm font-semibold text-[#181e25]">Posts a week</p>
              <Segmented<string>
                label="Posts a week"
                value={String(draftSettings.postsPerWeek)}
                onChange={(v) => setDraftSettings((s) => ({ ...s, postsPerWeek: Number(v) }))}
                options={['2', '3', '5'].map((v) => ({ value: v, label: v }))}
                className="mt-2"
              />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#181e25]">Articles a month</p>
              <Segmented<string>
                label="Articles a month"
                value={String(draftSettings.articlesPerMonth)}
                onChange={(v) => setDraftSettings((s) => ({ ...s, articlesPerMonth: Number(v) }))}
                options={['0', '1', '2', '4'].map((v) => ({ value: v, label: v }))}
                className="mt-2"
              />
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-[#181e25]">Your voice</p>
            <Segmented<Voice>
              label="Voice"
              value={draftSettings.voice}
              onChange={(v) => setDraftSettings((s) => ({ ...s, voice: v }))}
              options={VOICES.map((v) => ({ value: v.value, label: v.label }))}
              className="mt-2"
            />
            <p className="mt-2 text-sm text-[#181e25]/65">{VOICES.find((v) => v.value === draftSettings.voice)?.sample}</p>
          </div>

          <div>
            <p className="text-sm font-semibold text-[#181e25]">Review day</p>
            <Segmented<ReviewDay>
              label="Review day"
              value={draftSettings.reviewDay}
              onChange={(v) => setDraftSettings((s) => ({ ...s, reviewDay: v }))}
              options={REVIEW_DAYS.map((d) => ({ value: d, label: d }))}
              className="mt-2"
            />
            <p className="mt-2 text-sm text-[#181e25]/65">
              Each {draftSettings.reviewDay} morning your batch is ready. About {estMinutes} minutes a week to review (our estimate).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={saveSettings} disabled={!settingsDirty || !draftSettings.channels.length} className={cn(primaryBtn, 'px-5')}>
              Save setup
            </button>
            {settingsDirty && (
              <button type="button" onClick={() => setDraftSettings(settings)} className={secondaryBtn}>
                Undo changes
              </button>
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard eyebrow="Your safeguards" title="What never changes">
        <ul className="space-y-3">
          {[
            ['Nothing goes public without you', 'Every AI-written word waits for your approval, including website fixes and Google answers.'],
            ['Blockers stop approval', 'Patient details, guarantees, facts that contradict Practice Info and crisis posts without 988 must be edited out.'],
            ['Warnings need a reason', 'You can dismiss a warning, but the reason is saved in the history with your name.'],
            ['Late means missed', 'If a draft is not approved by its date it is never posted. We fail closed.'],
            ['Edits restart review', 'Editing an approved item, or changing a fact it mentions, sends it back to your queue.'],
            [`Backlog cap of ${BACKLOG_CAP}`, 'When more than 10 drafts are waiting we stop writing new ones until you catch up.'],
          ].map(([t, d]) => (
            <li key={t} className="flex gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#e3f4ea]">
                <Check className="h-3.5 w-3.5 text-[#23864f]" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-[#181e25]">{t}</span>
                <span className="block text-sm text-[#181e25]/65">{d}</span>
              </span>
            </li>
          ))}
        </ul>
      </SectionCard>
    </div>
  );

  const audit = useMemo(
    () =>
      items
        .flatMap((i) => i.history.map((h, k) => ({ ...h, key: `${i.id}-${k}`, item: i })))
        .sort((a, b) => b.at.localeCompare(a.at)),
    [items],
  );

  const exportHistory = () => {
    downloadCsv(
      'content-studio-history.csv',
      ['When', 'Item', 'Channel', 'Who', 'Action', 'Version', 'Note'],
      audit.map((h) => [h.at, h.item.title, CHANNEL_META[h.item.channel].label, h.actor, h.action, h.version, h.note ?? '']),
    );
  };

  const shownAudit = historyAll ? audit : audit.slice(0, 40);

  const history = (
    <SectionCard
      eyebrow="Audit trail"
      title={`Every draft, edit and approval · ${audit.length}`}
      action={
        <button type="button" onClick={exportHistory} className={secondaryBtn}>
          <Download className="h-4 w-4" aria-hidden="true" />
          Export CSV
        </button>
      }
    >
      <p className="-mt-1 mb-3 text-sm text-[#181e25]/65">Kept for your records. It shows who approved what, which version, and why a warning was dismissed.</p>
      <div className="hidden grid-cols-[130px_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.4fr)_48px] gap-3 border-b border-slate-100 pb-2 text-xs font-semibold uppercase tracking-wide text-[#181e25]/55 md:grid">
        <span>When</span>
        <span>Item</span>
        <span>Who</span>
        <span>What happened</span>
        <span>Ver.</span>
      </div>
      <ul className="divide-y divide-slate-100">
        {shownAudit.map((h) => (
          <li key={h.key} className="grid gap-1 py-2.5 text-sm md:grid-cols-[130px_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.4fr)_48px] md:gap-3">
            <span className="text-xs text-[#181e25]/60 md:text-sm">{shortDateTime(h.at)}</span>
            <button type="button" onClick={() => setOpenId(h.item.id)} className="min-w-0 truncate text-left font-semibold text-[#181e25] hover:text-[#23864f]">
              {h.item.title}
            </button>
            <span className="min-w-0 truncate text-[#181e25]/75">{h.actor}</span>
            <span className="min-w-0 text-[#181e25]/75">
              {h.action}
              {h.note && <span className="block text-xs text-[#181e25]/55">&ldquo;{h.note}&rdquo;</span>}
            </span>
            <span className="text-xs text-[#181e25]/60 md:text-sm">v{h.version}</span>
          </li>
        ))}
      </ul>
      {audit.length > 40 && (
        <button type="button" onClick={() => setHistoryAll((v) => !v)} className="mt-2 inline-flex min-h-[44px] items-center text-sm font-semibold text-[#23864f] hover:text-[#1c6d41]">
          {historyAll ? 'Show fewer' : `Show all ${audit.length}`}
        </button>
      )}
    </SectionCard>
  );

  const content = (
    <div className="space-y-6">
      <Segmented<Tab> label="Content Studio sections" value={tab} onChange={setTab} options={tabs} />
      {!ready ? (
        <div className="flex items-center gap-2 rounded-2xl bg-white p-6 text-sm text-[#181e25]/65 shadow-sm ring-1 ring-black/5">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading your sample queue
        </div>
      ) : tab === 'queue' ? (
        queue
      ) : tab === 'planner' ? (
        <ContentPlanner
          facts={facts}
          studioItems={items}
          onStudioPosted={(id) => mutate(id, (i) => (i.status === 'ready_to_post' ? markPosted(i, facts, iso()) : i))}
          onOpenStudioItem={(id) => {
            setTab('queue');
            setOpenId(id);
          }}
        />
      ) : tab === 'calendar' ? (
        calendar
      ) : tab === 'published' ? (
        published
      ) : tab === 'setup' ? (
        setup
      ) : (
        history
      )}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-16 sm:px-6">
      <CoachTour tourId="content-review-guide" />
      <ToolHeader
        title="Content Studio"
        description="Posts and articles written in your voice every week. Nothing goes public until you read it and approve it."
        icon={PenSquare}
        tourId={tab === 'planner' ? 'content-planner' : 'content-studio'}
      />
      <PreviewBanner
        viewAs={viewAs}
        onViewAs={setViewAs}
        onReset={reset}
        note="Drafts are sample text. Nothing is written by AI, posted, published or sent yet."
      />
      {viewAs === 'pro' ? <LockedPreview featureKey="content">{content}</LockedPreview> : content}

      <Sheet open={!!openItem} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 overflow-hidden bg-white p-0 sm:max-w-2xl"
          onInteractOutside={(e) => {
            if ((e.target as HTMLElement)?.closest?.('[data-coach-tour-root]')) e.preventDefault();
          }}
        >
          {openItem && (
            <ReviewPanel
              key={`${openItem.id}-${openItem.version}-${openItem.status}`}
              item={openItem}
              flags={flagsById[openItem.id] ?? []}
              facts={facts}
              onApprove={() => doApprove(openItem.id)}
              onRequestChanges={(note) => doRequestChanges(openItem.id, note)}
              onReject={(reason) => doReject(openItem.id, reason)}
              onDismiss={(f, reason) => doDismiss(openItem.id, f, reason)}
              onEdit={(body) => doEdit(openItem.id, body)}
              onCopy={() => doCopy(openItem)}
              onMarkPosted={() => doMarkPosted(openItem.id)}
              onPublish={() => doPublish(openItem.id)}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

const primaryBtn =
  'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#23864f] px-4 text-sm font-semibold text-white hover:bg-[#1c6d41] disabled:cursor-not-allowed disabled:opacity-50';
const secondaryBtn =
  'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white px-4 text-sm font-semibold text-[#14362a] ring-1 ring-black/10 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';

function ChannelTile({ channel, className }: { channel: ContentChannel; className?: string }) {
  const Icon = CHANNEL_ICON[channel];
  return (
    <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e3f4ea] text-[#23864f]', className)}>
      <Icon className="h-4 w-4" aria-hidden="true" />
    </span>
  );
}

function FlagSummary({ flags, dismissed }: { flags: Flag[]; dismissed: Record<string, string> }) {
  const { blockers, warnings } = openFlags(flags, dismissed);
  if (!blockers.length && !warnings.length) {
    return (
      <Chip tone="green">
        <Check className="h-3.5 w-3.5" aria-hidden="true" /> Passed checks
      </Chip>
    );
  }
  return (
    <>
      {blockers.length > 0 && (
        <Chip tone="red">
          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> {blockers.length} {blockers.length === 1 ? 'blocker' : 'blockers'}
        </Chip>
      )}
      {warnings.length > 0 && (
        <Chip tone="amber">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> {warnings.length} {warnings.length === 1 ? 'warning' : 'warnings'}
        </Chip>
      )}
    </>
  );
}

export function QueueRow({ item, flags, onOpen, coach, manualOnly = false }: { item: ContentItem; flags: Flag[]; onOpen: () => void; coach?: string; manualOnly?: boolean }) {
  return (
    <li className="flex flex-col gap-3 rounded-xl p-3 ring-1 ring-black/5 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <ChannelTile channel={item.channel} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[#181e25]">{item.title}</p>
          <p className="text-xs text-[#181e25]/60">
            {CHANNEL_META[item.channel].label} ·{' '}
            {manualOnly ? 'Manual posting · no automatic delivery' : item.kind === 'launch_fix' ? 'Waits until you approve' : `Goes out ${weekdayShort(item.scheduledFor)}, ${shortDate(item.scheduledFor)}`}
            {item.version > 1 ? ` · v${item.version}` : ''}
          </p>
          <p className="mt-1 line-clamp-2 text-sm text-[#181e25]/70">{item.body}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {item.source === 'launch' && <Chip tone="purple">From Go Live</Chip>}
            {item.pulledBackReason && (
              <Chip tone="amber">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Back to review: {item.pulledBackReason}
              </Chip>
            )}
            <FlagSummary flags={flags} dismissed={item.dismissed} />
          </div>
        </div>
      </div>
      <button type="button" data-coach={coach} onClick={onOpen} className={cn(primaryBtn, 'w-full shrink-0 sm:w-auto')}>
        Review
      </button>
    </li>
  );
}

function ApprovedRow({ item, onOpen, dateLabel, children }: { item: ContentItem; onOpen: () => void; dateLabel?: string; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-3 rounded-xl p-3 ring-1 ring-black/5 sm:flex-row sm:items-center">
      <button type="button" onClick={onOpen} className="flex min-h-[44px] min-w-0 flex-1 items-start gap-3 text-left">
        <ChannelTile channel={item.channel} className="bg-sky-50 text-sky-700" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-[#181e25]">{item.title}</span>
          <span className="block text-xs text-[#181e25]/60">
            {CHANNEL_META[item.channel].label} · {dateLabel ?? `Post ${weekdayShort(item.scheduledFor)}, ${shortDate(item.scheduledFor)}`}
            {item.approval ? ` · approved v${item.approval.version}` : ''}
          </span>
        </span>
      </button>
      <div className="flex shrink-0 gap-2">{children}</div>
    </li>
  );
}

// ---------------------------------------------------------------------------
// Review panel (inside the Sheet). Keyed by id + version + status so local
// state resets whenever the item changes underneath it.
// ---------------------------------------------------------------------------

export function ReviewPanel({
  item,
  flags,
  facts,
  onApprove,
  onRequestChanges,
  onReject,
  onDismiss,
  onEdit,
  onCopy,
  onMarkPosted,
  onPublish,
  manualOnly = false,
}: {
  item: ContentItem;
  flags: Flag[];
  facts: PracticeFacts;
  onApprove: () => void;
  onRequestChanges: (note: string) => void;
  onReject: (reason: string) => void;
  onDismiss: (f: Flag, reason: string) => void;
  onEdit: (body: string) => void | Promise<boolean>;
  onCopy: () => void;
  onMarkPosted: () => void;
  onPublish: () => void;
  manualOnly?: boolean;
}) {
  const reviewable = item.status === 'needs_review';
  const editable = ['needs_review', 'ready_to_post', 'scheduled'].includes(item.status);
  const { blockers, warnings, dismissedWarnings } = openFlags(flags, item.dismissed);
  const [attested, setAttested] = useState(false);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.body);
  const [mode, setMode] = useState<'none' | 'changes' | 'reject'>('none');
  const [note, setNote] = useState('');
  const [dismissRule, setDismissRule] = useState<string | null>(null);
  const [dismissReason, setDismissReason] = useState('');
  const [pane, setPane] = useState<'preview' | 'checks'>(reviewable ? 'checks' : 'preview');
  const [showHistory, setShowHistory] = useState(false);
  const gate = canApprove(flags, item.dismissed, attested);
  const limit = CHANNEL_META[item.channel].limit;
  const reviewer = reviewerLine(facts);
  const initials = facts.practiceName
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const startEdit = () => {
    setText(item.body);
    setEditing(true);
    setPane('preview');
  };

  const previewPane = (
    <div className="space-y-3">
      {item.pulledBackReason && reviewable && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Back in your queue: {item.pulledBackReason}. It needs a fresh approval.
        </p>
      )}
      {item.status === 'missed' && (
        <p className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-900">
          <Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Not approved before {shortDate(item.scheduledFor)}, so it was never posted. Missed drafts stay here for your records.
        </p>
      )}
      {item.status === 'rejected' && (
        <p className="rounded-xl bg-slate-100 p-3 text-sm text-[#181e25]/80">Rejected: &ldquo;{item.rejectReason}&rdquo;. It will never be posted.</p>
      )}

      {editing ? (
        <div className="space-y-2">
          <label htmlFor="cs-edit" className="text-sm font-semibold text-[#181e25]">
            Edit the text
          </label>
          <Textarea id="cs-edit" value={text} onChange={(e) => setText(e.target.value)} rows={item.kind === 'article' ? 14 : 8} className="bg-white text-sm" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={cn('text-xs', text.length > limit ? 'font-semibold text-red-700' : 'text-[#181e25]/55')}>
              {text.length.toLocaleString('en-US')} / {limit.toLocaleString('en-US')} characters
            </span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditing(false)} className={secondaryBtn}>
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const saved = await onEdit(text);
                  if (saved !== false) setEditing(false);
                }}
                disabled={text === item.body || !text.trim()}
                className={primaryBtn}
              >
                Save edit
              </button>
            </div>
          </div>
          {item.status !== 'needs_review' && <p className="text-xs text-amber-800">Saving sends this back to your review queue as a new version.</p>}
        </div>
      ) : item.kind === 'article' ? (
        <article className="rounded-2xl bg-slate-50 p-4 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">{facts.practiceName} · Blog</p>
          <h3 className="mt-1 text-lg font-bold text-[#181e25]">{item.title}</h3>
          <p className="mt-1 text-xs text-emerald-800">{manualOnly && !item.approval ? 'Awaiting clinician review' : `Reviewed by ${item.approval?.by ?? reviewer}`}</p>
          <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#181e25]/85">{item.body}</div>
        </article>
      ) : item.kind === 'launch_fix' ? (
        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">
            {item.channel === 'gbp' ? 'Answers on your Google profile' : 'New text on your website'}
          </p>
          <div className="mt-2 whitespace-pre-wrap rounded-xl bg-white p-3 text-sm leading-relaxed text-[#181e25] ring-1 ring-black/5">{item.body}</div>
        </div>
      ) : (
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#14362a] text-xs font-bold text-white">{initials}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#181e25]">{facts.practiceName}</p>
              <p className="text-xs text-[#181e25]/55">
                {CHANNEL_META[item.channel].label} · {manualOnly ? 'Manual posting draft' : `${weekdayShort(item.scheduledFor)}, ${shortDate(item.scheduledFor)}`}
              </p>
            </div>
          </div>
          <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#181e25]">{item.body}</div>
        </div>
      )}

      {!editing && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={cn('text-xs', item.body.length > limit ? 'font-semibold text-red-700' : 'text-[#181e25]/55')}>
            {item.body.length.toLocaleString('en-US')} / {limit.toLocaleString('en-US')} characters
          </span>
          {editable && (
            <button type="button" onClick={startEdit} className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#23864f] hover:text-[#1c6d41]">
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit text
            </button>
          )}
        </div>
      )}

      <div className="rounded-xl bg-slate-50 p-3">
        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          aria-expanded={showHistory}
          className="flex min-h-[44px] w-full items-center justify-between text-sm font-semibold text-[#181e25]"
        >
          History · {item.history.length}
          <span className="text-xs font-normal text-[#181e25]/55">{showHistory ? 'Hide' : 'Show'}</span>
        </button>
        {showHistory && (
          <ol className="mt-2 space-y-1.5">
            {[...item.history].reverse().map((h, k) => (
              <li key={k} className="text-xs text-[#181e25]/75">
                <span className="font-semibold text-[#181e25]">{shortDateTime(h.at)}</span> · {h.actor} · {h.action} (v{h.version})
                {h.note && <span className="block text-[#181e25]/55">&ldquo;{h.note}&rdquo;</span>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );

  const checksPane = (
    <div data-coach="cs-checks" className="space-y-3">
      <p className="text-sm font-semibold text-[#181e25]">Checks against your Practice Info and the rules</p>
      {flags.length === 0 && (
        <p className="flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          No issues found. Still read it once: your name goes on the approval.
        </p>
      )}
      {blockers.map((f) => (
        <div key={f.rule} className="rounded-xl bg-red-50 p-3 ring-1 ring-red-100">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-red-900">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            {f.title}
          </p>
          <p className="mt-1 text-sm text-red-900/80">{f.detail}</p>
          {f.excerpt && <p className="mt-2 rounded-lg bg-white p-2 font-mono text-xs text-[#181e25]">{f.excerpt}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {reviewable && (
              <button type="button" onClick={startEdit} className={secondaryBtn}>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Edit the text
              </button>
            )}
            <span className="text-xs text-red-900/70">Blockers cannot be dismissed.</span>
          </div>
        </div>
      ))}
      {warnings.map((f) => (
        <div key={f.rule} className="rounded-xl bg-amber-50 p-3 ring-1 ring-amber-100">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-900">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            {f.title}
          </p>
          <p className="mt-1 text-sm text-amber-900/80">{f.detail}</p>
          {f.excerpt && <p className="mt-2 rounded-lg bg-white p-2 font-mono text-xs text-[#181e25]">{f.excerpt}</p>}
          {reviewable &&
            (dismissRule === f.rule ? (
              <div className="mt-2 space-y-2">
                <Input
                  value={dismissReason}
                  onChange={(e) => setDismissReason(e.target.value)}
                  placeholder="Why is this fine? e.g. I am in network with Cigna"
                  aria-label={`Reason for dismissing: ${f.title}`}
                  className="min-h-[44px] bg-white"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={dismissReason.trim().length < (manualOnly ? 10 : 3)}
                    onClick={() => {
                      onDismiss(f, dismissReason.trim());
                      setDismissRule(null);
                      setDismissReason('');
                    }}
                    className={primaryBtn}
                  >
                    Dismiss with reason
                  </button>
                  <button type="button" onClick={() => setDismissRule(null)} className={secondaryBtn}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={startEdit} className={secondaryBtn}>
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDismissRule(f.rule);
                    setDismissReason('');
                  }}
                  className={secondaryBtn}
                >
                  Dismiss
                </button>
              </div>
            ))}
        </div>
      ))}
      {dismissedWarnings.map((f) => (
        <div key={f.rule} className="rounded-xl bg-slate-50 p-3">
          <p className="text-sm font-semibold text-[#181e25]/70 line-through decoration-[#181e25]/30">{f.title}</p>
          <p className="mt-0.5 text-xs text-[#181e25]/60">Dismissed: &ldquo;{item.dismissed[f.rule]}&rdquo;</p>
        </div>
      ))}
    </div>
  );

  return (
    <>
      <SheetHeader className="space-y-1 border-b border-slate-100 px-5 pb-4 pr-12 pt-5 text-left">
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip tone={STATUS_META[item.status].tone}>{manualOnly && item.status === 'posted' ? 'Marked posted by you' : statusLabel(item)}</Chip>
          <Chip tone="gray">{CHANNEL_META[item.channel].label}</Chip>
          <Chip tone="gray">v{item.version}</Chip>
        </div>
        <SheetTitle className="text-lg font-bold text-[#181e25]">{item.title}</SheetTitle>
        <SheetDescription className="text-sm text-[#181e25]/65">
          {manualOnly && !item.approval ? 'Read the draft, resolve the checks and approve. Approval never sends or publishes it.' : item.approval
            ? `Approved by ${item.approval.by} on ${shortDate(item.approval.at)} (v${item.approval.version}).`
            : item.kind === 'launch_fix'
              ? `A ${noun(item)} from Go Live. Waits here until you approve it.`
              : `A ${noun(item)} for ${weekdayShort(item.scheduledFor)}, ${shortDate(item.scheduledFor)}. Read it, clear the checks, then approve.`}
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        <Segmented<'preview' | 'checks'>
          label="Review panes"
          value={pane}
          onChange={setPane}
          options={[
            { value: 'preview', label: 'Preview' },
            {
              value: 'checks',
              label: (
                <>
                  Checks
                  {blockers.length + warnings.length > 0 && (
                    <span className="rounded-md bg-red-600 px-1.5 py-0.5 text-xs font-bold text-white">{blockers.length + warnings.length}</span>
                  )}
                </>
              ),
            },
          ]}
          className="mb-4 sm:hidden"
        />
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className={cn(pane !== 'preview' && 'hidden sm:block')}>{previewPane}</div>
          <div className={cn(pane !== 'checks' && 'hidden sm:block')}>{checksPane}</div>
        </div>
      </div>

      <div className="border-t border-slate-100 bg-white px-5 pb-6 pt-3 sm:pb-4">
        {reviewable ? (
          mode === 'changes' || mode === 'reject' ? (
            <div className="space-y-2">
              <label htmlFor="cs-note" className="text-sm font-semibold text-[#181e25]">
                {mode === 'changes' ? 'What should change?' : 'Why reject it?'}
              </label>
              <Textarea
                id="cs-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder={mode === 'changes' ? 'e.g. Shorter, and mention we see teens' : 'e.g. Not a topic I want to post about'}
                className="bg-white text-sm"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={note.trim().length < 3}
                  onClick={() => (mode === 'changes' ? onRequestChanges(note.trim()) : onReject(note.trim()))}
                  className={cn(primaryBtn, mode === 'reject' && 'bg-red-600 hover:bg-red-700')}
                >
                  {mode === 'changes' ? (
                    <>
                      <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                      Send for rewrite
                    </>
                  ) : (
                    'Reject it'
                  )}
                </button>
                <button type="button" onClick={() => setMode('none')} className={secondaryBtn}>
                  Back
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <label data-coach="cs-attest" className="flex min-h-[44px] items-start gap-2.5 text-sm text-[#181e25]">
                <Checkbox checked={attested} onCheckedChange={(v) => setAttested(v === true)} className="mt-0.5" aria-label="Review attestation" />
                <span>I read this {noun(item)}. It is accurate, within my scope of practice and has no patient information.</span>
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <button type="button" data-coach="cs-approve" onClick={onApprove} disabled={!gate.ok} className={cn(primaryBtn, 'sm:px-6')}>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Approve
                </button>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setMode('changes')} className={cn(secondaryBtn, 'flex-1 sm:flex-none')}>
                    Request changes
                  </button>
                  <button type="button" onClick={() => setMode('reject')} className={cn(secondaryBtn, 'flex-1 text-red-700 sm:flex-none')}>
                    Reject
                  </button>
                </div>
              </div>
              {!gate.ok && <p className="text-xs text-[#181e25]/65">{gate.reason} to approve.</p>}
            </div>
          )
        ) : item.status === 'ready_to_post' ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onCopy} className={secondaryBtn}>
              <Copy className="h-4 w-4" aria-hidden="true" />
              Copy text
            </button>
            <button type="button" onClick={onMarkPosted} className={primaryBtn}>
              <Check className="h-4 w-4" aria-hidden="true" />
              Mark posted
            </button>
          </div>
        ) : item.status === 'scheduled' ? (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onPublish} className={primaryBtn}>
              <Newspaper className="h-4 w-4" aria-hidden="true" />
              Publish now
            </button>
            <span className="text-xs text-[#181e25]/60">Or it publishes on {shortDate(item.scheduledFor)} by itself.</span>
          </div>
        ) : (
          <p className="text-sm text-[#181e25]/65">
            {item.status === 'changes_requested'
              ? 'Rewriting with your note. The new version appears in your queue shortly.'
              : 'Read only. Nothing more to do here.'}
          </p>
        )}
      </div>
    </>
  );
}
