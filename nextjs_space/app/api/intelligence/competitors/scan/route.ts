export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

/**
 * POST /api/intelligence/competitors/scan
 * Trigger an Apify scrape of Psychology Today directory for the user's area.
 * Requires APIFY_API_TOKEN env var.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const apiToken = process.env.APIFY_API_TOKEN;
    if (!apiToken) {
      return NextResponse.json({
        error: 'Apify API not configured',
        needsSetup: true,
        message: 'Competitor intelligence requires an Apify API token. This will be available in a future update.',
      }, { status: 400 });
    }

    const zipCode = user.practiceProfile?.zipCode;
    if (!zipCode) {
      return NextResponse.json({ error: 'Please set your ZIP code in Settings first.' }, { status: 400 });
    }

    // Check if we scanned recently (within 7 days)
    const recentScan = await prisma.competitorProfile.findFirst({
      where: { userId: user.id, lastScrapedAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
    });
    if (recentScan) {
      return NextResponse.json({
        error: 'A scan was already run this week. Next scan available in a few days.',
        lastScanAt: recentScan.lastScrapedAt,
      }, { status: 429 });
    }

    // Trigger Apify actor run
    const actorId = process.env.APIFY_ACTOR_ID || 'apify~psychology-today-scraper';
    const runRes = await fetch(`https://api.apify.com/v2/acts/${actorId}/runs?token=${apiToken}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        zipCode,
        radius: 15,
        providerType: 'psychiatric',
      }),
    });

    if (!runRes.ok) {
      const err = await runRes.text();
      console.error('Apify run error:', err);
      return NextResponse.json({ error: 'Failed to start competitor scan' }, { status: 500 });
    }

    const runData = await runRes.json();
    const runId = runData?.data?.id;

    if (!runId) {
      return NextResponse.json({ error: 'Scan started but no run ID returned' }, { status: 500 });
    }

    // Track the job
    await prisma.scheduledJob.create({
      data: {
        userId: user.id,
        jobType: 'competitor_scan',
        status: 'running',
        config: { runId, actorId, zipCode },
      },
    });

    return NextResponse.json({
      success: true,
      runId,
      message: 'Competitor scan started. Results will appear in 2-5 minutes.',
    });
  } catch (error) {
    console.error('Competitor scan error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
