export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { getInquiry } from '@/lib/np-inbox/inquiries';
import { sendNpReply } from '@/lib/np-inbox/reply';

// POST /api/np-inbox/inquiries/:id/reply { body, subject? }
// Email the website visitor from the provisioned mailbox; advances the card to
// "contacted" and stamps lastContactedAt.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;

  const inquiry = await getInquiry(userId, id);
  if (!inquiry) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (!inquiry.email) return NextResponse.json({ error: 'This inquiry has no email address to reply to.' }, { status: 400 });

  const body = await req.json().catch(() => ({}));
  const text = String(body.body || '').trim();
  if (!text) return NextResponse.json({ error: 'Message cannot be empty.' }, { status: 400 });
  const subject = String(body.subject || '').trim() || 'Re: your message to our practice';

  const result = await sendNpReply({
    userId,
    to: inquiry.email,
    subject,
    body: text,
    req,
    quoted: inquiry.message ? { from: inquiry.name, subject: 'Your inquiry', text: inquiry.message } : null,
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

  await prisma.lead.update({
    where: { id },
    data: { lastContactedAt: new Date(), stage: inquiry.stage === 'new' ? 'contacted' : inquiry.stage },
  });
  const updated = await getInquiry(userId, id);
  return NextResponse.json({ ok: true, item: updated });
}
