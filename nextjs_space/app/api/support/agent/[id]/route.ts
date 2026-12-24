export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSupportAgent } from '@/lib/support/require-agent';
import { MESSAGE_SELECT, addSystemMessage, serializeMessage } from '@/lib/support/conversations';
import { LIST_SELECT, serializeListRow } from '@/lib/support/agent-query';
import { AGENT_MESSAGE_MAX, allowMessage, cleanBody } from '@/lib/support/shared';
import { teamName } from '@/lib/listings/auto-assign';
import { logAdminAction } from '@/lib/admin/audit';
import { draftAgentReply } from '@/lib/support/draft';

type Ctx = { params: Promise<{ id: string }> };

async function load(id: string) {
  return prisma.supportConversation.findUnique({ where: { id }, select: { ...LIST_SELECT, avaTranscript: true, ratingNote: true, closedById: true } });
}

function canTouch(c: { assigneeId: string | null; status: string }, me: { id: string; isAdmin: boolean }) {
  return me.isAdmin || c.assigneeId === me.id || c.status === 'waiting';
}

/** GET /api/support/agent/[id]?after=<messageId> — full conversation for the reader. Marks as read by agent. */
export async function GET(req: Request, { params }: Ctx) {
  const { me, response } = await requireSupportAgent();
  if (!me) return response;
  const { id } = await params;
  const c = await load(id);
  if (!c) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  const after = new URL(req.url).searchParams.get('after');
  let afterDate: Date | undefined;
  if (after) {
    const m = await prisma.supportMessage.findFirst({ where: { id: after, conversationId: id }, select: { createdAt: true } });
    afterDate = m?.createdAt;
  }
  const rows = await prisma.supportMessage.findMany({ where: { conversationId: id, ...(afterDate ? { createdAt: { gt: afterDate } } : {}) }, select: MESSAGE_SELECT, orderBy: { createdAt: 'asc' }, take: 300 });
  if (c.assigneeId === me.id || me.isAdmin) {
    await prisma.supportConversation.update({ where: { id }, data: { lastReadByAgentAt: new Date() } });
  }
  return NextResponse.json({
    conversation: { ...serializeListRow(c), avaTranscript: (c.avaTranscript as { role: string; content: string }[] | null) ?? [], ratingNote: c.ratingNote },
    messages: rows.map(serializeMessage),
    canReply: c.status === 'active' && (c.assigneeId === me.id || me.isAdmin),
  });
}

/** POST /api/support/agent/[id] — claim | message | note | typing | handoff | close | reopen | draft */
export async function POST(req: Request, { params }: Ctx) {
  const { me, response } = await requireSupportAgent();
  if (!me) return response;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const action = String(body?.action ?? '');
  const c = await load(id);
  if (!c) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  const memberName = teamName(c.user);

  if (action === 'claim') {
    if (c.status === 'closed') return NextResponse.json({ error: 'This conversation is closed' }, { status: 409 });
    if (c.status === 'active' && c.assigneeId && c.assigneeId !== me.id) {
      return NextResponse.json({ error: `Already taken by ${c.assignee ? teamName(c.assignee) : 'a teammate'}` }, { status: 409 });
    }
    const updated = await prisma.supportConversation.updateMany({
      where: { id, OR: [{ status: 'waiting' }, { assigneeId: me.id }] },
      data: { status: 'active', assigneeId: me.id, claimedAt: c.claimedAt ?? new Date(), lastReadByAgentAt: new Date() },
    });
    if (!updated.count) {
      const now = await load(id);
      return NextResponse.json({ error: `Already taken by ${now?.assignee ? teamName(now.assignee) : 'a teammate'}` }, { status: 409 });
    }
    if (c.status === 'waiting') await addSystemMessage(id, `${me.name} joined the chat.`);
    return NextResponse.json({ ok: true });
  }

  if (action === 'typing') {
    await prisma.supportPresence.upsert({
      where: { userId: me.id },
      create: { userId: me.id, lastSeenAt: new Date(), typingInConversationId: id, typingAt: new Date() },
      update: { lastSeenAt: new Date(), typingInConversationId: id, typingAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  }

  if (action === 'draft') {
    if (!canTouch(c, me)) return NextResponse.json({ error: 'This conversation belongs to another teammate' }, { status: 403 });
    if (!allowMessage(`draft:${me.id}`, 20)) return NextResponse.json({ error: 'Too many drafts — try again in a minute' }, { status: 429 });
    try {
      const result = await draftAgentReply(id, me.name);
      return NextResponse.json(result);
    } catch (e: any) {
      return NextResponse.json({ error: e?.message === 'Nothing to reply to yet' ? e.message : 'Could not write a draft right now' }, { status: e?.message === 'Nothing to reply to yet' ? 400 : 502 });
    }
  }

  if (action === 'message' || action === 'note') {
    const text = cleanBody(body?.body, AGENT_MESSAGE_MAX);
    if (!text) return NextResponse.json({ error: 'Type something first' }, { status: 400 });
    if (!allowMessage(`agent:${me.id}`, 60)) return NextResponse.json({ error: 'Too fast — try again in a minute' }, { status: 429 });
    if (!canTouch(c, me)) return NextResponse.json({ error: 'This conversation belongs to another teammate' }, { status: 403 });
    const isNote = action === 'note';
    if (!isNote && c.status === 'closed') return NextResponse.json({ error: 'Reopen the conversation to reply', closed: true }, { status: 409 });
    // Replying to a waiting conversation claims it in the same click (fewer clicks).
    if (!isNote && c.status === 'waiting') {
      const claimed = await prisma.supportConversation.updateMany({ where: { id, status: 'waiting' }, data: { status: 'active', assigneeId: me.id, claimedAt: new Date() } });
      if (!claimed.count) return NextResponse.json({ error: 'A teammate just took this one' }, { status: 409 });
      await addSystemMessage(id, `${me.name} joined the chat.`);
    }
    const m = await prisma.supportMessage.create({ data: { conversationId: id, senderId: me.id, senderType: 'agent', body: text, isInternalNote: isNote }, select: MESSAGE_SELECT });
    await prisma.supportConversation.update({
      where: { id },
      data: isNote
        ? { lastReadByAgentAt: new Date() }
        : { lastMessageAt: new Date(), lastReadByAgentAt: new Date(), firstReplyAt: c.firstReplyAt ?? new Date() },
    });
    await prisma.supportPresence.updateMany({ where: { userId: me.id }, data: { typingInConversationId: null, typingAt: null } });
    return NextResponse.json({ ok: true, message: serializeMessage(m) });
  }

  if (action === 'handoff') {
    if (!canTouch(c, me)) return NextResponse.json({ error: 'This conversation belongs to another teammate' }, { status: 403 });
    const toId = String(body?.toAgentId ?? '');
    const to = await prisma.user.findFirst({ where: { id: toId, OR: [{ role: 'admin' }, { role: 'fulfillment', supportAgent: true }] }, select: { id: true, name: true, firstName: true, lastName: true, email: true } });
    if (!to) return NextResponse.json({ error: 'Pick a teammate with support switched on' }, { status: 400 });
    await prisma.supportConversation.update({ where: { id }, data: { assigneeId: to.id, status: 'active', claimedAt: c.claimedAt ?? new Date(), lastReadByAgentAt: null } });
    await addSystemMessage(id, `${teamName(to)} is now helping you.`);
    const note = cleanBody(body?.note, 500);
    if (note) await prisma.supportMessage.create({ data: { conversationId: id, senderId: me.id, senderType: 'agent', body: `Handed off to ${teamName(to)}: ${note}`, isInternalNote: true } });
    return NextResponse.json({ ok: true });
  }

  if (action === 'close') {
    if (!canTouch(c, me)) return NextResponse.json({ error: 'This conversation belongs to another teammate' }, { status: 403 });
    if (c.status === 'closed') return NextResponse.json({ ok: true });
    await prisma.supportConversation.update({ where: { id }, data: { status: 'closed', closedAt: new Date(), closedById: me.id, assigneeId: c.assigneeId ?? me.id, lastMessageAt: new Date() } });
    await addSystemMessage(id, `${me.name} closed this chat. Tap Talk to a human any time to start a new one.`);
    // Optional: turn into a draft article for the admin to review.
    const draft = body?.article;
    let articleId: string | null = null;
    if (draft && typeof draft === 'object') {
      const title = cleanBody(draft.title, 120) || c.subject.slice(0, 120);
      const text = cleanBody(draft.body, 3000);
      if (title && text) {
        const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'article';
        let slug = base;
        for (let i = 2; await prisma.supportArticle.findUnique({ where: { slug }, select: { id: true } }); i += 1) slug = `${base}-${i}`;
        const a = await prisma.supportArticle.create({
          data: { slug, title, body: text, category: typeof draft.category === 'string' ? draft.category : 'troubleshooting', keywords: c.subject.toLowerCase().split(/\W+/).filter((w: string) => w.length > 3).slice(0, 8), published: false, source: 'generated' },
          select: { id: true },
        });
        articleId = a.id;
      }
    }
    if (me.isAdmin) await logAdminAction({ id: me.id, email: me.email, name: me.name }, { action: 'support.close', targetType: 'support_conversation', targetId: id, summary: `closed support chat with ${memberName}` });
    return NextResponse.json({ ok: true, articleId });
  }

  if (action === 'reopen') {
    if (c.status !== 'closed') return NextResponse.json({ ok: true });
    const other = await prisma.supportConversation.findFirst({ where: { userId: c.user.id, status: { in: ['waiting', 'active'] } }, select: { id: true } });
    if (other) return NextResponse.json({ error: 'This member already has an open conversation' }, { status: 409 });
    await prisma.supportConversation.update({ where: { id }, data: { status: 'active', assigneeId: me.id, closedAt: null, closedById: null, lastMessageAt: new Date() } });
    await addSystemMessage(id, `${me.name} reopened this chat.`);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
