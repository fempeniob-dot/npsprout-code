export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { practiceAssetsView, savePracticeAnswers } from '@/lib/practice-profile/service';

// The Home "Practice Asset Hub" reads/writes a single cohesive set of brand
// assets. Reads and writes go through lib/practice-profile/service so the hub
// form and the Practice Interview Agent share one store and one set of rules.

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true, websiteSettings: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    // New-free-user preview: present a brand-new member's zero state (no saved
    // brand/practice info) without mutating any real rows.
    const preview = freeUserPreviewActive(session);
    return NextResponse.json(practiceAssetsView(user, preview ? null : user.practiceProfile, preview ? null : user.websiteSettings));
  } catch (error) {
    console.error('Get practice assets error:', error);
    return NextResponse.json({ error: 'Failed to load practice assets' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await request.json();
    const result = await savePracticeAnswers(user, body, { source: 'form' });
    if (!result.ok) return NextResponse.json({ error: result.error, ...(result.field ? { field: result.field } : {}) }, { status: result.status });
    return NextResponse.json({ success: true, informationComplete: result.informationComplete, missingInformation: result.missingInformation });
  } catch (error) {
    console.error('Update practice assets error:', error);
    return NextResponse.json({ error: 'Failed to save practice assets' }, { status: 500 });
  }
}
