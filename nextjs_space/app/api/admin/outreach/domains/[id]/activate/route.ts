export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { retryFailed } from '@/lib/outreach-mailbox/backfill';

// POST /api/admin/outreach/domains/:id/activate
// Gates activation on sending + receiving + inbound-route verification. On success
// enables random provisioning and re-attempts any mailboxes stuck pending_domain.
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;

  const domain = await prisma.outreachDomain.findUnique({ where: { id } });
  if (!domain) return NextResponse.json({ error: 'Domain not found' }, { status: 404 });

  const missing: string[] = [];
  if (!domain.sendingVerified) missing.push('sending verification');
  if (!domain.receivingVerified) missing.push('receiving verification');
  if (!domain.inboundRouteVerified) missing.push('inbound delivery test');
  if (missing.length) {
    return NextResponse.json({ error: `Cannot activate until complete: ${missing.join(', ')}.` }, { status: 400 });
  }

  const updated = await prisma.outreachDomain.update({
    where: { id },
    data: {
      status: 'active',
      sendingEnabled: true,
      receivingEnabled: true,
      randomProvisioningEnabled: true,
      updatedBy: admin.email,
    },
  });
  await logAdminAction(admin, { action: 'outreach.domain.activate', targetType: 'outreach_domain', targetId: id, summary: `Activated Outreach domain ${domain.domainName}` });

  // Opportunistically fill mailboxes that were waiting for an eligible domain.
  let retry = { retried: 0, provisioned: 0, stillPending: 0, stillFailed: 0 };
  try {
    retry = await retryFailed(100);
  } catch (e) {
    console.error('retryFailed after activation failed', e);
  }
  return NextResponse.json({ domain: updated, retry });
}
