export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';

// GET /api/admin/mailgun/inbound/messages — paginated, filterable log.
// Query: page, pageSize, q, status, sender, recipient, from, to, sort, dir, format=csv
export async function GET(req: NextRequest) {
  const { response } = await requireAdmin();
  if (response) return response;

  const sp = req.nextUrl.searchParams;
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const pageSize = Math.min(200, Math.max(1, Number(sp.get('pageSize')) || 25));
  const q = (sp.get('q') || '').trim();
  const status = (sp.get('status') || '').trim();
  const sender = (sp.get('sender') || '').trim();
  const recipient = (sp.get('recipient') || '').trim();
  const from = (sp.get('from') || '').trim();
  const to = (sp.get('to') || '').trim();
  const sort = (sp.get('sort') || 'receivedAt').trim();
  const dir = (sp.get('dir') || 'desc').trim() === 'asc' ? 'asc' : 'desc';
  const isCsv = (sp.get('format') || '') === 'csv';

  const where: Prisma.MailgunInboundMessageWhereInput = {};
  if (status) where.processingStatus = status;
  if (sender) where.senderEmail = { contains: sender, mode: 'insensitive' };
  if (recipient) where.recipientEmail = { contains: recipient, mode: 'insensitive' };
  if (q) {
    where.OR = [
      { subject: { contains: q, mode: 'insensitive' } },
      { senderEmail: { contains: q, mode: 'insensitive' } },
      { recipientEmail: { contains: q, mode: 'insensitive' } },
      { providerMessageId: { contains: q, mode: 'insensitive' } },
    ];
  }
  if (from || to) {
    where.receivedAt = {};
    if (from) (where.receivedAt as Prisma.DateTimeFilter).gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      (where.receivedAt as Prisma.DateTimeFilter).lte = end;
    }
  }

  const sortField = ['receivedAt', 'senderEmail', 'recipientEmail', 'subject', 'processingStatus', 'attachmentCount'].includes(sort) ? sort : 'receivedAt';
  const orderBy = { [sortField]: dir } as Prisma.MailgunInboundMessageOrderByWithRelationInput;

  if (isCsv) {
    const rows = await prisma.mailgunInboundMessage.findMany({ where, orderBy, take: 5000 });
    const header = ['Received At', 'From', 'From Name', 'To', 'Subject', 'Status', 'Attachments', 'Message ID', 'Correlation ID'];
    const esc = (v: unknown) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const lines = [header.map(esc).join(',')];
    for (const r of rows) {
      lines.push([r.receivedAt.toISOString(), r.senderEmail, r.senderName ?? '', r.recipientEmail, r.subject, r.processingStatus, r.attachmentCount, r.providerMessageId ?? '', r.correlationId].map(esc).join(','));
    }
    return new NextResponse(lines.join('\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="mailgun-inbound-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  const [total, rows] = await Promise.all([
    prisma.mailgunInboundMessage.count({ where }),
    prisma.mailgunInboundMessage.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true, receivedAt: true, senderEmail: true, senderName: true, recipientEmail: true,
        subject: true, processingStatus: true, attachmentCount: true, providerMessageId: true, processingError: true,
      },
    }),
  ]);

  return NextResponse.json({ total, page, pageSize, pages: Math.ceil(total / pageSize), rows });
}
