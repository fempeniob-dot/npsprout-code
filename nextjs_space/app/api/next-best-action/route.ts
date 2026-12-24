export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { computeNextBestAction } from '@/lib/home/next-best-action';
import { freeUserPreviewActive } from '@/lib/preview-actor';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json(await computeNextBestAction(session.user.id, { empty: freeUserPreviewActive(session) }));
  } catch (error) {
    console.error('Next best action error:', error);
    return NextResponse.json({ error: 'Failed to compute next best action' }, { status: 500 });
  }
}
