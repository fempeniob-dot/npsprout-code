import { prisma } from '@/lib/db';

/**
 * IN-06: who is replying on a thread.
 *  - 'ai'         the AI assistant replies automatically
 *  - 'handed_off' the AI stopped itself (unsure / crisis) and is waiting for staff
 *  - 'staff'      a person has the thread; the AI must stay silent until returned
 *
 * `aiMayReply` is the single gate the AI reply loop (AG-04) must call right before sending anything —
 * it re-reads the row so a take-over that happened a moment ago always wins.
 */
export type HandlingMode = 'staff' | 'ai' | 'handed_off';

export async function aiMayReply(conversationId: string): Promise<boolean> {
  const c = await prisma.msgConversation.findUnique({ where: { id: conversationId }, select: { handling: true, status: true } });
  return !!c && c.status === 'open' && c.handling === 'ai';
}

/** Staff take over (→ 'staff') or return the thread to the AI (→ 'ai'). Appends a system line the inbox shows. */
export async function setHandling(userId: string, threadId: string, mode: 'staff' | 'ai', staffName?: string | null) {
  const c = await prisma.msgConversation.findFirst({ where: { id: threadId, userId }, select: { id: true, handling: true, status: true } });
  if (!c) return { ok: false as const, error: 'Thread not found.' };
  if (c.handling === mode) return { ok: true as const, changed: false };
  if (mode === 'ai' && c.status === 'closed') return { ok: false as const, error: 'Reopen the conversation before returning it to the AI.' };
  const who = staffName?.trim() || 'Staff';
  const line = mode === 'staff' ? `${who} took over${c.handling === 'ai' ? ' from the AI assistant' : ''}.` : `${who} returned the conversation to the AI assistant.`;
  await prisma.$transaction([
    prisma.msgConversation.update({ where: { id: c.id }, data: { handling: mode } }),
    prisma.msgMessage.create({
      data: { conversationId: c.id, direction: 'outbound', kind: 'system', body: line, authorType: 'system', authorName: who, deliveryStatus: 'received' },
    }),
  ]);
  return { ok: true as const, changed: true };
}
