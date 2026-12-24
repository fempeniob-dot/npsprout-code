export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

/**
 * GET /api/competition-capture - Get user's captures
 * POST /api/competition-capture - Save a new capture
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const captures = await prisma.competitionCapture.findMany({
      where: { userId: user.id },
      orderBy: { capturedAt: 'desc' },
      take: 20,
    });

    // Community aggregation: get anonymized averages per zip
    const zipCodes = [...new Set(captures.map(c => c.zipCode))];
    const communityData: Record<string, { avgFiltered: number; captureCount: number }> = {};
    
    for (const zip of zipCodes) {
      const agg = await prisma.competitionCapture.aggregate({
        where: { zipCode: zip, isExpired: false },
        _avg: { filteredCount: true },
        _count: true,
      });
      communityData[zip] = {
        avgFiltered: Math.round(agg._avg.filteredCount ?? 0),
        captureCount: agg._count,
      };
    }

    return NextResponse.json({ captures, communityData });
  } catch (error) {
    console.error('Competition capture GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch captures' }, { status: 500 });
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

    // Validate required fields
    if (!body.zipCode || !body.state || body.filteredCount === undefined) {
      return NextResponse.json({ error: 'zipCode, state, and filteredCount are required' }, { status: 400 });
    }

    // Expires in 90 days (quarterly refresh)
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 90);

    const capture = await prisma.competitionCapture.create({
      data: {
        userId: user.id,
        zipCode: body.zipCode,
        state: body.state,
        totalProviders: body.totalProviders ?? null,
        filteredCount: parseInt(body.filteredCount) || 0,
        unfilteredCount: body.unfilteredCount ?? null,
        insurancePanels: body.insurancePanels ?? [],
        specialty: body.specialty ?? null,
        visitFormat: body.visitFormat ?? null,
        videoCount: body.videoCount ?? null,
        headshotCount: body.headshotCount ?? null,
        endorsementCount: body.endorsementCount ?? null,
        acceptingNew: body.acceptingNew ?? null,
        insuranceBreakdown: body.insuranceBreakdown ?? null,
        expiresAt,
      },
    });

    // Award XP (action log)
    try {
      await prisma.actionLog.create({
        data: {
          userId: user.id,
          actionType: 'competition_capture',
          points: 25,
          metadata: { captureId: capture.id, zipCode: body.zipCode },
        },
      });
    } catch (e) {
      // Non-critical, don't fail the capture
      console.error('Failed to log XP:', e);
    }

    return NextResponse.json({ capture, xpEarned: 25 });
  } catch (error) {
    console.error('Competition capture POST error:', error);
    return NextResponse.json({ error: 'Failed to save capture' }, { status: 500 });
  }
}
