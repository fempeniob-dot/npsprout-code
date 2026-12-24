export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { MESSAGE_SELECT, agentTypingIn, autoAssignConversation, serializeMessage } from '@/lib/support/conversations';
import { getSupportSettings, isWithinOfficeHours } from '@/lib/support/settings';
import { allowMessage, cleanBody, MEMBER_MESSAGE_MAX, subjectFrom } from '@/lib/support/shared';
import { teamName } from '@/lib/listings/auto-assign';

const CONVO_SELECT = {
  id: true,
  status: true,
  subject: true,
  createdAt: true,
  claimedAt: true,
  closedAt: true,
  rating: true,
  lastMessageAt: true,
  lastReadByUserAt: true,
  assignee: { select: { name: true, firstName: true, lastName: true, email: true } },
} as const;

async function currentConversation(userId: string) {
  // The open one, or the most recently closed one (so the rating prompt still shows).
  const open = await prisma.supportConversation.findFirst({ where: { userId, status: { in: ['waiting', 'active'] } }, select: CONVO_SELECT, orderBy: { createdAt: 'desc' } });
  if (open) return open;
  return prisma.supportConversation.findFirst({ where: { userId, status: 'closed' }, select: CONVO_SELECT, orderBy: { closedAt: 'desc' } });
}

function serializeConversation(c: NonNullable<Awaited<ReturnType<typeof currentConversation>>>) {
  return {
    id: c.id,
    status: c.status as 'waiting' | 'active' | 'closed',
    subject: c.subject,
    createdAt: c.createdAt.toISOString(),
    claimedAt: c.claimedAt?.toISOString() ?? null,
    closedAt: c.closedAt?.toISOString() ?? null,
    rating: c.rating,
    agentName: c.assignee ? teamName(c.assignee) : null,
  };
}

/** Earlier (closed) conversations with their messages, oldest first — the member's chat history. */
async function conversationHistory(userId: string, excludeId: string | null) {
  const past = await prisma.supportConversation.findMany({
    where: { userId, status: 'closed', ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { id: true, subject: true, createdAt: true, closedAt: true, assignee: { select: { name: true, firstName: true, lastName: true, email: true } } },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });
  if (!past.length) return [];
  const rows = await prisma.supportMessage.findMany({
    where: { conversationId: { in: past.map((p) => p.id) }, isInternalNote: false },
    select: { ...MESSAGE_SELECT, conversationId: true },
    orderBy: { createdAt: 'asc' },
    take: 500,
  });
  return past.reverse().map((p) => ({
    id: p.id,
    subject: p.subject,
    createdAt: p.createdAt.toISOString(),
    closedAt: p.closedAt?.toISOString() ?? null,
    agentName: p.assignee ? teamName(p.assignee) : null,
    messages: rows.filter((r) => r.conversationId === p.id).map(serializeMessage),
  }));
}

/** GET /api/support/me?after=<messageId>&history=1 — the member's conversation, polled every 4s while open. Marks as read. */
export async function GET(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  const url = new URL(req.url);
  const after = url.searchParams.get('after');
  const withHistory = url.searchParams.get('history') === '1';
  const c = await currentConversation(userId);
  if (!c) return NextResponse.json({ conversation: null, messages: [], typing: null, ...(withHistory ? { history: await conversationHistory(userId, null) } : {}) });

  let afterDate: Date | undefined;
  if (after) {
    const m = await prisma.supportMessage.findFirst({ where: { id: after, conversationId: c.id }, select: { createdAt: true } });
    afterDate = m?.createdAt;
  }
  const rows = await prisma.supportMessage.findMany({
    where: { conversationId: c.id, isInternalNote: false, ...(afterDate ? { createdAt: { gt: afterDate } } : {}) },
    select: MESSAGE_SELECT,
    orderBy: { createdAt: 'asc' },
    take: 200,
  });
  const typing = c.status === 'active' ? await agentTypingIn(c.id) : null;
  if (c.status !== 'closed' || !c.lastReadByUserAt || c.lastReadByUserAt < c.lastMessageAt) {
    await prisma.supportConversation.update({ where: { id: c.id }, data: { lastReadByUserAt: new Date() } });
  }
  return NextResponse.json({
    conversation: serializeConversation(c),
    messages: rows.map(serializeMessage),
    typing,
    ...(withHistory ? { history: await conversationHistory(userId, c.id) } : {}),
  });
}

/** POST /api/support/me — start | message | typing | rate | reopen */
export async function POST(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const action = String(body?.action ?? '');

  if (action === 'typing') {
    const open = await prisma.supportConversation.findFirst({ where: { userId, status: { in: ['waiting', 'active'] } }, select: { id: true } });
    if (open) await prisma.supportConversation.update({ where: { id: open.id }, data: { memberTypingAt: new Date() } });
    return NextResponse.json({ ok: true });
  }

  if (action === 'start') {
    const text = cleanBody(body?.body, MEMBER_MESSAGE_MAX);
    if (!text) return NextResponse.json({ error: 'Tell us what you are stuck on first' }, { status: 400 });
    if (!allowMessage(userId)) return NextResponse.json({ error: 'Slow down a little — try again in a minute' }, { status: 429 });
    const existing = await prisma.supportConversation.findFirst({ where: { userId, status: { in: ['waiting', 'active'] } }, select: { id: true } });
    if (existing) {
      await prisma.supportMessage.create({ data: { conversationId: existing.id, senderId: userId, senderType: 'member', body: text } });
      await prisma.supportConversation.update({ where: { id: existing.id }, data: { lastMessageAt: new Date(), memberTypingAt: null } });
      return NextResponse.json({ ok: true, conversationId: existing.id, resumed: true });
    }
    const transcript = Array.isArray(body?.avaTranscript)
      ? body.avaTranscript
          .filter((t: { role?: string; content?: string }) => (t?.role === 'user' || t?.role === 'assistant') && typeof t?.content === 'string')
          .slice(-6)
          .map((t: { role: string; content: string }) => ({ role: t.role, content: t.content.slice(0, 1500) }))
      : [];
    const pageUrl = typeof body?.pageUrl === 'string' ? body.pageUrl.slice(0, 300) : null;
    const settings = await getSupportSettings();
    const within = isWithinOfficeHours(settings.officeHours);
    const c = await prisma.supportConversation.create({
      data: { userId, status: 'waiting', subject: subjectFrom(text), pageUrl, avaTranscript: transcript, lastReadByUserAt: new Date() },
      select: { id: true },
    });
    await prisma.supportMessage.create({ data: { conversationId: c.id, senderId: userId, senderType: 'member', body: text } });
    await prisma.supportMessage.create({
      data: {
        conversationId: c.id,
        senderType: 'system',
        body: within
          ? `Thanks! A teammate will be with you shortly — we usually reply within ${settings.slaMinutes} minutes during office hours.`
          : settings.awayMessage,
      },
    });
    // Link recent Ava turns to this conversation for the quality view.
    await prisma.supportAiTurn.updateMany({ where: { userId, conversationId: null, createdAt: { gte: new Date(Date.now() - 60 * 60_000) } }, data: { conversationId: c.id } });
    // Auto-delegate to a support rep so the chat never sits unowned.
    let assignedTo: string | null = null;
    if (settings.autoAssign) {
      try {
        assignedTo = (await autoAssignConversation(c.id))?.name ?? null;
      } catch (e) {
        console.error('[support] auto-assign failed', e);
      }
    }
    return NextResponse.json({ ok: true, conversationId: c.id, assignedTo });
  }

  if (action === 'message') {
    const text = cleanBody(body?.body, MEMBER_MESSAGE_MAX);
    if (!text) return NextResponse.json({ error: 'Type a message first' }, { status: 400 });
    if (!allowMessage(userId)) return NextResponse.json({ error: 'Slow down a little — try again in a minute' }, { status: 429 });
    const open = await prisma.supportConversation.findFirst({ where: { userId, status: { in: ['waiting', 'active'] } }, select: { id: true } });
    if (!open) return NextResponse.json({ error: 'This conversation is closed. Start a new one.', closed: true }, { status: 409 });
    const m = await prisma.supportMessage.create({ data: { conversationId: open.id, senderId: userId, senderType: 'member', body: text }, select: MESSAGE_SELECT });
    await prisma.supportConversation.update({ where: { id: open.id }, data: { lastMessageAt: new Date(), memberTypingAt: null, lastReadByUserAt: new Date() } });
    return NextResponse.json({ ok: true, message: serializeMessage(m) });
  }

  if (action === 'rate') {
    const rating = Number(body?.rating);
    if (!(rating >= 1 && rating <= 5)) return NextResponse.json({ error: 'Pick 1 to 5 stars' }, { status: 400 });
    const last = await prisma.supportConversation.findFirst({ where: { userId, status: 'closed' }, orderBy: { closedAt: 'desc' }, select: { id: true } });
    if (!last) return NextResponse.json({ error: 'Nothing to rate yet' }, { status: 404 });
    await prisma.supportConversation.update({ where: { id: last.id }, data: { rating: Math.round(rating), ratingNote: cleanBody(body?.note, 500) || null } });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
