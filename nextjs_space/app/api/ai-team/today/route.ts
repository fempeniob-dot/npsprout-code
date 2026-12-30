export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { today } from '@/lib/ai-team/today';

/** GET /api/ai-team/today — what needs one tap, what the team already did, and this month's numbers. */
export async function GET() {
  const userId = (await auth())?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  return NextResponse.json(await today(userId), { headers: { 'Cache-Control': 'no-store' } });
}
