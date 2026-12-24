'use client';

// Smart Rotation (Advanced tier) — UI preview with sample data.
// Lives as a tab inside Directory Listings. Nothing here edits a real listing:
// state is kept in localStorage and the "team" steps are simulated with the
// preview controls at the bottom.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  Shuffle,
  MapPin,
  Monitor,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Link2,
  Lock,
  Pause,
  Play,
  Settings2,
  ShieldCheck,
  Undo2,
  FastForward,
  Users,
  Pencil,
  Anchor,
  FlaskConical,
  TrendingUp,
  Info,
  Sparkles,
  Loader2,
  Copy,
  Radio,
  PlusCircle,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Chip,
  DemoButton,
  DemoControls,
  SectionCard,
  loadFacts,
  type Tone,
} from '@/components/advanced/preview-kit';
import { PREVIEW_EVENT, STORE_KEYS, loadJson, saveJson } from '@/lib/advanced/store';
import {
  SAMPLE_PRACTICE,
  US_STATES,
  addBusinessDays,
  addDays,
  daysBetween,
  shortDate,
  type PracticeFacts,
  type VisitMode,
} from '@/lib/advanced/mock-data';
import {
  IN_PERSON_RADIUS_MI,
  MAX_EXTRA_DIRECTORIES,
  MIN_CLICKS,
  OUTCOME_LABEL,
  ROTATION_DIRECTORIES,
  SAMPLE_CANDIDATES,
  SCENARIOS,
  ZIP_STATUS_META,
  applyDecision,
  decideBaseline,
  decideCycle,
  eligiblePool,
  initialStatuses,
  isLicensed,
  shortlistNextCandidates,
  scenarioMetrics,
  tooFar,
  trackedLink,
  type ZipCandidate,
  type Confidence,
  type CycleRecord,
  type Decision,
  type Metrics,
  type RotationSettings,
  type Scenario,
  type ZipStatus,
} from '@/lib/advanced/rotation';

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

type Phase = 'pending_team' | 'running' | 'ended' | 'paused';

interface HistoryRow extends CycleRecord {
  skipped?: boolean;
  extended?: boolean;
  auto?: boolean;
}

interface Snapshot {
  statuses: Record<string, ZipStatus>;
  cycle: number;
  anchorZip: string;
  testZip: string;
  liveAt: string | null;
  cycleLen: number;
  extended: boolean;
  history: HistoryRow[];
  clock: string;
}

interface RotState {
  v: 1;
  setupDone: boolean;
  settings: RotationSettings;
  statuses: Record<string, ZipStatus>;
  cycle: number;
  anchorZip: string;
  testZip: string;
  phase: Phase;
  clock: string; // simulated "today"
  requestedAt: string;
  dueBy: string;
  teamTask: string;
  liveAt: string | null;
  cycleLen: number;
  extended: boolean;
  scenario: Scenario;
  history: HistoryRow[];
  undo: Snapshot | null; // set right after an automatic change, until the team makes the edit
  undone: boolean; // an automatic change was undone, so the decision waits for you
  pausedDay: number | null;
  /** Phase 3 AI tie-breaker result for the current shortlist (key = cycle:anchor:test:shortlist). */
  aiPick?: { key: string; pick: string; enginePick: string; summary: string; ranking: { zip: string; why: string }[] } | null;
  /** Live mode: real tracked-link clicks + logged inquiries drive the cycle; the clock is real time. */
  live?: boolean;
}

interface LiveData {
  metrics: { anchor: Metrics; test: Metrics; dayInCycle: number } | null;
  inquiries: { id: string; zip: string; slot: string; note: string | null; createdAt: string }[];
  listingSlug: string | null;
}

interface TrendNudge {
  key: string;
  headline: string;
  nudge: string;
  action: string;
  leaning: 'promote' | 'retire' | 'similar' | 'thin';
  facts: { dayInCycle: number; anchor: { clicks: number; inquiries: number; projectedClicks: number; daysSinceLastClick: number | null }; test: { clicks: number; inquiries: number; projectedClicks: number; daysSinceLastClick: number | null } };
}

const LEANING_META: Record<TrendNudge['leaning'], { label: string; tone: Tone }> = {
  promote: { label: 'Test area ahead', tone: 'green' },
  retire: { label: 'Test area behind', tone: 'amber' },
  similar: { label: 'About even', tone: 'blue' },
  thin: { label: 'Still collecting data', tone: 'gray' },
};

function defaultSettings(visitMode: VisitMode): RotationSettings {
  return {
    visitMode,
    directories: ROTATION_DIRECTORIES.map((d) => ({ ...d })),
    cadenceDays: 60,
    mode: 'suggest',
  };
}

function freshState(facts: PracticeFacts, now: string): RotState {
  return {
    v: 1,
    setupDone: false,
    settings: defaultSettings(facts.visitMode),
    statuses: initialStatuses(SAMPLE_CANDIDATES, facts.licenseStates),
    cycle: 1,
    anchorZip: facts.zip || '92103',
    testZip: '92104',
    phase: 'pending_team',
    clock: now,
    requestedAt: now,
    dueBy: addBusinessDays(now, 2),
    teamTask: '',
    liveAt: null,
    cycleLen: 60,
    extended: false,
    scenario: 'test_wins',
    history: [],
    undo: null,
    undone: false,
    pausedDay: null,
  };
}

// Licensed states can change in Practice Info; keep statuses in line with them.
function reconcileLicenses(statuses: Record<string, ZipStatus>, licenseStates: string[]) {
  const next = { ...statuses };
  for (const c of SAMPLE_CANDIDATES) {
    const licensed = isLicensed(c, licenseStates);
    if (!next[c.zip]) next[c.zip] = licensed ? 'candidate' : 'not_licensed';
    else if (!licensed && next[c.zip] !== 'anchor' && next[c.zip] !== 'testing') next[c.zip] = 'not_licensed';
    else if (licensed && next[c.zip] === 'not_licensed') next[c.zip] = 'candidate';
  }
  return next;
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .split('-')
    .slice(0, 2)
    .join('-');
}

function scaleMetrics(m: Metrics, fraction: number): Metrics {
  const f = Math.max(0, Math.min(1, fraction));
  return {
    views: Math.round(m.views * f),
    clicks: Math.round(m.clicks * f),
    inquiries: Math.round(m.inquiries * f),
    days: Math.round(m.days * f),
  };
}

// Demo metrics for the whole current cycle. An extended cycle keeps collecting,
// so its totals grow with the extra 30 days.
function cycleMetrics(s: Pick<RotState, 'scenario' | 'cycleLen' | 'extended'>): { anchor: Metrics; test: Metrics } {
  const base = scenarioMetrics(s.scenario, s.cycleLen);
  if (!s.extended) return base;
  const f = s.cycleLen / Math.max(1, s.cycleLen - 30);
  const grow = (m: Metrics): Metrics => ({
    views: Math.round(m.views * f),
    clicks: Math.round(m.clicks * f),
    inquiries: Math.round(m.inquiries * f),
    days: s.cycleLen,
  });
  return { anchor: grow(base.anchor), test: grow(base.test) };
}

const CONFIDENCE_META: Record<Confidence, { label: string; tone: Tone; line: string }> = {
  low: {
    label: 'Low confidence',
    tone: 'amber',
    line: `Fewer than ${MIN_CLICKS} clicks per area or under 5 inquiries in total. Treat this as a hint, not proof.`,
  },
  medium: { label: 'Medium confidence', tone: 'blue', line: 'Enough clicks on both areas and 5 to 9 inquiries in total.' },
  high: { label: 'High confidence', tone: 'green', line: 'Enough clicks on both areas and 10 or more inquiries in total.' },
};

const VISIT_OPTIONS: { value: VisitMode; title: string; line: string; icon: typeof Monitor }[] = [
  {
    value: 'telehealth',
    title: 'Telehealth only',
    line: 'Any ZIP in the states where you are licensed can be tested.',
    icon: Monitor,
  },
  {
    value: 'office',
    title: 'In person only',
    line: `Only ZIPs within about ${IN_PERSON_RADIUS_MI} miles of your office, so patients can actually come in.`,
    icon: Building2,
  },
  {
    value: 'both',
    title: 'In person and telehealth',
    line: 'Nearby ZIPs for office visits, plus the rest of your licensed states for telehealth.',
    icon: MapPin,
  },
];

const CADENCES: { value: 30 | 60 | 90; label: string; line: string }[] = [
  { value: 30, label: 'Every 30 days', line: 'Fastest. Best if you already get steady profile views.' },
  { value: 60, label: 'Every 60 days', line: 'Recommended. Enough time for most listings to collect clicks.' },
  { value: 90, label: 'Every 90 days', line: 'Slowest. For quieter areas or smaller listings.' },
];

/** ZIP plan shows this many rows before "Show more". */
const ZIP_PAGE_SIZE = 10;
const SCORE_KEYS = ['demandScore', 'competitionScore', 'reachabilityScore', 'payScore', 'sizeScore'] as const;
const SCORE_LABELS: Record<(typeof SCORE_KEYS)[number], string> = {
  demandScore: 'Need', competitionScore: 'Competition', reachabilityScore: 'Reach', payScore: 'Pay', sizeScore: 'Size',
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function SmartRotationClient() {
  const [ready, setReady] = useState(false);
  const [facts, setFacts] = useState<PracticeFacts>(SAMPLE_PRACTICE);
  const [state, setState] = useState<RotState | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [zipLimit, setZipLimit] = useState(ZIP_PAGE_SIZE);
  const [openZips, setOpenZips] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState<RotationSettings>(defaultSettings(SAMPLE_PRACTICE.visitMode));
  // Real ZIP candidate pool from the Gap Finder database (need vs. supply). Falls back to
  // the built-in sample pool if the lookup fails or no licensed states are set yet.
  const [candidates, setCandidates] = useState<ZipCandidate[]>(SAMPLE_CANDIDATES);
  const [candSource, setCandSource] = useState<'gap-finder' | 'sample'>('sample');
  // AI layer (Phases 1–2): explanations and localized copy, grounded on the engine's numbers only.
  const [aiExplain, setAiExplain] = useState<{ key: string; anchor: string; test: string; expectation: string; decision?: string } | null>(null);
  const [aiCopy, setAiCopy] = useState<{ key: string; serviceAreaLine: string; directoryBlurb: string; adBlurb: string } | null>(null);
  const [aiBusy, setAiBusy] = useState<'explain' | 'copy' | 'rank' | null>(null);
  // Live mode (server-persisted program + real tracked-link metrics) and the Phase 4 trend nudge.
  const [liveData, setLiveData] = useState<LiveData>({ metrics: null, inquiries: [], listingSlug: null });
  const [serverOk, setServerOk] = useState<boolean | null>(null);
  const [trend, setTrend] = useState<TrendNudge | null>(null);
  const [trendBusy, setTrendBusy] = useState(false);
  const [inqBusy, setInqBusy] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persist = useCallback(async (next: RotState, live?: boolean) => {
    try {
      const res = await fetch('/api/smart-rotation/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ state: next, ...(live === undefined ? {} : { live }) }) });
      setServerOk(res.ok);
    } catch { setServerOk(false); }
  }, []);

  const fetchLive = useCallback(async () => {
    try {
      const res = await fetch('/api/smart-rotation/state', { cache: 'no-store' });
      if (!res.ok) { setServerOk(false); return null; }
      const data = await res.json();
      setServerOk(true);
      setLiveData({ metrics: data.metrics ?? null, inquiries: Array.isArray(data.inquiries) ? data.inquiries : [], listingSlug: data.listingSlug ?? null });
      return data as { state: RotState | null; live: boolean };
    } catch { setServerOk(false); return null; }
  }, []);

  const reload = useCallback(() => {
    const f = loadFacts();
    const now = new Date().toISOString();
    const saved = loadJson<RotState>(STORE_KEYS.rotation);
    const base = saved && saved.v === 1 ? { ...freshState(f, now), ...saved } : freshState(f, now);
    const next = { ...base, statuses: reconcileLicenses(base.statuses, f.licenseStates) };
    setFacts(f);
    setState(next);
    setDraft(next.settings);
    setWizardOpen(!next.setupDone);
    setStep(0);
    saveJson(STORE_KEYS.rotation, next);
    setReady(true);
    // The server copy wins when it exists (same program on every device). A live program always runs on real time.
    void fetchLive().then((data) => {
      if (!data?.state || data.state.v !== 1) return;
      const srv: RotState = { ...freshState(f, now), ...data.state, live: data.live };
      const merged = { ...srv, statuses: reconcileLicenses(srv.statuses, f.licenseStates), clock: data.live ? now : srv.clock };
      setState(merged);
      setDraft(merged.settings);
      setWizardOpen(!merged.setupDone);
      saveJson(STORE_KEYS.rotation, merged);
    });
  }, [fetchLive]);

  useEffect(() => {
    reload();
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === STORE_KEYS.facts || e.key === STORE_KEYS.rotation) reload();
    };
    const onPreview = () => {
      const f = loadFacts();
      setFacts(f);
      setState((prev) => (prev ? { ...prev, statuses: reconcileLicenses(prev.statuses, f.licenseStates) } : prev));
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(PREVIEW_EVENT, onPreview);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(PREVIEW_EVENT, onPreview);
    };
  }, [reload]);

  const update = useCallback((fn: (s: RotState) => RotState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      saveJson(STORE_KEYS.rotation, next);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => { void persist(next); }, 600);
      return next;
    });
  }, [persist]);

  // Live mode: real metrics replace the simulated ones everywhere the engine reads them.
  const metricsOf = useCallback(
    (s: RotState): { anchor: Metrics; test: Metrics } => (s.live && liveData.metrics ? { anchor: liveData.metrics.anchor, test: liveData.metrics.test } : cycleMetrics(s)),
    [liveData.metrics],
  );

  const slug = useMemo(() => slugify(facts.practiceName || 'practice'), [facts.practiceName]);
  const licenseNames = facts.licenseStates.map((s) => US_STATES[s] ?? s).join(', ');

  // ---- derived -----------------------------------------------------------
  const visitMode = state?.settings.visitMode ?? facts.visitMode;

  // Pull real best-ZIP candidates from the Gap Finder database whenever the office ZIP,
  // licensed states or visit mode change. Keeps the sample pool as a safe fallback.
  const licenseKey = facts.licenseStates.join(',');
  useEffect(() => {
    if (!facts.licenseStates.length) { setCandidates(SAMPLE_CANDIDATES); setCandSource('sample'); return; }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/smart-rotation/candidates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            zip: facts.zip,
            licensedStates: facts.licenseStates,
            visitMode,
            activeZips: state ? [state.anchorZip, state.testZip].filter(Boolean) : [],
            specialties: facts.specialties ?? [],
            insuranceNetworks: facts.insurances ?? [],
          }),
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        if (cancelled) return;
        if (Array.isArray(data?.candidates) && data.candidates.length > 0) {
          setCandidates(data.candidates as ZipCandidate[]);
          setCandSource('gap-finder');
        } else {
          setCandidates(SAMPLE_CANDIDATES);
          setCandSource('sample');
        }
      } catch {
        if (!cancelled) { setCandidates(SAMPLE_CANDIDATES); setCandSource('sample'); }
      }
    })();
    return () => { cancelled = true; };
  }, [facts.zip, licenseKey, visitMode]);

  const pool = useMemo(() => eligiblePool(candidates, visitMode), [candidates, visitMode]);
  const hiddenFar = candidates.filter((c) => tooFar(c, visitMode) && isLicensed(c, facts.licenseStates));
  const byZip = useMemo(() => Object.fromEntries(candidates.map((c) => [c.zip, c])), [candidates]);

  const simDays = state?.liveAt ? Math.max(0, daysBetween(state.liveAt, state.clock)) : 0;
  const dayInCycle = state ? Math.min(simDays, state.cycleLen) : 0;
  const isLive = !!state?.live;
  const fullMetrics = state ? metricsOf(state) : null;
  const liveMetrics =
    state && fullMetrics
      ? isLive
        ? fullMetrics
        : {
            anchor: scaleMetrics(fullMetrics.anchor, dayInCycle / state.cycleLen),
            test: scaleMetrics(fullMetrics.test, dayInCycle / state.cycleLen),
          }
      : null;

  // Phase 3: the engine builds the top-5 shortlist; the AI may only reorder it. Anything else → engine pick.
  const shortlistFor = useCallback(
    (s: RotState) => shortlistNextCandidates(pool, s.statuses, facts.licenseStates, [s.anchorZip, s.testZip]),
    [pool, facts.licenseStates],
  );
  const shortlistKey = (s: RotState, list: ZipCandidate[]) => `${s.cycle}:${s.anchorZip}:${s.testZip}:${list.map((c) => c.zip).join(',')}`;
  const nextZipFor = useCallback(
    (s: RotState): string | null => {
      const list = shortlistFor(s);
      const engine = list[0]?.zip ?? null;
      const ai = s.settings.aiTieBreak && s.aiPick && s.aiPick.key === shortlistKey(s, list) ? s.aiPick.pick : null;
      return ai && list.some((c) => c.zip === ai) ? ai : engine;
    },
    [shortlistFor],
  );
  const shortlist = state ? shortlistFor(state) : [];
  const aiPickCurrent = state?.aiPick && state.aiPick.key === shortlistKey(state, shortlist) ? state.aiPick : null;

  const decision: Decision | null = useMemo(() => {
    if (!state || !fullMetrics) return null;
    if (state.phase !== 'ended') return null;
    const next = nextZipFor(state);
    return state.cycle === 1
      ? decideBaseline(state.anchorZip, state.testZip, fullMetrics.anchor, fullMetrics.test, next)
      : decideCycle(state.anchorZip, state.testZip, fullMetrics.anchor, fullMetrics.test, next, state.extended);
  }, [state, fullMetrics, nextZipFor]);

  const selectedDirs = (state?.settings.directories ?? []).filter((d) => d.selected);
  const extraDirs = selectedDirs.filter((d) => !d.required);

  // ---- AI (interprets, never decides) -------------------------------------
  const aiKey = state ? `${state.cycle}:${state.anchorZip}:${state.testZip}:${decision?.outcome ?? 'live'}` : '';
  const aiProfile = useCallback(() => ({
    zip: facts.zip,
    licensedStates: facts.licenseStates,
    visitMode,
    practiceName: facts.practiceName,
    specialties: facts.specialties,
    insurances: facts.insurances,
  }), [facts, visitMode]);
  const runAi = useCallback(async (action: 'explain' | 'copy' | 'rank') => {
    if (!state || candSource !== 'gap-finder') { toast.error('Add your office ZIP and licensed states first so the engine has real areas to explain.'); return; }
    const list = action === 'rank' ? shortlistFor(state) : [];
    if (action === 'rank' && list.length < 2) { toast.error('Fewer than two eligible areas left — the engine pick stands.'); return; }
    setAiBusy(action);
    try {
      const res = await fetch('/api/smart-rotation/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          ...aiProfile(),
          anchorZip: state.anchorZip,
          testZip: state.testZip,
          shortlist: list.map((c) => c.zip),
          triedSimilar: list.filter((c) => state.statuses[c.zip] === 'tried_similar').map((c) => c.zip),
          decision: action === 'explain' && decision && fullMetrics
            ? { outcome: decision.outcome, headline: decision.headline, reason: decision.reason, confidence: decision.confidence, cycle: state.cycle, anchor: fullMetrics.anchor, test: fullMetrics.test }
            : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
      if (action === 'explain') setAiExplain({ key: aiKey, ...data.explanation });
      else if (action === 'copy') setAiCopy({ key: aiKey, ...data.copy });
      else {
        const key = shortlistKey(state, list);
        update((s) => ({ ...s, aiPick: { key, pick: data.ranking.pick, enginePick: data.ranking.enginePick, summary: data.ranking.summary, ranking: data.ranking.ranking } }));
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not reach the AI right now.');
    } finally {
      setAiBusy(null);
    }
  }, [state, candSource, aiProfile, decision, fullMetrics, aiKey, shortlistFor, update]);
  const aiShortlistKey = state ? shortlistKey(state, shortlist) : '';
  const [rankTriedKey, setRankTriedKey] = useState('');
  useEffect(() => {
    if (!state || !state.settings.aiTieBreak || candSource !== 'gap-finder') return;
    if (state.phase !== 'running' && state.phase !== 'ended') return;
    if (aiPickCurrent || aiBusy || rankTriedKey === aiShortlistKey || shortlist.length < 2) return;
    setRankTriedKey(aiShortlistKey);
    void runAi('rank');
  }, [state, candSource, aiPickCurrent, aiBusy, rankTriedKey, aiShortlistKey, shortlist.length, runAi]);

  const copyText = async (text: string, what: string) => {
    try { await navigator.clipboard.writeText(text); toast.success(`${what} copied`); } catch { toast.error('Copy failed — select the text and copy it manually.'); }
  };

  // ---- actions -----------------------------------------------------------
  const applyTo = useCallback(
    (s: RotState, d: Decision, opts: { auto?: boolean; skipped?: boolean } = {}): RotState => {
      const m = metricsOf(s);
      const row: HistoryRow = {
        number: s.cycle,
        kind: s.cycle === 1 ? 'baseline' : 'test',
        anchorZip: s.anchorZip,
        testZip: s.testZip,
        liveAt: s.liveAt ?? s.clock,
        endedAt: s.clock,
        anchor: m.anchor,
        test: m.test,
        outcome: d.outcome,
        confidence: d.confidence,
        trackedLink: trackedLink(slug, s.cycle, s.testZip),
        skipped: opts.skipped,
        extended: s.extended,
        auto: opts.auto,
      };
      const snapshot: Snapshot = {
        statuses: s.statuses,
        cycle: s.cycle,
        anchorZip: s.anchorZip,
        testZip: s.testZip,
        liveAt: s.liveAt,
        cycleLen: s.cycleLen,
        extended: s.extended,
        history: s.history,
        clock: s.clock,
      };

      // You chose to keep both areas: log the cycle and start another one as is.
      if (opts.skipped) {
        return {
          ...s,
          history: [...s.history, row],
          cycle: s.cycle + 1,
          phase: 'running',
          liveAt: s.clock,
          cycleLen: s.settings.cadenceDays,
          extended: false,
          undo: null,
          undone: false,
        };
      }

      // Not enough data: same ZIPs, 30 more days, nothing changes on the listing.
      if (d.outcome === 'extend') {
        return {
          ...s,
          phase: 'running',
          cycleLen: s.cycleLen + 30,
          extended: true,
          undo: null,
          undone: false,
        };
      }

      const statuses = applyDecision(s.statuses, d, s.anchorZip, s.testZip, pool, facts.licenseStates);
      const newAnchor = d.newAnchor;
      const newTest = d.newTest ?? (d.outcome === 'promote' ? s.anchorZip : s.testZip);
      const dirNote = extraDirsOf(s).length
        ? ` Same change on ${extraDirsOf(s)
            .map((x) => x.name)
            .join(', ')} service areas.`
        : '';
      const task =
        d.outcome === 'promote' || (d.outcome === 'baseline' && newAnchor !== s.anchorZip)
          ? `Move ${newAnchor} to Area 1 and set Area 2 to ${newTest}, each with a new tracked booking link.${dirNote}`
          : `Swap Area 2 from ${s.testZip} to ${newTest} and give it a new tracked booking link. Area 1 stays ${newAnchor}.${dirNote}`;
      return {
        ...s,
        statuses,
        history: [...s.history, row],
        cycle: s.cycle + 1,
        anchorZip: newAnchor,
        testZip: newTest,
        phase: 'pending_team',
        requestedAt: s.clock,
        dueBy: addBusinessDays(s.clock, 2),
        teamTask: task,
        liveAt: null,
        cycleLen: s.settings.cadenceDays,
        extended: false,
        undo: opts.auto ? snapshot : null,
        undone: false,
      };
    },
    [pool, facts.licenseStates, slug],
  );

  const finishSetup = () => {
    if (!state) return;
    update((s) => {
      const isFirst = !s.setupDone;
      const dirs = draft.directories.filter((d) => d.selected && !d.required);
      const dirNote = dirs.length ? ` Also on ${dirs.map((d) => d.name).join(', ')}.` : '';
      return {
        ...s,
        setupDone: true,
        settings: draft,
        cycleLen: isFirst ? draft.cadenceDays : s.cycleLen,
        ...(isFirst
          ? {
              phase: 'pending_team' as Phase,
              requestedAt: s.clock,
              dueBy: addBusinessDays(s.clock, 2),
              teamTask: `Add tracked booking links to your current Psychology Today areas (${s.anchorZip} and ${s.testZip}). Your listing text and areas stay exactly as they are.${dirNote}`,
              liveAt: null,
            }
          : {}),
      };
    });
    setWizardOpen(false);
    toast.success(state.setupDone ? 'Setup updated (preview)' : 'Smart Rotation started (preview)', {
      description: state.setupDone
        ? 'Changes apply from the next cycle.'
        : 'Our team would now add tracked links. Nothing changes on your listing in the first cycle.',
    });
  };

  const teamMarksLive = () =>
    update((s) => ({ ...s, phase: 'running', liveAt: s.clock, undo: null, pausedDay: null }));

  const advance = (days: number | 'end') => {
    const s = state;
    if (!s || s.phase !== 'running' || !s.liveAt) return;
    const elapsed = Math.max(0, daysBetween(s.liveAt, s.clock));
    const target = days === 'end' ? s.cycleLen : Math.min(s.cycleLen, elapsed + days);
    const moved: RotState = { ...s, clock: addDays(s.liveAt, target) };
    if (target < s.cycleLen) {
      update(() => moved);
      return;
    }
    const ended: RotState = { ...moved, phase: 'ended' };
    if (s.settings.mode !== 'auto') {
      update(() => ended);
      return;
    }
    // Auto with undo: apply straight away and keep a snapshot until the team edits.
    const m = metricsOf(s);
    const next = nextZipFor(s);
    const d =
      s.cycle === 1
        ? decideBaseline(s.anchorZip, s.testZip, m.anchor, m.test, next)
        : decideCycle(s.anchorZip, s.testZip, m.anchor, m.test, next, s.extended);
    update(() => applyTo(ended, d, { auto: true }));
    toast.success('Applied automatically (preview)', {
      description: d.outcome === 'extend' ? 'Not enough data yet. Both ZIPs keep running 30 more days.' : d.headline,
    });
  };

  const approve = () => {
    if (!state || !decision) return;
    const d = decision;
    update((s) => applyTo(s, d));
    toast.success(d.outcome === 'extend' ? 'Both ZIPs keep running 30 more days' : 'Change approved (preview)', {
      description:
        d.outcome === 'extend' ? 'Nothing changes on your listings.' : 'Our team would make this edit within 2 business days.',
    });
  };

  const keepBoth = () => {
    if (!state || !decision) return;
    const d = decision;
    update((s) => applyTo(s, d, { skipped: true }));
    toast.success('Keeping both areas for another cycle (preview)');
  };

  const undoAuto = () => {
    update((s) => {
      if (!s.undo) return s;
      const u = s.undo;
      return {
        ...s,
        ...u,
        phase: 'ended',
        undo: null,
        undone: true,
        teamTask: '',
      };
    });
    toast.success('Change undone (preview)', { description: 'Nothing was sent to our team. The decision now waits for you.' });
  };

  const manualEdit = () =>
    update((s) => ({ ...s, phase: 'paused', pausedDay: Math.min(s.cycleLen, Math.max(0, s.liveAt ? daysBetween(s.liveAt, s.clock) : 0)) }));

  const putBack = () =>
    update((s) => ({
      ...s,
      phase: 'pending_team',
      requestedAt: s.clock,
      dueBy: addBusinessDays(s.clock, 2),
      teamTask: `Put Psychology Today back to Area 1 ${s.anchorZip} and Area 2 ${s.testZip}. This cycle restarts from day 1 so the comparison stays fair.`,
      liveAt: null,
      pausedDay: null,
    }));

  const setScenario = (sc: Scenario) => update((s) => ({ ...s, scenario: sc }));

  // ---- live mode ---------------------------------------------------------
  const setLive = async (on: boolean) => {
    if (!state) return;
    const now = new Date().toISOString();
    // Going live restarts the running cycle on real time so the comparison starts clean.
    const next: RotState = on
      ? { ...state, live: true, clock: now, liveAt: state.phase === 'running' ? now : null, cycleLen: state.settings.cadenceDays, extended: false, pausedDay: null, undo: null }
      : { ...state, live: false, clock: now };
    setState(next);
    saveJson(STORE_KEYS.rotation, next);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    await persist(next, on);
    await fetchLive();
    setTrend(null);
    toast.success(on ? 'Live tracking is on' : 'Back to preview mode', {
      description: on
        ? 'Clicks on your tracked links and the inquiries you log now drive this cycle. The clock runs on real days.'
        : 'Simulated metrics and the preview clock are back. Your real data stays saved.',
    });
  };

  const logInquiry = async (slot: 'anchor' | 'test') => {
    if (!state || inqBusy) return;
    const zip = slot === 'anchor' ? state.anchorZip : state.testZip;
    setInqBusy(true);
    try {
      const res = await fetch('/api/smart-rotation/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'inquiry', slot, zip }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Could not log the inquiry');
      setLiveData({ metrics: data.metrics ?? null, inquiries: data.inquiries ?? [], listingSlug: data.listingSlug ?? null });
      toast.success(`Inquiry logged for ${zip}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not log the inquiry');
    } finally { setInqBusy(false); }
  };

  const removeInquiry = async (id: string) => {
    try {
      const res = await fetch('/api/smart-rotation/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'inquiry_delete', id }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Could not remove it');
      setLiveData({ metrics: data.metrics ?? null, inquiries: data.inquiries ?? [], listingSlug: data.listingSlug ?? null });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not remove it');
    }
  };

  const liveLink = (zip: string) => {
    if (!isLive || !liveData.listingSlug) return trackedLink(slug, state?.cycle ?? 1, zip);
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/l/${liveData.listingSlug}/psychology-today?a=${zip}`;
  };

  // Phase 4: trend nudge — facts are computed server-side from real clicks/inquiries; the model only phrases them.
  const trendKey = state ? `${state.cycle}:${state.anchorZip}:${state.testZip}:${liveData.metrics?.dayInCycle ?? 0}` : '';
  const fetchTrend = useCallback(async (key: string) => {
    if (!state || trendBusy) return;
    setTrendBusy(true);
    try {
      const a = byZip[state.anchorZip];
      const t = byZip[state.testZip];
      const res = await fetch('/api/smart-rotation/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'trend', anchorLabel: a ? `${a.neighborhood}, ${a.city}` : undefined, testLabel: t ? `${t.neighborhood}, ${t.city}` : undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Trend check failed');
      setTrend({ key, headline: data.headline, nudge: data.nudge, action: data.action, leaning: data.leaning, facts: data.facts });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Trend check failed');
    } finally { setTrendBusy(false); }
  }, [state, trendBusy, byZip]);

  // Real clock: tick every minute, refresh real metrics, end the cycle when its days are up.
  useEffect(() => {
    if (!state?.live || !state.setupDone) return;
    const tick = () => {
      const now = new Date().toISOString();
      setState((prev) => {
        if (!prev || !prev.live) return prev;
        if (daysBetween(prev.clock, now) === 0 && prev.clock <= now) return prev;
        const next = { ...prev, clock: now };
        saveJson(STORE_KEYS.rotation, next);
        return next;
      });
      if (state.phase === 'running') void fetchLive();
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.live, state?.setupDone, state?.phase, state?.cycle, fetchLive]);

  useEffect(() => {
    if (!state?.live || state.phase !== 'running' || !state.liveAt || !liveData.metrics) return;
    if (daysBetween(state.liveAt, new Date().toISOString()) >= state.cycleLen) advance('end');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.live, state?.phase, state?.liveAt, state?.cycleLen, state?.clock, liveData.metrics]);

  useEffect(() => {
    if (!state?.live || state.phase !== 'running' || !liveData.metrics || liveData.metrics.dayInCycle < 3) return;
    if (trend?.key === trendKey || trendBusy) return;
    void fetchTrend(trendKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.live, state?.phase, liveData.metrics?.dayInCycle, trendKey]);

  // ---- wizard helpers ----------------------------------------------------
  const draftExtras = draft.directories.filter((d) => d.selected && !d.required).length;
  const toggleDir = (slugId: string) =>
    setDraft((d) => {
      const target = d.directories.find((x) => x.slug === slugId);
      if (!target || target.required || !target.supportsAreas) return d;
      if (!target.selected && draftExtras >= MAX_EXTRA_DIRECTORIES) {
        toast.error(`Up to ${MAX_EXTRA_DIRECTORIES} extra directories`, {
          description: 'Fewer directories keeps each test clean and easy to read.',
        });
        return d;
      }
      return { ...d, directories: d.directories.map((x) => (x.slug === slugId ? { ...x, selected: !x.selected } : x)) };
    });

  if (!ready || !state) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-16 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
      </div>
    );
  }

  // ---- sections ----------------------------------------------------------
  const intro = (
    <div data-coach="sr-intro" className="flex flex-col gap-3 rounded-2xl bg-gradient-to-br from-[#e3f4ea] to-white p-4 shadow-sm ring-1 ring-black/5 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#23864f] text-white">
          <Shuffle className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-[#181e25]">Smart Rotation</h2>
            <span className="inline-flex items-center rounded-full bg-[#23864f]/10 px-2 py-0.5 text-xs font-semibold text-[#23864f]">Pro</span>
          </div>
          <p className="mt-0.5 text-sm text-[#181e25]/70">
            Your Psychology Today listing areas move toward the ZIP codes where patients are searching and few NPs are listed. One
            change per cycle, and your results decide what stays.
          </p>
        </div>
      </div>
      {state.setupDone && !wizardOpen && (
        <button
          type="button"
          onClick={() => {
            setDraft(state.settings);
            setStep(0);
            setWizardOpen(true);
          }}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#14362a] shadow-sm ring-1 ring-black/10 hover:bg-slate-50"
        >
          <Settings2 className="h-4 w-4" aria-hidden="true" />
          Change setup
        </button>
      )}
    </div>
  );

  const rotatableDirs = ROTATION_DIRECTORIES.filter((d) => d.supportsAreas);
  const fixedDirs = ROTATION_DIRECTORIES.filter((d) => !d.supportsAreas);
  const howItWorks = (
    <SectionCard
      coach="sr-how"
      eyebrow="The basics"
      title="How Smart Rotation works"
      action={<Chip tone="blue"><Info className="h-3 w-3" aria-hidden="true" /> Plain-English guide</Chip>}
    >
      <p className="text-sm text-[#181e25]/75">
        Smart Rotation keeps testing <strong>where</strong> your listings say you serve, so you show up in the ZIP codes where
        patients are actually searching and few nurse practitioners are listed. It changes one service area at a time and lets
        your real results decide what stays.
      </p>
      <p className="mt-3 rounded-xl border border-[#23864f]/20 bg-[#23864f]/5 p-3 text-sm text-[#181e25]/80">
        <strong className="text-[#181e25]">What this feature does:</strong> once an area proves it wins, Smart Rotation
        updates <strong>every eligible listing below</strong> to that optimized service area — so all of your rotatable
        directories point patients to the ZIP codes that bring in the most clicks and inquiries, instead of a guess.
      </p>
      <ol className="mt-4 space-y-3">
        {[
          {
            t: 'It finds the best ZIPs near you',
            d: 'The engine looks at where demand is high and few NPs are listed, inside the states where you are licensed. That becomes a shortlist of candidate ZIP codes.',
          },
          {
            t: 'It tests one new area per cycle',
            d: 'Your proven “anchor” area keeps running while a single new “test” area is tried. Each area gets its own tracked booking link so clicks and inquiries can be counted separately.',
          },
          {
            t: 'Your results decide what stays',
            d: `After each ${state.settings.cadenceDays}-day cycle the engine compares the two areas. A clear winner is kept; a weak test is retired and the next ZIP is tried. You approve every change.`,
          },
          {
            t: 'Changes are applied, not auto-pushed',
            d: 'Directories have no automatic connection, so each approved area change is a guided edit you (or our team) make to the listing. Nothing goes live until it is applied.',
          },
        ].map((s, i) => (
          <li key={s.t} className="flex items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#23864f] text-xs font-bold text-white">{i + 1}</span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#181e25]">{s.t}</p>
              <p className="text-sm text-[#181e25]/70">{s.d}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-5 rounded-xl bg-slate-50 p-4">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-[#181e25]">
          <MapPin className="h-4 w-4 text-[#23864f]" aria-hidden="true" />
          Which listings can have their service area rotated
        </p>
        <p className="mt-1 text-xs text-[#181e25]/65">
          Only listings with an editable service-area field can rotate. Psychology Today is always included; you can add up to {MAX_EXTRA_DIRECTORIES} more.
        </p>
        <ul className="mt-3 space-y-1.5">
          {rotatableDirs.map((d) => (
            <li key={d.slug} className="flex items-center gap-2 text-sm text-[#181e25]/80">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span className="font-medium text-[#181e25]">{d.name}</span>
              {d.required && <Chip tone="purple">Always included</Chip>}
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t border-slate-200 pt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">Currently rotating on your account</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {selectedDirs.length ? (
              selectedDirs.map((d) => (
                <Chip key={d.slug} tone={d.required ? 'purple' : 'blue'}>
                  {d.name}{d.required ? ' · always' : ''}
                </Chip>
              ))
            ) : (
              <span className="text-xs text-[#181e25]/60">Not set yet — finish setup to choose your listings.</span>
            )}
          </div>
          {extraDirs.length < MAX_EXTRA_DIRECTORIES && (
            <p className="mt-1.5 text-xs text-[#181e25]/55">You can add {MAX_EXTRA_DIRECTORIES - extraDirs.length} more from the eligible list in “Change setup.”</p>
          )}
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#181e25]/55">Can’t be rotated</p>
        <ul className="mt-2 space-y-1.5">
          {fixedDirs.map((d) => (
            <li key={d.slug} className="flex items-center gap-2 text-sm text-[#181e25]/65">
              <X className="h-4 w-4 shrink-0 text-[#181e25]/40" aria-hidden="true" />
              <span>{d.name}</span>
              <span className="text-xs text-[#181e25]/50">no service-area field</span>
            </li>
          ))}
          <li className="flex items-center gap-2 text-sm text-[#181e25]/65">
            <X className="h-4 w-4 shrink-0 text-[#181e25]/40" aria-hidden="true" />
            <span>Google Business Profile</span>
            <span className="text-xs text-[#181e25]/50">tied to your real address — never rotated</span>
          </li>
        </ul>
      </div>

      <p className="mt-4 flex items-start gap-2 text-xs text-[#181e25]/60">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" aria-hidden="true" />
        Your practice name, office address and phone number never change. Only service-area ZIPs rotate, and only inside the states where you are licensed.
      </p>
    </SectionCard>
  );

  const wizard = (
    <SectionCard eyebrow={`Step ${step + 1} of 3`} title={['How do patients see you?', 'Where should we rotate?', 'How often, and who decides?'][step]}>
      <ol className="mb-4 flex gap-2" aria-label="Setup progress">
        {[0, 1, 2].map((i) => (
          <li key={i} className={cn('h-1.5 flex-1 rounded-full', i <= step ? 'bg-[#23864f]' : 'bg-slate-200')}>
            <span className="sr-only">Step {i + 1}{i < step ? ' done' : i === step ? ' current' : ''}</span>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="space-y-3">
          <p className="text-sm text-[#181e25]/70">This decides how far from your office a test ZIP can be. It comes from Practice Info, and you can change it here.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {VISIT_OPTIONS.map((o) => {
              const Icon = o.icon;
              const active = draft.visitMode === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDraft((d) => ({ ...d, visitMode: o.value }))}
                  className={cn(
                    'flex min-h-[44px] flex-col items-start gap-2 rounded-2xl p-4 text-left ring-1 transition-colors',
                    active ? 'bg-[#e3f4ea] ring-2 ring-[#23864f]' : 'bg-white ring-black/10 hover:bg-slate-50',
                  )}
                >
                  <span className="flex w-full items-center justify-between">
                    <Icon className="h-5 w-5 text-[#23864f]" aria-hidden="true" />
                    {active && <Check className="h-4 w-4 text-[#23864f]" aria-hidden="true" />}
                  </span>
                  <span className="text-sm font-semibold text-[#181e25]">{o.title}</span>
                  <span className="text-xs text-[#181e25]/70">{o.line}</span>
                </button>
              );
            })}
          </div>
          <p className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-[#181e25]/75">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" aria-hidden="true" />
            We only test ZIPs in states where you are licensed ({licenseNames || 'none yet'}). Your office address, phone and
            Google profile never change.
          </p>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-3">
          <p className="text-sm text-[#181e25]/70">
            Psychology Today is always included. Add up to {MAX_EXTRA_DIRECTORIES} more that have a service-area field. The same ZIP
            goes to all of them, so each test stays clean.
          </p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {draft.directories.map((d) => {
              const disabled = d.required || !d.supportsAreas;
              return (
                <li key={d.slug}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={d.selected}
                    aria-disabled={disabled}
                    onClick={() => toggleDir(d.slug)}
                    className={cn(
                      'flex min-h-[56px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left ring-1 transition-colors',
                      d.selected ? 'bg-[#e3f4ea] ring-[#23864f]/40' : 'bg-white ring-black/10',
                      disabled ? 'cursor-default' : 'hover:bg-slate-50',
                      !d.supportsAreas && 'opacity-60',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md ring-1',
                        d.selected ? 'bg-[#23864f] ring-[#23864f]' : 'bg-white ring-black/20',
                      )}
                    >
                      {d.selected && <Check className="h-3.5 w-3.5 text-white" aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[#181e25]">{d.name}</span>
                      <span className="block text-xs text-[#181e25]/65">
                        {d.required ? 'Always included · Area 1 and Area 2' : d.supportsAreas ? 'Service-area field' : 'No service-area field, nothing to rotate'}
                      </span>
                    </span>
                    {d.required && <Lock className="h-4 w-4 shrink-0 text-[#181e25]/40" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-[#181e25]/60">
            {draftExtras} of {MAX_EXTRA_DIRECTORIES} extra directories chosen. Google Business Profile is never rotated: its address has
            to match your real office.
          </p>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <fieldset>
            <legend className="text-sm font-semibold text-[#181e25]">Cycle length</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {CADENCES.map((c) => {
                const active = draft.cadenceDays === c.value;
                return (
                  <button
                    key={c.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDraft((d) => ({ ...d, cadenceDays: c.value }))}
                    className={cn(
                      'min-h-[44px] rounded-xl p-3 text-left ring-1 transition-colors',
                      active ? 'bg-[#e3f4ea] ring-2 ring-[#23864f]' : 'bg-white ring-black/10 hover:bg-slate-50',
                    )}
                  >
                    <span className="block text-sm font-semibold text-[#181e25]">{c.label}</span>
                    <span className="block text-xs text-[#181e25]/65">{c.line}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-[#181e25]/60">The clock starts when our team confirms the change is live, not when you approve it.</p>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold text-[#181e25]">When a cycle ends</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {(
                [
                  { value: 'suggest', title: 'Suggest and I approve', line: 'We show the result and a recommendation. Nothing changes until you tap Approve.', rec: true },
                  { value: 'auto', title: 'Auto with undo', line: 'We apply the recommendation right away. You can undo it until our team makes the edit.', rec: false },
                ] as const
              ).map((o) => {
                const active = draft.mode === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDraft((d) => ({ ...d, mode: o.value }))}
                    className={cn(
                      'min-h-[44px] rounded-xl p-3 text-left ring-1 transition-colors',
                      active ? 'bg-[#e3f4ea] ring-2 ring-[#23864f]' : 'bg-white ring-black/10 hover:bg-slate-50',
                    )}
                  >
                    <span className="flex items-center gap-2 text-sm font-semibold text-[#181e25]">
                      {o.title}
                      {o.rec && <Chip tone="purple">Recommended</Chip>}
                    </span>
                    <span className="mt-0.5 block text-xs text-[#181e25]/65">{o.line}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-[#181e25]/75">
            <p className="font-semibold text-[#181e25]">Your first cycle is a baseline.</p>
            <p className="mt-0.5">
              We keep your current areas exactly as they are and only add tracked links, so we learn what they bring in before
              changing anything.
            </p>
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => (step === 0 ? state.setupDone && setWizardOpen(false) : setStep((x) => x - 1))}
          disabled={step === 0 && !state.setupDone}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 text-sm font-semibold text-[#181e25]/70 hover:bg-slate-100 disabled:invisible"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          {step === 0 ? 'Cancel' : 'Back'}
        </button>
        {step < 2 ? (
          <button
            type="button"
            onClick={() => setStep((x) => x + 1)}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-[#23864f] px-5 text-sm font-semibold text-white hover:bg-[#1c6d41]"
          >
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={finishSetup}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#23864f] px-5 text-sm font-semibold text-white hover:bg-[#1c6d41]"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            {state.setupDone ? 'Save setup' : 'Start baseline cycle'}
          </button>
        )}
      </div>
    </SectionCard>
  );

  const progressPct = Math.round((dayInCycle / Math.max(1, state.cycleLen)) * 100);
  const cycleTitle = state.cycle === 1 ? 'Cycle 1 · Baseline' : `Cycle ${state.cycle} · Testing ${state.testZip}`;

  const statusCard = (
    <SectionCard
      eyebrow={cycleTitle}
      title={
        state.phase === 'pending_team'
          ? 'Our team is updating your listing'
          : state.phase === 'paused'
            ? 'Rotation paused'
            : state.phase === 'ended'
              ? 'This cycle is done'
              : `Day ${dayInCycle} of ${state.cycleLen}`
      }
      action={
        <div className="flex flex-wrap gap-1.5">
          <Chip tone="purple">{state.settings.mode === 'auto' ? 'Auto with undo' : 'Suggest and I approve'}</Chip>
          {state.extended && <Chip tone="amber">Extended +30 days</Chip>}
        </div>
      }
    >
      {isLive && state.phase === 'running' && (
        <div className="mb-3 rounded-xl bg-[#f3faf6] p-3 ring-1 ring-[#23864f]/15">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#23864f]">
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> Trend check · real tracking
            </p>
            <div className="flex items-center gap-2">
              {trend && <Chip tone={LEANING_META[trend.leaning].tone}>{LEANING_META[trend.leaning].label}</Chip>}
              <button type="button" onClick={() => fetchTrend(trendKey)} disabled={trendBusy || (liveData.metrics?.dayInCycle ?? 0) < 1} className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#23864f] hover:bg-white disabled:opacity-50">
                {trendBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
                {trend ? 'Check again' : 'Check trend'}
              </button>
            </div>
          </div>
          {trend ? (
            <div className="mt-2 text-sm text-[#181e25]">
              <p className="font-semibold">{trend.headline}</p>
              <p className="mt-1 text-[#181e25]/80">{trend.nudge}</p>
              <p className="mt-1.5 text-xs font-semibold text-[#1c6d41]">This week: {trend.action}</p>
              <p className="mt-1.5 text-xs text-[#181e25]/55">
                Numbers behind it · {state.anchorZip}: {trend.facts.anchor.clicks} clicks, {trend.facts.anchor.inquiries} inquiries, on pace for {trend.facts.anchor.projectedClicks} · {state.testZip}: {trend.facts.test.clicks} clicks, {trend.facts.test.inquiries} inquiries, on pace for {trend.facts.test.projectedClicks}. Needs {MIN_CLICKS} per area to compare.
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-[#181e25]/65">
              {(liveData.metrics?.dayInCycle ?? 0) < 3
                ? 'The first trend read arrives on day 3, once there are a few days of real clicks to compare.'
                : 'Reads the real click pace and your logged inquiries for both areas and tells you whether anything needs attention this week.'}
            </p>
          )}
        </div>
      )}
      {state.phase === 'pending_team' && (
        <div className="space-y-3">
          <div className="flex items-start gap-3 rounded-xl bg-sky-50 p-3">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
            <div className="min-w-0 text-sm text-sky-900">
              <p className="font-semibold">Our team is updating · by {shortDate(state.dueBy)}</p>
              <p className="mt-0.5 text-sky-900/80">{state.teamTask}</p>
              <p className="mt-1 text-xs text-sky-900/70">The cycle clock starts the day they confirm it is live.</p>
            </div>
          </div>
          {state.undo && (
            <div className="flex flex-col gap-2 rounded-xl bg-amber-50 p-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-amber-900">
                This change was applied automatically. You can undo it until our team makes the edit.
              </p>
              <button
                type="button"
                onClick={undoAuto}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-amber-900 shadow-sm ring-1 ring-amber-200 hover:bg-amber-100"
              >
                <Undo2 className="h-4 w-4" aria-hidden="true" />
                Undo change
              </button>
            </div>
          )}
        </div>
      )}

      {state.phase === 'running' && state.liveAt && (
        <div className="space-y-2">
          <div
            className="h-2.5 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label="Cycle progress"
            aria-valuemin={0}
            aria-valuemax={state.cycleLen}
            aria-valuenow={dayInCycle}
          >
            <div className="h-full rounded-full bg-[#23864f] transition-all" style={{ width: `${progressPct}%` }} />
          </div>
          <p className="text-sm text-[#181e25]/70">
            Live since {shortDate(state.liveAt)} · ends {shortDate(addDays(state.liveAt, state.cycleLen))}. Numbers below update as
            patients view and click your listing.
          </p>
        </div>
      )}

      {state.phase === 'paused' && (
        <div className="space-y-3">
          <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-3">
            <Pause className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
            <p className="text-sm text-amber-900">
              Your Psychology Today areas were changed outside Smart Rotation on day {state.pausedDay ?? 0}. We paused so this
              cycle&apos;s numbers are not mixed up. Nothing else changes until you choose.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={putBack}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#23864f] px-4 text-sm font-semibold text-white hover:bg-[#1c6d41]"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
              Put rotation areas back
            </button>
            <p className="self-center text-xs text-[#181e25]/60">Or leave it paused. Your manual change stays.</p>
          </div>
        </div>
      )}

      {state.phase === 'ended' && decision && (
        <DecisionPanel
          decision={decision}
          mode={state.settings.mode}
          undone={state.undone}
          isBaseline={state.cycle === 1}
          aiNote={
            decision.newTest && aiPickCurrent && decision.newTest === aiPickCurrent.pick
              ? aiPickCurrent.pick !== aiPickCurrent.enginePick
                ? `AI tie-break: ${aiPickCurrent.pick} chosen over the engine's ${aiPickCurrent.enginePick}. ${aiPickCurrent.summary}`
                : `AI tie-break agreed with the engine on ${aiPickCurrent.pick}.`
              : null
          }
          onApprove={approve}
          onKeep={keepBoth}
        />
      )}
    </SectionCard>
  );

  const slotCard = (role: 'anchor' | 'test') => {
    const zip = role === 'anchor' ? state.anchorZip : state.testZip;
    const c = byZip[zip];
    const m = liveMetrics ? liveMetrics[role] : null;
    const showNumbers = state.phase !== 'pending_team';
    return (
      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#23864f]">
              {role === 'anchor' ? <Anchor className="h-3.5 w-3.5" aria-hidden="true" /> : <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />}
              {role === 'anchor' ? 'Area 1 · Anchor' : state.cycle === 1 ? 'Area 2 · Measured as is' : 'Area 2 · Test'}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#181e25]">{zip}</p>
            <p className="text-sm text-[#181e25]/70">{c ? `${c.neighborhood}, ${c.city}` : 'ZIP'}</p>
          </div>
          {c && (
            <div className="text-right">
              <p className="text-xs text-[#181e25]/60">Estimated demand</p>
              <p className="text-lg font-bold tabular-nums text-[#181e25]">{c.demand}</p>
            </div>
          )}
        </div>
        <p className="mt-2 text-xs text-[#181e25]/65">
          {role === 'anchor' ? 'Your best proven area. It only changes when a test clearly beats it.' : 'The one slot that changes each cycle.'}
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
          {(['views', 'clicks', 'inquiries'] as const).map((k) => (
            <div key={k}>
              <p className="text-lg font-bold tabular-nums text-[#181e25]">{showNumbers && m ? (isLive && k === 'views' ? '—' : m[k]) : '·'}</p>
              <p className="text-xs capitalize text-[#181e25]/60">{k}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 flex min-w-0 items-center gap-1.5 text-xs text-[#181e25]/70">
          <Link2 className="h-3.5 w-3.5 shrink-0 text-[#23864f]" aria-hidden="true" />
          <span className="truncate font-mono">{liveLink(zip)}</span>
          {isLive && liveData.listingSlug && (
            <button type="button" onClick={() => copyText(liveLink(zip), 'Tracked link')} className="ml-auto inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#23864f] hover:bg-[#e3f4ea]">
              <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy
            </button>
          )}
        </p>
        {isLive && state.phase === 'running' && (
          <button
            type="button"
            onClick={() => logInquiry(role)}
            disabled={inqBusy}
            className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#e3f4ea] px-3 text-sm font-semibold text-[#1c6d41] hover:bg-[#e3f4ea] disabled:opacity-60"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" /> Log an inquiry from {zip}
          </button>
        )}
      </div>
    );
  };

  const aiCard = state && (
    <SectionCard
      title="Why these areas"
      eyebrow="AI explains · the engine decides"
      action={<Chip tone="purple"><Sparkles className="h-3 w-3" aria-hidden="true" /> Grounded on your numbers</Chip>}
    >
      <p className="text-sm text-[#181e25]/70">
        The demand score and the keep-or-change rules are fixed math. The AI only puts those numbers into plain English and drafts copy for the test area — it never invents figures or overrides a result.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => runAi('explain')}
          disabled={aiBusy !== null}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#23864f] px-4 text-sm font-semibold text-white hover:bg-[#1c6d41] disabled:opacity-60"
        >
          {aiBusy === 'explain' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
          {aiExplain?.key === aiKey ? 'Explain again' : decision ? 'Explain this result' : 'Explain these areas'}
        </button>
        <button
          type="button"
          onClick={() => runAi('copy')}
          disabled={aiBusy !== null}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#14362a] shadow-sm ring-1 ring-black/10 hover:bg-slate-50 disabled:opacity-60"
        >
          {aiBusy === 'copy' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Pencil className="h-4 w-4" aria-hidden="true" />}
          Draft copy for {state.testZip}
        </button>
      </div>
      {aiExplain && (
        <div className={cn('mt-4 space-y-3 rounded-xl bg-[#e3f4ea] p-4 text-sm text-[#14362a]', aiExplain.key !== aiKey && 'opacity-70')}>
          {aiExplain.key !== aiKey && <p className="text-xs font-semibold text-[#23864f]">From an earlier cycle — press Explain again for the current one.</p>}
          <div><p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">Area 1 · {state.anchorZip}</p><p className="mt-0.5">{aiExplain.anchor}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">Area 2 · {state.testZip}</p><p className="mt-0.5">{aiExplain.test}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">What to expect</p><p className="mt-0.5">{aiExplain.expectation}</p></div>
          {aiExplain.decision && <div><p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">This cycle's result</p><p className="mt-0.5">{aiExplain.decision}</p></div>}
        </div>
      )}
      {aiCopy && (
        <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4 text-sm text-[#181e25]">
          <p className="text-xs text-[#181e25]/60">Drafts for the test area. Review before pasting — the team only changes what you approve.</p>
          {([
            ['Service-area line', aiCopy.serviceAreaLine],
            ['Listing blurb', aiCopy.directoryBlurb],
            ['Ad blurb', aiCopy.adBlurb],
          ] as const).map(([label, text]) => (
            <div key={label} className="rounded-lg bg-white p-3 shadow-sm ring-1 ring-black/5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">{label}</p>
                <button type="button" onClick={() => copyText(text, label)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#23864f] hover:bg-[#e3f4ea]">
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy
                </button>
              </div>
              <p className="mt-1 whitespace-pre-wrap">{text}</p>
            </div>
          ))}
        </div>
      )}
      <div className="mt-4 border-t border-slate-100 pt-4">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={!!state.settings.aiTieBreak}
            onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, aiTieBreak: e.target.checked } }))}
            className="mt-1 h-4 w-4 rounded border-slate-300 accent-[#23864f]"
          />
          <span>
            <span className="block text-sm font-semibold text-[#181e25]">Let AI choose the next test area</span>
            <span className="block text-xs text-[#181e25]/65">
              The engine still builds the top-5 shortlist (licensed, in range, enough need). With this on, the AI orders that shortlist for your specialties, visit mode and insurance mix and shows why. Off = highest demand first.
            </span>
          </span>
        </label>
        {state.settings.aiTieBreak && shortlist.length > 0 && (
          <div className="mt-3 rounded-xl bg-slate-50 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">Next test area · top {shortlist.length} shortlist</p>
              <button
                type="button"
                onClick={() => runAi('rank')}
                disabled={aiBusy !== null || shortlist.length < 2}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#23864f] hover:bg-[#e3f4ea] disabled:opacity-50"
              >
                {aiBusy === 'rank' ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
                {aiPickCurrent ? 'Rank again' : 'Rank now'}
              </button>
            </div>
            {aiPickCurrent ? (
              <>
                <p className="mt-2 text-[#181e25]">
                  <span className="font-semibold">AI pick: {aiPickCurrent.pick}</span>
                  {aiPickCurrent.pick !== aiPickCurrent.enginePick ? ` (engine would pick ${aiPickCurrent.enginePick})` : ' — same as the engine'}
                  . {aiPickCurrent.summary}
                </p>
                <ol className="mt-2 space-y-1.5">
                  {aiPickCurrent.ranking.map((r, i) => (
                    <li key={r.zip} className="flex items-start gap-2 text-xs text-[#181e25]/80">
                      <span className="w-4 shrink-0 font-semibold tabular-nums text-[#23864f]">{i + 1}.</span>
                      <span><span className="font-semibold text-[#181e25]">{r.zip}</span>{byZip[r.zip] ? ` · ${byZip[r.zip].neighborhood}` : ''} — {r.why}</span>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="mt-2 text-xs text-[#181e25]/65">
                {aiBusy === 'rank' ? 'Ranking the shortlist...' : state.phase === 'running' || state.phase === 'ended' ? 'Engine order applies until a ranking is made.' : 'The AI ranks the shortlist once a cycle is running.'}
                {' '}Shortlist: {shortlist.map((c) => c.zip).join(', ')}.
              </p>
            )}
          </div>
        )}
      </div>
    </SectionCard>
  );

  const visibleZips = candidates.filter((c) => !tooFar(c, visitMode))
    .map((c) => ({ c, status: state.statuses[c.zip] ?? ('candidate' as ZipStatus) }))
    .sort((a, b) => {
      const order: ZipStatus[] = ['anchor', 'testing', 'up_next', 'candidate', 'tried_similar', 'retired', 'not_licensed'];
      return order.indexOf(a.status) - order.indexOf(b.status) || b.c.demand - a.c.demand;
    });

  const zipTable = (
    <SectionCard
      title="ZIP plan"
      action={<Chip tone="gray">{visibleZips.filter((z) => z.status !== 'not_licensed').length} eligible</Chip>}
    >
      <p className="mb-2 text-xs text-[#181e25]/60">
        Ranked by demand, competition, reachability, pay mix and population size; past cycles and your specialties refine the order.{' '}
        {candSource === 'gap-finder'
          ? 'Built from live market data in your area.'
          : 'Showing sample ZIPs — add your licensed states and office ZIP in Practice Info to see your real market.'}
        {' '}Tap a row for the full breakdown.
      </p>
      {/* Column header (desktop) */}
      <div className="hidden items-center gap-3 border-b border-slate-200 pb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#181e25]/45 sm:flex">
        <span className="w-4" />
        <span className="w-44 shrink-0">ZIP · area</span>
        <span className="w-14 shrink-0 text-right">Score</span>
        <span className="w-20 shrink-0">Status</span>
        <span className="flex flex-1 gap-1">
          {SCORE_KEYS.map((k) => (
            <span key={k} className="w-11 text-center" title={SCORE_LABELS[k]}>{k === 'competitionScore' ? 'Comp' : SCORE_LABELS[k]}</span>
          ))}
        </span>
        <span className="w-12 shrink-0 text-right">Est/mo</span>
      </div>
      <ul className="divide-y divide-slate-100">
        {visibleZips.slice(0, zipLimit).map(({ c, status }) => {
          const meta = ZIP_STATUS_META[status];
          const unlicensed = status === 'not_licensed';
          const bd = c.breakdown;
          const open = !!openZips[c.zip];
          const trendIcon = c.trend === 'rising' ? '↑' : c.trend === 'declining' ? '↓' : '→';
          const trendColor = c.trend === 'rising' ? 'text-emerald-600' : c.trend === 'declining' ? 'text-red-500' : 'text-slate-400';
          const confColor = c.confidence === 'high' ? 'bg-emerald-100 text-emerald-800' : c.confidence === 'low' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700';
          const detailId = `zip-detail-${c.zip}`;
          return (
            <li key={c.zip} className={cn(unlicensed && 'opacity-50')}>
              <button
                type="button"
                aria-expanded={open}
                aria-controls={detailId}
                onClick={() => setOpenZips((m) => ({ ...m, [c.zip]: !m[c.zip] }))}
                className="flex w-full items-center gap-3 py-1.5 text-left hover:bg-slate-50/80"
              >
                <ChevronDown className={cn('h-3.5 w-4 shrink-0 text-[#181e25]/40 transition-transform', open && 'rotate-180')} aria-hidden="true" />
                <span className="min-w-0 flex-1 sm:w-44 sm:flex-none">
                  <span className="block truncate text-sm font-semibold text-[#181e25]">
                    <span className="tabular-nums">{c.zip}</span> · {c.neighborhood}
                  </span>
                  <span className="block truncate text-[11px] text-[#181e25]/55">
                    {c.city}, {c.state} · {c.distanceMi === 0 ? 'your office' : `${c.distanceMi} mi`}
                    {c.trend && <span className={cn('ml-1.5 font-bold', trendColor)} title={c.trendNote ?? ''}>{trendIcon}</span>}
                  </span>
                </span>
                <span className="w-14 shrink-0 text-right text-sm font-bold tabular-nums text-[#181e25]" aria-label={`Estimated demand ${c.demand} of 100`}>{c.demand}</span>
                <span className="w-20 shrink-0"><Chip tone={meta.tone}>{meta.label}</Chip></span>
                <span className="hidden flex-1 gap-1 sm:flex">
                  {SCORE_KEYS.map((k) => {
                    const val = bd && !unlicensed ? bd[k] : null;
                    return (
                      <span key={k} className="w-11" title={val == null ? '' : `${SCORE_LABELS[k]}: ${val}/100`}>
                        {val == null ? (
                          <span className="block text-center text-[10px] text-[#181e25]/30">—</span>
                        ) : (
                          <>
                            <span className="block h-1.5 overflow-hidden rounded-full bg-slate-100">
                              <span className="block h-full rounded-full bg-[#23864f]/60" style={{ width: `${val}%` }} />
                            </span>
                            <span className="mt-0.5 block text-center text-[10px] tabular-nums leading-none text-[#181e25]/55">{val}</span>
                          </>
                        )}
                      </span>
                    );
                  })}
                </span>
                <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums text-[#23864f]" title="Estimated inquiries per month from this area">
                  {c.estimatedInquiriesMonth != null && c.estimatedInquiriesMonth > 0 ? `~${c.estimatedInquiriesMonth}` : ''}
                </span>
              </button>
              {open && (
                <div id={detailId} className="mb-2 ml-7 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {c.trend && <span className={cn('font-bold', trendColor)} title={c.trendNote ?? ''}>{trendIcon} {c.trend}</span>}
                    {c.confidence && <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-semibold', confColor)} title={c.confidenceNote ?? ''}>{c.confidence} confidence</span>}
                    {c.estimatedInquiriesMonth != null && c.estimatedInquiriesMonth > 0 && (
                      <span className="font-semibold tabular-nums text-[#23864f]">~{c.estimatedInquiriesMonth} inquiries/mo</span>
                    )}
                    {!unlicensed && c.overlapPenalty && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700" title="This ZIP overlaps with a current anchor or test area">⚠ Near active area</span>}
                    {!unlicensed && c.feedbackBoost != null && c.feedbackBoost > 0 && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700" title={`Feedback boost +${c.feedbackBoost} from past cycle outcomes`}>↑ Past winner boost</span>}
                    {!unlicensed && c.feedbackBoost != null && c.feedbackBoost < 0 && <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700" title="Previously tested with poor results">↓ Underperformed before</span>}
                  </div>
                  {/* Score breakdown for small screens (hidden in the row there) */}
                  {bd && !unlicensed && (
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 sm:hidden">
                      {SCORE_KEYS.map((k) => (
                        <span key={k} className="text-[11px] text-[#181e25]/65">{SCORE_LABELS[k]} <strong className="tabular-nums text-[#181e25]">{bd[k]}</strong></span>
                      ))}
                    </div>
                  )}
                  <p className="mt-1.5 text-[#181e25]/70">{unlicensed ? `You are not licensed in ${US_STATES[c.state] ?? c.state}.` : c.reason}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {visibleZips.length > ZIP_PAGE_SIZE && (
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs text-[#181e25]/60">
          <span>Showing {Math.min(zipLimit, visibleZips.length)} of {visibleZips.length}</span>
          <span className="flex gap-3">
            {zipLimit < visibleZips.length && (
              <button type="button" onClick={() => setZipLimit((n) => n + 20)} className="font-semibold text-[#23864f] hover:underline">Show 20 more</button>
            )}
            {zipLimit < visibleZips.length && (
              <button type="button" onClick={() => setZipLimit(visibleZips.length)} className="font-semibold text-[#23864f] hover:underline">Show all</button>
            )}
            {zipLimit > ZIP_PAGE_SIZE && (
              <button type="button" onClick={() => { setZipLimit(ZIP_PAGE_SIZE); setOpenZips({}); }} className="font-semibold text-[#181e25]/60 hover:underline">Collapse</button>
            )}
          </span>
        </div>
      )}
      {hiddenFar.length > 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-[#181e25]/70">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#23864f]" aria-hidden="true" />
          {hiddenFar.length} licensed ZIP{hiddenFar.length === 1 ? ' is' : 's are'} hidden because {hiddenFar.length === 1 ? 'it is' : 'they are'} more
          than {IN_PERSON_RADIUS_MI} miles from your office and you see patients in person only.
        </p>
      )}
    </SectionCard>
  );

  const totalInquiries = state.history.reduce((n, h) => n + h.anchor.inquiries + (h.test?.inquiries ?? 0), 0);

  const historyCard = (
    <SectionCard title="Results so far" action={<Chip tone="purple">{state.history.length} cycle{state.history.length === 1 ? '' : 's'} done</Chip>}>
      {state.history.length === 0 ? (
        <p className="text-sm text-[#181e25]/70">Finished cycles show up here with what we learned and how sure we are.</p>
      ) : (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm text-[#181e25]/75">
            <TrendingUp className="h-4 w-4 text-[#23864f]" aria-hidden="true" />
            {totalInquiries} inquiries tracked from rotation areas across {state.history.length} cycle{state.history.length === 1 ? '' : 's'}.
          </p>
          <ul className="space-y-2">
            {[...state.history].reverse().map((h) => {
              const conf = CONFIDENCE_META[h.confidence];
              return (
                <li key={`${h.number}-${h.endedAt}`} className="rounded-xl bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#181e25]">
                      Cycle {h.number} · {h.kind === 'baseline' ? 'Baseline' : `Tested ${h.testZip}`}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <Chip tone={h.skipped ? 'gray' : h.outcome === 'promote' ? 'green' : h.outcome === 'retire' ? 'red' : 'purple'}>
                        {h.skipped ? 'Kept as is (your choice)' : OUTCOME_LABEL[h.outcome]}
                      </Chip>
                      <Chip tone={conf.tone}>{conf.label}</Chip>
                      {h.extended && <Chip tone="amber">Extended once</Chip>}
                      {h.auto && <Chip tone="blue">Applied automatically</Chip>}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-[#181e25]/65">
                    {shortDate(h.liveAt)} to {shortDate(h.endedAt)} · {h.anchorZip}: {h.anchor.inquiries} inquiries, {h.anchor.clicks} clicks ·{' '}
                    {h.testZip}: {h.test?.inquiries ?? 0} inquiries, {h.test?.clicks ?? 0} clicks
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </SectionCard>
  );

  const rulesCard = (
    <SectionCard title="What never changes">
      <ul className="space-y-2 text-sm text-[#181e25]/80">
        {[
          'Your practice name, office address and phone stay the same everywhere.',
          'Google Business Profile is never rotated.',
          'Only one ZIP changes per cycle, so every result is easy to read.',
          `Only ZIPs in states where you are licensed (${licenseNames || 'none yet'}).`,
          'If you edit your Psychology Today areas yourself, we pause instead of overwriting you.',
        ].map((line) => (
          <li key={line} className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" aria-hidden="true" />
            {line}
          </li>
        ))}
      </ul>
      <div className="mt-4 border-t border-slate-100 pt-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#181e25]/55">Rotating on</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {selectedDirs.map((d) => (
            <Chip key={d.slug} tone={d.required ? 'purple' : 'gray'}>
              {d.name}
            </Chip>
          ))}
        </div>
        <p className="mt-2 text-xs text-[#181e25]/60">
          {state.settings.cadenceDays}-day cycles ·{' '}
          {VISIT_OPTIONS.find((o) => o.value === state.settings.visitMode)?.title ?? 'Visit mode'}
          {extraDirs.length ? ` · ${extraDirs.length} extra director${extraDirs.length === 1 ? 'y' : 'ies'}` : ''}
        </p>
      </div>
    </SectionCard>
  );

  const liveCard = (
    <SectionCard
      eyebrow="Live tracking"
      title={isLive ? 'Running on real data' : 'Preview mode · simulated data'}
      action={
        <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl bg-[#e3f4ea] px-3 text-sm font-semibold text-[#1c6d41]">
          <input type="checkbox" className="h-4 w-4 accent-[#23864f]" checked={isLive} onChange={(e) => void setLive(e.target.checked)} disabled={serverOk === false} />
          Live tracking
        </label>
      }
    >
      <div className="space-y-3 text-sm text-[#181e25]/80">
        {serverOk === false && <p className="rounded-xl bg-amber-50 p-3 text-amber-900">Could not reach the server, so changes are only saved in this browser for now.</p>}
        {isLive ? (
          <>
            <p className="flex items-start gap-2"><Radio className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" /> Your program is saved to your account and the clock runs on real days. Clicks are counted from each area's tracked link; inquiries are the ones you log on the area cards.</p>
            {liveData.listingSlug ? (
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#181e25]/55">Put these links in the directory</p>
                <p className="mt-1 text-xs text-[#181e25]/65">Use the matching link as the website or booking link on each listing that targets that area. Every click lands on your booking page and is counted for that ZIP.</p>
                <ul className="mt-2 space-y-1.5">
                  {([['anchor', state.anchorZip], ['test', state.testZip]] as const).map(([role, zip]) => (
                    <li key={role} className="flex min-w-0 items-center gap-2 text-xs">
                      <Chip tone={role === 'anchor' ? 'purple' : 'blue'}>{zip}</Chip>
                      <span className="truncate font-mono text-[#181e25]/75">{liveLink(zip)}</span>
                      <button type="button" onClick={() => copyText(liveLink(zip), 'Tracked link')} className="ml-auto inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg px-2 font-semibold text-[#23864f] hover:bg-white">
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="rounded-xl bg-amber-50 p-3 text-amber-900">Your listing link is not set up yet, so clicks cannot be counted. Finish your profile in Directory Listings and the tracked links appear here.</p>
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#181e25]/55">Logged inquiries this cycle · {liveData.inquiries.length}</p>
              {liveData.inquiries.length === 0 ? (
                <p className="mt-1 text-xs text-[#181e25]/65">Directories do not report inquiries per area. When a patient contacts you, log it on the matching area card above.</p>
              ) : (
                <ul className="mt-2 space-y-1">
                  {liveData.inquiries.slice(0, 8).map((q) => (
                    <li key={q.id} className="flex items-center gap-2 text-xs">
                      <Chip tone={q.slot === 'anchor' ? 'purple' : 'blue'}>{q.zip}</Chip>
                      <span className="text-[#181e25]/70">{shortDate(q.createdAt)}</span>
                      <button type="button" onClick={() => removeInquiry(q.id)} aria-label="Remove this inquiry" className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#181e25]/50 hover:bg-slate-100 hover:text-[#181e25]">
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="text-xs text-[#181e25]/55">Views are not reported per area by directories, so the engine compares clicks and inquiries only.</p>
          </>
        ) : (
          <p>Turn on live tracking to run this program for real: it is saved to your account, the cycle clock uses real days, and the numbers come from your tracked listing links and the inquiries you log. Turning it on restarts the current cycle from today.</p>
        )}
      </div>
    </SectionCard>
  );

  const demo = state.setupDone && !wizardOpen && (
    <DemoControls>
      {state.phase === 'pending_team' && (
        <DemoButton onClick={teamMarksLive}>
          <Users className="h-4 w-4" aria-hidden="true" />
          {isLive ? 'Confirm the listing change is live' : 'Team marks it live'}
        </DemoButton>
      )}
      {state.phase === 'running' && isLive && (
        <DemoButton onClick={manualEdit}>
          <Pencil className="h-4 w-4" aria-hidden="true" />
          You edit Psychology Today yourself
        </DemoButton>
      )}
      {state.phase === 'running' && !isLive && (
        <>
          <DemoButton onClick={() => advance(10)}>
            <FastForward className="h-4 w-4" aria-hidden="true" />
            Skip ahead 10 days
          </DemoButton>
          <DemoButton onClick={() => advance('end')}>
            <FastForward className="h-4 w-4" aria-hidden="true" />
            Skip to end of cycle
          </DemoButton>
          <DemoButton onClick={manualEdit}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
            You edit Psychology Today yourself
          </DemoButton>
        </>
      )}
      {!isLive && (state.phase === 'running' || state.phase === 'pending_team') && (
        <div className="flex w-full flex-wrap items-center gap-1.5 pt-1" role="group" aria-label="Result to simulate at the end of this cycle">
          <span className="text-xs font-semibold text-[#1c6d41]">End-of-cycle result:</span>
          {SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              aria-pressed={state.scenario === sc.id}
              onClick={() => setScenario(sc.id)}
              className={cn(
                'min-h-[36px] rounded-lg px-2.5 text-xs font-semibold ring-1 transition-colors',
                state.scenario === sc.id ? 'bg-[#23864f] text-white ring-[#23864f]' : 'bg-white text-[#14362a] ring-[#23864f]/20 hover:bg-[#e3f4ea]',
              )}
            >
              {sc.label}
            </button>
          ))}
        </div>
      )}
    </DemoControls>
  );

  const content = (
    <div className="space-y-6">
      {intro}
      {howItWorks}
      <div data-coach="sr-main" className="space-y-6">
      {wizardOpen ? (
        wizard
      ) : (
        <>
          {statusCard}
          <div className="grid gap-4 md:grid-cols-2">
            {slotCard('anchor')}
            {slotCard('test')}
          </div>
          {liveCard}
          {aiCard}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-6">
              {zipTable}
              {historyCard}
            </div>
            <div className="space-y-6">{rulesCard}</div>
          </div>
          {demo}
        </>
      )}
      </div>
    </div>
  );

  return content;
}

function extraDirsOf(s: RotState) {
  return s.settings.directories.filter((d) => d.selected && !d.required);
}

// ---------------------------------------------------------------------------
// End-of-cycle decision
// ---------------------------------------------------------------------------

function DecisionPanel({
  decision,
  mode,
  undone,
  isBaseline,
  aiNote,
  onApprove,
  onKeep,
}: {
  decision: Decision;
  mode: RotationSettings['mode'];
  undone: boolean;
  isBaseline: boolean;
  aiNote?: string | null;
  onApprove: () => void;
  onKeep: () => void;
}) {
  const conf = CONFIDENCE_META[decision.confidence];
  const isExtend = decision.outcome === 'extend';
  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-[#e3f4ea] p-4">
        <p className="text-base font-bold text-[#14362a]">{decision.headline}</p>
        <p className="mt-1 text-sm text-[#14362a]/80">{decision.reason}</p>
        {isBaseline && (
          <p className="mt-1 text-xs text-[#14362a]/70">Your listing stayed exactly as it was during the baseline. Only tracked links were added.</p>
        )}
        {aiNote && <p className="mt-1 text-xs text-[#14362a]/80"><Sparkles className="mr-1 inline h-3 w-3 text-[#23864f]" aria-hidden="true" />{aiNote}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Chip tone={conf.tone}>{conf.label}</Chip>
          <span className="text-xs text-[#14362a]/70">{conf.line}</span>
        </div>
      </div>
      {undone && mode === 'auto' && (
        <p className="text-xs text-[#181e25]/65">You undid the automatic change, so this waits for you.</p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onApprove}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#23864f] px-5 text-sm font-semibold text-white hover:bg-[#1c6d41]"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          {isExtend ? 'OK, keep measuring' : 'Approve change'}
        </button>
        {!isExtend && (
          <button
            type="button"
            onClick={onKeep}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-[#14362a] shadow-sm ring-1 ring-black/10 hover:bg-slate-50"
          >
            Keep both areas another cycle
          </button>
        )}
      </div>
      {!isExtend && (
        <p className="text-xs text-[#181e25]/60">Approving sends one edit to our team. They make it within 2 business days, then the next cycle starts.</p>
      )}
    </div>
  );
}
