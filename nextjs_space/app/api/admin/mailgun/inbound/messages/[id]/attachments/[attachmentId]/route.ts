export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { getFileUrl } from '@/lib/s3';

// GET /api/admin/mailgun/inbound/messages/[id]/attachments/[attachmentId]
// Returns a short-lived signed download URL (bytes live in private storage).
// Audited as a sensitive action.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string; attachmentId: string }> }) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id, attachmentId } = await params;

  const attachment = await prisma.mailgunInboundAttachment.findFirst({ where: { id: attachmentId, messageId: id } });
  if (!attachment) return NextResponse.json({ error: 'Attachment not found' }, { status: 404 });
  if (!attachment.storagePath || attachment.scanStatus !== 'stored') {
    return NextResponse.json({ error: 'Attachment is not available for download.' }, { status: 409 });
  }

  const url = await getFileUrl(attachment.storagePath, attachment.mimeType, false);

  await logAdminAction(admin, {
    action: 'mailgun.inbound.attachment_download',
    targetType: 'mailgun_inbound_attachment',
    targetId: attachmentId,
    summary: `Downloaded inbound attachment "${attachment.filename}"`,
    meta: { messageId: id, filename: attachment.filename },
  });

  return NextResponse.json({ url, filename: attachment.filename });
}
