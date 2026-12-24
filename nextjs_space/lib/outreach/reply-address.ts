import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { emailLocalBase, freeMailboxAddress, normalizeAddress } from '@/lib/listings/mailbox';
import { tryEnsureAlias } from '@/lib/mail/forward-email';

/**
 * Outreach reply addresses (e.g. jane.smith.replies@npcollaborator.io) on the same catch-all domain as the
 * listings mailboxes (jane.smith@npcollaborator.io), kept separate so replies never mix with directory mail.
 * Outgoing outreach uses `<address>+<outreachEmailId>` as Reply-To so a reply can be matched to the exact
 * email it answers, even if the doctor writes back from a different address.
 *
 * Safety gate: until the catch-all is proven to deliver (first real Cloudflare message received, or
 * OUTREACH_REPLY_TO_MODE=designated), Reply-To stays the member's own email so no reply can bounce.
 */
export const INBOUND_LIVE_KEY = 'inbound_mail_live';

let liveCache: { value: boolean; at: number } | null = null;

export async function inboundMailLive(): Promise<boolean> {
  const mode = (process.env.OUTREACH_REPLY_TO_MODE || '').trim().toLowerCase();
  if (mode === 'designated') return true;
  if (mode === 'own') return false;
  if (liveCache && Date.now() - liveCache.at < 60_000) return liveCache.value;
  let value = false;
  try {
    const cfg = await prisma.adminConfig.findUnique({ where: { key: INBOUND_LIVE_KEY } });
    const v = cfg?.value as unknown;
    value = Boolean(v && (v === true || (typeof v === 'object' && (v as { live?: boolean }).live)));
  } catch { value = false; }
  liveCache = { value, at: Date.now() };
  return value;
}

/** Called when a real message arrives (Forward Email webhook or Cloudflare worker): the domain can receive mail. */
export async function markInboundMailLive(): Promise<void> {
  if (liveCache?.value) return;
  try {
    const existing = await prisma.adminConfig.findUnique({ where: { key: INBOUND_LIVE_KEY } });
    if (!existing) {
      await prisma.adminConfig.create({
        data: { key: INBOUND_LIVE_KEY, value: { live: true, since: new Date().toISOString() }, category: 'email', label: 'Inbound mail on the catch-all domain is working' },
      });
    }
    liveCache = { value: true, at: Date.now() };
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) console.error('[outreach] markInboundMailLive', e);
  }
}

export const REPLY_SUFFIX = '.replies';

/** The member's outreach reply address, created on first use. Never collides with a listings mailbox. */
export async function ensureOutreachMailbox(userId: string) {
  const existing = await prisma.outreachMailbox.findUnique({ where: { userId } });
  if (existing) return existing;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, firstName: true, lastName: true, name: true } });
  if (!user) throw new Error('Member not found');
  const base = emailLocalBase(user.email, [user.firstName, user.lastName].filter(Boolean).join(' ') || user.name);
  for (let attempt = 0; attempt < 5; attempt++) {
    const address = await freeMailboxAddress(base, REPLY_SUFFIX);
    try {
      const box = await prisma.outreachMailbox.create({ data: { userId, address } });
      const aliasId = await tryEnsureAlias(box.address, 'replies');
      if (!aliasId) return box;
      return prisma.outreachMailbox.update({ where: { id: box.id }, data: { forwardEmailAliasId: aliasId } }).catch(() => box);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const raced = await prisma.outreachMailbox.findUnique({ where: { userId } });
        if (raced) return raced;
        continue;
      }
      throw e;
    }
  }
  throw new Error('Could not create a reply address');
}

/** `local+tag@domain` for a mailbox address. */
export function taggedAddress(address: string, tag: string) {
  const [local, domain] = address.split('@');
  return `${local}+${tag}@${domain}`;
}

/** Splits `local+tag@domain` → base address + tag (tag lowercased; cuid ids are lowercase). */
export function splitTag(raw: string): { base: string; tag: string | null } {
  const to = normalizeAddress(raw);
  const [local = '', domain = ''] = to.split('@');
  const plus = local.indexOf('+');
  if (plus < 0) return { base: to, tag: null };
  return { base: `${local.slice(0, plus)}@${domain}`, tag: local.slice(plus + 1) || null };
}

/**
 * Reply-To for one outgoing outreach email. Always makes sure the member has a reply address (silently),
 * but only uses it once inbound mail is live; otherwise returns the fallback (member's own address).
 */
export async function replyToFor(userId: string, outreachEmailId: string, fallback: string): Promise<string> {
  try {
    const box = await ensureOutreachMailbox(userId);
    if (!(await inboundMailLive())) return fallback;
    return taggedAddress(box.address, outreachEmailId);
  } catch (e) {
    console.error('[outreach] reply address unavailable, using fallback', e);
    return fallback;
  }
}
