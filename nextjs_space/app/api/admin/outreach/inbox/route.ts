export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';

type InboxMsg = {
  id: string;
  source: 'listings' | 'outreach';
  fromName: string | null;
  fromEmail: string;
  toAddress: string;
  subject: string;
  snippet: string;
  body: string;
  html: string | null;
  codes: string[];
  receivedAt: string;
  readAt: string | null;
};

const snippet = (s: string) => (s || '').replace(/\s+/g, ' ').trim().slice(0, 200);

// GET /api/admin/outreach/inbox?userId=<id>
// One combined, read-only inbox for a single user, merging both inbound mail systems:
//  - Listings mailbox (ListingMailMessage: directory verification codes & links)
//  - Outreach provisioned mailbox (MailgunInboundMessage: real outreach replies)
// Sorted newest first and labelled by source so an admin can find any email themselves.
export async function GET(request: Request) {
  const { response } = await requireAdmin();
  if (response) return response;

  const url = new URL(request.url);
  const userId = (url.searchParams.get('userId') || '').trim();
  if (!userId) return NextResponse.json({ error: 'userId is required' }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true } });
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const [listingBox, outreachBox] = await Promise.all([
    prisma.listingMailbox.findUnique({ where: { userId }, select: { id: true, address: true } }),
    prisma.outreachProvisionedMailbox.findUnique({ where: { userId }, select: { id: true, emailAddress: true, status: true } }),
  ]);

  const [listingMsgs, outreachMsgs] = await Promise.all([
    listingBox
      ? prisma.listingMailMessage.findMany({ where: { mailboxId: listingBox.id }, orderBy: { receivedAt: 'desc' }, take: 50 })
      : Promise.resolve([]),
    outreachBox
      ? prisma.mailgunInboundMessage.findMany({ where: { outreachMailboxId: outreachBox.id }, orderBy: { receivedAt: 'desc' }, take: 50 })
      : Promise.resolve([]),
  ]);

  const messages: InboxMsg[] = [
    ...listingMsgs.map((m) => ({
      id: `listings:${m.id}`,
      source: 'listings' as const,
      fromName: m.fromName,
      fromEmail: m.fromAddress,
      toAddress: m.toAddress || listingBox?.address || '',
      subject: m.subject || '(no subject)',
      snippet: snippet(m.textBody),
      body: (m.textBody || '').slice(0, 20000),
      html: null,
      codes: m.codes || [],
      receivedAt: m.receivedAt.toISOString(),
      readAt: m.readAt ? m.readAt.toISOString() : null,
    })),
    ...outreachMsgs.map((m) => ({
      id: `outreach:${m.id}`,
      source: 'outreach' as const,
      fromName: m.senderName,
      fromEmail: m.senderEmail,
      toAddress: m.recipientEmail || outreachBox?.emailAddress || '',
      subject: m.subject || '(no subject)',
      snippet: snippet(m.strippedText || m.bodyText),
      body: (m.strippedText || m.bodyText || '').slice(0, 20000),
      html: m.bodyHtmlSanitized || null,
      codes: [],
      receivedAt: m.receivedAt.toISOString(),
      readAt: m.processedAt ? m.processedAt.toISOString() : null,
    })),
  ].sort((a, b) => (a.receivedAt < b.receivedAt ? 1 : -1));

  return NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email },
    listingsAddress: listingBox?.address || null,
    provisionedAddress: outreachBox?.emailAddress || null,
    provisionedStatus: outreachBox?.status || null,
    messages,
  });
}
