export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

/**
 * PATCH /api/mail/[id]  { action: 'returned' }
 * Member marks a handwritten card as returned by the post office: the campaign becomes `problem`,
 * the contact's address is flagged undeliverable and a card_returned activity is logged.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  if (body.action !== 'returned') return NextResponse.json({ error: 'Unknown action' }, { status: 400 });

  const campaign = await prisma.mailCampaign.findFirst({ where: { id, userId: user.id } });
  if (!campaign) return NextResponse.json({ error: 'Card not found' }, { status: 404 });
  if (['draft', 'test'].includes(campaign.status)) return NextResponse.json({ error: 'This card was never mailed.' }, { status: 400 });

  await prisma.$transaction([
    prisma.mailCampaign.update({ where: { id: campaign.id }, data: { status: 'problem' } }),
    ...(campaign.contactId
      ? [
          prisma.referralContact.update({
            where: { id: campaign.contactId },
            data: { addressStatus: 'undeliverable', addressVerifiedAt: new Date() },
          }),
          prisma.contactActivity.create({
            data: {
              contactId: campaign.contactId,
              type: 'card_returned',
              description: `Handwritten introduction to ${campaign.recipientName} came back as undeliverable`,
              metadata: { campaignId: campaign.id, reportedBy: 'member' },
            },
          }),
        ]
      : []),
  ]);
  return NextResponse.json({ ok: true });
}
