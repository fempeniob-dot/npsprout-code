export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { PLAN_LIMITS as TYPED_PLAN_LIMITS, type PlanLimits } from '@/lib/plan-limits';

const PLAN_LIMITS: Record<string, PlanLimits> = TYPED_PLAN_LIMITS;

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const contactCount = await prisma.referralContact.count({ where: { userId: user.id } });

    const limits = PLAN_LIMITS[user.plan] ?? PLAN_LIMITS.free;
    return NextResponse.json({
      plan: user.plan,
      limits: {
        contacts: limits.contacts,
        contactsUsed: contactCount,
        dailySearches: limits.dailySearches,
        introDraftsPerMonth: limits.introDraftsPerMonth,
        imageGenerationsPerMonth: limits.imageGenerationsPerMonth,
      },
    });
  } catch (error) {
    console.error('Subscription error:', error);
    return NextResponse.json({ error: 'Failed to load subscription' }, { status: 500 });
  }
}

/**
 * Plan changes are an admin-only action (People page). Members never pick a
 * plan here — billing is handled by the team. Keeping the route lets admins
 * fix their own account from Settings without an extra endpoint.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const me = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true, role: true } });
    if (!me) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    if (me.role !== 'admin') {
      return NextResponse.json(
        { error: 'Plan changes are handled by the NP Collaborator team. Contact support to change your plan.' },
        { status: 403 },
      );
    }

    const body = await request.json().catch(() => ({}));
    const requested = typeof body?.plan === 'string' ? body.plan : null;
    if (!requested || !PLAN_LIMITS[requested]) {
      return NextResponse.json({ error: 'Unknown plan' }, { status: 400 });
    }

    const user = await prisma.user.update({
      where: { id: me.id },
      data: { plan: requested },
      select: { plan: true },
    });

    return NextResponse.json({ plan: user.plan });
  } catch (error) {
    console.error('Subscription update error:', error);
    return NextResponse.json({ error: 'Failed to update subscription' }, { status: 500 });
  }
}
