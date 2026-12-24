export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { requireSender } from '@/lib/outreach/session';
import { ensureOutreachMailbox, inboundMailLive } from '@/lib/outreach/reply-address';
import { asInboxFilter, inboxCounts, inboxWhere } from '@/lib/outreach/inbox-query';
import { auth } from '@/auth';
import { freeUserPreviewActive } from '@/lib/preview-actor';

/**
 * GET /api/outreach/inbox?filter=unread|all|needs_reply|archived&q=&before=
 * Replies to the member's outreach, newest first, plus counts and the member's reply address.
 */
export async function GET(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const sp = new URL(req.url).searchParams;
  const filter = asInboxFilter(sp.get('filter'));
  const q = (sp.get('q') || '').trim().slice(0, 100);
  const before = sp.get('before');
  const limit = 50;

  const where: Prisma.OutreachReplyWhereInput = { AND: [inboxWhere(user.id, filter)] };
  const and = where.AND as Prisma.OutreachReplyWhereInput[];
  if (q) {
    and.push({
      OR: [
        { fromEmail: { contains: q.toLowerCase() } },
        { fromName: { contains: q, mode: 'insensitive' } },
        { subject: { contains: q, mode: 'insensitive' } },
        { snippet: { contains: q, mode: 'insensitive' } },
        { contact: { name: { contains: q, mode: 'insensitive' } } },
        { contact: { practiceName: { contains: q, mode: 'insensitive' } } },
      ],
    });
  }
  const beforeDate = before ? new Date(before) : null;
  if (beforeDate && !Number.isNaN(beforeDate.getTime())) and.push({ receivedAt: { lt: beforeDate } });

  const preview = freeUserPreviewActive(await auth());
  const [rows, counts, box, live, hasSent, provisioned] = await Promise.all([
    preview ? Promise.resolve([] as any[]) : prisma.outreachReply.findMany({
      where,
      orderBy: { receivedAt: 'desc' },
      take: limit + 1,
      select: {
        id: true, fromEmail: true, fromName: true, subject: true, snippet: true, receivedAt: true, readAt: true, archivedAt: true, ignoredAt: true,
        repliedBackAt: true, intent: true, trusted: true, matchMethod: true, source: true, contactId: true,
        contact: { select: { id: true, name: true, practiceName: true, stage: true } },
      },
    }),
    preview ? Promise.resolve({ unread: 0, all: 0, needs_reply: 0, archived: 0 }) : inboxCounts(user.id),
    ensureOutreachMailbox(user.id),
    inboundMailLive(),
    preview ? Promise.resolve(0) : prisma.outreachEmail.count({ where: { userId: user.id, contactId: { not: null }, status: { in: ['sent', 'delivered', 'opened', 'clicked', 'replied', 'test'] } } }),
    preview ? Promise.resolve(null) : prisma.outreachProvisionedMailbox.findUnique({ where: { userId: user.id }, include: { domain: true } }),
  ]);

  // When the member has an active provisioned mailbox on an active domain, show
  // that real address instead of the legacy reply address. Inbound is "live"
  // for them once the domain's receiving is enabled and its inbound route has
  // been proven by a real delivery test.
  const v2Active = !!(provisioned && provisioned.status === 'active' && provisioned.emailAddress && provisioned.domain && provisioned.domain.status === 'active');
  const v2Live = v2Active && !!provisioned!.domain!.receivingEnabled && !!provisioned!.domain!.inboundRouteVerified;
  const mailboxAddress = v2Active ? provisioned!.emailAddress! : box.address;
  const mailboxLive = v2Active ? v2Live : live;

  return NextResponse.json({
    replies: rows.slice(0, limit),
    hasMore: rows.length > limit,
    counts,
    mailbox: {
      address: mailboxAddress,
      forwardCopy: box.forwardCopy,
      copiesTo: user.outreachPreference?.replyToEmail || user.email,
      live: mailboxLive,
      provisioned: v2Active,
    },
    hasSent: hasSent > 0,
  });
}

/** PATCH /api/outreach/inbox { forwardCopy } — Settings → "Send replies to my own email too". */
export async function PATCH(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const b = await req.json().catch(() => ({}));
  if (typeof b.forwardCopy !== 'boolean') return NextResponse.json({ error: 'forwardCopy must be true or false' }, { status: 400 });
  const box = await ensureOutreachMailbox(user.id);
  const updated = await prisma.outreachMailbox.update({ where: { id: box.id }, data: { forwardCopy: b.forwardCopy } });
  return NextResponse.json({ forwardCopy: updated.forwardCopy });
}
