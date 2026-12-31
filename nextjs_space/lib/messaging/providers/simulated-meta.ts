import crypto from 'crypto';
import { isMadeUpNumber, pretendTextsEnabled } from './simulated';

/**
 * Pretend Messenger, Instagram and WhatsApp for a developer's own computer and for tests. It runs only under the same checks as pretend texts.
 * Nothing here calls Meta. Every pretend account and person has an id that Meta cannot give out, so a pretend account is never used
 * outside pretend mode and a real one never inside it.
 */

type MetaKind = 'facebook' | 'instagram' | 'whatsapp';

export const pretendMetaEnabled = pretendTextsEnabled;

const PREFIX = 'pretend-';
export const isPretendId = (id: string | null | undefined) => !!id?.startsWith(PREFIX);
const short = (text: string) => crypto.createHash('sha256').update(text).digest('hex').slice(0, 20);

/** The same member always gets the same test account, and no other member can have it. */
export const pretendAccountFor = (userId: string, kind: MetaKind) => ({
  id: `${PREFIX}${kind}-${short(`${kind}:${userId}`)}`,
  name: kind === 'facebook' ? 'Test Page' : kind === 'instagram' ? 'test_practice' : 'Test practice',
  ...(kind === 'whatsapp' ? { wabaId: `${PREFIX}waba-${short(`waba:${userId}`)}`, displayPhone: '(503) 555-0199' } : {}),
});
/** A made-up person. As with Meta, the id belongs to one account. */
export const pretendPersonFor = (accountId: string, who: string) => `${PREFIX}person-${short(`${accountId}:${who}`)}`;

export type PretendMetaMessage = { mid: string; accountId: string; to: string; text: string; metadata: string | null };
type Refusal = 'fail' | 'token_ended' | 'unsure';
export type PretendTemplateList = 'all' | 'one_withdrawn' | 'none';
type State = { key: string; sent: PretendMetaMessage[]; refuse: Map<string, Refusal>; templates: Map<string, PretendTemplateList> };

/** Shared by every route in this process. The signing key is random for each start, so there is no known key that could leak into a real app. */
function state(): State {
  const shared = globalThis as unknown as { npPretendMeta?: State };
  return (shared.npPretendMeta ??= { key: crypto.randomBytes(32).toString('hex'), sent: [], refuse: new Map(), templates: new Map() });
}

/** Signs a pretend webhook the way Meta does, with the pretend key. The real webhook address never accepts this key. */
export function signPretendMeta(raw: string): { header: string; key: string } {
  if (!pretendMetaEnabled()) throw new Error('Pretend Meta is off.');
  const { key } = state();
  return { key, header: `sha256=${crypto.createHmac('sha256', key).update(raw).digest('hex')}` };
}

/** The next reply from this account is refused once: with an ordinary error, because the permission ended, or (WhatsApp) without a clear answer. */
export function refuseNextPretendMeta(accountId: string, how: Refusal = 'fail') {
  state().refuse.set(accountId, how);
}

/** Messages "sent" from one pretend account, oldest first. */
export const pretendMetaFrom = (accountId: string) => state().sent.filter((m) => m.accountId === accountId);

type Outgoing = Omit<PretendMetaMessage, 'mid'>;
export function sendPretendMeta(message: Outgoing): { ok: true; messageId: string } | { ok: false; error: string; authError?: boolean } {
  if (!isPretendId(message.to)) return { ok: false, error: 'refused' };
  return play(message);
}
/** WhatsApp sends to a phone number, or to a user id when the number is hidden. Only made-up ones here. */
export function sendPretendWhatsApp(message: Outgoing): { ok: true; messageId: string } | { ok: false; problem: 'auth' | 'refused' | 'unsure' } {
  if (!isPretendId(message.to) && !isMadeUpNumber(`+${message.to}`)) return { ok: false, problem: 'refused' };
  const r = play(message);
  return r.ok ? r : { ok: false, problem: r.authError ? 'auth' : r.error === 'unsure' ? 'unsure' : 'refused' };
}
function play(message: Outgoing): { ok: true; messageId: string } | { ok: false; error: string; authError?: boolean } {
  if (!pretendMetaEnabled() || !isPretendId(message.accountId)) return { ok: false, error: 'refused' };
  const { sent, refuse } = state();
  const how = refuse.get(message.accountId);
  if (how) {
    refuse.delete(message.accountId);
    return how === 'token_ended' ? { ok: false, authError: true, error: 'token ended' } : { ok: false, error: how === 'unsure' ? 'unsure' : 'refused' };
  }
  const mid = `m_pretend_${crypto.randomBytes(12).toString('hex')}`;
  sent.push({ ...message, mid });
  if (sent.length > 200) sent.shift();
  return { ok: true, messageId: mid };
}

/** Which made-up templates this account has from now on. */
export function setPretendTemplates(accountId: string, which: PretendTemplateList) {
  state().templates.set(accountId, which);
}
/** In the shape of Meta's own answer, so they go through the same checks as real ones. */
export function pretendTemplates(accountId: string): unknown[] {
  if (!pretendMetaEnabled() || !isPretendId(accountId)) return [];
  const which = state().templates.get(accountId) ?? 'all';
  if (which === 'none') return [];
  const template = (id: string, name: string, status: string, text: string) => ({ id: `${PREFIX}template-${id}`, name, language: 'en_US', status, category: 'UTILITY', parameter_format: 'POSITIONAL', components: [{ type: 'BODY', text }] });
  return [
    template('1', 'appointment_follow_up', 'APPROVED', 'Hello {{1}}, this is {{2}}. We have a question about your appointment. Please reply here when you have a moment.'),
    template('2', 'office_reply', which === 'one_withdrawn' ? 'PAUSED' : 'APPROVED', 'Hello, this is a reply to your message to our office. Please write back here if you still need help.'),
  ];
}
