export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { results } from '@/lib/ai-team/server';

/** GET /api/ai-team/results — real numbers per area; "Not connected yet" when there is no data. */
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  return NextResponse.json({ cards: await results(userId) }, { headers: { 'Cache-Control': 'no-store' } });
}
