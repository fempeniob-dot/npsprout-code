export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// Public endpoint — track referral click (no auth needed)
export async function POST(req: NextRequest) {
  try {
    const { referralCode, source, courseSlug } = await req.json();

    if (!referralCode) {
      return NextResponse.json({ error: 'referralCode required' }, { status: 400 });
    }

    // Find the referrer
    const referrer = await prisma.user.findUnique({
      where: { referralCode },
      select: { id: true },
    });

    if (!referrer) {
      return NextResponse.json({ error: 'Invalid referral code' }, { status: 404 });
    }

    return NextResponse.json({ valid: true, referrerId: referrer.id });
  } catch (error) {
    console.error('Error tracking referral:', error);
    return NextResponse.json({ error: 'Failed to track referral' }, { status: 500 });
  }
}
