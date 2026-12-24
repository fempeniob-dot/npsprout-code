export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { getNpMessage } from '@/lib/np-inbox/mailbox';
import { sendNpReply } from '@/lib/np-inbox/reply';

// POST /api/np-inbox/:id/reply { body, subject? } — reply to an inbound message.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;

  const msg = await getNpMessage(userId, id);
  if (!msg) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (!msg.fromEmail) return NextResponse.json({ error: 'This message has no reply address.' }, { status: 400 });

  const body = await req.json().catch(() => ({}));
  const text = String(body.body || '').trim();
  if (!text) return NextResponse.json({ error: 'Message cannot be empty.' }, { status: 400 });
  const subject = String(body.subject || '').trim() || (/^re:/i.test(msg.subject) ? msg.subject : `Re: ${msg.subject}`);

  const result = await sendNpReply({
    userId,
    to: msg.fromEmail,
    subject,
    body: text,
    req,
    quoted: { from: msg.fromName || msg.fromEmail, subject: msg.subject, text: msg.body },
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

  await prisma.mailgunInboundMessage.update({ where: { id }, data: { npRepliedAt: new Date(), npReadAt: new Date() } }).catch(() => {});
  return NextResponse.json({ ok: true });
}
