import crypto from 'crypto';
import { prisma } from '@/lib/db';
import { openSecret } from '@/lib/listings/vault';
import { getPublisher } from '@/lib/listings/registry';

/**
 * Account ownership handover.
 *
 * When a directory listing is live + verified, NP Sprout can hand the account it
 * registered (the designated @npcollaborator.io sign-in email + the vault password)
 * to the member so it lives in their own name. The password is never emailed and
 * never returned by an ordinary poll: a single-use token is emailed as an HTTPS
 * link; the member opens it once to reveal the credentials, after which the token
 * is dead and the vault secret is wiped. From that point inbound mail to the
 * designated address is forwarded to the member's own inbox.
 */

export const HANDOVER_TTL_MS = 48 * 60 * 60 * 1000; // 48 hours

function appOrigin() {
  return (process.env.NEXTAUTH_URL || '').replace(/\/$/, '');
}

/** sha256 of the raw token — only the hash is stored; the raw token lives only in the emailed link. */
export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

/**
 * Create a fresh single-use handover token for one listing (member × directory).
 * Any un-consumed token for the same listing is invalidated first so only the
 * newest link works. Returns the raw token (for the email) and the absolute URL.
 */
export async function createHandoverToken(opts: {
  userId: string;
  listingStatusId: string;
  platform: string;
  createdBy: string;
}): Promise<{ raw: string; url: string; expiresAt: Date }> {
  // Kill older unconsumed tokens for this listing.
  await prisma.listingHandoverToken.deleteMany({
    where: { listingStatusId: opts.listingStatusId, consumedAt: null },
  });
  const raw = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + HANDOVER_TTL_MS);
  await prisma.listingHandoverToken.create({
    data: {
      userId: opts.userId,
      listingStatusId: opts.listingStatusId,
      platform: opts.platform,
      tokenHash: hashToken(raw),
      expiresAt,
      createdBy: opts.createdBy.slice(0, 120),
    },
  });
  const url = `${appOrigin()}/listings/handover/${raw}`;
  return { raw, url, expiresAt };
}

export type HandoverLookup =
  | { ok: true; token: { id: string; userId: string; listingStatusId: string; platform: string }; platformName: string }
  | { ok: false; reason: 'not_found' | 'expired' | 'consumed' };

/** Validate a raw token WITHOUT consuming it (for the credential page's first render). */
export async function lookupHandoverToken(raw: string): Promise<HandoverLookup> {
  const row = await prisma.listingHandoverToken.findUnique({ where: { tokenHash: hashToken(raw) } });
  if (!row) return { ok: false, reason: 'not_found' };
  if (row.consumedAt) return { ok: false, reason: 'consumed' };
  if (row.expiresAt.getTime() < Date.now()) return { ok: false, reason: 'expired' };
  return {
    ok: true,
    token: { id: row.id, userId: row.userId, listingStatusId: row.listingStatusId, platform: row.platform },
    platformName: getPublisher(row.platform)?.name || row.platform,
  };
}

/** Thrown inside the consume transaction when another request already claimed the token. */
class HandoverAlreadyClaimed extends Error {}

export type HandoverReveal =
  | { ok: true; email: string; password: string | null; platformName: string; passwordUnreadable: boolean }
  | { ok: false; reason: 'not_found' | 'expired' | 'consumed' | 'wrong_user' };

/**
 * Consume the token for the signed-in member: reveal the credentials ONCE, then
 * mark the listing handed over, switch mailbox forwarding on, wipe the vault
 * secret, and log a member-visible timeline event. Idempotent-safe: a second
 * call returns 'consumed'.
 */
export async function consumeHandoverToken(raw: string, memberUserId: string): Promise<HandoverReveal> {
  const row = await prisma.listingHandoverToken.findUnique({ where: { tokenHash: hashToken(raw) } });
  if (!row) return { ok: false, reason: 'not_found' };
  if (row.userId !== memberUserId) return { ok: false, reason: 'wrong_user' };
  if (row.consumedAt) return { ok: false, reason: 'consumed' };
  if (row.expiresAt.getTime() < Date.now()) return { ok: false, reason: 'expired' };

  const status = await prisma.listingStatus.findUnique({
    where: { id: row.listingStatusId },
    select: { id: true, userId: true, platform: true, accountEmail: true, accountSecret: true },
  });
  if (!status) return { ok: false, reason: 'not_found' };
  // Defense in depth: the token must belong to the same member as the listing it points at.
  if (status.userId !== row.userId) return { ok: false, reason: 'not_found' };

  const password = openSecret(status.accountSecret);
  const passwordUnreadable = !!status.accountSecret && !password;
  const platformName = getPublisher(row.platform)?.name || row.platform;

  const now = new Date();
  const member = await prisma.user.findUnique({ where: { id: memberUserId }, select: { email: true } });

  // All-or-nothing: mark consumed + handed over + wipe secret + switch forwarding on.
  try {
    await prisma.$transaction(async (tx) => {
      // Atomic single-use claim: only one concurrent request can flip consumedAt, so the login is revealed at most once.
      const claim = await tx.listingHandoverToken.updateMany({
        where: { id: row.id, consumedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      });
      if (claim.count !== 1) throw new HandoverAlreadyClaimed();
      await tx.listingStatus.update({
        where: { id: status.id },
        // The vault secret is wiped: the member now owns the password, we no longer keep a copy.
        data: { handedOverAt: now, accountSecret: null, accountSecretSetAt: null },
      });
      if (member?.email) {
        await tx.listingMailbox.updateMany({
          where: { userId: memberUserId },
          data: { forwardTo: member.email.toLowerCase(), handedOverAt: now },
        });
      }
    });
  } catch (e) {
    if (e instanceof HandoverAlreadyClaimed) return { ok: false, reason: 'consumed' };
    throw e;
  }

  // Member-visible timeline entry (the password itself is never logged).
  try {
    const { logListingEvent } = await import('@/lib/listings/events');
    await logListingEvent({
      userId: memberUserId,
      publisher: row.platform,
      kind: 'handover',
      actor: 'NP Sprout',
      actorType: 'system',
      note: `You retrieved the ${platformName} account login. It is now yours — we no longer keep the password.`,
    });
  } catch (e) {
    console.error('[handover] event write failed', e);
  }

  return { ok: true, email: status.accountEmail || '', password, platformName, passwordUnreadable };
}
