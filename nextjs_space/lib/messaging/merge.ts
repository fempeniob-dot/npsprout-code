import { prisma } from '@/lib/db';
import { Prisma } from '@prisma/client';

/**
 * IN-03 — merge two threads of the same person (e.g. their SMS thread and their WhatsApp thread)
 * into one. Messages keep their own channel so the 24-hour rule and the reply channel stay correct;
 * the secondary contact handle is pointed at the primary so future inbound messages land in the
 * merged thread. Idempotent: merging an already-merged pair is a no-op.
 */
export async function mergeThreads(userId: string, keepId: string, otherId: string) {
  if (keepId === otherId) return { ok: false as const, error: 'Pick a different thread to merge.' };
  const [keep, other] = await Promise.all([
    prisma.msgConversation.findFirst({ where: { id: keepId, userId }, include: { contact: true } }),
    prisma.msgConversation.findFirst({ where: { id: otherId, userId }, include: { contact: true } }),
  ]);
  if (!keep || !other) return { ok: false as const, error: 'Thread not found.' };

  const channelsOf = (c: { channel: string; channels: string[] }) => (c.channels.length ? c.channels : [c.channel]);
  const channels = Array.from(new Set([...channelsOf(keep), ...channelsOf(other)]));
  const tags = Array.from(new Set([...keep.tags, ...other.tags]));
  const missedCallAt = [keep.missedCallAt, other.missedCallAt].filter((d): d is Date => !!d).sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
  const textBackAt = [keep.textBackAt, other.textBackAt].filter((d): d is Date => !!d).sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
  const newest = keep.lastMessageAt >= other.lastMessageAt ? keep : other;
  const sameContact = keep.contactId === other.contactId;

  // Reply channel follows the most recent inbound message across both threads.
  const lastInbound = await prisma.msgMessage.findFirst({
    where: { conversationId: { in: [keep.id, other.id] }, direction: 'inbound' },
    orderBy: { createdAt: 'desc' },
    include: { conversation: { select: { channel: true } } },
  });
  const replyChannel = lastInbound ? lastInbound.channel ?? lastInbound.conversation.channel : keep.channel;
  const channelAccountId = (replyChannel === keep.channel ? keep.channelAccountId : other.channelAccountId) ?? keep.channelAccountId ?? other.channelAccountId;
  const crisisAt = [keep.crisisAt, other.crisisAt].filter((d): d is Date => !!d).sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
  // A website visitor has no number. The number then moves over, so texts can still be answered; it is unique per practice, so it leaves the other contact first.
  const movePhone = !sameContact && !keep.contact.phone && !!other.contact.phone;
  const handle = other.contact.phone !== keep.contact.phone && other.contact.phone ? other.contact.phone : other.contact.email !== keep.contact.email ? other.contact.email : null;

  const ops: Prisma.PrismaPromise<unknown>[] = [
    // Stamp channels before moving so nothing loses its origin.
    prisma.msgMessage.updateMany({ where: { conversationId: other.id, channel: null }, data: { channel: other.channel } }),
    prisma.msgMessage.updateMany({ where: { conversationId: keep.id, channel: null }, data: { channel: keep.channel } }),
    prisma.msgMessage.updateMany({ where: { conversationId: other.id }, data: { conversationId: keep.id } }),
    prisma.msgCall.updateMany({ where: { conversationId: other.id }, data: { conversationId: keep.id, contactId: keep.contactId } }),
    prisma.msgBooking.updateMany({ where: { conversationId: other.id }, data: { conversationId: keep.id, contactId: keep.contactId } }),
    prisma.msgNote.updateMany({ where: { conversationId: other.id }, data: { conversationId: keep.id } }),
  ];
  if (!sameContact) {
    ops.push(
      prisma.msgCall.updateMany({ where: { contactId: other.contactId }, data: { contactId: keep.contactId } }),
      prisma.msgConversation.updateMany({ where: { contactId: other.contactId, id: { not: other.id } }, data: { contactId: keep.contactId } }),
      prisma.msgConsentEvent.updateMany({ where: { contactId: other.contactId }, data: { contactId: keep.contactId } }),
      prisma.msgBooking.updateMany({ where: { contactId: other.contactId }, data: { contactId: keep.contactId } }),
      prisma.msgContact.update({ where: { id: other.contactId }, data: { mergedIntoId: keep.contactId, ...(movePhone ? { phone: null } : {}) } }),
      prisma.msgContact.update({
        where: { id: keep.contactId },
        data: {
          name: keep.contact.name ?? other.contact.name ?? undefined,
          leadSource: keep.contact.leadSource ?? other.contact.leadSource ?? undefined,
          ...(movePhone ? { phone: other.contact.phone } : {}),
          email: keep.contact.email ?? other.contact.email ?? undefined,
          // Consent: an opt-out on either handle wins; otherwise an opt-in carries over.
          ...(other.contact.smsConsent === 'opted_out' || keep.contact.smsConsent === 'opted_out'
            ? { smsConsent: 'opted_out', smsConsentAt: other.contact.smsConsent === 'opted_out' ? other.contact.smsConsentAt : keep.contact.smsConsentAt }
            : keep.contact.smsConsent === 'unknown' && other.contact.smsConsent === 'opted_in'
              ? { smsConsent: 'opted_in', smsConsentAt: other.contact.smsConsentAt }
              : {}),
          status: keep.contact.status === 'new' && other.contact.status !== 'new' ? other.contact.status : undefined,
        },
      }),
    );
  }
  ops.push(
    prisma.msgConversation.update({
      where: { id: keep.id },
      data: {
        channel: replyChannel,
        channels,
        channelAccountId,
        tags,
        crisisAt,
        missedCallAt,
        textBackAt,
        status: keep.status === 'open' || other.status === 'open' ? 'open' : 'closed',
        handling: keep.handling === 'staff' && other.handling !== 'staff' ? other.handling : keep.handling,
        assignedToId: keep.assignedToId ?? other.assignedToId,
        lastMessageAt: newest.lastMessageAt,
        lastPreview: newest.lastPreview,
        unreadCount: keep.unreadCount + other.unreadCount,
      },
    }),
    prisma.msgMessage.create({
      data: {
        conversationId: keep.id,
        direction: 'outbound',
        kind: 'system',
        body: `Merged the ${channelLabel(other.channel)} thread${handle ? ` (${handle})` : ''} into this conversation.`,
        authorType: 'system',
        deliveryStatus: 'received',
      },
    }),
    prisma.msgConversation.delete({ where: { id: other.id } }),
  );
  await prisma.$transaction(ops);
  return { ok: true as const, id: keep.id };
}

/** Other open or closed threads this one could be merged with (same practice), newest first. */
export async function mergeCandidates(userId: string, id: string, q = '') {
  const query = q.trim();
  const rows = await prisma.msgConversation.findMany({
    where: {
      userId,
      id: { not: id },
      ...(query
        ? { OR: [{ contact: { name: { contains: query, mode: 'insensitive' } } }, { contact: { phone: { contains: query.replace(/\D/g, '') || query } } }, { contact: { email: { contains: query, mode: 'insensitive' } } }] }
        : {}),
    },
    orderBy: { lastMessageAt: 'desc' },
    take: 30,
    select: { id: true, channel: true, channels: true, status: true, lastMessageAt: true, lastPreview: true, contact: { select: { name: true, phone: true, email: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    channel: r.channel,
    channels: r.channels.length ? r.channels : [r.channel],
    status: r.status,
    lastMessageAt: r.lastMessageAt.toISOString(),
    lastPreview: r.lastPreview,
    contact: r.contact,
  }));
}

export function channelLabel(channel: string) {
  return { sms: 'SMS', ig: 'Instagram', wa: 'WhatsApp', fb: 'Messenger', web: 'website chat' }[channel] ?? channel;
}
