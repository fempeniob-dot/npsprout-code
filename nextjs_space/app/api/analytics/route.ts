export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Action logs for last 30 days
    const actions = await prisma.actionLog.findMany({
      where: { userId: user.id, createdAt: { gte: thirtyDaysAgo } },
      orderBy: { createdAt: 'asc' },
    });

    // Contact pipeline stats
    const contacts = await prisma.referralContact.findMany({
      where: { userId: user.id },
    });

    const pipeline = {
      to_contact: (contacts ?? []).filter((c: any) => c?.stage === 'to_contact')?.length ?? 0,
      contacted: (contacts ?? []).filter((c: any) => c?.stage === 'contacted')?.length ?? 0,
      warm: (contacts ?? []).filter((c: any) => c?.stage === 'warm')?.length ?? 0,
      referring: (contacts ?? []).filter((c: any) => c?.stage === 'referring')?.length ?? 0,
    };

    // Leads stats
    const leads = await prisma.lead.findMany({
      where: { userId: user.id, createdAt: { gte: thirtyDaysAgo } },
    });

    // Daily activity for chart
    const dailyActivity: Record<string, number> = {};
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0] ?? '';
      dailyActivity[key] = 0;
    }
    (actions ?? []).forEach((a: any) => {
      const key = a?.createdAt?.toISOString()?.split('T')?.[0] ?? '';
      if (key && dailyActivity[key] !== undefined) {
        dailyActivity[key] = (dailyActivity[key] ?? 0) + 1;
      }
    });

    const chartData = Object.entries(dailyActivity ?? {}).map(([date, count]: [string, number]) => ({
      date: date?.slice(5) ?? '',
      actions: count ?? 0,
    }));

    // Totals
    const totalActions = actions?.length ?? 0;
    const completedActions = (actions ?? []).filter((a: any) => a?.completed)?.length ?? 0;
    const totalContacts = contacts?.length ?? 0;
    const totalLeads = leads?.length ?? 0;
    const totalPoints = (actions ?? []).reduce((sum: number, a: any) => sum + (a?.points ?? 0), 0);

    return NextResponse.json({
      totalActions,
      completedActions,
      totalContacts,
      totalLeads,
      totalPoints,
      pipeline,
      chartData,
      leadsBySource: {
        form: (leads ?? []).filter((l: any) => l?.type === 'form')?.length ?? 0,
        call: (leads ?? []).filter((l: any) => l?.type === 'call')?.length ?? 0,
        email: (leads ?? []).filter((l: any) => l?.type === 'email')?.length ?? 0,
        referral: (leads ?? []).filter((l: any) => l?.source === 'referral')?.length ?? 0,
      },
    });
  } catch (error) {
    console.error('Analytics error:', error);
    return NextResponse.json({ error: 'Failed to load analytics' }, { status: 500 });
  }
}
