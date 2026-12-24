export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSender } from '@/lib/outreach/session';
import { createDemoReply } from '@/lib/outreach/inbox';
import { inboundMailLive } from '@/lib/outreach/reply-address';

/** POST /api/outreach/inbox/demo — drops a realistic sample reply in the Inbox (never touches the pipeline). Off once real mail is live. */
export async function POST() {
  const { user, response } = await requireSender();
  if (!user) return response;
  if (await inboundMailLive()) return NextResponse.json({ error: 'Real replies arrive here now, so sample replies are turned off.' }, { status: 409 });
  // Also off once the member has their own live provisioned mailbox.
  const provisioned = await prisma.outreachProvisionedMailbox.findUnique({ where: { userId: user.id }, include: { domain: true } });
  if (provisioned && provisioned.status === 'active' && provisioned.emailAddress && provisioned.domain?.status === 'active' && provisioned.domain.receivingEnabled && provisioned.domain.inboundRouteVerified) {
    return NextResponse.json({ error: 'Real replies arrive here now, so sample replies are turned off.' }, { status: 409 });
  }
  const recent = await prisma.outreachReply.count({ where: { userId: user.id, source: 'demo', receivedAt: { gte: new Date(Date.now() - 3_600_000) } } });
  if (recent >= 10) return NextResponse.json({ error: 'That is plenty of sample replies for now. Try again in an hour.' }, { status: 429 });
  const { reply } = await createDemoReply(user.id);
  return NextResponse.json({ id: reply.id });
}
