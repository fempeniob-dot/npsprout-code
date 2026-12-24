// Content Studio preview store: sample items, the Launch Center hand-off and
// the review count shown in the sidebar. localStorage only (call from effects
// or handlers). Replaced by API routes when the plumbing lands.

import type { ContentItem, ContentKind, ContentChannel, ContentStatus } from './content';
import { WAITING, pullBackForFactChange, sweepMissed } from './content';
import type { PracticeFacts } from './mock-data';
import { addDays, reviewerLine } from './mock-data';
import {
  PENDING_LAUNCH_FIXES_KEY,
  STORE_KEYS,
  emitPreviewChange,
  loadJson,
  saveJson,
  type PendingLaunchFix,
} from './store';

export interface ContentStore {
  items: ContentItem[];
}

export const launchFixId = (checkId: string) => `launchfix-${checkId}`;

function item(
  id: string,
  kind: ContentKind,
  channel: ContentChannel,
  title: string,
  body: string,
  scheduledFor: string,
  createdAt: string,
  status: ContentStatus = 'needs_review',
  source: ContentItem['source'] = 'weekly',
): ContentItem {
  return {
    id,
    kind,
    channel,
    title,
    body,
    scheduledFor,
    status,
    version: 1,
    source,
    dismissed: {},
    history: [{ at: createdAt, actor: 'AI writer', action: 'Drafted', version: 1 }],
  };
}

function approved(i: ContentItem, facts: PracticeFacts, at: string, status: ContentStatus, postedAt?: string): ContentItem {
  const by = reviewerLine(facts);
  const history = [...i.history, { at, actor: by, action: 'Approved', version: 1, note: 'Reviewed and attested' }];
  if (postedAt) {
    history.push({
      at: postedAt,
      actor: status === 'published' ? 'System' : by,
      action: status === 'published' ? 'Published to blog' : 'Marked posted',
      version: 1,
    });
  }
  return { ...i, status, approval: { by, at, version: 1 }, postedAt, history };
}

// The sample weekly batch. Chosen so every rule shows up at least once:
// a blocker (insurer not in Practice Info), a crisis post without 988, two
// dismissable warnings, clean items for bulk approve, an approved post that
// mentions the phone (pull-back demo), a past-dated draft (becomes Missed).
export function seedContent(nowIso: string, facts: PracticeFacts): ContentItem[] {
  const created = addDays(nowIso, -1);
  const d = (n: number) => addDays(nowIso, n);
  const insurers = facts.insurances.join(', ');
  const items: ContentItem[] = [
    item(
      'seed-ig-1',
      'social',
      'instagram',
      'Anxiety and sleep',
      `Racing thoughts at 2 a.m. are one of the most common things adults describe when anxiety starts to affect sleep. You are not doing anything wrong, and it is treatable.\n\nAt ${facts.practiceName} we start with a conversation about what you have noticed and what you want to change. In network with ${insurers}. Book a first visit online.`,
      d(1),
      created,
    ),
    item(
      'seed-fb-1',
      'social',
      'facebook',
      'Insurance update',
      `Good news: ${facts.practiceName} now accepts ${insurers} and Blue Shield. If cost has been holding you back from getting help for anxiety or depression, check your plan and book online.`,
      d(2),
      created,
    ),
    item(
      'seed-li-1',
      'social',
      'linkedin',
      'Suicide Prevention Awareness Month',
      'September is Suicide Prevention Awareness Month. As a psychiatric nurse practitioner, I see how often people wait until things feel unbearable before reaching out.\n\nAsking someone directly how they are doing does not put the idea in their head. It opens a door.',
      d(2),
      created,
    ),
    item(
      'seed-fb-2',
      'social',
      'facebook',
      'Medication questions',
      'Is Lexapro the best medication for anxiety? There is no single best option. The right medication depends on your history, other conditions and what you have tried before. Talk with your clinician before changing any medication.',
      d(3),
      created,
    ),
    item(
      'seed-ig-2',
      'social',
      'instagram',
      'Adult ADHD',
      `Adult ADHD often looks different than it did in childhood: missed deadlines, a mind that will not settle, and a lot of effort just to keep up.\n\nAn evaluation is a conversation, not a test you can fail. ${facts.practiceName} offers adult ADHD evaluations in ${facts.city} and by telehealth across California.`,
      d(4),
      created,
    ),
    item(
      'seed-gbp-1',
      'gbp',
      'gbp',
      'New patient openings',
      `${facts.practiceName} has new patient openings this month for anxiety, depression and adult ADHD care. In-person visits in ${facts.city}, or telehealth anywhere in California. Call ${facts.phone} or book online.`,
      d(1),
      created,
      'needs_review',
      'gbp',
    ),
    item(
      'seed-article-1',
      'article',
      'blog',
      'Postpartum anxiety: what it feels like and when to get help',
      [
        'Many new parents expect to feel tired. Fewer expect to feel constantly on edge. Postpartum anxiety can show up as racing thoughts, trouble sleeping even when the baby sleeps, a tight chest, or checking on the baby again and again.',
        'It is common. Research suggests it affects a large share of new parents, and it often goes unnoticed because people assume worry is simply part of having a newborn.',
        'When to reach out: if worry takes up most of your day, keeps you from resting, or makes it hard to enjoy time with your baby, it is worth talking with a clinician. Treatment can include therapy, practical support and, when it fits, medication that is compatible with breastfeeding.',
        `What a first visit looks like: we talk about how you have been feeling, your sleep, your support at home and your goals. You leave with a plan you helped build.`,
        'If you are in crisis, call or text 988 (Suicide & Crisis Lifeline). You are not alone.',
      ].join('\n\n'),
      d(6),
      created,
    ),
    item(
      'seed-past-1',
      'social',
      'facebook',
      'Monday check-in',
      'A small reminder for the week: rest is not a reward you earn. It is part of how your brain recovers. What is one thing you can take off your list today?',
      d(-3),
      addDays(nowIso, -6),
    ),
    approved(
      item(
        'seed-gbp-2',
        'gbp',
        'gbp',
        'Evening telehealth',
        `Evening telehealth visits are now available on Tuesdays and Thursdays. Call ${facts.phone} or book online at ${facts.bookingUrl}.`,
        d(2),
        addDays(nowIso, -2),
        'needs_review',
        'gbp',
      ),
      facts,
      addDays(nowIso, -1),
      'ready_to_post',
    ),
    approved(
      item(
        'seed-article-2',
        'article',
        'blog',
        'How a first psychiatric visit works',
        [
          'A first visit usually lasts about an hour. We talk about what brought you in, your health history, sleep, stress and what you have already tried.',
          'You do not need to prepare anything special. A list of current medications and any past diagnoses helps.',
          'At the end we agree on next steps together. That might be therapy, lifestyle changes, medication, or simply more time to decide.',
        ].join('\n\n'),
        d(9),
        addDays(nowIso, -3),
      ),
      facts,
      addDays(nowIso, -2),
      'scheduled',
    ),
    approved(
      item(
        'seed-posted-1',
        'social',
        'instagram',
        'Welcome post',
        `Hi, I am ${facts.clinicianName}, a psychiatric nurse practitioner in ${facts.city}. I help adults with anxiety, depression and ADHD feel like themselves again.`,
        d(-5),
        addDays(nowIso, -8),
      ),
      facts,
      addDays(nowIso, -7),
      'posted',
      addDays(nowIso, -5),
    ),
    approved(
      item(
        'seed-published-1',
        'article',
        'blog',
        'Anxiety or stress? How to tell the difference',
        [
          'Stress usually has a clear cause and eases when the cause goes away. Anxiety tends to stick around, even when things are calm.',
          'Signs it may be anxiety: worry most days for weeks, trouble switching off at night, feeling on edge, or avoiding things you used to do.',
          'Both are real and both deserve care. If worry is shaping your days, a first visit is a good place to start.',
        ].join('\n\n'),
        d(-12),
        addDays(nowIso, -16),
      ),
      facts,
      addDays(nowIso, -14),
      'published',
      addDays(nowIso, -12),
    ),
  ];
  return items;
}

// Extra drafts used by the "test the backlog cap" preview control.
export function extraDrafts(nowIso: string, n: number, startIndex: number): ContentItem[] {
  const topics = [
    'Sleep and mood',
    'Building a morning routine',
    'Talking to family about therapy',
    'Seasonal changes in mood',
    'Work stress and burnout',
    'Screen time before bed',
  ];
  return Array.from({ length: n }, (_, k) => {
    const t = topics[(startIndex + k) % topics.length];
    return item(
      `extra-${startIndex + k}`,
      'social',
      k % 2 ? 'facebook' : 'instagram',
      t,
      `${t}: a short, practical note for this week, written in your tone. One small step you can try, and an invitation to book if it has been weighing on you.`,
      addDays(nowIso, 5 + k),
      nowIso,
    );
  });
}

export function loadContentStore(): ContentStore | null {
  return loadJson<ContentStore>(STORE_KEYS.content);
}

export function countWaiting(items: ContentItem[]): number {
  return items.filter((i) => WAITING.includes(i.status)).length;
}

export function saveContentStore(store: ContentStore) {
  saveJson(STORE_KEYS.content, store);
  saveJson(STORE_KEYS.reviewCount, countWaiting(store.items) + loadPendingFixes().length);
  emitPreviewChange();
}

export function loadPendingFixes(): PendingLaunchFix[] {
  return loadJson<PendingLaunchFix[]>(PENDING_LAUNCH_FIXES_KEY) ?? [];
}

// Launch Center → Content Studio: queue a drafted copy fix for approval.
export function queueLaunchFix(fix: PendingLaunchFix) {
  const store = loadContentStore();
  if (store?.items.some((i) => i.id === fix.id && ['needs_review', 'changes_requested'].includes(i.status))) return;
  const list = loadPendingFixes().filter((f) => f.id !== fix.id);
  list.push(fix);
  saveJson(PENDING_LAUNCH_FIXES_KEY, list);
  const waiting = store ? countWaiting(store.items) : 0;
  saveJson(STORE_KEYS.reviewCount, waiting + list.length);
  emitPreviewChange();
}

// Content Studio: move queued launch fixes into the review queue.
export function absorbPendingFixes(items: ContentItem[]): { items: ContentItem[]; added: number } {
  const pending = loadPendingFixes();
  if (!pending.length) return { items, added: 0 };
  const rest = items.filter((i) => !pending.some((p) => p.id === i.id));
  const added = pending.map((p) =>
    item(p.id, 'launch_fix', p.channel ?? 'website', p.title, p.body, p.createdAt, p.createdAt, 'needs_review', 'launch'),
  );
  saveJson(PENDING_LAUNCH_FIXES_KEY, []);
  return { items: [...added, ...rest], added: added.length };
}

// Status of a launch copy fix as seen from the Launch Center.
export function launchFixStatus(checkId: string): ContentStatus | 'pending' | null {
  const id = launchFixId(checkId);
  if (loadPendingFixes().some((p) => p.id === id)) return 'pending';
  return loadContentStore()?.items.find((i) => i.id === id)?.status ?? null;
}

// Practice Info identity change (Launch Center "Sync everywhere" or a Content
// Studio preview control): approved items mentioning the old value go back to
// review. Returns how many were pulled back.
export function pullBackStored(changes: { label: string; from: string }[], nowIso: string): number {
  const store = loadContentStore();
  if (!store) return 0;
  let items = store.items;
  for (const c of changes) {
    if (c.from.trim()) items = pullBackForFactChange(items, c.from, c.label, nowIso);
  }
  const pulled = items.filter((i, idx) => i.status !== store.items[idx].status).length;
  if (pulled) saveContentStore({ items });
  return pulled;
}

// Sidebar badge: items waiting for the clinician. 0 until Content Studio has
// been opened once, apart from queued launch fixes.
export function previewReviewCount(nowIso: string): number {
  const store = loadContentStore();
  const pending = loadPendingFixes().length;
  if (!store) return pending;
  return countWaiting(sweepMissed(store.items, nowIso)) + pending;
}
