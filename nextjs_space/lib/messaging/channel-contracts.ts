import type { InboxFlags } from './flags';

/**
 * Shared API seams for Item 66 (Unified Inbox across all channels).
 * Owned by NP - Senior Developer; both Backend and Frontend import these types so neither drifts.
 */

export type ChannelKind = 'website' | 'facebook' | 'instagram' | 'whatsapp' | 'sms' | 'email';
export type ThreadChannel = 'sms' | 'web' | 'fb' | 'ig' | 'wa';

export type ChannelStatus =
  | 'off'
  | 'on'
  | 'not_connected'
  | 'waiting'
  | 'connected'
  | 'needs_attention'
  | 'not_available';

export type ChannelView = {
  kind: ChannelKind;
  status: ChannelStatus;
  live?: boolean;
  needsPublish?: boolean;
  accountName?: string | null;
  widgetKey?: string | null;
  lastError?: string | null;
  canSimulate?: boolean;
};

export type ChannelsResponse = {
  channels: ChannelView[];
  flags: InboxFlags;
};

export type ChannelPatchRequest =
  | { kind: 'website'; enabled: boolean }
  | { kind: 'sms'; action: 'connect_simulated' | 'disconnect' }
  | { kind: 'facebook' | 'instagram' | 'whatsapp'; action: 'disconnect' };

export type ContactSummary = {
  id: string;
  phone: string | null;
  email: string | null;
  name: string | null;
  externalChannel: string | null;
  externalId: string | null;
  smsConsent: string;
  leadSource: string | null;
  status: string;
};

export type WidgetMessageView = {
  id: string;
  from: 'visitor' | 'team' | 'crisis_notice';
  text: string;
  at: string;
};

export type WidgetConfigView = {
  mode: 'member' | 'admin';
  title: string;
  greeting: string;
  online: boolean;
  color: string;
  sos: boolean;
};

export type WidgetResponse = {
  config: WidgetConfigView;
  messages: WidgetMessageView[];
  awaitingTeam: boolean;
  contactSaved?: boolean;
};

export type ThreadReplyRequest = {
  body?: string;
  clientRequestId?: string;
  via?: 'channel' | 'email';
  templateId?: string;
  params?: string[];
};

export type ThreadReplyResponse = {
  ok: true;
  deliveryStatus: 'sent' | 'delivered' | 'failed' | 'not_connected';
  deduplicated?: boolean;
  warning?: string | null;
  thread: unknown;
};

export const CHANNEL_LABELS: Record<ThreadChannel, string> = {
  sms: 'Text message',
  web: 'Website chat',
  fb: 'Messenger',
  ig: 'Instagram',
  wa: 'WhatsApp',
};

/** Exact member-side wording for crisis alert push payloads (no contact names, numbers, or message text). */
export const SAFE_URGENT_PUSH = {
  title: 'Urgent inbox message',
  body: 'A message in your NP Sprout inbox may need immediate attention. Open your inbox to read it.',
} as const;
