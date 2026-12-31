// Meta (Facebook Messenger + Instagram DM) transport. Ported from Chatwoot MIT core:
// MetaTokenVerifyConcern (GET verify + X-Hub-Signature-256), Facebook::SendOnFacebookService,
// Instagram::{Messenger::,}SendOnInstagramService (Facebook-Login vs Instagram-Login hosts),
// Conversations::MessageWindowService (24h / 7d HUMAN_AGENT) and Webhooks::InstagramEventsJob
// (supported events, echo + deleted handling).
import crypto from 'crypto';
import type { ChannelKind } from './playbook';

export const graphVersion = () => process.env.META_GRAPH_VERSION || 'v24.0';
// Overridable only so the test suite can point sends at a local Graph-shaped server.
export const facebookHost = () => process.env.META_GRAPH_BASE || 'https://graph.facebook.com';
export const instagramHost = () => process.env.META_INSTAGRAM_GRAPH_BASE || 'https://graph.instagram.com';

export const DAY_MS = 24 * 60 * 60 * 1000;

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a); const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** GET handshake: returns hub.challenge when mode=subscribe and the verify token matches, else null. */
export function verifyChallenge(params: URLSearchParams, verifyToken = process.env.META_VERIFY_TOKEN): string | null {
  if (!verifyToken) return null;
  if (params.get('hub.mode') !== 'subscribe') return null;
  const token = params.get('hub.verify_token') || '';
  const challenge = params.get('hub.challenge');
  return challenge && safeEqual(token, verifyToken) ? challenge : null;
}

/** POST: X-Hub-Signature-256 must equal sha256=HMAC_SHA256(app secret, raw body). Missing secret = reject. */
export function verifySignature(rawBody: string | Buffer, header: string | null, secret = process.env.META_APP_SECRET): boolean {
  if (!secret || !header || !header.startsWith('sha256=')) return false;
  const expected = `sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`;
  return safeEqual(header, expected);
}

/**
 * The signature of a real webhook. Instagram Login has an app secret of its own, and Meta's pages do not say which of the two signs
 * its events, so that secret is accepted too, but only when it is set and only for Instagram events.
 */
export function verifyWebhookSignature(rawBody: string, header: string | null): boolean {
  if (verifySignature(rawBody, header)) return true;
  const instagramSecret = process.env.META_INSTAGRAM_APP_SECRET;
  if (!instagramSecret || !verifySignature(rawBody, header, instagramSecret)) return false;
  try {
    return obj(JSON.parse(rawBody)).object === 'instagram';
  } catch {
    return false;
  }
}

export function appSecretProof(token: string, secret = process.env.META_APP_SECRET): string | null {
  return secret ? crypto.createHmac('sha256', secret).update(token).digest('hex') : null;
}

export type WindowCheck =
  | { ok: true; messagingType: 'RESPONSE' }
  | { ok: true; messagingType: 'MESSAGE_TAG'; tag: 'HUMAN_AGENT' }
  | { ok: false; reason: string };

/**
 * Meta only allows replies within 24h of the person's last message. A human-sent message may use the
 * HUMAN_AGENT tag up to 7 days when the channel has it enabled (the app needs that permission).
 * Bot messages never use the tag. The website widget has no window.
 */
export function messageWindow(args: { kind: ChannelKind; lastIncomingAt: Date | null; actor: 'bot' | 'admin'; humanAgentTag: boolean; now?: Date }): WindowCheck {
  if (args.kind === 'website') return { ok: true, messagingType: 'RESPONSE' };
  if (!args.lastIncomingAt) return { ok: false, reason: 'The person has not messaged this account yet, so Meta does not allow a reply.' };
  const age = (args.now ?? new Date()).getTime() - args.lastIncomingAt.getTime();
  if (age <= DAY_MS) return { ok: true, messagingType: 'RESPONSE' };
  if (args.actor === 'admin' && args.humanAgentTag && age <= 7 * DAY_MS) return { ok: true, messagingType: 'MESSAGE_TAG', tag: 'HUMAN_AGENT' };
  return { ok: false, reason: 'More than 24 hours since their last message, so Meta does not allow this reply. Wait for them to write again.' };
}

export interface MetaEvent {
  object: 'page' | 'instagram';
  entryId: string;
  senderId: string;
  recipientId: string;
  mid: string;
  text: string;
  isEcho: boolean;
  appId: string | null;
  timestamp: number;
  type: 'message' | 'postback';
  /** Messenger only: what we sent along with our own message (`SendArgs.metadata`), returned in its echo. */
  metadata?: string;
}

export type Json = Record<string, unknown>;
export const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {});
export const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

/** Flattens a Meta webhook body into message/postback events. Reads, reactions and deletions are dropped. */
export function parseWebhook(body: unknown): MetaEvent[] {
  const root = obj(body);
  const object = root.object === 'page' || root.object === 'instagram' ? root.object : null;
  if (!object || !Array.isArray(root.entry)) return [];
  const out: MetaEvent[] = [];
  for (const entryRaw of root.entry) {
    const entry = obj(entryRaw);
    const items = Array.isArray(entry.messaging) ? entry.messaging : Array.isArray(entry.standby) ? entry.standby : [];
    for (const itemRaw of items) {
      const item = obj(itemRaw);
      const senderId = str(obj(item.sender).id);
      const recipientId = str(obj(item.recipient).id);
      const timestamp = Number(item.timestamp) || Date.now();
      if (!senderId || !recipientId) continue;
      const message = obj(item.message);
      const postback = obj(item.postback);
      if (item.message) {
        if (message.is_deleted || message.is_unsupported) continue;
        const attachments = Array.isArray(message.attachments) ? message.attachments.map((a) => str(obj(a).type) || 'file') : [];
        const text = str(message.text) || str(obj(message.quick_reply).payload) || (attachments.length ? `[${attachments.join(', ')} attachment]` : '');
        const mid = str(message.mid);
        if (!mid || !text) continue;
        out.push({ object, entryId: str(entry.id), senderId, recipientId, mid, text, isEcho: Boolean(message.is_echo), appId: str(message.app_id) || null, timestamp, type: 'message', ...(str(message.metadata) ? { metadata: str(message.metadata) } : {}) });
      } else if (item.postback) {
        const text = str(postback.title) || str(postback.payload);
        if (!text) continue;
        out.push({ object, entryId: str(entry.id), senderId, recipientId, mid: str(postback.mid) || `postback:${senderId}:${timestamp}`, text, isEcho: false, appId: null, timestamp, type: 'postback' });
      }
    }
  }
  return out;
}

export type SendResult =
  | { ok: true; messageId: string }
  | { ok: false; error: string; code?: number; authError?: boolean; rateLimited?: boolean; windowClosed?: boolean; /** Meta may have sent it: there was no clear answer. */ uncertain?: boolean };

export function interpretGraphError(status: number, body: unknown): Extract<SendResult, { ok: false }> {
  const err = obj(obj(body).error);
  const code = Number(err.code) || undefined;
  const subcode = Number(err.error_subcode) || undefined;
  const message = str(err.message) || `Meta returned HTTP ${status}`;
  if (code === 190 || status === 401) return { ok: false, code, authError: true, error: `Meta rejected the access token (reconnect this channel): ${message}` };
  if (status === 429 || code === 4 || code === 17 || code === 32 || code === 613) return { ok: false, code, rateLimited: true, error: `Meta rate limit reached, try again shortly: ${message}` };
  if (code === 10 || subcode === 2018278 || subcode === 2534022) return { ok: false, code, windowClosed: true, error: `Outside Meta's messaging window: ${message}` };
  return { ok: false, code, error: message, ...(status >= 500 ? { uncertain: true } : {}) };
}

export interface SendArgs {
  kind: Exclude<ChannelKind, 'website'>;
  authMode: string;
  externalId: string | null;
  token: string;
  recipientId: string;
  text: string;
  window: Extract<WindowCheck, { ok: true }>;
  /** Messenger returns this in the echo of the message. Instagram does not document it, so it is not sent there. */
  metadata?: string;
}

/** Builds the Send API request for the channel (exported for tests). */
export function buildSendRequest(args: SendArgs): { url: string; body: Json } {
  const body: Json = { recipient: { id: args.recipientId }, message: { text: args.text, ...(args.metadata && args.kind === 'facebook' ? { metadata: args.metadata } : {}) } };
  if (args.window.messagingType === 'MESSAGE_TAG') { body.messaging_type = 'MESSAGE_TAG'; body.tag = args.window.tag; }
  else if (args.kind === 'facebook' || args.authMode !== 'instagram') body.messaging_type = 'RESPONSE';
  const query = new URLSearchParams({ access_token: args.token });
  if (args.kind === 'instagram' && args.authMode === 'instagram') {
    return { url: `${instagramHost()}/${graphVersion()}/${encodeURIComponent(args.externalId || 'me')}/messages?${query}`, body };
  }
  const proof = appSecretProof(args.token);
  if (proof) query.set('appsecret_proof', proof);
  return { url: `${facebookHost()}/${graphVersion()}/me/messages?${query}`, body };
}

/** The connection was never made, so nothing can have been sent. */
export const neverConnected = (error: unknown) =>
  ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'UND_ERR_CONNECT_TIMEOUT'].includes(str(obj(error instanceof Error ? (error as { cause?: unknown }).cause : null).code));

export async function sendText(args: SendArgs): Promise<SendResult> {
  const { url, body } = buildSendRequest(args);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return interpretGraphError(res.status, data);
    const messageId = str(obj(data).message_id);
    return messageId ? { ok: true, messageId } : { ok: false, uncertain: true, error: 'Meta accepted the request but returned no message id.' };
  } catch (error) {
    return { ok: false, ...(neverConnected(error) ? {} : { uncertain: true }), error: `Could not reach Meta: ${error instanceof Error ? error.message : 'network error'}` };
  }
}

/** Confirms the token works and subscribes the account to message webhooks. */
export async function connectChannel(args: { kind: Exclude<ChannelKind, 'website'>; authMode: string; externalId: string | null; token: string }): Promise<{ ok: true; id: string; name: string } | { ok: false; error: string }> {
  const ig = args.kind === 'instagram' && args.authMode === 'instagram';
  const host = ig ? instagramHost() : facebookHost();
  const query = new URLSearchParams({ access_token: args.token, fields: ig ? 'user_id,username' : 'id,name' });
  const proof = ig ? null : appSecretProof(args.token);
  if (proof) query.set('appsecret_proof', proof);
  try {
    const me = await fetch(`${host}/${graphVersion()}/me?${query}`, { signal: AbortSignal.timeout(15000) });
    const meData = obj(await me.json().catch(() => ({})));
    if (!me.ok) return { ok: false, error: interpretGraphError(me.status, meData).error };
    const id = str(meData.user_id) || str(meData.id);
    const name = str(meData.username) || str(meData.name) || id;
    // Instagram via Facebook Login subscribes the linked Page (the token's /me); Instagram Login subscribes the IG account.
    const target = ig ? (args.externalId || id) : id;
    const fields = ig ? 'messages' : 'messages,messaging_postbacks,message_echoes';
    const subQuery = new URLSearchParams({ access_token: args.token, subscribed_fields: fields });
    if (proof) subQuery.set('appsecret_proof', proof);
    const sub = await fetch(`${host}/${graphVersion()}/${encodeURIComponent(target)}/subscribed_apps?${subQuery}`, { method: 'POST', signal: AbortSignal.timeout(15000) });
    const subData = await sub.json().catch(() => ({}));
    if (!sub.ok) return { ok: false, error: `Token works, but webhook subscription failed: ${interpretGraphError(sub.status, subData).error}` };
    return { ok: true, id, name };
  } catch (error) {
    return { ok: false, error: `Could not reach Meta: ${error instanceof Error ? error.message : 'network error'}` };
  }
}
