import { createHmac, timingSafeEqual } from 'crypto';
import type { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { firstNameOf } from '@/components/ai-team/followups/words';
import { blockedForEveryone, INBOX_SOURCE, latestOptOut, requestCounts, requestKey, type Db } from '@/lib/outreach/allow-again';

/** Finding, opening and saving a partner's written request. Nothing here sends an email or starts a follow-up. */

export const TICKET_TTL_MS = 30 * 60_000;
const MAX_TEXT = 4000;
const DEFAULT_TIME_ZONE = 'America/New_York';

export class Refused extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

// ---------- who may do this ----------

/**
 * The member's own signed-in browser only. Refuses the browser extension (it has a token, not a session), staff signed
 * in as the member, and other websites. An agent clicking inside the member's own tab looks the same as the member
 * here, so the dialog itself must carry data-agent-private.
 */
export async function requireMember(req: Request): Promise<string> {
  const session = await auth();
  const user = session?.user as { id?: string; impersonation?: unknown; previewActor?: unknown } | undefined;
  if (!user?.id) throw new Refused(401, 'signed_out', 'Please sign in.');
  if (user.impersonation || user.previewActor) throw new Refused(403, 'member_only', 'Only the member can do this.');
  if (req.headers.get('authorization')) throw new Refused(403, 'member_only', 'Only the member can do this.');
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') throw new Refused(403, 'member_only', 'Only the member can do this.');
  if (req.method !== 'GET') {
    let host = '';
    try { host = new URL(req.headers.get('origin') || '').host; } catch { host = ''; }
    const own = req.headers.get('x-forwarded-host') || req.headers.get('host') || new URL(req.url).host;
    if (!host || host !== own) throw new Refused(403, 'member_only', 'Only the member can do this.');
  }
  return user.id;
}

export function refusal(e: unknown, fallback: string) {
  if (e instanceof Refused) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
  // The error can hold the partner's words: log its name only.
  console.error('[allow-again] failed', e instanceof Error ? e.name : 'error');
  return NextResponse.json({ error: fallback, code: 'failed' }, { status: 500 });
}

// ---------- proof that the member opened the email ----------

type Ticket = { u: string; c: string; r: string; o: number; exp: number };

function sign(body: string) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('Sign-in secret is not configured');
  return createHmac('sha256', secret).update(`allow-again:${body}`).digest('base64url');
}

function makeTicket(t: Omit<Ticket, 'exp'>) {
  const body = Buffer.from(JSON.stringify({ ...t, exp: Date.now() + TICKET_TTL_MS })).toString('base64url');
  return `${body}.${sign(body)}`;
}

function ticketFits(ticket: unknown, want: Omit<Ticket, 'exp'>): boolean {
  if (typeof ticket !== 'string' || ticket.length > 2000) return false;
  const [body, sig] = ticket.split('.');
  if (!body || !sig) return false;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(body));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const t = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Ticket;
    return t.u === want.u && t.c === want.c && t.r === want.r && t.o === want.o && typeof t.exp === 'number' && t.exp > Date.now();
  } catch {
    return false;
  }
}

// ---------- the partner and their emails ----------

async function loadPartner(db: Db, userId: string, contactId: unknown) {
  const partner = typeof contactId === 'string' && contactId
    ? await db.referralContact.findFirst({ where: { id: contactId, userId, isSample: false }, select: { id: true, userId: true, email: true, name: true } })
    : null;
  if (!partner) throw new Refused(404, 'not_found', 'Partner not found.');
  return { partner, optedOutAt: await latestOptOut(db, partner) };
}

/**
 * Emails that can be offered: from this partner, after the opt-out. Left out: automatic replies, sample mail, answers to
 * test emails, mail matched only because the sender works at the same office, and mail that itself asks to stop.
 */
async function offered(db: Db, p: { id: string; userId: string }, optedOutAt: Date, replyId?: string) {
  const rows = await db.outreachReply.findMany({
    where: { ...(replyId ? { id: replyId } : {}), userId: p.userId, contactId: p.id, intent: 'reply', source: { not: 'demo' }, matchMethod: { notIn: ['domain', 'none'] }, receivedAt: { gt: optedOutAt } },
    orderBy: { receivedAt: 'desc' },
    take: 20,
    select: { id: true, fromName: true, fromEmail: true, subject: true, textBody: true, receivedAt: true, readAt: true, outreachEmail: { select: { isTest: true } } },
  });
  return rows.filter((r) => !r.outreachEmail?.isTest);
}

/** What the screen needs to start. Never returns a subject or any text. */
export async function findRequests(userId: string, contactId: unknown) {
  const { partner, optedOutAt } = await loadPartner(prisma, userId, contactId);
  const everyone = await blockedForEveryone(prisma, partner.email);
  const allowed = Boolean(optedOutAt) && !everyone && (await requestCounts(prisma, partner, optedOutAt!));
  const emails = optedOutAt && !allowed && !everyone ? await offered(prisma, partner, optedOutAt) : [];
  return {
    partner: { id: partner.id, name: partner.name },
    optedOutAt,
    allowed,
    blockedForEveryone: everyone,
    emails: emails.map((e) => ({ id: e.id, from: e.fromName || partner.name, receivedAt: e.receivedAt })),
  };
}

/** "Read": returns the email with a ticket that proves this member was given this email after this opt-out. */
export async function openRequest(userId: string, contactId: unknown, replyId: unknown) {
  const { partner, optedOutAt } = await loadPartner(prisma, userId, contactId);
  const [email] = optedOutAt && typeof replyId === 'string' && replyId ? await offered(prisma, partner, optedOutAt, replyId) : [];
  if (!optedOutAt || !email) throw new Refused(404, 'not_found', 'Email not found.');
  if (!email.readAt) await prisma.outreachReply.updateMany({ where: { id: email.id, userId, readAt: null }, data: { readAt: new Date() } });
  return {
    email: { id: email.id, from: email.fromName || partner.name, fromEmail: email.fromEmail, subject: email.subject, text: email.textBody, receivedAt: email.receivedAt },
    ticket: makeTicket({ u: userId, c: partner.id, r: email.id, o: optedOutAt.getTime() }),
  };
}

// ---------- dates typed by hand ----------

function timeZoneOf(v: unknown): string {
  if (typeof v !== 'string' || !v) return DEFAULT_TIME_ZONE;
  try { new Intl.DateTimeFormat('en-US', { timeZone: v }); return v; } catch { return DEFAULT_TIME_ZONE; }
}

/** Midnight at the start of a YYYY-MM-DD day in a time zone, or null when it is not a real date. */
export function startOfDay(day: unknown, timeZone: string): Date | null {
  const m = typeof day === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(day) : null;
  if (!m) return null;
  const utc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (new Date(utc).toISOString().slice(0, 10) !== day) return null;
  const offset = (at: number) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(at)).map((x) => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at;
  };
  // Twice, because the clocks may change between the first guess and the answer.
  return new Date(utc - offset(utc - offset(utc)));
}

// ---------- saving ----------

export type SaveInput = { contactId?: unknown; replyId?: unknown; ticket?: unknown; text?: unknown; date?: unknown; timeZone?: unknown };

export async function saveRequest(userId: string, input: SaveInput) {
  return prisma.$transaction(async (tx) => {
    // Same lock as the send engine, so an email being sent and this answer cannot cross.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const { partner, optedOutAt } = await loadPartner(tx, userId, input.contactId);
    if (await blockedForEveryone(tx, partner.email)) throw new Refused(409, 'blocked_for_everyone', 'This address is on the do-not-email list for all members. It cannot be allowed here.');
    if (!optedOutAt) throw new Refused(409, 'not_blocked', `${firstNameOf(partner.name)} has not opted out.`);
    if (await requestCounts(tx, partner, optedOutAt)) return { allowed: true as const };

    let source: string;
    let requestedAt: Date;
    const text: Record<string, string> = { optedOutAt: optedOutAt.toISOString() };
    if (input.replyId !== undefined) {
      const [email] = typeof input.replyId === 'string' && input.replyId ? await offered(tx, partner, optedOutAt, input.replyId) : [];
      if (!email) throw new Refused(404, 'not_found', 'Email not found.');
      if (!ticketFits(input.ticket, { u: userId, c: partner.id, r: email.id, o: optedOutAt.getTime() })) throw new Refused(409, 'not_opened', 'Read it before you answer.');
      source = `${INBOX_SOURCE}${email.id}`;
      requestedAt = email.receivedAt;
    } else {
      const words = typeof input.text === 'string' ? input.text.trim() : '';
      if (!words) throw new Refused(400, 'text_missing', `Add what ${firstNameOf(partner.name)} wrote.`);
      if (words.length > MAX_TEXT) throw new Refused(400, 'text_too_long', `Use ${MAX_TEXT} characters or fewer.`);
      const timeZone = timeZoneOf(input.timeZone);
      const day = startOfDay(input.date, timeZone);
      if (!day) throw new Refused(400, 'date_missing', `Add the date ${firstNameOf(partner.name)} wrote it.`);
      if (day.getTime() > Date.now()) throw new Refused(400, 'date_in_future', 'This date is in the future. Check the date.');
      // A date has no time, so the day of the opt-out itself is refused.
      if (day.getTime() <= optedOutAt.getTime()) {
        const label = optedOutAt.toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone });
        throw new Refused(400, 'date_too_early', `${firstNameOf(partner.name)} opted out on ${label}. The request must be from after that.`);
      }
      source = 'typed';
      requestedAt = day;
      text.request = words;
      text.date = String(input.date);
      text.timeZone = timeZone;
    }

    // Anything still waiting from before must not go out because of this answer.
    await tx.outreachEmail.updateMany({ where: { userId, contactId: partner.id, status: 'scheduled' }, data: { status: 'cancelled', scheduledFor: null } });
    const stopped = await tx.followUpSequenceRun.updateMany({ where: { userId, contactId: partner.id, status: { in: ['active', 'paused'] } }, data: { status: 'stopped', stoppedReason: 'asked_to_stop', nextSendAt: null } });
    if (stopped.count) await tx.referralContact.update({ where: { id: partner.id }, data: { enrolledSequenceId: null, nextFollowUpAt: null } });

    const data: Prisma.ProfileConsentUncheckedCreateInput = { userId, consentKey: requestKey(partner.id), version: 1, text: JSON.stringify(text), source, acceptedAt: requestedAt };
    await tx.profileConsent.create({ data });
    return { allowed: true as const };
  });
}
