export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';

// POST /api/admin/outreach/domains/:id/disable
// Stops NEW provisioning on the domain. Existing mailboxes keep their stable
// address (we never overwrite a provisioned address), so this is non-destructive.
// Body: { enable?: boolean } — pass enable:true to re-enable a disabled domain.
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
  const enable = body.enable === true;

  if (enable) {
    // Re-enable: return to active only if still fully verified, else verified.
    const fully = domain.sendingVerified && domain.receivingVerified && domain.inboundRouteVerified;
    const updated = await prisma.outreachDomain.update({
      where: { id },
      data: {
        status: fully ? 'active' : 'verified',
        sendingEnabled: fully,
        receivingEnabled: fully,
        randomProvisioningEnabled: fully,
        updatedBy: admin.email,
      },
    });
    await logAdminAction(admin, { action: 'outreach.domain.enable', targetType: 'outreach_domain', targetId: id, summary: `Re-enabled Outreach domain ${domain.domainName}` });
    return NextResponse.json({ domain: updated });
  }

  const updated = await prisma.outreachDomain.update({
    where: { id },
    data: { status: 'disabled', sendingEnabled: false, receivingEnabled: false, randomProvisioningEnabled: false, updatedBy: admin.email },
  });
  await logAdminAction(admin, { action: 'outreach.domain.disable', targetType: 'outreach_domain', targetId: id, summary: `Disabled Outreach domain ${domain.domainName}` });
  return NextResponse.json({ domain: updated });
}
