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

/** Channels a member connects by signing in with Meta (Part 3, and WhatsApp in Part 4). */
export type MetaSignInKind = 'facebook' | 'instagram' | 'whatsapp';

/** POST /api/messaging/channels/connect. The member never sends a token, a code or a password. */
export type ChannelConnectRequest = { kind: MetaSignInKind };
/** The browser goes to this address in the same tab. The sign-in proof stays in an httpOnly cookie. */
export type ChannelConnectResponse = { authorizeUrl: string };

/**
 * After the sign-in the member returns to /inbox?connect=<MetaSignInKind>&result=<ChannelConnectResult>.
 * Nothing else is ever in that address: no token, code, account name or provider error.
 */
export const CHANNEL_CONNECT_RESULTS = [
  'connected',
  'cancelled', // closed or refused the sign-in
  'missing_permission', // signed in, but did not allow a permission we need
  'no_account', // no Page, professional account or WhatsApp number was shared
  'several_accounts', // more than one Page or WhatsApp number was shared, so we do not guess
  'number_not_ready', // WhatsApp only: Meta has not finished checking this number, so it cannot send yet
  'number_has_pin', // WhatsApp only: the number has a PIN that we do not know, so trying again does not help
  'already_used', // the account belongs to another practice
  'expired', // the sign-in took too long or was already used
  'failed',
] as const;
export type ChannelConnectResult = (typeof CHANNEL_CONNECT_RESULTS)[number];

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

/** With `templateId`, `body` is ignored. `params` fills {{1}}, {{2}} and so on, in that order, and none may be empty. */
export type ThreadReplyRequest = {
  body?: string;
  clientRequestId?: string;
  via?: 'channel' | 'email';
  templateId?: string;
  params?: string[];
};

/** One approved WhatsApp template that we can send. Only templates of this practice's own WhatsApp account. */
export type WhatsAppTemplateView = {
  id: string;
  /** The name in plain words, e.g. "Appointment follow up". Never Meta's own name with underscores. */
  title: string;
  language: string;
  /** The approved text, with {{1}}, {{2}} and so on where words must be filled in. */
  body: string;
  /** How many of those there are: the length `params` must have. */
  paramCount: number;
  /** A made-up template of pretend mode. The screen says so. */
  sample?: boolean;
};

/**
 * GET /api/messaging/templates: asked when the member opens the template screen, not on every check of the inbox.
 * `stale`: Meta did not answer just now, so this is the list we saved before.
 */
export type WhatsAppTemplatesResponse = { templates: WhatsAppTemplateView[]; stale?: boolean };

export type ThreadReplyResponse = {
  ok: true;
  deliveryStatus: 'sent' | 'delivered' | 'failed' | 'not_connected';
  deduplicated?: boolean;
  /**
   * The provider gave no clear answer, so this message may have been sent. The same field is on the message in the thread.
   * The screen then shows only `warning` (in the thread: `error`): it does not say "This was not sent." and offers no "Try again".
   */
  uncertain?: boolean;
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
