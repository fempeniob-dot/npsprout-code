export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { computeOnboardingFunnelData } from '@/lib/admin/funnel-data';
import { computeActivationFunnel } from '@/lib/analytics/funnel';
import { ACTIVATION_STEP_LABELS } from '@/lib/activation';

/**
 * GET /api/admin/people — data for the People page's Activation tab:
 * onboarding funnel + retention, event-based activation funnel, and a member
 * table showing where every member is on the 5-step activation checklist.
 */
export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  const [funnel, activation, users] = await Promise.all([
    computeOnboardingFunnelData(),
    computeActivationFunnel().catch(() => ({ totalUsers: 0, steps: [] })),
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: 300,
      select: {
        id: true, name: true, email: true, plan: true, role: true,
        activationStep: true, activatedAt: true, lastActiveAt: true, createdAt: true, onboardingStage: true,
        practiceProfile: { select: { practiceName: true } },
      },
    }),
  ]);

  const total = ACTIVATION_STEP_LABELS.length;
  const members = users.map((u) => {
    const step = u.activatedAt ? total : Math.min(Math.max(u.activationStep ?? 0, 0), total);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      plan: u.plan,
      role: u.role,
      practiceName: u.practiceProfile?.practiceName ?? null,
      onboardingStage: u.onboardingStage,
      completed: step,
      total,
      nextStep: step >= total ? null : ACTIVATION_STEP_LABELS[step],
      activatedAt: u.activatedAt,
      lastActiveAt: u.lastActiveAt,
      createdAt: u.createdAt,
    };
  });

  const activated = members.filter((m) => m.activatedAt).length;
  const stuck = members.filter((m) => !m.activatedAt && m.lastActiveAt && Date.now() - new Date(m.lastActiveAt).getTime() > 7 * 86400000).length;

  return NextResponse.json({
    summary: {
      totalUsers: members.length,
      activated,
      activationRate: members.length ? Math.round((activated / members.length) * 100) : 0,
      stuckOver7Days: stuck,
      stepLabels: ACTIVATION_STEP_LABELS,
    },
    funnel,
    activation,
    members,
  });
}
