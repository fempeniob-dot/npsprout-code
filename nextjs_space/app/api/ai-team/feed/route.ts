export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { executionHistory } from '@/lib/ai-team/history';
/** One owner-scoped ledger for team, run, browser and cross-run agent history. */
export async function GET(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const result = await executionHistory(userId, {
    agent: q.get('agent') === 'all' ? null : q.get('agent'), run: q.get('run'),
    session: q.get('session'), task: q.get('task'), actor: q.get('actor'),
    status: q.get('status'), type: q.get('type'), search: q.get('search'),
    before: q.get('before'), from: q.get('from'), to: q.get('to'), limit: Number(q.get('limit')) || 40,
  });
  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
}
