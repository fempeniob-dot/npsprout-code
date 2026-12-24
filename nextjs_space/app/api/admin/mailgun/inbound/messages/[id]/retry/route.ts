export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { recordEvent } from '@/lib/mailgun/inbound';

// POST /api/admin/mailgun/inbound/messages/[id]/retry
// Safe, idempotent reprocessing of an already-received message. This re-runs
// the post-persistence finalization only — it NEVER bypasses signature
// validation and never re-ingests from the network. Eligible only for messages
// stuck in 'received' or 'failed'.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;

  const message = await prisma.mailgunInboundMessage.findUnique({
    where: { id },
    include: { attachments: true },
  });
  if (!message) return NextResponse.json({ error: 'Message not found' }, { status: 404 });

  if (!['received', 'failed'].includes(message.processingStatus)) {
    return NextResponse.json({ error: `Message is '${message.processingStatus}' and is not eligible for retry.` }, { status: 409 });
  }

  await recordEvent({ correlationId: message.correlationId, messageId: id, eventType: 'retry', stage: 'admin', status: 'info', meta: { by: admin.email } });

  // Finalize: the message and attachment rows already exist (persistence
  // succeeded). Mark processed; no external calls, so this is idempotent.
  const storedOk = message.attachments.every((a) => a.scanStatus === 'stored' || a.scanStatus === 'skipped_too_large');
  const updated = await prisma.mailgunInboundMessage.update({
    where: { id },
    data: {
      processingStatus: storedOk ? 'processed' : 'failed',
      processedAt: storedOk ? new Date() : message.processedAt,
      processingError: storedOk ? null : 'One or more attachments failed to store; manual review required.',
    },
    select: { id: true, processingStatus: true },
  });

  await recordEvent({ correlationId: message.correlationId, messageId: id, eventType: 'processed', stage: 'finalize', status: storedOk ? 'success' : 'warning', meta: { via: 'retry' } });

  await logAdminAction(admin, {
    action: 'mailgun.inbound.retry',
    targetType: 'mailgun_inbound_message',
    targetId: id,
    summary: `Retried inbound email processing (result: ${updated.processingStatus})`,
  });

  return NextResponse.json({ ok: true, status: updated.processingStatus });
}
