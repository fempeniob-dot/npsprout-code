export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { computeResultsSummary } from '@/lib/home/results-summary';
import { freeUserPreviewActive } from '@/lib/preview-actor';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const data = await computeResultsSummary(session.user.id, { empty: freeUserPreviewActive(session) });
    if (!data) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    return NextResponse.json(data);
  } catch (error) {
    console.error('Results summary error:', error);
    return NextResponse.json({ error: 'Failed to load results' }, { status: 500 });
  }
}
