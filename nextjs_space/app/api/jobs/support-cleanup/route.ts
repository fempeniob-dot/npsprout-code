export const dynamic = 'force-dynamic';
export const maxDuration = 300;

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isJobAuthorized } from '@/lib/jobs/auth';
import { addSystemMessage, emailUnseenReplies, emailWaitingTooLong } from '@/lib/support/conversations';
import { processSource } from '@/lib/support/sources';

const IDLE_CLOSE_HOURS = 72;
const PURGE_DAYS = 180;
const RECRAWL_DAYS = 7;
const RECRAWLS_PER_RUN = 1;

/**
 * GET /api/jobs/support-cleanup — run daily (also safe hourly).
 * 1) emails members about replies they have not seen (5 min+), 2) emails the team about chats waiting 10 min+,
 * 3) auto-closes active chats idle for 72 h, 4) deletes message bodies of chats closed more than 180 days ago,
 * 5) re-crawls one knowledge-base website (weekly re-crawl switched on) that is due.
 */
export async function GET(req: Request) {
  if (!isJobAuthorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const dryRun = new URL(req.url).searchParams.get('dryRun') === '1';

  const idleCutoff = new Date(Date.now() - IDLE_CLOSE_HOURS * 3_600_000);
  const idle = await prisma.supportConversation.findMany({ where: { status: 'active', lastMessageAt: { lte: idleCutoff } }, select: { id: true }, take: 200 });
  const purgeCutoff = new Date(Date.now() - PURGE_DAYS * 86_400_000);
  const old = await prisma.supportConversation.findMany({ where: { status: 'closed', closedAt: { lte: purgeCutoff }, messages: { some: {} } }, select: { id: true }, take: 500 });

  const weekAgo = new Date(Date.now() - RECRAWL_DAYS * 86_400_000);
  const dueSites = await prisma.supportSource.findMany({
    where: {
      kind: 'web',
      autoRecrawl: true,
      AND: [
        { OR: [{ lastCrawledAt: null }, { lastCrawledAt: { lte: weekAgo } }] },
        // failed attempts wait 6 h before the next try
        { OR: [{ status: 'ready', error: null }, { updatedAt: { lte: new Date(Date.now() - 6 * 3_600_000) } }] },
      ],
    },
    select: { id: true, title: true },
    orderBy: { lastCrawledAt: { sort: 'asc', nulls: 'first' } },
    take: RECRAWLS_PER_RUN,
  });

  let repliesEmailed = 0;
  let waitingEmailed = 0;
  let purgedMessages = 0;
  const recrawled: { id: string; title: string; status: string }[] = [];
  if (!dryRun) {
    repliesEmailed = await emailUnseenReplies();
    waitingEmailed = await emailWaitingTooLong();
    for (const c of idle) {
      await prisma.supportConversation.update({ where: { id: c.id }, data: { status: 'closed', closedAt: new Date(), lastMessageAt: new Date() } });
      await addSystemMessage(c.id, 'This chat was closed after 3 days without a reply. Tap Talk to a human any time to start a new one.');
    }
    if (old.length) {
      const r = await prisma.supportMessage.deleteMany({ where: { conversationId: { in: old.map((o) => o.id) } } });
      purgedMessages = r.count;
    }
    await prisma.supportPresence.deleteMany({ where: { lastSeenAt: { lte: new Date(Date.now() - 30 * 86_400_000) } } });
    for (const s of dueSites) {
      await processSource(s.id);
      const after = await prisma.supportSource.findUnique({ where: { id: s.id }, select: { status: true } });
      recrawled.push({ id: s.id, title: s.title, status: after?.status ?? 'missing' });
    }
  }
  return NextResponse.json({ ok: true, dryRun, repliesEmailed, waitingEmailed, autoClosed: idle.length, purgedConversations: old.length, purgedMessages, recrawlDue: dueSites.length, recrawled });
}
