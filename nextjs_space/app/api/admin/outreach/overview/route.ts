export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { eligibleProvisioningDomains } from '@/lib/outreach-mailbox/domains';
import { getActiveJob } from '@/lib/outreach-mailbox/backfill';

// GET /api/admin/outreach/overview — headline stats for the Outreach dashboard.
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  const [
    domainsTotal,
    domainsActive,
    mailboxesActive,
    mailboxesPending,
    mailboxesFailed,
    routedMatched,
    routedUnmatched,
    routingPending,
    eligible,
    job,
    totalUsers,
  ] = await Promise.all([
    prisma.outreachDomain.count(),
    prisma.outreachDomain.count({ where: { status: 'active' } }),
    prisma.outreachProvisionedMailbox.count({ where: { status: 'active' } }),
    prisma.outreachProvisionedMailbox.count({ where: { status: 'pending_domain' } }),
    prisma.outreachProvisionedMailbox.count({ where: { status: 'failed' } }),
    prisma.mailgunInboundMessage.count({ where: { outreachRouting: 'matched' } }),
    prisma.mailgunInboundMessage.count({ where: { outreachRouting: 'unmatched_recipient' } }),
    prisma.mailgunInboundMessage.count({ where: { outreachRouting: 'pending' } }),
    eligibleProvisioningDomains(),
    getActiveJob(),
    prisma.user.count(),
  ]);

  return NextResponse.json({
    stats: {
      domainsTotal,
      domainsActive,
      domainsProvisioningEligible: eligible.length,
      mailboxesActive,
      mailboxesPending,
      mailboxesFailed,
      totalUsers,
      unprovisioned: Math.max(0, totalUsers - mailboxesActive),
      routedMatched,
      routedUnmatched,
      routingPending,
    },
    backfill: job,
  });
}
