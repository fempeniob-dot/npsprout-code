export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const contacts = freeUserPreviewActive(session) ? [] : await prisma.referralContact.findMany({
      where: { userId: user.id },
      include: {
        activities: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    // Build nodes: center = user, outer = contacts
    const nodes: any[] = [
      {
        id: 'you',
        label: user.name || 'You',
        type: 'center',
        stage: 'you',
      },
    ];

    const edges: any[] = [];

    for (const c of contacts) {
      const referralCount = c.activities.filter(a => a.type === 'referral_received').length;
      const touchpointCount = c.activities.length;

      nodes.push({
        id: c.id,
        label: c.name,
        practiceName: c.practiceName,
        specialty: c.specialty,
        stage: c.stage,
        referralCount,
        touchpointCount,
      });

      edges.push({
        source: 'you',
        target: c.id,
        strength: Math.min(referralCount + touchpointCount, 10),
        referralCount,
        stage: c.stage,
      });
    }

    return NextResponse.json({ nodes, edges });
  } catch (error) {
    console.error('Network data error:', error);
    return NextResponse.json({ error: 'Failed to load' }, { status: 500 });
  }
}
