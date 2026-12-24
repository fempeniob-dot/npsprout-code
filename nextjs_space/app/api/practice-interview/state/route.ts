export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { interviewActor, loadInterviewStatus, reopenSkipped, setDismissed } from '@/lib/practice-interview/server';

// GET  -> current interview status (next question, saved facts, progress).
// POST -> { action: 'dismiss' | 'resume' | 'reopen', keys?: string[] }

export async function GET() {
  try {
    const actor = await interviewActor();
    if (actor instanceof NextResponse) return actor;
    return NextResponse.json(await loadInterviewStatus(actor));
  } catch (error) {
    console.error('Practice interview state error:', error);
    return NextResponse.json({ error: 'Failed to load the interview' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await interviewActor();
    if (actor instanceof NextResponse) return actor;
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action ?? '');
    if (action === 'dismiss') return NextResponse.json(await setDismissed(actor, true));
    if (action === 'resume') return NextResponse.json(await setDismissed(actor, false));
    if (action === 'reopen') {
      const keys = Array.isArray(body?.keys) ? body.keys.map(String) : [];
      return NextResponse.json(await reopenSkipped(actor, keys));
    }
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('Practice interview state update error:', error);
    return NextResponse.json({ error: 'Failed to update the interview' }, { status: 500 });
  }
}
