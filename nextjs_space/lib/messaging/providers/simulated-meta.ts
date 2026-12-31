import crypto from 'crypto';
import { pretendTextsEnabled } from './simulated';

/**
 * Pretend Messenger and Instagram for a developer's own computer and for tests. It runs only under the same checks as pretend texts.
 * Nothing here calls Meta. Every pretend account and person has an id that Meta cannot give out, so a pretend account is never used
 * outside pretend mode and a real one never inside it.
 */

type MetaKind = 'facebook' | 'instagram';

export const pretendMetaEnabled = pretendTextsEnabled;

const PREFIX = 'pretend-';
export const isPretendId = (id: string | null | undefined) => !!id?.startsWith(PREFIX);
const short = (text: string) => crypto.createHash('sha256').update(text).digest('hex').slice(0, 20);

/** The same member always gets the same test account, and no other member can have it. */
export const pretendAccountFor = (userId: string, kind: MetaKind) => ({
  id: `${PREFIX}${kind}-${short(`${kind}:${userId}`)}`,
  name: kind === 'facebook' ? 'Test Page' : 'test_practice',
});
/** A made-up person. As with Meta, the id belongs to one account. */
export const pretendPersonFor = (accountId: string, who: string) => `${PREFIX}person-${short(`${accountId}:${who}`)}`;

export type PretendMetaMessage = { mid: string; accountId: string; to: string; text: string; metadata: string | null };
type Refusal = 'fail' | 'token_ended';
type State = { key: string; sent: PretendMetaMessage[]; refuse: Map<string, Refusal> };

/** Shared by every route in this process. The signing key is random for each start, so there is no known key that could leak into a real app. */
function state(): State {
  const shared = globalThis as unknown as { npPretendMeta?: State };
  return (shared.npPretendMeta ??= { key: crypto.randomBytes(32).toString('hex'), sent: [], refuse: new Map() });
}

/** Signs a pretend webhook the way Meta does, with the pretend key. The real webhook address never accepts this key. */
export function signPretendMeta(raw: string): { header: string; key: string } {
  if (!pretendMetaEnabled()) throw new Error('Pretend Meta is off.');
  const { key } = state();
  return { key, header: `sha256=${crypto.createHmac('sha256', key).update(raw).digest('hex')}` };
}

/** The next reply from this account is refused once: with an ordinary error, or because the permission ended. */
export function refuseNextPretendMeta(accountId: string, how: Refusal = 'fail') {
  state().refuse.set(accountId, how);
}

/** Messages "sent" from one pretend account, oldest first. */
export const pretendMetaFrom = (accountId: string) => state().sent.filter((m) => m.accountId === accountId);

export function sendPretendMeta(message: Omit<PretendMetaMessage, 'mid'>): { ok: true; messageId: string } | { ok: false; error: string; authError?: boolean } {
  if (!pretendMetaEnabled() || !isPretendId(message.accountId) || !isPretendId(message.to)) return { ok: false, error: 'refused' };
  const { sent, refuse } = state();
  const how = refuse.get(message.accountId);
  if (how) {
    refuse.delete(message.accountId);
    return how === 'token_ended' ? { ok: false, authError: true, error: 'token ended' } : { ok: false, error: 'refused' };
  }
  const mid = `m_pretend_${crypto.randomBytes(12).toString('hex')}`;
  sent.push({ ...message, mid });
  if (sent.length > 200) sent.shift();
  return { ok: true, messageId: mid };
}
