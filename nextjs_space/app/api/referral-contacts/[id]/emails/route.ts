export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { addressOptedOut, contactsOptedOut } from '@/lib/outreach/send';
import { contactHandoffState } from '@/lib/lead-search/found-contacts';

export type EmailHistoryOutcome = 'scheduled' | 'sent' | 'delivered' | 'opened' | 'clicked' | 'replied' | 'bounced';
export interface EmailHistoryItem {
  id: string;
  subject: string;
  recipientEmail: string;
  outcome: EmailHistoryOutcome;
  at: string | null;
  sentAt: string | null;
  deliveredAt: string | null;
  openedAt: string | null;
  repliedAt: string | null;
  bouncedAt: string | null;
  bounceReason: string | null;
  openCount: number;
}

/** Every known address for one contact (tier, source, in use, bounced) plus its email history. Read-only. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
  const contact = await prisma.referralContact.findFirst({ where: { id, userId: user.id }, select: { id: true, email: true, phone: true } });
  if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });

  const [optedOut, state, rows] = await Promise.all([
    contactsOptedOut([id]).then((yes) => yes || (contact.email ? addressOptedOut(user.id, contact.email) : false)),
    contactHandoffState([id]),
    prisma.outreachEmail.findMany({
      where: { contactId: id, userId: user.id, isTest: false, status: { notIn: ['skipped', 'failed', 'queued'] } },
      select: { id: true, subject: true, recipientEmail: true, status: true, scheduledFor: true, sentAt: true, deliveredAt: true, openedAt: true, firstClickAt: true, repliedAt: true, bouncedAt: true, bounceReason: true, openCount: true },
      orderBy: [{ sentAt: 'desc' }, { createdAt: 'desc' }],
      take: 50,
    }),
  ]);
  const iso = (d: Date | null) => (d ? d.toISOString() : null);
  const history: EmailHistoryItem[] = rows.map((e) => {
    const outcome: EmailHistoryOutcome = e.bouncedAt || e.status === 'bounced' ? 'bounced'
      : e.repliedAt || e.status === 'replied' ? 'replied'
      : e.firstClickAt || e.status === 'clicked' ? 'clicked'
      : e.openedAt || e.status === 'opened' ? 'opened'
      : e.deliveredAt || e.status === 'delivered' ? 'delivered'
      : e.sentAt ? 'sent' : 'scheduled';
    const at = outcome === 'bounced' ? e.bouncedAt : outcome === 'replied' ? e.repliedAt : outcome === 'clicked' ? e.firstClickAt : outcome === 'opened' ? e.openedAt : outcome === 'delivered' ? e.deliveredAt : outcome === 'sent' ? e.sentAt : e.scheduledFor;
    return {
      id: e.id, subject: e.subject, recipientEmail: e.recipientEmail, outcome, at: iso(at ?? e.sentAt),
      sentAt: iso(e.sentAt), deliveredAt: iso(e.deliveredAt), openedAt: iso(e.openedAt), repliedAt: iso(e.repliedAt), bouncedAt: iso(e.bouncedAt), bounceReason: e.bounceReason, openCount: e.openCount,
    };
  });
  return NextResponse.json({ id, email: contact.email, phone: contact.phone, optedOut, ...state[id], history });
}
