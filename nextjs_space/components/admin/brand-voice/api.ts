// Client-side helpers and response types for the Brand Voice Agent admin module.
import type { Decision } from '@/lib/brand-voice/pipeline';
import type { WindowCheck } from '@/lib/brand-voice/meta';
import type { Templates, Tone } from '@/lib/brand-voice/playbook';

export const ACCENT = '#23864f';

export async function api<T = Record<string, unknown>>(url: string, init: { method?: string; json?: unknown; body?: BodyInit } = {}): Promise<T> {
  const res = await fetch(url, {
    method: init.method || (init.json !== undefined || init.body ? 'POST' : 'GET'),
    headers: init.json !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data && typeof data.error === 'string' && data.error) || `Request failed (${res.status})`);
  return data as T;
}

export const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong');

export interface Setup {
  metaAppSecret: boolean; metaVerifyToken: boolean; ai: boolean; emailAlerts: boolean;
  webhookUrl: string; widgetScriptUrl: string; appOrigin: string; graphVersion: string;
  defaults: { tone: Tone; templates: Templates };
}

export interface AgentSummary {
  id: string; name: string; practiceName: string; mode: string; voiceApproved: boolean; needsAttention: number;
  _count: { channels: number; sources: number; conversations: number };
}

export interface Channel {
  id: string; kind: 'website' | 'facebook' | 'instagram'; name: string; externalId: string | null; authMode: string;
  hasToken: boolean; widgetKey: string | null; allowedOrigins: string[]; humanAgentTag: boolean; status: string;
  lastError: string | null; lastEventAt: string | null; createdAt: string;
}

export interface Source {
  id: string; kind: string; title: string; origin: string; status: string; error: string | null; chunkCount: number;
  createdAt: string; updatedAt: string;
}

export interface Example { id: string; question: string; answer: string; createdAt: string }

export interface EventRow {
  id: string; conversationId: string | null; action: string; category: string | null; reason: string | null;
  confidence: number | null; model: string | null; latencyMs: number | null; createdAt: string;
}

export interface AgentDetail {
  id: string; name: string; practiceName: string; persona: string; tone: Tone; templates: Templates; mode: 'off' | 'draft' | 'auto';
  voiceApproved: boolean; confidenceThreshold: number; maxBotTurns: number; monthlyReplyCap: number; bookingUrl: string;
  phone: string; discloseFirst: boolean; crisisAutoSend: boolean; notifyEmail: string; model: string;
  channels: Channel[]; sources: Source[]; examples: Example[];
}

export interface AgentPayload {
  agent: AgentDetail; events: EventRow[]; setup: Setup;
  stats: { monthlyUsed: number; byStatus: Record<string, number> };
}

export interface ConversationRow {
  id: string; status: string; botPaused: boolean; displayName: string | null; externalUserId: string; labels: string[];
  lastMessageAt: string; drafts: number; channel: { id: string; kind: Channel['kind']; name: string };
  lastMessage: { role: string; content: string; status: string; createdAt: string } | null;
}

export interface MessageRow { id: string; role: 'contact' | 'bot' | 'admin'; content: string; status: string; error: string | null; createdAt: string }

export interface ConversationDetail {
  conversation: ConversationRow & { messages: MessageRow[]; channel: ConversationRow['channel'] & { humanAgentTag: boolean; status: string } };
  events: EventRow[];
  window: { bot: WindowCheck; admin: WindowCheck };
}

export type { Decision, Templates, Tone };

export const CHANNEL_LABEL: Record<Channel['kind'], string> = { website: 'Website chat', facebook: 'Facebook Messenger', instagram: 'Instagram DMs' };
export const STATUS_LABEL: Record<string, string> = { open: 'Open', needs_human: 'Needs a person', urgent: 'Urgent', resolved: 'Resolved' };
export const MODE_LABEL: Record<string, string> = { off: 'Off', draft: 'Drafts for approval', auto: 'Auto-reply' };

export function when(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
