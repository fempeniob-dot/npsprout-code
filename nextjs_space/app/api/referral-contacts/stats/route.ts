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

    const preview = freeUserPreviewActive(session);
    const contacts = preview ? [] : await prisma.referralContact.findMany({
      where: { userId: user.id },
      include: {
        activities: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });

    const now = new Date();
    const totalContacts = contacts.length;

    // Stage breakdown
    const stageBreakdown = {
      to_contact: contacts.filter(c => c.stage === 'to_contact').length,
      contacted: contacts.filter(c => c.stage === 'contacted').length,
      warm: contacts.filter(c => c.stage === 'warm').length,
      referring: contacts.filter(c => c.stage === 'referring').length,
    };

    // Contacts needing follow-up (past due or never contacted)
    const needsFollowUp = contacts.filter(c => {
      if (c.stage === 'referring') return false;
      if (c.nextFollowUpAt && c.nextFollowUpAt <= now) return true;
      if (!c.lastContactedAt && !c.nextFollowUpAt) return true;
      // Stale: no activity in 14+ days
      if (c.lastContactedAt) {
        const daysSince = Math.floor((now.getTime() - c.lastContactedAt.getTime()) / 86400000);
        return daysSince >= 14;
      }
      return false;
    }).length;

    // Conversion rate (to_contact that made it to referring)
    const conversionRate = totalContacts > 0
      ? Math.round((stageBreakdown.referring / totalContacts) * 100)
      : 0;

    // Average touchpoints per contact
    const totalActivities = await prisma.contactActivity.count({
      where: { contact: { userId: user.id } },
    });
    const avgTouchpoints = totalContacts > 0 ? Math.round((totalActivities / totalContacts) * 10) / 10 : 0;

    // Activities this month for time savings estimate
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const activitiesThisMonth = await prisma.contactActivity.count({
      where: {
        contact: { userId: user.id },
        createdAt: { gte: startOfMonth },
      },
    });
    // Estimate: each AI-assisted touchpoint saves ~10 minutes vs manual
    const timeSavedMinutes = activitiesThisMonth * 10;

    // Health scores per contact
    const contactHealthScores = contacts.map(c => {
      let score = 0;

      // Newness bonus: contacts added in the last 7 days get a baseline boost (they haven't had time to go "stale")
      const daysSinceCreated = Math.floor((now.getTime() - new Date(c.createdAt).getTime()) / 86400000);
      if (daysSinceCreated <= 7) score += 15;
      else if (daysSinceCreated <= 14) score += 8;

      // Recency (0-30 pts): last contact within 7d = 30, 14d = 20, 30d = 10, >30d = 0
      if (c.lastContactedAt) {
        const daysSince = Math.floor((now.getTime() - c.lastContactedAt.getTime()) / 86400000);
        if (daysSince <= 7) score += 30;
        else if (daysSince <= 14) score += 20;
        else if (daysSince <= 30) score += 10;
      }

      // Touchpoint count (0-25 pts)
      const activityCount = c.activities?.length || 0;
      score += Math.min(activityCount * 5, 25);

      // Stage progression (0-20 pts)
      const stagePoints: Record<string, number> = { to_contact: 5, contacted: 10, warm: 18, referring: 20 };
      score += stagePoints[c.stage] || 0;

      // Has contact info (0-10 pts)
      if (c.email) score += 5;
      if (c.phone) score += 5;

      // Has notes (0-5 pts) and practice name (0-5 pts)
      if (c.notes) score += 5;
      if (c.practiceName) score += 5;

      return { id: c.id, healthScore: Math.min(score, 100) };
    });

    const avgHealthScore = totalContacts > 0
      ? Math.round(contactHealthScores.reduce((sum, c) => sum + c.healthScore, 0) / totalContacts)
      : 0;

    // Referral received tracking
    const referralReceivedActivities = await prisma.contactActivity.findMany({
      where: {
        contact: { userId: user.id },
        type: 'referral_received',
      },
      include: { contact: { select: { id: true, name: true, practiceName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    const totalReferralsReceived = referralReceivedActivities.length;
    const referralsByContact = referralReceivedActivities.reduce((acc: Record<string, { name: string; practiceName: string | null; count: number }>, a) => {
      const cid = a.contact.id;
      if (!acc[cid]) acc[cid] = { name: a.contact.name, practiceName: a.contact.practiceName, count: 0 };
      acc[cid].count++;
      return acc;
    }, {});

    return NextResponse.json({
      totalContacts,
      stageBreakdown,
      needsFollowUp,
      conversionRate,
      avgTouchpoints,
      activitiesThisMonth,
      timeSavedMinutes,
      avgHealthScore,
      contactHealthScores,
      totalReferralsReceived,
      referralsByContact,
    });
  } catch (error) {
    console.error('Referral stats error:', error);
    return NextResponse.json({ error: 'Failed to load stats' }, { status: 500 });
  }
}
