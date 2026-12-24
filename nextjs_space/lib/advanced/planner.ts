// Content Studio Planner — a Meta Business Suite–style calendar for Facebook
// and Instagram. PREVIEW ONLY: connections are simulated and nothing is sent to
// Meta. Pure logic — callers pass the clock in (nowIso) so this stays testable
// and hydration-safe. Real publishing later needs a Meta app (pages_manage_posts,
// pages_read_engagement, instagram_basic, instagram_content_publish), App Review,
// and a Facebook Page linked to an Instagram professional account.

import { checkContent, type ContentItem } from './content';
import type { PracticeFacts } from './mock-data';
import { loadJson, saveJson, STORE_KEYS } from './store';

export type PlannerNetwork = 'facebook' | 'instagram';
export type PlannerFormat = 'post' | 'reel' | 'story';
export type PlannerStatus = 'draft' | 'scheduled' | 'publishing' | 'published' | 'failed';
// Why a post exists. Every card wears one so the mix stays honest.
export type PlannerIntent = 'book' | 'trust' | 'educate' | 'community';
// What a card shows — status plus two derived states (needs review, archived).
export type DisplayState = PlannerStatus | 'needs_review' | 'archived';
export type MediaFileType = 'jpeg' | 'png' | 'webp' | 'gif' | 'mp4' | 'mov' | 'other';
export type MediaRatio = '1:1' | '4:5' | '16:9' | '9:16';

export interface PlannerMedia {
  id: string;
  kind: 'image' | 'video';
  name: string;
  fileType: MediaFileType;
  ratio: MediaRatio;
  tone: string; // gradient classes for the sample tile / upload placeholder
  label?: string; // text drawn on sample tiles
  src?: string; // object URL for device uploads — never persisted
}

export interface PlannerHistory {
  at: string;
  actor: string;
  action: string;
  note?: string;
}

export interface PlannerPost {
  id: string;
  networks: PlannerNetwork[];
  format: PlannerFormat;
  caption: string;
  overrides: Partial<Record<PlannerNetwork, string>>;
  media: PlannerMedia[];
  scheduledFor?: string; // ISO
  status: PlannerStatus;
  source: 'planner' | 'studio';
  contentItemId?: string; // Studio item this post publishes
  approvedVersion?: number; // Studio version that was approved
  title?: string;
  failReason?: string;
  publishedAt?: string;
  createdAt: string;
  history: PlannerHistory[];
  intent?: PlannerIntent;
  quietOverride?: boolean; // this post may publish inside quiet hours
  archived?: boolean; // kept for reference, hidden from the calendar
}

export interface NetworkConnection {
  connected: boolean;
  accountName?: string; // Page name or @handle
  connectedAt?: string;
}

export type MetaConnections = Record<PlannerNetwork, NetworkConnection>;

export interface PlannerState {
  posts: PlannerPost[];
  connections: MetaConnections;
  clockOffsetMs: number; // demo "skip ahead"
  failNext: boolean; // demo: next publish attempt fails
  igExternalUsed: { count: number; at: string } | null; // demo: posts made by other tools
  themes: Record<string, string>; // week-start key → THEME_LIBRARY id (the patient question that week answers)
}

export type IssueSeverity = 'blocker' | 'warning';

export interface PlannerIssue {
  id: string;
  severity: IssueSeverity;
  network?: PlannerNetwork;
  scope: 'account' | 'content' | 'media' | 'time' | 'safety' | 'limit';
  message: string;
}

export const NL = String.fromCharCode(10);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export const NETWORKS: PlannerNetwork[] = ['facebook', 'instagram'];

export const NETWORK_META: Record<PlannerNetwork, { label: string; short: string; color: string; account: string }> = {
  facebook: { label: 'Facebook', short: 'FB', color: '#1877F2', account: 'Facebook Page' },
  instagram: { label: 'Instagram', short: 'IG', color: '#D62976', account: 'Instagram professional account' },
};

export const FORMAT_META: Record<PlannerFormat, { label: string; hint: string }> = {
  post: { label: 'Post', hint: 'Feed post · photo, carousel or video' },
  reel: { label: 'Reel', hint: 'One vertical video · 9:16 works best' },
  story: { label: 'Story', hint: 'One photo or video · disappears after 24 hours' },
};

export const STATUS_LABEL: Record<PlannerStatus, { label: string; tone: 'gray' | 'blue' | 'purple' | 'green' | 'red' }> = {
  draft: { label: 'Draft', tone: 'gray' },
  scheduled: { label: 'Scheduled', tone: 'blue' },
  publishing: { label: 'Publishing…', tone: 'purple' },
  published: { label: 'Published', tone: 'green' },
  failed: { label: 'Failed · not posted', tone: 'red' },
};

// Card colour = review state. Every state has an icon AND a word in the UI so
// colour is never the only cue.
export const STATE_META: Record<DisplayState, { label: string; short: string; tone: 'gray' | 'amber' | 'blue' | 'purple' | 'green' | 'red'; bar: string; card: string }> = {
  draft: { label: 'Draft', short: 'Draft', tone: 'gray', bar: 'border-l-slate-300', card: 'bg-white' },
  needs_review: { label: 'Needs review', short: 'Review', tone: 'amber', bar: 'border-l-amber-400', card: 'bg-amber-50/70' },
  scheduled: { label: 'Scheduled', short: 'Scheduled', tone: 'blue', bar: 'border-l-sky-500', card: 'bg-sky-50/60' },
  publishing: { label: 'Publishing…', short: 'Publishing', tone: 'purple', bar: 'border-l-[#2f9a62]', card: 'bg-[#f3faf6]' },
  published: { label: 'Posted', short: 'Posted', tone: 'green', bar: 'border-l-emerald-500', card: 'bg-emerald-50/60' },
  failed: { label: 'Failed · not posted', short: 'Failed', tone: 'red', bar: 'border-l-red-500', card: 'bg-red-50/70' },
  archived: { label: 'Archived', short: 'Archived', tone: 'gray', bar: 'border-l-slate-200', card: 'bg-slate-50 opacity-70' },
};

export const INTENTS: PlannerIntent[] = ['book', 'trust', 'educate', 'community'];

export const INTENT_META: Record<PlannerIntent, { label: string; hint: string; tone: 'purple' | 'blue' | 'green' | 'amber'; result: string }> = {
  book: { label: 'Book', hint: 'Asks for the appointment — insurance, openings, how to book.', tone: 'purple', result: 'booking clicks' },
  trust: { label: 'Trust', hint: 'Shows who you are — your face, your office, your credentials.', tone: 'blue', result: 'profile visits' },
  educate: { label: 'Educate', hint: 'Teaches one useful thing. Most posts land here.', tone: 'green', result: 'saves & shares' },
  community: { label: 'Community', hint: 'Local, seasonal, behind the scenes.', tone: 'amber', result: 'comments' },
};

// Quiet hours — nothing publishes overnight unless the post says "Post anyway".
export const QUIET_HOURS = { start: 22, end: 6 }; // 10 PM – 6 AM local

export function isQuietHour(iso: string): boolean {
  const h = new Date(iso).getHours();
  return h >= QUIET_HOURS.start || h < QUIET_HOURS.end;
}

export const QUIET_LABEL = `${hourLabel(QUIET_HOURS.start)}–${hourLabel(QUIET_HOURS.end)}`;

// The guardrails every post is checked against, in the order they show.
export const GUARDRAILS: { id: string; label: string; rules: string[] }[] = [
  { id: 'phi', label: 'No patient details (PHI)', rules: ['phi', 'testimonial'] },
  { id: 'promise', label: 'No guarantees or cure claims', rules: ['guarantee', 'superlative'] },
  { id: 'facts', label: 'Matches Practice Info (insurance, states, credentials)', rules: ['insurance-missing', 'insurance-wrong', 'accepting', 'state-unlicensed', 'state-nationwide', 'cred-wrong', 'cred-missing', 'dr-title'] },
  { id: 'medication', label: 'Medication posts carry the disclaimer', rules: ['medication', 'advice'] },
  { id: 'crisis', label: 'Mental-health topics include 988', rules: ['crisis-988'] },
  { id: 'photos', label: 'No before/after patient photos without a consent record', rules: ['before-after'] },
];

// Weekly themes — the patient question a week answers. Each theme ships two
// sample drafts so "Draft from theme" has something to hand you.
export interface ThemeDraft {
  format: PlannerFormat;
  networks: PlannerNetwork[];
  intent: PlannerIntent;
  mediaId?: string;
  caption: (f: PracticeFacts) => string;
}

export interface PlannerTheme {
  id: string;
  question: string;
  intent: PlannerIntent;
  drafts: ThemeDraft[];
}

export const THEME_LIBRARY: PlannerTheme[] = [
  {
    id: 'insurance',
    question: 'Do you take my insurance?',
    intent: 'book',
    drafts: [
      {
        format: 'post', networks: ['facebook', 'instagram'], intent: 'book', mediaId: 'm-office',
        caption: (f) => [`Yes — ${f.practiceName} is in network with ${f.insurances.join(', ')}.`, '', 'Not sure what your plan covers? Send us your card and we’ll check before your first visit.', '', `Book online: ${f.bookingUrl}`].join(NL),
      },
      {
        format: 'story', networks: ['instagram'], intent: 'book', mediaId: 'm-tall',
        caption: () => '',
      },
    ],
  },
  {
    id: 'speed',
    question: 'How fast can I get in?',
    intent: 'book',
    drafts: [
      {
        format: 'post', networks: ['facebook', 'instagram'], intent: 'book', mediaId: 'm-morning',
        caption: (f) => [f.acceptingNewPatients ? 'New patients usually get a first visit within two weeks — often sooner.' : 'We keep a short waitlist and reach out the moment a spot opens.', '', 'Telehealth or in person, you pick.', '', f.acceptingNewPatients ? `See open times: ${f.bookingUrl}` : `Join the list: ${f.phone}`].join(NL),
      },
      {
        format: 'reel', networks: ['instagram'], intent: 'trust', mediaId: 'm-video',
        caption: () => ['What your first visit actually looks like, in 60 seconds.', '', '#firstvisit #psychiatricnurse'].join(NL),
      },
    ],
  },
  {
    id: 'refills',
    question: 'Can you do refills?',
    intent: 'educate',
    drafts: [
      {
        format: 'post', networks: ['facebook', 'instagram'], intent: 'educate', mediaId: 'm-quote',
        caption: (f) => ['Refills happen at your follow-up visits, so nothing runs out between appointments.', '', 'Running low? Message the office three business days ahead and we’ll sort it.', '', `This is general information, not medical advice. Questions about your own medication belong in a visit with ${f.clinicianName}.`].join(NL),
      },
      {
        format: 'post', networks: ['facebook'], intent: 'community',
        caption: () => 'Front desk tip: the pharmacy you list at your first visit is the one we send to. Moved or switched? Tell us before your next appointment.',
      },
    ],
  },
  {
    id: 'kids',
    question: 'Do you see kids?',
    intent: 'educate',
    drafts: [
      {
        format: 'post', networks: ['facebook', 'instagram'], intent: 'educate', mediaId: 'm-slide1',
        caption: (f) => [`${f.practiceName} sees adults 18 and up.`, '', 'For children and teens we keep a short list of local child psychiatric providers we trust — call and we’ll point you the right way.', '', `${f.phone}`].join(NL),
      },
      {
        format: 'post', networks: ['instagram'], intent: 'trust', mediaId: 'm-wide',
        caption: () => ['Meet the people who answer the phone 👋', '', '#meettheteam'].join(NL),
      },
    ],
  },
];

export function themeById(id: string | undefined): PlannerTheme | undefined {
  return THEME_LIBRARY.find((t) => t.id === id);
}

// Meta's published limits (Graph API, 2026). Captions over Facebook's limit are
// effectively impossible; Instagram's are the ones people hit.
export const LIMITS = {
  minLeadMs: 10 * MIN, // Facebook needs 10 min–30 days; we use the same floor for Instagram
  fbMaxLeadMs: 30 * DAY,
  fbCaptionMax: 63_206,
  igCaptionMax: 2_200,
  igHashtagMax: 30,
  igMentionMax: 20,
  igCarouselMax: 10,
  igDailyMax: 100, // API-published posts per rolling 24 hours
};

export const SAMPLE_MEDIA: PlannerMedia[] = [
  { id: 'm-morning', kind: 'image', name: 'morning-routine.jpg', fileType: 'jpeg', ratio: '1:1', tone: 'from-[#f6d9c4] to-[#e9a98b]', label: 'Small steps count' },
  { id: 'm-office', kind: 'image', name: 'office-waiting-room.jpg', fileType: 'jpeg', ratio: '4:5', tone: 'from-[#d8e6df] to-[#8fb5a3]', label: 'Our office' },
  { id: 'm-quote', kind: 'image', name: 'quote-card.png', fileType: 'png', ratio: '1:1', tone: 'from-[#e3f4ea] to-[#74c99c]', label: '“Rest is productive”' },
  { id: 'm-slide1', kind: 'image', name: 'adhd-myths-1.jpg', fileType: 'jpeg', ratio: '1:1', tone: 'from-[#fdf0c9] to-[#f2c35b]', label: 'ADHD myths · 1' },
  { id: 'm-slide2', kind: 'image', name: 'adhd-myths-2.jpg', fileType: 'jpeg', ratio: '1:1', tone: 'from-[#fde2d6] to-[#f29b7a]', label: 'ADHD myths · 2' },
  { id: 'm-slide3', kind: 'image', name: 'adhd-myths-3.jpg', fileType: 'jpeg', ratio: '1:1', tone: 'from-[#dcecf9] to-[#7fb2e3]', label: 'ADHD myths · 3' },
  { id: 'm-tall', kind: 'image', name: 'telehealth-story.jpg', fileType: 'jpeg', ratio: '9:16', tone: 'from-[#a7dfc1] to-[#2f9a62]', label: 'Telehealth in CA' },
  { id: 'm-wide', kind: 'image', name: 'team-banner.jpg', fileType: 'jpeg', ratio: '16:9', tone: 'from-[#e6eef0] to-[#9fb8bf]', label: 'Meet the team' },
  { id: 'm-video', kind: 'video', name: 'breathing-exercise.mp4', fileType: 'mp4', ratio: '9:16', tone: 'from-[#cfe3f3] to-[#5b8fbf]', label: '60-sec breathing' },
];

export const RATIO_CLASS: Record<MediaRatio, string> = {
  '1:1': 'aspect-square',
  '4:5': 'aspect-[4/5]',
  '16:9': 'aspect-video',
  '9:16': 'aspect-[9/16]',
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

export function mediaById(id: string): PlannerMedia | undefined {
  return SAMPLE_MEDIA.find((m) => m.id === id);
}

export function fileTypeFrom(mime: string, name: string): MediaFileType {
  const ext = (name.split('.').pop() || '').toLowerCase();
  const m = mime.toLowerCase();
  if (m === 'image/jpeg' || ext === 'jpg' || ext === 'jpeg') return 'jpeg';
  if (m === 'image/png' || ext === 'png') return 'png';
  if (m === 'image/webp' || ext === 'webp') return 'webp';
  if (m === 'image/gif' || ext === 'gif') return 'gif';
  if (m === 'video/mp4' || ext === 'mp4') return 'mp4';
  if (m === 'video/quicktime' || ext === 'mov') return 'mov';
  return 'other';
}

export function captionFor(post: Pick<PlannerPost, 'caption' | 'overrides'>, net: PlannerNetwork): string {
  const o = post.overrides[net];
  return typeof o === 'string' ? o : post.caption;
}

export function hashtagCount(text: string): number {
  return (text.match(/#[A-Za-z0-9_]+/g) || []).length;
}

export function mentionCount(text: string): number {
  return (text.match(/(^|[^A-Za-z0-9_])@[A-Za-z0-9_.]+/g) || []).length;
}

export function firstLine(text: string, max = 60): string {
  const line = (text.split(NL).find((l) => l.trim()) || '').trim();
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

export function handleFrom(practiceName: string): string {
  return practiceName.toLowerCase().replace(/[^a-z0-9]/g, '');
}

// ---------------------------------------------------------------------------
// Local-time date keys (YYYY-MM-DD). Client-only — callers run these in effects.
// ---------------------------------------------------------------------------

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function localDayKey(d: Date | string): string {
  const x = typeof d === 'string' ? new Date(d) : d;
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

export function dayKeyToDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function atLocal(key: string, hhmm: string): string {
  const d = dayKeyToDate(key);
  const [h, mi] = hhmm.split(':').map(Number);
  d.setHours(h || 0, mi || 0, 0, 0);
  return d.toISOString();
}

export function timeValue(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function hourLabel(h: number): string {
  const suffix = h < 12 ? 'AM' : 'PM';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr} ${suffix}`;
}

export function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function dayLabel(key: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }): string {
  return dayKeyToDate(key).toLocaleDateString('en-US', opts);
}

export function whenLabel(iso: string): string {
  return `${dayLabel(localDayKey(iso))} · ${timeLabel(iso)}`;
}

export function addDaysKey(key: string, n: number): string {
  const d = dayKeyToDate(key);
  d.setDate(d.getDate() + n);
  return localDayKey(d);
}

export function startOfWeek(key: string): string {
  const d = dayKeyToDate(key);
  return addDaysKey(key, -d.getDay()); // weeks start on Sunday, like Meta's planner
}

export function addMonthsKey(key: string, n: number): string {
  const d = dayKeyToDate(key);
  return localDayKey(new Date(d.getFullYear(), d.getMonth() + n, 1));
}

export function weekDays(key: string): string[] {
  const start = startOfWeek(key);
  return Array.from({ length: 7 }, (_, i) => addDaysKey(start, i));
}

export function monthGrid(key: string): string[] {
  const d = dayKeyToDate(key);
  const first = localDayKey(new Date(d.getFullYear(), d.getMonth(), 1));
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, i) => addDaysKey(start, i));
}

export function sameMonth(a: string, b: string): boolean {
  return a.slice(0, 7) === b.slice(0, 7);
}

export function moveToDay(iso: string, key: string): string {
  return atLocal(key, timeValue(iso));
}

// ---------------------------------------------------------------------------
// Active times — sample "when your audience is online" hours (Sun..Sat), best
// first. The real version reads Page / Instagram insights once connected.
// ---------------------------------------------------------------------------

const ACTIVE_HOURS: Record<PlannerNetwork, number[][]> = {
  facebook: [[10, 19, 13], [9, 12, 19], [9, 13, 20], [12, 9, 19], [9, 12, 18], [11, 9, 15], [10, 12, 18]],
  instagram: [[11, 19, 14], [7, 12, 20], [12, 20, 7], [7, 12, 21], [12, 19, 8], [11, 13, 17], [10, 14, 19]],
};

export interface ActiveTime {
  hour: number;
  label: string;
  networks: PlannerNetwork[];
}

export function activeTimes(networks: PlannerNetwork[], key: string): ActiveTime[] {
  const nets = networks.length ? networks : NETWORKS;
  const dow = dayKeyToDate(key).getDay();
  const score = new Map<number, { s: number; nets: PlannerNetwork[] }>();
  for (const n of nets) {
    ACTIVE_HOURS[n][dow].forEach((h, rank) => {
      const cur = score.get(h) || { s: 0, nets: [] };
      score.set(h, { s: cur.s + (3 - rank), nets: [...cur.nets, n] });
    });
  }
  return [...score.entries()]
    .sort((a, b) => b[1].s - a[1].s || a[0] - b[0])
    .slice(0, 3)
    .map(([hour, v]) => ({ hour, label: hourLabel(hour), networks: v.nets }))
    .sort((a, b) => a.hour - b.hour);
}

// Next active slot at least 30 minutes after fromIso.
export function nextActiveSlot(networks: PlannerNetwork[], fromIso: string): string {
  const from = new Date(fromIso).getTime() + 30 * MIN;
  const startKey = localDayKey(fromIso);
  for (let i = 0; i < 8; i++) {
    const key = addDaysKey(startKey, i);
    for (const t of activeTimes(networks, key)) {
      const iso = atLocal(key, `${pad(t.hour)}:00`);
      if (new Date(iso).getTime() >= from) return iso;
    }
  }
  return new Date(from + HOUR).toISOString();
}

// ---------------------------------------------------------------------------
// Validation — what Meta would reject, plus our safety checks
// ---------------------------------------------------------------------------

export interface ValidateCtx {
  nowIso: string;
  connections: MetaConnections;
  posts: PlannerPost[];
  facts: PracticeFacts;
  studioItems: ContentItem[];
  igExternalUsed: PlannerState['igExternalUsed'];
  mode: 'draft' | 'schedule' | 'now' | 'publish';
}

// Instagram posts published (or due to publish) in the 24 hours up to atIso.
export function igUsage(
  posts: PlannerPost[],
  atIso: string,
  excludeId?: string,
  external?: PlannerState['igExternalUsed'],
): number {
  const at = new Date(atIso).getTime();
  const from = at - DAY;
  let n = 0;
  for (const p of posts) {
    if (p.id === excludeId || !p.networks.includes('instagram')) continue;
    const when =
      p.status === 'published' && p.publishedAt
        ? p.publishedAt
        : p.status === 'scheduled' || p.status === 'publishing'
          ? p.scheduledFor
          : undefined;
    if (!when) continue;
    const t = new Date(when).getTime();
    if (t > from && t <= at) n++;
  }
  if (external) {
    const t = new Date(external.at).getTime();
    if (t > from && t <= at) n += external.count;
  }
  return n;
}

// A Studio-sourced post may only publish the exact text that was approved.
export function studioLinkProblem(post: PlannerPost, studioItems: ContentItem[]): string | null {
  if (post.source !== 'studio' || post.status === 'published') return null;
  const item = studioItems.find((i) => i.id === post.contentItemId);
  if (!item) return 'The approved Content Studio item was removed, so this can’t post.';
  if (item.status === 'posted' || item.status === 'published') return 'Already marked posted in Content Studio — delete this to avoid posting twice.';
  if (item.status !== 'ready_to_post') return 'Back in review in Content Studio. It can’t post until it’s approved again.';
  if (item.version !== post.approvedVersion) return 'The Studio text changed after you scheduled it. Use the newly approved text first.';
  return null;
}

export function validatePost(post: PlannerPost, ctx: ValidateCtx): PlannerIssue[] {
  const out: PlannerIssue[] = [];
  const add = (i: PlannerIssue) => {
    if (!out.some((o) => o.id === i.id)) out.push(i);
  };
  const images = post.media.filter((m) => m.kind === 'image');
  const videos = post.media.filter((m) => m.kind === 'video');

  if (!post.networks.length) add({ id: 'no-network', severity: 'blocker', scope: 'account', message: 'Choose Facebook, Instagram or both.' });

  for (const net of post.networks) {
    if (!ctx.connections[net].connected) {
      add({ id: `conn-${net}`, severity: 'blocker', scope: 'account', network: net, message: `Connect your ${NETWORK_META[net].account} first.` });
    }
  }

  const anyText = post.networks.some((n) => captionFor(post, n).trim());
  if (!anyText && !post.media.length) add({ id: 'empty', severity: 'blocker', scope: 'content', message: 'Add text or media.' });

  // Format rules (both networks)
  if (post.format === 'reel') {
    if (videos.length !== 1 || images.length) add({ id: 'reel-media', severity: 'blocker', scope: 'media', message: 'A Reel needs exactly one video and no photos.' });
    else if (videos[0].ratio !== '9:16') add({ id: 'reel-ratio', severity: 'warning', scope: 'media', message: 'Reels are 9:16. This video will show with bars.' });
  }
  if (post.format === 'story') {
    if (post.media.length !== 1) add({ id: 'story-media', severity: 'blocker', scope: 'media', message: 'A Story needs exactly one photo or video.' });
    else if (post.media[0].ratio !== '9:16') add({ id: 'story-ratio', severity: 'warning', scope: 'media', message: 'Stories are full-screen 9:16. This will be letterboxed.' });
    if (anyText) add({ id: 'story-caption', severity: 'warning', scope: 'content', message: 'Stories don’t show captions. Put the words on the image instead.' });
  }

  // Facebook
  if (post.networks.includes('facebook')) {
    const cap = captionFor(post, 'facebook');
    if (cap.length > LIMITS.fbCaptionMax) add({ id: 'fb-length', severity: 'blocker', scope: 'content', network: 'facebook', message: `Facebook text is over ${LIMITS.fbCaptionMax.toLocaleString('en-US')} characters.` });
    if (post.format === 'post' && images.length && videos.length) add({ id: 'fb-mixed', severity: 'blocker', scope: 'media', network: 'facebook', message: 'Facebook posts hold photos or one video, not both.' });
    if (post.format === 'post' && videos.length > 1) add({ id: 'fb-videos', severity: 'blocker', scope: 'media', network: 'facebook', message: 'Facebook posts hold one video at a time.' });
    if (post.format === 'post' && !images.length && !videos.length && !cap.trim()) add({ id: 'fb-empty', severity: 'blocker', scope: 'content', network: 'facebook', message: 'Add text or media for Facebook.' });
  }

  // Instagram
  if (post.networks.includes('instagram')) {
    const cap = captionFor(post, 'instagram');
    if (!post.media.length) add({ id: 'ig-media', severity: 'blocker', scope: 'media', network: 'instagram', message: 'Instagram needs at least one photo or video.' });
    if (cap.length > LIMITS.igCaptionMax) add({ id: 'ig-length', severity: 'blocker', scope: 'content', network: 'instagram', message: `Instagram captions max out at ${LIMITS.igCaptionMax.toLocaleString('en-US')} characters (${cap.length.toLocaleString('en-US')} now).` });
    const tags = hashtagCount(cap);
    if (tags > LIMITS.igHashtagMax) add({ id: 'ig-tags', severity: 'blocker', scope: 'content', network: 'instagram', message: `Instagram allows ${LIMITS.igHashtagMax} hashtags (${tags} now).` });
    const mentions = mentionCount(cap);
    if (mentions > LIMITS.igMentionMax) add({ id: 'ig-mentions', severity: 'blocker', scope: 'content', network: 'instagram', message: `Instagram allows ${LIMITS.igMentionMax} @mentions (${mentions} now).` });
    if (post.media.length > LIMITS.igCarouselMax) add({ id: 'ig-carousel', severity: 'blocker', scope: 'media', network: 'instagram', message: `Instagram carousels hold up to ${LIMITS.igCarouselMax} items (${post.media.length} now).` });
    if (images.some((m) => m.fileType === 'gif')) add({ id: 'ig-gif', severity: 'blocker', scope: 'media', network: 'instagram', message: 'Instagram doesn’t accept GIFs. Use a JPEG photo or an MP4 video.' });
    if (images.some((m) => m.fileType === 'png' || m.fileType === 'webp')) add({ id: 'ig-jpeg', severity: 'warning', scope: 'media', network: 'instagram', message: 'Instagram publishing takes JPEG only. PNG/WebP files will be converted to JPEG.' });
    if (post.format === 'post') {
      if (post.media.length > 1 && post.media.some((m) => m.ratio !== post.media[0].ratio)) add({ id: 'ig-crop', severity: 'warning', scope: 'media', network: 'instagram', message: `Carousel items are cropped to the first item’s shape (${post.media[0].ratio}).` });
      if (post.media.length === 1 && images.length === 1 && images[0].ratio === '9:16') add({ id: 'ig-tall', severity: 'warning', scope: 'media', network: 'instagram', message: 'Tall photos are cropped to 4:5 in the Instagram feed.' });
      if (post.media.length === 1 && videos.length === 1) add({ id: 'ig-reel', severity: 'warning', scope: 'media', network: 'instagram', message: 'Instagram publishes a single video as a Reel.' });
    }
    const at = ctx.mode === 'schedule' && post.scheduledFor ? post.scheduledFor : ctx.nowIso;
    if (ctx.mode !== 'draft') {
      const used = igUsage(ctx.posts, at, post.id, ctx.igExternalUsed);
      if (used >= LIMITS.igDailyMax) add({ id: 'ig-daily', severity: 'blocker', scope: 'limit', network: 'instagram', message: `Instagram allows ${LIMITS.igDailyMax} posts from apps in 24 hours. ${used} are already used around this time — pick a later time.` });
      else if (used >= LIMITS.igDailyMax - 5) add({ id: 'ig-daily-near', severity: 'warning', scope: 'limit', network: 'instagram', message: `${used} of ${LIMITS.igDailyMax} Instagram app posts used in this 24-hour window.` });
    }
  }

  // Time window
  if (ctx.mode === 'schedule') {
    if (!post.scheduledFor) add({ id: 'time-missing', severity: 'blocker', scope: 'time', message: 'Pick a date and time.' });
    else {
      const lead = new Date(post.scheduledFor).getTime() - new Date(ctx.nowIso).getTime();
      if (lead < LIMITS.minLeadMs) add({ id: 'time-soon', severity: 'blocker', scope: 'time', message: 'Pick a time at least 10 minutes from now, or use Post now.' });
      else if (post.networks.includes('facebook') && lead > LIMITS.fbMaxLeadMs) add({ id: 'time-far', severity: 'blocker', scope: 'time', network: 'facebook', message: 'Facebook schedules up to 30 days ahead.' });
    }
  }

  // Quiet hours — overnight publishing is off unless this post says Post anyway
  if (!post.quietOverride && (ctx.mode === 'schedule' || ctx.mode === 'now')) {
    const at = ctx.mode === 'schedule' ? post.scheduledFor : ctx.nowIso;
    if (at && isQuietHour(at)) add({ id: 'quiet-hours', severity: 'blocker', scope: 'time', message: `Quiet hours: nothing publishes ${QUIET_LABEL}. Move it to daytime, or turn on “Post anyway” for this post.` });
  }

  // Studio link — fail closed if the approved text moved
  const link = studioLinkProblem(post, ctx.studioItems);
  if (link) add({ id: 'studio-link', severity: 'blocker', scope: 'safety', message: link });

  // Safety checks on words written here (Studio items were already reviewed)
  if (post.source === 'planner') {
    const texts = new Map<string, PlannerNetwork>();
    for (const n of post.networks) {
      const t = captionFor(post, n).trim();
      if (t && !texts.has(t)) texts.set(t, n);
    }
    for (const [body, channel] of texts) {
      const flags = checkContent({ id: post.id, title: '', body, channel }, ctx.facts, []);
      for (const f of flags) {
        if (f.rule === 'length' || f.rule === 'similar') continue;
        add({
          id: `safety-${f.rule}`,
          severity: f.severity,
          scope: 'safety',
          message: `${f.title}${f.excerpt ? ` — “${f.excerpt}”` : ''}. ${f.detail}`,
        });
      }
      if (/before[\s/&-]+(and\s+)?after/i.test(body)) {
        add({ id: 'safety-before-after', severity: 'blocker', scope: 'safety', message: 'Before/after patient photos need a signed consent on file. There is no consent record attached to this post.' });
      }
    }
  }

  return out.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'blocker' ? -1 : 1));
}

export function blockers(issues: PlannerIssue[]): PlannerIssue[] {
  return issues.filter((i) => i.severity === 'blocker');
}

// Card state: archived wins, then a draft/failed post with a safety blocker is
// "needs review" (amber), otherwise the plain status.
export function displayState(post: PlannerPost, issues: PlannerIssue[]): DisplayState {
  if (post.archived) return 'archived';
  if ((post.status === 'draft' || post.status === 'failed') && issues.some((i) => i.severity === 'blocker' && i.scope === 'safety')) return 'needs_review';
  return post.status;
}

// Pass/flag per guardrail for the composer's before-and-after panel.
export function guardrailReport(issues: PlannerIssue[]): { id: string; label: string; ok: boolean; issues: PlannerIssue[] }[] {
  return GUARDRAILS.map((g) => {
    const hits = issues.filter((i) => i.scope === 'safety' && g.rules.some((r) => i.id === `safety-${r}`));
    return { id: g.id, label: g.label, ok: hits.length === 0, issues: hits };
  });
}

// ---------------------------------------------------------------------------
// Rhythm — streak, gaps, intent mix, fill, best-time hint. Sample maths on the
// posts in this preview; the real version reads Meta insights.
// ---------------------------------------------------------------------------

export function liveOn(p: PlannerPost): string | undefined {
  if (p.archived) return undefined;
  if (p.status === 'published') return p.publishedAt || p.scheduledFor;
  if (p.status === 'scheduled' || p.status === 'publishing') return p.scheduledFor;
  return undefined;
}

function postsInWeek(posts: PlannerPost[], weekStart: string, publishedOnly: boolean): PlannerPost[] {
  const end = addDaysKey(weekStart, 7);
  return posts.filter((p) => {
    if (publishedOnly && p.status !== 'published') return false;
    const at = liveOn(p);
    if (!at) return false;
    const k = localDayKey(at);
    return k >= weekStart && k < end;
  });
}

// Consecutive weeks (ending this week or last) with at least `min` posts live.
export function streakWeeks(posts: PlannerPost[], nowIso: string, min = 2): number {
  let week = startOfWeek(localDayKey(nowIso));
  let n = 0;
  // This week counts once it has hit the bar; otherwise start from last week.
  if (postsInWeek(posts, week, true).length < min) week = addDaysKey(week, -7);
  for (let i = 0; i < 52; i++) {
    if (postsInWeek(posts, week, true).length < min) break;
    n++;
    week = addDaysKey(week, -7);
  }
  return n;
}

export interface WeekSummary {
  weekStart: string;
  scheduled: number; // scheduled or publishing this week
  posted: number;
  gapDays: string[]; // day keys in the week with nothing live, from today on
}

export function weekSummary(posts: PlannerPost[], nowIso: string): WeekSummary {
  const today = localDayKey(nowIso);
  const weekStart = startOfWeek(today);
  const live = postsInWeek(posts, weekStart, false);
  const days = new Set(live.map((p) => localDayKey(liveOn(p) as string)));
  const gapDays = Array.from({ length: 7 }, (_, i) => addDaysKey(weekStart, i)).filter((k) => k >= today && !days.has(k));
  return {
    weekStart,
    scheduled: live.filter((p) => p.status !== 'published').length,
    posted: live.filter((p) => p.status === 'published').length,
    gapDays,
  };
}

export interface IntentMix {
  counts: Record<PlannerIntent, number>;
  nudge: string | null;
}

// Looks at the last four weeks plus everything scheduled.
export function intentMix(posts: PlannerPost[], nowIso: string): IntentMix {
  const since = new Date(nowIso).getTime() - 28 * DAY;
  const counts: Record<PlannerIntent, number> = { book: 0, trust: 0, educate: 0, community: 0 };
  let lastBook: number | null = null;
  let total = 0;
  for (const p of posts) {
    const at = liveOn(p);
    if (!at) continue;
    const t = new Date(at).getTime();
    if (t < since) continue;
    total++;
    const intent = p.intent || 'educate';
    counts[intent]++;
    if (intent === 'book' && (lastBook === null || t > lastBook)) lastBook = t;
  }
  let nudge: string | null = null;
  if (total >= 3) {
    if (!counts.book) nudge = 'No Book post in four weeks. Add one that answers “Do you take my insurance?” or “How fast can I get in?”';
    else if (lastBook !== null && new Date(nowIso).getTime() - lastBook > 21 * DAY && !posts.some((p) => p.intent === 'book' && p.status === 'scheduled')) nudge = '3 weeks without a Book post. Patients need the ask, not just the lesson.';
    else if (!counts.trust) nudge = 'All lessons, no face. Add a Trust post — you, your office, your credentials.';
    else if (counts.educate === total) nudge = 'Every post is Educate. Mix in one Book and one Trust post this month.';
    else if (counts.book > total / 2) nudge = 'More than half your posts ask for a booking. Balance with an Educate or Community post.';
  }
  return { counts, nudge };
}

export interface IntentResult {
  intent: PlannerIntent;
  posts: number;
  reach: number;
  actions: number; // the intent's own result (booking clicks, profile visits…)
}

// Deterministic sample numbers per intent, sized to the posts that went out.
export function sampleResultsByIntent(posts: PlannerPost[]): IntentResult[] {
  const base: Record<PlannerIntent, { reach: number; rate: number }> = {
    book: { reach: 310, rate: 0.045 },
    trust: { reach: 420, rate: 0.06 },
    educate: { reach: 560, rate: 0.035 },
    community: { reach: 380, rate: 0.05 },
  };
  return INTENTS.map((intent) => {
    const mine = posts.filter((p) => p.status === 'published' && !p.archived && (p.intent || 'educate') === intent);
    const reach = mine.reduce((s, p, i) => s + base[intent].reach + ((p.id.length + i * 7) % 90) + (p.networks.length - 1) * 140, 0);
    return { intent, posts: mine.length, reach, actions: Math.round(reach * base[intent].rate) };
  });
}

// Next open active-time slot this week that isn't taken, isn't in quiet hours
// and is still at least 30 minutes away. Drives the in-calendar hint card.
export function bestOpenSlot(posts: PlannerPost[], nowIso: string, networks: PlannerNetwork[] = ['instagram']): { iso: string; network: PlannerNetwork } | null {
  const from = new Date(nowIso).getTime() + 30 * MIN;
  const today = localDayKey(nowIso);
  const weekEnd = addDaysKey(startOfWeek(today), 7);
  const taken = posts.map(liveOn).filter((x): x is string => Boolean(x)).map((x) => new Date(x).getTime());
  for (let key = today; key < weekEnd; key = addDaysKey(key, 1)) {
    for (const t of activeTimes(networks, key)) {
      const iso = atLocal(key, `${pad(t.hour)}:00`);
      const ms = new Date(iso).getTime();
      if (ms < from || isQuietHour(iso)) continue;
      if (taken.some((x) => Math.abs(x - ms) < 2 * HOUR)) continue;
      return { iso, network: t.networks[0] || networks[0] };
    }
  }
  return null;
}

// Fill this week / month: drop approved Studio drafts into the best open slots.
// One post per open day, active hours only, never quiet hours, Facebook within
// 30 days. Returns the new posts (already scheduled) in order.
export function fillSlots(
  state: PlannerState,
  items: ContentItem[],
  range: 'week' | 'month',
  nowIso: string,
  makeId: () => string,
): PlannerPost[] {
  const today = localDayKey(nowIso);
  const start = range === 'week' ? startOfWeek(today) : today.slice(0, 8) + '01';
  const end = range === 'week' ? addDaysKey(start, 7) : addMonthsKey(start, 1);
  const from = new Date(nowIso).getTime() + LIMITS.minLeadMs;
  const fbMax = new Date(nowIso).getTime() + LIMITS.fbMaxLeadMs;
  const busy = new Set(state.posts.map(liveOn).filter((x): x is string => Boolean(x)).map(localDayKey));
  const out: PlannerPost[] = [];
  const queue = [...items];
  for (let key = today; key < end && queue.length; key = addDaysKey(key, 1)) {
    if (key < start || busy.has(key)) continue;
    const item = queue[0];
    const net: PlannerNetwork = item.channel === 'instagram' ? 'instagram' : 'facebook';
    const slot = activeTimes([net], key)
      .map((t) => atLocal(key, `${pad(t.hour)}:00`))
      .find((iso) => {
        const ms = new Date(iso).getTime();
        return ms >= from && !isQuietHour(iso) && (net !== 'facebook' || ms <= fbMax);
      });
    if (!slot) continue;
    queue.shift();
    const post: PlannerPost = { ...postFromStudio(makeId(), item, nowIso, slot), intent: 'educate', status: 'scheduled' };
    out.push(logged(post, 'You', 'Scheduled by Fill', nowIso, whenLabel(slot)));
    busy.add(key);
  }
  return out;
}

// Sunday-evening style reminder copy for the tray.
export function readyReminder(ready: number, waiting: number): string {
  if (!ready && !waiting) return 'Nothing waiting in Content Studio.';
  const a = ready ? `${ready} ${ready === 1 ? 'post is' : 'posts are'} ready to place` : 'No posts are ready yet';
  const b = waiting ? `, ${waiting} still ${waiting === 1 ? 'needs' : 'need'} your approval` : '';
  return `${a}${b}.`;
}

// Drafts a week's posts from its theme. Lands them as drafts on open days of
// that week (never quiet hours) so you place and approve, not us.
export function draftsFromTheme(theme: PlannerTheme, weekStart: string, state: PlannerState, facts: PracticeFacts, nowIso: string, makeId: () => string): PlannerPost[] {
  const busy = new Set(state.posts.map(liveOn).filter((x): x is string => Boolean(x)).map(localDayKey));
  const from = new Date(nowIso).getTime() + LIMITS.minLeadMs;
  const days = Array.from({ length: 7 }, (_, i) => addDaysKey(weekStart, i)).filter((k) => !busy.has(k));
  const out: PlannerPost[] = [];
  theme.drafts.forEach((d, i) => {
    const key = days[i * 2] || days[i] || addDaysKey(weekStart, 1 + i * 2);
    const hour = activeTimes(d.networks, key)[0]?.hour ?? 12;
    let when = atLocal(key, `${pad(hour)}:00`);
    if (new Date(when).getTime() < from) when = nextActiveSlot(d.networks, nowIso);
    const post: PlannerPost = {
      ...blankPost(makeId(), nowIso, d.networks, when),
      format: d.format,
      caption: d.caption(facts),
      media: d.mediaId ? media(d.mediaId) : [],
      intent: d.intent,
      title: theme.question,
    };
    out.push(logged(post, 'Content Studio', 'Drafted from theme', nowIso, theme.question));
  });
  return out;
}

// ---------------------------------------------------------------------------
// Transitions
// ---------------------------------------------------------------------------

export function newPostId(): string {
  return `pl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function logged(post: PlannerPost, actor: string, action: string, at: string, note?: string): PlannerPost {
  return { ...post, history: [...post.history, { at, actor, action, note }] };
}

export function blankPost(id: string, nowIso: string, networks: PlannerNetwork[], scheduledFor?: string): PlannerPost {
  return {
    id,
    networks,
    format: 'post',
    caption: '',
    overrides: {},
    media: [],
    scheduledFor,
    status: 'draft',
    source: 'planner',
    createdAt: nowIso,
    history: [],
  };
}

export function postFromStudio(id: string, item: ContentItem, nowIso: string, when: string): PlannerPost {
  const net: PlannerNetwork = item.channel === 'instagram' ? 'instagram' : 'facebook';
  return {
    ...blankPost(id, nowIso, [net], when),
    caption: item.body,
    media: net === 'instagram' ? [SAMPLE_MEDIA[0]] : [],
    source: 'studio',
    contentItemId: item.id,
    approvedVersion: item.version,
    title: item.title,
  };
}

export function saveAs(post: PlannerPost, status: 'draft' | 'scheduled', actor: string, at: string, isNew: boolean): PlannerPost {
  const next: PlannerPost = { ...post, status, failReason: undefined };
  if (status === 'draft') return logged(next, actor, isNew ? 'Created draft' : 'Saved draft', at);
  return logged(next, actor, isNew ? 'Scheduled' : 'Updated schedule', at, next.scheduledFor ? whenLabel(next.scheduledFor) : undefined);
}

export function markPublishing(post: PlannerPost, actor: string, at: string): PlannerPost {
  return logged({ ...post, status: 'publishing', failReason: undefined }, actor, 'Sent to Meta', at);
}

export function reschedule(post: PlannerPost, iso: string, actor: string, at: string): PlannerPost {
  return logged({ ...post, scheduledFor: iso }, actor, 'Moved', at, whenLabel(iso));
}

export function duplicatePost(post: PlannerPost, id: string, nowIso: string, actor: string): PlannerPost {
  const copy: PlannerPost = {
    ...post,
    id,
    status: 'draft',
    source: 'planner', // the copy is new words to check, not the approved Studio item
    contentItemId: undefined,
    approvedVersion: undefined,
    failReason: undefined,
    publishedAt: undefined,
    createdAt: nowIso,
    history: [],
    title: post.title ? `Copy of ${post.title}` : undefined,
  };
  return logged(copy, actor, 'Duplicated', nowIso);
}

export function setArchived(post: PlannerPost, archived: boolean, actor: string, at: string): PlannerPost {
  const next: PlannerPost = { ...post, archived, status: archived && post.status === 'scheduled' ? 'draft' : post.status };
  return logged(next, actor, archived ? 'Archived' : 'Restored from archive', at, archived && post.status === 'scheduled' ? 'Schedule removed' : undefined);
}

export function syncStudioText(post: PlannerPost, item: ContentItem, actor: string, at: string): PlannerPost {
  return logged(
    { ...post, caption: item.body, overrides: {}, approvedVersion: item.version, title: item.title, failReason: undefined },
    actor,
    'Took the newly approved Studio text',
    at,
    `v${item.version}`,
  );
}

const SIM_ERRORS = [
  'Meta returned an error: the Page access token expired. Reconnect and retry.',
  'Meta returned an error: media could not be processed. Try a different file.',
];

// Final gate right before publishing. Fails closed: any blocker (lost
// connection, Studio text changed, limit hit) means the post is NOT sent.
export function finishPublish(post: PlannerPost, ctx: Omit<ValidateCtx, 'mode'>, failNext: boolean, at: string): PlannerPost {
  const b = blockers(validatePost(post, { ...ctx, mode: 'publish' }));
  if (b.length) return logged({ ...post, status: 'failed', failReason: b[0].message }, 'System', 'Not posted', at, b[0].message);
  if (failNext) {
    const reason = SIM_ERRORS[post.id.length % SIM_ERRORS.length];
    return logged({ ...post, status: 'failed', failReason: reason }, 'Meta', 'Publish failed', at, reason);
  }
  const nets = post.networks.map((n) => NETWORK_META[n].label).join(' + ');
  return logged({ ...post, status: 'published', publishedAt: at, failReason: undefined }, 'Meta', `Published to ${nets}`, at);
}

// Publish everything due by ctx.nowIso, oldest first, so each one sees the
// Instagram 24-hour count including the ones just published.
export function publishDue(
  state: PlannerState,
  ctx: Omit<ValidateCtx, 'mode' | 'posts' | 'connections' | 'igExternalUsed'>,
): { state: PlannerState; published: PlannerPost[]; failed: PlannerPost[] } {
  const now = new Date(ctx.nowIso).getTime();
  const due = state.posts
    .filter((p) => p.status === 'scheduled' && p.scheduledFor && new Date(p.scheduledFor).getTime() <= now)
    .sort((a, b) => new Date(a.scheduledFor || 0).getTime() - new Date(b.scheduledFor || 0).getTime());
  if (!due.length) return { state, published: [], failed: [] };
  let posts = state.posts;
  let failNext = state.failNext;
  const published: PlannerPost[] = [];
  const failed: PlannerPost[] = [];
  for (const p of due) {
    const at = p.scheduledFor || ctx.nowIso;
    const done = finishPublish(p, { ...ctx, nowIso: at, posts, connections: state.connections, igExternalUsed: state.igExternalUsed }, failNext, at);
    if (failNext) failNext = false;
    posts = posts.map((x) => (x.id === p.id ? done : x));
    (done.status === 'published' ? published : failed).push(done);
  }
  return { state: { ...state, posts, failNext }, published, failed };
}

// ---------------------------------------------------------------------------
// Seed + persistence
// ---------------------------------------------------------------------------

export function emptyConnections(): MetaConnections {
  return { facebook: { connected: false }, instagram: { connected: false } };
}

function media(...ids: string[]): PlannerMedia[] {
  return ids.map((id) => mediaById(id)).filter((m): m is PlannerMedia => Boolean(m));
}

export function seedPlanner(nowIso: string, facts: PracticeFacts): PlannerState {
  const today = localDayKey(nowIso);
  const me = facts.clinicianName;
  const insurers = facts.insurances.join(', ');
  const handle = handleFrom(facts.practiceName);
  const base = (id: string, dayOffset: number, hhmm: string): Pick<PlannerPost, 'id' | 'scheduledFor' | 'createdAt' | 'history' | 'overrides' | 'source'> => ({
    id,
    scheduledFor: atLocal(addDaysKey(today, dayOffset), hhmm),
    createdAt: atLocal(addDaysKey(today, Math.min(dayOffset, 0) - 2), '09:00'),
    history: [],
    overrides: {},
    source: 'planner',
  });

  const pub1: PlannerPost = {
    ...base('pl-seed-pub-1', -3, '09:00'),
    networks: ['facebook', 'instagram'],
    format: 'post',
    caption: [
      'Anxiety isn’t a character flaw. It’s your nervous system working overtime.',
      '',
      'One small step for this week: a 5-minute walk before you check your phone.',
      '',
      '#anxietyawareness #mentalhealthmatters #sandiego',
    ].join(NL),
    media: media('m-morning'),
    status: 'published',
    intent: 'educate',
  };
  pub1.publishedAt = pub1.scheduledFor;
  pub1.history = [
    { at: pub1.createdAt, actor: me, action: 'Scheduled', note: whenLabel(pub1.scheduledFor || nowIso) },
    { at: pub1.scheduledFor || nowIso, actor: 'Meta', action: 'Published to Facebook + Instagram' },
  ];

  const pub2: PlannerPost = {
    ...base('pl-seed-pub-2', -1, '19:00'),
    networks: ['instagram'],
    format: 'post',
    caption: ['3 myths about adult ADHD, busted. Swipe through →', '', '#adultadhd #adhdawareness'].join(NL),
    media: media('m-slide1', 'm-slide2', 'm-slide3'),
    status: 'published',
    intent: 'educate',
  };
  pub2.publishedAt = pub2.scheduledFor;
  pub2.history = [
    { at: pub2.createdAt, actor: me, action: 'Scheduled', note: whenLabel(pub2.scheduledFor || nowIso) },
    { at: pub2.scheduledFor || nowIso, actor: 'Meta', action: 'Published to Instagram' },
  ];

  const sch1: PlannerPost = {
    ...base('pl-seed-sch-1', 1, '12:00'),
    networks: ['facebook', 'instagram'],
    format: 'post',
    caption: [
      `Telehealth visits are available anywhere in ${facts.licenseStates.includes('CA') ? 'California' : facts.state}.`,
      'Same care, from your couch.',
      '',
      `Book online: ${facts.bookingUrl}`,
    ].join(NL),
    overrides: {
      instagram: [
        `Telehealth visits are available anywhere in ${facts.licenseStates.includes('CA') ? 'California' : facts.state}. Same care, from your couch.`,
        '',
        'Link in bio to book.',
        '',
        '#telehealth #psychiatry #californiamentalhealth',
      ].join(NL),
    },
    media: media('m-office'),
    status: 'scheduled',
    intent: 'book',
  };
  sch1.history = [{ at: sch1.createdAt, actor: me, action: 'Scheduled', note: whenLabel(sch1.scheduledFor || nowIso) }];

  const sch2: PlannerPost = {
    ...base('pl-seed-sch-2', 3, '20:00'),
    networks: ['instagram'],
    format: 'reel',
    caption: ['Try this 60-second breathing reset with me.', '', '#breathwork #anxietyrelief'].join(NL),
    media: media('m-video'),
    status: 'scheduled',
    intent: 'educate',
  };
  sch2.history = [{ at: sch2.createdAt, actor: me, action: 'Scheduled', note: whenLabel(sch2.scheduledFor || nowIso) }];

  const sch3: PlannerPost = {
    ...base('pl-seed-sch-3', 5, '09:00'),
    networks: ['facebook'],
    format: 'post',
    caption: [
      `Wondering if we take your insurance? ${facts.practiceName} is in network with ${insurers}.`,
      '',
      facts.acceptingNewPatients ? `New patients can book here: ${facts.bookingUrl}` : `Questions? Call ${facts.phone}.`,
    ].join(NL),
    media: [],
    status: 'scheduled',
    intent: 'book',
  };
  sch3.history = [{ at: sch3.createdAt, actor: me, action: 'Scheduled', note: whenLabel(sch3.scheduledFor || nowIso) }];

  const draft1: PlannerPost = {
    ...base('pl-seed-draft-1', 2, '13:00'),
    networks: ['facebook', 'instagram'],
    format: 'post',
    caption: ['Meet the team behind the front desk 👋', '', `@${handle}`].join(NL),
    media: media('m-wide'),
    status: 'draft',
    intent: 'trust',
  };
  draft1.history = [{ at: draft1.createdAt, actor: me, action: 'Created draft' }];

  // A draft that trips a guardrail, so the amber "Needs review" state is visible.
  const draft2: PlannerPost = {
    ...base('pl-seed-draft-2', 4, '11:00'),
    networks: ['facebook'],
    format: 'post',
    caption: ['Feeling stuck? Our treatment plans are guaranteed to get you back on track within weeks.', '', `Call ${facts.phone}.`].join(NL),
    media: [],
    status: 'draft',
    intent: 'book',
    title: 'Fall check-in',
  };
  draft2.history = [{ at: draft2.createdAt, actor: me, action: 'Created draft' }];

  // An archived post — kept for reference, hidden from the calendar.
  const archived1: PlannerPost = {
    ...base('pl-seed-arch-1', -9, '10:00'),
    networks: ['facebook', 'instagram'],
    format: 'post',
    caption: ['Our summer hours end this week — back to the regular schedule on Monday.', '', `Questions? ${facts.phone}`].join(NL),
    media: [],
    status: 'draft',
    intent: 'community',
    archived: true,
    title: 'Summer hours',
  };
  archived1.history = [
    { at: archived1.createdAt, actor: me, action: 'Created draft' },
    { at: atLocal(addDaysKey(today, -8), '09:00'), actor: me, action: 'Archived' },
  ];

  // Six earlier weeks with two posts each, so the streak has a history to show.
  const pool: { caption: string; nets: PlannerNetwork[]; intent: PlannerIntent; mediaId?: string }[] = [
    { caption: ['Sleep and mood travel together. One small fix: same wake time every day, even weekends.', '', '#sleephygiene'].join(NL), nets: ['facebook', 'instagram'], intent: 'educate', mediaId: 'm-quote' },
    { caption: `A little about me: I’m ${me}, a psychiatric nurse practitioner. I opened ${facts.practiceName} so that getting help would feel like a conversation, not a hurdle.`, nets: ['facebook', 'instagram'], intent: 'trust', mediaId: 'm-wide' },
    { caption: ['Panic attacks peak in about 10 minutes. Knowing that is half the battle.', '', 'If you’re in crisis, call or text 988.'].join(NL), nets: ['instagram'], intent: 'educate', mediaId: 'm-morning' },
    { caption: `New patients: yes, we’re booking. In network with ${insurers}. ${facts.bookingUrl}`, nets: ['facebook'], intent: 'book' },
    { caption: ['Thank you, San Diego, for a full first year. Coffee’s on us at the front desk this week ☕'].join(NL), nets: ['facebook', 'instagram'], intent: 'community', mediaId: 'm-office' },
    { caption: ['Therapy and medication aren’t rivals. For many people the two together work better than either alone.', '', '#mentalhealth'].join(NL), nets: ['instagram'], intent: 'educate', mediaId: 'm-slide2' },
    { caption: 'Office tour in 20 seconds — this is where your first visit happens.', nets: ['instagram'], intent: 'trust', mediaId: 'm-video' },
    { caption: `Telehealth is real care. Same clinician, same plan, from home anywhere in ${facts.state}.`, nets: ['facebook'], intent: 'educate' },
    { caption: ['Grounding in 5-4-3-2-1: five things you see, four you feel, three you hear, two you smell, one you taste.', '', '#anxietytools'].join(NL), nets: ['facebook', 'instagram'], intent: 'educate', mediaId: 'm-slide3' },
    { caption: `Wondering how fast you can get in? Most new patients are seen within two weeks. ${facts.bookingUrl}`, nets: ['facebook', 'instagram'], intent: 'book', mediaId: 'm-morning' },
    { caption: 'Behind the desk: meet the team that answers your calls.', nets: ['facebook'], intent: 'trust', mediaId: 'm-wide' },
    { caption: ['ADHD in adults often looks like “always busy, never done.” Worth a conversation.', '', '#adultadhd'].join(NL), nets: ['instagram'], intent: 'educate', mediaId: 'm-slide1' },
  ];
  const history: PlannerPost[] = pool.map((x, i) => {
    const weekBack = 1 + Math.floor(i / 2); // 1..6 weeks ago
    const weekStart = addDaysKey(startOfWeek(today), -7 * weekBack);
    const p: PlannerPost = {
      ...base(`pl-seed-hist-${i + 1}`, -7 * weekBack, '10:00'),
      scheduledFor: atLocal(addDaysKey(weekStart, i % 2 === 0 ? 2 : 5), i % 2 === 0 ? '10:00' : '13:00'), // Tue + Fri
      networks: x.nets,
      format: 'post',
      caption: x.caption,
      media: x.mediaId ? media(x.mediaId) : [],
      status: 'published',
      intent: x.intent,
    };
    p.publishedAt = p.scheduledFor;
    p.history = [
      { at: p.createdAt, actor: me, action: 'Scheduled', note: whenLabel(p.scheduledFor || nowIso) },
      { at: p.scheduledFor || nowIso, actor: 'Meta', action: `Published to ${x.nets.map((n) => NETWORK_META[n].label).join(' + ')}` },
    ];
    return p;
  });

  return {
    posts: [...history, pub1, pub2, sch1, sch2, sch3, draft1, draft2, archived1],
    connections: {
      facebook: { connected: true, accountName: facts.practiceName, connectedAt: atLocal(addDaysKey(today, -14), '10:00') },
      instagram: { connected: true, accountName: `@${handle}`, connectedAt: atLocal(addDaysKey(today, -14), '10:02') },
    },
    clockOffsetMs: 0,
    failNext: false,
    igExternalUsed: null,
    themes: { [startOfWeek(today)]: 'insurance' },
  };
}

export function loadPlanner(): PlannerState | null {
  const s = loadJson<PlannerState>(STORE_KEYS.planner);
  if (!s || !Array.isArray(s.posts) || !s.connections) return null;
  return { ...s, themes: s.themes && typeof s.themes === 'object' ? s.themes : {} };
}

export function savePlanner(state: PlannerState): void {
  const strip = (m: PlannerMedia): PlannerMedia => (m.src && m.src.startsWith('blob:') ? { ...m, src: undefined } : m);
  saveJson(STORE_KEYS.planner, { ...state, posts: state.posts.map((p) => ({ ...p, media: p.media.map(strip) })) });
}
