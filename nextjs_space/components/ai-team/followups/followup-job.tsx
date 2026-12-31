'use client';
// One set of follow-up emails wherever it shows up: waiting for the member, kept after "Not now", or on its way.
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { FollowupPreview } from '@/lib/outreach/followups';
import { TEAM_CHANGED } from '../team-api';
import { FollowupApproval, FollowupChoices } from './followup-approval';
import { FollowupRun } from './followup-run';
import { FollowupStrip } from './followup-strip';
import { Action, Actions, Calm, Heading, PANEL, Problem } from './parts';
import { useFollowups } from './use-followups';
import { APPROVED, OPEN } from './words';

const PLACES = {
  address: '/practice-info?view=form',
  replies: '/referrals/outreach?mail=email&section=inbox',
  reply: (id: string | null) => (id ? `/referrals/outreach?inbox=${encodeURIComponent(id)}` : '/referrals/outreach?mail=email&section=inbox'),
  partners: '/referrals?tab=list',
};
type Decision = 'APPROVE' | 'CANCEL' | 'REOPEN';
export interface FollowupJobProps {
  messageId?: string;
  action: { title: string; summary?: string; preview?: unknown; runId?: string };
  status: string;
  onSettle: (decision: Decision) => void;
  /** From a page that shows the buttons in its own bar: the emails it read with useFollowupPreview. */
  reading?: FollowupPreview;
}

/** The saved text never changes. The dates, and whether an address is missing, do. */
export function useFollowupPreview<Saved extends FollowupPreview | undefined>(messageId: string | undefined, saved: Saved, on: boolean): FollowupPreview | Saved {
  const [fresh, setFresh] = useState<{ messageId: string; preview: FollowupPreview } | null>(null);
  const load = useCallback(async () => {
    if (!messageId || !on) return;
    try {
      const response = await fetch(`/api/outreach/followups?messageId=${encodeURIComponent(messageId)}`, { cache: 'no-store' });
      if (response.ok) { const { preview } = await response.json(); if (preview) setFresh({ messageId, preview }); }
    } catch { /* The saved preview stays. The server checks everything again on approval. */ }
  }, [messageId, on]);
  useEffect(() => {
    void load();
    // Back from adding the address in another tab.
    const back = () => { if (document.visibilityState !== 'hidden') void load(); };
    window.addEventListener('focus', back);
    return () => window.removeEventListener('focus', back);
  }, [load]);
  return fresh && fresh.messageId === messageId ? fresh.preview : saved;
}

const useChoices = (onSettle: (decision: Decision) => void) => {
  const router = useRouter();
  return { onApprove: () => onSettle('APPROVE'), onNotNow: () => onSettle('CANCEL'), onAddAddress: () => router.push(PLACES.address), onSetUpReplies: () => router.push(PLACES.replies) };
};

/** The buttons of a waiting set of emails, for a page with its own bar. */
export function FollowupBar({ preview, busy, onSettle }: { preview: FollowupPreview; busy: boolean; onSettle: (decision: Decision) => void }) {
  return <FollowupChoices preview={preview} busy={busy} {...useChoices(onSettle)} />;
}

export function FollowupJob({ messageId, action, status, onSettle, reading }: FollowupJobProps) {
  const choices = useChoices(onSettle);
  const open = status === 'pending', own = useFollowupPreview(messageId, action.preview as FollowupPreview, open && !reading);
  if (open || status === 'executing') return <FollowupApproval preview={reading || own} busy={!open} bare={!!reading} onChange={() => {}} {...choices} />;
  if (action.runId) return <FollowupProgress runId={action.runId} />;
  if (status === 'cancelled') return <section aria-label="Follow-up emails" className={PANEL}>
    <Calm lead={OPEN.kept}>{action.title}.</Calm>
    {messageId && <Actions><Action onClick={() => onSettle('REOPEN')}>{OPEN.lookAgain}</Action></Actions>}
  </section>;
  return <section aria-label="Follow-up emails" className={PANEL}>{status === 'failed'
    ? <><Heading title={APPROVED.notSent} sub={APPROVED.noneWillGo} />{action.summary && <Problem>{action.summary}</Problem>}</>
    : <Calm>{action.summary || action.title}</Calm>}</section>;
}

/** What went out, what is coming, and the button that stops it. */
export function FollowupProgress({ runId }: { runId: string }) {
  const router = useRouter(), { runs, error, stop, pause, resume, seen } = useFollowups();
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null);
  const run = runs?.find(item => item.runId === runId);
  if (!run) return error ? <Problem>{error}</Problem> : null;
  const act = (work: (id: string) => Promise<string | null>) => async () => { setBusy(true); setProblem(await work(runId)); setBusy(false); window.dispatchEvent(new CustomEvent(TEAM_CHANGED)); };
  return <FollowupRun run={run} busy={busy} error={problem || error} onStop={act(stop)} onPause={act(pause)} onResume={act(resume)} onSeen={act(seen)}
    onAddAddress={() => router.push(PLACES.address)} onSetUpReplies={() => router.push(PLACES.replies)}
    onReply={() => router.push(PLACES.reply(run.replyId))} onPlanStep={() => router.push(PLACES.partners)} />;
}

/** A reply or an opt-out, told to a member who is with another agent. The screen never switches by itself. */
export function FollowupNews({ onOpen }: { onOpen: () => void }) {
  const { runs, reload } = useFollowups();
  useEffect(() => { const again = () => void reload(); window.addEventListener(TEAM_CHANGED, again); return () => window.removeEventListener(TEAM_CHANGED, again); }, [reload]);
  const news = runs?.find(run => !run.seen && (run.reason === 'replied' || run.reason === 'opted_out'));
  return news ? <FollowupStrip run={news} onOpen={onOpen} /> : null;
}

/** With the agent who wrote the emails: the same news in full, with what can be done next. */
export function FollowupUpdates() {
  const { runs } = useFollowups();
  const news = runs?.find(run => !run.seen && (run.reason === 'replied' || run.reason === 'opted_out'));
  return news ? <FollowupProgress runId={news.runId} /> : null;
}
