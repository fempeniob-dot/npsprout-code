export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';

const PROMPT = 'deferred_build_help_shown';

async function eligible(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, plan: true, signupSource: true, onboardingStage: true, websiteSettings: { select: { published: true } } },
  });
  return Boolean(user && user.role !== 'admin' && user.plan === 'free' && user.signupSource !== 'academy' && user.onboardingStage === 'completed' && !user.websiteSettings?.published);
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const [canOffer, seen] = await Promise.all([
      eligible(session.user.id),
      prisma.userMilestone.findUnique({ where: { userId_milestone: { userId: session.user.id, milestone: PROMPT } }, select: { id: true } }),
    ]);
    return NextResponse.json({ eligible: canOffer && !seen });
  } catch (error) {
    console.error('[build-help] Eligibility failed:', error);
    return NextResponse.json({ error: 'Unable to check build help' }, { status: 500 });
  }
}

// The unique user/milestone key atomically claims the one-time offer across tabs/devices.
// This hidden, dismissed marker never awards points or triggers a celebration.
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    if (!await eligible(session.user.id)) return NextResponse.json({ show: false });
    const result = await prisma.userMilestone.createMany({
      data: [{ userId: session.user.id, milestone: PROMPT, dismissed: true }],
      skipDuplicates: true,
    });
    return NextResponse.json({ show: result.count === 1 });
  } catch (error) {
    console.error('[build-help] Claim failed:', error);
    return NextResponse.json({ error: 'Unable to save build help preference' }, { status: 500 });
  }
}
