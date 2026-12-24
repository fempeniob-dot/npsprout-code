import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { bad } from '@/lib/brand-voice/admin';
import { messageWindow } from '@/lib/brand-voice/meta';
import type { ChannelKind } from '@/lib/brand-voice/playbook';
import { approveDraft, discardDraft, pauseBot, resolveConversation, resumeBot, sendManualReply } from '@/lib/brand-voice/pipeline';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Ctx = { params: Promise<{ conversationId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { conversationId } = await params;
  const conversation = await prisma.brandVoiceConversation.findUnique({
    where: { id: conversationId },
    include: {
      channel: { select: { id: true, kind: true, name: true, humanAgentTag: true, status: true } },
      messages: { orderBy: { createdAt: 'asc' }, take: 300 },
    },
  });
  if (!conversation) return bad('Conversation not found', 404);
  const kind = conversation.channel.kind as ChannelKind;
  const args = { kind, lastIncomingAt: conversation.lastIncomingAt, humanAgentTag: conversation.channel.humanAgentTag };
  const events = await prisma.brandVoiceEvent.findMany({ where: { conversationId }, orderBy: { createdAt: 'desc' }, take: 30 });
  return NextResponse.json({
    conversation,
    events,
    window: { bot: messageWindow({ ...args, actor: 'bot' }), admin: messageWindow({ ...args, actor: 'admin' }) },
  });
}

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('approve'), messageId: z.string().min(1), content: z.string().max(4000).optional() }),
  z.object({ action: z.literal('discard'), messageId: z.string().min(1) }),
  z.object({ action: z.literal('reply'), text: z.string().trim().min(1, 'Write a reply first').max(4000) }),
  z.object({ action: z.literal('resume') }),
  z.object({ action: z.literal('pause') }),
  z.object({ action: z.literal('resolve') }),
]);

export async function POST(req: Request, { params }: Ctx) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { conversationId } = await params;
  const parsed = actionSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || 'Invalid input');
  const input = parsed.data;
  const conversation = await prisma.brandVoiceConversation.findUnique({ where: { id: conversationId }, select: { id: true } });
  if (!conversation) return bad('Conversation not found', 404);

  if (input.action === 'approve' || input.action === 'discard') {
    const message = await prisma.brandVoiceMessage.findUnique({ where: { id: input.messageId }, select: { conversationId: true } });
    if (!message || message.conversationId !== conversationId) return bad('Message not found', 404);
    if (input.action === 'discard') {
      return (await discardDraft(input.messageId)) ? NextResponse.json({ ok: true }) : bad('Only drafts can be discarded.', 409);
    }
    const res = await approveDraft(input.messageId, input.content);
    return res.ok ? NextResponse.json(res) : bad(res.error, 422);
  }
  if (input.action === 'reply') {
    const res = await sendManualReply(conversationId, input.text);
    return res.ok ? NextResponse.json(res) : NextResponse.json({ error: res.error, messageId: res.messageId }, { status: 422 });
  }
  const fn = input.action === 'resume' ? resumeBot : input.action === 'pause' ? pauseBot : resolveConversation;
  return (await fn(conversationId)) ? NextResponse.json({ ok: true }) : bad('Conversation not found', 404);
}
