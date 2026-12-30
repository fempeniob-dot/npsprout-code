'use client';
// The three member actions behind every card: undo a change, settle a waiting job, answer a question.
import { readApiResponse } from '@/lib/api-response';
import type { PublicChange } from '@/lib/ai-team/direct-changes';

export const TEAM_CHANGED = 'np:team-changed';
/** Every open panel (conversation, website, count in the header) refreshes on this. */
export function teamChanged(detail: { agentId?: string; source?: 'jobs' } = {}) {
  window.dispatchEvent(new CustomEvent(TEAM_CHANGED, { detail }));
}

const post = (url: string, body: object) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export async function turnChange(messageId: string, changeId: string, action: 'UNDO' | 'REDO'): Promise<{ change?: PublicChange; error?: string }> {
  try {
    const response = await post('/api/ai-team/actions/undo', { messageId, changeId, action });
    const data = await response.json();
    if (response.ok) teamChanged();
    return response.ok ? { change: data.change } : { change: data.change, error: typeof data.error === 'string' ? data.error : '' };
  } catch { return { error: '' }; }
}

export type SettleResult = { ok: boolean; status: string; summary: string; changes?: PublicChange[]; runId?: string };
export async function settleAction(messageId: string, decision: 'APPROVE' | 'CANCEL' | 'REOPEN'): Promise<SettleResult> {
  try {
    const response = await post('/api/ai-team/actions/confirm', { messageId, decision });
    const data = await response.json();
    teamChanged();
    return { ok: !!data.ok, status: data.status || (response.ok ? 'executed' : 'failed'), summary: data.summary || data.error || "That didn't go through.", changes: data.changes, runId: data.runId };
  } catch { return { ok: false, status: 'pending', summary: "I couldn't reach NP Sprout. Check your connection and try again." }; }
}

export async function answerQuestion(messageId: string, yes: boolean): Promise<{ ok: boolean; text?: string }> {
  try {
    const response = await fetch('/api/ai-team/approvals', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' }, body: JSON.stringify({ messageId, action: yes ? 'approve' : 'skip' }) });
    const data = await readApiResponse(response);
    teamChanged();
    return { ok: true, text: data?.reply?.text };
  } catch (error) { return { ok: false, text: error instanceof Error ? error.message : "That didn't go through." }; }
}
