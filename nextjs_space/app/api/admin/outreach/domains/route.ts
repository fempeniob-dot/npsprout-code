export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { isValidDomainName, setupChecklist } from '@/lib/outreach-mailbox/domains';

function webhookUrl(): string {
  const base = (process.env.NEXTAUTH_URL || '').replace(/\/$/, '');
  return `${base}/api/webhooks/mailgun/inbound`;
}

// GET /api/admin/outreach/domains — list all domains + the manual setup checklist.
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  const domains = await prisma.outreachDomain.findMany({ orderBy: { createdAt: 'desc' } });
  const counts = await prisma.outreachProvisionedMailbox.groupBy({
    by: ['domainId'],
    where: { domainId: { not: null } },
    _count: { _all: true },
  });
  const countMap = new Map(counts.map((c) => [c.domainId, c._count._all]));
  return NextResponse.json({
    domains: domains.map((d) => ({ ...d, mailboxCount: countMap.get(d.id) ?? 0 })),
    checklist: setupChecklist(webhookUrl()),
    webhookUrl: webhookUrl(),
  });
}

// POST /api/admin/outreach/domains — register a new domain (draft; configured in Mailgun manually).
export async function POST(request: Request) {
  const { admin, response } = await requireAdmin();
  if (response) return response;

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const domainName = String(body.domainName || '').trim().toLowerCase();
  if (!isValidDomainName(domainName)) {
    return NextResponse.json({ error: 'Enter a valid bare domain name, e.g. example.com' }, { status: 400 });
  }
  const region = String(body.mailgunRegion || 'us').toLowerCase() === 'eu' ? 'eu' : 'us';
  const mailgunDomain = String(body.mailgunDomain || domainName).trim().toLowerCase();

  const existing = await prisma.outreachDomain.findUnique({ where: { domainName } });
  if (existing) return NextResponse.json({ error: 'That domain is already registered.' }, { status: 409 });

  const domain = await prisma.outreachDomain.create({
    data: {
      domainName,
      mailgunDomain,
      mailgunRegion: region,
      status: 'draft',
      notes: body.notes ? String(body.notes).slice(0, 2000) : null,
      createdBy: admin.email,
      updatedBy: admin.email,
    },
  });
  await logAdminAction(admin, { action: 'outreach.domain.create', targetType: 'outreach_domain', targetId: domain.id, summary: `Registered Outreach domain ${domainName}`, meta: { region, mailgunDomain } });
  return NextResponse.json({ domain });
}
