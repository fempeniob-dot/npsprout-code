export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getFeatureAccess } from '@/lib/feature-access';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const access = await getFeatureAccess(session.user.id);
    return NextResponse.json(access);
  } catch (error) {
    console.error('Feature access error:', error);
    return NextResponse.json({ error: 'Failed to get feature access' }, { status: 500 });
  }
}
