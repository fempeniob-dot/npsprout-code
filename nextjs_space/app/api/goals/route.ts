export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();

    // Get or create current month goals
    let goals = await prisma.monthlyGoal.findUnique({
      where: { userId_month_year: { userId: session.user.id, month, year } },
    });

    if (!goals) {
      goals = await prisma.monthlyGoal.create({
        data: { userId: session.user.id, month, year },
      });
    }

    // Get actual progress this month
    const startOfMonth = new Date(year, month - 1, 1);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59);

    const [newContacts, completedActions, leads] = await Promise.all([
      prisma.referralContact.count({
        where: { userId: session.user.id, createdAt: { gte: startOfMonth, lte: endOfMonth } },
      }),
      prisma.actionLog.count({
        where: { userId: session.user.id, completedAt: { not: null, gte: startOfMonth, lte: endOfMonth } },
      }),
      prisma.lead.count({
        where: { userId: session.user.id, createdAt: { gte: startOfMonth, lte: endOfMonth } },
      }),
    ]);

    // Get last month data for anomaly detection
    const lastMonth = month === 1 ? 12 : month - 1;
    const lastYear = month === 1 ? year - 1 : year;
    const startOfLastMonth = new Date(lastYear, lastMonth - 1, 1);
    const endOfLastMonth = new Date(lastYear, lastMonth, 0, 23, 59, 59);

    const [lastContacts, lastActions, lastLeads] = await Promise.all([
      prisma.referralContact.count({
        where: { userId: session.user.id, createdAt: { gte: startOfLastMonth, lte: endOfLastMonth } },
      }),
      prisma.actionLog.count({
        where: { userId: session.user.id, completedAt: { not: null, gte: startOfLastMonth, lte: endOfLastMonth } },
      }),
      prisma.lead.count({
        where: { userId: session.user.id, createdAt: { gte: startOfLastMonth, lte: endOfLastMonth } },
      }),
    ]);

    // Detect anomalies (50%+ drops)
    const anomalies: Array<{ metric: string; current: number; previous: number; change: number }> = [];
    const dayOfMonth = now.getDate();
    const daysInLastMonth = new Date(lastYear, lastMonth, 0).getDate();
    const paceMultiplier = daysInLastMonth / Math.max(dayOfMonth, 1);

    const checks = [
      { metric: 'New Contacts', current: newContacts, previous: lastContacts },
      { metric: 'Completed Actions', current: completedActions, previous: lastActions },
      { metric: 'Leads Generated', current: leads, previous: lastLeads },
    ];

    for (const check of checks) {
      if (check.previous > 2) {
        const projected = check.current * paceMultiplier;
        const change = ((projected - check.previous) / check.previous) * 100;
        if (change <= -50) {
          anomalies.push({ ...check, change: Math.round(change) });
        }
      }
    }

    return NextResponse.json({
      goals,
      progress: {
        newContacts,
        completedActions,
        leads,
      },
      lastMonth: {
        newContacts: lastContacts,
        completedActions: lastActions,
        leads: lastLeads,
      },
      anomalies,
      month,
      year,
    });
  } catch (err) {
    console.error('Goals API error:', err);
    return NextResponse.json({ error: 'Failed to load goals' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { newContacts, emailsSent, callsMade, referralsGained } = await req.json();
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();

    const goals = await prisma.monthlyGoal.upsert({
      where: { userId_month_year: { userId: session.user.id, month, year } },
      update: {
        ...(newContacts !== undefined && { newContacts }),
        ...(emailsSent !== undefined && { emailsSent }),
        ...(callsMade !== undefined && { callsMade }),
        ...(referralsGained !== undefined && { referralsGained }),
      },
      create: {
        userId: session.user.id,
        month,
        year,
        newContacts: newContacts ?? 5,
        emailsSent: emailsSent ?? 10,
        callsMade: callsMade ?? 5,
        referralsGained: referralsGained ?? 2,
      },
    });

    return NextResponse.json({ goals });
  } catch (err) {
    console.error('Goals update error:', err);
    return NextResponse.json({ error: 'Failed to update goals' }, { status: 500 });
  }
}
