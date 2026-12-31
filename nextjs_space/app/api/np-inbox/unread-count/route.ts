export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { getNpMailbox } from '@/lib/np-inbox/mailbox';
import { newInquiryCount } from '@/lib/np-inbox/inquiries';
import { formatPhone } from '@/lib/messaging/twilio';

// GET /api/np-inbox/unread-count — powers the in-app notification bell.
// Returns unread email count, new-inquiry count, and a few recent items to
// preview in the dropdown. Each item deep-links into the NP Inbox.
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ emails: 0, inquiries: 0, total: 0, recent: [] });

  const mailbox = await getNpMailbox(userId);
  const [emails, inquiries, recentEmails, recentInquiries, texts, recentTexts] = await Promise.all([
    mailbox
      ? prisma.mailgunInboundMessage.count({ where: { outreachMailboxId: mailbox.id, npReadAt: null, npArchivedAt: null } })
      : Promise.resolve(0),
    newInquiryCount(userId),
    mailbox
      ? prisma.mailgunInboundMessage.findMany({
          where: { outreachMailboxId: mailbox.id, npReadAt: null, npArchivedAt: null },
          orderBy: { receivedAt: 'desc' },
          take: 5,
          select: { id: true, senderName: true, senderEmail: true, subject: true, receivedAt: true },
        })
      : Promise.resolve([] as any[]),
    prisma.lead.findMany({
      where: { userId, source: 'website', stage: 'new' },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, name: true, email: true, createdAt: true },
    }),
    prisma.msgConversation.count({ where: { userId, status: 'open', unreadCount: { gt: 0 } } }),
    prisma.msgConversation.findMany({
      where: { userId, status: 'open', unreadCount: { gt: 0 } },
      orderBy: { lastMessageAt: 'desc' },
      take: 5,
      select: { id: true, lastMessageAt: true, contact: { select: { name: true, phone: true } } },
    }),
  ]);

  const recent = [
    ...recentEmails.map((m) => ({
      kind: 'email' as const,
      id: m.id,
      title: m.senderName || m.senderEmail || 'New message',
      subtitle: m.subject || '(no subject)',
      at: m.receivedAt.toISOString(),
    })),
    ...recentTexts.map((c) => ({
      kind: 'text' as const,
      id: c.id,
      title: c.contact.name || (c.contact.phone ? formatPhone(c.contact.phone) : 'Website visitor'),
      // No message text here: it may hold a patient's health details.
      subtitle: 'New message',
      at: c.lastMessageAt.toISOString(),
    })),
    ...recentInquiries.map((l) => ({
      kind: 'inquiry' as const,
      id: l.id,
      title: l.name || l.email || 'Website inquiry',
      // No form text here, and it is not read either: it may hold a patient's health details.
      subtitle: 'New website message',
      at: l.createdAt.toISOString(),
    })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 7);

  return NextResponse.json({ emails, inquiries, texts, total: emails + inquiries + texts, recent });
}
