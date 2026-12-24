export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';

// PATCH /api/admin/outreach/domains/:id — edit mutable fields (region, mailgun domain, notes).
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;

  const domain = await prisma.outreachDomain.findUnique({ where: { id } });
  if (!domain) return NextResponse.json({ error: 'Domain not found' }, { status: 404 });

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const data: any = { updatedBy: admin.email };
  if (typeof body.mailgunDomain === 'string' && body.mailgunDomain.trim()) data.mailgunDomain = body.mailgunDomain.trim().toLowerCase();
  if (typeof body.mailgunRegion === 'string') data.mailgunRegion = body.mailgunRegion.toLowerCase() === 'eu' ? 'eu' : 'us';
  if (typeof body.notes === 'string') data.notes = body.notes.slice(0, 2000);

  const updated = await prisma.outreachDomain.update({ where: { id }, data });
  await logAdminAction(admin, { action: 'outreach.domain.update', targetType: 'outreach_domain', targetId: id, summary: `Updated Outreach domain ${domain.domainName}` });
  return NextResponse.json({ domain: updated });
}

// DELETE /api/admin/outreach/domains/:id — only allowed when no mailboxes reference it.
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;

  const domain = await prisma.outreachDomain.findUnique({ where: { id } });
  if (!domain) return NextResponse.json({ error: 'Domain not found' }, { status: 404 });
  const inUse = await prisma.outreachProvisionedMailbox.count({ where: { domainId: id } });
  if (inUse > 0) {
    return NextResponse.json({ error: `Cannot delete: ${inUse} mailbox(es) use this domain. Disable it instead.` }, { status: 409 });
  }
  await prisma.outreachDomain.delete({ where: { id } });
  await logAdminAction(admin, { action: 'outreach.domain.delete', targetType: 'outreach_domain', targetId: id, summary: `Deleted Outreach domain ${domain.domainName}` });
  return NextResponse.json({ ok: true });
}
