import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { emailHash, normalizeEmail } from '@/lib/outreach/rules';

/**
 * Emails to a partner who opted out are allowed again only after the member saved the partner's written request.
 * This file answers one question: does a saved request still count? Saving is in allow-again-save.ts.
 *
 * Requests are ProfileConsent rows: consentKey = partner, source = 'inbox:<reply id>' | 'typed', acceptedAt = date of
 * the request, createdAt = when the member allowed it, userId = the member.
 *
 * Opt-outs are compared with requests by date, so every opt-out must save its own dated row, also when the address is
 * already on the list or blocked for another reason. The files that record opt-outs do that.
 *
 * Do not import lib/outreach/send.ts here: it calls this file.
 */
export type Db = Prisma.TransactionClient;
export type Partner = { id: string; userId: string; email: string | null };

export const requestKey = (contactId: string) => `partner-email-again:${contactId}`;
export const INBOX_SOURCE = 'inbox:';

const hashes = (emails: string[]) => Array.from(new Set(emails.filter((e) => e.trim()).map((e) => emailHash(e))));

/** The newest opt-out of this partner: blocked address, opt-out link or opt-out reply. Null when there is none. */
export async function latestOptOut(db: Db, c: Partner): Promise<Date | null> {
  const [sent, received] = await Promise.all([
    db.outreachEmail.findMany({ where: { userId: c.userId, contactId: c.id, isTest: false }, select: { recipientEmail: true, unsubscribedAt: true } }),
    db.outreachReply.findMany({ where: { userId: c.userId, contactId: c.id, source: { not: 'demo' } }, select: { fromEmail: true } }),
  ]);
  // Every address this partner used with this member, so a changed address does not hide an opt-out.
  const addresses = Array.from(new Set([c.email ?? '', ...sent.map((e) => e.recipientEmail), ...received.map((r) => r.fromEmail)].filter((e) => e.trim()).map(normalizeEmail)));
  const [blocked, replies] = await Promise.all([
    db.emailSuppression.findMany({ where: { userId: c.userId, emailHash: { in: hashes(addresses) }, reason: { not: 'bounce' } }, select: { createdAt: true } }),
    db.outreachReply.findMany({
      where: { userId: c.userId, intent: 'opt_out', source: { not: 'demo' }, OR: [{ contactId: c.id }, { fromEmail: { in: addresses } }] },
      select: { receivedAt: true, outreachEmail: { select: { isTest: true } } },
    }),
  ]);
  const times = [
    ...blocked.map((r) => r.createdAt),
    ...sent.map((e) => e.unsubscribedAt),
    ...replies.filter((r) => !r.outreachEmail?.isTest).map((r) => r.receivedAt),
  ].filter((d): d is Date => d instanceof Date).map((d) => d.getTime());
  return times.length ? new Date(Math.max(...times)) : null;
}

/** Blocked for every member: spam complaint or an admin block. A partner's request to one member never lifts it. */
export async function blockedForEveryone(db: Db, email: string | null): Promise<boolean> {
  if (!email?.trim()) return false;
  return Boolean(await db.emailSuppression.findFirst({ where: { userId: null, emailHash: emailHash(email), reason: { not: 'bounce' } }, select: { id: true } }));
}

/** True when the newest saved request is from after this opt-out and, for an inbox request, its email is still there. */
export async function requestCounts(db: Db, c: Partner, optedOutAt: Date): Promise<boolean> {
  const request = await db.profileConsent.findFirst({
    where: { userId: c.userId, consentKey: requestKey(c.id), revokedAt: null },
    orderBy: { createdAt: 'desc' },
    select: { source: true, acceptedAt: true },
  });
  if (!request || request.acceptedAt.getTime() <= optedOutAt.getTime()) return false;
  if (request.source === 'typed') return true;
  if (!request.source.startsWith(INBOX_SOURCE)) return false;
  const email = await db.outreachReply.findFirst({
    where: { id: request.source.slice(INBOX_SOURCE.length), userId: c.userId, contactId: c.id, source: { not: 'demo' } },
    select: { id: true },
  });
  return Boolean(email);
}

async function partnersFor(a: { userId?: string; contactIds?: string[]; email?: string }): Promise<Partner[]> {
  const select = { id: true, userId: true, email: true } as const;
  if (a.contactIds?.length) {
    const ids = Array.from(new Set(a.contactIds));
    const rows = await prisma.referralContact.findMany({ where: { id: { in: ids }, ...(a.userId ? { userId: a.userId } : {}) }, select });
    return rows.length === ids.length ? rows : [];
  }
  if (!a.userId || !a.email?.trim()) return [];
  const email = normalizeEmail(a.email);
  // Also partners who wrote from this address or were emailed at it before their saved address changed.
  const [replies, sent] = await Promise.all([
    prisma.outreachReply.findMany({ where: { userId: a.userId, fromEmail: email, contactId: { not: null }, source: { not: 'demo' } }, select: { contactId: true } }),
    prisma.outreachEmail.findMany({ where: { userId: a.userId, recipientEmail: email, contactId: { not: null }, isTest: false }, select: { contactId: true } }),
  ]);
  const ids = Array.from(new Set([...replies, ...sent].map((r) => r.contactId).filter((id): id is string => Boolean(id))));
  return prisma.referralContact.findMany({
    where: { userId: a.userId, OR: [{ email: { equals: email, mode: 'insensitive' } }, { id: { in: ids } }] },
    select,
  });
}

async function check(a: { userId?: string; contactIds?: string[]; email?: string }): Promise<boolean> {
  if (a.email && (await blockedForEveryone(prisma, a.email))) return false;
  const partners = await partnersFor(a);
  let allowed = false;
  for (const p of partners) {
    const optedOutAt = await latestOptOut(prisma, p);
    if (!optedOutAt) continue;
    // Several partners can share one address: each one who opted out needs a request.
    if ((await blockedForEveryone(prisma, p.email)) || !(await requestCounts(prisma, p, optedOutAt))) return false;
    allowed = true;
  }
  return allowed;
}

/**
 * Call this only after an opt-out was found. True = a saved request lifts it. Pass contactIds, or userId with email.
 * Any doubt or error answers false, so the partner stays blocked.
 */
export async function isAllowedAgain(a: { userId?: string; contactIds?: string[]; email?: string }): Promise<boolean> {
  try {
    return await check(a);
  } catch (e) {
    console.error('[allow-again] check failed, still blocked', e instanceof Error ? e.name : 'error');
    return false;
  }
}
