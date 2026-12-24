import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

// All possible milestones and their display info
const MILESTONE_DEFS: Record<string, { title: string; description: string; points: number; order: number }> = {
  onboarding_complete: { title: 'Profile Complete', description: 'Set up your practice profile', points: 10, order: 0 },
  first_move_completed: { title: 'First Move Done', description: 'Complete your first daily marketing move', points: 15, order: 1 },
  first_referral_added: { title: 'First Connection', description: 'Add your first referral contact', points: 20, order: 2 },
  first_template_used: { title: 'First Template', description: 'Use or customize a template', points: 10, order: 3 },
  first_bio_generated: { title: 'Bio Created', description: 'Generate your first AI bio', points: 15, order: 4 },
  first_session_guide_complete: { title: 'First Session Complete', description: 'Complete your guided first action', points: 10, order: 5 },
  quick_wins_complete: { title: 'Quick Wins Champion', description: 'Complete all 3 quick-win challenges', points: 50, order: 6 },
  first_group_joined: { title: 'Community Explorer', description: 'Discover a community group', points: 10, order: 5 },
  streak_3: { title: '3-Day Streak', description: 'Complete moves 3 days in a row', points: 25, order: 6 },
  streak_7: { title: 'Week Warrior', description: 'Complete moves 7 days in a row', points: 50, order: 7 },
  streak_14: { title: '2-Week Champion', description: 'Complete moves 14 days in a row', points: 75, order: 8 },
  streak_21: { title: '3-Week Legend', description: 'Complete moves 21 days in a row', points: 100, order: 9 },
  streak_30: { title: 'Monthly Master', description: 'Complete moves 30 days in a row', points: 150, order: 10 },
  streak_60: { title: 'Unstoppable', description: '60 consecutive days of marketing moves', points: 250, order: 11 },
  streak_90: { title: 'Marketing Machine', description: '90 consecutive days — you are elite', points: 400, order: 12 },
  referrals_5: { title: 'Network Builder', description: 'Add 5 referral contacts', points: 30, order: 13 },
  all_features_explored: { title: 'Power User', description: 'Visit every major feature', points: 40, order: 14 },
};

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const achieved = await prisma.userMilestone.findMany({
      where: { userId: session.user.id },
      orderBy: { achievedAt: 'asc' },
    });

    const achievedMap = new Map(achieved.map((m: any) => [m.milestone, m]));

    const milestones = Object.entries(MILESTONE_DEFS).map(([key, def]) => ({
      id: key,
      ...def,
      achieved: achievedMap.has(key),
      achievedAt: (achievedMap.get(key) as any)?.achievedAt || null,
      dismissed: (achievedMap.get(key) as any)?.dismissed || false,
    })).sort((a, b) => a.order - b.order);

    // Find newly achieved, undismissed milestones for celebration
    const newMilestones = milestones.filter(m => m.achieved && !m.dismissed);

    return NextResponse.json({ milestones, newMilestones });
  } catch (err) {
    console.error('Milestones GET error:', err);
    return NextResponse.json({ error: 'Failed to fetch milestones' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { milestone, dismiss } = await req.json();

    if (dismiss) {
      // Dismiss a milestone celebration
      await prisma.userMilestone.updateMany({
        where: { userId: session.user.id, milestone },
        data: { dismissed: true },
      });
      return NextResponse.json({ success: true });
    }

    if (!MILESTONE_DEFS[milestone]) {
      return NextResponse.json({ error: 'Invalid milestone' }, { status: 400 });
    }

    // Upsert to avoid duplicates
    await prisma.userMilestone.upsert({
      where: { userId_milestone: { userId: session.user.id, milestone } },
      create: { userId: session.user.id, milestone },
      update: {},
    });

    return NextResponse.json({ success: true, milestone: MILESTONE_DEFS[milestone] });
  } catch (err) {
    console.error('Milestones POST error:', err);
    return NextResponse.json({ error: 'Failed to save milestone' }, { status: 500 });
  }
}
