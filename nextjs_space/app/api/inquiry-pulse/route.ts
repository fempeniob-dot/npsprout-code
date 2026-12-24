export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

/**
 * GET /api/inquiry-pulse - Get user's inquiry pulse history
 * POST /api/inquiry-pulse - Record a monthly self-report
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const pulses = await prisma.inquiryPulse.findMany({
      where: { userId: user.id },
      orderBy: { month: 'desc' },
      take: 12,
    });

    // Get listing area changes for correlation
    const changes = await prisma.listingAreaChange.findMany({
      where: { userId: user.id },
      orderBy: { changedAt: 'desc' },
      take: 12,
    });

    return NextResponse.json({ pulses, changes });
  } catch (error) {
    console.error('Inquiry pulse GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch pulse data' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await request.json();
    const { month, inquiryBucket, convertedBucket } = body;

    if (!month || !inquiryBucket) {
      return NextResponse.json({ error: 'month and inquiryBucket are required' }, { status: 400 });
    }

    // Validate month format (YYYY-MM)
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ error: 'Invalid month format (use YYYY-MM)' }, { status: 400 });
    }

    const validBuckets = ['0', '1-2', '3-5', '6-10', '11-20', '20+'];
    if (!validBuckets.includes(inquiryBucket)) {
      return NextResponse.json({ error: 'Invalid inquiry bucket' }, { status: 400 });
    }

    const pulse = await prisma.inquiryPulse.upsert({
      where: { userId_month: { userId: user.id, month } },
      update: { inquiryBucket, convertedBucket: convertedBucket ?? null, capturedAt: new Date() },
      create: { userId: user.id, month, inquiryBucket, convertedBucket: convertedBucket ?? null },
    });

    return NextResponse.json({ pulse });
  } catch (error) {
    console.error('Inquiry pulse POST error:', error);
    return NextResponse.json({ error: 'Failed to save pulse' }, { status: 500 });
  }
}
