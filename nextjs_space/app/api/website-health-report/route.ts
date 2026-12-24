export const dynamic = 'force-dynamic';

/**
 * Monthly site health & freshness report.
 *   GET  -> { report } latest WebsiteHealthReport for this member (or null)
 *   POST -> runs a fresh report and stores it: deterministic checks (websiteChecks)
 *           + booking-link probe + an AI freshness pass on the copy.
 * Findings carry a `fix` prompt the builder hands to the assistant ("Fix with AI"):
 * nothing is changed automatically.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { runHealthReport } from '@/lib/website-health-report';
import { freeUserPreviewActive } from '@/lib/preview-actor';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (freeUserPreviewActive(session)) return NextResponse.json({ report: null });
    const settings = await prisma.websiteSettings.findUnique({ where: { userId: session.user.id }, select: { id: true } });
    if (!settings) return NextResponse.json({ report: null });
    const report = await prisma.websiteHealthReport.findFirst({
      where: { websiteSettingsId: settings.id },
      orderBy: { createdAt: 'desc' },
      select: { id: true, createdAt: true, score: true, findings: true, source: true },
    });
    return NextResponse.json({ report });
  } catch (error) {
    console.error('website-health-report GET error:', error);
    return NextResponse.json({ error: 'Could not load your health report.' }, { status: 500 });
  }
}

export async function POST(_req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const report = await runHealthReport(session.user.id, 'manual');
    if (!report) return NextResponse.json({ error: 'Set up your website first.' }, { status: 400 });
    return NextResponse.json({ report });
  } catch (error) {
    console.error('website-health-report POST error:', error);
    return NextResponse.json({ error: 'Could not run the health check.' }, { status: 500 });
  }
}
