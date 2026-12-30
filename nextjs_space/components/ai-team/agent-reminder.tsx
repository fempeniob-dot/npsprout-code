'use client';

// One gentle reminder at a time on the Agents page, from the teammate who owns it.
// Uses the same tasks and progress steps as Manual mode, with "Mark as done" and "Not now".

import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { AiAgent } from '@/lib/ai-team/agents';
import {
  canMarkDone,
  pickReminder,
  readSnoozedIds,
  reminderAgent,
  safeReminderHref,
  todaySnoozeKey,
  writeSnoozedId,
  type MemberReminder,
} from '@/lib/ai-team/reminder-ui';
import { CARD, PILL_GO, PILL_QUIET } from './change-card';
import { AgentAvatar } from './primitives';
import { TEAM_CHANGED, teamChanged } from './team-api';

export interface AgentReminderCardProps {
  reminder: MemberReminder;
  busy?: boolean;
  error?: string | null;
  onAction?: (href: string) => void;
  onDone: (reminder: MemberReminder) => void;
  onNotNow: (reminder: MemberReminder) => void;
}

export function AgentReminderCard({ reminder, busy = false, error, onAction, onDone, onNotNow }: AgentReminderCardProps) {
  const agent = reminderAgent(reminder.agentId);
  const href = safeReminderHref(reminder.action?.href);
  const actionLabel = href && reminder.action?.label ? reminder.action.label : null;
  const markable = canMarkDone(reminder.id);

  return (
    <aside
      data-agent-reminder={reminder.id}
      aria-label={`${agent.name} reminder`}
      className={`${CARD} flex flex-col gap-2.5 px-4 py-3.5 text-[15px] text-[#2b2824]`}
    >
      <div className="flex items-start gap-3">
        <AgentAvatar agent={agent} size={36} />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-[#14362a]">
            {agent.name} <span className="font-normal text-[#5d574f]">· Reminder</span>
          </p>
          <p className="mt-0.5 leading-snug text-[#2b2824] [overflow-wrap:anywhere]">{reminder.text}</p>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-[14px] text-[#8a4a2e] [overflow-wrap:anywhere]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {actionLabel && href && onAction && (
          <button type="button" disabled={busy} onClick={() => onAction(href)} className={PILL_GO}>
            {actionLabel}
          </button>
        )}
        {markable && (
          <button
            type="button"
            disabled={busy}
            aria-busy={busy || undefined}
            onClick={() => onDone(reminder)}
            className={actionLabel && href && onAction ? PILL_QUIET : PILL_GO}
          >
            {busy && <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />}
            Mark as done
          </button>
        )}
        <button type="button" disabled={busy} onClick={() => onNotNow(reminder)} className={PILL_QUIET}>
          Not now
        </button>
      </div>
    </aside>
  );
}

export function useReminders(userId: string) {
  const [reminders, setReminders] = useState<MemberReminder[]>([]);
  const [snoozed, setSnoozed] = useState<Set<string>>(() => new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/ai-team/reminders', { cache: 'no-store' });
      if (!response.ok) return;
      const data = await response.json();
      if (Array.isArray(data?.reminders)) setReminders(data.reminders);
    } catch {
      /* keep current reminders */
    }
  }, []);

  useEffect(() => {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    setSnoozed(readSnoozedIds(storage, todaySnoozeKey(userId)));
    void load();
    const onChanged = () => void load();
    window.addEventListener(TEAM_CHANGED, onChanged);
    return () => window.removeEventListener(TEAM_CHANGED, onChanged);
  }, [userId, load]);

  const snooze = useCallback((reminder: MemberReminder) => {
    setError(null);
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const key = todaySnoozeKey(userId);
    const next = writeSnoozedId(storage, key, reminder.id);
    setSnoozed(new Set(next));
    // Best-effort server snooze for daily moves so Manual mode hides it for today too.
    if (canMarkDone(reminder.id)) {
      void fetch('/api/daily-moves/interact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moveId: reminder.id, event: 'later' }),
      }).catch(() => {});
    }
  }, [userId]);

  const markDone = useCallback(async (reminder: MemberReminder) => {
    if (busyId || !canMarkDone(reminder.id)) return;
    setBusyId(reminder.id);
    setError(null);
    try {
      const response = await fetch('/api/daily-moves/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moveId: reminder.id }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof data?.error === 'string' && data.error ? data.error : 'Could not mark this as done right now. Please try again.');
        return;
      }
      setReminders(current => current.filter(item => item.id !== reminder.id));
      teamChanged();
    } catch {
      setError('Could not reach NP Sprout right now. Please try again.');
    } finally {
      setBusyId(null);
    }
  }, [busyId]);

  return { reminders, snoozed, busyId, error, snooze, markDone, reload: load };
}

export default function AgentReminder({
  userId,
  selectedAgent,
  onOpenHref,
}: {
  userId: string;
  selectedAgent: AiAgent['id'];
  onOpenHref: (href: string) => void;
}) {
  const { reminders, snoozed, busyId, error, snooze, markDone } = useReminders(userId);
  const active = pickReminder(reminders, selectedAgent, snoozed);
  if (!active) return null;
  return (
    <AgentReminderCard
      reminder={active}
      busy={busyId === active.id}
      error={error}
      onAction={onOpenHref}
      onDone={item => void markDone(item)}
      onNotNow={snooze}
    />
  );
}
