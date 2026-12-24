'use client';

// Go Live (Launch Center) — UI + client logic preview. Sample data only:
// state lives in localStorage, nothing is published, emailed or queued for
// the team. The real plumbing (API routes, team tasks, directory pushes)
// replaces the store calls later.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Rocket,
  Check,
  Loader2,
  Wand2,
  UserRound,
  Users,
  Clock,
  RefreshCw,
  AlertTriangle,
  ShieldCheck,
  ArrowRight,
  EyeOff,
  MinusCircle,
  Link2,
  CirclePause,
  CirclePlay,
  CalendarClock,
  UserX,
  DoorClosed,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ToolHeader } from '@/components/tool-header';
import { CoachTour, GuideMeButton, emitCoachEvent } from '@/components/coach-tour';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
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
  type Tone,
} from '@/components/advanced/preview-kit';
import {
  CHECK_BY_ID,
  CHECK_GROUPS,
  IDENTITY_FIELDS,
  LAUNCH_CHECKS,
  PAUSE_LENGTHS,
  PAUSE_MODES,
  SAMPLE_CHECK_STATUS,
  SAMPLE_HEALTH,
  buildNap,
  dayDate,
  directoryPlan,
  identityChanges,
  launchFixDraft,
  missingFacts,
  pauseDateBounds,
  pauseDateError,
  pauseEffects,
  pauseIsOver,
  pauseNotice,
  planLaunch,
  readiness,
  resumeAtFor,
  syncTargets,
  toYmd,
  type CheckStatus,
  type HealthItem,
  type LaunchCheckDef,
  type LaunchPlan,
  type PauseLength,
  type PauseMode,
  type PauseState,
} from '@/lib/advanced/launch';
import { SAMPLE_PRACTICE, US_STATES, shortDate, shortDateTime, type PracticeFacts, type VisitMode } from '@/lib/advanced/mock-data';
import { STORE_KEYS, loadJson, saveJson } from '@/lib/advanced/store';
import { launchFixId, launchFixStatus, pullBackStored, queueLaunchFix } from '@/lib/advanced/content-store';

interface LaunchState {
  status: Record<string, CheckStatus>;
  launchedAt?: string;
  plan?: LaunchPlan; // snapshot taken when Go live was pressed
  healthFixing: string[]; // health items sent to the team / review queue
  lastChecked?: string;
  lastSynced?: string;
  pause?: PauseState; // set while paused (only possible after Go live)
  resumedAt?: string;
}

const EMPTY_STATE: LaunchState = { status: { ...SAMPLE_CHECK_STATUS }, healthFixing: [] };

const STATUS_CHIP: Record<CheckStatus, { label: string; tone: Tone }> = {
  done: { label: 'Done', tone: 'green' },
  fix_for_me: { label: 'We can fix this', tone: 'purple' },
  needs_you: { label: 'Needs you', tone: 'amber' },
  team: { label: 'Our team handles', tone: 'blue' },
  working: { label: 'Working', tone: 'purple' },
  awaiting_approval: { label: 'Waiting for your approval', tone: 'amber' },
};

const VISIT_OPTIONS: { value: VisitMode; label: string }[] = [
  { value: 'telehealth', label: 'Telehealth only' },
  { value: 'office', label: 'In person' },
  { value: 'both', label: 'Both' },
];

type Tab = 'checklist' | 'health' | 'sync';
type IdentityDraft = Record<string, string>;

function identityDraft(f: PracticeFacts): IdentityDraft {
  return Object.fromEntries(IDENTITY_FIELDS.map((x) => [x.key, String(f[x.key])]));
}

// Keep copy checks in step with what happened to their draft in Content Studio.
function reconcile(status: Record<string, CheckStatus>, facts: PracticeFacts): Record<string, CheckStatus> {
  const next = { ...status };
  for (const c of LAUNCH_CHECKS) {
    if (next[c.id] === 'working') next[c.id] = 'done'; // a reload means the simulated work finished
    if (c.fixKind === 'copy') {
      const s = launchFixStatus(c.id);
      if (s === 'applied') next[c.id] = 'done';
      else if (s === 'rejected') next[c.id] = 'fix_for_me';
      else if (s === 'pending' || s === 'needs_review' || s === 'changes_requested') next[c.id] = 'awaiting_approval';
    }
  }
  next['practice-info'] = missingFacts(facts).length ? 'needs_you' : 'done';
  return next;
}

export function LaunchCenterClient() {
  const router = useRouter();
  const [viewAs, setViewAs] = useViewAs();
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState('');
  const [facts, setFacts] = useState<PracticeFacts>(SAMPLE_PRACTICE);
  const [state, setState] = useState<LaunchState>(EMPTY_STATE);
  const [tab, setTab] = useState<Tab>('checklist');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [draft, setDraft] = useState<IdentityDraft>(identityDraft(SAMPLE_PRACTICE));
  const [pauseOpen, setPauseOpen] = useState(false);
  const [pauseMode, setPauseMode] = useState<PauseMode>('new_patients');
  const [pauseLength, setPauseLength] = useState<PauseLength>('2w');
  const [pauseYmd, setPauseYmd] = useState('');
  const timers = useRef<number[]>([]);

  const reload = useCallback(() => {
    const f = loadFacts();
    const saved = loadJson<LaunchState>(STORE_KEYS.launch);
    const base: LaunchState = saved ? { ...EMPTY_STATE, ...saved } : { ...EMPTY_STATE, status: { ...SAMPLE_CHECK_STATUS } };
    const at = new Date().toISOString();
    let next: LaunchState = { ...base, status: reconcile(base.status, f) };
    // A pause with an end date turns itself off once that day arrives.
    const autoResumed = !!next.pause && pauseIsOver(next.pause, at);
    if (autoResumed) next = { ...next, pause: undefined, resumedAt: next.pause?.resumeAt };
    setNow(at);
    setFacts(f);
    setDraft(identityDraft(f));
    setState(next);
    saveJson(STORE_KEYS.launch, next);
    setReady(true);
    if (autoResumed) {
      toast.success('Welcome back. You are live again.', {
        description: 'Your pause ended, so booking is back on. Directories follow within 5 business days.',
      });
    }
  }, []);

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

  const update = useCallback((fn: (s: LaunchState) => LaunchState) => {
    setState((prev) => {
      const next = fn(prev);
      saveJson(STORE_KEYS.launch, next);
      return next;
    });
  }, []);

  const setStatus = useCallback(
    (id: string, s: CheckStatus) => update((prev) => ({ ...prev, status: { ...prev.status, [id]: s } })),
    [update],
  );

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const stateNames = useMemo(() => facts.licenseStates.map((s) => US_STATES[s] ?? s).join(', '), [facts.licenseStates]);

  // ---- "Fix it for me" ----------------------------------------------------
  const fixOne = useCallback(
    (c: LaunchCheckDef, delay = 1200, quiet = false) => {
      const at = new Date().toISOString();
      if (c.fixKind === 'auto') {
        setStatus(c.id, 'working');
        later(delay, () => {
          setStatus(c.id, 'done');
          if (!quiet) toast.success(`Done: ${c.title}`);
        });
      } else if (c.fixKind === 'copy') {
        const d = launchFixDraft(c.id, facts, stateNames);
        queueLaunchFix({ id: launchFixId(c.id), checkId: c.id, title: d.title, body: d.body, createdAt: at, channel: 'website' });
        setStatus(c.id, 'awaiting_approval');
        if (!quiet) {
          toast.success('Draft sent to your review queue', {
            description: 'Nothing changes on your website until you approve it in Content Studio.',
            action: { label: 'Review', onClick: () => router.push('/content-studio') },
          });
        }
      }
    },
    [facts, later, router, setStatus, stateNames],
  );

  const fixable = LAUNCH_CHECKS.filter((c) => state.status[c.id] === 'fix_for_me');

  const fixEverything = () => {
    const copies = fixable.filter((c) => c.fixKind === 'copy').length;
    fixable.forEach((c, i) => fixOne(c, 900 + i * 450, true));
    toast.success(`Fixing ${fixable.length} items`, {
      description: copies
        ? `${copies} need your approval first. They are waiting in Content Studio.`
        : 'This takes a few seconds.',
      action: copies ? { label: 'Review', onClick: () => router.push('/content-studio') } : undefined,
    });
  };

  // ---- Go live ----------------------------------------------------------
  const missing = missingFacts(facts);
  const nap = buildNap(facts);
  const dirs = directoryPlan(facts);
  const liveDirs = dirs.filter((d) => !d.skipped);
  const preview = useMemo(() => (now ? planLaunch(state.status, now) : null), [state.status, now]);

  const changeFacts = (patch: Partial<PracticeFacts>) => {
    const next = { ...facts, ...patch };
    setFacts(next);
    saveFacts(next);
    setStatus('practice-info', missingFacts(next).length ? 'needs_you' : 'done');
  };

  const goLive = () => {
    if (missing.length || !confirmed) return;
    const at = new Date().toISOString();
    const plan = planLaunch(state.status, at);
    const toFix = LAUNCH_CHECKS.filter((c) => state.status[c.id] === 'fix_for_me');
    update((prev) => ({ ...prev, launchedAt: at, plan, status: { ...prev.status, nap: 'done' } }));
    toFix.forEach((c, i) => fixOne(c, 1400 + i * 900, true));
    setSheetOpen(false);
    setConfirmed(false);
    setNow(at);
    emitCoachEvent('launch-went-live');
    toast.success('You are going live', {
      description: `The app is finishing ${plan.app.length} items now. Our team has ${plan.team.length} tasks with dates.`,
    });
  };

  // ---- Pause / resume ---------------------------------------------------
  const openPause = () => {
    const at = new Date().toISOString();
    setNow(at);
    const p = state.pause;
    if (p) {
      setPauseMode(p.mode);
      setPauseLength(p.resumeAt ? 'date' : 'open');
      setPauseYmd(p.resumeAt ? toYmd(p.resumeAt) : toYmd(resumeAtFor('2w', '', at)!));
    } else {
      setPauseMode('new_patients');
      setPauseLength('2w');
      setPauseYmd(toYmd(resumeAtFor('2w', '', at)!));
    }
    setPauseOpen(true);
  };

  const pauseBounds = now ? pauseDateBounds(now) : { min: '', max: '' };
  const pauseErr = pauseLength === 'date' && now ? pauseDateError(pauseYmd, now) : null;
  const pauseResumeAt = now && !pauseErr ? resumeAtFor(pauseLength, pauseYmd, now) : undefined;
  const openTeamTasks = state.plan?.team.filter((t) => state.status[t.checkId] !== 'done').length ?? 0;

  const savePause = () => {
    if (pauseErr) return;
    const at = new Date().toISOString();
    const prev = state.pause;
    const next: PauseState = { mode: pauseMode, startedAt: prev?.startedAt ?? at, resumeAt: resumeAtFor(pauseLength, pauseYmd, at) };
    update((s) => ({ ...s, pause: next }));
    setPauseOpen(false);
    setNow(at);
    const title = prev ? 'Pause updated' : pauseMode === 'closed' ? 'Marked temporarily closed' : 'Paused for new patients';
    toast.success(title, {
      description: `${next.resumeAt ? `Back on ${dayDate(next.resumeAt)}.` : 'Resume whenever you are ready.'} Nothing was deleted.`,
      action: { label: 'Undo', onClick: () => update((s) => ({ ...s, pause: prev })) },
    });
  };

  const resumeNow = () => {
    const prev = state.pause;
    if (!prev) return;
    const at = new Date().toISOString();
    update((s) => ({ ...s, pause: undefined, resumedAt: at }));
    setNow(at);
    toast.success('You are live again', {
      description: 'Booking is back on your website and Google now. Directories follow within 5 business days.',
      action: { label: 'Undo', onClick: () => update((s) => ({ ...s, pause: prev })) },
    });
  };

  const skipToResume = () => {
    const endsAt = state.pause?.resumeAt;
    if (!endsAt) return;
    update((s) => ({ ...s, pause: undefined, resumedAt: endsAt }));
    toast.success('Welcome back. You are live again.', {
      description: `Simulated ${dayDate(endsAt)}: your pause ended, so booking is back on. Directories follow within 5 business days.`,
    });
  };

  // ---- Visibility health -------------------------------------------------
  const health: (HealthItem & { note?: string })[] = SAMPLE_HEALTH.map((h) => {
    if (h.id === 'gbp-qa') {
      const s = ready ? launchFixStatus('gbp-qa') : null;
      if (s === 'applied') return { ...h, state: 'ok', label: 'Google profile questions answered', detail: 'Your approved answers were posted.' };
      if (s === 'pending' || s === 'needs_review' || s === 'changes_requested')
        return { ...h, state: 'fixing', note: 'Waiting for your approval in Content Studio' };
    }
    if (state.healthFixing.includes(h.id)) return { ...h, state: 'fixing', note: 'Our team is on it · usually 2 business days' };
    return h;
  });
  const healthWarn = health.filter((h) => h.state === 'warn').length;

  const recheck = () => {
    setRechecking(true);
    later(1500, () => {
      const at = new Date().toISOString();
      setRechecking(false);
      setNow(at);
      update((prev) => ({ ...prev, lastChecked: at }));
      toast.success('Recheck finished', { description: `Checked your website, Google profile and ${liveDirs.length} listings. Nothing new.` });
    });
  };

  const sendHealthFix = (h: HealthItem) => {
    if (h.id === 'gbp-qa') {
      queueLaunchFix({
        id: launchFixId('gbp-qa'),
        checkId: 'gbp-qa',
        channel: 'gbp',
        createdAt: new Date().toISOString(),
        title: 'Google profile: answers to 2 questions',
        body: [
          'Q: Do you take Aetna?',
          `A: Yes. ${facts.practiceName} is in network with ${facts.insurances.join(', ')}. Call ${facts.phone} or book at ${facts.bookingUrl} and we will confirm your benefits before your first visit.`,
          '',
          'Q: Can I be seen online?',
          `A: Yes. ${facts.clinicianName}, ${facts.credentials.join(', ')}, offers telehealth visits for adults anywhere in ${stateNames}.`,
        ].join('\n'),
      });
      toast.success('Answers sent to your review queue', {
        description: 'They post to Google only after you approve them.',
        action: { label: 'Review', onClick: () => router.push('/content-studio') },
      });
      update((prev) => ({ ...prev }));
      return;
    }
    update((prev) => ({ ...prev, healthFixing: Array.from(new Set([...prev.healthFixing, h.id])) }));
    toast.success('Sent to our team (preview)', { description: 'In the live version this opens a task for our listings team.' });
  };

  // ---- Details & sync ---------------------------------------------------
  const draftFacts: PracticeFacts = useMemo(() => ({ ...facts, ...draft }) as PracticeFacts, [facts, draft]);
  const changes = identityChanges(facts, draftFacts);
  const emptyRequired = IDENTITY_FIELDS.filter((f) => f.key !== 'street' && !String(draftFacts[f.key]).trim()).map((f) => f.label);

  const syncEverywhere = () => {
    if (!changes.length || emptyRequired.length) return;
    const at = new Date().toISOString();
    const pulled = pullBackStored(changes, at);
    saveFacts(draftFacts);
    setFacts(draftFacts);
    update((prev) => ({ ...prev, lastSynced: at }));
    const targets = syncTargets(draftFacts).length;
    toast.success(state.launchedAt ? `Updating ${targets} places` : 'Draft listings updated', {
      description: [
        state.launchedAt ? 'Your website updates now. Directories follow within 5 business days.' : 'Nothing is live yet, so only your drafts changed.',
        pulled ? `${pulled} approved ${pulled === 1 ? 'post mentions' : 'posts mention'} the old details and went back to review.` : '',
      ]
        .filter(Boolean)
        .join(' '),
    });
  };

  const reset = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    resetAllPreviews();
    setTab('checklist');
    reload();
    toast.success('Sample reset');
  };

  const r = readiness(state.status);
  const launched = !!state.launchedAt;
  const paused = launched && !!state.pause;
  const effects = pauseEffects(pauseMode, liveDirs.length);
  const notice = pauseNotice(pauseMode, facts, pauseResumeAt);
  const liveNotice = state.pause ? pauseNotice(state.pause.mode, facts, state.pause.resumeAt) : null;

  const content = (
    <div className="space-y-6">
      {/* Hero */}
      <section
        data-coach="lc-hero"
        className={cn(
          'overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-white shadow-sm transition-colors sm:p-7',
          paused ? 'from-[#2a2f4d] to-[#4a506f]' : 'from-[#14362a] to-[#185636]',
        )}
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-2xl">
            {paused && state.pause ? (
              <>
                <Chip tone="amber" className="bg-amber-100 text-amber-900">
                  <CirclePause className="h-3.5 w-3.5" aria-hidden="true" />
                  {state.pause.mode === 'closed' ? 'Temporarily closed' : 'Paused · not taking new patients'}
                </Chip>
                <h2 className="mt-3 text-2xl font-bold sm:text-3xl">
                  {state.pause.mode === 'closed' ? 'You are on a break. Your listings are safe.' : 'You are full for now. Your listings are safe.'}
                </h2>
                <p className="mt-2 text-sm text-white/80 sm:text-base">
                  {ready && state.pause.resumeAt
                    ? `Booking turns back on automatically on ${dayDate(state.pause.resumeAt)} at 8:00 AM. Or resume any time.`
                    : 'You stay paused until you press Resume. Nothing was deleted, so coming back takes one click.'}
                </p>
              </>
            ) : launched ? (
              <>
                <Chip tone="green" className="bg-emerald-100">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" /> Live since {ready && state.launchedAt ? shortDate(state.launchedAt) : ''}
                </Chip>
                <h2 className="mt-3 text-2xl font-bold sm:text-3xl">You are live. Here is what is still moving.</h2>
                <p className="mt-2 text-sm text-white/80 sm:text-base">
                  The app finishes its part in minutes. Our team works through the rest on the dates below. You only see what needs you.
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#a7dfc1]">Launch readiness</p>
                <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
                  {r.percent}% ready. One step puts you everywhere patients look.
                </h2>
                <p className="mt-2 text-sm text-white/80 sm:text-base">
                  Go live publishes your website, your Google profile and {liveDirs.length} directories with the same details. 62% of people skip a
                  business when its details are wrong online (BrightLocal).
                </p>
              </>
            )}
            <div className="mt-4 h-2 w-full max-w-md overflow-hidden rounded-full bg-white/15" aria-hidden="true">
              <div className="h-full rounded-full bg-[#a7dfc1] transition-all duration-700" style={{ width: `${r.percent}%` }} />
            </div>
            <p className="mt-2 text-xs text-white/70">
              {r.done} of {r.total} checks done
              {r.working ? ` · ${r.working} working` : ''}
              {r.awaiting ? ` · ${r.awaiting} waiting for your approval` : ''}
              {paused && ready && state.pause ? ` · paused since ${shortDate(state.pause.startedAt)}` : ''}
            </p>
          </div>
          <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:min-w-[240px]">
            {!launched ? (
              <>
                <button
                  type="button"
                  data-coach="lc-go-live"
                  onClick={() => setSheetOpen(true)}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-white px-5 text-base font-bold text-[#14362a] shadow-sm hover:bg-[#e3f4ea]"
                >
                  <Rocket className="h-5 w-5" aria-hidden="true" />
                  Go live
                </button>
                <p className="text-center text-xs text-white/70">
                  {missing.length ? `Add ${missing.join(', ').toLowerCase()} first` : 'You confirm your details before anything is published'}
                </p>
                <GuideMeButton
                  tourId="launch-go-live-guide"
                  className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
                />
              </>
            ) : paused && state.pause ? (
              <>
                <button
                  type="button"
                  data-coach="lc-resume"
                  onClick={resumeNow}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-white px-5 text-base font-bold text-[#14362a] shadow-sm hover:bg-[#e3f4ea]"
                >
                  <CirclePlay className="h-5 w-5" aria-hidden="true" />
                  Resume now
                </button>
                <p className="text-center text-xs text-white/70">
                  {ready && state.pause.resumeAt ? `Or it turns back on by itself on ${dayDate(state.pause.resumeAt)}` : 'Booking comes back right away'}
                </p>
                <button
                  type="button"
                  onClick={openPause}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/40 px-4 text-sm font-semibold text-white hover:bg-white/10"
                >
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  Change pause
                </button>
              </>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    { label: 'App', n: preview?.app.length ?? 0 },
                    { label: 'Our team', n: preview?.team.length ?? 0 },
                    { label: 'You', n: preview?.you.length ?? 0 },
                  ].map((x) => (
                    <div key={x.label} className="rounded-xl bg-white/10 px-3 py-2">
                      <p className="text-xl font-bold">{x.n}</p>
                      <p className="text-xs text-white/75">{x.label} left</p>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  data-coach="lc-pause"
                  onClick={openPause}
                  aria-label="Pause: stop new patients or mark yourself temporarily closed"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/40 px-4 text-sm font-semibold text-white hover:bg-white/10"
                >
                  <CirclePause className="h-4 w-4" aria-hidden="true" />
                  Pause
                </button>
                <p className="text-center text-xs text-white/70">Take a break. Nothing is deleted.</p>
              </>
            )}
          </div>
        </div>
      </section>

      {paused && liveNotice && (
        <SectionCard eyebrow="While you are paused" title="What patients see on your website">
          <div className="rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200">
            <p className="font-semibold text-amber-950">{ready ? liveNotice.title : ''}</p>
            <p className="mt-1 text-sm text-amber-900">{liveNotice.body}</p>
            <p className="mt-2 text-sm font-semibold text-amber-950">{liveNotice.crisis}</p>
          </div>
          <p className="mt-3 text-xs text-[#181e25]/60">
            Your Google profile and directories show the same status. Your phone number stays up so current patients can reach you.
          </p>
        </SectionCard>
      )}

      {launched && state.plan && <TracksBoard plan={state.plan} status={state.status} onMarkDone={(id) => setStatus(id, 'done')} onOpenPracticeInfo={() => setTab('sync')} />}

      <Segmented<Tab>
        label="Go Live sections"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'checklist', label: `Checklist · ${r.done}/${r.total}`, coach: 'lc-tab-checklist' },
          { value: 'health', label: launched && healthWarn ? `Visibility health · ${healthWarn}` : 'Visibility health', coach: 'lc-tab-health' },
          { value: 'sync', label: 'Details & sync', coach: 'lc-tab-sync' },
        ]}
      />

      {tab === 'checklist' && (
        <div className="space-y-4" data-coach="lc-checklist">
          {!launched && fixable.length > 0 && (
            <div className="flex flex-col gap-3 rounded-2xl bg-[#e3f4ea] p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-[#14362a]">
                <span className="font-semibold">{fixable.length} checks the app can fix for you.</span> Anything that changes words on your website
                goes to your review queue first.
              </p>
              <button
                type="button"
                onClick={fixEverything}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#23864f] px-4 text-sm font-semibold text-white hover:bg-[#1c6d41]"
              >
                <Wand2 className="h-4 w-4" aria-hidden="true" />
                Fix everything I can
              </button>
            </div>
          )}
          {CHECK_GROUPS.map((g) => {
            const checks = LAUNCH_CHECKS.filter((c) => c.group === g.id);
            const done = checks.filter((c) => state.status[c.id] === 'done').length;
            return (
              <SectionCard key={g.id} title={g.label} action={<Chip tone={done === checks.length ? 'green' : 'gray'}>{done} of {checks.length} done</Chip>}>
                <ul className="divide-y divide-slate-100">
                  {checks.map((c) => (
                    <CheckRow
                      key={c.id}
                      check={c}
                      status={state.status[c.id] ?? 'fix_for_me'}
                      depStatus={c.dependsOn ? state.status[c.dependsOn] : undefined}
                      launched={launched}
                      dueIso={state.plan?.team.find((t) => t.checkId === c.id)?.dueIso}
                      ready={ready}
                      onFix={() => fixOne(c)}
                      onMarkDone={() => setStatus(c.id, 'done')}
                      onConfirmNap={() => setSheetOpen(true)}
                    />
                  ))}
                </ul>
              </SectionCard>
            );
          })}
          <p className="px-1 text-xs text-[#181e25]/60">
            These 16 checks cover what has to be true once, before launch. Weekly checks after launch live under Visibility health.
          </p>
        </div>
      )}

      {tab === 'health' && (
        <SectionCard
          title="Visibility health"
          eyebrow={launched ? `Weekly · last checked ${ready ? shortDateTime(state.lastChecked ?? state.launchedAt ?? now) : ''}` : 'Starts the week after you go live'}
          action={
            <button
              type="button"
              onClick={recheck}
              disabled={rechecking || !launched}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[#23864f] ring-1 ring-[#23864f]/30 hover:bg-[#e3f4ea] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className={cn('h-4 w-4', rechecking && 'animate-spin')} aria-hidden="true" />
              {rechecking ? 'Checking' : 'Recheck now'}
            </button>
          }
        >
          {!launched && (
            <p className="mb-3 rounded-xl bg-slate-50 p-3 text-sm text-[#181e25]/75">
              After launch we check every week that your details still match, your site is fast, your booking link works and Google still lists every
              page. Below is a sample of what that looks like.
            </p>
          )}
          <ul className="divide-y divide-slate-100">
            {health.map((h) => (
              <li key={h.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={cn(
                      'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                      h.state === 'ok' ? 'bg-emerald-50 text-emerald-700' : h.state === 'warn' ? 'bg-amber-50 text-amber-700' : 'bg-[#e3f4ea] text-[#23864f]',
                    )}
                  >
                    {h.state === 'ok' ? <Check className="h-4 w-4" /> : h.state === 'warn' ? <AlertTriangle className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#181e25]">{h.label}</p>
                    <p className="text-sm text-[#181e25]/65">{h.note ?? h.detail}</p>
                  </div>
                </div>
                {h.state === 'warn' && h.fix && (
                  <button
                    type="button"
                    onClick={() => sendHealthFix(h)}
                    disabled={!launched}
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#23864f] px-3 text-sm font-semibold text-white hover:bg-[#1c6d41] disabled:cursor-not-allowed disabled:opacity-50 sm:ml-4"
                  >
                    {h.fix === 'you' ? 'Review drafted replies' : 'Send to our team'}
                  </button>
                )}
                {h.state === 'fixing' && (
                  <Chip tone="purple" className="self-start sm:self-center">
                    In progress
                  </Chip>
                )}
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      {tab === 'sync' && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <SectionCard title="Your listing details" eyebrow="Sample Practice Info">
            <p className="mb-3 text-sm text-[#181e25]/70">
              In the live version these come from Practice Info. Change one here to see what happens everywhere it is published.
            </p>
            <div className="space-y-3">
              {IDENTITY_FIELDS.map((f) => (
                <label key={f.key} className="block">
                  <span className="text-xs font-semibold text-[#181e25]/70">{f.label}</span>
                  <Input
                    value={draft[f.key] ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
                    className="mt-1 min-h-[44px] bg-white"
                  />
                </label>
              ))}
            </div>
            <p className="mt-3 text-xs text-[#181e25]/60">
              Your visit mode and address visibility are set in the Go live step. Your primary address never rotates; only service areas do.
            </p>
          </SectionCard>
          <SectionCard
            title="Sync everywhere"
            eyebrow={state.lastSynced && ready ? `Last synced ${shortDateTime(state.lastSynced)}` : undefined}
            coach="lc-sync"
          >
            {changes.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-4 text-sm text-[#181e25]/70">
                <p className="font-semibold text-[#181e25]">Everything matches.</p>
                <p className="mt-1">The exact line we publish:</p>
                <p className="mt-2 break-words rounded-lg bg-white p-3 font-mono text-xs text-[#181e25] ring-1 ring-black/5">{nap.line}</p>
              </div>
            ) : (
              <div className="space-y-4">
                <ul className="space-y-2">
                  {changes.map((c) => (
                    <li key={c.label} className="rounded-xl bg-amber-50 p-3 text-sm">
                      <p className="font-semibold text-amber-900">{c.label} changed</p>
                      <p className="mt-1 break-words text-amber-900/80">
                        <span className="line-through">{c.from || '(empty)'}</span> <ArrowRight className="inline h-3.5 w-3.5" aria-hidden="true" />{' '}
                        {c.to || '(empty)'}
                      </p>
                    </li>
                  ))}
                </ul>
                <div>
                  <p className="text-sm font-semibold text-[#181e25]">{launched ? 'We will update' : 'Nothing is live yet. When you go live these get the new details'}</p>
                  <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {syncTargets(draftFacts).map((t) => (
                      <li key={t} className="flex items-start gap-2 text-sm text-[#181e25]/75">
                        <Link2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#23864f]" aria-hidden="true" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="rounded-xl bg-slate-50 p-3 text-xs text-[#181e25]/70">
                  Approved posts that mention the old details go back to your review queue, so nothing goes out with a wrong phone number.
                </p>
                {emptyRequired.length > 0 && (
                  <p className="text-sm font-semibold text-red-700">{emptyRequired.join(', ')} cannot be empty. Every listing needs it.</p>
                )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={syncEverywhere}
                    disabled={emptyRequired.length > 0}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#23864f] px-4 text-sm font-semibold text-white hover:bg-[#1c6d41] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    Sync everywhere
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft(identityDraft(facts))}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-semibold text-[#181e25]/70 hover:bg-slate-100"
                  >
                    Undo changes
                  </button>
                </div>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {launched && (openTeamTasks > 0 || !!state.pause?.resumeAt) && (
        <DemoControls>
          {ready && state.pause?.resumeAt && (
            <DemoButton onClick={skipToResume}>
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
              Skip to {dayDate(state.pause.resumeAt)} (pause ends)
            </DemoButton>
          )}
          {(state.plan?.team ?? [])
            .filter((t) => state.status[t.checkId] !== 'done')
            .map((t) => (
              <DemoButton key={t.checkId} onClick={() => setStatus(t.checkId, 'done')}>
                <Users className="h-4 w-4" aria-hidden="true" />
                Team finishes: {t.title}
              </DemoButton>
            ))}
        </DemoControls>
      )}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-16 sm:px-6">
      <CoachTour tourId="launch-go-live-guide" />
      <ToolHeader
        title="Go Live"
        description="Everything that has to be true before patients can find and book you, done in one step and kept true every week."
        icon={Rocket}
        tourId="launch-center"
      />
      <PreviewBanner viewAs={viewAs} onViewAs={setViewAs} onReset={reset} />
      {viewAs === 'pro' ? <LockedPreview featureKey="launch">{content}</LockedPreview> : content}

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="right"
          className="w-full overflow-y-auto bg-white sm:max-w-lg"
          onInteractOutside={(e) => {
            if ((e.target as HTMLElement)?.closest?.('[data-coach-tour-root]')) e.preventDefault();
          }}
        >
          <SheetHeader className="pr-8 text-left">
            <SheetTitle className="text-xl font-bold text-[#181e25]">Go live</SheetTitle>
            <SheetDescription className="text-sm text-[#181e25]/70">
              Check these details once. We publish exactly this line everywhere, so it has to be right.
            </SheetDescription>
          </SheetHeader>

          <div className="mt-5 space-y-5 pb-6">
            <div data-coach="lc-nap" className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">What we publish</p>
              <dl className="mt-2 space-y-1.5 text-sm">
                <div className="flex gap-2">
                  <dt className="w-20 shrink-0 text-[#181e25]/60">Name</dt>
                  <dd className="min-w-0 font-semibold text-[#181e25]">{nap.name}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-20 shrink-0 text-[#181e25]/60">Address</dt>
                  <dd className="min-w-0 text-[#181e25]">
                    {nap.addressLine ?? (
                      <span className="inline-flex items-center gap-1.5 text-[#181e25]/75">
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        Not shown. {nap.hiddenReason}
                      </span>
                    )}
                  </dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-20 shrink-0 text-[#181e25]/60">Phone</dt>
                  <dd className="text-[#181e25]" suppressHydrationWarning>
                    {nap.phone}
                  </dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-20 shrink-0 text-[#181e25]/60">Website</dt>
                  <dd className="min-w-0 break-words text-[#181e25]">{nap.website}</dd>
                </div>
              </dl>
              <p className="mt-3 break-words rounded-lg bg-white p-2.5 font-mono text-xs text-[#181e25] ring-1 ring-black/5">{nap.line}</p>
            </div>

            <div data-coach="lc-visit-mode" className="space-y-3">
              <p className="text-sm font-semibold text-[#181e25]">How do patients see you?</p>
              <Segmented<VisitMode>
                label="Visit mode"
                value={facts.visitMode}
                onChange={(v) => changeFacts({ visitMode: v })}
                options={VISIT_OPTIONS}
                className="sm:w-full"
              />
              <label className={cn('flex min-h-[44px] items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2', facts.visitMode === 'telehealth' && 'opacity-50')}>
                <span className="text-sm text-[#181e25]">
                  <span className="font-semibold">Hide my street address</span>
                  <span className="block text-xs text-[#181e25]/65">For home offices. Google still needs it to verify you, but will not show it.</span>
                </span>
                <Switch
                  checked={facts.hideAddress}
                  disabled={facts.visitMode === 'telehealth'}
                  onCheckedChange={(v) => changeFacts({ hideAddress: v })}
                  aria-label="Hide my street address"
                />
              </label>
            </div>

            <div>
              <p className="text-sm font-semibold text-[#181e25]">
                Where it goes · {liveDirs.length} of {dirs.length}
              </p>
              <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {dirs.map((d) => (
                  <li
                    key={d.slug}
                    className={cn('flex items-start gap-2 rounded-lg px-2.5 py-2 text-sm', d.skipped ? 'bg-slate-50 text-[#181e25]/50' : 'bg-[#e3f4ea]/60 text-[#181e25]')}
                  >
                    {d.skipped ? (
                      <MinusCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" aria-hidden="true" />
                    )}
                    <span>
                      {d.name}
                      {d.skipped && <span className="block text-xs">Skipped: needs a public address</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {preview && (
              <div className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
                <p className="text-sm font-semibold text-[#181e25]">What happens when you press Go live</p>
                <ul className="mt-2 space-y-1.5 text-sm text-[#181e25]/75">
                  <li className="flex gap-2">
                    <Wand2 className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" aria-hidden="true" />
                    The app finishes {preview.app.length} items in a few minutes.
                  </li>
                  <li className="flex gap-2">
                    <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" aria-hidden="true" />
                    Our team starts {preview.team.length} tasks, each with a date you can see.
                  </li>
                  <li className="flex gap-2">
                    <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" aria-hidden="true" />
                    {preview.you.length} small things stay on your list. None of them block launch.
                  </li>
                </ul>
              </div>
            )}

            {missing.length > 0 && (
              <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-800">
                <p className="font-semibold">Add these first: {missing.join(', ')}</p>
                <p className="mt-1">Every listing needs them. This is the only thing that can stop you going live.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSheetOpen(false);
                    setTab('sync');
                  }}
                  className="mt-2 inline-flex min-h-[44px] items-center font-semibold underline"
                >
                  Open your details
                </button>
              </div>
            )}

            <label data-coach="lc-confirm" className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl bg-[#e3f4ea] p-3">
              <Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(v === true)} className="mt-0.5" aria-label="Confirm details" />
              <span className="text-sm text-[#14362a]">These details are correct. Publish them everywhere listed above.</span>
            </label>

            <button
              type="button"
              data-coach="lc-submit"
              onClick={goLive}
              disabled={missing.length > 0 || !confirmed}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#23864f] px-5 text-base font-bold text-white hover:bg-[#1c6d41] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Rocket className="h-5 w-5" aria-hidden="true" />
              Go live
            </button>
            <p className="flex items-start gap-2 text-xs text-[#181e25]/60">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Preview: nothing is published. In the live version, anything that rewrites words on your site still waits for your approval.
            </p>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={pauseOpen} onOpenChange={setPauseOpen}>
        <SheetContent
          side="right"
          className="w-full overflow-y-auto bg-white sm:max-w-lg"
          onInteractOutside={(e) => {
            if ((e.target as HTMLElement)?.closest?.('[data-coach-tour-root]')) e.preventDefault();
          }}
        >
          <SheetHeader className="pr-8 text-left">
            <SheetTitle className="flex items-center gap-2 text-xl font-bold text-[#181e25]">
              <CirclePause className="h-5 w-5 text-[#23864f]" aria-hidden="true" />
              {state.pause ? 'Change your pause' : 'Pause'}
            </SheetTitle>
            <SheetDescription className="text-sm text-[#181e25]/70">
              Take a break without losing anything. Your listings, reviews and rankings stay, and coming back takes one click.
            </SheetDescription>
          </SheetHeader>

          <div className="mt-5 space-y-6 pb-6">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-[#181e25]">What kind of pause?</p>
              {PAUSE_MODES.map((m) => {
                const Icon = m.id === 'closed' ? DoorClosed : UserX;
                const on = pauseMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPauseMode(m.id)}
                    className={cn(
                      'flex w-full items-start gap-3 rounded-2xl p-4 text-left transition',
                      on ? 'bg-[#e3f4ea] ring-2 ring-[#23864f]' : 'bg-white ring-1 ring-black/10 hover:bg-slate-50',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                        on ? 'bg-[#23864f] text-white' : 'bg-[#e3f4ea] text-[#23864f]',
                      )}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#181e25]">{m.title}</span>
                        {m.recommended && <Chip tone="purple">Recommended</Chip>}
                      </span>
                      <span className="mt-0.5 block text-xs font-semibold text-[#1c6d41]">{m.best}</span>
                      <span className="mt-1 block text-sm text-[#181e25]/70">{m.detail}</span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full',
                        on ? 'bg-[#23864f] text-white' : 'ring-2 ring-inset ring-black/20',
                      )}
                    >
                      {on && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold text-[#181e25]">For how long?</p>
              <div className="grid grid-cols-2 gap-2">
                {PAUSE_LENGTHS.map((l) => {
                  const on = pauseLength === l.value;
                  return (
                    <button
                      key={l.value}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setPauseLength(l.value)}
                      className={cn(
                        'inline-flex min-h-[44px] items-center justify-center rounded-xl px-3 text-sm font-semibold transition',
                        on ? 'bg-[#23864f] text-white shadow-sm' : 'bg-slate-100 text-[#181e25]/75 hover:bg-slate-200 hover:text-[#181e25]',
                      )}
                    >
                      {l.label}
                    </button>
                  );
                })}
              </div>
              {pauseLength === 'date' && (
                <label className="block pt-1">
                  <span className="text-sm font-medium text-[#181e25]">Back on</span>
                  <Input
                    type="date"
                    value={pauseYmd}
                    min={pauseBounds.min}
                    max={pauseBounds.max}
                    onChange={(e) => setPauseYmd(e.target.value)}
                    aria-invalid={!!pauseErr}
                    className="mt-1 min-h-[44px]"
                  />
                </label>
              )}
              {pauseErr ? (
                <p role="alert" className="flex items-start gap-2 text-sm text-red-700">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {pauseErr}
                </p>
              ) : (
                <p className="flex items-start gap-2 text-sm text-[#181e25]/70">
                  <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" aria-hidden="true" />
                  {pauseResumeAt
                    ? `Booking turns back on automatically on ${dayDate(pauseResumeAt)} at 8:00 AM.`
                    : 'You stay paused until you press Resume.'}
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
              <p className="text-sm font-semibold text-[#181e25]">What changes</p>
              <ul className="mt-2 space-y-2 text-sm text-[#181e25]/75">
                {effects.changes.map((c) => (
                  <li key={c.where} className="flex gap-2">
                    <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" aria-hidden="true" />
                    <span>
                      <span className="font-semibold text-[#181e25]">{c.where}.</span> {c.what}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm font-semibold text-[#181e25]">What stays</p>
              <ul className="mt-2 space-y-2 text-sm text-[#181e25]/75">
                {effects.kept.map((k) => (
                  <li key={k} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    {k}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">What patients see on your website</p>
              <div className="mt-2 rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200">
                <p className="font-semibold text-amber-950">{notice.title}</p>
                <p className="mt-1 text-sm text-amber-900">{notice.body}</p>
                <p className="mt-2 text-sm font-semibold text-amber-950">{notice.crisis}</p>
              </div>
            </div>

            {openTeamTasks > 0 && (
              <p className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-sm text-[#181e25]/75">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" aria-hidden="true" />
                Our team still finishes your {openTeamTasks} open launch {openTeamTasks === 1 ? 'task' : 'tasks'}, using the paused status, so
                you come back fully set up.
              </p>
            )}

            <div className="space-y-2">
              <button
                type="button"
                data-coach="lc-pause-submit"
                onClick={savePause}
                disabled={!!pauseErr}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#23864f] px-5 text-base font-bold text-white hover:bg-[#1c6d41] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <CirclePause className="h-5 w-5" aria-hidden="true" />
                {state.pause ? 'Save changes' : pauseMode === 'closed' ? 'Mark temporarily closed' : 'Pause new patients'}
              </button>
              <button
                type="button"
                onClick={() => setPauseOpen(false)}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl px-4 text-sm font-semibold text-[#181e25]/70 hover:bg-slate-100"
              >
                {state.pause ? 'Keep my current pause' : 'Stay live'}
              </button>
            </div>
            <p className="flex items-start gap-2 text-xs text-[#181e25]/60">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Preview: nothing changes on your website, Google or directories. Pausing never deletes a listing, because a deleted Google
              profile loses its reviews and has to be verified again.
            </p>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ---------------------------------------------------------------------------

function CheckRow({
  check,
  status,
  depStatus,
  launched,
  dueIso,
  ready,
  onFix,
  onMarkDone,
  onConfirmNap,
}: {
  check: LaunchCheckDef;
  status: CheckStatus;
  depStatus?: CheckStatus;
  launched: boolean;
  dueIso?: string;
  ready: boolean;
  onFix: () => void;
  onMarkDone: () => void;
  onConfirmNap: () => void;
}) {
  const chip = STATUS_CHIP[status];
  const blocked = !!check.dependsOn && depStatus !== 'done';
  let action: React.ReactNode = null;

  if (status === 'fix_for_me') {
    action = (
      <button
        type="button"
        onClick={onFix}
        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#23864f] px-3 text-sm font-semibold text-white hover:bg-[#1c6d41]"
      >
        <Wand2 className="h-4 w-4" aria-hidden="true" />
        Fix it for me
      </button>
    );
  } else if (status === 'awaiting_approval') {
    action = (
      <Link
        href="/content-studio"
        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-[#23864f] ring-1 ring-[#23864f]/30 hover:bg-[#e3f4ea]"
      >
        Review draft
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    );
  } else if (status === 'needs_you') {
    if (check.id === 'nap') {
      action = (
        <button
          type="button"
          onClick={onConfirmNap}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-3 text-sm font-semibold text-[#23864f] ring-1 ring-[#23864f]/30 hover:bg-[#e3f4ea]"
        >
          Confirm in Go live
        </button>
      );
    } else if (check.id === 'practice-info') {
      action = (
        <Link
          href="/practice-info"
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-3 text-sm font-semibold text-[#23864f] ring-1 ring-[#23864f]/30 hover:bg-[#e3f4ea]"
        >
          Open Practice Info
        </Link>
      );
    } else {
      action = (
        <button
          type="button"
          onClick={onMarkDone}
          disabled={blocked}
          title={blocked ? `After "${CHECK_BY_ID[check.dependsOn!].title}"` : undefined}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-3 text-sm font-semibold text-[#23864f] ring-1 ring-[#23864f]/30 hover:bg-[#e3f4ea] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {check.youAction ?? 'Do it'} · mark done
        </button>
      );
    }
  }

  let sub: string | null = null;
  if (status === 'team') sub = launched && dueIso && ready ? `Our team · by ${shortDate(dueIso)}` : `Starts after Go live · about ${check.teamDays ?? 3} business days`;
  if (status === 'needs_you' && blocked) sub = `Unlocks after "${CHECK_BY_ID[check.dependsOn!].title}"`;

  return (
    <li className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span
          className={cn(
            'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
            status === 'done' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-[#181e25]/50',
          )}
        >
          {status === 'done' ? (
            <Check className="h-4 w-4" aria-hidden="true" />
          ) : status === 'working' ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#23864f]" aria-hidden="true" />
          ) : status === 'team' ? (
            <Users className="h-4 w-4" aria-hidden="true" />
          ) : status === 'needs_you' ? (
            <UserRound className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Clock className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className={cn('text-sm font-semibold', status === 'done' ? 'text-[#181e25]/70' : 'text-[#181e25]')}>{check.title}</p>
            <Chip tone={chip.tone}>{chip.label}</Chip>
          </div>
          <p className="mt-0.5 text-sm text-[#181e25]/65">{check.why}</p>
          {sub && <p className="mt-1 text-xs font-semibold text-[#1c6d41]">{sub}</p>}
        </div>
      </div>
      {action && <div className="shrink-0 sm:ml-4">{action}</div>}
    </li>
  );
}

function TracksBoard({
  plan,
  status,
  onMarkDone,
  onOpenPracticeInfo,
}: {
  plan: LaunchPlan;
  status: Record<string, CheckStatus>;
  onMarkDone: (id: string) => void;
  onOpenPracticeInfo: () => void;
}) {
  const columns = [
    { key: 'app', title: 'The app', sub: 'Minutes', icon: Wand2, items: plan.app },
    { key: 'team', title: 'Our team', sub: 'Dates you can see', icon: Users, items: plan.team },
    { key: 'you', title: 'You', sub: 'Nothing here blocks launch', icon: UserRound, items: plan.you },
  ] as const;

  return (
    <div className="grid gap-4 md:grid-cols-3" data-coach="lc-tracks">
      {columns.map((col) => (
        <SectionCard key={col.key} title={col.title} eyebrow={col.sub}>
          {col.items.length === 0 ? (
            <p className="text-sm text-[#181e25]/60">Nothing left here.</p>
          ) : (
            <ul className="space-y-2">
              {col.items.map((it) => {
                const s = status[it.checkId];
                const isCopy = CHECK_BY_ID[it.checkId]?.fixKind === 'copy';
                // The app's part of a copy fix is done once the draft reaches the queue.
                const done = s === 'done' || (col.key === 'app' && isCopy && s === 'awaiting_approval');
                const working = s === 'working';
                return (
                  <li key={`${col.key}-${it.checkId}`} className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-2.5">
                    <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md', done ? 'bg-emerald-100 text-emerald-700' : 'bg-white text-[#181e25]/40')}>
                      {done ? <Check className="h-3.5 w-3.5" /> : working ? <Loader2 className="h-3.5 w-3.5 animate-spin text-[#23864f]" /> : <Clock className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={cn('text-sm font-semibold', done ? 'text-[#181e25]/55 line-through' : 'text-[#181e25]')}>{it.title}</p>
                      <p className="text-xs text-[#181e25]/60">
                        {done ? 'Done' : it.dueIso ? `By ${shortDate(it.dueIso)} · ${it.detail}` : it.detail}
                      </p>
                      {col.key === 'you' && !done && (
                        isCopy ? (
                          <Link href="/content-studio" className="mt-1 inline-flex min-h-[36px] items-center text-xs font-semibold text-[#23864f] hover:text-[#1c6d41]">
                            Open review queue
                          </Link>
                        ) : it.checkId === 'practice-info' ? (
                          <button type="button" onClick={onOpenPracticeInfo} className="mt-1 inline-flex min-h-[36px] items-center text-xs font-semibold text-[#23864f]">
                            Open details
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onMarkDone(it.checkId)}
                            disabled={!!CHECK_BY_ID[it.checkId]?.dependsOn && status[CHECK_BY_ID[it.checkId].dependsOn!] !== 'done'}
                            className="mt-1 inline-flex min-h-[36px] items-center text-xs font-semibold text-[#23864f] hover:text-[#1c6d41] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Mark done
                          </button>
                        )
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      ))}
    </div>
  );
}
