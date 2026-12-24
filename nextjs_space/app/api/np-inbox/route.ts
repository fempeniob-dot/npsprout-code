export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { listNpInbox, type NpInboxFilter } from '@/lib/np-inbox/mailbox';
import { listInquiries } from '@/lib/np-inbox/inquiries';

// GET /api/np-inbox?filter=all|unread|archived&q=
// The practice owner's Gmail-style inbox for their provisioned mailbox, plus
// a lightweight count of website inquiries for the tab badge.
export async function GET(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const sp = new URL(req.url).searchParams;
  const filter = (sp.get('filter') || 'all') as NpInboxFilter;
  const q = (sp.get('q') || '').slice(0, 100);

  const [{ mailbox, messages }, inquiries] = await Promise.all([
    listNpInbox(userId, { filter, q }),
    listInquiries(userId),
  ]);

  return NextResponse.json({
    mailbox,
    messages,
    inquiryCounts: inquiries.counts,
    inquiryTotal: inquiries.items.length,
  });
}
