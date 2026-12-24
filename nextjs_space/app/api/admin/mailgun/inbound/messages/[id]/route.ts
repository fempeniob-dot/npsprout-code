export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';

// GET /api/admin/mailgun/inbound/messages/[id] — full message + attachments (content view is audited).
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;

  const message = await prisma.mailgunInboundMessage.findUnique({
    where: { id },
    include: { attachments: { orderBy: { createdAt: 'asc' } } },
  });
  if (!message) return NextResponse.json({ error: 'Message not found' }, { status: 404 });

  await logAdminAction(admin, {
    action: 'mailgun.inbound.view',
    targetType: 'mailgun_inbound_message',
    targetId: id,
    summary: `Viewed inbound email from ${message.senderEmail || 'unknown'}`,
    meta: { subject: message.subject },
  });

  return NextResponse.json({ message });
}
