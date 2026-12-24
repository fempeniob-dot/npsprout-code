export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { deriveStatus } from '@/lib/outreach-mailbox/domains';

// POST /api/admin/outreach/domains/:id/verify
// Body: { action: 'set_flags', sendingVerified?, receivingVerified?, inboundRouteVerified? }
//   or  { action: 'request_inbound_test' }
// Inbound route verification is proven by a real delivery test: requesting a test
// issues a token the admin places in a test email's recipient/subject; the inbound
// webhook flips inboundRouteVerified when it sees the token.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;

  const domain = await prisma.outreachDomain.findUnique({ where: { id } });
  if (!domain) return NextResponse.json({ error: 'Domain not found' }, { status: 404 });

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const action = String(body.action || 'set_flags');

  if (action === 'request_inbound_test') {
    const token = `ibt-${crypto.randomBytes(8).toString('hex')}`;
    const updated = await prisma.outreachDomain.update({
      where: { id },
      data: { inboundTestToken: token, inboundTestRequestedAt: new Date(), inboundTestPassedAt: null, inboundRouteVerified: false },
    });
    await logAdminAction(admin, { action: 'outreach.domain.inbound_test', targetType: 'outreach_domain', targetId: id, summary: `Requested inbound delivery test for ${domain.domainName}` });
    return NextResponse.json({
      domain: updated,
      instructions: `Send a real email to any address on ${domain.domainName} with this token in the subject or recipient (e.g. test+${token}@${domain.domainName}). The system marks receiving verified when it arrives.`,
      token,
    });
  }

  // set_flags
  const data: any = { updatedBy: admin.email, lastVerifiedAt: new Date() };
  if (typeof body.sendingVerified === 'boolean') data.sendingVerified = body.sendingVerified;
  if (typeof body.receivingVerified === 'boolean') data.receivingVerified = body.receivingVerified;
  if (typeof body.inboundRouteVerified === 'boolean') data.inboundRouteVerified = body.inboundRouteVerified;

  const merged = {
    sendingVerified: data.sendingVerified ?? domain.sendingVerified,
    receivingVerified: data.receivingVerified ?? domain.receivingVerified,
    inboundRouteVerified: data.inboundRouteVerified ?? domain.inboundRouteVerified,
    status: domain.status,
  };
  // Only advance draft/pending_verification automatically; never override active/disabled/failed here.
  if (domain.status === 'draft' || domain.status === 'pending_verification') {
    data.status = deriveStatus(merged);
  }

  const updated = await prisma.outreachDomain.update({ where: { id }, data });
  await logAdminAction(admin, { action: 'outreach.domain.verify', targetType: 'outreach_domain', targetId: id, summary: `Updated verification flags for ${domain.domainName}`, meta: merged });
  return NextResponse.json({ domain: updated });
}
