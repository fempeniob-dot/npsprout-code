import { canMarkDone } from '@/lib/task-links';
import { getAiAgent, type AiAgent } from './agents';

export { canMarkDone };

/** Shared reminder shape returned by lib/ai-team/reminders.ts (`memberReminders`). */
export type MemberReminder = {
  id: string;
  agentId: AiAgent['id'];
  text: string;
  action?: { label: string; href: string };
  done: boolean;
};

/** Only active teammates nudge members; unavailable or standby agents fall back to Sprout. */
export function reminderAgent(agentId: string | null | undefined): AiAgent {
  const agent = getAiAgent(agentId);
  return agent.available && !agent.standby ? agent : getAiAgent('sage');
}

/** Pick at most one open, unsnoozed reminder, preferring the currently selected agent. */
export function pickReminder(
  reminders: readonly MemberReminder[],
  selected: AiAgent['id'],
  snoozed: ReadonlySet<string>,
): MemberReminder | null {
  const open = reminders.filter(item => !item.done && item.id && item.text && !snoozed.has(item.id));
  if (!open.length) return null;
  return open.find(item => reminderAgent(item.agentId).id === selected) || open[0];
}

/** Allow only safe in-app paths starting with a single slash. */
export function safeReminderHref(href: string | undefined | null): string | null {
  if (typeof href !== 'string') return null;
  const trimmed = href.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) return null;
  return trimmed;
}

/** Parse `/agents?agent=<id>&ask=<text>` links so AgentsPanel can prefill the draft in place without sending. */
export function parseAgentsHref(href: string): { agentId: AiAgent['id']; ask?: string } | null {
  const safe = safeReminderHref(href);
  if (!safe) return null;
  try {
    const url = new URL(safe, 'https://app.local');
    if (url.pathname !== '/agents') return null;
    const asked = url.searchParams.get('agent');
    const text = url.searchParams.get('ask')?.slice(0, 2000) || undefined;
    return { agentId: reminderAgent(asked).id, ...(text ? { ask: text } : {}) };
  } catch {
    return null;
  }
}

export function todaySnoozeKey(userId: string, now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `np:agent-reminders-later:${userId}:${year}-${month}-${day}`;
}

export function readSnoozedIds(storage: Pick<Storage, 'getItem'> | null | undefined, key: string): Set<string> {
  if (!storage) return new Set();
  try {
    const parsed = JSON.parse(storage.getItem(key) || '[]');
    return new Set(Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

export function writeSnoozedId(storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined, key: string, id: string): Set<string> {
  const next = readSnoozedIds(storage, key);
  next.add(id);
  try {
    storage?.setItem(key, JSON.stringify([...next]));
  } catch {
    /* storage unavailable */
  }
  return next;
}
