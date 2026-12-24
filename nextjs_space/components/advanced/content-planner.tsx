'use client';

// Content Studio → Planner. A Meta Business Suite–style calendar for Facebook
// and Instagram: compose, schedule, drag to reschedule, post now.
// PREVIEW ONLY — the Meta connection is simulated, uploads stay in this browser
// and nothing is sent to Facebook or Instagram. Real publishing needs a Meta app
// (pages_manage_posts, pages_read_engagement, instagram_basic,
// instagram_content_publish), Meta App Review and stored Page tokens.
//
// Rules this screen enforces: Meta's limits (10 min–30 days for Facebook,
// Instagram media/caption/hashtag/carousel/GIF/100-per-24h), our safety checks
// on words written here, and Studio-approved text that is locked — if the Studio
// item changes or goes back to review, the post fails closed.

import { Fragment, useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  BookOpen,
  Bookmark,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock3,
  CopyPlus,
  Eye,
  Facebook,
  FastForward,
  Film,
  Flame,
  Globe,
  GripVertical,
  Heart,
  HeartHandshake,
  ImagePlus,
  Images,
  Instagram,
  Lightbulb,
  Link2,
  Loader2,
  Lock,
  MessageCircle,
  Moon,
  PenSquare,
  Play,
  PlugZap,
  Plus,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Trash2,
  Unplug,
  Upload,
  Users,
  Wand2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { CoachTour, GuideMeButton, emitCoachEvent } from '@/components/coach-tour';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Chip, DemoButton, DemoControls, SectionCard, Segmented } from '@/components/advanced/preview-kit';
import type { ContentItem } from '@/lib/advanced/content';
import type { PracticeFacts } from '@/lib/advanced/mock-data';
import { PREVIEW_EVENT } from '@/lib/advanced/store';
import {
  FORMAT_META,
  INTENTS,
  INTENT_META,
  LIMITS,
  NETWORKS,
  NETWORK_META,
  QUIET_LABEL,
  RATIO_CLASS,
  SAMPLE_MEDIA,
  STATE_META,
  STATUS_LABEL,
  THEME_LIBRARY,
  activeTimes,
  addDaysKey,
  addMonthsKey,
  atLocal,
  bestOpenSlot,
  blankPost,
  blockers,
  captionFor,
  dayLabel,
  displayState,
  draftsFromTheme,
  duplicatePost,
  fileTypeFrom,
  fillSlots,
  finishPublish,
  firstLine,
  guardrailReport,
  isQuietHour,
  handleFrom,
  hashtagCount,
  igUsage,
  intentMix,
  loadPlanner,
  localDayKey,
  markPublishing,
  monthGrid,
  moveToDay,
  newPostId,
  nextActiveSlot,
  postFromStudio,
  publishDue,
  readyReminder,
  reschedule,
  sameMonth,
  sampleResultsByIntent,
  saveAs,
  savePlanner,
  seedPlanner,
  setArchived,
  startOfWeek,
  streakWeeks,
  studioLinkProblem,
  syncStudioText,
  themeById,
  timeLabel,
  timeValue,
  validatePost,
  weekDays,
  weekSummary,
  whenLabel,
  type DisplayState,
  type MediaRatio,
  type MetaConnections,
  type PlannerFormat,
  type PlannerIntent,
  type PlannerIssue,
  type PlannerMedia,
  type PlannerNetwork,
  type PlannerPost,
  type PlannerState,
  type ValidateCtx,
} from '@/lib/advanced/planner';

export interface ContentPlannerProps {
  facts: PracticeFacts;
  studioItems: ContentItem[];
  onStudioPosted: (contentItemId: string) => void;
  onOpenStudioItem: (contentItemId: string) => void;
}

type View = 'week' | 'month';
type Ctx = Omit<ValidateCtx, 'mode'>;

const NET_ICON: Record<PlannerNetwork, LucideIcon> = { facebook: Facebook, instagram: Instagram };
const NET_TEXT: Record<PlannerNetwork, string> = { facebook: 'text-[#1877F2]', instagram: 'text-[#D62976]' };
const NET_BG: Record<PlannerNetwork, string> = { facebook: 'bg-[#1877F2]/10', instagram: 'bg-[#D62976]/10' };
// Every card state has an icon and a word, so colour is never the only cue.
const STATE_ICON: Record<DisplayState, LucideIcon> = {
  draft: PenSquare,
  needs_review: AlertTriangle,
  scheduled: Clock3,
  publishing: Loader2,
  published: CheckCircle2,
  failed: CircleAlert,
  archived: Archive,
};
const STATE_TEXT: Record<DisplayState, string> = {
  draft: 'text-slate-500',
  needs_review: 'text-amber-700',
  scheduled: 'text-sky-700',
  publishing: 'text-[#23864f]',
  published: 'text-emerald-700',
  failed: 'text-red-700',
  archived: 'text-slate-500',
};
const STATE_DOT: Record<DisplayState, string> = {
  draft: 'bg-slate-400',
  needs_review: 'bg-amber-500',
  scheduled: 'bg-sky-500',
  publishing: 'bg-[#23864f]',
  published: 'bg-emerald-500',
  failed: 'bg-red-500',
  archived: 'bg-slate-300',
};
const INTENT_ICON: Record<PlannerIntent, LucideIcon> = {
  book: CalendarCheck,
  trust: HeartHandshake,
  educate: BookOpen,
  community: Users,
};
const FILTER_STATES: DisplayState[] = ['draft', 'needs_review', 'scheduled', 'published', 'failed', 'archived'];
const HOUR = 3_600_000;
const selectCls =
  'min-h-[44px] rounded-xl bg-white px-3 text-sm font-semibold text-[#14362a] ring-1 ring-black/10 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]';

const primaryBtn =
  'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#23864f] px-4 text-sm font-semibold text-white hover:bg-[#1c6d41] disabled:cursor-not-allowed disabled:opacity-50';
const secondaryBtn =
  'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white px-4 text-sm font-semibold text-[#14362a] ring-1 ring-black/10 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';
const iconBtn =
  'inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#14362a] ring-1 ring-black/10 hover:bg-slate-50';

// Current time, shifted by the demo "skip ahead" offset. Only called from effects/handlers.
function isoWithOffset(offsetMs: number): string {
  return new Date(Date.now() + offsetMs).toISOString();
}

function postTime(p: PlannerPost): string | undefined {
  return p.status === 'published' && p.publishedAt ? p.publishedAt : p.scheduledFor;
}

function movable(p: PlannerPost): boolean {
  return p.status === 'draft' || p.status === 'scheduled' || p.status === 'failed';
}

// Pick a time on a given day: the first active time still ahead, else the next one.
function slotOnDay(networks: PlannerNetwork[], key: string, nowIso: string): string {
  const floor = new Date(nowIso).getTime() + 30 * 60_000;
  for (const t of activeTimes(networks, key)) {
    const iso = atLocal(key, `${t.hour < 10 ? '0' : ''}${t.hour}:00`);
    if (new Date(iso).getTime() >= floor) return iso;
  }
  return nextActiveSlot(networks, nowIso);
}

function nearestRatio(w: number, h: number): MediaRatio {
  if (!w || !h) return '1:1';
  const r = w / h;
  const options: [MediaRatio, number][] = [['1:1', 1], ['4:5', 0.8], ['16:9', 16 / 9], ['9:16', 9 / 16]];
  return options.reduce((best, cur) => (Math.abs(cur[1] - r) < Math.abs(best[1] - r) ? cur : best))[0];
}

function probeRatio(url: string, kind: 'image' | 'video'): Promise<MediaRatio> {
  return new Promise((resolve) => {
    const done = (w: number, h: number) => resolve(nearestRatio(w, h));
    const timer = window.setTimeout(() => resolve(kind === 'video' ? '9:16' : '1:1'), 4000);
    if (kind === 'image') {
      const img = new window.Image();
      img.onload = () => {
        window.clearTimeout(timer);
        done(img.naturalWidth, img.naturalHeight);
      };
      img.onerror = () => {
        window.clearTimeout(timer);
        resolve('1:1');
      };
      img.src = url;
    } else {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = () => {
        window.clearTimeout(timer);
        done(v.videoWidth, v.videoHeight);
      };
      v.onerror = () => {
        window.clearTimeout(timer);
        resolve('9:16');
      };
      v.src = url;
    }
  });
}

function postLabel(p: PlannerPost): string {
  return p.title || firstLine(captionFor(p, p.networks[0] ?? 'facebook'), 48) || (p.media.length ? `${p.media.length} media` : 'Untitled post');
}

function netList(nets: PlannerNetwork[]): string {
  return nets.map((n) => NETWORK_META[n].label).join(' + ') || 'No network';
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

export function ContentPlanner({ facts, studioItems, onStudioPosted, onOpenStudioItem }: ContentPlannerProps) {
  const [state, setState] = useState<PlannerState | null>(null);
  const [nowMs, setNowMs] = useState(0);
  const [view, setView] = useState<View>('week');
  const [anchor, setAnchor] = useState('');
  const [filter, setFilter] = useState<'all' | PlannerNetwork>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | PlannerFormat>('all');
  const [stateFilter, setStateFilter] = useState<'all' | DisplayState>('all');
  const [selectedDay, setSelectedDay] = useState<string | null>(null); // phone month view: day whose posts list below the grid
  const [composer, setComposer] = useState<{ post: PlannerPost; isNew: boolean } | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [connectNet, setConnectNet] = useState<PlannerNetwork | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropKey, setDropKey] = useState<string | null>(null);
  const stateRef = useRef<PlannerState | null>(null);
  const timers = useRef<number[]>([]);
  const live = useRef({ facts, studioItems, onStudioPosted });

  useEffect(() => {
    live.current = { facts, studioItems, onStudioPosted };
  }, [facts, studioItems, onStudioPosted]);

  const commit = useCallback((next: PlannerState) => {
    stateRef.current = next;
    setState(next);
    savePlanner(next);
  }, []);

  // Toasts + hand-off to Content Studio for anything that just went out.
  const announce = useCallback((published: PlannerPost[], failed: PlannerPost[]) => {
    for (const p of published) {
      if (p.source === 'studio' && p.contentItemId) live.current.onStudioPosted(p.contentItemId);
    }
    if (published.length) {
      toast.success(published.length === 1 ? `Posted to ${netList(published[0].networks)}` : `${published.length} posts went out`, {
        description: `${published.map(postLabel).join(' · ')}. Preview only: nothing was sent to Meta.`,
      });
    }
    if (failed.length) {
      toast.error(failed.length === 1 ? 'A post did not go out' : `${failed.length} posts did not go out`, {
        description: failed[0].failReason || 'Open it in the planner to see why.',
      });
    }
  }, []);

  // Publish what is due. includeStuck also finishes posts left "Publishing..."
  // when the page was closed mid-send.
  const runDue = useCallback(
    (s: PlannerState, nowIso: string, includeStuck: boolean): { next: PlannerState; count: number } => {
      const { facts: f, studioItems: items } = live.current;
      let base = s;
      const extraPublished: PlannerPost[] = [];
      const extraFailed: PlannerPost[] = [];
      if (includeStuck && s.posts.some((p) => p.status === 'publishing')) {
        let posts = s.posts;
        for (const p of s.posts.filter((x) => x.status === 'publishing')) {
          const done = finishPublish(
            p,
            { nowIso, connections: s.connections, posts, facts: f, studioItems: items, igExternalUsed: s.igExternalUsed },
            false,
            nowIso,
          );
          posts = posts.map((x) => (x.id === p.id ? done : x));
          (done.status === 'published' ? extraPublished : extraFailed).push(done);
        }
        base = { ...s, posts };
      }
      const res = publishDue(base, { nowIso, facts: f, studioItems: items });
      const published = [...extraPublished, ...res.published];
      const failed = [...extraFailed, ...res.failed];
      if (published.length || failed.length) announce(published, failed);
      return { next: res.state, count: published.length + failed.length };
    },
    [announce],
  );

  useEffect(() => {
    const init = () => {
      const base = loadPlanner() ?? seedPlanner(new Date().toISOString(), live.current.facts);
      stateRef.current = base;
      const nowIso = new Date(Date.now() + base.clockOffsetMs).toISOString();
      const { next } = runDue(base, nowIso, true);
      commit(next);
      setNowMs(new Date(nowIso).getTime());
      setAnchor(localDayKey(nowIso));
    };
    init();
    // "Reset sample" elsewhere clears our key — start over from the seed.
    const onPreview = () => {
      if (!loadPlanner()) init();
    };
    window.addEventListener(PREVIEW_EVENT, onPreview);
    const tick = window.setInterval(() => {
      const s = stateRef.current;
      if (!s) return;
      const nowIso = new Date(Date.now() + s.clockOffsetMs).toISOString();
      setNowMs(new Date(nowIso).getTime());
      const { next } = runDue(s, nowIso, false);
      if (next !== s) commit(next);
    }, 30_000);
    const pending = timers.current;
    return () => {
      window.clearInterval(tick);
      window.removeEventListener(PREVIEW_EVENT, onPreview);
      pending.forEach((t) => window.clearTimeout(t));
    };
  }, [commit, runDue]);

  // ---- Handler helpers (clock + context are read at call time) ------------
  const clock = (): string => isoWithOffset(stateRef.current?.clockOffsetMs ?? 0);

  const ctxFor = (s: PlannerState, nowIso: string): Ctx => ({
    nowIso,
    connections: s.connections,
    posts: s.posts,
    facts: live.current.facts,
    studioItems: live.current.studioItems,
    igExternalUsed: s.igExternalUsed,
  });

  const upsert = (post: PlannerPost) => {
    const s = stateRef.current;
    if (!s) return;
    const exists = s.posts.some((p) => p.id === post.id);
    commit({ ...s, posts: exists ? s.posts.map((p) => (p.id === post.id ? post : p)) : [...s.posts, post] });
  };

  const connectedNets = (s: PlannerState): PlannerNetwork[] => NETWORKS.filter((n) => s.connections[n].connected);

  // ---- Create / edit --------------------------------------------------------
  // openNew(day) picks the best time on that day; openNew(undefined, slot) opens
  // the composer on an exact time (the in-calendar best-time hint).
  const openNew = (key?: string, slot?: { iso: string; networks: PlannerNetwork[] }) => {
    const s = stateRef.current;
    if (!s) return;
    const nowIso = clock();
    const connected = connectedNets(s);
    const nets = slot ? slot.networks.filter((n) => connected.includes(n)) : connected;
    const when = slot ? slot.iso : key ? slotOnDay(nets, key, nowIso) : nextActiveSlot(nets, nowIso);
    setNowMs(new Date(nowIso).getTime());
    setDetailId(null);
    setComposer({ post: blankPost(newPostId(), nowIso, nets.length ? nets : connected, when), isNew: true });
  };

  // Fill this week / month with approved Studio drafts that are not placed yet.
  const fillRange = (range: 'week' | 'month') => {
    const s = stateRef.current;
    if (!s) return;
    const nowIso = clock();
    const ready = live.current.studioItems
      .filter((i) => i.status === 'ready_to_post' && (i.channel === 'facebook' || i.channel === 'instagram'))
      .filter((i) => !s.posts.some((p) => p.contentItemId === i.id))
      .filter((i) => s.connections[i.channel === 'instagram' ? 'instagram' : 'facebook'].connected)
      .sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));
    const placed = fillSlots(s, ready, range, nowIso, newPostId);
    if (!placed.length) {
      toast.message(range === 'week' ? 'Nothing to place this week' : 'Nothing to place this month', {
        description: ready.length ? 'Every open day already has a post, or the only open times are in quiet hours.' : 'Approve drafts in Content Studio first — they show up here as Ready.',
      });
      return;
    }
    commit({ ...s, posts: [...s.posts, ...placed] });
    setNowMs(new Date(nowIso).getTime());
    setAnchor(localDayKey(placed[0].scheduledFor as string));
    toast.success(placed.length === 1 ? 'Placed 1 post' : `Placed ${placed.length} posts`, {
      description: `${placed.map((p) => whenLabel(p.scheduledFor as string)).join(' · ')}. Approved text, open days, active hours only.`,
    });
  };

  const setTheme = (weekStart: string, themeId: string) => {
    const s = stateRef.current;
    if (!s) return;
    const themes = { ...s.themes };
    if (themeId) themes[weekStart] = themeId;
    else delete themes[weekStart];
    commit({ ...s, themes });
  };

  const draftTheme = (weekStart: string) => {
    const s = stateRef.current;
    const theme = themeById(s?.themes[weekStart]);
    if (!s || !theme) return;
    const nowIso = clock();
    const drafts = draftsFromTheme(theme, weekStart, s, live.current.facts, nowIso, newPostId);
    commit({ ...s, posts: [...s.posts, ...drafts] });
    setNowMs(new Date(nowIso).getTime());
    setAnchor(weekStart);
    toast.success(`${drafts.length} drafts written for “${theme.question}”`, {
      description: 'Sample text, saved as drafts. Open each one, make it yours, then schedule. Drafts never post on their own.',
    });
  };

  const archive = (id: string, on: boolean) => {
    const s = stateRef.current;
    const p = s?.posts.find((x) => x.id === id);
    if (!s || !p) return;
    const wasScheduled = p.status === 'scheduled';
    commit({ ...s, posts: s.posts.map((x) => (x.id === id ? setArchived(x, on, facts.clinicianName, clock()) : x)) });
    setDetailId(null);
    toast.success(on ? 'Archived' : 'Restored', {
      description: on
        ? wasScheduled ? 'It will not post. It is kept as a draft under Status → Archived.' : 'Kept for reference under Status → Archived.'
        : 'Back in your planner as a draft.',
    });
  };

  const openEdit = (id: string) => {
    const p = stateRef.current?.posts.find((x) => x.id === id);
    if (!p || !movable(p)) return;
    setNowMs(new Date(clock()).getTime());
    setDetailId(null);
    setComposer({ post: { ...p, media: [...p.media], overrides: { ...p.overrides } }, isNew: false });
  };

  const scheduleFromStudio = (item: ContentItem) => {
    const nowIso = clock();
    const net: PlannerNetwork = item.channel === 'instagram' ? 'instagram' : 'facebook';
    const lead = new Date(item.scheduledFor).getTime() - new Date(nowIso).getTime();
    const when = lead >= LIMITS.minLeadMs && lead <= LIMITS.fbMaxLeadMs ? item.scheduledFor : nextActiveSlot([net], nowIso);
    setNowMs(new Date(nowIso).getTime());
    setComposer({ post: postFromStudio(newPostId(), item, nowIso, when), isNew: true });
  };

  const sendNow = (post: PlannerPost) => {
    const nowIso = clock();
    upsert(markPublishing({ ...post, scheduledFor: nowIso }, facts.clinicianName, nowIso));
    timers.current.push(
      window.setTimeout(() => {
        const s = stateRef.current;
        const cur = s?.posts.find((p) => p.id === post.id);
        if (!s || !cur || cur.status !== 'publishing') return;
        const at = clock();
        const done = finishPublish(cur, ctxFor(s, at), s.failNext, at);
        commit({ ...s, failNext: false, posts: s.posts.map((p) => (p.id === cur.id ? done : p)) });
        announce(done.status === 'published' ? [done] : [], done.status === 'failed' ? [done] : []);
      }, 1200),
    );
  };

  const submit = (kind: 'draft' | 'schedule' | 'now') => {
    const s = stateRef.current;
    if (!composer || !s) return;
    const nowIso = clock();
    const post = composer.post;
    if (kind !== 'draft') {
      const b = blockers(validatePost(post, { ...ctxFor(s, nowIso), mode: kind === 'now' ? 'now' : 'schedule' }));
      if (b.length) {
        toast.error('Fix this first', { description: b[0].message });
        return;
      }
    }
    if (kind === 'draft') {
      upsert(saveAs(post, 'draft', facts.clinicianName, nowIso, composer.isNew));
      toast.success('Draft saved', { description: 'Drafts never post. Schedule it when you are ready.' });
    } else if (kind === 'schedule' && post.scheduledFor) {
      upsert(saveAs(post, 'scheduled', facts.clinicianName, nowIso, composer.isNew));
      setAnchor(localDayKey(post.scheduledFor));
      toast.success('Scheduled', {
        description: `${whenLabel(post.scheduledFor)} · ${netList(post.networks)}. Preview only: nothing is sent to Meta.`,
      });
      emitCoachEvent('planner-scheduled');
    } else {
      sendNow(post);
      toast.message('Sending to Meta...', { description: 'Preview: this is simulated and takes a second.' });
    }
    setComposer(null);
  };

  // ---- Calendar actions -----------------------------------------------------
  const moveTo = (id: string, iso: string): boolean => {
    const s = stateRef.current;
    const p = s?.posts.find((x) => x.id === id);
    if (!s || !p || !movable(p)) return false;
    const nowIso = clock();
    let moved = reschedule(p, iso, facts.clinicianName, nowIso);
    if (p.status !== 'draft') {
      const b = blockers(validatePost(moved, { ...ctxFor(s, nowIso), mode: 'schedule' }));
      if (b.length) {
        toast.error('It can’t go there', { description: b[0].message });
        return false;
      }
      if (p.status === 'failed') moved = { ...moved, status: 'scheduled', failReason: undefined };
    }
    commit({ ...s, posts: s.posts.map((x) => (x.id === id ? moved : x)) });
    toast.success(p.status === 'draft' ? 'Draft moved' : 'Rescheduled', { description: whenLabel(iso) });
    return true;
  };

  const onDragStart = (e: DragEvent<HTMLElement>, id: string) => {
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
    setDragId(id);
  };

  const onDragEnd = () => {
    setDragId(null);
    setDropKey(null);
  };

  const onDropDay = (e: DragEvent<HTMLElement>, key: string) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || dragId;
    setDragId(null);
    setDropKey(null);
    const s = stateRef.current;
    const p = id ? s?.posts.find((x) => x.id === id) : undefined;
    if (!s || !p || !movable(p)) return;
    const nowIso = clock();
    if (key < localDayKey(nowIso)) {
      toast.error('That day has passed', { description: 'Drop it on today or a later day.' });
      return;
    }
    if (p.scheduledFor && localDayKey(p.scheduledFor) === key) return;
    const iso = p.scheduledFor ? moveToDay(p.scheduledFor, key) : slotOnDay(p.networks, key, nowIso);
    moveTo(p.id, iso);
  };

  const duplicate = (id: string) => {
    const s = stateRef.current;
    const p = s?.posts.find((x) => x.id === id);
    if (!s || !p) return;
    const nowIso = clock();
    let copy = duplicatePost(p, newPostId(), nowIso, facts.clinicianName);
    const lead = copy.scheduledFor ? new Date(copy.scheduledFor).getTime() - new Date(nowIso).getTime() : -1;
    if (lead < LIMITS.minLeadMs) copy = { ...copy, scheduledFor: nextActiveSlot(copy.networks, nowIso) };
    commit({ ...s, posts: [...s.posts, copy] });
    setDetailId(null);
    setComposer({ post: copy, isNew: false });
    toast.success('Copied as a draft', {
      description: p.source === 'studio' ? 'The copy is new words, so it gets the same safety checks as anything written here.' : 'Change what you need, then schedule it.',
    });
  };

  const remove = (id: string) => {
    const s = stateRef.current;
    if (!s) return;
    commit({ ...s, posts: s.posts.filter((p) => p.id !== id) });
    setDeleteId(null);
    setDetailId(null);
    toast.success('Deleted', { description: 'It will not post.' });
  };

  const retry = (id: string) => {
    const s = stateRef.current;
    const p = s?.posts.find((x) => x.id === id);
    if (!s || !p) return;
    const b = blockers(validatePost(p, { ...ctxFor(s, clock()), mode: 'now' }));
    if (b.length) {
      toast.error('Still blocked', { description: b[0].message });
      return;
    }
    setDetailId(null);
    sendNow(p);
    toast.message('Retrying...', { description: 'Preview: simulated send.' });
  };

  const takeNewText = (id: string) => {
    const s = stateRef.current;
    const p = s?.posts.find((x) => x.id === id);
    const item = p ? live.current.studioItems.find((i) => i.id === p.contentItemId) : undefined;
    if (!s || !p || !item || item.status !== 'ready_to_post') return;
    const next = syncStudioText(p, item, facts.clinicianName, clock());
    commit({ ...s, posts: s.posts.map((x) => (x.id === id ? next : x)) });
    toast.success('Updated to the approved text', { description: `Version ${item.version} from Content Studio.` });
  };

  // ---- Connections (simulated Facebook Login) -------------------------------
  const connect = (net: PlannerNetwork, accountName: string) => {
    const s = stateRef.current;
    if (!s) return;
    const nowIso = clock();
    commit({ ...s, connections: { ...s.connections, [net]: { connected: true, accountName, connectedAt: nowIso } } });
    setConnectNet(null);
    toast.success(`${NETWORK_META[net].label} connected`, { description: `${accountName} · simulated for this preview.` });
  };

  const disconnect = (net: PlannerNetwork) => {
    const s = stateRef.current;
    if (!s) return;
    const affected = s.posts.filter((p) => p.status === 'scheduled' && p.networks.includes(net)).length;
    commit({ ...s, connections: { ...s.connections, [net]: { connected: false } } });
    toast.message(`${NETWORK_META[net].label} disconnected`, {
      description: affected
        ? `${affected} scheduled ${affected === 1 ? 'post includes' : 'posts include'} ${NETWORK_META[net].label}. ${affected === 1 ? 'It' : 'They'} won’t go out until you reconnect.`
        : 'Nothing scheduled was affected.',
    });
  };

  // ---- Preview controls -----------------------------------------------------
  const skip = (ms: number, label: string) => {
    const s = stateRef.current;
    if (!s) return;
    const base = { ...s, clockOffsetMs: s.clockOffsetMs + ms };
    stateRef.current = base;
    const nowIso = new Date(Date.now() + base.clockOffsetMs).toISOString();
    const { next, count } = runDue(base, nowIso, false);
    commit(next);
    setNowMs(new Date(nowIso).getTime());
    if (!count) toast.message(label, { description: 'Nothing was due in that time.' });
  };

  const toggleFailNext = () => {
    const s = stateRef.current;
    if (!s) return;
    commit({ ...s, failNext: !s.failNext });
    toast.message(s.failNext ? 'Back to normal' : 'The next post will fail', {
      description: s.failNext ? 'Posts go out as usual.' : 'Like an expired Meta login. It stays in the planner as Failed, with Retry.',
    });
  };

  const fillInstagram = () => {
    const s = stateRef.current;
    if (!s) return;
    const nowIso = clock();
    const used = igUsage(s.posts, nowIso);
    commit({ ...s, igExternalUsed: { count: Math.max(0, LIMITS.igDailyMax - used), at: nowIso } });
    toast.message('Instagram’s 24-hour limit is full', {
      description: `Other apps used the rest of the ${LIMITS.igDailyMax} posts. Instagram posts in the next 24 hours are blocked.`,
    });
  };

  const resetPlanner = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    const nowIso = new Date().toISOString();
    commit(seedPlanner(nowIso, facts));
    setNowMs(new Date(nowIso).getTime());
    setAnchor(localDayKey(nowIso));
    setComposer(null);
    setDetailId(null);
    toast.success('Planner reset', { description: 'Sample posts and connections are back.' });
  };

  // ---- Render ---------------------------------------------------------------
  if (!state || !nowMs || !anchor) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-96 animate-pulse rounded-2xl bg-slate-100" />
      </div>
    );
  }

  const nowIso = new Date(nowMs).toISOString();
  const todayKey = localDayKey(nowIso);
  const ctx: Ctx = { nowIso, connections: state.connections, posts: state.posts, facts, studioItems, igExternalUsed: state.igExternalUsed };
  const days = view === 'week' ? weekDays(anchor) : monthGrid(anchor);
  // Card colour = review state (draft with a safety flag shows as "Needs review").
  const stateOf = new Map<string, DisplayState>();
  for (const p of state.posts) stateOf.set(p.id, displayState(p, validatePost(p, { ...ctx, mode: 'schedule' })));
  const byDay = new Map<string, PlannerPost[]>();
  for (const p of state.posts) {
    const t = postTime(p);
    if (!t || (filter !== 'all' && !p.networks.includes(filter))) continue;
    if (typeFilter !== 'all' && p.format !== typeFilter) continue;
    const st = stateOf.get(p.id) ?? p.status;
    if (stateFilter === 'all' ? st === 'archived' : st !== stateFilter) continue;
    const k = localDayKey(t);
    byDay.set(k, [...(byDay.get(k) ?? []), p]);
  }
  for (const list of byDay.values()) list.sort((a, b) => (postTime(a) ?? '').localeCompare(postTime(b) ?? ''));
  const rail = {
    streak: streakWeeks(state.posts, nowIso),
    week: weekSummary(state.posts, nowIso),
    mix: intentMix(state.posts, nowIso),
    results: sampleResultsByIntent(state.posts),
    hint: bestOpenSlot(state.posts, nowIso),
    archived: state.posts.filter((p) => p.archived).length,
  };
  const waiting = studioItems.filter((i) => (i.channel === 'facebook' || i.channel === 'instagram') && i.status !== 'ready_to_post' && i.status !== 'posted').length;
  const weekStarts = days.filter((_, i) => i % 7 === 0);

  const needsAttention = (p: PlannerPost): string | null => {
    if (p.status === 'failed') return p.failReason || 'Did not post.';
    if (p.status !== 'scheduled') return null;
    const off = p.networks.find((n) => !state.connections[n].connected);
    if (off) return `${NETWORK_META[off].label} is disconnected, so this won’t post.`;
    return studioLinkProblem(p, studioItems);
  };
  const attention = state.posts.filter((p) => needsAttention(p));
  const tray = studioItems
    .filter((i) => i.status === 'ready_to_post' && (i.channel === 'facebook' || i.channel === 'instagram'))
    .filter((i) => !state.posts.some((p) => p.contentItemId === i.id))
    .sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));
  const rangeLabel =
    view === 'week'
      ? `${dayLabel(days[0], { month: 'short', day: 'numeric' })} – ${dayLabel(days[6], { month: 'short', day: 'numeric', year: 'numeric' })}`
      : dayLabel(anchor, { month: 'long', year: 'numeric' });
  const detail = detailId ? state.posts.find((p) => p.id === detailId) ?? null : null;
  const deleting = deleteId ? state.posts.find((p) => p.id === deleteId) ?? null : null;
  const noneConnected = !NETWORKS.some((n) => state.connections[n].connected);
  const reminder = readyReminder(tray.length, waiting);
  const fillReason = noneConnected ? 'Connect Facebook or Instagram first.' : tray.length === 0 ? 'Approve drafts in Content Studio first.' : null;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const dayProps = (key: string) => ({
    dayKey: key,
    posts: byDay.get(key) ?? [],
    stateOf,
    isToday: key === todayKey,
    isPast: key < todayKey,
    isDropTarget: dropKey === key && Boolean(dragId),
    dragId,
    attentionFor: needsAttention,
    onOpen: (id: string) => setDetailId(id),
    onAdd: () => openNew(key),
    onDragStart,
    onDragEnd,
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!dragId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (dropKey !== key) setDropKey(key);
    },
    onDrop: (e: DragEvent<HTMLElement>) => onDropDay(e, key),
  });

  return (
    <div className="space-y-4">
      <CoachTour tourId="planner-schedule-guide" />

      <ConnectionsBar connections={state.connections} onConnect={setConnectNet} onDisconnect={disconnect} />

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-4">
      <div className="space-y-4">
      {attention.length > 0 && (
        <div className="rounded-2xl bg-red-50 p-3 ring-1 ring-red-200 sm:p-4" role="status">
          <p className="flex items-center gap-2 text-sm font-semibold text-red-800">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            {attention.length === 1 ? '1 post needs you' : `${attention.length} posts need you`}
          </p>
          <ul className="mt-2 space-y-1.5">
            {attention.slice(0, 4).map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setDetailId(p.id)}
                  className="flex min-h-[44px] w-full items-center gap-2 rounded-xl bg-white px-3 py-2 text-left text-sm ring-1 ring-red-100 hover:bg-red-50/60"
                >
                  <NetIcons nets={p.networks} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-[#181e25]">{postLabel(p)}</span>
                    <span className="block text-xs text-red-700">{needsAttention(p)}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tray.length > 0 && (
        <SectionCard
          eyebrow="Approved in Content Studio"
          title={`${tray.length} ready to schedule`}
          action={<Chip tone="blue">Text is locked</Chip>}
        >
          <p className="mb-3 text-sm text-[#14362a]/80">
            You already approved these words. Pick a time and they go out exactly as approved. To change the text, edit it in Content Studio. It goes back to review first.
          </p>
          <div className="mb-3 flex flex-col gap-2 rounded-xl bg-[#f3faf6] p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[#14362a]">
              <span className="font-semibold text-[#181e25]">Sunday reminder · </span>
              {reminder}
            </p>
            <button type="button" onClick={() => fillRange('week')} disabled={Boolean(fillReason)} title={fillReason ?? undefined} className={cn(primaryBtn, 'shrink-0')}>
              <Wand2 className="h-4 w-4" aria-hidden="true" /> Fill this week
            </button>
          </div>
          <ul className="space-y-2">
            {tray.map((item) => {
              const net: PlannerNetwork = item.channel === 'instagram' ? 'instagram' : 'facebook';
              const Icon = NET_ICON[net];
              return (
                <li key={item.id} className="flex flex-col gap-2 rounded-xl bg-slate-50 p-3 sm:flex-row sm:items-center">
                  <span className={cn('inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', NET_BG[net])}>
                    <Icon className={cn('h-4 w-4', NET_TEXT[net])} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#181e25]">{item.title}</p>
                    <p className="truncate text-xs text-[#14362a]/70">
                      {NETWORK_META[net].label} · planned {whenLabel(item.scheduledFor)} · v{item.version}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => onOpenStudioItem(item.id)} className={cn(secondaryBtn, 'flex-1 sm:flex-none')}>
                      <Eye className="h-4 w-4" aria-hidden="true" /> View
                    </button>
                    <button
                      type="button"
                      onClick={() => scheduleFromStudio(item)}
                      disabled={!state.connections[net].connected}
                      title={state.connections[net].connected ? undefined : `Connect ${NETWORK_META[net].label} first`}
                      className={cn(primaryBtn, 'flex-1 sm:flex-none')}
                    >
                      <CalendarClock className="h-4 w-4" aria-hidden="true" /> Schedule
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </SectionCard>
      )}

      <section className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5 sm:p-4" aria-label="Planner calendar">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" data-coach="pl-create" onClick={() => openNew()} className={primaryBtn}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Create post
            </button>
            <GuideMeButton tourId="planner-schedule-guide" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented<View>
              value={view}
              onChange={setView}
              label="Calendar view"
              className="sm:w-auto"
              options={[
                { value: 'week', label: 'Week' },
                { value: 'month', label: 'Month' },
              ]}
            />
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={view === 'week' ? 'Previous week' : 'Previous month'}
                onClick={() => setAnchor(view === 'week' ? addDaysKey(anchor, -7) : addMonthsKey(anchor, -1))}
                className={iconBtn}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => setAnchor(todayKey)} className={secondaryBtn}>
                Today
              </button>
              <button
                type="button"
                aria-label={view === 'week' ? 'Next week' : 'Next month'}
                onClick={() => setAnchor(view === 'week' ? addDaysKey(anchor, 7) : addMonthsKey(anchor, 1))}
                className={iconBtn}
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <Segmented<'all' | PlannerNetwork>
              value={filter}
              onChange={setFilter}
              label="Show network"
              className="sm:w-auto"
              options={[
                { value: 'all', label: 'All' },
                { value: 'facebook', label: <><Facebook className="h-4 w-4 text-[#1877F2]" aria-hidden="true" /> Facebook</> },
                { value: 'instagram', label: <><Instagram className="h-4 w-4 text-[#D62976]" aria-hidden="true" /> Instagram</> },
              ]}
            />
            <label className="sr-only" htmlFor="pl-type-filter">Content type</label>
            <select id="pl-type-filter" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as 'all' | PlannerFormat)} className={selectCls}>
              <option value="all">Content type: all</option>
              {(Object.keys(FORMAT_META) as PlannerFormat[]).map((f) => (
                <option key={f} value={f}>{FORMAT_META[f].label}</option>
              ))}
            </select>
            <label className="sr-only" htmlFor="pl-state-filter">Status</label>
            <select id="pl-state-filter" value={stateFilter} onChange={(e) => setStateFilter(e.target.value as 'all' | DisplayState)} className={selectCls}>
              <option value="all">Status: all</option>
              {FILTER_STATES.map((s) => (
                <option key={s} value={s}>{STATE_META[s].label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="text-base font-bold text-[#181e25]">{rangeLabel}</h3>
          <p className="text-xs text-[#14362a]/70">
            <span className="hidden sm:inline">Drag a post to another day to move it. </span>Times in {tz}.
          </p>
        </div>

        {noneConnected && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <PlugZap className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Connect Facebook or Instagram above to schedule. You can still write drafts.
          </p>
        )}

        {view === 'week' ? (
          <>
            <ThemeBar weekStart={startOfWeek(days[0])} themeId={state.themes[startOfWeek(days[0])]} past={addDaysKey(startOfWeek(days[0]), 6) < todayKey} onChange={setTheme} onDraft={draftTheme} className="mt-3" />
            <div className="-mx-3 mt-3 flex snap-x snap-mandatory gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-7">
              {days.map((key) => (
                <WeekDay
                  key={key}
                  {...dayProps(key)}
                  hint={rail.hint && localDayKey(rail.hint.iso) === key ? rail.hint : null}
                  onHint={(h) => openNew(undefined, { iso: h.iso, networks: [h.network] })}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="mt-3">
            <div className="grid grid-cols-7 gap-1 pb-1 text-center text-xs font-semibold uppercase tracking-wide text-[#14362a]/60 sm:text-xs">
              {days.slice(0, 7).map((k) => (
                <span key={k}>{dayLabel(k, { weekday: 'short' })}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {weekStarts.map((ws, row) => (
                <Fragment key={ws}>
                  <ThemeBar weekStart={ws} themeId={state.themes[ws]} past={addDaysKey(ws, 6) < todayKey} onChange={setTheme} onDraft={draftTheme} compact className={cn('col-span-7', row > 0 && 'mt-1')} />
                  {days.slice(row * 7, row * 7 + 7).map((key) => (
                    <MonthDay
                      key={key}
                      {...dayProps(key)}
                      inMonth={sameMonth(key, anchor)}
                      selected={selectedDay === key}
                      onPickDay={() => setSelectedDay(key)}
                      onOpenWeek={() => {
                        setAnchor(key);
                        setView('week');
                      }}
                    />
                  ))}
                </Fragment>
              ))}
            </div>
            {selectedDay && (
              <div className="mt-3 rounded-xl bg-slate-50 p-3 sm:hidden" aria-live="polite">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#181e25]">{dayLabel(selectedDay, { weekday: 'long', month: 'short', day: 'numeric' })}</p>
                  <button type="button" onClick={() => openNew(selectedDay)} className={cn(secondaryBtn, 'min-h-[36px] px-3 text-xs')}>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add
                  </button>
                </div>
                {(byDay.get(selectedDay) ?? []).length === 0 ? (
                  <p className="mt-2 text-xs text-[#14362a]/60">Nothing planned this day.</p>
                ) : (
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {(byDay.get(selectedDay) ?? []).map((p) => (
                      <li key={p.id}>
                        <PostCard post={p} state={stateOf.get(p.id) ?? p.status} attention={needsAttention(p)} onOpen={() => setDetailId(p.id)} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}

        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#14362a]/70" aria-label="Card colors">
          {FILTER_STATES.map((s) => {
            const Icon = STATE_ICON[s];
            return (
              <li key={s} className="flex items-center gap-1.5">
                <span className={cn('h-3 w-1 rounded-full border-l-4', STATE_META[s].bar)} aria-hidden="true" />
                <Icon className={cn('h-3 w-3', STATE_TEXT[s])} aria-hidden="true" />
                {STATE_META[s].label}
              </li>
            );
          })}
        </ul>
      </section>
      </div>

      <ThisWeekRail
        rail={rail}
        connections={state.connections}
        reminder={reminder}
        fillReason={fillReason}
        onFill={fillRange}
        onConnect={setConnectNet}
        onHint={(h) => openNew(undefined, { iso: h.iso, networks: [h.network] })}
        onShowArchived={() => setStateFilter('archived')}
      />
      </div>

      <DemoControls>
        <DemoButton onClick={() => skip(HOUR, 'One hour later')}>
          <FastForward className="h-4 w-4" aria-hidden="true" /> Skip ahead 1 hour
        </DemoButton>
        <DemoButton onClick={() => skip(24 * HOUR, 'One day later')}>
          <FastForward className="h-4 w-4" aria-hidden="true" /> Skip ahead 1 day
        </DemoButton>
        <DemoButton onClick={toggleFailNext}>
          <CircleAlert className="h-4 w-4" aria-hidden="true" /> {state.failNext ? 'Stop failing posts' : 'Make the next post fail'}
        </DemoButton>
        <DemoButton onClick={fillInstagram}>
          <Instagram className="h-4 w-4" aria-hidden="true" /> Fill Instagram’s 24-hour limit
        </DemoButton>
        <DemoButton onClick={resetPlanner}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Reset planner
        </DemoButton>
      </DemoControls>
      {state.clockOffsetMs > 0 && (
        <p className="-mt-2 text-xs text-[#1c6d41]">Preview clock is {Math.round(state.clockOffsetMs / HOUR)} h ahead: {whenLabel(nowIso)}.</p>
      )}

      <Sheet open={Boolean(composer)} onOpenChange={(o) => !o && setComposer(null)}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 overflow-hidden bg-white p-0 sm:max-w-2xl"
          onInteractOutside={(e) => {
            if ((e.target as HTMLElement)?.closest?.('[data-coach-tour-root]')) e.preventDefault();
          }}
        >
          {composer && (
            <Composer
              key={composer.post.id}
              post={composer.post}
              isNew={composer.isNew}
              ctx={ctx}
              onChange={(post) => setComposer((c) => (c ? { ...c, post } : c))}
              onSubmit={submit}
              onConnect={(net) => setConnectNet(net)}
              onEditInStudio={(id) => {
                setComposer(null);
                onOpenStudioItem(id);
              }}
            />
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={Boolean(detail)} onOpenChange={(o) => !o && setDetailId(null)}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 overflow-hidden bg-white p-0 sm:max-w-xl"
          onInteractOutside={(e) => {
            if ((e.target as HTMLElement)?.closest?.('[data-coach-tour-root]')) e.preventDefault();
          }}
        >
          {detail && (
            <PostDetail
              key={`${detail.id}-${detail.status}-${detail.scheduledFor ?? ''}`}
              post={detail}
              ctx={ctx}
              problem={needsAttention(detail)}
              onEdit={() => openEdit(detail.id)}
              onDuplicate={() => duplicate(detail.id)}
              onDelete={() => setDeleteId(detail.id)}
              onMove={(iso) => moveTo(detail.id, iso)}
              onRetry={() => retry(detail.id)}
              onTakeNewText={() => takeNewText(detail.id)}
              onOpenStudio={(id) => {
                setDetailId(null);
                onOpenStudioItem(id);
              }}
              onConnect={(net) => setConnectNet(net)}
              onArchive={(on) => archive(detail.id, on)}
            />
          )}
        </SheetContent>
      </Sheet>

      <ConnectDialog
        net={connectNet}
        facts={facts}
        onClose={() => setConnectNet(null)}
        onConnect={connect}
      />

      <Dialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this post?</DialogTitle>
            <DialogDescription>
              {deleting?.status === 'scheduled'
                ? `It is scheduled for ${deleting.scheduledFor ? whenLabel(deleting.scheduledFor) : 'later'}. Deleting it means it will not post.`
                : 'This removes it from your planner.'}
              {deleting?.source === 'studio' ? ' The approved item stays in Content Studio under Ready to post.' : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setDeleteId(null)} className={secondaryBtn}>
              Keep it
            </button>
            <button
              type="button"
              onClick={() => deleting && remove(deleting.id)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete post
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------

// One patient question per week. "Draft from theme" writes sample drafts onto
// that week's open days; nothing is scheduled until you say so.
function ThemeBar({
  weekStart,
  themeId,
  past,
  compact,
  className,
  onChange,
  onDraft,
}: {
  weekStart: string;
  themeId?: string;
  past: boolean;
  compact?: boolean;
  className?: string;
  onChange: (weekStart: string, themeId: string) => void;
  onDraft: (weekStart: string) => void;
}) {
  const theme = themeById(themeId);
  const Icon = theme ? INTENT_ICON[theme.intent] : Lightbulb;
  const id = `pl-theme-${weekStart}`;
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2 rounded-xl px-2 py-1.5',
        theme ? 'bg-[#f3faf6] ring-1 ring-[#23864f]/15' : 'bg-slate-50 ring-1 ring-black/5',
        compact ? 'text-xs' : 'text-sm',
        className,
      )}
    >
      <Icon className={cn('h-4 w-4 shrink-0', theme ? 'text-[#23864f]' : 'text-slate-400')} aria-hidden="true" />
      <label htmlFor={id} className="shrink-0 font-semibold text-[#14362a]/70">
        {compact ? `Wk of ${dayLabel(weekStart, { month: 'short', day: 'numeric' })}` : 'This week answers'}
      </label>
      <select
        id={id}
        value={themeId ?? ''}
        disabled={past}
        onChange={(e) => onChange(weekStart, e.target.value)}
        className={cn(selectCls, 'min-w-0 flex-1 truncate disabled:opacity-60', compact ? 'min-h-[36px] px-2 text-xs' : '')}
      >
        <option value="">{past ? 'No theme' : 'Pick a patient question…'}</option>
        {THEME_LIBRARY.map((t) => (
          <option key={t.id} value={t.id}>{t.question}</option>
        ))}
      </select>
      {theme && (
        <Chip tone={INTENT_META[theme.intent].tone} className="hidden sm:inline-flex">
          {INTENT_META[theme.intent].label}
        </Chip>
      )}
      <button
        type="button"
        onClick={() => onDraft(weekStart)}
        disabled={!theme || past}
        title={!theme ? 'Pick a theme first' : past ? 'This week has passed' : `Write ${theme.drafts.length} sample drafts for this week`}
        className={cn(secondaryBtn, compact ? 'min-h-[36px] px-2.5 text-xs' : '')}
      >
        <Wand2 className="h-4 w-4" aria-hidden="true" /> Draft from theme
      </button>
    </div>
  );
}

// Right rail — the rhythm of this week at a glance.
function ThisWeekRail({
  rail,
  connections,
  reminder,
  fillReason,
  onFill,
  onConnect,
  onHint,
  onShowArchived,
}: {
  rail: {
    streak: number;
    week: ReturnType<typeof weekSummary>;
    mix: ReturnType<typeof intentMix>;
    results: ReturnType<typeof sampleResultsByIntent>;
    hint: ReturnType<typeof bestOpenSlot>;
    archived: number;
  };
  connections: PlannerState['connections'];
  reminder: string;
  fillReason: string | null;
  onFill: (range: 'week' | 'month') => void;
  onConnect: (n: PlannerNetwork) => void;
  onHint: (h: { iso: string; network: PlannerNetwork }) => void;
  onShowArchived: () => void;
}) {
  const total = INTENTS.reduce((s, i) => s + rail.mix.counts[i], 0);
  return (
    <aside className="mt-4 space-y-3 lg:sticky lg:top-4 lg:mt-0" aria-label="This week">
      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">This week</p>
        <div className="mt-2 flex items-start gap-3">
          <span className={cn('inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', rail.streak > 0 ? 'bg-orange-50 text-orange-600' : 'bg-slate-100 text-slate-400')}>
            <Flame className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-lg font-bold leading-tight text-[#181e25]">
              {rail.streak > 0 ? `${rail.streak}-week streak` : 'No streak yet'}
            </p>
            <p className="text-xs text-[#14362a]/70">
              {rail.streak > 0 ? `${rail.streak} ${rail.streak === 1 ? 'week' : 'weeks'} posting at least twice · rolls into Growth Score` : 'Post twice this week to start one · rolls into Growth Score'}
            </p>
          </div>
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-sky-50 p-2">
            <dt className="text-[11px] font-medium text-sky-800">Scheduled</dt>
            <dd className="text-lg font-bold tabular-nums text-sky-800">{rail.week.scheduled}</dd>
          </div>
          <div className="rounded-xl bg-emerald-50 p-2">
            <dt className="text-[11px] font-medium text-emerald-800">Posted</dt>
            <dd className="text-lg font-bold tabular-nums text-emerald-800">{rail.week.posted}</dd>
          </div>
          <div className={cn('rounded-xl p-2', rail.week.gapDays.length ? 'bg-amber-50' : 'bg-slate-50')}>
            <dt className={cn('text-[11px] font-medium', rail.week.gapDays.length ? 'text-amber-800' : 'text-[#14362a]/70')}>Open days</dt>
            <dd className={cn('text-lg font-bold tabular-nums', rail.week.gapDays.length ? 'text-amber-800' : 'text-[#14362a]/70')}>{rail.week.gapDays.length}</dd>
          </div>
        </dl>
        {rail.week.gapDays.length > 0 && (
          <p className="mt-2 text-xs text-[#14362a]/70">Nothing yet on {rail.week.gapDays.map((k) => dayLabel(k, { weekday: 'short' })).join(', ')}.</p>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => onFill('week')} disabled={Boolean(fillReason)} title={fillReason ?? undefined} className={cn(primaryBtn, 'px-2')}>
            <Wand2 className="h-4 w-4" aria-hidden="true" /> Fill this week
          </button>
          <button type="button" onClick={() => onFill('month')} disabled={Boolean(fillReason)} title={fillReason ?? undefined} className={cn(secondaryBtn, 'px-2')}>
            Fill this month
          </button>
        </div>
        <p className="mt-2 text-xs text-[#14362a]/70">{fillReason ?? `${reminder} Fill places approved text on open days, active hours only, never ${QUIET_LABEL}.`}</p>
      </section>

      {rail.hint && (
        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">Next best time</p>
          <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-[#181e25]">
            <NetIcons nets={[rail.hint.network]} />
            {whenLabel(rail.hint.iso)}
          </p>
          <p className="text-xs text-[#14362a]/70">Your {NETWORK_META[rail.hint.network].label} followers are most active then, and the slot is open.</p>
          <button type="button" onClick={() => onHint(rail.hint as { iso: string; network: PlannerNetwork })} className={cn(secondaryBtn, 'mt-2 w-full')}>
            <CalendarClock className="h-4 w-4" aria-hidden="true" /> Schedule for this time
          </button>
        </section>
      )}

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">Post mix · last 4 weeks + scheduled</p>
        <ul className="mt-2 space-y-1.5">
          {INTENTS.map((i) => {
            const Icon = INTENT_ICON[i];
            const n = rail.mix.counts[i];
            const pct = total ? Math.round((n / total) * 100) : 0;
            return (
              <li key={i} className="text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold text-[#14362a]">
                    <Icon className="h-3.5 w-3.5 text-[#23864f]" aria-hidden="true" /> {INTENT_META[i].label}
                  </span>
                  <span className="tabular-nums text-[#14362a]/70">{n} · {pct}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                  <div className="h-full rounded-full bg-[#23864f]" style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
        {rail.mix.nudge && (
          <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
            <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {rail.mix.nudge}
          </p>
        )}
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">Results by intent · sample</p>
        <table className="mt-2 w-full text-xs">
          <thead>
            <tr className="text-left text-[#14362a]/60">
              <th scope="col" className="pb-1 font-medium">Intent</th>
              <th scope="col" className="pb-1 text-right font-medium">Posts</th>
              <th scope="col" className="pb-1 text-right font-medium">Reach</th>
              <th scope="col" className="pb-1 text-right font-medium">Result</th>
            </tr>
          </thead>
          <tbody>
            {rail.results.map((r) => (
              <tr key={r.intent} className="border-t border-black/5">
                <td className="py-1.5 font-semibold text-[#14362a]">{INTENT_META[r.intent].label}</td>
                <td className="py-1.5 text-right tabular-nums text-[#14362a]/80">{r.posts}</td>
                <td className="py-1.5 text-right tabular-nums text-[#14362a]/80">{r.reach.toLocaleString('en-US')}</td>
                <td className="py-1.5 text-right tabular-nums text-[#14362a]/80">
                  {r.actions} <span className="text-[#14362a]/50">{INTENT_META[r.intent].result}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[11px] text-[#14362a]/60">Sample numbers sized to your posted history. The real version reads Meta insights.</p>
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">Connections</p>
        <ul className="mt-2 space-y-1.5">
          {NETWORKS.map((n) => {
            const c = connections[n];
            const Icon = NET_ICON[n];
            return (
              <li key={n} className="flex items-center gap-2 text-sm">
                <Icon className={cn('h-4 w-4 shrink-0', NET_TEXT[n])} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate font-medium text-[#181e25]">{NETWORK_META[n].label}</span>
                {c.connected ? (
                  <Chip tone="green">Connected</Chip>
                ) : (
                  <button type="button" onClick={() => onConnect(n)} className={cn(secondaryBtn, 'min-h-[36px] px-3 text-xs')}>
                    <PlugZap className="h-3.5 w-3.5" aria-hidden="true" /> Connect
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <button type="button" onClick={onShowArchived} disabled={!rail.archived} className="mt-3 flex min-h-[36px] w-full items-center gap-2 rounded-lg px-1 text-left text-xs font-semibold text-[#1c6d41] hover:underline disabled:cursor-default disabled:text-[#14362a]/50 disabled:no-underline">
          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
          {rail.archived ? `${rail.archived} archived · show` : 'Nothing archived'}
        </button>
      </section>
    </aside>
  );
}

function NetIcons({ nets, size = 'sm' }: { nets: PlannerNetwork[]; size?: 'sm' | 'xs' }) {
  return (
    <span role="img" aria-label={netList(nets)} className="inline-flex shrink-0 items-center gap-0.5">
      {nets.map((n) => {
        const Icon = NET_ICON[n];
        return <Icon key={n} className={cn(size === 'xs' ? 'h-3 w-3' : 'h-4 w-4', NET_TEXT[n])} aria-hidden="true" />;
      })}
    </span>
  );
}

function ConnectionsBar({
  connections,
  onConnect,
  onDisconnect,
}: {
  connections: MetaConnections;
  onConnect: (net: PlannerNetwork) => void;
  onDisconnect: (net: PlannerNetwork) => void;
}) {
  return (
    <section aria-label="Connected accounts" className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5 sm:p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-sm font-bold text-[#181e25]">Connected accounts</h3>
        <p className="text-xs text-[#14362a]/70">Simulated in this preview. Nothing is sent to Meta.</p>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {NETWORKS.map((net) => {
          const c = connections[net];
          const Icon = NET_ICON[net];
          return (
            <div key={net} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
              <span className={cn('inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', NET_BG[net])}>
                <Icon className={cn('h-5 w-5', NET_TEXT[net])} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-[#181e25]">
                  {NETWORK_META[net].label}
                  {c.connected && <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-label="Connected" />}
                </p>
                <p className="truncate text-xs text-[#14362a]/70">
                  {c.connected ? c.accountName || NETWORK_META[net].account : `No ${NETWORK_META[net].account} connected`}
                </p>
              </div>
              {c.connected ? (
                <button
                  type="button"
                  onClick={() => onDisconnect(net)}
                  aria-label={`Disconnect ${NETWORK_META[net].label}`}
                  className={cn(secondaryBtn, 'px-3')}
                >
                  <Unplug className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Disconnect</span>
                </button>
              ) : (
                <button type="button" onClick={() => onConnect(net)} className={cn(primaryBtn, 'px-3')}>
                  <PlugZap className="h-4 w-4" aria-hidden="true" /> Connect
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

interface DayProps {
  dayKey: string;
  posts: PlannerPost[];
  stateOf: Map<string, DisplayState>;
  isToday: boolean;
  isPast: boolean;
  isDropTarget: boolean;
  dragId: string | null;
  attentionFor: (p: PlannerPost) => string | null;
  onOpen: (id: string) => void;
  onAdd: () => void;
  onDragStart: (e: DragEvent<HTMLElement>, id: string) => void;
  onDragEnd: () => void;
  onDragOver: (e: DragEvent<HTMLElement>) => void;
  onDrop: (e: DragEvent<HTMLElement>) => void;
}

function PostCard({
  post,
  state,
  compact,
  attention,
  dragging = false,
  onOpen,
  onDragStart,
  onDragEnd,
}: {
  post: PlannerPost;
  state: DisplayState;
  compact?: boolean;
  attention: string | null;
  dragging?: boolean;
  onOpen: (id: string) => void;
  onDragStart?: (e: DragEvent<HTMLElement>, id: string) => void;
  onDragEnd?: () => void;
}) {
  const canMove = movable(post) && Boolean(onDragStart);
  const t = postTime(post);
  const meta = STATE_META[state];
  const StateIcon = STATE_ICON[state];
  const IntentIcon = post.intent ? INTENT_ICON[post.intent] : null;
  const label = `${postLabel(post)}. ${meta.label}${post.intent ? `, ${INTENT_META[post.intent].label}` : ''}${t ? `, ${whenLabel(t)}` : ''}${attention ? `. Needs you: ${attention}` : ''}. Open details.`;
  return (
    <div
      role="button"
      tabIndex={0}
      draggable={canMove}
      onDragStart={(e) => {
        if (!canMove) {
          e.preventDefault();
          return;
        }
        onDragStart?.(e, post.id);
      }}
      onDragEnd={onDragEnd}
      onClick={() => onOpen(post.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(post.id);
        }
      }}
      aria-label={label}
      title={canMove ? 'Drag to another day, or open to edit' : undefined}
      className={cn(
        'group flex w-full items-start gap-1 rounded-lg border-l-4 bg-white text-left shadow-sm ring-1 ring-black/5 transition hover:ring-[#23864f]/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]',
        compact ? 'px-1.5 py-1' : 'min-h-[44px] px-2 py-1.5',
        meta.bar,
        meta.card,
        canMove && 'cursor-grab active:cursor-grabbing',
        dragging && 'opacity-40',
      )}
    >
      {canMove && !compact && <GripVertical className="mt-0.5 hidden h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-slate-400 lg:block" aria-hidden="true" />}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 text-xs font-semibold text-[#14362a]/80">
          <span className="tabular-nums">{t ? timeLabel(t) : 'No time'}</span>
          <NetIcons nets={post.networks} size="xs" />
          {post.format === 'reel' && <Film className="h-3 w-3 text-[#14362a]/60" aria-hidden="true" />}
          {post.format === 'story' && <Play className="h-3 w-3 text-[#14362a]/60" aria-hidden="true" />}
          {post.source === 'studio' && <Lock className="h-3 w-3 text-[#23864f]" aria-hidden="true" />}
          {attention && <AlertTriangle className="h-3 w-3 text-red-600" aria-hidden="true" />}
          {compact && <StateIcon className={cn('ml-auto h-3 w-3', STATE_TEXT[state], state === 'publishing' && 'animate-spin')} aria-hidden="true" />}
        </span>
        <span className={cn('block truncate text-xs font-medium text-[#181e25]', state === 'draft' && 'italic text-[#14362a]/80')}>
          {postLabel(post)}
        </span>
        {!compact && (
          <span className="mt-1 flex flex-wrap items-center gap-1 text-[11px] font-semibold">
            <span className={cn('inline-flex items-center gap-1', STATE_TEXT[state])}>
              <StateIcon className={cn('h-3 w-3', state === 'publishing' && 'animate-spin')} aria-hidden="true" /> {meta.short}
            </span>
            {IntentIcon && post.intent && (
              <span className="inline-flex items-center gap-1 rounded-full bg-black/5 px-1.5 py-px text-[#14362a]/80">
                <IntentIcon className="h-3 w-3" aria-hidden="true" /> {INTENT_META[post.intent].label}
              </span>
            )}
          </span>
        )}
      </span>
    </div>
  );
}

function dropClasses(isDropTarget: boolean, isPast: boolean): string | false {
  if (!isDropTarget) return false;
  return isPast ? 'ring-2 ring-red-300' : 'bg-[#e3f4ea] ring-2 ring-[#23864f]';
}

function WeekDay({
  dayKey,
  posts,
  stateOf,
  isToday,
  isPast,
  isDropTarget,
  dragId,
  attentionFor,
  onOpen,
  onAdd,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  hint,
  onHint,
}: DayProps & { hint: { iso: string; network: PlannerNetwork } | null; onHint: (h: { iso: string; network: PlannerNetwork }) => void }) {
  const long = dayLabel(dayKey, { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <div
      onDragOver={onDragOver}
      onDrop={onDrop}
      aria-label={long}
      className={cn(
        'flex min-h-[88px] min-w-[85%] snap-center flex-col rounded-xl p-2 ring-1 transition-colors sm:min-w-0 lg:min-h-[280px]',
        isToday ? 'bg-[#e3f4ea]/60 ring-[#23864f]/40' : isPast ? 'bg-slate-50/80 ring-black/5' : 'bg-white ring-black/10',
        dropClasses(isDropTarget, isPast),
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#14362a]/70">
          <span className="uppercase tracking-wide">{dayLabel(dayKey, { weekday: 'short' })}</span>
          <span
            className={cn(
              'inline-flex h-6 min-w-[24px] items-center justify-center rounded-full px-1 text-sm tabular-nums',
              isToday ? 'bg-[#23864f] text-white' : 'text-[#181e25]',
            )}
          >
            {dayLabel(dayKey, { day: 'numeric' })}
          </span>
          {isToday && <span className="text-[#1c6d41]">Today</span>}
        </p>
        {!isPast && (
          <button
            type="button"
            onClick={onAdd}
            aria-label={`Create a post on ${long}`}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#23864f] hover:bg-[#e3f4ea] lg:h-8 lg:w-8"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <ul className="mt-1.5 flex flex-1 flex-col gap-1.5">
        {posts.map((p) => (
          <li key={p.id}>
            <PostCard
              post={p}
              state={stateOf.get(p.id) ?? p.status}
              attention={attentionFor(p)}
              dragging={dragId === p.id}
              onOpen={onOpen}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
            />
          </li>
        ))}
        {!posts.length && !hint && <li className="py-1 text-xs text-[#14362a]/50">{isPast ? 'Nothing posted' : 'Nothing planned'}</li>}
        {hint && (
          <li>
            <div className="rounded-lg border border-dashed border-[#23864f]/40 bg-[#f3faf6]/70 p-2">
              <p className="flex items-center gap-1 text-xs font-semibold text-[#14362a]">
                <NetIcons nets={[hint.network]} size="xs" />
                <span className="tabular-nums">{timeLabel(hint.iso)}</span>
                <Sparkles className="ml-auto h-3 w-3 text-[#23864f]" aria-hidden="true" />
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-[#14362a]/70">This week, your {NETWORK_META[hint.network].label} followers are most active at this time.</p>
              <button type="button" onClick={() => onHint(hint)} className="mt-1.5 inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-white px-2 text-xs font-semibold text-[#1c6d41] ring-1 ring-[#23864f]/30 hover:bg-[#e3f4ea]">
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" /> Schedule
              </button>
            </div>
          </li>
        )}
      </ul>
    </div>
  );
}

function MonthDay({
  dayKey,
  posts,
  stateOf,
  isToday,
  isPast,
  isDropTarget,
  dragId,
  attentionFor,
  onOpen,
  onAdd,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  inMonth,
  selected,
  onPickDay,
  onOpenWeek,
}: DayProps & { inMonth: boolean; selected: boolean; onPickDay: () => void; onOpenWeek: () => void }) {
  const long = dayLabel(dayKey, { weekday: 'long', month: 'long', day: 'numeric' });
  const visible = posts.slice(0, 3);
  const more = posts.length - visible.length;
  const flagged = posts.some((p) => attentionFor(p));
  return (
    <div
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={cn(
        'flex min-h-[56px] flex-col rounded-lg ring-1 transition-colors sm:min-h-[120px] sm:p-1.5',
        inMonth ? (isPast ? 'bg-slate-50/80 ring-black/5' : 'bg-white ring-black/10') : 'bg-slate-50/40 ring-black/5',
        isToday && 'ring-2 ring-[#23864f]/60',
        selected && 'bg-[#e3f4ea] sm:bg-white',
        dropClasses(isDropTarget, isPast),
      )}
    >
      {/* Phones: tapping a day lists its posts under the grid */}
      <button
        type="button"
        onClick={onPickDay}
        aria-pressed={selected}
        aria-label={`${long}: ${posts.length ? `${posts.length} post${posts.length === 1 ? '' : 's'}` : 'nothing planned'}. Show this day.`}
        className="flex min-h-[56px] w-full flex-col items-center gap-1 rounded-lg p-1 sm:hidden"
      >
        <span
          className={cn(
            'inline-flex h-6 min-w-[24px] items-center justify-center rounded-full text-xs font-semibold tabular-nums',
            isToday ? 'bg-[#23864f] text-white' : inMonth ? 'text-[#181e25]' : 'text-[#14362a]/40',
          )}
        >
          {dayLabel(dayKey, { day: 'numeric' })}
        </span>
        <span className="flex flex-wrap justify-center gap-0.5" aria-hidden="true">
          {posts.slice(0, 4).map((p) => (
            <span key={p.id} className={cn('h-1.5 w-1.5 rounded-full', STATE_DOT[stateOf.get(p.id) ?? p.status])} />
          ))}
        </span>
        {flagged && <AlertTriangle className="h-3 w-3 text-red-600" aria-hidden="true" />}
      </button>

      {/* Tablet and up */}
      <div className="hidden items-center justify-between sm:flex">
        <button
          type="button"
          onClick={onOpenWeek}
          aria-label={`Open the week of ${long}`}
          className={cn(
            'inline-flex h-7 min-w-[28px] items-center justify-center rounded-full px-1 text-xs font-semibold tabular-nums hover:bg-[#e3f4ea]',
            isToday ? 'bg-[#23864f] text-white hover:bg-[#1c6d41]' : inMonth ? 'text-[#181e25]' : 'text-[#14362a]/40',
          )}
        >
          {dayLabel(dayKey, { day: 'numeric' })}
        </button>
        {!isPast && (
          <button
            type="button"
            onClick={onAdd}
            aria-label={`Create a post on ${long}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#23864f] opacity-70 hover:bg-[#e3f4ea] hover:opacity-100"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
      <ul className="mt-1 hidden flex-col gap-1 sm:flex">
        {visible.map((p) => (
          <li key={p.id}>
            <PostCard
              post={p}
              state={stateOf.get(p.id) ?? p.status}
              compact
              attention={attentionFor(p)}
              dragging={dragId === p.id}
              onOpen={onOpen}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
            />
          </li>
        ))}
      </ul>
      {more > 0 && (
        <button type="button" onClick={onOpenWeek} className="mt-1 hidden rounded-md px-1 text-left text-xs font-semibold text-[#1c6d41] hover:underline sm:block">
          +{more} more
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Media + previews
// ---------------------------------------------------------------------------

function MediaTile({ m, className, showLabel = true }: { m: PlannerMedia; className?: string; showLabel?: boolean }) {
  return (
    <div className={cn('relative overflow-hidden bg-slate-100', className)}>
      {m.src && m.kind === 'image' ? (
        <Image src={m.src} alt={m.name} fill unoptimized sizes="320px" className="object-cover" />
      ) : m.src && m.kind === 'video' ? (
        <video src={m.src} muted playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover" aria-label={m.name} />
      ) : (
        <div className={cn('absolute inset-0 flex items-center justify-center bg-gradient-to-br p-2 text-center', m.tone)}>
          {showLabel && <span className="text-sm font-bold leading-tight text-[#181e25]/80 drop-shadow-sm">{m.label || m.name}</span>}
        </div>
      )}
      {m.kind === 'video' && (
        <span className="absolute bottom-1.5 left-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white">
          <Play className="h-3 w-3" aria-hidden="true" />
        </span>
      )}
    </div>
  );
}

function Avatar({ name, net }: { name: string; net: PlannerNetwork }) {
  const initials = name.replace(/^@/, '').split(/\s+/).map((w) => w[0] || '').join('').slice(0, 2).toUpperCase() || 'NP';
  return (
    <span
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white',
        net === 'facebook' ? 'bg-[#1877F2]' : 'bg-gradient-to-tr from-[#F58529] via-[#D62976] to-[#1c6d41]',
      )}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

function PostPreview({ post, net, ctx }: { post: PlannerPost; net: PlannerNetwork; ctx: Ctx }) {
  const [expanded, setExpanded] = useState(false);
  const account =
    ctx.connections[net].accountName || (net === 'facebook' ? ctx.facts.practiceName : `@${handleFrom(ctx.facts.practiceName)}`);
  const handle = account.replace(/^@/, '');
  const caption = captionFor(post, net).trim();
  const first = post.media[0];
  const cut = net === 'instagram' ? 125 : 260;
  const shown = expanded || caption.length <= cut ? caption : `${caption.slice(0, cut).trimEnd()}...`;
  const more = !expanded && caption.length > cut;

  if (post.format === 'reel' || post.format === 'story') {
    return (
      <div className="mx-auto w-full max-w-[240px]">
        <div className="relative aspect-[9/16] overflow-hidden rounded-2xl bg-[#181e25] shadow-md">
          {first ? (
            <MediaTile m={first} className="absolute inset-0" showLabel={post.format === 'story' || !first.src} />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-white/70">
              {post.format === 'reel' ? 'Add one vertical video' : 'Add one photo or video'}
            </div>
          )}
          <div className="absolute inset-x-0 top-0 flex items-center gap-2 bg-gradient-to-b from-black/60 to-transparent p-2.5">
            <Avatar name={account} net={net} />
            <span className="truncate text-xs font-semibold text-white">{net === 'instagram' ? handle : account}</span>
            <span className="ml-auto rounded-md bg-white/20 px-1.5 py-0.5 text-xs font-semibold text-white">
              {post.format === 'reel' ? 'Reel' : 'Story'}
            </span>
          </div>
          {post.format === 'reel' && caption && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-2.5 pt-8">
              <p className="line-clamp-3 whitespace-pre-line text-xs text-white">{caption}</p>
            </div>
          )}
        </div>
        <p className="mt-2 text-center text-xs text-[#14362a]/60">
          {NETWORK_META[net].label} {post.format === 'reel' ? 'Reel' : 'Story'} preview
        </p>
      </div>
    );
  }

  const mediaBlock = first ? (
    <div className="relative">
      <MediaTile
        m={first}
        className={cn(net === 'instagram' ? (first.ratio === '4:5' || first.ratio === '9:16' ? 'aspect-[4/5]' : first.ratio === '16:9' ? 'aspect-video' : 'aspect-square') : RATIO_CLASS[first.ratio === '9:16' ? '4:5' : first.ratio])}
      />
      {post.media.length > 1 && (
        <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs font-semibold text-white">
          1/{post.media.length}
        </span>
      )}
    </div>
  ) : null;

  if (net === 'facebook') {
    return (
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/10">
        <div className="flex items-center gap-2 p-3">
          <Avatar name={account} net={net} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#181e25]">{account}</p>
            <p className="flex items-center gap-1 text-xs text-[#14362a]/60">
              {post.scheduledFor ? whenLabel(post.scheduledFor) : 'Just now'} · <Globe className="h-3 w-3" aria-label="Public" />
            </p>
          </div>
        </div>
        {caption && (
          <p className="whitespace-pre-line px-3 pb-3 text-sm text-[#181e25]">
            {shown}
            {more && (
              <button type="button" onClick={() => setExpanded(true)} className="ml-1 font-semibold text-[#14362a]/70 hover:underline">
                See more
              </button>
            )}
          </p>
        )}
        {mediaBlock}
        {post.media.length > 1 && (
          <div className="grid grid-cols-4 gap-0.5 bg-white pt-0.5">
            {post.media.slice(1, 5).map((m) => (
              <MediaTile key={m.id} m={m} className="aspect-square" showLabel={false} />
            ))}
          </div>
        )}
        <div className="grid grid-cols-3 border-t border-black/5 text-xs font-semibold text-[#14362a]/70">
          <span className="flex items-center justify-center gap-1.5 py-2.5"><ThumbsUp className="h-4 w-4" aria-hidden="true" /> Like</span>
          <span className="flex items-center justify-center gap-1.5 py-2.5"><MessageCircle className="h-4 w-4" aria-hidden="true" /> Comment</span>
          <span className="flex items-center justify-center gap-1.5 py-2.5"><Share2 className="h-4 w-4" aria-hidden="true" /> Share</span>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/10">
      <div className="flex items-center gap-2 p-2.5">
        <Avatar name={account} net={net} />
        <p className="truncate text-sm font-semibold text-[#181e25]">{handle}</p>
      </div>
      {mediaBlock ?? (
        <div className="flex aspect-square items-center justify-center bg-slate-100 p-4 text-center text-sm text-[#14362a]/60">
          Instagram needs a photo or video
        </div>
      )}
      <div className="flex items-center gap-3 px-3 pt-2.5 text-[#181e25]" aria-hidden="true">
        <Heart className="h-5 w-5" />
        <MessageCircle className="h-5 w-5" />
        <Send className="h-5 w-5" />
        {post.media.length > 1 && (
          <span className="mx-auto flex gap-1">
            {post.media.slice(0, LIMITS.igCarouselMax).map((m, i) => (
              <span key={m.id} className={cn('h-1.5 w-1.5 rounded-full', i === 0 ? 'bg-[#1877F2]' : 'bg-slate-300')} />
            ))}
          </span>
        )}
        <Bookmark className="ml-auto h-5 w-5" />
      </div>
      <p className="whitespace-pre-line px-3 pb-3 pt-2 text-sm text-[#181e25]">
        {caption ? (
          <>
            <span className="font-semibold">{handle}</span> {shown}
            {more && (
              <button type="button" onClick={() => setExpanded(true)} className="ml-1 text-[#14362a]/60 hover:underline">
                more
              </button>
            )}
          </>
        ) : (
          <span className="text-[#14362a]/50">No caption</span>
        )}
      </p>
    </div>
  );
}

function IssueList({ issues }: { issues: PlannerIssue[] }) {
  if (!issues.length) {
    return (
      <p className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" /> Nothing blocks this post.
      </p>
    );
  }
  return (
    <ul className="space-y-1.5">
      {issues.map((i) => (
        <li
          key={i.id}
          className={cn(
            'flex items-start gap-2 rounded-xl p-2.5 text-sm',
            i.severity === 'blocker' ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-900',
          )}
        >
          {i.severity === 'blocker' ? (
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-label="Must fix" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-label="Heads up" />
          )}
          <span className="min-w-0">
            {i.network && (
              <span className={cn('mr-1 font-semibold', NET_TEXT[i.network])}>{NETWORK_META[i.network].label}:</span>
            )}
            {i.message}
          </span>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Composer
// ---------------------------------------------------------------------------

function two(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function Composer({
  post,
  isNew,
  ctx,
  onChange,
  onSubmit,
  onConnect,
  onEditInStudio,
}: {
  post: PlannerPost;
  isNew: boolean;
  ctx: Ctx;
  onChange: (post: PlannerPost) => void;
  onSubmit: (kind: 'draft' | 'schedule' | 'now') => void;
  onConnect: (net: PlannerNetwork) => void;
  onEditInStudio: (contentItemId: string) => void;
}) {
  const studio = post.source === 'studio';
  const [customize, setCustomize] = useState(Object.keys(post.overrides).length > 0);
  const [tab, setTab] = useState<PlannerNetwork>(post.networks[0] ?? 'facebook');
  const [previewNet, setPreviewNet] = useState<PlannerNetwork>(post.networks[0] ?? 'facebook');
  const [library, setLibrary] = useState(post.media.length === 0 && !studio);
  const [uploading, setUploading] = useState(false);
  const latest = useRef(post);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    latest.current = post;
  }, [post]);

  const both = post.networks.length === 2;
  const editNet: PlannerNetwork = customize && both ? tab : post.networks[0] ?? 'facebook';
  const text = customize && both ? captionFor(post, tab) : post.caption;
  const igStrict = customize && both ? tab === 'instagram' : post.networks.includes('instagram');
  const tags = hashtagCount(text);
  const shownPreview: PlannerNetwork = post.networks.includes(previewNet) ? previewNet : post.networks[0] ?? 'facebook';
  const scheduleIssues = validatePost(post, { ...ctx, mode: 'schedule' });
  const scheduleBlock = blockers(scheduleIssues);
  const nowBlock = blockers(validatePost(post, { ...ctx, mode: 'now' }));
  const quietHit = Boolean(post.scheduledFor && isQuietHour(post.scheduledFor));
  const dayKey = post.scheduledFor ? localDayKey(post.scheduledFor) : localDayKey(ctx.nowIso);
  const times = activeTimes(post.networks, dayKey);
  const nowMs = new Date(ctx.nowIso).getTime();
  const minKey = localDayKey(ctx.nowIso);
  const maxKey = localDayKey(new Date(nowMs + LIMITS.fbMaxLeadMs));
  const single = post.format !== 'post';

  const toggleNet = (net: PlannerNetwork) => {
    if (studio) return;
    const on = post.networks.includes(net);
    const networks = on ? post.networks.filter((n) => n !== net) : NETWORKS.filter((n) => n === net || post.networks.includes(n));
    let overrides = post.overrides;
    if (!on && customize && typeof overrides[net] !== 'string') overrides = { ...overrides, [net]: post.caption };
    onChange({ ...post, networks, overrides });
    if (on && tab === net) setTab(networks[0] ?? 'facebook');
  };

  const setText = (v: string) => {
    if (customize && both) onChange({ ...post, overrides: { ...post.overrides, [tab]: v } });
    else onChange({ ...post, caption: v, overrides: {} });
  };

  const setCustomizeOn = (on: boolean) => {
    setCustomize(on);
    if (on) {
      onChange({ ...post, overrides: { facebook: post.caption, instagram: post.caption } });
    } else {
      onChange({ ...post, caption: captionFor(post, tab), overrides: {} });
      toast.message('Same text everywhere', { description: `Kept the ${NETWORK_META[tab].label} version for both.` });
    }
  };

  const pick = (m: PlannerMedia) => {
    const has = post.media.some((x) => x.id === m.id);
    if (has) onChange({ ...post, media: post.media.filter((x) => x.id !== m.id) });
    else onChange({ ...post, media: single ? [m] : [...post.media, m] });
  };

  const removeMedia = (id: string) => onChange({ ...post, media: post.media.filter((m) => m.id !== id) });

  const shiftMedia = (id: string, dir: -1 | 1) => {
    const i = post.media.findIndex((m) => m.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= post.media.length) return;
    const media = [...post.media];
    [media[i], media[j]] = [media[j], media[i]];
    onChange({ ...post, media });
  };

  const onFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    const list = Array.from(files).slice(0, single ? 1 : LIMITS.igCarouselMax);
    setUploading(true);
    const stamp = Date.now().toString(36);
    const added = await Promise.all(
      list.map(async (file, i): Promise<PlannerMedia> => {
        const kind: 'image' | 'video' = file.type.startsWith('video') ? 'video' : 'image';
        const src = URL.createObjectURL(file);
        const ratio = await probeRatio(src, kind);
        return {
          id: `up-${stamp}-${i}`,
          kind,
          name: file.name,
          fileType: fileTypeFrom(file.type, file.name),
          ratio,
          tone: 'from-slate-200 to-slate-300',
          label: file.name,
          src,
        };
      }),
    );
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
    const cur = latest.current;
    onChange({ ...cur, media: single ? added.slice(0, 1) : [...cur.media, ...added] });
    toast.success(added.length === 1 ? 'Added 1 file' : `Added ${added.length} files`, {
      description: 'Preview: uploads stay in this browser and are not kept after a reload.',
    });
  };

  const setWhen = (key: string, hhmm: string) => onChange({ ...post, scheduledFor: atLocal(key, hhmm) });

  return (
    <>
      <SheetHeader className="border-b border-black/5 px-4 py-4 text-left sm:px-6">
        <SheetTitle className="text-lg font-bold text-[#181e25]">
          {isNew ? (studio ? 'Schedule approved post' : 'Create post') : post.status === 'failed' ? 'Fix and try again' : 'Edit post'}
        </SheetTitle>
        <SheetDescription className="text-sm text-[#14362a]/70">Preview: nothing is sent to Facebook or Instagram.</SheetDescription>
      </SheetHeader>

      <div data-coach="pl-composer" className="flex-1 space-y-6 overflow-y-auto px-4 py-4 sm:px-6">
        {/* Where */}
        <section aria-labelledby="pl-where">
          <h4 id="pl-where" className="text-sm font-bold text-[#181e25]">Post to</h4>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {NETWORKS.map((net) => {
              const c = ctx.connections[net];
              const on = post.networks.includes(net);
              const Icon = NET_ICON[net];
              if (!c.connected) {
                return (
                  <div key={net} className="flex min-h-[56px] items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-black/5">
                    <Icon className={cn('h-5 w-5 shrink-0 opacity-60', NET_TEXT[net])} aria-hidden="true" />
                    <span className="min-w-0 flex-1 text-sm text-[#14362a]/80">
                      {NETWORK_META[net].label} <span className="block text-xs text-[#14362a]/60">Not connected</span>
                    </span>
                    {!studio && (
                      <button type="button" onClick={() => onConnect(net)} className={cn(secondaryBtn, 'px-3')}>
                        <PlugZap className="h-4 w-4" aria-hidden="true" /> Connect
                      </button>
                    )}
                    {studio && on && <span className="text-xs font-semibold text-red-700">Connect to post</span>}
                  </div>
                );
              }
              return (
                <button
                  key={net}
                  type="button"
                  aria-pressed={on}
                  disabled={studio}
                  onClick={() => toggleNet(net)}
                  className={cn(
                    'flex min-h-[56px] items-center gap-2 rounded-xl px-3 py-2 text-left ring-1 transition disabled:cursor-default',
                    on ? 'bg-white ring-2 ring-[#23864f]' : 'bg-slate-50 ring-black/10 hover:bg-white',
                    studio && !on && 'opacity-50',
                  )}
                >
                  <Icon className={cn('h-5 w-5 shrink-0', NET_TEXT[net])} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-[#181e25]">{NETWORK_META[net].label}</span>
                    <span className="block truncate text-xs text-[#14362a]/60">{c.accountName}</span>
                  </span>
                  <span
                    className={cn(
                      'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md ring-1',
                      on ? 'bg-[#23864f] text-white ring-[#23864f]' : 'bg-white ring-black/20',
                    )}
                    aria-hidden="true"
                  >
                    {on && <Check className="h-3.5 w-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
          {studio && (
            <p className="mt-2 text-xs text-[#14362a]/70">
              Approved for {netList(post.networks)} only. To post it somewhere else, duplicate it after it goes out and it gets checked as new words.
            </p>
          )}
        </section>

        {/* Format */}
        <section aria-labelledby="pl-format">
          <h4 id="pl-format" className="text-sm font-bold text-[#181e25]">Format</h4>
          <Segmented<PlannerFormat>
            value={post.format}
            onChange={(format) => onChange({ ...post, format, media: format === 'post' ? post.media : post.media.slice(0, 1) })}
            label="Format"
            className="mt-2"
            options={(['post', 'reel', 'story'] as const).map((f) => ({ value: f, label: FORMAT_META[f].label }))}
          />
          <p className="mt-1.5 text-xs text-[#14362a]/70">{FORMAT_META[post.format].hint}</p>
        </section>

        {/* Intent */}
        <section aria-labelledby="pl-intent">
          <h4 id="pl-intent" className="text-sm font-bold text-[#181e25]">Why this post</h4>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {INTENTS.map((intent) => {
              const Icon = INTENT_ICON[intent];
              const on = post.intent === intent;
              return (
                <button
                  key={intent}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange({ ...post, intent })}
                  className={cn(
                    'flex min-h-[44px] items-center gap-2 rounded-xl px-3 text-left text-sm font-semibold ring-1',
                    on ? 'bg-[#23864f] text-white ring-[#23864f]' : 'bg-white text-[#14362a] ring-black/10 hover:bg-slate-50',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {INTENT_META[intent].label}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-[#14362a]/70">{post.intent ? INTENT_META[post.intent].hint : 'Pick one so the weekly mix stays honest: mostly trust and education, a little booking.'}</p>
        </section>

        {/* Text */}
        <section aria-labelledby="pl-text">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 id="pl-text" className="text-sm font-bold text-[#181e25]">{post.format === 'story' ? 'Text (Stories do not show it)' : 'Text'}</h4>
            {!studio && both && (
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-[#14362a]">
                <Checkbox checked={customize} onCheckedChange={(v) => setCustomizeOn(v === true)} aria-label="Customize for each network" />
                Customize for each network
              </label>
            )}
          </div>

          {studio ? (
            <div className="mt-2 rounded-xl bg-[#e3f4ea]/60 p-3 ring-1 ring-[#23864f]/20">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#1c6d41]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Approved in Content Studio · v{post.approvedVersion} · locked
              </p>
              <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-line text-sm text-[#181e25]">{post.caption}</p>
              {post.contentItemId && (
                <button type="button" onClick={() => onEditInStudio(post.contentItemId as string)} className={cn(secondaryBtn, 'mt-3')}>
                  <PenSquare className="h-4 w-4" aria-hidden="true" /> Edit in Content Studio
                </button>
              )}
              <p className="mt-2 text-xs text-[#14362a]/70">Changing the words sends it back to review. This post won&rsquo;t go out until it&rsquo;s approved again.</p>
            </div>
          ) : (
            <>
              {customize && both && (
                <Segmented<PlannerNetwork>
                  value={tab}
                  onChange={setTab}
                  label="Text for"
                  className="mt-2"
                  options={post.networks.map((n) => {
                    const Icon = NET_ICON[n];
                    return {
                      value: n,
                      label: (
                        <>
                          <Icon className={cn('h-4 w-4', NET_TEXT[n])} aria-hidden="true" /> {NETWORK_META[n].label}
                        </>
                      ),
                    };
                  })}
                />
              )}
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={6}
                placeholder={
                  post.networks.includes('instagram')
                    ? 'Write a caption. A short first line works best on Instagram.'
                    : 'What do you want to share with patients?'
                }
                aria-label={customize && both ? `${NETWORK_META[editNet].label} text` : 'Post text'}
                className="mt-2 min-h-[140px] text-base sm:text-sm"
              />
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#14362a]/70">
                <span>Checked for patient privacy, promises and facts before it posts.</span>
                <span className="flex gap-3 tabular-nums">
                  {igStrict ? (
                    <>
                      <span className={cn(text.length > LIMITS.igCaptionMax && 'font-semibold text-red-700')}>
                        {text.length.toLocaleString('en-US')} / {LIMITS.igCaptionMax.toLocaleString('en-US')}
                      </span>
                      <span className={cn(tags > LIMITS.igHashtagMax && 'font-semibold text-red-700')}>
                        # {tags} / {LIMITS.igHashtagMax}
                      </span>
                    </>
                  ) : (
                    <span>{text.length.toLocaleString('en-US')} characters</span>
                  )}
                </span>
              </div>
            </>
          )}
        </section>

        {/* Media */}
        <section aria-labelledby="pl-media">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 id="pl-media" className="text-sm font-bold text-[#181e25]">
              {single ? 'Photo or video' : 'Photos and videos'}
              <span className="ml-1.5 font-normal text-[#14362a]/60">
                {post.media.length}
                {post.networks.includes('instagram') && !single ? ` / ${LIMITS.igCarouselMax}` : ''}
              </span>
            </h4>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setLibrary((v) => !v)} aria-expanded={library} className={cn(secondaryBtn, 'px-3')}>
                <Images className="h-4 w-4" aria-hidden="true" /> {library ? 'Hide library' : 'Sample library'}
              </button>
              <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className={cn(secondaryBtn, 'px-3')}>
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
                Upload
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*,video/*"
                multiple={!single}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => void onFiles(e.target.files)}
              />
            </div>
          </div>

          {post.media.length > 0 ? (
            <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {post.media.map((m, i) => (
                <li key={m.id} className="w-28 shrink-0">
                  <div className="relative">
                    <MediaTile m={m} className="aspect-square rounded-xl" showLabel />
                    <button
                      type="button"
                      onClick={() => removeMedia(m.id)}
                      aria-label={`Remove ${m.name}`}
                      className="absolute right-1 top-1 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/75"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="mt-1 truncate text-xs text-[#14362a]/70" title={m.name}>
                    {i + 1}. {m.name}
                  </p>
                  {post.media.length > 1 && (
                    <div className="mt-0.5 flex gap-1">
                      <button
                        type="button"
                        onClick={() => shiftMedia(m.id, -1)}
                        disabled={i === 0}
                        aria-label={`Move ${m.name} earlier`}
                        className="inline-flex h-8 flex-1 items-center justify-center rounded-lg bg-slate-100 text-[#14362a] hover:bg-slate-200 disabled:opacity-40"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => shiftMedia(m.id, 1)}
                        disabled={i === post.media.length - 1}
                        aria-label={`Move ${m.name} later`}
                        className="inline-flex h-8 flex-1 items-center justify-center rounded-lg bg-slate-100 text-[#14362a] hover:bg-slate-200 disabled:opacity-40"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <button
              type="button"
              onClick={() => setLibrary(true)}
              className="mt-2 flex min-h-[88px] w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-black/10 text-sm text-[#14362a]/70 hover:border-[#23864f]/40 hover:bg-[#e3f4ea]/40"
            >
              <ImagePlus className="h-5 w-5" aria-hidden="true" />
              {post.networks.includes('instagram') ? 'Instagram needs at least one photo or video' : 'Add a photo or video (optional on Facebook)'}
            </button>
          )}

          {library && (
            <div className="mt-3 rounded-xl bg-slate-50 p-2 ring-1 ring-black/5">
              <p className="px-1 pb-2 text-xs font-semibold text-[#14362a]/70">Sample library · tap to add or remove</p>
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {SAMPLE_MEDIA.map((m) => {
                  const on = post.media.some((x) => x.id === m.id);
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => pick(m)}
                        aria-pressed={on}
                        aria-label={`${m.label || m.name}, ${m.kind}, ${m.ratio}`}
                        className={cn('relative block w-full overflow-hidden rounded-lg ring-2', on ? 'ring-[#23864f]' : 'ring-transparent hover:ring-[#23864f]/40')}
                      >
                        <MediaTile m={m} className="aspect-square" />
                        <span className="absolute left-1 top-1 rounded bg-white/85 px-1 text-xs font-semibold text-[#14362a]">{m.ratio}</span>
                        {on && (
                          <span className="absolute right-1 top-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#23864f] text-white">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        {/* Preview */}
        {post.networks.length > 0 && (
          <section aria-labelledby="pl-preview">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 id="pl-preview" className="text-sm font-bold text-[#181e25]">Preview</h4>
              {both && (
                <Segmented<PlannerNetwork>
                  value={shownPreview}
                  onChange={setPreviewNet}
                  label="Preview network"
                  options={post.networks.map((n) => {
                    const Icon = NET_ICON[n];
                    return { value: n, label: <><Icon className={cn('h-4 w-4', NET_TEXT[n])} aria-hidden="true" /> {NETWORK_META[n].label}</> };
                  })}
                />
              )}
            </div>
            <div className="mx-auto mt-2 max-w-sm rounded-2xl bg-slate-100 p-3">
              <PostPreview key={`${shownPreview}-${post.format}`} post={post} net={shownPreview} ctx={ctx} />
            </div>
          </section>
        )}

        {/* Checks */}
        <section aria-labelledby="pl-checks">
          <h4 id="pl-checks" className="flex items-center gap-1.5 text-sm font-bold text-[#181e25]">
            <ShieldCheck className="h-4 w-4 text-[#23864f]" aria-hidden="true" /> Guardrails · always on
          </h4>
          <p className="mt-1 text-xs text-[#14362a]/70">Every post is checked against these before it can be scheduled. A flag here cannot be dismissed — fix the text or media.</p>
          <ul className="mt-2 space-y-1.5">
            {guardrailReport(scheduleIssues).map((g) => (
              <li
                key={g.id}
                className={cn('rounded-xl p-2.5 text-sm', g.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900')}
              >
                <span className="flex items-center gap-2 font-semibold">
                  {g.ok ? (
                    <Check className="h-4 w-4 shrink-0" aria-label="Passed" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-label="Flagged" />
                  )}
                  {g.label}
                </span>
                {g.issues.map((i) => (
                  <p key={i.id} className="mt-1 pl-6 text-xs">
                    {i.message}
                  </p>
                ))}
              </li>
            ))}
            <li className={cn('rounded-xl p-2.5 text-sm', quietHit && !post.quietOverride ? 'bg-amber-50 text-amber-900' : 'bg-slate-50 text-[#14362a]')}>
              <span className="flex items-center gap-2 font-semibold">
                <Moon className="h-4 w-4 shrink-0" aria-hidden="true" /> Quiet hours · {QUIET_LABEL}
              </span>
              <p className="mt-1 pl-6 text-xs">
                {quietHit
                  ? post.quietOverride
                    ? 'This post is set to go out during quiet hours because you said so.'
                    : 'This time falls in quiet hours. Move it to daytime, or allow it for this post only.'
                  : 'Nothing publishes overnight unless you allow it per post.'}
              </p>
              <label className="mt-2 flex min-h-[44px] cursor-pointer items-center gap-2 pl-6 text-sm">
                <Checkbox
                  checked={Boolean(post.quietOverride)}
                  onCheckedChange={(v) => onChange({ ...post, quietOverride: v === true })}
                  aria-label="Post anyway during quiet hours"
                />
                Post anyway during quiet hours (this post only)
              </label>
            </li>
          </ul>
          <h4 className="mb-2 mt-4 text-sm font-bold text-[#181e25]">Before it posts</h4>
          <IssueList issues={scheduleIssues.filter((i) => i.scope !== 'safety' && i.id !== 'quiet-hours')} />
        </section>

        {/* When */}
        <section aria-labelledby="pl-when" className="pb-2">
          <h4 id="pl-when" className="text-sm font-bold text-[#181e25]">When</h4>
          {times.length > 0 && (
            <>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-[#14362a]/70">
                <Sparkles className="h-3.5 w-3.5 text-[#23864f]" aria-hidden="true" /> Active times on {dayLabel(dayKey, { weekday: 'long' })} (sample data)
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {times.map((t) => {
                  const iso = atLocal(dayKey, `${two(t.hour)}:00`);
                  const tooSoon = new Date(iso).getTime() - nowMs < LIMITS.minLeadMs;
                  const on = post.scheduledFor === iso;
                  return (
                    <button
                      key={t.hour}
                      type="button"
                      disabled={tooSoon}
                      aria-pressed={on}
                      onClick={() => onChange({ ...post, scheduledFor: iso })}
                      className={cn(
                        'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 transition disabled:cursor-not-allowed disabled:opacity-40',
                        on ? 'bg-[#23864f] text-white ring-[#23864f]' : 'bg-white text-[#14362a] ring-black/10 hover:bg-[#e3f4ea]',
                      )}
                    >
                      <Clock3 className="h-4 w-4" aria-hidden="true" /> {t.label}
                      <NetIcons nets={t.networks} size="xs" />
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2 sm:max-w-sm">
            <label className="text-xs font-semibold text-[#14362a]/80">
              Date
              <Input
                type="date"
                value={dayKey}
                min={minKey}
                max={maxKey}
                onChange={(e) => e.target.value && setWhen(e.target.value, post.scheduledFor ? timeValue(post.scheduledFor) : '10:00')}
                className="mt-1 h-11 text-base sm:text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-[#14362a]/80">
              Time
              <Input
                type="time"
                step={300}
                value={post.scheduledFor ? timeValue(post.scheduledFor) : ''}
                onChange={(e) => e.target.value && setWhen(dayKey, e.target.value)}
                className="mt-1 h-11 text-base sm:text-sm"
              />
            </label>
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-[#14362a]">
            <CalendarDays className="h-4 w-4 text-[#23864f]" aria-hidden="true" />
            {post.scheduledFor ? `Goes out ${whenLabel(post.scheduledFor)}` : 'No time picked yet'}
          </p>
          <p className="mt-1 text-xs text-[#14362a]/60">At least 10 minutes from now. Facebook schedules up to 30 days ahead.</p>
        </section>
      </div>

      <div className="border-t border-black/5 bg-white px-4 pb-6 pt-3 sm:px-6 sm:pb-3">
        {scheduleBlock.length > 0 && (
          <p className="mb-2 flex items-start gap-1.5 text-xs text-red-700">
            <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            To schedule: {scheduleBlock[0].message}
            {scheduleBlock.length > 1 ? ` (+${scheduleBlock.length - 1} more above)` : ''}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
          <button type="button" onClick={() => onSubmit('draft')} className={secondaryBtn}>
            Save draft
          </button>
          <button type="button" onClick={() => onSubmit('now')} disabled={nowBlock.length > 0} className={secondaryBtn}>
            <Send className="h-4 w-4" aria-hidden="true" /> Post now
          </button>
          <button
            type="button"
            data-coach="pl-schedule"
            onClick={() => onSubmit('schedule')}
            disabled={scheduleBlock.length > 0}
            className={primaryBtn}
          >
            <CalendarClock className="h-4 w-4" aria-hidden="true" /> Schedule
          </button>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Post detail (open a post from the calendar or list)
// ---------------------------------------------------------------------------

function PostDetail({
  post,
  ctx,
  problem,
  onEdit,
  onDuplicate,
  onDelete,
  onMove,
  onRetry,
  onTakeNewText,
  onOpenStudio,
  onConnect,
  onArchive,
}: {
  post: PlannerPost;
  ctx: Ctx;
  problem: string | null;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMove: (iso: string) => boolean;
  onRetry: () => void;
  onTakeNewText: () => void;
  onOpenStudio: (contentItemId: string) => void;
  onConnect: (net: PlannerNetwork) => void;
  onArchive: (on: boolean) => void;
}) {
  const state = displayState(post, validatePost(post, { ...ctx, mode: 'schedule' }));
  const status = STATE_META[state];
  const StateIcon = STATE_ICON[state];
  const IntentIcon = post.intent ? INTENT_ICON[post.intent] : null;
  const canMove = movable(post);
  const when = postTime(post);
  const [previewNet, setPreviewNet] = useState<PlannerNetwork>(post.networks[0] ?? 'facebook');
  const [day, setDay] = useState(post.scheduledFor ? localDayKey(post.scheduledFor) : localDayKey(ctx.nowIso));
  const [time, setTime] = useState(post.scheduledFor ? timeValue(post.scheduledFor) : '10:00');
  const offline = post.networks.filter((n) => !ctx.connections[n].connected);
  const textChanged = Boolean(problem && problem.toLowerCase().includes('text changed'));
  const shownNet: PlannerNetwork = post.networks.includes(previewNet) ? previewNet : post.networks[0] ?? 'facebook';
  const nowMs = new Date(ctx.nowIso).getTime();
  const minKey = localDayKey(ctx.nowIso);
  const maxKey = localDayKey(new Date(nowMs + LIMITS.fbMaxLeadMs));
  const history = [...post.history].reverse();

  return (
    <>
      <SheetHeader className="border-b border-black/5 px-4 py-4 text-left sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone={status.tone} className="inline-flex items-center gap-1">
            <StateIcon className={cn('h-3 w-3', state === 'publishing' && 'animate-spin')} aria-hidden="true" /> {status.label}
          </Chip>
          {post.intent && IntentIcon && (
            <Chip tone={INTENT_META[post.intent].tone} className="inline-flex items-center gap-1">
              <IntentIcon className="h-3 w-3" aria-hidden="true" /> {INTENT_META[post.intent].label}
            </Chip>
          )}
          <NetIcons nets={post.networks} />
          <span className="text-xs font-semibold text-[#14362a]/70">{FORMAT_META[post.format].label}</span>
          {post.source === 'studio' && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1c6d41]">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Approved text
            </span>
          )}
        </div>
        <SheetTitle className="text-lg font-bold text-[#181e25]">{postLabel(post)}</SheetTitle>
        <SheetDescription className="text-sm text-[#14362a]/70">
          {when
            ? `${post.status === 'published' ? 'Posted' : post.status === 'draft' ? 'Planned for' : 'Goes out'} ${whenLabel(when)} · ${netList(post.networks)}`
            : `No time picked yet · ${netList(post.networks)}`}
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4 sm:px-6">
        {post.networks.length > 1 && (
          <ul className="grid gap-2 sm:grid-cols-2" aria-label="Status per network">
            {post.networks.map((net) => {
              const Icon = NET_ICON[net];
              const connected = ctx.connections[net].connected;
              const word = post.archived
                ? 'Archived'
                : !connected && (post.status === 'scheduled' || post.status === 'draft')
                  ? 'Will not post · not connected'
                  : STATUS_LABEL[post.status].label;
              return (
                <li key={net} className={cn('flex items-center gap-2 rounded-xl p-2.5 text-sm', NET_BG[net])}>
                  <Icon className={cn('h-4 w-4 shrink-0', NET_TEXT[net])} aria-hidden="true" />
                  <span className="font-semibold text-[#181e25]">{NETWORK_META[net].label}</span>
                  <span className={cn('ml-auto text-xs font-semibold', connected ? 'text-[#14362a]/70' : 'text-red-700')}>{word}</span>
                </li>
              );
            })}
          </ul>
        )}
        {problem && (
          <div role="alert" className="rounded-xl bg-red-50 p-3 ring-1 ring-red-200">
            <p className="flex items-start gap-2 text-sm font-semibold text-red-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {problem}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {offline.map((net) => (
                <button key={net} type="button" onClick={() => onConnect(net)} className={cn(secondaryBtn, 'px-3')}>
                  <PlugZap className="h-4 w-4" aria-hidden="true" /> Connect {NETWORK_META[net].label}
                </button>
              ))}
              {textChanged && (
                <button type="button" onClick={onTakeNewText} className={cn(primaryBtn, 'px-3')}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" /> Use new approved text
                </button>
              )}
              {post.status === 'failed' && (
                <button type="button" onClick={onRetry} className={cn(primaryBtn, 'px-3')}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
                </button>
              )}
            </div>
          </div>
        )}

        {post.source === 'studio' && post.contentItemId && (
          <div className="flex flex-col gap-2 rounded-xl bg-[#e3f4ea] p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[#14362a]">
              Text comes from Content Studio{post.approvedVersion ? ` (approved version ${post.approvedVersion})` : ''}. Change it there and it goes back
              to review.
            </p>
            <button type="button" onClick={() => onOpenStudio(post.contentItemId as string)} className={cn(secondaryBtn, 'shrink-0 px-3')}>
              <Link2 className="h-4 w-4" aria-hidden="true" /> Open in Content Studio
            </button>
          </div>
        )}

        <section aria-labelledby="pl-detail-preview">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 id="pl-detail-preview" className="flex items-center gap-1.5 text-sm font-bold text-[#181e25]">
              <Eye className="h-4 w-4 text-[#23864f]" aria-hidden="true" /> Preview
            </h4>
            {post.networks.length === 2 && (
              <Segmented
                value={shownNet}
                onChange={(v) => setPreviewNet(v as PlannerNetwork)}
                label="Preview network"
                options={NETWORKS.map((n) => ({ value: n, label: NETWORK_META[n].label }))}
              />
            )}
          </div>
          <div className="mt-3 rounded-2xl bg-slate-50 p-3 sm:p-4">
            <PostPreview post={post} net={shownNet} ctx={ctx} />
          </div>
        </section>

        {canMove && (
          <section aria-labelledby="pl-detail-move">
            <h4 id="pl-detail-move" className="flex items-center gap-1.5 text-sm font-bold text-[#181e25]">
              <CalendarClock className="h-4 w-4 text-[#23864f]" aria-hidden="true" /> Move to another time
            </h4>
            <p className="mt-1 text-xs text-[#14362a]/60">Or drag the post to another day on the calendar.</p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <label className="text-xs font-semibold text-[#14362a]/80">
                Date
                <Input
                  type="date"
                  value={day}
                  min={minKey}
                  max={maxKey}
                  onChange={(e) => e.target.value && setDay(e.target.value)}
                  className="mt-1 h-11 text-base sm:text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-[#14362a]/80">
                Time
                <Input
                  type="time"
                  step={300}
                  value={time}
                  onChange={(e) => e.target.value && setTime(e.target.value)}
                  className="mt-1 h-11 text-base sm:text-sm"
                />
              </label>
              <button type="button" onClick={() => onMove(atLocal(day, time))} className={cn(primaryBtn, 'col-span-2 sm:col-span-1')}>
                <CalendarClock className="h-4 w-4" aria-hidden="true" /> Move
              </button>
            </div>
          </section>
        )}

        <section aria-labelledby="pl-detail-history">
          <h4 id="pl-detail-history" className="flex items-center gap-1.5 text-sm font-bold text-[#181e25]">
            <Clock3 className="h-4 w-4 text-[#23864f]" aria-hidden="true" /> History
          </h4>
          {history.length === 0 ? (
            <p className="mt-2 text-sm text-[#14362a]/70">Nothing yet.</p>
          ) : (
            <ol className="mt-2 space-y-2">
              {history.map((h, i) => (
                <li key={`${h.at}-${i}`} className="rounded-xl bg-slate-50 px-3 py-2">
                  <p className="text-sm text-[#181e25]">
                    <span className="font-semibold">{h.action}</span>
                    <span className="text-[#14362a]/70"> · {h.actor}</span>
                  </p>
                  <p className="text-xs text-[#14362a]/60">{whenLabel(h.at)}</p>
                  {h.note && <p className="mt-1 text-xs text-[#14362a]/80">{h.note}</p>}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <div className="border-t border-black/5 bg-white px-4 pb-6 pt-3 sm:px-6 sm:pb-3">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
          {post.status !== 'publishing' && (
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white px-4 text-sm font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50 sm:mr-auto"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
            </button>
          )}
          <button type="button" onClick={onDuplicate} className={secondaryBtn}>
            <CopyPlus className="h-4 w-4" aria-hidden="true" /> Duplicate
          </button>
          {post.status !== 'publishing' && (
            <button type="button" onClick={() => onArchive(!post.archived)} className={secondaryBtn}>
              {post.archived ? (
                <>
                  <ArchiveRestore className="h-4 w-4" aria-hidden="true" /> Restore
                </>
              ) : (
                <>
                  <Archive className="h-4 w-4" aria-hidden="true" /> Archive
                </>
              )}
            </button>
          )}
          {post.status === 'failed' && (
            <button type="button" onClick={onRetry} className={secondaryBtn}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Retry
            </button>
          )}
          {canMove && (
            <button type="button" onClick={onEdit} className={primaryBtn}>
              <PenSquare className="h-4 w-4" aria-hidden="true" /> Edit
            </button>
          )}
        </div>
        {post.status === 'publishing' && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-[#1c6d41]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Posting now. You can edit it again once it finishes.
          </p>
        )}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Connect dialog (simulated Facebook Login for Business)
// ---------------------------------------------------------------------------

const META_PERMISSIONS: { scope: string; why: string }[] = [
  { scope: 'pages_manage_posts', why: 'Create and schedule posts on your Facebook Page' },
  { scope: 'pages_read_engagement', why: 'Read your Page so we can show what went out' },
  { scope: 'instagram_basic', why: 'See your Instagram professional account' },
  { scope: 'instagram_content_publish', why: 'Publish posts, Reels and Stories to Instagram' },
];

function ConnectDialog({
  net,
  facts,
  onClose,
  onConnect,
}: {
  net: PlannerNetwork | null;
  facts: PracticeFacts;
  onClose: () => void;
  onConnect: (net: PlannerNetwork, accountName: string) => void;
}) {
  return (
    <Dialog open={Boolean(net)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        {net && <ConnectBody key={net} net={net} facts={facts} onClose={onClose} onConnect={onConnect} />}
      </DialogContent>
    </Dialog>
  );
}

function ConnectBody({
  net,
  facts,
  onClose,
  onConnect,
}: {
  net: PlannerNetwork;
  facts: PracticeFacts;
  onClose: () => void;
  onConnect: (net: PlannerNetwork, accountName: string) => void;
}) {
  const fallback = net === 'facebook' ? facts.practiceName : `@${handleFrom(facts.practiceName)}`;
  const [name, setName] = useState(fallback);
  const Icon = NET_ICON[net];
  const label = NETWORK_META[net].label;

  return (
    <>
      <DialogHeader className="text-left">
        <div className={cn('mb-1 flex h-11 w-11 items-center justify-center rounded-xl', NET_BG[net])}>
          <Icon className={cn('h-6 w-6', NET_TEXT[net])} aria-hidden="true" />
        </div>
        <DialogTitle>Connect {label}</DialogTitle>
        <DialogDescription>
          Preview only: this imitates the &ldquo;Continue with Facebook&rdquo; screen. Nothing is sent to Meta and no password is asked for.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-sm font-semibold text-[#181e25]">NP Sprout will be able to:</p>
          <ul className="mt-2 space-y-2">
            {META_PERMISSIONS.map((p) => (
              <li key={p.scope} className="flex items-start gap-2 text-sm text-[#14362a]">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>
                  {p.why}
                  <span className="block text-xs text-[#14362a]/60">{p.scope}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <label className="block text-xs font-semibold text-[#14362a]/80">
          {net === 'facebook' ? 'Facebook Page' : 'Instagram account'}
          <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-11 text-base sm:text-sm" />
        </label>

        <p className="text-xs text-[#14362a]/70">
          {net === 'instagram'
            ? 'Instagram needs a professional (business or creator) account linked to your Facebook Page.'
            : 'Pick the Page patients see. You need to be an admin of it.'}{' '}
          We never post anything you have not scheduled.
        </p>
      </div>

      <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} className={secondaryBtn}>
          Cancel
        </button>
        <button type="button" onClick={() => onConnect(net, name.trim() || fallback)} className={primaryBtn}>
          <PlugZap className="h-4 w-4" aria-hidden="true" /> Connect {label}
        </button>
      </div>
    </>
  );
}
