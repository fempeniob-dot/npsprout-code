import type { AiAgent, AiAgentStatus } from './agents';
import type { FeedSession } from '@/lib/browser-vision/live-feed-types';

// Scripted decoration only. Never sent to a model, persisted as chat, or used as task status.
export type BanterTrigger = 'welcome' | 'stack' | 'long-drag' | 'tiny-drag' | 'ava-tap' | 'desi-leads' | 'daily-move';
export type BanterLine = { speaker: AiAgent['id']; text: string };
type Scene = { id: string; lines: BanterLine[] };
export const BANTER_SCENES: Record<BanterTrigger, Scene[]> = {
  welcome: [{ id: 'welcome', lines: [{ speaker: 'sage', text: 'Not sure who to ask? Start with me.' }] }],
  stack: [
    { id: 'roll-call', lines: [{ speaker: 'sage', text: 'Everybody here?' }, { speaker: 'desi', text: 'Ava’s asleep.' }, { speaker: 'ava', text: 'Present.' }] },
    { id: 'packed', lines: [{ speaker: 'maildred', text: 'Snacks packed. Envelopes counted.' }, { speaker: 'webster', text: 'Alphabetically, I hope.' }] },
  ],
  'long-drag': [
    { id: 'search-history', lines: [{ speaker: 'sage', text: 'Let’s go, team!' }, { speaker: 'revi', text: 'WEEEEEEEE!' }, { speaker: 'webster', text: 'I saw my entire search history.' }] },
    { id: 'landing', lines: [{ speaker: 'webster', text: 'Perfect.' }, { speaker: 'revi', text: 'Again!' }] },
  ],
  'tiny-drag': [
    { id: 'unpack', lines: [{ speaker: 'sage', text: 'And we’re off!' }, { speaker: 'maildred', text: 'Should I unpack?' }] },
    { id: 'pixels', lines: [{ speaker: 'webster', text: 'Excellent spacing.' }, { speaker: 'revi', text: 'Ten out of ten pixels.' }] },
  ],
  'ava-tap': [
    { id: 'other-eye', lines: [{ speaker: 'ava', text: 'I was just resting my other eye.' }] },
    { id: 'five-pixels', lines: [{ speaker: 'ava', text: 'Five more pixels.' }] },
    { id: 'awake', lines: [{ speaker: 'ava', text: 'Awake? Me? Absolutely. Probably.' }] },
  ],
  'desi-leads': [
    { id: 'small-weee', lines: [{ speaker: 'desi', text: 'Can I say it this time?' }, { speaker: 'sage', text: 'All yours.' }, { speaker: 'desi', text: 'Weee!' }] },
    { id: 'quiet-seat', lines: [{ speaker: 'desi', text: 'I saved everyone a spot.' }, { speaker: 'maildred', text: 'And I saved everyone a snack.' }] },
  ],
  'daily-move': [{ id: 'high-five', lines: [{ speaker: 'sage', text: 'Daily Move done. High-five!' }, { speaker: 'desi', text: 'Can we do the high-five again?' }] }],
};

/** Seed is an interaction counter, not a clock or SSR randomness. */
export function pickBanter(trigger: BanterTrigger, seed: number, previous?: string): Scene {
  const scenes = BANTER_SCENES[trigger];
  const candidates = scenes.filter(scene => scene.id !== previous);
  const pool = candidates.length ? candidates : scenes;
  return pool[Math.abs(Math.trunc(seed)) % pool.length];
}
export function dragBanter(distance: number, leader: string): BanterTrigger | null {
  if (distance <= 3) return null;
  if (leader === 'desi') return 'desi-leads';
  return distance >= 140 ? 'long-drag' : 'tiny-drag';
}

type Safety = {
  loaded: boolean; approvals: number; statuses: AiAgentStatus[];
  jobs: { running: boolean; question: string; outcome?: string }[];
  sessions: FeedSession[]; pathname: string; chatOpen: boolean; selected: string;
};
/** Conservatively suppress during ALL work, not just work classified as sensitive. */
export function blocksBanter(context: Safety): boolean {
  return !context.loaded || context.approvals > 0 ||
    context.statuses.some(status => ['working', 'needs_approval', 'paused'].includes(status)) ||
    context.jobs.some(job => job.running || !!job.question || ['failed', 'blocked', 'unverified'].includes(job.outcome || '')) ||
    context.sessions.some(session => !['finished', 'stopped'].includes(session.state)) ||
    /^\/(website-builder|my-website|inbox|settings|admin|billing|checkout|practice-information)(\/|$)/.test(context.pathname) ||
    (context.chatOpen && !['ava', 'desi'].includes(context.selected));
}
export const DAILY_MOVE_BANTER_EVENT = 'np:daily-move-confirmed';
/** Only a successful persisted completion can trigger this decorative event. */
export function confirmedDailyMove(data: unknown): boolean {
  const value = data as { success?: boolean; log?: { id?: string; completed?: boolean } } | null;
  return value?.success === true && typeof value.log?.id === 'string' && !!value.log.id && value.log.completed === true;
}
