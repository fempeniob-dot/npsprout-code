export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSender } from '@/lib/outreach/session';
import { contactsOptedOut, stopActiveRuns } from '@/lib/outreach/send';
import { applyReplyToPipeline, isAddressSuppressed, splitQuoted, suppressAddresses, type ReplyIntent } from '@/lib/outreach/inbox';

const EARLY = ['to_contact', 'contacted'];

/** Every web link in the message (deduped, max 12), labelled by host + short path. */
function messageLinks(html: string, text: string): { label: string; url: string }[] {
  const found = [
    ...Array.from(html.matchAll(/href\s*=\s*["'](https?:[^"']+)["']/gi), (m) => m[1]),
    ...(text.match(/https?:\/\/[^\s<>"')\]]+/gi) || []),
  ].map((u) => u.replace(/&amp;/g, '&').replace(/[.,;:!?]+$/, ''));
  const out: { label: string; url: string }[] = [];
  for (const url of found) {
    if (out.some((l) => l.url === url)) continue;
    try {
      const u = new URL(url);
      // Hide opt-out / unsubscribe links (/u/<token>) from the clickable list so the
      // member can't accidentally opt a contact out when reading a quoted reply.
      if (/^\/u\//.test(u.pathname)) continue;
      const path = u.pathname.length > 1 ? (u.pathname.length > 28 ? `${u.pathname.slice(0, 27)}…` : u.pathname) : '';
      out.push({ label: `${u.hostname.replace(/^www\./, '')}${path}`, url });
    } catch { /* not a URL */ }
    if (out.length >= 12) break;
  }
  return out;
}

async function loadReply(userId: string, id: string) {
  return prisma.outreachReply.findFirst({
    where: { id, userId },
    include: {
      contact: { select: { id: true, name: true, practiceName: true, stage: true, email: true, isSample: true, nextFollowUpAt: true } },
      outreachEmail: { select: { id: true, subject: true, sentAt: true, stepIndex: true, sequenceRunId: true, isTest: true } },
    },
  });
}

/** GET /api/outreach/inbox/:id — full message with context; marks it read (unless ?peek=1). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const { id } = await params;
  const reply = await loadReply(user.id, id);
  if (!reply) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const peek = new URL(req.url).searchParams.get('peek') === '1';
  if (!peek && !reply.readAt) {
    reply.readAt = new Date();
    await prisma.outreachReply.update({ where: { id: reply.id }, data: { readAt: reply.readAt } });
  }
  const { main, quoted } = splitQuoted(reply.textBody);
  const allLinks = messageLinks(reply.htmlBody || '', reply.textBody);
  const [activities, repliedBack, suppressed] = await Promise.all([
    reply.contactId
      ? prisma.contactActivity.findMany({ where: { contactId: reply.contactId }, orderBy: { createdAt: 'desc' }, take: 3, select: { id: true, type: true, description: true, createdAt: true } })
      : Promise.resolve([]),
    prisma.outreachEmail.findFirst({ where: { userId: user.id, inReplyToReplyId: reply.id }, orderBy: { createdAt: 'desc' }, select: { id: true, subject: true, sentAt: true, status: true, bodyText: true } }),
    isAddressSuppressed(user.id, reply.fromEmail).then((blocked) => blocked || (reply.contactId ? contactsOptedOut([reply.contactId]) : false)),
  ]);

  return NextResponse.json({
    reply: {
      id: reply.id, fromEmail: reply.fromEmail, fromName: reply.fromName, subject: reply.subject, toAddress: reply.toAddress, receivedAt: reply.receivedAt,
      readAt: reply.readAt, archivedAt: reply.archivedAt, ignoredAt: reply.ignoredAt, repliedBackAt: reply.repliedBackAt,
      intent: reply.intent, trusted: reply.trusted, matchMethod: reply.matchMethod, source: reply.source,
      main, quoted,
      // Original formatting and links only for senders we could tie to a contact.
      html: reply.trusted ? reply.htmlBody : null,
      links: reply.trusted ? allLinks : [],
      hiddenLinks: reply.trusted ? 0 : allLinks.length,
    },
    contact: reply.contact,
    answering: reply.outreachEmail,
    // Your sent reply, with the quoted original stripped out, for the inline threaded view.
    repliedBack: repliedBack
      ? { id: repliedBack.id, subject: repliedBack.subject, sentAt: repliedBack.sentAt, status: repliedBack.status, main: splitQuoted(repliedBack.bodyText || '').main }
      : null,
    activities,
    suppressed,
  });
}

/**
 * POST /api/outreach/inbox/:id { action, ... }
 * archive | unarchive | mark_read | mark_unread | ignore | link_contact {contactId} | mark_warm |
 * book_visit {date} | not_interested | stop_emails | add_note {text}
 * There is deliberately no action that allows emails again after an opt-out.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const action = String(b.action || '');
  const reply = await loadReply(user.id, id);
  if (!reply) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const now = new Date();
  const isDemo = reply.source === 'demo';

  const needContact = () => (reply.contact ? null : NextResponse.json({ error: 'Link this message to a contact first.' }, { status: 400 }));
  const logActivity = (contactId: string, type: string, description: string, extra: Record<string, unknown> = {}) =>
    prisma.contactActivity.create({ data: { contactId, type, description, metadata: { replyId: reply.id, source: 'inbox', ...extra } } });

  switch (action) {
    case 'archive':
      await prisma.outreachReply.update({ where: { id }, data: { archivedAt: now, readAt: reply.readAt ?? now } });
      return NextResponse.json({ ok: true });
    case 'unarchive':
      await prisma.outreachReply.update({ where: { id }, data: { archivedAt: null, ignoredAt: null } });
      return NextResponse.json({ ok: true });
    case 'mark_read':
      await prisma.outreachReply.update({ where: { id }, data: { readAt: reply.readAt ?? now } });
      return NextResponse.json({ ok: true });
    case 'mark_unread':
      await prisma.outreachReply.update({ where: { id }, data: { readAt: null } });
      return NextResponse.json({ ok: true });
    case 'ignore':
      await prisma.outreachReply.update({ where: { id }, data: { ignoredAt: now, readAt: reply.readAt ?? now } });
      return NextResponse.json({ ok: true });

    case 'link_contact': {
      const contactId = String(b.contactId || '');
      const contact = await prisma.referralContact.findFirst({ where: { id: contactId, userId: user.id }, select: { id: true, email: true, isSample: true, name: true } });
      if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
      const latest = reply.outreachEmailId
        ? null
        : await prisma.outreachEmail.findFirst({ where: { userId: user.id, contactId, status: { in: ['sent', 'delivered', 'opened', 'clicked', 'replied', 'test'] } }, orderBy: [{ isTest: 'asc' }, { sentAt: 'desc' }], select: { id: true } });
      const outreachEmailId = reply.outreachEmailId ?? latest?.id ?? null;
      await prisma.outreachReply.update({ where: { id }, data: { contactId, outreachEmailId, matchMethod: 'manual', trusted: true } });
      let savedEmail = false;
      if (!contact.email && reply.fromEmail) {
        await prisma.referralContact.update({ where: { id: contactId }, data: { email: reply.fromEmail } });
        savedEmail = true;
      }
      let movedToWarm = false;
      if (!isDemo && !contact.isSample && reply.intent !== 'auto_reply') {
        const res = await applyReplyToPipeline({ userId: user.id, replyId: id, contactId, outreachEmailId, snippet: reply.snippet, intent: reply.intent as ReplyIntent, fromEmail: reply.fromEmail });
        movedToWarm = res.movedToWarm;
      }
      return NextResponse.json({ ok: true, savedEmail, movedToWarm, contactName: contact.name });
    }

    case 'mark_warm': {
      const err = needContact(); if (err) return err;
      const c = reply.contact!;
      if (!EARLY.includes(c.stage)) return NextResponse.json({ ok: true, stage: c.stage });
      await prisma.referralContact.update({ where: { id: c.id }, data: { stage: 'warm', lastEngagedAt: now } });
      await logActivity(c.id, 'stage_change', `Moved from ${c.stage.replace('_', ' ')} to warm from the Inbox`);
      return NextResponse.json({ ok: true, stage: 'warm' });
    }

    case 'book_visit': {
      const err = needContact(); if (err) return err;
      const c = reply.contact!;
      const date = new Date(String(b.date || ''));
      if (Number.isNaN(date.getTime())) return NextResponse.json({ error: 'Pick a date for the visit.' }, { status: 400 });
      const label = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
      await prisma.referralContact.update({ where: { id: c.id }, data: { nextFollowUpAt: date, lastEngagedAt: now, ...(EARLY.includes(c.stage) ? { stage: 'warm' } : {}) } });
      await logActivity(c.id, 'coffee_meeting', `Visit planned for ${label}`, { planned: true, date: date.toISOString() });
      return NextResponse.json({ ok: true, stage: EARLY.includes(c.stage) ? 'warm' : c.stage, nextFollowUpAt: date });
    }

    case 'not_interested': {
      const err = needContact(); if (err) return err;
      const c = reply.contact!;
      await suppressAddresses(user.id, [reply.fromEmail, c.email], 'inbox_stop');
      await stopActiveRuns(c.id, 'not_interested').catch(() => 0);
      await prisma.referralContact.update({ where: { id: c.id }, data: { nextFollowUpAt: null } });
      await logActivity(c.id, 'note', 'Not interested right now (from their email reply). Emails to this address are paused.');
      await prisma.outreachReply.update({ where: { id }, data: { archivedAt: now, readAt: reply.readAt ?? now } });
      return NextResponse.json({ ok: true });
    }

    case 'stop_emails':
      await suppressAddresses(user.id, [reply.fromEmail, reply.contact?.email], 'inbox_stop');
      if (reply.contactId) await stopActiveRuns(reply.contactId, 'asked_to_stop').catch(() => 0);
      return NextResponse.json({ ok: true, suppressed: true });

    case 'add_note': {
      const err = needContact(); if (err) return err;
      const text = String(b.text || '').trim().slice(0, 2000);
      if (!text) return NextResponse.json({ error: 'Write a note first.' }, { status: 400 });
      await logActivity(reply.contact!.id, 'note', text);
      return NextResponse.json({ ok: true });
    }

    default:
      return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  }
}
